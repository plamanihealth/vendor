import type * as SQLite from 'expo-sqlite';

import type { ApiContactNoteDto } from '../api/client';
import type { CallLogNote, FollowUpItem, FollowUpStatus } from '../models/CallLog';
import type { SyncStatus } from '../models/User';
import { formatTimeLabelFromIso } from '../utils/formatters';
import { generateUuid } from '../utils/uuid';
import { getDatabase, runSerializedDbWrite, runWriteTransaction } from './database';
import { enqueueOutboxEvent } from './outboxRepo';

type SqlExecutor = Pick<SQLite.SQLiteDatabase, 'runAsync' | 'getFirstAsync'>;

interface RawActiveNoteRow {
  id: string;
  user_id: string;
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

function normalizeFollowUpStatus(raw: string | null): FollowUpStatus | null {
  if (raw === 'PENDING' || raw === 'DONE' || raw === 'CLEARED') {
    return raw;
  }
  return null;
}

async function refreshContactLastNoteSnippet(
  executor: SqlExecutor,
  contactId: string | null | undefined
): Promise<void> {
  if (!contactId) {
    return;
  }

  const latest = await executor.getFirstAsync<{ content: string }>(
    `SELECT content FROM contact_notes
     WHERE contact_id = ? AND deleted_at IS NULL
     ORDER BY noted_at DESC, updated_at DESC
     LIMIT 1`,
    contactId
  );

  await executor.runAsync(
    `UPDATE my_contacts SET last_note_snippet = ? WHERE id = ?`,
    latest?.content ?? null,
    contactId
  );
}

export interface ActiveNotesSnapshot {
  notesByContact: Record<string, CallLogNote[]>;
  standaloneNotes: CallLogNote[];
}

export interface FollowUpCursor {
  ts: string;
  id: string;
}

export interface FollowUpsPageResult {
  items: FollowUpItem[];
  nextCursor: FollowUpCursor | null;
  hasMore: boolean;
}

export interface ScheduledAlarmCandidate {
  noteId: string;
  contactName: string;
  noteText: string;
  followUpAt: string;
}

interface RawFollowUpJoinedRow extends RawActiveNoteRow {
  m_name: string | null;
  m_phone_raw: string | null;
  m_memory_tag: string | null;
  m_company_name: string | null;
  m_location: string | null;
  m_owner_name: string | null;
  m_owner_company_name: string | null;
  m_deleted_at: string | null;
}

export const noteRepo = {
  async getBoundedActiveFollowUpCount(userId: string): Promise<number> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt
       FROM (
         SELECT 1
         FROM contact_notes n
         LEFT JOIN my_contacts m ON m.id = n.contact_id
         WHERE n.user_id = ?
           AND n.deleted_at IS NULL
           AND n.follow_up_status = 'PENDING'
           AND n.follow_up_at IS NOT NULL
           AND (n.contact_id IS NULL OR m.deleted_at IS NULL)
         LIMIT 1000
       )`,
      userId
    );
    return row?.cnt ?? 0;
  },

  async getBoundedPastFollowUpCount(userId: string): Promise<number> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt
       FROM (
         SELECT 1
         FROM contact_notes n
         LEFT JOIN my_contacts m ON m.id = n.contact_id
         WHERE n.user_id = ?
           AND n.deleted_at IS NULL
           AND n.follow_up_status = 'DONE'
           AND (n.contact_id IS NULL OR m.deleted_at IS NULL)
         LIMIT 1000
       )`,
      userId
    );
    return row?.cnt ?? 0;
  },

  async getFollowUpsPage(params: {
    userId: string;
    segment: 'active' | 'past';
    cursor?: FollowUpCursor | null;
    limit?: number;
  }): Promise<FollowUpsPageResult> {
    const db = await getDatabase();
    const limit = params.limit ?? 50;
    const isActive = params.segment === 'active';

    const whereParts: string[] = [
      'n.user_id = ?',
      'n.deleted_at IS NULL',
      '(n.contact_id IS NULL OR m.deleted_at IS NULL)',
    ];
    const sqlArgs: Array<string | number> = [params.userId];

    if (isActive) {
      whereParts.push("n.follow_up_status = 'PENDING'");
      whereParts.push('n.follow_up_at IS NOT NULL');
      if (params.cursor) {
        whereParts.push(`(n.follow_up_at, n.id) > (?, ?)`);
        sqlArgs.push(params.cursor.ts, params.cursor.id);
      }
    } else {
      whereParts.push("n.follow_up_status = 'DONE'");
      if (params.cursor) {
        whereParts.push(`(n.updated_at, n.id) < (?, ?)`);
        sqlArgs.push(params.cursor.ts, params.cursor.id);
      }
    }

    sqlArgs.push(limit + 1);

    const rows = await db.getAllAsync<RawFollowUpJoinedRow>(
      `SELECT
         n.*,
         m.name AS m_name,
         m.phone_raw AS m_phone_raw,
         m.memory_tag AS m_memory_tag,
         m.company_name AS m_company_name,
         m.location AS m_location,
         m.owner_name AS m_owner_name,
         m.owner_company_name AS m_owner_company_name,
         m.deleted_at AS m_deleted_at
       FROM contact_notes n
       LEFT JOIN my_contacts m ON m.id = n.contact_id
       WHERE ${whereParts.join(' AND ')}
       ORDER BY ${isActive ? 'n.follow_up_at ASC, n.id ASC' : 'n.updated_at DESC, n.id DESC'}
       LIMIT ?`,
      ...sqlArgs
    );

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;

    const items: FollowUpItem[] = [];
    for (const row of pageRows) {
      const followUpAt = row.follow_up_at;
      const status = normalizeFollowUpStatus(row.follow_up_status);
      if (!followUpAt || (status !== 'PENDING' && status !== 'DONE')) {
        continue;
      }
      const followUpAtMs = new Date(followUpAt).getTime();
      if (Number.isNaN(followUpAtMs)) {
        continue;
      }
      const isStandalone = !row.contact_id;
      const resolvedName = row.m_owner_name?.trim() || row.m_name?.trim() || '';
      const resolvedCompany =
        row.m_owner_company_name?.trim() || row.m_company_name?.trim() || undefined;

      items.push({
        noteId: row.id,
        contactId: isStandalone ? null : row.contact_id,
        isStandalone,
        contactName: isStandalone ? '' : resolvedName,
        contactPhone: isStandalone ? '' : (row.m_phone_raw ?? ''),
        memoryTag: row.m_memory_tag?.trim() || undefined,
        company: resolvedCompany,
        location: row.m_location?.trim() || undefined,
        text: row.content,
        followUpAt,
        followUpAtMs,
        followUpStatus: status,
        notedAt: row.noted_at,
        updatedAt: row.updated_at,
      });
    }

    const lastRow = pageRows[pageRows.length - 1];
    const nextCursor: FollowUpCursor | null =
      hasMore && lastRow
        ? {
            ts: isActive ? (lastRow.follow_up_at ?? lastRow.updated_at) : lastRow.updated_at,
            id: lastRow.id,
          }
        : null;

    return {
      items,
      nextCursor,
      hasMore,
    };
  },

  async getActiveNoteIdsForContacts(contactIds: string[]): Promise<string[]> {
    if (contactIds.length === 0) {
      return [];
    }
    const db = await getDatabase();
    const placeholders = contactIds.map(() => '?').join(', ');
    const rows = await db.getAllAsync<{ id: string }>(
      `SELECT id FROM contact_notes WHERE contact_id IN (${placeholders}) AND deleted_at IS NULL`,
      ...contactIds
    );
    return rows.map((r) => r.id);
  },

  async getNoteMetaById(noteId: string): Promise<{
    id: string;
    contactId: string | null;
    followUpAt: string | null;
    followUpStatus: FollowUpStatus | null;
  } | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{
      id: string;
      contact_id: string | null;
      follow_up_at: string | null;
      follow_up_status: string | null;
    }>(
      `SELECT id, contact_id, follow_up_at, follow_up_status
       FROM contact_notes
       WHERE id = ?
       LIMIT 1`,
      noteId
    );
    if (!row) {
      return null;
    }
    return {
      id: row.id,
      contactId: row.contact_id,
      followUpAt: row.follow_up_at,
      followUpStatus: normalizeFollowUpStatus(row.follow_up_status),
    };
  },

  async getPendingFutureAlarmsForContact(
    contactId: string,
    nowIso: string
  ): Promise<ScheduledAlarmCandidate[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<{
      id: string;
      content: string;
      follow_up_at: string;
      m_name: string | null;
      m_owner_name: string | null;
    }>(
      `SELECT
         n.id,
         n.content,
         n.follow_up_at,
         m.name AS m_name,
         m.owner_name AS m_owner_name
       FROM contact_notes n
       INNER JOIN my_contacts m ON m.id = n.contact_id
       WHERE n.contact_id = ?
         AND n.deleted_at IS NULL
         AND m.deleted_at IS NULL
         AND n.follow_up_status = 'PENDING'
         AND n.follow_up_at IS NOT NULL
         AND n.follow_up_at > ?`,
      contactId,
      nowIso
    );

    return rows.map((row) => ({
      noteId: row.id,
      contactName: row.m_owner_name?.trim() || row.m_name?.trim() || '',
      noteText: row.content,
      followUpAt: row.follow_up_at,
    }));
  },

  async getPendingFutureAlarms(
    userId: string,
    nowIso: string,
    limit: number = 100
  ): Promise<ScheduledAlarmCandidate[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<{
      id: string;
      content: string;
      follow_up_at: string;
      m_name: string | null;
      m_owner_name: string | null;
    }>(
      `SELECT
         n.id,
         n.content,
         n.follow_up_at,
         m.name AS m_name,
         m.owner_name AS m_owner_name
       FROM contact_notes n
       LEFT JOIN my_contacts m ON m.id = n.contact_id
       WHERE n.user_id = ?
         AND n.deleted_at IS NULL
         AND n.follow_up_status = 'PENDING'
         AND n.follow_up_at IS NOT NULL
         AND n.follow_up_at > ?
         AND (n.contact_id IS NULL OR m.deleted_at IS NULL)
       ORDER BY n.follow_up_at ASC, n.id ASC
       LIMIT ?`,
      userId,
      nowIso,
      limit
    );

    return rows.map((row) => ({
      noteId: row.id,
      contactName: row.m_owner_name?.trim() || row.m_name?.trim() || '',
      noteText: row.content,
      followUpAt: row.follow_up_at,
    }));
  },

  async getActiveNotesSnapshot(userId?: string): Promise<ActiveNotesSnapshot> {
    const db = await getDatabase();
    let scopedUserId = userId;
    if (scopedUserId === undefined) {
      const profileRow = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM user_profile LIMIT 1'
      );
      scopedUserId = profileRow?.id ?? '';
    }
    if (!scopedUserId) {
      return { notesByContact: {}, standaloneNotes: [] };
    }

    const rows = await db.getAllAsync<RawActiveNoteRow>(
      `SELECT id, user_id, contact_id, call_log_id, content, noted_at,
              follow_up_at, follow_up_status, deleted_at, sync_status, updated_at
       FROM contact_notes
       WHERE user_id = ? AND deleted_at IS NULL
       ORDER BY noted_at ASC, created_at ASC`,
      scopedUserId
    );

    const notesByContact: Record<string, CallLogNote[]> = {};
    const standaloneNotes: CallLogNote[] = [];

    for (const row of rows) {
      const mapped: CallLogNote = {
        id: row.id,
        contactId: row.contact_id,
        callLogId: row.call_log_id,
        text: row.content,
        timestamp: formatTimeLabelFromIso(row.noted_at),
        notedAt: row.noted_at,
        followUpAt: row.follow_up_at,
        followUpStatus: normalizeFollowUpStatus(row.follow_up_status),
        deletedAt: row.deleted_at,
        syncStatus: row.sync_status as SyncStatus,
        updatedAt: row.updated_at,
      };

      if (row.contact_id) {
        const list = notesByContact[row.contact_id] ?? [];
        list.push(mapped);
        notesByContact[row.contact_id] = list;
      } else {
        standaloneNotes.push(mapped);
      }
    }

    return { notesByContact, standaloneNotes };
  },

  async createNoteLocally(params: {
    userId: string;
    contactId: string | null;
    callLogId: string | null;
    content: string;
    followUpAt?: string | null;
  }): Promise<CallLogNote> {
    const noteId = generateUuid();
    const now = new Date().toISOString();
    const trimmed = params.content.trim();
    const resolvedContactId = params.contactId ?? null;
    const resolvedCallLogId = resolvedContactId ? params.callLogId : null;
    const followUpAt = params.followUpAt ?? null;
    const followUpStatus: FollowUpStatus | null = followUpAt ? 'PENDING' : null;

    await runWriteTransaction(async (txn) => {
      await txn.runAsync(
        `INSERT INTO contact_notes (
           id, user_id, contact_id, call_log_id, content, noted_at,
           follow_up_at, follow_up_status, sync_status, deleted_at, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', NULL, ?, ?)`,
        noteId,
        params.userId,
        resolvedContactId,
        resolvedCallLogId,
        trimmed,
        now,
        followUpAt,
        followUpStatus,
        now,
        now
      );

      await refreshContactLastNoteSnippet(txn, resolvedContactId);

      await enqueueOutboxEvent(txn, {
        entityType: 'NOTE',
        entityId: noteId,
        operation: 'CREATE',
        payload: {
          id: noteId,
          clientUpdatedAt: now,
          payload: {
            contactId: resolvedContactId,
            callLogId: resolvedCallLogId,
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
      contactId: resolvedContactId,
      callLogId: resolvedCallLogId,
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
      contact_id: string | null;
      call_log_id: string | null;
      noted_at: string;
      follow_up_at: string | null;
      follow_up_status: string | null;
    }>(
      `SELECT contact_id, call_log_id, noted_at, follow_up_at, follow_up_status
       FROM contact_notes WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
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
        `UPDATE contact_notes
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

      await refreshContactLastNoteSnippet(txn, existing.contact_id);

      await enqueueOutboxEvent(txn, {
        entityType: 'NOTE',
        entityId: noteId,
        operation: 'UPDATE',
        payload: {
          id: noteId,
          clientUpdatedAt: now,
          payload: {
            contactId: existing.contact_id,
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
      contact_id: string | null;
      call_log_id: string | null;
      content: string;
      noted_at: string;
      follow_up_at: string | null;
    }>(
      `SELECT contact_id, call_log_id, content, noted_at, follow_up_at
       FROM contact_notes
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
        `UPDATE contact_notes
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
            contactId: existing.contact_id,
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

  async markFollowUpsDoneLocally(noteIds: string[]): Promise<void> {
    if (noteIds.length === 0) {
      return;
    }
    const now = new Date().toISOString();
    const placeholders = noteIds.map(() => '?').join(', ');

    await runWriteTransaction(async (txn) => {
      const rows = await txn.getAllAsync<{
        id: string;
        contact_id: string | null;
        call_log_id: string | null;
        content: string;
        noted_at: string;
        follow_up_at: string | null;
      }>(
        `SELECT id, contact_id, call_log_id, content, noted_at, follow_up_at
         FROM contact_notes
         WHERE id IN (${placeholders})
           AND deleted_at IS NULL
           AND follow_up_at IS NOT NULL`,
        ...noteIds
      );
      if (rows.length === 0) {
        return;
      }

      await txn.runAsync(
        `UPDATE contact_notes
         SET follow_up_status = 'DONE',
             sync_status = 'PENDING',
             updated_at = ?
         WHERE id IN (${placeholders})
           AND deleted_at IS NULL
           AND follow_up_at IS NOT NULL`,
        now,
        ...noteIds
      );

      for (const row of rows) {
        await enqueueOutboxEvent(txn, {
          entityType: 'NOTE',
          entityId: row.id,
          operation: 'UPDATE',
          payload: {
            id: row.id,
            clientUpdatedAt: now,
            payload: {
              contactId: row.contact_id,
              callLogId: row.call_log_id,
              content: row.content,
              notedAt: row.noted_at,
              followUpAt: row.follow_up_at,
              followUpStatus: 'DONE',
            },
          },
          createdAt: now,
        });
      }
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
        contact_id: string | null;
        call_log_id: string | null;
        content: string;
        noted_at: string;
        follow_up_at: string | null;
      }>(
        `SELECT id, contact_id, call_log_id, content, noted_at, follow_up_at
         FROM contact_notes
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
        `UPDATE contact_notes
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
              contactId: row.contact_id,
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

  async softDeleteNotesLocally(noteIds: string[]): Promise<void> {
    if (noteIds.length === 0) {
      return;
    }
    const now = new Date().toISOString();
    const placeholders = noteIds.map(() => '?').join(', ');

    await runWriteTransaction(async (txn) => {
      const existingRows = await txn.getAllAsync<{
        id: string;
        contact_id: string | null;
      }>(
        `SELECT id, contact_id FROM contact_notes WHERE id IN (${placeholders}) AND deleted_at IS NULL`,
        ...noteIds
      );
      if (existingRows.length === 0) {
        return;
      }

      await txn.runAsync(
        `UPDATE contact_notes
         SET deleted_at = ?, sync_status = 'PENDING', updated_at = ?
         WHERE id IN (${placeholders}) AND deleted_at IS NULL`,
        now,
        now,
        ...noteIds
      );

      const touchedContactIds = new Set<string>();
      for (const row of existingRows) {
        if (row.contact_id) {
          touchedContactIds.add(row.contact_id);
        }
      }
      for (const contactId of touchedContactIds) {
        await refreshContactLastNoteSnippet(txn, contactId);
      }

      await txn.runAsync(
        `DELETE FROM sync_outbox WHERE entity_type = 'NOTE' AND entity_id IN (${placeholders})`,
        ...noteIds
      );

      for (const row of existingRows) {
        await enqueueOutboxEvent(txn, {
          entityType: 'NOTE',
          entityId: row.id,
          operation: 'DELETE',
          payload: {
            id: row.id,
            clientUpdatedAt: now,
          },
          createdAt: now,
        });
      }
    });
  },

  async softDeleteNoteLocally(noteId: string): Promise<void> {
    await this.softDeleteNotesLocally([noteId]);
  },

  async upsertNotesFromServer(serverNotes: ApiContactNoteDto[]): Promise<void> {
    if (serverNotes.length === 0) {
      return;
    }
    const touchedContactIds = new Set<string>();

    await runWriteTransaction(async (txn) => {
      for (const dto of serverNotes) {
        if (dto.contactId) {
          touchedContactIds.add(dto.contactId);
        }
        const followUpAt = dto.followUpAt ?? null;
        const followUpStatus = followUpAt
          ? dto.followUpStatus ?? 'PENDING'
          : null;

        await txn.runAsync(
          `INSERT INTO contact_notes (
             id, user_id, contact_id, call_log_id, content, noted_at,
             follow_up_at, follow_up_status, sync_status, deleted_at, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SYNCED', ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             contact_id = excluded.contact_id,
             call_log_id = excluded.call_log_id,
             content = excluded.content,
             noted_at = excluded.noted_at,
             follow_up_at = excluded.follow_up_at,
             follow_up_status = excluded.follow_up_status,
             sync_status = 'SYNCED',
             deleted_at = excluded.deleted_at,
             updated_at = excluded.updated_at
           WHERE contact_notes.sync_status != 'PENDING'`,
          dto.id,
          dto.userId,
          dto.contactId,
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

      for (const contactId of touchedContactIds) {
        await refreshContactLastNoteSnippet(txn, contactId);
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
        `UPDATE contact_notes SET sync_status = 'SYNCED' WHERE id IN (${placeholders})`,
        ...ids
      );
    });
  },

  async hardDeleteSyncedNotes(ids: string[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    const placeholders = ids.map(() => '?').join(', ');
    await runSerializedDbWrite(async (db) => {
      await db.runAsync(
        `DELETE FROM contact_notes WHERE id IN (${placeholders}) AND deleted_at IS NOT NULL`,
        ...ids
      );
    });
  },
};
