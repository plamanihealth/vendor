import { create } from 'zustand';

import { calendarRepo, type FollowUpCalendarMapping } from '../db/calendarRepo';
import { callLogRepo } from '../db/callLogRepo';
import { contactRepo } from '../db/contactRepo';
import { noteRepo } from '../db/noteRepo';
import { getPendingOutboxCount } from '../db/outboxRepo';
import type {
  CallDirection,
  CallLogEntry,
  CallLogNote,
  FollowUpStatus,
} from '../models/CallLog';
import type { CreateContactInput, MyContact, UpdateContactInput } from '../models/Vendor';
import { CallerIdBridge } from '../native/CallerIdBridge';
import { SyncManager } from '../sync/SyncManager';
import { useAuthStore } from './useAuthStore';

export interface CalendarSyncOutcome {
  ok: boolean;
  synced: boolean;
  permissionDenied?: boolean;
  canAskAgain?: boolean;
  message?: string;
}

const NOOP_CALENDAR_OUTCOME: CalendarSyncOutcome = {
  ok: true,
  synced: false,
};

async function cleanupCalendarMappings(
  mappings: FollowUpCalendarMapping[]
): Promise<void> {
  if (mappings.length === 0) {
    return;
  }
  await Promise.allSettled(
    mappings.map((mapping) =>
      CallerIdBridge.deleteFollowUpCalendarEvent(mapping.calendarEventId)
    )
  );
  await calendarRepo.deleteMappingsByNoteIds(mappings.map((m) => m.noteId));
}

async function syncNoteCalendarState(params: {
  noteId: string;
  userId: string;
  contactId: string | null;
  prevFollowUpAt?: string | null;
  nextFollowUpAt?: string | null;
  syncToCalendar?: boolean;
}): Promise<CalendarSyncOutcome> {
  const existingMapping = await calendarRepo.getMappingByNoteId(params.noteId);
  const nextFollowUpAt = params.nextFollowUpAt ?? null;
  const shouldSync = Boolean(nextFollowUpAt && params.syncToCalendar);

  if (!shouldSync) {
    if (existingMapping) {
      await cleanupCalendarMappings([existingMapping]);
    }
    return NOOP_CALENDAR_OUTCOME;
  }

  // If only note text changed while follow-up timestamp is unchanged and already mapped, avoid duplicate/unnecessary Calendar writes.
  if (
    existingMapping &&
    params.prevFollowUpAt === nextFollowUpAt &&
    existingMapping.syncedFollowUpAt === nextFollowUpAt
  ) {
    return { ok: true, synced: true };
  }

  const startAtMs = new Date(nextFollowUpAt as string).getTime();
  if (Number.isNaN(startAtMs) || startAtMs <= 0) {
    return {
      ok: false,
      synced: Boolean(existingMapping),
      message: 'Follow-up saved, but calendar sync skipped due to invalid date.',
    };
  }

  let hasPermission = await CallerIdBridge.checkCalendarPermission();
  if (!hasPermission) {
    const req = await CallerIdBridge.requestCalendarPermissions();
    hasPermission = req.granted;
    if (!hasPermission) {
      return {
        ok: false,
        synced: Boolean(existingMapping),
        permissionDenied: true,
        canAskAgain: req.canAskAgain,
        message: 'Follow-up saved. Allow Calendar access to sync to your phone calendar.',
      };
    }
  }

  const res = await CallerIdBridge.upsertFollowUpCalendarEvent({
    existingCalendarId: existingMapping?.calendarId,
    existingEventId: existingMapping?.calendarEventId,
    startAtMs,
  });

  if (!res.ok || !res.eventId) {
    return {
      ok: false,
      synced: Boolean(existingMapping),
      message: res.message || 'Follow-up saved, but phone calendar sync failed.',
    };
  }

  await calendarRepo.upsertMapping({
    noteId: params.noteId,
    userId: params.userId,
    contactId: params.contactId,
    calendarId: res.calendarId,
    calendarEventId: res.eventId,
    syncedFollowUpAt: nextFollowUpAt as string,
  });

  return { ok: true, synced: true };
}

export type ContactFilter = 'All' | 'Missed';

export interface RecordContactCallInput {
  contactId: string;
  direction: CallDirection;
  durationSeconds?: number;
  calledAt?: string;
}

interface ContactStoreState {
  contacts: MyContact[];
  deletedContacts: MyContact[];
  callLogsByContact: Record<string, CallLogEntry[]>;
  notesByContact: Record<string, CallLogNote[]>;
  standaloneNotes: CallLogNote[];
  calendarSyncedNoteIds: string[];
  searchQuery: string;
  activeFilter: ContactFilter;
  isHydrating: boolean;
  isSyncing: boolean;
  pendingSyncCount: number;
  setSearchQuery: (query: string) => void;
  setActiveFilter: (filter: ContactFilter) => void;
  setSyncStatus: (isSyncing: boolean, pendingCount?: number) => void;
  setPendingSyncCount: (count: number) => void;
  hydrateFromDatabase: () => Promise<void>;
  refreshFromBackend: () => Promise<boolean>;
  resetStore: () => void;
  addContact: (input: CreateContactInput) => Promise<MyContact>;
  updateContact: (contactId: string, input: UpdateContactInput) => Promise<MyContact | undefined>;
  deleteContacts: (contactIds: string[]) => Promise<void>;
  recoverContacts: (contactIds: string[]) => Promise<void>;
  permanentlyDeleteContacts: (contactIds: string[]) => Promise<void>;
  recordContactCall: (input: RecordContactCallInput) => Promise<void>;
  clearAllCallLogs: () => Promise<void>;
  clearContactEmptyCallLogs: (contactId: string) => Promise<number>;
  clearContactCallLogs: (contactId: string) => Promise<number>;
  deleteCallLog: (contactId: string, logId: string) => Promise<void>;
  addCallNote: (
    contactId: string,
    logId: string | null,
    noteText: string,
    followUpAt?: string | null,
    syncToCalendar?: boolean
  ) => Promise<CalendarSyncOutcome>;
  addManualNoteEntry: (
    contactId: string,
    noteText: string,
    followUpAt?: string | null,
    syncToCalendar?: boolean
  ) => Promise<CalendarSyncOutcome>;
  addStandaloneFollowUp: (
    noteText: string,
    followUpAt: string,
    syncToCalendar?: boolean
  ) => Promise<CalendarSyncOutcome>;
  updateCallNote: (
    contactId: string | null,
    logId: string | null,
    noteId: string,
    noteText: string,
    followUpAt?: string | null,
    followUpStatus?: FollowUpStatus | null,
    syncToCalendar?: boolean
  ) => Promise<CalendarSyncOutcome>;
  deleteCallNote: (
    contactId: string | null,
    logId: string | null,
    noteId: string
  ) => Promise<void>;
  deleteNotes: (noteIds: string[]) => Promise<void>;
  markFollowUpDone: (noteId: string) => Promise<void>;
  markFollowUpsDone: (noteIds: string[]) => Promise<void>;
  clearCompletedFollowUps: () => Promise<number>;
  toggleFollowUpCalendarSync: (noteId: string) => Promise<CalendarSyncOutcome>;
}

function getCurrentUserId(): string {
  return useAuthStore.getState().user.id;
}

export const useVendorStore = create<ContactStoreState>((set, get) => ({
  contacts: [],
  deletedContacts: [],
  callLogsByContact: {},
  notesByContact: {},
  standaloneNotes: [],
  calendarSyncedNoteIds: [],
  searchQuery: '',
  activeFilter: 'All',
  isHydrating: false,
  isSyncing: false,
  pendingSyncCount: 0,

  setSearchQuery: (query) => {
    set({ searchQuery: query });
  },

  setActiveFilter: (filter) => {
    set({ activeFilter: filter });
  },

  setSyncStatus: (isSyncing, pendingCount) => {
    set((state) => ({
      isSyncing,
      pendingSyncCount: pendingCount ?? state.pendingSyncCount,
    }));
  },

  setPendingSyncCount: (count) => {
    set({ pendingSyncCount: count });
  },

  hydrateFromDatabase: async () => {
    const userId = getCurrentUserId();
    if (!userId) {
      set({
        contacts: [],
        deletedContacts: [],
        callLogsByContact: {},
        notesByContact: {},
        standaloneNotes: [],
        calendarSyncedNoteIds: [],
        pendingSyncCount: 0,
        isHydrating: false,
      });
      return;
    }

    set({ isHydrating: true });
    try {
      const [
        contacts,
        deletedContacts,
        callLogsByContact,
        notesSnapshot,
        pendingSyncCount,
        calendarMappings,
      ] = await Promise.all([
        contactRepo.getActiveContacts(userId),
        contactRepo.getSoftDeletedContacts(userId),
        callLogRepo.getActiveCallLogsByContactMap(userId),
        noteRepo.getActiveNotesSnapshot(userId),
        getPendingOutboxCount(),
        calendarRepo.getAllMappings(userId),
      ]);

      if (getCurrentUserId() !== userId) {
        set({ isHydrating: false });
        return;
      }

      const { notesByContact, standaloneNotes } = notesSnapshot;
      const activeNotesById = new Map<string, CallLogNote>();
      const activeContactIds = new Set(contacts.map((c) => c.id));

      for (const [contactId, notes] of Object.entries(notesByContact)) {
        if (!activeContactIds.has(contactId)) {
          continue;
        }
        for (const note of notes) {
          if (note.deletedAt === null) {
            activeNotesById.set(note.id, note);
          }
        }
      }
      for (const note of standaloneNotes) {
        if (note.deletedAt === null) {
          activeNotesById.set(note.id, note);
        }
      }

      const staleMappings: FollowUpCalendarMapping[] = [];
      const activeSyncedIds: string[] = [];
      const changedMappings: Array<{
        mapping: FollowUpCalendarMapping;
        nextFollowUpAt: string;
      }> = [];

      for (const mapping of calendarMappings) {
        const note = activeNotesById.get(mapping.noteId);
        if (!note || !note.followUpAt || note.followUpStatus !== 'PENDING') {
          staleMappings.push(mapping);
          continue;
        }
        activeSyncedIds.push(mapping.noteId);
        if (mapping.syncedFollowUpAt !== note.followUpAt) {
          changedMappings.push({ mapping, nextFollowUpAt: note.followUpAt });
        }
      }

      set({
        contacts,
        deletedContacts,
        callLogsByContact,
        notesByContact,
        standaloneNotes,
        calendarSyncedNoteIds: activeSyncedIds,
        pendingSyncCount,
        isHydrating: false,
      });

      void CallerIdBridge.syncDirectory();

      if (staleMappings.length > 0) {
        void cleanupCalendarMappings(staleMappings);
      }
      if (changedMappings.length > 0) {
        void (async () => {
          const hasPerm = await CallerIdBridge.checkCalendarPermission();
          if (!hasPerm) {
            return;
          }
          for (const item of changedMappings) {
            const startAtMs = new Date(item.nextFollowUpAt).getTime();
            if (Number.isNaN(startAtMs) || startAtMs <= 0) {
              continue;
            }
            const res = await CallerIdBridge.upsertFollowUpCalendarEvent({
              existingCalendarId: item.mapping.calendarId,
              existingEventId: item.mapping.calendarEventId,
              startAtMs,
            });
            if (res.ok && res.eventId) {
              await calendarRepo.upsertMapping({
                noteId: item.mapping.noteId,
                userId,
                contactId: item.mapping.contactId,
                calendarId: res.calendarId,
                calendarEventId: res.eventId,
                syncedFollowUpAt: item.nextFollowUpAt,
              });
            }
          }
        })();
      }
    } catch {
      set({ isHydrating: false });
    }
  },

  refreshFromBackend: async () => {
    set({ isSyncing: true });
    try {
      const ok = await SyncManager.pullAll({ notifyDataSynced: false });
      await get().hydrateFromDatabase();
      return ok;
    } finally {
      set({ isSyncing: false });
    }
  },

  resetStore: () => {
    set({
      contacts: [],
      deletedContacts: [],
      callLogsByContact: {},
      notesByContact: {},
      standaloneNotes: [],
      calendarSyncedNoteIds: [],
      searchQuery: '',
      activeFilter: 'All',
      isHydrating: false,
      isSyncing: false,
      pendingSyncCount: 0,
    });
  },

  addContact: async (input) => {
    const newContact = await contactRepo.createContactLocally(
      getCurrentUserId(),
      input,
      get().contacts.length
    );

    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return newContact;
  },

  updateContact: async (contactId, input) => {
    const updatedContact = await contactRepo.updateContactLocally(contactId, input);
    if (!updatedContact) {
      return undefined;
    }

    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return updatedContact;
  },

  deleteContacts: async (contactIds) => {
    if (contactIds.length === 0) {
      return;
    }
    const mappings = await calendarRepo.getMappingsByContactIds(contactIds);
    await contactRepo.softDeleteContactsLocally(contactIds);
    await cleanupCalendarMappings(mappings);
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  recoverContacts: async (contactIds) => {
    if (contactIds.length === 0) {
      return;
    }
    await contactRepo.recoverContactsLocally(contactIds);
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  permanentlyDeleteContacts: async (contactIds) => {
    if (contactIds.length === 0) {
      return;
    }
    const mappings = await calendarRepo.getMappingsByContactIds(contactIds);
    await contactRepo.permanentlyDeleteContactsLocally(contactIds);
    await cleanupCalendarMappings(mappings);
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  recordContactCall: async (input) => {
    await callLogRepo.createCallLogLocally({
      userId: getCurrentUserId(),
      contactId: input.contactId,
      direction: input.direction,
      durationSeconds: input.durationSeconds ?? 0,
      calledAt: input.calledAt ?? new Date().toISOString(),
    });
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  clearAllCallLogs: async () => {
    await callLogRepo.clearAllCallLogsLocally();
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  clearContactEmptyCallLogs: async (contactId) => {
    const deletedCount = await callLogRepo.softDeleteEmptyContactCallLogsLocally(
      contactId
    );
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return deletedCount;
  },

  clearContactCallLogs: async (contactId) => {
    const mappings = await calendarRepo.getMappingsByContactIds([contactId]);
    const deletedCount = await callLogRepo.softDeleteContactCallLogsLocally(contactId);
    await cleanupCalendarMappings(mappings);
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return deletedCount;
  },

  deleteCallLog: async (_contactId, logId) => {
    await callLogRepo.softDeleteCallLogLocally(logId);
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  addCallNote: async (
    contactId,
    logId,
    noteText,
    followUpAt = null,
    syncToCalendar = false
  ) => {
    const trimmed = noteText.trim();
    if (!trimmed) {
      return NOOP_CALENDAR_OUTCOME;
    }

    const userId = getCurrentUserId();
    const createdNote = await noteRepo.createNoteLocally({
      userId,
      contactId,
      callLogId: logId,
      content: trimmed,
      followUpAt,
    });

    const calendarOutcome = createdNote
      ? await syncNoteCalendarState({
          noteId: createdNote.id,
          userId,
          contactId,
          nextFollowUpAt: followUpAt,
          syncToCalendar,
        })
      : NOOP_CALENDAR_OUTCOME;

    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return calendarOutcome;
  },

  addManualNoteEntry: async (
    contactId,
    noteText,
    followUpAt = null,
    syncToCalendar = false
  ) => {
    const trimmed = noteText.trim();
    if (!trimmed) {
      return NOOP_CALENDAR_OUTCOME;
    }

    const userId = getCurrentUserId();
    const now = new Date().toISOString();
    const manualEntry = await callLogRepo.createCallLogLocally({
      userId,
      contactId,
      direction: 'manual',
      durationSeconds: 0,
      calledAt: now,
    });

    const createdNote = await noteRepo.createNoteLocally({
      userId,
      contactId,
      callLogId: manualEntry?.id ?? null,
      content: trimmed,
      followUpAt,
    });

    const calendarOutcome = createdNote
      ? await syncNoteCalendarState({
          noteId: createdNote.id,
          userId,
          contactId,
          nextFollowUpAt: followUpAt,
          syncToCalendar,
        })
      : NOOP_CALENDAR_OUTCOME;

    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return calendarOutcome;
  },

  addStandaloneFollowUp: async (
    noteText,
    followUpAt,
    syncToCalendar = false
  ) => {
    const trimmed = noteText.trim();
    if (!trimmed || !followUpAt) {
      return NOOP_CALENDAR_OUTCOME;
    }

    const userId = getCurrentUserId();
    const createdNote = await noteRepo.createNoteLocally({
      userId,
      contactId: null,
      callLogId: null,
      content: trimmed,
      followUpAt,
    });

    const calendarOutcome = createdNote
      ? await syncNoteCalendarState({
          noteId: createdNote.id,
          userId,
          contactId: null,
          nextFollowUpAt: followUpAt,
          syncToCalendar,
        })
      : NOOP_CALENDAR_OUTCOME;

    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return calendarOutcome;
  },

  updateCallNote: async (
    contactId,
    _logId,
    noteId,
    noteText,
    followUpAt,
    followUpStatus,
    syncToCalendar = false
  ) => {
    const trimmed = noteText.trim();
    if (!trimmed) {
      return NOOP_CALENDAR_OUTCOME;
    }

    const existingPool = contactId
      ? (get().notesByContact[contactId] ?? [])
      : get().standaloneNotes;
    const existingNote = existingPool.find((n) => n.id === noteId);
    const prevFollowUpAt = existingNote?.followUpAt ?? null;
    const resolvedContactId = existingNote?.contactId ?? contactId ?? null;

    await noteRepo.updateNoteLocally(noteId, {
      content: trimmed,
      followUpAt,
      followUpStatus,
    });

    const resolvedFollowUpAt =
      followUpAt === undefined ? prevFollowUpAt : followUpAt;
    const calendarOutcome = await syncNoteCalendarState({
      noteId,
      userId: getCurrentUserId(),
      contactId: resolvedContactId,
      prevFollowUpAt,
      nextFollowUpAt: resolvedFollowUpAt,
      syncToCalendar,
    });

    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return calendarOutcome;
  },

  deleteCallNote: async (_contactId, _logId, noteId) => {
    await get().deleteNotes([noteId]);
  },

  deleteNotes: async (noteIds) => {
    if (noteIds.length === 0) {
      return;
    }
    const userId = getCurrentUserId();
    const allMappings = await calendarRepo.getAllMappings(userId);
    const idSet = new Set(noteIds);
    const mappingsToDelete = allMappings.filter((m) => idSet.has(m.noteId));
    await noteRepo.softDeleteNotesLocally(noteIds);
    await cleanupCalendarMappings(mappingsToDelete);
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  markFollowUpDone: async (noteId) => {
    await get().markFollowUpsDone([noteId]);
  },

  markFollowUpsDone: async (noteIds) => {
    if (noteIds.length === 0) {
      return;
    }
    const userId = getCurrentUserId();
    const allMappings = await calendarRepo.getAllMappings(userId);
    const idSet = new Set(noteIds);
    const mappingsToDelete = allMappings.filter((m) => idSet.has(m.noteId));
    await noteRepo.markFollowUpsDoneLocally(noteIds);
    await cleanupCalendarMappings(mappingsToDelete);
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  clearCompletedFollowUps: async () => {
    const userId = getCurrentUserId();
    const clearedIds = await noteRepo.clearCompletedFollowUpsLocally(userId);
    if (clearedIds.length > 0) {
      const allMappings = await calendarRepo.getAllMappings(userId);
      const clearedIdSet = new Set(clearedIds);
      const mappingsToDelete = allMappings.filter((m) =>
        clearedIdSet.has(m.noteId)
      );
      await cleanupCalendarMappings(mappingsToDelete);
    }
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return clearedIds.length;
  },

  toggleFollowUpCalendarSync: async (noteId) => {
    const userId = getCurrentUserId();
    let targetNote: CallLogNote | undefined;
    let targetContactId: string | null = null;

    for (const [cId, notes] of Object.entries(get().notesByContact)) {
      targetNote = notes.find((n) => n.id === noteId && n.deletedAt === null);
      if (targetNote) {
        targetContactId = targetNote.contactId ?? cId;
        break;
      }
    }
    if (!targetNote) {
      targetNote = get().standaloneNotes.find(
        (n) => n.id === noteId && n.deletedAt === null
      );
      if (targetNote) {
        targetContactId = null;
      }
    }

    if (
      !targetNote ||
      !targetNote.followUpAt ||
      targetNote.followUpStatus !== 'PENDING'
    ) {
      const existingMapping = await calendarRepo.getMappingByNoteId(noteId);
      if (existingMapping) {
        await cleanupCalendarMappings([existingMapping]);
        await get().hydrateFromDatabase();
      }
      return NOOP_CALENDAR_OUTCOME;
    }

    const existingMapping = await calendarRepo.getMappingByNoteId(noteId);
    if (existingMapping) {
      await cleanupCalendarMappings([existingMapping]);
      await get().hydrateFromDatabase();
      return { ok: true, synced: false };
    }

    const outcome = await syncNoteCalendarState({
      noteId: targetNote.id,
      userId,
      contactId: targetContactId,
      nextFollowUpAt: targetNote.followUpAt,
      syncToCalendar: true,
    });
    await get().hydrateFromDatabase();
    return outcome;
  },
}));
