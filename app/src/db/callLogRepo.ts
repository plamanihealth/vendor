import type { ApiCallLogDto } from '../api/client';
import type { CallLogEntry, CallLogNote, FollowUpStatus } from '../models/CallLog';
import type { SyncStatus } from '../models/User';
import type { CallDirection, MyContact } from '../models/Vendor';
import {
  formatDateGroupFromIso,
  formatDurationLabel,
  formatTimeLabelFromIso,
  getAvatarToneForIndex,
} from '../utils/formatters';
import { generateUuid } from '../utils/uuid';
import { getDatabase, runSerializedDbWrite, runWriteTransaction } from './database';
import { enqueueOutboxEvent } from './outboxRepo';

interface RawCallLogRow {
  id: string;
  user_id: string;
  contact_id: string;
  os_call_key: string | null;
  direction: string;
  duration_seconds: number;
  called_at: string;
  sync_status: string;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

interface RawNoteRow {
  id: string;
  contact_id: string | null;
  call_log_id: string | null;
  content: string;
  noted_at: string;
  follow_up_at: string | null;
  follow_up_status: string | null;
  deleted_at: string | null;
  sync_status: string;
  updated_at: string;
}

function parseFollowUpStatus(raw: string | null): FollowUpStatus | null {
  if (raw === 'PENDING' || raw === 'DONE' || raw === 'CLEARED') {
    return raw;
  }
  return null;
}

export function toBackendDirection(
  direction: CallDirection
): 'INCOMING' | 'OUTGOING' | 'MISSED' | 'MANUAL' {
  if (direction === 'incoming') return 'INCOMING';
  if (direction === 'missed') return 'MISSED';
  if (direction === 'manual') return 'MANUAL';
  return 'OUTGOING';
}

export function fromBackendDirection(
  direction: string
): CallDirection {
  const upper = direction.toUpperCase();
  if (upper === 'INCOMING') return 'incoming';
  if (upper === 'MISSED') return 'missed';
  if (upper === 'MANUAL') return 'manual';
  return 'outgoing';
}

export interface CreateCallLogLocalInput {
  userId: string;
  contactId: string;
  direction: CallDirection;
  durationSeconds?: number;
  calledAt?: string;
  osCallKey?: string | null;
}

const SQLITE_IN_CHUNK_SIZE = 400;

async function replacePendingWithDeleteOutbox(
  txn: Parameters<Parameters<typeof runWriteTransaction>[0]>[0],
  entityType: 'CALL_LOG' | 'NOTE',
  entityIds: string[],
  now: string
): Promise<void> {
  for (let i = 0; i < entityIds.length; i += SQLITE_IN_CHUNK_SIZE) {
    const chunk = entityIds.slice(i, i + SQLITE_IN_CHUNK_SIZE);
    const placeholders = chunk.map(() => '?').join(', ');
    await txn.runAsync(
      `DELETE FROM sync_outbox
       WHERE entity_type = ? AND entity_id IN (${placeholders})`,
      entityType,
      ...chunk
    );
  }

  for (const id of entityIds) {
    await enqueueOutboxEvent(txn, {
      entityType,
      entityId: id,
      operation: 'DELETE',
      payload: {
        id,
        clientUpdatedAt: now,
      },
      createdAt: now,
    });
  }
}

export interface CallLogCursor {
  calledAt: string;
  id: string;
}

export interface RecentCallRecord {
  callLog: CallLogEntry;
  contact: MyContact;
}

export interface RecentsPageResult {
  items: RecentCallRecord[];
  nextCursor: CallLogCursor | null;
  hasMore: boolean;
}

export interface ContactTimelinePageResult {
  items: CallLogEntry[];
  nextCursor: CallLogCursor | null;
  hasMore: boolean;
}

interface RawRecentJoinedRow extends RawCallLogRow {
  c_name: string;
  c_company_name: string | null;
  c_memory_tag: string | null;
  c_phone_raw: string;
  c_phone_e164: string;
  c_phone_int64: number;
  c_services_json: string;
  c_last_note_snippet: string | null;
  c_avatar_tone: string | null;
  c_location: string | null;
  c_payment_terms: string | null;
  c_owner_name: string | null;
  c_owner_company_name: string | null;
  c_owner_services_json: string | null;
  c_owner_avatar_url: string | null;
  c_sync_status: string;
  c_deleted_at: string | null;
  c_created_at: string;
  c_updated_at: string;
}

function normalizeSearchDigits(rawQuery: string): string {
  const digits = rawQuery.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits;
}

function parseServicesArray(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

export const callLogRepo = {
  async getHasAnyCallLogs(userId: string): Promise<boolean> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ one: number }>(
      `SELECT 1 AS one
       FROM call_logs
       WHERE user_id = ? AND deleted_at IS NULL AND direction != 'MANUAL'
       LIMIT 1`,
      userId
    );
    return Boolean(row);
  },

  async getBoundedMissedCount(userId: string): Promise<number> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt
       FROM (
         SELECT 1
         FROM call_logs
         WHERE user_id = ? AND deleted_at IS NULL AND direction = 'MISSED'
         LIMIT 1000
       )`,
      userId
    );
    return row?.cnt ?? 0;
  },

  async getRecentsPage(params: {
    userId: string;
    onlyMissed: boolean;
    searchQuery?: string;
    cursor?: CallLogCursor | null;
    limit?: number;
  }): Promise<RecentsPageResult> {
    const db = await getDatabase();
    const limit = params.limit ?? 50;
    const cleanQuery = params.searchQuery?.trim() ?? '';
    const searchLike = `%${cleanQuery.toLowerCase()}%`;
    const phoneDigits = normalizeSearchDigits(cleanQuery);
    const phoneLike = `%${phoneDigits}%`;

    const whereParts: string[] = [
      'c.user_id = ?',
      'c.deleted_at IS NULL',
      'm.deleted_at IS NULL',
      params.onlyMissed ? "c.direction = 'MISSED'" : "c.direction != 'MANUAL'",
    ];
    const sqlArgs: Array<string | number> = [params.userId];

    if (cleanQuery.length > 0) {
      if (phoneDigits.length >= 3) {
        whereParts.push(
          `(LOWER(m.name) LIKE ? OR LOWER(COALESCE(m.company_name, '')) LIKE ? OR LOWER(COALESCE(m.memory_tag, '')) LIKE ? OR LOWER(m.phone_raw) LIKE ? OR CAST(m.phone_int64 AS TEXT) LIKE ?)`
        );
        sqlArgs.push(searchLike, searchLike, searchLike, searchLike, phoneLike);
      } else {
        whereParts.push(
          `(LOWER(m.name) LIKE ? OR LOWER(COALESCE(m.company_name, '')) LIKE ? OR LOWER(COALESCE(m.memory_tag, '')) LIKE ? OR LOWER(m.phone_raw) LIKE ?)`
        );
        sqlArgs.push(searchLike, searchLike, searchLike, searchLike);
      }
    }

    if (params.cursor) {
      whereParts.push(`(c.called_at, c.id) < (?, ?)`);
      sqlArgs.push(params.cursor.calledAt, params.cursor.id);
    }

    sqlArgs.push(limit + 1);

    const rows = await db.getAllAsync<RawRecentJoinedRow>(
      `SELECT
         c.*,
         m.name AS c_name,
         m.company_name AS c_company_name,
         m.memory_tag AS c_memory_tag,
         m.phone_raw AS c_phone_raw,
         m.phone_e164 AS c_phone_e164,
         m.phone_int64 AS c_phone_int64,
         m.services_json AS c_services_json,
         m.last_note_snippet AS c_last_note_snippet,
         m.avatar_tone AS c_avatar_tone,
         m.location AS c_location,
         m.payment_terms AS c_payment_terms,
         m.owner_name AS c_owner_name,
         m.owner_company_name AS c_owner_company_name,
         m.owner_services_json AS c_owner_services_json,
         m.owner_avatar_url AS c_owner_avatar_url,
         m.sync_status AS c_sync_status,
         m.deleted_at AS c_deleted_at,
         m.created_at AS c_created_at,
         m.updated_at AS c_updated_at
       FROM call_logs c
       INNER JOIN my_contacts m ON m.id = c.contact_id
       WHERE ${whereParts.join(' AND ')}
       ORDER BY c.called_at DESC, c.id DESC
       LIMIT ?`,
      ...sqlArgs
    );

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;

    const items: RecentCallRecord[] = pageRows.map((row, idx) => {
      const direction = fromBackendDirection(row.direction);
      const calledMs = new Date(row.called_at).getTime();
      const ownerServices = parseServicesArray(row.c_owner_services_json);
      const hasOwnerProfile =
        row.c_owner_name !== null ||
        row.c_owner_company_name !== null ||
        ownerServices.length > 0 ||
        row.c_owner_avatar_url !== null;

      const tone =
        row.c_avatar_tone === 'secondary' ||
        row.c_avatar_tone === 'tertiary' ||
        row.c_avatar_tone === 'primary' ||
        row.c_avatar_tone === 'action' ||
        row.c_avatar_tone === 'neutral'
          ? row.c_avatar_tone
          : getAvatarToneForIndex(idx);

      const callLog: CallLogEntry = {
        id: row.id,
        contactId: row.contact_id,
        osCallKey: row.os_call_key,
        direction,
        durationSeconds: row.duration_seconds,
        timeLabel: formatTimeLabelFromIso(row.called_at),
        durationLabel: formatDurationLabel(row.duration_seconds, direction),
        dateGroup: formatDateGroupFromIso(row.called_at),
        calledAt: row.called_at,
        timestampMs: Number.isNaN(calledMs) ? Date.now() : calledMs,
        syncStatus: row.sync_status as SyncStatus,
        notes: [],
      };

      const contact: MyContact = {
        id: row.contact_id,
        userId: row.user_id,
        name: row.c_name,
        company: row.c_company_name ?? '',
        memoryTag: row.c_memory_tag?.trim() ?? '',
        services: parseServicesArray(row.c_services_json),
        phone: row.c_phone_raw,
        phoneE164: row.c_phone_e164,
        phoneInt64: String(row.c_phone_int64),
        lastNoteSnippet: row.c_last_note_snippet,
        callDirection: direction,
        lastCallTime: callLog.timeLabel,
        dateGroup: callLog.dateGroup,
        avatarTone: tone,
        location: row.c_location ?? undefined,
        paymentTerms: row.c_payment_terms ?? undefined,
        ownerProfile: hasOwnerProfile
          ? {
              name: row.c_owner_name ?? '',
              companyName: row.c_owner_company_name,
              services: ownerServices,
              avatarUrl: row.c_owner_avatar_url,
            }
          : null,
        syncStatus: row.c_sync_status as SyncStatus,
        deletedAt: row.c_deleted_at,
        createdAt: row.c_created_at,
        updatedAt: row.c_updated_at,
      };

      return { callLog, contact };
    });

    const lastRow = pageRows[pageRows.length - 1];
    return {
      items,
      nextCursor:
        hasMore && lastRow
          ? { calledAt: lastRow.called_at, id: lastRow.id }
          : null,
      hasMore,
    };
  },

  async getContactTimelineFlags(
    userId: string,
    contactId: string
  ): Promise<{ hasCallLogs: boolean; hasChatLogs: boolean }> {
    const db = await getDatabase();
    const [anyLog, anyNote] = await Promise.all([
      db.getFirstAsync<{ one: number }>(
        `SELECT 1 AS one FROM call_logs
         WHERE user_id = ? AND contact_id = ? AND deleted_at IS NULL
         LIMIT 1`,
        userId,
        contactId
      ),
      db.getFirstAsync<{ one: number }>(
        `SELECT 1 AS one FROM contact_notes
         WHERE user_id = ? AND contact_id = ? AND deleted_at IS NULL AND call_log_id IS NOT NULL
         LIMIT 1`,
        userId,
        contactId
      ),
    ]);
    return {
      hasCallLogs: Boolean(anyLog),
      hasChatLogs: Boolean(anyNote),
    };
  },

  async getContactTimelinePage(params: {
    userId: string;
    contactId: string;
    onlyWithNotes: boolean;
    cursor?: CallLogCursor | null;
    limit?: number;
  }): Promise<ContactTimelinePageResult> {
    const db = await getDatabase();
    const limit = params.limit ?? 50;
    const whereParts: string[] = [
      'c.user_id = ?',
      'c.contact_id = ?',
      'c.deleted_at IS NULL',
    ];
    const sqlArgs: Array<string | number> = [params.userId, params.contactId];

    if (params.onlyWithNotes) {
      whereParts.push(
        `EXISTS (SELECT 1 FROM contact_notes n WHERE n.call_log_id = c.id AND n.deleted_at IS NULL)`
      );
    }

    if (params.cursor) {
      whereParts.push(`(c.called_at, c.id) < (?, ?)`);
      sqlArgs.push(params.cursor.calledAt, params.cursor.id);
    }

    sqlArgs.push(limit + 1);

    const logRows = await db.getAllAsync<RawCallLogRow>(
      `SELECT c.* FROM call_logs c
       WHERE ${whereParts.join(' AND ')}
       ORDER BY c.called_at DESC, c.id DESC
       LIMIT ?`,
      ...sqlArgs
    );

    const hasMore = logRows.length > limit;
    const pageRows = hasMore ? logRows.slice(0, limit) : logRows;

    const notesByLogId = new Map<string, CallLogNote[]>();
    if (pageRows.length > 0) {
      const logIds = pageRows.map((row) => row.id);
      const placeholders = logIds.map(() => '?').join(', ');
      const noteRows = await db.getAllAsync<RawNoteRow>(
        `SELECT id, contact_id, call_log_id, content, noted_at,
                follow_up_at, follow_up_status, deleted_at, sync_status, updated_at
         FROM contact_notes
         WHERE call_log_id IN (${placeholders}) AND deleted_at IS NULL
         ORDER BY noted_at DESC, id DESC`,
        ...logIds
      );

      for (const note of noteRows) {
        if (!note.call_log_id) continue;
        const list = notesByLogId.get(note.call_log_id) ?? [];
        list.push({
          id: note.id,
          contactId: note.contact_id,
          callLogId: note.call_log_id,
          text: note.content,
          timestamp: formatTimeLabelFromIso(note.noted_at),
          notedAt: note.noted_at,
          followUpAt: note.follow_up_at,
          followUpStatus: parseFollowUpStatus(note.follow_up_status),
          deletedAt: note.deleted_at,
          syncStatus: note.sync_status as SyncStatus,
          updatedAt: note.updated_at,
        });
        notesByLogId.set(note.call_log_id, list);
      }
    }

    const items: CallLogEntry[] = pageRows.map((row) => {
      const direction = fromBackendDirection(row.direction);
      const calledMs = new Date(row.called_at).getTime();
      return {
        id: row.id,
        contactId: row.contact_id,
        osCallKey: row.os_call_key,
        direction,
        durationSeconds: row.duration_seconds,
        timeLabel: formatTimeLabelFromIso(row.called_at),
        durationLabel: formatDurationLabel(row.duration_seconds, direction),
        dateGroup: formatDateGroupFromIso(row.called_at),
        calledAt: row.called_at,
        timestampMs: Number.isNaN(calledMs) ? Date.now() : calledMs,
        syncStatus: row.sync_status as SyncStatus,
        notes: notesByLogId.get(row.id) ?? [],
      };
    });

    const lastRow = pageRows[pageRows.length - 1];
    return {
      items,
      nextCursor:
        hasMore && lastRow
          ? { calledAt: lastRow.called_at, id: lastRow.id }
          : null,
      hasMore,
    };
  },

  async getActiveCallLogsByContactMap(
    userId?: string
  ): Promise<Record<string, CallLogEntry[]>> {
    const db = await getDatabase();
    let scopedUserId = userId;
    if (scopedUserId === undefined) {
      const profileRow = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM user_profile LIMIT 1'
      );
      scopedUserId = profileRow?.id ?? '';
    }
    if (!scopedUserId) {
      return {};
    }

    const logRows = await db.getAllAsync<RawCallLogRow>(
      `SELECT * FROM call_logs
       WHERE user_id = ? AND deleted_at IS NULL
       ORDER BY called_at DESC`,
      scopedUserId
    );

    const noteRows = await db.getAllAsync<RawNoteRow>(
      `SELECT id, contact_id, call_log_id, content, noted_at,
              follow_up_at, follow_up_status, deleted_at, sync_status, updated_at
       FROM contact_notes
       WHERE user_id = ? AND deleted_at IS NULL AND call_log_id IS NOT NULL
       ORDER BY noted_at DESC, created_at DESC`,
      scopedUserId
    );

    const notesByLogId = new Map<string, CallLogNote[]>();
    for (const note of noteRows) {
      if (!note.call_log_id) {
        continue;
      }
      const list = notesByLogId.get(note.call_log_id) ?? [];
      list.push({
        id: note.id,
        contactId: note.contact_id,
        callLogId: note.call_log_id,
        text: note.content,
        timestamp: formatTimeLabelFromIso(note.noted_at),
        notedAt: note.noted_at,
        followUpAt: note.follow_up_at,
        followUpStatus: parseFollowUpStatus(note.follow_up_status),
        deletedAt: note.deleted_at,
        syncStatus: note.sync_status as SyncStatus,
        updatedAt: note.updated_at,
      });
      notesByLogId.set(note.call_log_id, list);
    }

    const result: Record<string, CallLogEntry[]> = {};
    for (const row of logRows) {
      const direction = fromBackendDirection(row.direction);
      const calledMs = new Date(row.called_at).getTime();
      const entry: CallLogEntry = {
        id: row.id,
        contactId: row.contact_id,
        osCallKey: row.os_call_key,
        direction,
        durationSeconds: row.duration_seconds,
        timeLabel: formatTimeLabelFromIso(row.called_at),
        durationLabel: formatDurationLabel(row.duration_seconds, direction),
        dateGroup: formatDateGroupFromIso(row.called_at),
        calledAt: row.called_at,
        timestampMs: Number.isNaN(calledMs) ? Date.now() : calledMs,
        syncStatus: row.sync_status as SyncStatus,
        notes: notesByLogId.get(row.id) ?? [],
      };

      const existingList = result[row.contact_id] ?? [];
      existingList.push(entry);
      result[row.contact_id] = existingList;
    }

    return result;
  },

  async createCallLogLocally(
    input: CreateCallLogLocalInput
  ): Promise<CallLogEntry | null> {
    const logId = generateUuid();
    const now = new Date().toISOString();
    const calledAt = input.calledAt ?? now;
    const durationSeconds = Math.max(0, Math.round(input.durationSeconds ?? 0));
    const backendDirection = toBackendDirection(input.direction);
    let inserted = false;

    await runWriteTransaction(async (txn) => {
      if (input.osCallKey) {
        const existingByOsKey = await txn.getFirstAsync<{ id: string }>(
          'SELECT id FROM call_logs WHERE os_call_key = ? LIMIT 1',
          input.osCallKey
        );
        if (existingByOsKey) {
          return;
        }

        // Only deduplicate across state-machine fallbacks (`sm_%`) vs OS CallLog rows (`os_cl_%`)
        // so consecutive redials (`os_cl_%` vs `os_cl_%`) within 15s are preserved.
        const isStateMachineKey = input.osCallKey.startsWith('sm_');
        const isOsCallLogKey = input.osCallKey.startsWith('os_cl_');
        if (isStateMachineKey || isOsCallLogKey) {
          const conflictingKeyPattern = isStateMachineKey ? 'os_cl_%' : 'sm_%';
          const existingCrossSourceCall = await txn.getFirstAsync<{ id: string }>(
            `SELECT id FROM call_logs
             WHERE contact_id = ?
               AND deleted_at IS NULL
               AND (
                 os_call_key LIKE ?
                 ${isStateMachineKey ? "OR os_call_key LIKE 'sm_%'" : ''}
               )
               AND ABS(strftime('%s', called_at) - strftime('%s', ?)) <= 15
             LIMIT 1`,
            input.contactId,
            conflictingKeyPattern,
            calledAt
          );
          if (existingCrossSourceCall) {
            return;
          }
        }
      }

      await txn.runAsync(
        `INSERT INTO call_logs (
           id, user_id, contact_id, os_call_key, direction, duration_seconds,
           called_at, sync_status, deleted_at, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING', NULL, ?, ?)`,
        logId,
        input.userId,
        input.contactId,
        input.osCallKey ?? null,
        backendDirection,
        durationSeconds,
        calledAt,
        now,
        now
      );

      await enqueueOutboxEvent(txn, {
        entityType: 'CALL_LOG',
        entityId: logId,
        operation: 'CREATE',
        payload: {
          id: logId,
          clientUpdatedAt: now,
          payload: {
            contactId: input.contactId,
            osCallKey: input.osCallKey ?? null,
            direction: backendDirection,
            durationSeconds,
            calledAt,
          },
        },
        createdAt: now,
      });

      inserted = true;
    });

    if (!inserted) {
      return null;
    }

    const calledMs = new Date(calledAt).getTime();
    return {
      id: logId,
      contactId: input.contactId,
      osCallKey: input.osCallKey ?? null,
      direction: input.direction,
      durationSeconds,
      timeLabel: formatTimeLabelFromIso(calledAt),
      durationLabel: formatDurationLabel(durationSeconds, input.direction),
      dateGroup: formatDateGroupFromIso(calledAt),
      calledAt,
      timestampMs: Number.isNaN(calledMs) ? Date.now() : calledMs,
      syncStatus: 'PENDING',
      notes: [],
    };
  },

  async softDeleteCallLogLocally(logId: string): Promise<void> {
    const now = new Date().toISOString();

    await runWriteTransaction(async (txn) => {
      await txn.runAsync(
        `UPDATE call_logs
         SET deleted_at = ?, sync_status = 'PENDING', updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`,
        now,
        now,
        logId
      );

      await replacePendingWithDeleteOutbox(txn, 'CALL_LOG', [logId], now);
    });
  },

  async softDeleteEmptyContactCallLogsLocally(contactId: string): Promise<number> {
    const now = new Date().toISOString();
    let deletedCount = 0;

    await runWriteTransaction(async (txn) => {
      const emptyRows = await txn.getAllAsync<{ id: string }>(
        `SELECT cl.id
         FROM call_logs cl
         WHERE cl.contact_id = ?
           AND cl.deleted_at IS NULL
           AND NOT EXISTS (
             SELECT 1 FROM contact_notes cn
             WHERE cn.call_log_id = cl.id AND cn.deleted_at IS NULL
           )`,
        contactId
      );
      if (emptyRows.length === 0) {
        return;
      }

      deletedCount = emptyRows.length;
      await txn.runAsync(
        `UPDATE call_logs
         SET deleted_at = ?, sync_status = 'PENDING', updated_at = ?
         WHERE contact_id = ?
           AND deleted_at IS NULL
           AND NOT EXISTS (
             SELECT 1 FROM contact_notes cn
             WHERE cn.call_log_id = call_logs.id AND cn.deleted_at IS NULL
           )`,
        now,
        now,
        contactId
      );

      await replacePendingWithDeleteOutbox(
        txn,
        'CALL_LOG',
        emptyRows.map((row) => row.id),
        now
      );
    });

    return deletedCount;
  },

  async softDeleteContactCallLogsLocally(contactId: string): Promise<number> {
    const now = new Date().toISOString();
    let deletedCount = 0;

    await runWriteTransaction(async (txn) => {
      const activeCallRows = await txn.getAllAsync<{ id: string }>(
        'SELECT id FROM call_logs WHERE contact_id = ? AND deleted_at IS NULL',
        contactId
      );
      const activeNoteRows = await txn.getAllAsync<{ id: string }>(
        'SELECT id FROM contact_notes WHERE contact_id = ? AND deleted_at IS NULL',
        contactId
      );
      if (activeCallRows.length === 0 && activeNoteRows.length === 0) {
        return;
      }

      deletedCount = activeCallRows.length + activeNoteRows.length;

      if (activeCallRows.length > 0) {
        await txn.runAsync(
          `UPDATE call_logs
           SET deleted_at = ?, sync_status = 'PENDING', updated_at = ?
           WHERE contact_id = ? AND deleted_at IS NULL`,
          now,
          now,
          contactId
        );

        await replacePendingWithDeleteOutbox(
          txn,
          'CALL_LOG',
          activeCallRows.map((row) => row.id),
          now
        );
      }

      if (activeNoteRows.length > 0) {
        await txn.runAsync(
          `UPDATE contact_notes
           SET deleted_at = ?, sync_status = 'PENDING', updated_at = ?
           WHERE contact_id = ? AND deleted_at IS NULL`,
          now,
          now,
          contactId
        );

        await replacePendingWithDeleteOutbox(
          txn,
          'NOTE',
          activeNoteRows.map((row) => row.id),
          now
        );
      }

      await txn.runAsync(
        `UPDATE my_contacts
         SET last_note_snippet = NULL, updated_at = ?
         WHERE id = ?`,
        now,
        contactId
      );
    });

    return deletedCount;
  },

  async clearAllCallLogsLocally(): Promise<void> {
    const now = new Date().toISOString();

    await runWriteTransaction(async (txn) => {
      const activeRows = await txn.getAllAsync<{ id: string }>(
        `SELECT id FROM call_logs WHERE deleted_at IS NULL AND direction != 'MANUAL'`
      );
      if (activeRows.length === 0) {
        return;
      }

      await txn.runAsync(
        `UPDATE call_logs
         SET deleted_at = ?, sync_status = 'PENDING', updated_at = ?
         WHERE deleted_at IS NULL AND direction != 'MANUAL'`,
        now,
        now
      );

      await replacePendingWithDeleteOutbox(
        txn,
        'CALL_LOG',
        activeRows.map((row) => row.id),
        now
      );
    });
  },

  async upsertCallLogsFromServer(serverLogs: ApiCallLogDto[]): Promise<void> {
    if (serverLogs.length === 0) {
      return;
    }

    await runWriteTransaction(async (txn) => {
      for (const dto of serverLogs) {
        await txn.runAsync(
          `INSERT INTO call_logs (
             id, user_id, contact_id, os_call_key, direction, duration_seconds,
             called_at, sync_status, deleted_at, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, 'SYNCED', ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             contact_id = excluded.contact_id,
             os_call_key = COALESCE(excluded.os_call_key, call_logs.os_call_key),
             direction = excluded.direction,
             duration_seconds = excluded.duration_seconds,
             called_at = excluded.called_at,
             sync_status = 'SYNCED',
             deleted_at = excluded.deleted_at,
             updated_at = excluded.updated_at
           WHERE call_logs.sync_status != 'PENDING'`,
          dto.id,
          dto.userId,
          dto.contactId,
          dto.osCallKey,
          dto.direction,
          dto.durationSeconds,
          dto.calledAt,
          dto.deletedAt,
          dto.createdAt,
          dto.updatedAt
        );
      }
    });
  },

  async markCallLogsSynced(ids: string[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    const placeholders = ids.map(() => '?').join(', ');
    await runSerializedDbWrite(async (db) => {
      await db.runAsync(
        `UPDATE call_logs SET sync_status = 'SYNCED' WHERE id IN (${placeholders})`,
        ...ids
      );
    });
  },
};
