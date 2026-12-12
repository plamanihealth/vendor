import type { ApiVendorDto } from '../api/client';
import type { SyncStatus } from '../models/User';
import type {
  CallDirection,
  CreateVendorInput,
  UpdateVendorInput,
  Vendor,
} from '../models/Vendor';
import {
  type ContactIndexCache,
  matchDeviceContactFromIndex,
  mergeDeviceContactWithVendor,
} from '../utils/contactMerge';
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
  category: string;
  location: string;
  memoryTag: string;
  lastNoteSnippet: string | null;
  lastCallSummary: string;
  phoneDisplay: string;
}

interface RawVendorRow {
  id: string;
  user_id: string;
  name: string;
  company_name: string | null;
  memory_tag: string | null;
  category: string | null;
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

function mapVendorRow(
  row: RawVendorRow,
  index: number,
  latestCall?: { direction: string; called_at: string } | null
): Vendor {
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
    category: row.category ?? undefined,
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

export class DuplicateVendorPhoneError extends Error {
  public readonly existingVendorName: string;

  constructor(existingVendorName: string) {
    super(`This phone number is already saved for ${existingVendorName}.`);
    this.name = 'DuplicateVendorPhoneError';
    this.existingVendorName = existingVendorName;
  }
}

async function assertUniqueActiveVendorPhone(
  txn: {
    getFirstAsync: <T>(source: string, ...params: (string | number | null)[]) => Promise<T | null>;
  },
  userId: string,
  phoneInt64Num: number,
  excludeVendorId?: string
): Promise<void> {
  if (phoneInt64Num <= 0) {
    return;
  }

  const duplicate = excludeVendorId
    ? await txn.getFirstAsync<{ id: string; name: string }>(
        `SELECT id, name FROM vendors
         WHERE user_id = ? AND phone_int64 = ? AND id != ? AND deleted_at IS NULL
         LIMIT 1`,
        userId,
        phoneInt64Num,
        excludeVendorId
      )
    : await txn.getFirstAsync<{ id: string; name: string }>(
        `SELECT id, name FROM vendors
         WHERE user_id = ? AND phone_int64 = ? AND deleted_at IS NULL
         LIMIT 1`,
        userId,
        phoneInt64Num
      );

  if (duplicate) {
    throw new DuplicateVendorPhoneError(duplicate.name);
  }
}

export const vendorRepo = {
  async getActiveVendors(userId?: string): Promise<Vendor[]> {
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

    const rows = await db.getAllAsync<RawVendorRow>(
      `SELECT * FROM vendors
       WHERE user_id = ? AND deleted_at IS NULL
       ORDER BY updated_at DESC, name ASC`,
      scopedUserId
    );

    const callRows = await db.getAllAsync<{
      vendor_id: string;
      direction: string;
      called_at: string;
    }>(
      `SELECT vendor_id, direction, called_at
       FROM call_logs
       WHERE user_id = ? AND deleted_at IS NULL
       ORDER BY called_at DESC`,
      scopedUserId
    );

    const latestCallMap = new Map<string, { direction: string; called_at: string }>();
    for (const c of callRows) {
      if (!latestCallMap.has(c.vendor_id)) {
        latestCallMap.set(c.vendor_id, { direction: c.direction, called_at: c.called_at });
      }
    }

    return rows.map((row, index) => {
      const latestCall = latestCallMap.get(row.id) ?? null;
      return mapVendorRow(row, index, latestCall);
    });
  },

  async findVendorByPhoneInt64(phoneInt64: string): Promise<Vendor | null> {
    const numeric = Number(phoneInt64);
    if (!Number.isFinite(numeric)) {
      return null;
    }
    const db = await getDatabase();
    const row = await db.getFirstAsync<RawVendorRow>(
      `SELECT * FROM vendors
       WHERE phone_int64 = ? AND deleted_at IS NULL
       LIMIT 1`,
      numeric
    );
    if (!row) {
      return null;
    }
    const latestCall = await db.getFirstAsync<{ direction: string; called_at: string }>(
      `SELECT direction, called_at FROM call_logs WHERE vendor_id = ? AND deleted_at IS NULL ORDER BY called_at DESC LIMIT 1`,
      row.id
    );
    return mapVendorRow(row, 0, latestCall);
  },

  async createVendorLocally(
    userId: string,
    input: CreateVendorInput,
    currentCount: number
  ): Promise<Vendor> {
    const normalized = normalizePhoneNumber(input.phone);
    const trimmedName = input.name.trim();
    const trimmedTag = input.memoryTag?.trim() ?? '';
    const companyName = input.company?.trim() || null;
    const memoryTag = trimmedTag.length > 0 ? trimmedTag : null;
    const services = input.services && input.services.length > 0 ? input.services : [];
    const avatarTone = getAvatarToneForIndex(currentCount);
    const vendorId = generateUuid();
    const now = new Date().toISOString();
    const phoneInt64Num = Number(normalized.int64String || '0');

    await runWriteTransaction(async (txn) => {
      await assertUniqueActiveVendorPhone(txn, userId, phoneInt64Num);

      await txn.runAsync(
        `INSERT INTO vendors (
           id, user_id, name, company_name, memory_tag, category,
           phone_raw, phone_e164, phone_int64, services_json,
           last_note_snippet, avatar_tone, location, payment_terms,
           sync_status, deleted_at, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL, NULL, 'PENDING', NULL, ?, ?)`,
        vendorId,
        userId,
        trimmedName,
        companyName,
        memoryTag,
        input.category?.trim() ?? null,
        normalized.display,
        normalized.e164,
        phoneInt64Num,
        JSON.stringify(services),
        avatarTone,
        now,
        now
      );

      await enqueueOutboxEvent(txn, {
        entityType: 'VENDOR',
        entityId: vendorId,
        operation: 'CREATE',
        payload: {
          id: vendorId,
          clientUpdatedAt: now,
          payload: {
            name: trimmedName,
            companyName,
            memoryTag,
            category: input.category?.trim() ?? null,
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
      id: vendorId,
      userId,
      name: trimmedName,
      company: companyName ?? '',
      memoryTag: memoryTag ?? '',
      category: input.category?.trim(),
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

  async updateVendorLocally(
    vendorId: string,
    input: UpdateVendorInput
  ): Promise<Vendor | null> {
    const db = await getDatabase();
    const existingRow = await db.getFirstAsync<RawVendorRow>(
      'SELECT * FROM vendors WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      vendorId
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
      await assertUniqueActiveVendorPhone(
        txn,
        existingRow.user_id,
        phoneInt64Num,
        vendorId
      );

      await txn.runAsync(
        `UPDATE vendors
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
        vendorId
      );

      await enqueueOutboxEvent(txn, {
        entityType: 'VENDOR',
        entityId: vendorId,
        operation: 'UPDATE',
        payload: {
          id: vendorId,
          clientUpdatedAt: now,
          payload: {
            name: trimmedName,
            companyName: existingRow.company_name,
            memoryTag,
            category: existingRow.category,
            phoneRaw: normalized.display,
          },
        },
        createdAt: now,
      });
    });

    await runSerializedDbWrite(async (dbWrite) => {
      await dbWrite.runAsync('PRAGMA wal_checkpoint(PASSIVE);');
    });

    const updatedRow = await db.getFirstAsync<RawVendorRow>(
      'SELECT * FROM vendors WHERE id = ? LIMIT 1',
      vendorId
    );
    const latestCall = await db.getFirstAsync<{ direction: string; called_at: string }>(
      `SELECT direction, called_at FROM call_logs WHERE vendor_id = ? AND deleted_at IS NULL ORDER BY called_at DESC LIMIT 1`,
      vendorId
    );
    return updatedRow ? mapVendorRow(updatedRow, 0, latestCall) : null;
  },

  async softDeleteVendorsLocally(vendorIds: string[]): Promise<void> {
    if (vendorIds.length === 0) {
      return;
    }
    const now = new Date().toISOString();
    const placeholders = vendorIds.map(() => '?').join(', ');

    await runWriteTransaction(async (txn) => {
      const existingLogs = await txn.getAllAsync<{ id: string }>(
        `SELECT id FROM call_logs WHERE vendor_id IN (${placeholders})`,
        ...vendorIds
      );
      const existingNotes = await txn.getAllAsync<{ id: string }>(
        `SELECT id FROM vendor_notes WHERE vendor_id IN (${placeholders})`,
        ...vendorIds
      );

      for (const vendorId of vendorIds) {
        await txn.runAsync(
          `UPDATE vendors
           SET deleted_at = ?, sync_status = 'PENDING', updated_at = ?
           WHERE id = ? AND deleted_at IS NULL`,
          now,
          now,
          vendorId
        );

        await txn.runAsync(
          `UPDATE call_logs
           SET deleted_at = ?, sync_status = 'PENDING', updated_at = ?
           WHERE vendor_id = ? AND deleted_at IS NULL`,
          now,
          now,
          vendorId
        );

        await txn.runAsync(
          `UPDATE vendor_notes
           SET deleted_at = ?, sync_status = 'PENDING', updated_at = ?
           WHERE vendor_id = ? AND deleted_at IS NULL`,
          now,
          now,
          vendorId
        );

        // Remove superseded pending outbox events for this vendor before enqueueing DELETE
        await txn.runAsync(
          `DELETE FROM sync_outbox WHERE entity_type = 'VENDOR' AND entity_id = ?`,
          vendorId
        );
      }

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

      for (const vendorId of vendorIds) {
        await enqueueOutboxEvent(txn, {
          entityType: 'VENDOR',
          entityId: vendorId,
          operation: 'DELETE',
          payload: {
            id: vendorId,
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

  async hardDeleteSyncedVendors(vendorIds: string[]): Promise<void> {
    if (vendorIds.length === 0) {
      return;
    }
    const placeholders = vendorIds.map(() => '?').join(', ');
    await runWriteTransaction(async (txn) => {
      await txn.runAsync(
        `DELETE FROM vendor_notes WHERE vendor_id IN (${placeholders})`,
        ...vendorIds
      );
      await txn.runAsync(
        `DELETE FROM call_logs WHERE vendor_id IN (${placeholders})`,
        ...vendorIds
      );
      await txn.runAsync(
        `DELETE FROM vendors WHERE id IN (${placeholders})`,
        ...vendorIds
      );
    });
    await runSerializedDbWrite(async (dbWrite) => {
      await dbWrite.runAsync('PRAGMA wal_checkpoint(PASSIVE);');
    });
  },

  async reconcileWithServerVendorIds(activeServerIds: string[]): Promise<void> {
    const idSet = new Set(activeServerIds);
    await runWriteTransaction(async (txn) => {
      const localSynced = await txn.getAllAsync<{ id: string }>(
        `SELECT id FROM vendors WHERE sync_status != 'PENDING'`
      );
      const staleIds = localSynced
        .map((row) => row.id)
        .filter((id) => !idSet.has(id));
      if (staleIds.length === 0) {
        return;
      }
      const placeholders = staleIds.map(() => '?').join(', ');
      const staleLogs = await txn.getAllAsync<{ id: string }>(
        `SELECT id FROM call_logs WHERE vendor_id IN (${placeholders})`,
        ...staleIds
      );
      const staleNotes = await txn.getAllAsync<{ id: string }>(
        `SELECT id FROM vendor_notes WHERE vendor_id IN (${placeholders})`,
        ...staleIds
      );
      await txn.runAsync(
        `DELETE FROM sync_outbox WHERE entity_type = 'VENDOR' AND entity_id IN (${placeholders})`,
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
        `DELETE FROM vendor_notes WHERE vendor_id IN (${placeholders})`,
        ...staleIds
      );
      await txn.runAsync(
        `DELETE FROM call_logs WHERE vendor_id IN (${placeholders})`,
        ...staleIds
      );
      await txn.runAsync(
        `DELETE FROM vendors WHERE id IN (${placeholders})`,
        ...staleIds
      );
    });
  },

  async upsertVendorsFromServer(serverVendors: ApiVendorDto[]): Promise<void> {
    if (serverVendors.length === 0) {
      return;
    }

    await runWriteTransaction(async (txn) => {
      for (let i = 0; i < serverVendors.length; i += 1) {
        const dto = serverVendors[i];
        const services = dto.category ? [dto.category] : [];
        const phoneInt64Num = Number(dto.phoneInt64 || '0');
        const tone = getAvatarToneForIndex(i);
        const ownerName = dto.ownerProfile?.name ?? null;
        const ownerCompany = dto.ownerProfile?.companyName ?? null;
        const ownerServicesJson = JSON.stringify(dto.ownerProfile?.services ?? []);
        const ownerAvatar = dto.ownerProfile?.avatarUrl ?? null;

        await txn.runAsync(
          `INSERT INTO vendors (
             id, user_id, name, company_name, memory_tag, category,
             phone_raw, phone_e164, phone_int64, services_json,
             last_note_snippet, avatar_tone, location, payment_terms,
             owner_name, owner_company_name, owner_services_json, owner_avatar_url,
             sync_status, deleted_at, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL, NULL, ?, ?, ?, ?, 'SYNCED', ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             company_name = excluded.company_name,
             memory_tag = excluded.memory_tag,
             category = excluded.category,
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
           WHERE vendors.sync_status != 'PENDING'`,
          dto.id,
          dto.userId,
          dto.name,
          dto.companyName ?? null,
          dto.memoryTag,
          dto.category,
          dto.phoneRaw,
          dto.phoneE164,
          phoneInt64Num,
          JSON.stringify(services),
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

  async syncServerOwnerProfiles(serverVendors: ApiVendorDto[]): Promise<void> {
    if (serverVendors.length === 0) {
      return;
    }

    await runWriteTransaction(async (txn) => {
      for (const dto of serverVendors) {
        const ownerName = dto.ownerProfile?.name ?? null;
        const ownerCompany = dto.ownerProfile?.companyName ?? null;
        const ownerServicesJson = JSON.stringify(dto.ownerProfile?.services ?? []);
        const ownerAvatar = dto.ownerProfile?.avatarUrl ?? null;

        await txn.runAsync(
          `UPDATE vendors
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

  async markVendorsSynced(ids: string[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    const placeholders = ids.map(() => '?').join(', ');
    await runSerializedDbWrite(async (db) => {
      await db.runAsync(
        `UPDATE vendors SET sync_status = 'SYNCED' WHERE id IN (${placeholders})`,
        ...ids
      );
    });
  },

  async getCallerDirectoryEntries(
    contactIndex: ContactIndexCache | null = null,
    userId?: string
  ): Promise<CallerDirectoryEntry[]> {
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

    const rows = await db.getAllAsync<RawVendorRow>(
      `SELECT *
       FROM vendors
       WHERE user_id = ? AND deleted_at IS NULL AND phone_int64 > 0`,
      scopedUserId
    );

    const callRows = await db.getAllAsync<{
      vendor_id: string;
      direction: string;
      duration_seconds: number;
      called_at: string;
    }>(
      `SELECT vendor_id, direction, duration_seconds, called_at
       FROM call_logs
       WHERE user_id = ? AND deleted_at IS NULL
       ORDER BY called_at DESC`,
      scopedUserId
    );

    const latestCallSummaryMap = new Map<string, string>();
    for (const c of callRows) {
      if (latestCallSummaryMap.has(c.vendor_id)) {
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
      latestCallSummaryMap.set(c.vendor_id, `${dayLabel} • ${statusText}`);
    }

    return rows
      .map((row, index) => {
        const mappedVendor = mapVendorRow(row, index, null);
        const deviceContact = matchDeviceContactFromIndex(contactIndex, mappedVendor);
        const merged = mergeDeviceContactWithVendor(mappedVendor, deviceContact);
        const phoneInt64Str = String(row.phone_int64);
        const categoryText = merged.services.join(', ');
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
          category: categoryText,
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
