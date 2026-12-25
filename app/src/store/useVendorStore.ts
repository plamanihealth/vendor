import { create } from 'zustand';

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
import { mergeContactWithOwnerProfile } from '../utils/contactMerge';
import { useAuthStore } from './useAuthStore';

const followUpAlarmQueueByNoteId = new Map<string, Promise<unknown>>();

function enqueueFollowUpAlarmTask<T>(
  noteId: string,
  task: () => Promise<T>
): Promise<T> {
  const prev = followUpAlarmQueueByNoteId.get(noteId) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(task);
  followUpAlarmQueueByNoteId.set(noteId, next);
  const cleanup = () => {
    if (followUpAlarmQueueByNoteId.get(noteId) === next) {
      followUpAlarmQueueByNoteId.delete(noteId);
    }
  };
  void next.then(cleanup, cleanup);
  return next;
}

function normalizeResolvedContactName(name?: string | null): string {
  return (name ?? '').replace(/\s+/g, ' ').trim();
}

function resolveContactNameFromList(
  contacts: MyContact[],
  contactId: string | null | undefined
): string {
  if (!contactId) {
    return '';
  }
  const match = contacts.find((c) => c.id === contactId);
  if (!match) {
    return '';
  }
  return mergeContactWithOwnerProfile(match).name;
}

function buildFollowUpAlarmContent(
  contactName?: string | null,
  noteText?: string | null
): { title: string; body: string } {
  const cleanContact = normalizeResolvedContactName(contactName);
  const cleanNote = (noteText ?? '').trim();
  const title = cleanContact ? `${cleanContact} — Follow-up` : 'Follow-up Reminder';
  const body = cleanNote || 'You have a scheduled follow-up in Plamani.';
  return { title, body };
}

async function syncNoteFollowUpAlarm(params: {
  noteId: string;
  contactName?: string | null;
  noteText?: string | null;
  followUpAt?: string | null;
  followUpStatus?: FollowUpStatus | null;
  deletedAt?: string | null;
}): Promise<void> {
  await enqueueFollowUpAlarmTask(params.noteId, async () => {
    const isPending =
      !params.deletedAt &&
      Boolean(params.followUpAt) &&
      (params.followUpStatus === undefined || params.followUpStatus === 'PENDING');

    if (!isPending || !params.followUpAt) {
      await CallerIdBridge.cancelFollowUpAlarm(params.noteId);
      return;
    }

    const triggerAtMs = new Date(params.followUpAt).getTime();
    if (!Number.isFinite(triggerAtMs) || triggerAtMs <= Date.now()) {
      await CallerIdBridge.cancelFollowUpAlarm(params.noteId);
      return;
    }

    const { title, body } = buildFollowUpAlarmContent(
      params.contactName,
      params.noteText
    );
    await CallerIdBridge.scheduleFollowUpAlarm({
      noteId: params.noteId,
      title,
      body,
      triggerAtMs,
    });
  });
}

async function cancelFollowUpAlarms(noteIds: string[]): Promise<void> {
  if (noteIds.length === 0) {
    return;
  }
  await Promise.allSettled(
    noteIds.map((noteId) =>
      enqueueFollowUpAlarmTask(noteId, () =>
        CallerIdBridge.cancelFollowUpAlarm(noteId)
      )
    )
  );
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
    followUpAt?: string | null
  ) => Promise<void>;
  addManualNoteEntry: (
    contactId: string,
    noteText: string,
    followUpAt?: string | null
  ) => Promise<void>;
  addStandaloneFollowUp: (
    noteText: string,
    followUpAt: string
  ) => Promise<void>;
  updateCallNote: (
    contactId: string | null,
    logId: string | null,
    noteId: string,
    noteText: string,
    followUpAt?: string | null,
    followUpStatus?: FollowUpStatus | null
  ) => Promise<void>;
  deleteCallNote: (
    contactId: string | null,
    logId: string | null,
    noteId: string
  ) => Promise<void>;
  deleteNotes: (noteIds: string[]) => Promise<void>;
  markFollowUpDone: (noteId: string) => Promise<void>;
  markFollowUpsDone: (noteIds: string[]) => Promise<void>;
  clearCompletedFollowUps: () => Promise<number>;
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
      ] = await Promise.all([
        contactRepo.getActiveContacts(userId),
        contactRepo.getSoftDeletedContacts(userId),
        callLogRepo.getActiveCallLogsByContactMap(userId),
        noteRepo.getActiveNotesSnapshot(userId),
        getPendingOutboxCount(),
      ]);

      if (getCurrentUserId() !== userId) {
        set({ isHydrating: false });
        return;
      }

      const { notesByContact, standaloneNotes } = notesSnapshot;
      const activeContactNameById = new Map<string, string>();
      for (const contact of contacts) {
        activeContactNameById.set(
          contact.id,
          mergeContactWithOwnerProfile(contact).name
        );
      }

      const nowMs = Date.now();
      const alarmsToSchedule: Array<{
        noteId: string;
        contactName: string;
        noteText: string;
        followUpAt: string;
      }> = [];
      const alarmsToCancel: string[] = [];

      for (const [contactId, notes] of Object.entries(notesByContact)) {
        const contactName = activeContactNameById.get(contactId);
        const isActiveContact = contactName !== undefined;
        for (const note of notes) {
          const followUpMs = note.followUpAt
            ? new Date(note.followUpAt).getTime()
            : Number.NaN;
          if (
            isActiveContact &&
            note.deletedAt === null &&
            note.followUpStatus === 'PENDING' &&
            note.followUpAt &&
            Number.isFinite(followUpMs) &&
            followUpMs > nowMs
          ) {
            alarmsToSchedule.push({
              noteId: note.id,
              contactName,
              noteText: note.text,
              followUpAt: note.followUpAt,
            });
          } else if (note.followUpAt) {
            alarmsToCancel.push(note.id);
          }
        }
      }

      for (const note of standaloneNotes) {
        const followUpMs = note.followUpAt
          ? new Date(note.followUpAt).getTime()
          : Number.NaN;
        if (
          note.deletedAt === null &&
          note.followUpStatus === 'PENDING' &&
          note.followUpAt &&
          Number.isFinite(followUpMs) &&
          followUpMs > nowMs
        ) {
          alarmsToSchedule.push({
            noteId: note.id,
            contactName: '',
            noteText: note.text,
            followUpAt: note.followUpAt,
          });
        } else if (note.followUpAt) {
          alarmsToCancel.push(note.id);
        }
      }

      set({
        contacts,
        deletedContacts,
        callLogsByContact,
        notesByContact,
        standaloneNotes,
        pendingSyncCount,
        isHydrating: false,
      });

      void CallerIdBridge.syncDirectory();

      if (alarmsToCancel.length > 0) {
        void cancelFollowUpAlarms(alarmsToCancel);
      }
      if (alarmsToSchedule.length > 0) {
        void Promise.allSettled(
          alarmsToSchedule.map((item) =>
            syncNoteFollowUpAlarm({
              noteId: item.noteId,
              contactName: item.contactName,
              noteText: item.noteText,
              followUpAt: item.followUpAt,
              followUpStatus: 'PENDING',
              deletedAt: null,
            })
          )
        );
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
    const prevContactName = normalizeResolvedContactName(
      resolveContactNameFromList(get().contacts, contactId)
    );
    const updatedContact = await contactRepo.updateContactLocally(contactId, input);
    if (!updatedContact) {
      return undefined;
    }

    await get().hydrateFromDatabase();
    void SyncManager.syncNow();

    const nextContactName = normalizeResolvedContactName(
      resolveContactNameFromList(get().contacts, contactId) ||
        mergeContactWithOwnerProfile(updatedContact).name
    );
    if (prevContactName !== nextContactName) {
      const contactNotes = get().notesByContact[contactId] ?? [];
      const futurePendingNotes = contactNotes.filter(
        (n) =>
          n.deletedAt === null &&
          n.followUpStatus === 'PENDING' &&
          Boolean(n.followUpAt) &&
          new Date(n.followUpAt as string).getTime() > Date.now()
      );
      if (futurePendingNotes.length > 0) {
        void Promise.allSettled(
          futurePendingNotes.map((note) =>
            syncNoteFollowUpAlarm({
              noteId: note.id,
              contactName: nextContactName,
              noteText: note.text,
              followUpAt: note.followUpAt,
              followUpStatus: note.followUpStatus,
              deletedAt: note.deletedAt,
            })
          )
        );
      }
    }

    return updatedContact;
  },

  deleteContacts: async (contactIds) => {
    if (contactIds.length === 0) {
      return;
    }
    const noteIdsToCancel = contactIds.flatMap((id) =>
      (get().notesByContact[id] ?? []).map((note) => note.id)
    );
    await contactRepo.softDeleteContactsLocally(contactIds);
    await cancelFollowUpAlarms(noteIdsToCancel);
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
    const noteIdsToCancel = contactIds.flatMap((id) =>
      (get().notesByContact[id] ?? []).map((note) => note.id)
    );
    await contactRepo.permanentlyDeleteContactsLocally(contactIds);
    await cancelFollowUpAlarms(noteIdsToCancel);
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
    const noteIdsToCancel = (get().notesByContact[contactId] ?? []).map(
      (note) => note.id
    );
    const deletedCount = await callLogRepo.softDeleteContactCallLogsLocally(contactId);
    await cancelFollowUpAlarms(noteIdsToCancel);
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return deletedCount;
  },

  deleteCallLog: async (_contactId, logId) => {
    await callLogRepo.softDeleteCallLogLocally(logId);
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  addCallNote: async (contactId, logId, noteText, followUpAt = null) => {
    const trimmed = noteText.trim();
    if (!trimmed) {
      return;
    }

    const userId = getCurrentUserId();
    const createdNote = await noteRepo.createNoteLocally({
      userId,
      contactId,
      callLogId: logId,
      content: trimmed,
      followUpAt,
    });

    if (createdNote && followUpAt) {
      const contactName = resolveContactNameFromList(get().contacts, contactId);
      await syncNoteFollowUpAlarm({
        noteId: createdNote.id,
        contactName,
        noteText: trimmed,
        followUpAt,
        followUpStatus: 'PENDING',
        deletedAt: null,
      });
    }

    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  addManualNoteEntry: async (contactId, noteText, followUpAt = null) => {
    const trimmed = noteText.trim();
    if (!trimmed) {
      return;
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

    if (createdNote && followUpAt) {
      const contactName = resolveContactNameFromList(get().contacts, contactId);
      await syncNoteFollowUpAlarm({
        noteId: createdNote.id,
        contactName,
        noteText: trimmed,
        followUpAt,
        followUpStatus: 'PENDING',
        deletedAt: null,
      });
    }

    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  addStandaloneFollowUp: async (noteText, followUpAt) => {
    const trimmed = noteText.trim();
    if (!trimmed || !followUpAt) {
      return;
    }

    const userId = getCurrentUserId();
    const createdNote = await noteRepo.createNoteLocally({
      userId,
      contactId: null,
      callLogId: null,
      content: trimmed,
      followUpAt,
    });

    if (createdNote) {
      await syncNoteFollowUpAlarm({
        noteId: createdNote.id,
        contactName: null,
        noteText: trimmed,
        followUpAt,
        followUpStatus: 'PENDING',
        deletedAt: null,
      });
    }

    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  updateCallNote: async (
    contactId,
    _logId,
    noteId,
    noteText,
    followUpAt,
    followUpStatus
  ) => {
    const trimmed = noteText.trim();
    if (!trimmed) {
      return;
    }

    const existingPool = contactId
      ? (get().notesByContact[contactId] ?? [])
      : get().standaloneNotes;
    const existingNote = existingPool.find((n) => n.id === noteId);
    const prevFollowUpAt = existingNote?.followUpAt ?? null;
    const prevStatus = existingNote?.followUpStatus ?? null;
    const resolvedContactId = existingNote?.contactId ?? contactId ?? null;

    await noteRepo.updateNoteLocally(noteId, {
      content: trimmed,
      followUpAt,
      followUpStatus,
    });

    const resolvedFollowUpAt =
      followUpAt === undefined ? prevFollowUpAt : followUpAt;
    const resolvedStatus: FollowUpStatus | null =
      followUpStatus !== undefined
        ? followUpStatus
        : resolvedFollowUpAt
          ? (prevStatus ?? 'PENDING')
          : null;
    const contactName = resolveContactNameFromList(
      get().contacts,
      resolvedContactId
    );

    await syncNoteFollowUpAlarm({
      noteId,
      contactName,
      noteText: trimmed,
      followUpAt: resolvedFollowUpAt,
      followUpStatus: resolvedStatus,
      deletedAt: null,
    });

    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  deleteCallNote: async (_contactId, _logId, noteId) => {
    await get().deleteNotes([noteId]);
  },

  deleteNotes: async (noteIds) => {
    if (noteIds.length === 0) {
      return;
    }
    await noteRepo.softDeleteNotesLocally(noteIds);
    await cancelFollowUpAlarms(noteIds);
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
    await noteRepo.markFollowUpsDoneLocally(noteIds);
    await cancelFollowUpAlarms(noteIds);
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  clearCompletedFollowUps: async () => {
    const userId = getCurrentUserId();
    const clearedIds = await noteRepo.clearCompletedFollowUpsLocally(userId);
    if (clearedIds.length > 0) {
      await cancelFollowUpAlarms(clearedIds);
    }
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return clearedIds.length;
  },
}));
