import type { ApiContactDto } from '../api/client';
import type { SyncStatus } from '../models/User';
import type {
  CallDirection,
  CreateContactInput,
  MyContact,
  UpdateContactInput,
} from '../models/Vendor';
import { mergeContactWithOwnerProfile } from '../utils/contactMerge';
import {
  formatDateGroupFromIso,
  formatTimeLabelFromIso,
  getAvatarToneForIndex,
} from '../utils/formatters';
import {
  comparePhoneInt64Ascending,
  normalizePhoneNumber,
} from '../utils/phoneNormalizer';
import { generateUuid } from '../utils/uuid';
import { fromBackendDirection } from './callLogRepo';
import { getDatabase, runSerializedDbWrite, runWriteTransaction } from './database';
import { enqueueOutboxEvent } from './outboxRepo';

export interface CallerDirectoryEntry {
  id: string;
  name: string;
  phoneInt64: string;
  last10Digits: string;
  label: string;
  company: string;
  location: string;
  memoryTag: string;
  lastNoteSnippet: string | null;
  lastCallSummary: string;
  phoneDisplay: string;
}

interface RawContactRow {
  id: string;
  user_id: string;
  name: string;
  company_name: string | null;
  memory_tag: string | null;
  phone_raw: string;
  phone_e164: string;
  phone_int64: number;
  services_json: string;
  last_note_snippet: string | null;
  avatar_tone: string | null;
  location: string | null;
  payment_terms: string | null;
  owner_name: string | null;
  owner_company_name: string | null;
  owner_services_json: string | null;
  owner_avatar_url: string | null;
  sync_status: string;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

function parseServicesJson(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === 'string');
    }
  } catch {
    // Fallback to empty array.
  }
  return [];
}

function mapContactRow(
  row: RawContactRow,
  index: number,
  latestCall?: { direction: string; called_at: string } | null
): MyContact {
  const tone =
    row.avatar_tone === 'secondary' ||
    row.avatar_tone === 'tertiary' ||
    row.avatar_tone === 'primary' ||
    row.avatar_tone === 'action' ||
    row.avatar_tone === 'neutral'
      ? row.avatar_tone
      : getAvatarToneForIndex(index);

  const direction = latestCall
    ? fromBackendDirection(latestCall.direction)
    : ('outgoing' as CallDirection);
  const lastCallTime = latestCall ? formatTimeLabelFromIso(latestCall.called_at) : '';
  const dateGroup = latestCall ? formatDateGroupFromIso(latestCall.called_at) : 'TODAY';
  const ownerServices = parseServicesJson(row.owner_services_json ?? '[]');
  const hasOwnerProfile =
    row.owner_name !== null ||
    row.owner_company_name !== null ||
    ownerServices.length > 0 ||
    row.owner_avatar_url !== null;

  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    company: row.company_name ?? '',
    memoryTag: row.memory_tag?.trim() ?? '',
    services: parseServicesJson(row.services_json),
    phone: row.phone_raw,
    phoneE164: row.phone_e164,
    phoneInt64: String(row.phone_int64),
    lastNoteSnippet: row.last_note_snippet,
    callDirection: direction,
    lastCallTime,
    dateGroup,
    avatarTone: tone,
    location: row.location ?? undefined,
    paymentTerms: row.payment_terms ?? undefined,
    ownerProfile: hasOwnerProfile
      ? {
          name: row.owner_name ?? '',
          companyName: row.owner_company_name,
          services: ownerServices,
          avatarUrl: row.owner_avatar_url,
        }
      : null,
    syncStatus: row.sync_status as SyncStatus,
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class DuplicateContactPhoneError extends Error {
  public readonly existingContactName: string;

  constructor(existingContactName: string) {
    super(`This phone number is already saved for ${existingContactName}.`);
    this.name = 'DuplicateContactPhoneError';
    this.existingContactName = existingContactName;
  }
}

async function assertUniqueActiveContactPhone(
  txn: {
    getFirstAsync: <T>(source: string, ...params: (string | number | null)[]) => Promise<T | null>;
  },
  userId: string,
  phoneInt64Num: number,
  excludeContactId?: string
): Promise<void> {
  if (phoneInt64Num <= 0) {
    return;
  }

  const duplicate = excludeContactId
    ? await txn.getFirstAsync<{ id: string; name: string }>(
        `SELECT id, name FROM my_contacts
         WHERE user_id = ? AND phone_int64 = ? AND id != ? AND deleted_at IS NULL
         LIMIT 1`,
        userId,
        phoneInt64Num,
        excludeContactId
      )
    : await txn.getFirstAsync<{ id: string; name: string }>(
        `SELECT id, name FROM my_contacts
         WHERE user_id = ? AND phone_int64 = ? AND deleted_at IS NULL
         LIMIT 1`,
        userId,
        phoneInt64Num
      );

  if (duplicate) {
    throw new DuplicateContactPhoneError(duplicate.name);
  }
}

function normalizeSearchDigits(rawQuery: string): string {
  const digits = rawQuery.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits;
}

async function resolveLatestCallMapForContacts(
  db: Awaited<ReturnType<typeof getDatabase>>,
  userId: string,
  contactIds: string[]
): Promise<Map<string, { direction: string; called_at: string }>> {
  const map = new Map<string, { direction: string; called_at: string }>();
  if (contactIds.length === 0) {
    return map;
  }
  const placeholders = contactIds.map(() => '?').join(', ');
  const rows = await db.getAllAsync<{
    contact_id: string;
    direction: string;
    called_at: string;
  }>(
    `SELECT contact_id, direction, called_at
     FROM (
       SELECT contact_id, direction, called_at,
              ROW_NUMBER() OVER (PARTITION BY contact_id ORDER BY called_at DESC, id DESC) AS rn
       FROM call_logs
       WHERE user_id = ?
         AND deleted_at IS NULL
         AND direction != 'MANUAL'
         AND contact_id IN (${placeholders})
     )
     WHERE rn = 1`,
    userId,
    ...contactIds
  );

  for (const row of rows) {
    map.set(row.contact_id, {
      direction: row.direction,
      called_at: row.called_at,
    });
  }
  return map;
}

export interface ContactPageCursor {
  sortKey: string;
  id: string;
}

export interface ContactsPageResult {
  items: MyContact[];
  nextCursor: ContactPageCursor | null;
  hasMore: boolean;
}

export const contactRepo = {
  async getContactsPage(params: {
    userId: string;
    searchQuery?: string;
    cursor?: ContactPageCursor | null;
    limit?: number;
  }): Promise<ContactsPageResult> {
    const db = await getDatabase();
    const limit = params.limit ?? 50;
    const cleanQuery = params.searchQuery?.trim() ?? '';
    const searchLike = `%${cleanQuery.toLowerCase()}%`;
    const phoneDigits = normalizeSearchDigits(cleanQuery);
    const phoneLike = `%${phoneDigits}%`;

    const whereParts: string[] = ['user_id = ?', 'deleted_at IS NULL'];
    const sqlArgs: Array<string | number> = [params.userId];

    if (cleanQuery.length > 0) {
      if (phoneDigits.length >= 3) {
        whereParts.push(
          `(LOWER(name) LIKE ? OR LOWER(COALESCE(company_name, '')) LIKE ? OR LOWER(COALESCE(memory_tag, '')) LIKE ? OR LOWER(phone_raw) LIKE ? OR CAST(phone_int64 AS TEXT) LIKE ?)`
        );
        sqlArgs.push(searchLike, searchLike, searchLike, searchLike, phoneLike);
      } else {
        whereParts.push(
          `(LOWER(name) LIKE ? OR LOWER(COALESCE(company_name, '')) LIKE ? OR LOWER(COALESCE(memory_tag, '')) LIKE ? OR LOWER(phone_raw) LIKE ?)`
        );
        sqlArgs.push(searchLike, searchLike, searchLike, searchLike);
      }
    }

    if (params.cursor) {
      whereParts.push(
        `(LOWER(COALESCE(NULLIF(TRIM(name), ''), '~')), id) > (?, ?)`
      );
      sqlArgs.push(params.cursor.sortKey, params.cursor.id);
    }

    sqlArgs.push(limit + 1);

    const rows = await db.getAllAsync<RawContactRow & { sort_key: string }>(
      `SELECT *, LOWER(COALESCE(NULLIF(TRIM(name), ''), '~')) AS sort_key
       FROM my_contacts
       WHERE ${whereParts.join(' AND ')}
       ORDER BY LOWER(COALESCE(NULLIF(TRIM(name), ''), '~')) ASC, id ASC
       LIMIT ?`,
      ...sqlArgs
    );

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const latestCallMap = await resolveLatestCallMapForContacts(
      db,
      params.userId,
      pageRows.map((row) => row.id)
    );

    const items = pageRows.map((row, index) =>
      mapContactRow(row, index, latestCallMap.get(row.id) ?? null)
    );
    const lastRow = pageRows[pageRows.length - 1];

    return {
      items,
      nextCursor:
        hasMore && lastRow ? { sortKey: lastRow.sort_key, id: lastRow.id } : null,
      hasMore,
    };
  },

  async getContactById(
    userId: string,
    contactId: string
  ): Promise<MyContact | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<RawContactRow>(
      `SELECT * FROM my_contacts
       WHERE user_id = ? AND id = ? AND deleted_at IS NULL
       LIMIT 1`,
      userId,
      contactId
    );
    if (!row) {
      return null;
    }
    const latestCallMap = await resolveLatestCallMapForContacts(db, userId, [row.id]);
    return mapContactRow(row, 0, latestCallMap.get(row.id) ?? null);
  },

  async getActiveContacts(userId?: string): Promise<MyContact[]> {
    const db = await getDatabase();
    let scopedUserId = userId;
    if (scopedUserId === undefined) {
      const profileRow = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM user_profile LIMIT 1'
      );
      scopedUserId = profileRow?.id ?? '';
    }
    if (!scopedUserId) {
      return [];
    }

    const rows = await db.getAllAsync<RawContactRow>(
      `SELECT * FROM my_contacts
       WHERE user_id = ? AND deleted_at IS NULL
       ORDER BY updated_at DESC, name ASC`,
      scopedUserId
    );

    const latestCallMap = await resolveLatestCallMapForContacts(
      db,
      scopedUserId,
      rows.map((r) => r.id)
    );

    return rows.map((row, index) => {
      const latestCall = latestCallMap.get(row.id) ?? null;
      return mapContactRow(row, index, latestCall);
    });
  },

  async getSoftDeletedContacts(userId?: string): Promise<MyContact[]> {
    const db = await getDatabase();
    let scopedUserId = userId;
    if (scopedUserId === undefined) {
      const profileRow = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM user_profile LIMIT 1'
      );
      scopedUserId = profileRow?.id ?? '';
    }
    if (!scopedUserId) {
      return [];
    }

    const rows = await db.getAllAsync<RawContactRow>(
      `SELECT * FROM my_contacts
       WHERE user_id = ? AND deleted_at IS NOT NULL
       ORDER BY deleted_at DESC, updated_at DESC, name ASC`,
      scopedUserId
    );
    return rows.map((row, index) => mapContactRow(row, index, null));
  },

  async findContactByPhoneInt64(phoneInt64: string): Promise<MyContact | null> {
    const numeric = Number(phoneInt64);
    if (!Number.isFinite(numeric)) {
      return null;
    }
    const db = await getDatabase();
    const row = await db.getFirstAsync<RawContactRow>(
      `SELECT * FROM my_contacts
       WHERE phone_int64 = ? AND deleted_at IS NULL
       LIMIT 1`,
      numeric
    );
    if (!row) {
      return null;
    }
    const latestCall = await db.getFirstAsync<{ direction: string; called_at: string }>(
      `SELECT direction, called_at FROM call_logs WHERE contact_id = ? AND deleted_at IS NULL AND direction != 'MANUAL' ORDER BY called_at DESC LIMIT 1`,
      row.id
    );
    return mapContactRow(row, 0, latestCall);
  },

  async createContactLocally(
    userId: string,
    input: CreateContactInput,
    currentCount: number
  ): Promise<MyContact> {
    const normalized = normalizePhoneNumber(input.phone);
    const trimmedName = input.name.trim();
    const trimmedTag = input.memoryTag?.trim() ?? '';
    const companyName = input.company?.trim() || null;
    const memoryTag = trimmedTag.length > 0 ? trimmedTag : null;
    const services = input.services && input.services.length > 0 ? input.services : [];
    const avatarTone = getAvatarToneForIndex(currentCount);
    const contactId = generateUuid();
    const now = new Date().toISOString();
    const phoneInt64Num = Number(normalized.int64String || '0');

    await runWriteTransaction(async (txn) => {
      await assertUniqueActiveContactPhone(txn, userId, phoneInt64Num);

      await txn.runAsync(
        `INSERT INTO my_contacts (
           id, user_id, name, company_name, memory_tag,
           phone_raw, phone_e164, phone_int64, services_json,
           last_note_snippet, avatar_tone, location, payment_terms,
           sync_status, deleted_at, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL, NULL, 'PENDING', NULL, ?, ?)`,
        contactId,
        userId,
        trimmedName,
        companyName,
        memoryTag,
        normalized.display,
        normalized.e164,
        phoneInt64Num,
        JSON.stringify(services),
        avatarTone,
        now,
        now
      );

      await enqueueOutboxEvent(txn, {
        entityType: 'CONTACT',
        entityId: contactId,
        operation: 'CREATE',
        payload: {
          id: contactId,
          clientUpdatedAt: now,
          payload: {
            name: trimmedName,
            companyName,
            memoryTag,
            phoneRaw: normalized.display,
          },
        },
        createdAt: now,
      });
    });

    await runSerializedDbWrite(async (dbWrite) => {
      await dbWrite.runAsync('PRAGMA wal_checkpoint(PASSIVE);');
    });

    return {
      id: contactId,
      userId,
      name: trimmedName,
      company: companyName ?? '',
      memoryTag: memoryTag ?? '',
      services,
      phone: normalized.display,
      phoneE164: normalized.e164,
      phoneInt64: normalized.int64String,
      lastNoteSnippet: null,
      callDirection: 'outgoing',
      lastCallTime: '',
      dateGroup: 'TODAY',
      avatarTone,
      paymentTerms: undefined,
      syncStatus: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };
  },

  async updateContactLocally(
    contactId: string,
    input: UpdateContactInput
  ): Promise<MyContact | null> {
    const db = await getDatabase();
    const existingRow = await db.getFirstAsync<RawContactRow>(
      'SELECT * FROM my_contacts WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      contactId
    );
    if (!existingRow) {
      return null;
    }

    const normalized = normalizePhoneNumber(input.phone);
    const trimmedName = input.name.trim();
    const memoryTag =
      input.memoryTag !== undefined
        ? input.memoryTag.trim() || null
        : existingRow.memory_tag?.trim() || null;
    const now = new Date().toISOString();
    const phoneInt64Num = Number(normalized.int64String || '0');

    await runWriteTransaction(async (txn) => {
      await assertUniqueActiveContactPhone(
        txn,
        existingRow.user_id,
        phoneInt64Num,
        contactId
      );

      await txn.runAsync(
        `UPDATE my_contacts
         SET name = ?,
             memory_tag = ?,
             phone_raw = ?,
             phone_e164 = ?,
             phone_int64 = ?,
             sync_status = 'PENDING',
             updated_at = ?
         WHERE id = ?`,
        trimmedName,
        memoryTag,
        normalized.display,
        normalized.e164,
        phoneInt64Num,
        now,
        contactId
      );

      await enqueueOutboxEvent(txn, {
        entityType: 'CONTACT',
        entityId: contactId,
        operation: 'UPDATE',
        payload: {
          id: contactId,
          clientUpdatedAt: now,
          payload: {
            name: trimmedName,
            companyName: existingRow.company_name,
            memoryTag,
            phoneRaw: normalized.display,
          },
        },
        createdAt: now,
      });
    });

    await runSerializedDbWrite(async (dbWrite) => {
      await dbWrite.runAsync('PRAGMA wal_checkpoint(PASSIVE);');
    });

    const updatedRow = await db.getFirstAsync<RawContactRow>(
      'SELECT * FROM my_contacts WHERE id = ? LIMIT 1',
      contactId
    );
    const latestCall = await db.getFirstAsync<{ direction: string; called_at: string }>(
      `SELECT direction, called_at FROM call_logs WHERE contact_id = ? AND deleted_at IS NULL AND direction != 'MANUAL' ORDER BY called_at DESC LIMIT 1`,
      contactId
    );
    return updatedRow ? mapContactRow(updatedRow, 0, latestCall) : null;
  },

  async softDeleteContactsLocally(contactIds: string[]): Promise<void> {
    if (contactIds.length === 0) {
      return;
    }
    const now = new Date().toISOString();
    const placeholders = contactIds.map(() => '?').join(', ');

    await runWriteTransaction(async (txn) => {
      const rows = await txn.getAllAsync<RawContactRow>(
        `SELECT * FROM my_contacts WHERE id IN (${placeholders}) AND deleted_at IS NULL`,
        ...contactIds
      );
      if (rows.length === 0) {
        return;
      }

      await txn.runAsync(
        `UPDATE my_contacts
         SET deleted_at = ?, sync_status = 'PENDING', updated_at = ?
         WHERE id IN (${placeholders}) AND deleted_at IS NULL`,
        now,
        now,
        ...contactIds
      );

      for (const row of rows) {
        await txn.runAsync(
          `DELETE FROM sync_outbox WHERE entity_type = 'CONTACT' AND entity_id = ?`,
          row.id
        );

        await enqueueOutboxEvent(txn, {
          entityType: 'CONTACT',
          entityId: row.id,
          operation: 'UPDATE',
          payload: {
            id: row.id,
            clientUpdatedAt: now,
            payload: {
              name: row.name,
              companyName: row.company_name,
              memoryTag: row.memory_tag,
              phoneRaw: row.phone_raw,
              deletedAt: now,
            },
          },
          createdAt: now,
        });
      }
    });

    await runSerializedDbWrite(async (dbWrite) => {
      await dbWrite.runAsync('PRAGMA wal_checkpoint(PASSIVE);');
    });
  },

  async recoverContactsLocally(contactIds: string[]): Promise<void> {
    if (contactIds.length === 0) {
      return;
    }
    const now = new Date().toISOString();
    const placeholders = contactIds.map(() => '?').join(', ');

    await runWriteTransaction(async (txn) => {
      const rows = await txn.getAllAsync<RawContactRow>(
        `SELECT * FROM my_contacts WHERE id IN (${placeholders}) AND deleted_at IS NOT NULL`,
        ...contactIds
      );
      if (rows.length === 0) {
        return;
      }

      for (const row of rows) {
        await assertUniqueActiveContactPhone(
          txn,
          row.user_id,
          row.phone_int64,
          row.id
        );
      }

      await txn.runAsync(
        `UPDATE my_contacts
         SET deleted_at = NULL, sync_status = 'PENDING', updated_at = ?
         WHERE id IN (${placeholders}) AND deleted_at IS NOT NULL`,
        now,
        ...contactIds
      );

      for (const row of rows) {
        await txn.runAsync(
          `DELETE FROM sync_outbox WHERE entity_type = 'CONTACT' AND entity_id = ?`,
          row.id
        );

        await enqueueOutboxEvent(txn, {
          entityType: 'CONTACT',
          entityId: row.id,
          operation: 'UPDATE',
          payload: {
            id: row.id,
            clientUpdatedAt: now,
            payload: {
              name: row.name,
              companyName: row.company_name,
              memoryTag: row.memory_tag,
              phoneRaw: row.phone_raw,
              deletedAt: null,
            },
          },
          createdAt: now,
        });
      }
    });

    await runSerializedDbWrite(async (dbWrite) => {
      await dbWrite.runAsync('PRAGMA wal_checkpoint(PASSIVE);');
    });
  },

  async permanentlyDeleteContactsLocally(contactIds: string[]): Promise<void> {
    if (contactIds.length === 0) {
      return;
    }
    const now = new Date().toISOString();
    const placeholders = contactIds.map(() => '?').join(', ');

    await runWriteTransaction(async (txn) => {
      const existingLogs = await txn.getAllAsync<{ id: string }>(
        `SELECT id FROM call_logs WHERE contact_id IN (${placeholders})`,
        ...contactIds
      );
      const existingNotes = await txn.getAllAsync<{ id: string }>(
        `SELECT id FROM contact_notes WHERE contact_id IN (${placeholders})`,
        ...contactIds
      );

      await txn.runAsync(
        `DELETE FROM sync_outbox WHERE entity_type = 'CONTACT' AND entity_id IN (${placeholders})`,
        ...contactIds
      );
      if (existingLogs.length > 0) {
        const logPlaceholders = existingLogs.map(() => '?').join(', ');
        await txn.runAsync(
          `DELETE FROM sync_outbox WHERE entity_type = 'CALL_LOG' AND entity_id IN (${logPlaceholders})`,
          ...existingLogs.map((l) => l.id)
        );
      }
      if (existingNotes.length > 0) {
        const notePlaceholders = existingNotes.map(() => '?').join(', ');
        await txn.runAsync(
          `DELETE FROM sync_outbox WHERE entity_type = 'NOTE' AND entity_id IN (${notePlaceholders})`,
          ...existingNotes.map((n) => n.id)
        );
      }

      // Hard-delete linked call logs, linked notes (never standalone contact_id IS NULL), and contact rows.
      await txn.runAsync(
        `DELETE FROM contact_notes WHERE contact_id IN (${placeholders})`,
        ...contactIds
      );
      await txn.runAsync(
        `DELETE FROM call_logs WHERE contact_id IN (${placeholders})`,
        ...contactIds
      );
      await txn.runAsync(
        `DELETE FROM my_contacts WHERE id IN (${placeholders})`,
        ...contactIds
      );

      for (const contactId of contactIds) {
        await enqueueOutboxEvent(txn, {
          entityType: 'CONTACT',
          entityId: contactId,
          operation: 'DELETE',
          payload: {
            id: contactId,
            clientUpdatedAt: now,
          },
          createdAt: now,
        });
      }
    });

    await runSerializedDbWrite(async (dbWrite) => {
      await dbWrite.runAsync('PRAGMA wal_checkpoint(PASSIVE);');
    });
  },

  async hardDeleteSyncedContacts(contactIds: string[]): Promise<void> {
    if (contactIds.length === 0) {
      return;
    }
    const placeholders = contactIds.map(() => '?').join(', ');
    await runWriteTransaction(async (txn) => {
      await txn.runAsync(
        `DELETE FROM contact_notes WHERE contact_id IN (${placeholders})`,
        ...contactIds
      );
      await txn.runAsync(
        `DELETE FROM call_logs WHERE contact_id IN (${placeholders})`,
        ...contactIds
      );
      await txn.runAsync(
        `DELETE FROM my_contacts WHERE id IN (${placeholders})`,
        ...contactIds
      );
    });
    await runSerializedDbWrite(async (dbWrite) => {
      await dbWrite.runAsync('PRAGMA wal_checkpoint(PASSIVE);');
    });
  },

  async reconcileWithServerContactIds(activeServerIds: string[]): Promise<void> {
    const idSet = new Set(activeServerIds);
    await runWriteTransaction(async (txn) => {
      const localSynced = await txn.getAllAsync<{ id: string }>(
        `SELECT id FROM my_contacts WHERE sync_status != 'PENDING' AND deleted_at IS NULL`
      );
      const staleIds = localSynced
        .map((row) => row.id)
        .filter((id) => !idSet.has(id));
      if (staleIds.length === 0) {
        return;
      }
      const placeholders = staleIds.map(() => '?').join(', ');
      const staleLogs = await txn.getAllAsync<{ id: string }>(
        `SELECT id FROM call_logs WHERE contact_id IN (${placeholders})`,
        ...staleIds
      );
      const staleNotes = await txn.getAllAsync<{ id: string }>(
        `SELECT id FROM contact_notes WHERE contact_id IN (${placeholders})`,
        ...staleIds
      );
      await txn.runAsync(
        `DELETE FROM sync_outbox WHERE entity_type = 'CONTACT' AND entity_id IN (${placeholders})`,
        ...staleIds
      );
      if (staleLogs.length > 0) {
        const logPlaceholders = staleLogs.map(() => '?').join(', ');
        await txn.runAsync(
          `DELETE FROM sync_outbox WHERE entity_type = 'CALL_LOG' AND entity_id IN (${logPlaceholders})`,
          ...staleLogs.map((l) => l.id)
        );
      }
      if (staleNotes.length > 0) {
        const notePlaceholders = staleNotes.map(() => '?').join(', ');
        await txn.runAsync(
          `DELETE FROM sync_outbox WHERE entity_type = 'NOTE' AND entity_id IN (${notePlaceholders})`,
          ...staleNotes.map((n) => n.id)
        );
      }
      await txn.runAsync(
        `DELETE FROM contact_notes WHERE contact_id IN (${placeholders})`,
        ...staleIds
      );
      await txn.runAsync(
        `DELETE FROM call_logs WHERE contact_id IN (${placeholders})`,
        ...staleIds
      );
      await txn.runAsync(
        `DELETE FROM my_contacts WHERE id IN (${placeholders})`,
        ...staleIds
      );
    });
  },

  async upsertContactsFromServer(serverContacts: ApiContactDto[]): Promise<void> {
    if (serverContacts.length === 0) {
      return;
    }

    await runWriteTransaction(async (txn) => {
      for (let i = 0; i < serverContacts.length; i += 1) {
        const dto = serverContacts[i];
        const phoneInt64Num = Number(dto.phoneInt64 || '0');
        const tone = getAvatarToneForIndex(i);
        const ownerName = dto.ownerProfile?.name ?? null;
        const ownerCompany = dto.ownerProfile?.companyName ?? null;
        const ownerServicesJson = JSON.stringify(dto.ownerProfile?.services ?? []);
        const ownerAvatar = dto.ownerProfile?.avatarUrl ?? null;

        await txn.runAsync(
          `INSERT INTO my_contacts (
             id, user_id, name, company_name, memory_tag,
             phone_raw, phone_e164, phone_int64, services_json,
             last_note_snippet, avatar_tone, location, payment_terms,
             owner_name, owner_company_name, owner_services_json, owner_avatar_url,
             sync_status, deleted_at, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '[]', NULL, ?, NULL, NULL, ?, ?, ?, ?, 'SYNCED', ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             company_name = excluded.company_name,
             memory_tag = excluded.memory_tag,
             phone_raw = excluded.phone_raw,
             phone_e164 = excluded.phone_e164,
             phone_int64 = excluded.phone_int64,
             services_json = excluded.services_json,
             owner_name = excluded.owner_name,
             owner_company_name = excluded.owner_company_name,
             owner_services_json = excluded.owner_services_json,
             owner_avatar_url = excluded.owner_avatar_url,
             sync_status = 'SYNCED',
             deleted_at = excluded.deleted_at,
             updated_at = excluded.updated_at
           WHERE my_contacts.sync_status != 'PENDING'`,
          dto.id,
          dto.userId,
          dto.name,
          dto.companyName ?? null,
          dto.memoryTag,
          dto.phoneRaw,
          dto.phoneE164,
          phoneInt64Num,
          tone,
          ownerName,
          ownerCompany,
          ownerServicesJson,
          ownerAvatar,
          dto.deletedAt,
          dto.createdAt,
          dto.updatedAt
        );
      }
    });

    await runSerializedDbWrite(async (dbWrite) => {
      await dbWrite.runAsync('PRAGMA wal_checkpoint(PASSIVE);');
    });
  },

  async syncServerOwnerProfiles(serverContacts: ApiContactDto[]): Promise<void> {
    if (serverContacts.length === 0) {
      return;
    }

    await runWriteTransaction(async (txn) => {
      for (const dto of serverContacts) {
        const ownerName = dto.ownerProfile?.name ?? null;
        const ownerCompany = dto.ownerProfile?.companyName ?? null;
        const ownerServicesJson = JSON.stringify(dto.ownerProfile?.services ?? []);
        const ownerAvatar = dto.ownerProfile?.avatarUrl ?? null;

        await txn.runAsync(
          `UPDATE my_contacts
           SET owner_name = ?,
               owner_company_name = ?,
               owner_services_json = ?,
               owner_avatar_url = ?
           WHERE id = ?`,
          ownerName,
          ownerCompany,
          ownerServicesJson,
          ownerAvatar,
          dto.id
        );
      }
    });
  },

  async markContactsSynced(ids: string[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    const placeholders = ids.map(() => '?').join(', ');
    await runSerializedDbWrite(async (db) => {
      await db.runAsync(
        `UPDATE my_contacts SET sync_status = 'SYNCED' WHERE id IN (${placeholders})`,
        ...ids
      );
    });
  },

  async getCallerDirectoryEntries(userId?: string): Promise<CallerDirectoryEntry[]> {
    const db = await getDatabase();
    let scopedUserId = userId;
    if (scopedUserId === undefined) {
      const profileRow = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM user_profile LIMIT 1'
      );
      scopedUserId = profileRow?.id ?? '';
    }
    if (!scopedUserId) {
      return [];
    }

    const rows = await db.getAllAsync<RawContactRow>(
      `SELECT *
       FROM my_contacts
       WHERE user_id = ? AND deleted_at IS NULL AND phone_int64 > 0`,
      scopedUserId
    );

    const callRows = await db.getAllAsync<{
      contact_id: string;
      direction: string;
      duration_seconds: number;
      called_at: string;
    }>(
      `SELECT contact_id, direction, duration_seconds, called_at
       FROM call_logs
       WHERE user_id = ? AND deleted_at IS NULL AND direction != 'MANUAL'
       ORDER BY called_at DESC`,
      scopedUserId
    );

    const latestCallSummaryMap = new Map<string, string>();
    for (const c of callRows) {
      if (latestCallSummaryMap.has(c.contact_id)) {
        continue;
      }
      const dateGroup = formatDateGroupFromIso(c.called_at);
      const dayLabel =
        dateGroup === 'TODAY'
          ? 'Today'
          : dateGroup === 'YESTERDAY'
            ? 'Yesterday'
            : formatTimeLabelFromIso(c.called_at);
      const dir = fromBackendDirection(c.direction);
      const statusText =
        dir === 'missed'
          ? 'Missed'
          : c.duration_seconds > 0
            ? `${Math.floor(c.duration_seconds / 60)}m ${c.duration_seconds % 60}s`
            : 'Connected';
      latestCallSummaryMap.set(c.contact_id, `${dayLabel} • ${statusText}`);
    }

    return rows
      .map((row, index) => {
        const mappedContact = mapContactRow(row, index, null);
        const merged = mergeContactWithOwnerProfile(mappedContact);
        const phoneInt64Str = String(row.phone_int64);
        return {
          id: row.id,
          name: merged.name,
          phoneInt64: phoneInt64Str,
          last10Digits: phoneInt64Str.slice(-10),
          label: merged.company
            ? `${merged.name} • ${merged.company}`
            : merged.memoryTag
              ? `${merged.name} (${merged.memoryTag})`
              : merged.name,
          company: merged.company,
          location: merged.location ?? '',
          memoryTag: merged.memoryTag,
          lastNoteSnippet: row.last_note_snippet,
          lastCallSummary: latestCallSummaryMap.get(row.id) ?? '',
          phoneDisplay: merged.phone,
        };
      })
      .sort((a, b) => comparePhoneInt64Ascending(a.phoneInt64, b.phoneInt64));
  },
};
