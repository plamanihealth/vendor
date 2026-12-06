import type * as SQLite from 'expo-sqlite';

import type { ApiVendorNoteDto } from '../api/client';
import type { CallLogNote } from '../models/CallLog';
import { formatTimeLabelFromIso } from '../utils/formatters';
import { generateUuid } from '../utils/uuid';
import { getDatabase, runSerializedDbWrite, runWriteTransaction } from './database';
import { enqueueOutboxEvent } from './outboxRepo';

type SqlExecutor = Pick<SQLite.SQLiteDatabase, 'runAsync' | 'getFirstAsync'>;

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
  async createNoteLocally(params: {
    userId: string;
    vendorId: string;
    callLogId: string | null;
    content: string;
  }): Promise<CallLogNote> {
    const noteId = generateUuid();
    const now = new Date().toISOString();
    const trimmed = params.content.trim();

    await runWriteTransaction(async (txn) => {
      await txn.runAsync(
        `INSERT INTO vendor_notes (
           id, user_id, vendor_id, call_log_id, content, noted_at,
           sync_status, deleted_at, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING', NULL, ?, ?)`,
        noteId,
        params.userId,
        params.vendorId,
        params.callLogId,
        trimmed,
        now,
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
      syncStatus: 'PENDING',
      updatedAt: now,
    };
  },

  async updateNoteLocally(noteId: string, content: string): Promise<void> {
    const db = await getDatabase();
    const existing = await db.getFirstAsync<{
      vendor_id: string;
      call_log_id: string | null;
      noted_at: string;
    }>(
      'SELECT vendor_id, call_log_id, noted_at FROM vendor_notes WHERE id = ? LIMIT 1',
      noteId
    );
    if (!existing) {
      return;
    }

    const now = new Date().toISOString();
    const trimmed = content.trim();

    await runWriteTransaction(async (txn) => {
      await txn.runAsync(
        `UPDATE vendor_notes
         SET content = ?, sync_status = 'PENDING', updated_at = ?
         WHERE id = ?`,
        trimmed,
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
          },
        },
        createdAt: now,
      });
    });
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
        await txn.runAsync(
          `INSERT INTO vendor_notes (
             id, user_id, vendor_id, call_log_id, content, noted_at,
             sync_status, deleted_at, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, 'SYNCED', ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             vendor_id = excluded.vendor_id,
             call_log_id = excluded.call_log_id,
             content = excluded.content,
             noted_at = excluded.noted_at,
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
