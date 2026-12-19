import type * as SQLite from 'expo-sqlite';

import type { ApiVendorNoteDto } from '../api/client';
import type { CallLogNote, FollowUpStatus } from '../models/CallLog';
import type { SyncStatus } from '../models/User';
import { formatTimeLabelFromIso } from '../utils/formatters';
import { generateUuid } from '../utils/uuid';
import { getDatabase, runSerializedDbWrite, runWriteTransaction } from './database';
import { enqueueOutboxEvent } from './outboxRepo';

type SqlExecutor = Pick<SQLite.SQLiteDatabase, 'runAsync' | 'getFirstAsync'>;

interface RawActiveNoteRow {
  id: string;
  user_id: string;
  vendor_id: string;
  call_log_id: string | null;
  content: string;
  noted_at: string;
  follow_up_at: string | null;
  follow_up_status: string | null;
  deleted_at: string | null;
  sync_status: string;
  updated_at: string;
}

function normalizeFollowUpStatus(raw: string | null): FollowUpStatus | null {
  if (raw === 'PENDING' || raw === 'DONE' || raw === 'CLEARED') {
    return raw;
  }
  return null;
}

async function refreshVendorLastNoteSnippet(
  executor: SqlExecutor,
  vendorId: string
): Promise<void> {
  const latest = await executor.getFirstAsync<{ content: string }>(
    `SELECT content FROM vendor_notes
     WHERE vendor_id = ? AND deleted_at IS NULL
     ORDER BY noted_at DESC, updated_at DESC
     LIMIT 1`,
    vendorId
  );

  await executor.runAsync(
    `UPDATE vendors SET last_note_snippet = ? WHERE id = ?`,
    latest?.content ?? null,
    vendorId
  );
}

export const noteRepo = {
  async getActiveNotesByVendorMap(
    userId?: string
  ): Promise<Record<string, CallLogNote[]>> {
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

    const rows = await db.getAllAsync<RawActiveNoteRow>(
      `SELECT id, user_id, vendor_id, call_log_id, content, noted_at,
              follow_up_at, follow_up_status, deleted_at, sync_status, updated_at
       FROM vendor_notes
       WHERE user_id = ? AND deleted_at IS NULL
       ORDER BY noted_at ASC, created_at ASC`,
      scopedUserId
    );

    const result: Record<string, CallLogNote[]> = {};
    for (const row of rows) {
      const list = result[row.vendor_id] ?? [];
      list.push({
        id: row.id,
        vendorId: row.vendor_id,
        callLogId: row.call_log_id,
        text: row.content,
        timestamp: formatTimeLabelFromIso(row.noted_at),
        notedAt: row.noted_at,
        followUpAt: row.follow_up_at,
        followUpStatus: normalizeFollowUpStatus(row.follow_up_status),
        deletedAt: row.deleted_at,
        syncStatus: row.sync_status as SyncStatus,
        updatedAt: row.updated_at,
      });
      result[row.vendor_id] = list;
    }

    return result;
  },

  async createNoteLocally(params: {
    userId: string;
    vendorId: string;
    callLogId: string | null;
    content: string;
    followUpAt?: string | null;
  }): Promise<CallLogNote> {
    const noteId = generateUuid();
    const now = new Date().toISOString();
    const trimmed = params.content.trim();
    const followUpAt = params.followUpAt ?? null;
    const followUpStatus: FollowUpStatus | null = followUpAt ? 'PENDING' : null;

    await runWriteTransaction(async (txn) => {
      await txn.runAsync(
        `INSERT INTO vendor_notes (
           id, user_id, vendor_id, call_log_id, content, noted_at,
           follow_up_at, follow_up_status, sync_status, deleted_at, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', NULL, ?, ?)`,
        noteId,
        params.userId,
        params.vendorId,
        params.callLogId,
        trimmed,
        now,
        followUpAt,
        followUpStatus,
        now,
        now
      );

      await refreshVendorLastNoteSnippet(txn, params.vendorId);

      await enqueueOutboxEvent(txn, {
        entityType: 'NOTE',
        entityId: noteId,
        operation: 'CREATE',
        payload: {
          id: noteId,
          clientUpdatedAt: now,
          payload: {
            vendorId: params.vendorId,
            callLogId: params.callLogId,
            content: trimmed,
            notedAt: now,
            followUpAt,
            followUpStatus,
          },
        },
        createdAt: now,
      });
    });

    return {
      id: noteId,
      vendorId: params.vendorId,
      callLogId: params.callLogId,
      text: trimmed,
      timestamp: formatTimeLabelFromIso(now),
      notedAt: now,
      followUpAt,
      followUpStatus,
      deletedAt: null,
      syncStatus: 'PENDING',
      updatedAt: now,
    };
  },

  async updateNoteLocally(
    noteId: string,
    input:
      | string
      | {
          content: string;
          followUpAt?: string | null;
          followUpStatus?: FollowUpStatus | null;
        }
  ): Promise<void> {
    const params = typeof input === 'string' ? { content: input } : input;
    const db = await getDatabase();
    const existing = await db.getFirstAsync<{
      vendor_id: string;
      call_log_id: string | null;
      noted_at: string;
      follow_up_at: string | null;
      follow_up_status: string | null;
    }>(
      `SELECT vendor_id, call_log_id, noted_at, follow_up_at, follow_up_status
       FROM vendor_notes WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
      noteId
    );
    if (!existing) {
      return;
    }

    const now = new Date().toISOString();
    const trimmed = params.content.trim();
    const hasFollowUpAtArg = params.followUpAt !== undefined;
    const resolvedFollowUpAt = hasFollowUpAtArg
      ? params.followUpAt ?? null
      : existing.follow_up_at;
    const existingStatus = normalizeFollowUpStatus(existing.follow_up_status);
    const resolvedFollowUpStatus: FollowUpStatus | null =
      resolvedFollowUpAt === null
        ? null
        : params.followUpStatus !== undefined
          ? params.followUpStatus
          : hasFollowUpAtArg && params.followUpAt !== existing.follow_up_at
            ? 'PENDING'
            : existingStatus ?? 'PENDING';

    await runWriteTransaction(async (txn) => {
      await txn.runAsync(
        `UPDATE vendor_notes
         SET content = ?,
             follow_up_at = ?,
             follow_up_status = ?,
             sync_status = 'PENDING',
             updated_at = ?
         WHERE id = ?`,
        trimmed,
        resolvedFollowUpAt,
        resolvedFollowUpStatus,
        now,
        noteId
      );

      await refreshVendorLastNoteSnippet(txn, existing.vendor_id);

      await enqueueOutboxEvent(txn, {
        entityType: 'NOTE',
        entityId: noteId,
        operation: 'UPDATE',
        payload: {
          id: noteId,
          clientUpdatedAt: now,
          payload: {
            vendorId: existing.vendor_id,
            callLogId: existing.call_log_id,
            content: trimmed,
            notedAt: existing.noted_at,
            followUpAt: resolvedFollowUpAt,
            followUpStatus: resolvedFollowUpStatus,
          },
        },
        createdAt: now,
      });
    });
  },

  async markFollowUpDoneLocally(noteId: string): Promise<void> {
    const db = await getDatabase();
    const existing = await db.getFirstAsync<{
      vendor_id: string;
      call_log_id: string | null;
      content: string;
      noted_at: string;
      follow_up_at: string | null;
    }>(
      `SELECT vendor_id, call_log_id, content, noted_at, follow_up_at
       FROM vendor_notes
       WHERE id = ? AND deleted_at IS NULL
       LIMIT 1`,
      noteId
    );
    if (!existing || !existing.follow_up_at) {
      return;
    }

    const now = new Date().toISOString();

    await runWriteTransaction(async (txn) => {
      await txn.runAsync(
        `UPDATE vendor_notes
         SET follow_up_status = 'DONE',
             sync_status = 'PENDING',
             updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`,
        now,
        noteId
      );

      await enqueueOutboxEvent(txn, {
        entityType: 'NOTE',
        entityId: noteId,
        operation: 'UPDATE',
        payload: {
          id: noteId,
          clientUpdatedAt: now,
          payload: {
            vendorId: existing.vendor_id,
            callLogId: existing.call_log_id,
            content: existing.content,
            notedAt: existing.noted_at,
            followUpAt: existing.follow_up_at,
            followUpStatus: 'DONE',
          },
        },
        createdAt: now,
      });
    });
  },

  async clearCompletedFollowUpsLocally(userId?: string): Promise<string[]> {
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

    const now = new Date().toISOString();
    let clearedIds: string[] = [];

    await runWriteTransaction(async (txn) => {
      const doneRows = await txn.getAllAsync<{
        id: string;
        vendor_id: string;
        call_log_id: string | null;
        content: string;
        noted_at: string;
        follow_up_at: string | null;
      }>(
        `SELECT id, vendor_id, call_log_id, content, noted_at, follow_up_at
         FROM vendor_notes
         WHERE user_id = ?
           AND deleted_at IS NULL
           AND follow_up_status = 'DONE'`,
        scopedUserId
      );

      if (doneRows.length === 0) {
        return;
      }

      clearedIds = doneRows.map((row) => row.id);

      await txn.runAsync(
        `UPDATE vendor_notes
         SET follow_up_status = 'CLEARED',
             sync_status = 'PENDING',
             updated_at = ?
         WHERE user_id = ?
           AND deleted_at IS NULL
           AND follow_up_status = 'DONE'`,
        now,
        scopedUserId
      );

      for (const row of doneRows) {
        await enqueueOutboxEvent(txn, {
          entityType: 'NOTE',
          entityId: row.id,
          operation: 'UPDATE',
          payload: {
            id: row.id,
            clientUpdatedAt: now,
            payload: {
              vendorId: row.vendor_id,
              callLogId: row.call_log_id,
              content: row.content,
              notedAt: row.noted_at,
              followUpAt: row.follow_up_at,
              followUpStatus: 'CLEARED',
            },
          },
          createdAt: now,
        });
      }
    });

    return clearedIds;
  },

  async softDeleteNoteLocally(noteId: string): Promise<void> {
    const db = await getDatabase();
    const existing = await db.getFirstAsync<{ vendor_id: string }>(
      'SELECT vendor_id FROM vendor_notes WHERE id = ? LIMIT 1',
      noteId
    );
    if (!existing) {
      return;
    }

    const now = new Date().toISOString();

    await runWriteTransaction(async (txn) => {
      await txn.runAsync(
        `UPDATE vendor_notes
         SET deleted_at = ?, sync_status = 'PENDING', updated_at = ?
         WHERE id = ?`,
        now,
        now,
        noteId
      );

      await refreshVendorLastNoteSnippet(txn, existing.vendor_id);

      await enqueueOutboxEvent(txn, {
        entityType: 'NOTE',
        entityId: noteId,
        operation: 'DELETE',
        payload: {
          id: noteId,
          clientUpdatedAt: now,
        },
        createdAt: now,
      });
    });
  },

  async upsertNotesFromServer(serverNotes: ApiVendorNoteDto[]): Promise<void> {
    if (serverNotes.length === 0) {
      return;
    }
    const touchedVendorIds = new Set<string>();

    await runWriteTransaction(async (txn) => {
      for (const dto of serverNotes) {
        touchedVendorIds.add(dto.vendorId);
        const followUpAt = dto.followUpAt ?? null;
        const followUpStatus = followUpAt
          ? dto.followUpStatus ?? 'PENDING'
          : null;

        await txn.runAsync(
          `INSERT INTO vendor_notes (
             id, user_id, vendor_id, call_log_id, content, noted_at,
             follow_up_at, follow_up_status, sync_status, deleted_at, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SYNCED', ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             vendor_id = excluded.vendor_id,
             call_log_id = excluded.call_log_id,
             content = excluded.content,
             noted_at = excluded.noted_at,
             follow_up_at = excluded.follow_up_at,
             follow_up_status = excluded.follow_up_status,
             sync_status = 'SYNCED',
             deleted_at = excluded.deleted_at,
             updated_at = excluded.updated_at
           WHERE vendor_notes.sync_status != 'PENDING'`,
          dto.id,
          dto.userId,
          dto.vendorId,
          dto.callLogId,
          dto.content,
          dto.notedAt,
          followUpAt,
          followUpStatus,
          dto.deletedAt,
          dto.createdAt,
          dto.updatedAt
        );
      }

      for (const vendorId of touchedVendorIds) {
        await refreshVendorLastNoteSnippet(txn, vendorId);
      }
    });
  },

  async markNotesSynced(ids: string[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    const placeholders = ids.map(() => '?').join(', ');
    await runSerializedDbWrite(async (db) => {
      await db.runAsync(
        `UPDATE vendor_notes SET sync_status = 'SYNCED' WHERE id IN (${placeholders})`,
        ...ids
      );
    });
  },
};
