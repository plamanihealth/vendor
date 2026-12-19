import { getDatabase, runSerializedDbWrite } from './database';

export interface FollowUpCalendarMapping {
  noteId: string;
  userId: string;
  contactId: string | null;
  calendarId: string;
  calendarEventId: string;
  syncedFollowUpAt: string;
  updatedAt: string;
}

interface RawCalendarMappingRow {
  note_id: string;
  user_id: string;
  contact_id: string | null;
  calendar_id: string;
  calendar_event_id: string;
  synced_follow_up_at: string;
  updated_at: string;
}

function mapRow(row: RawCalendarMappingRow): FollowUpCalendarMapping {
  return {
    noteId: row.note_id,
    userId: row.user_id,
    contactId: row.contact_id,
    calendarId: row.calendar_id,
    calendarEventId: row.calendar_event_id,
    syncedFollowUpAt: row.synced_follow_up_at,
    updatedAt: row.updated_at,
  };
}

export const calendarRepo = {
  async getAllMappings(userId?: string): Promise<FollowUpCalendarMapping[]> {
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

    const rows = await db.getAllAsync<RawCalendarMappingRow>(
      `SELECT note_id, user_id, contact_id, calendar_id, calendar_event_id, synced_follow_up_at, updated_at
       FROM follow_up_calendar_events
       WHERE user_id = ?`,
      scopedUserId
    );
    return rows.map(mapRow);
  },

  async getMappingByNoteId(noteId: string): Promise<FollowUpCalendarMapping | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<RawCalendarMappingRow>(
      `SELECT note_id, user_id, contact_id, calendar_id, calendar_event_id, synced_follow_up_at, updated_at
       FROM follow_up_calendar_events
       WHERE note_id = ?
       LIMIT 1`,
      noteId
    );
    return row ? mapRow(row) : null;
  },

  async getMappingsByContactIds(
    contactIds: string[]
  ): Promise<FollowUpCalendarMapping[]> {
    if (contactIds.length === 0) {
      return [];
    }
    const db = await getDatabase();
    const placeholders = contactIds.map(() => '?').join(', ');
    const rows = await db.getAllAsync<RawCalendarMappingRow>(
      `SELECT note_id, user_id, contact_id, calendar_id, calendar_event_id, synced_follow_up_at, updated_at
       FROM follow_up_calendar_events
       WHERE contact_id IN (${placeholders})`,
      ...contactIds
    );
    return rows.map(mapRow);
  },

  async upsertMapping(params: {
    noteId: string;
    userId: string;
    contactId: string | null;
    calendarId: string;
    calendarEventId: string;
    syncedFollowUpAt: string;
  }): Promise<void> {
    const now = new Date().toISOString();
    await runSerializedDbWrite(async (db) => {
      await db.runAsync(
        `INSERT INTO follow_up_calendar_events (
           note_id, user_id, contact_id, calendar_id, calendar_event_id, synced_follow_up_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(note_id) DO UPDATE SET
           calendar_id = excluded.calendar_id,
           calendar_event_id = excluded.calendar_event_id,
           synced_follow_up_at = excluded.synced_follow_up_at,
           updated_at = excluded.updated_at`,
        params.noteId,
        params.userId,
        params.contactId,
        params.calendarId,
        params.calendarEventId,
        params.syncedFollowUpAt,
        now
      );
    });
  },

  async deleteMappingsByNoteIds(noteIds: string[]): Promise<void> {
    if (noteIds.length === 0) {
      return;
    }
    const placeholders = noteIds.map(() => '?').join(', ');
    await runSerializedDbWrite(async (db) => {
      await db.runAsync(
        `DELETE FROM follow_up_calendar_events WHERE note_id IN (${placeholders})`,
        ...noteIds
      );
    });
  },

  async clearAllLocalMappings(): Promise<void> {
    await runSerializedDbWrite(async (db) => {
      await db.runAsync('DELETE FROM follow_up_calendar_events');
    });
  },
};
