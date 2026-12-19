import type { ApiCallLogDto } from '../api/client';
import type { CallLogEntry, CallLogNote, FollowUpStatus } from '../models/CallLog';
import type { SyncStatus } from '../models/User';
import type { CallDirection } from '../models/Vendor';
import {
  formatDateGroupFromIso,
  formatDurationLabel,
  formatTimeLabelFromIso,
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

export const callLogRepo = {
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
