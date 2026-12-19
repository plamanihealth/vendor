import { create } from 'zustand';

import { calendarRepo, type FollowUpCalendarMapping } from '../db/calendarRepo';
import { callLogRepo } from '../db/callLogRepo';
import { noteRepo } from '../db/noteRepo';
import { getPendingOutboxCount } from '../db/outboxRepo';
import { vendorRepo } from '../db/vendorRepo';
import type {
  CallDirection,
  CallLogEntry,
  CallLogNote,
  FollowUpStatus,
} from '../models/CallLog';
import type { CreateVendorInput, UpdateVendorInput, Vendor } from '../models/Vendor';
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
  vendorId: string;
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
    vendorId: params.vendorId,
    calendarId: res.calendarId,
    calendarEventId: res.eventId,
    syncedFollowUpAt: nextFollowUpAt as string,
  });

  return { ok: true, synced: true };
}

export type VendorFilter = 'All' | 'Missed';

export interface RecordVendorCallInput {
  vendorId: string;
  direction: CallDirection;
  durationSeconds?: number;
  calledAt?: string;
}

interface VendorState {
  vendors: Vendor[];
  callLogsByVendor: Record<string, CallLogEntry[]>;
  notesByVendor: Record<string, CallLogNote[]>;
  calendarSyncedNoteIds: string[];
  searchQuery: string;
  activeFilter: VendorFilter;
  isHydrating: boolean;
  isSyncing: boolean;
  pendingSyncCount: number;
  setSearchQuery: (query: string) => void;
  setActiveFilter: (filter: VendorFilter) => void;
  setSyncStatus: (isSyncing: boolean, pendingCount?: number) => void;
  setPendingSyncCount: (count: number) => void;
  hydrateFromDatabase: () => Promise<void>;
  refreshFromBackend: () => Promise<boolean>;
  resetStore: () => void;
  addVendor: (input: CreateVendorInput) => Promise<Vendor>;
  updateVendor: (vendorId: string, input: UpdateVendorInput) => Promise<Vendor | undefined>;
  deleteVendors: (vendorIds: string[]) => Promise<void>;
  recordVendorCall: (input: RecordVendorCallInput) => Promise<void>;
  clearAllCallLogs: () => Promise<void>;
  clearVendorEmptyCallLogs: (vendorId: string) => Promise<number>;
  clearVendorCallLogs: (vendorId: string) => Promise<number>;
  deleteCallLog: (vendorId: string, logId: string) => Promise<void>;
  addCallNote: (
    vendorId: string,
    logId: string | null,
    noteText: string,
    followUpAt?: string | null,
    syncToCalendar?: boolean
  ) => Promise<CalendarSyncOutcome>;
  addManualNoteEntry: (
    vendorId: string,
    noteText: string,
    followUpAt?: string | null,
    syncToCalendar?: boolean
  ) => Promise<CalendarSyncOutcome>;
  updateCallNote: (
    vendorId: string,
    logId: string | null,
    noteId: string,
    noteText: string,
    followUpAt?: string | null,
    followUpStatus?: FollowUpStatus | null,
    syncToCalendar?: boolean
  ) => Promise<CalendarSyncOutcome>;
  deleteCallNote: (vendorId: string, logId: string | null, noteId: string) => Promise<void>;
  markFollowUpDone: (noteId: string) => Promise<void>;
  clearCompletedFollowUps: () => Promise<number>;
  toggleFollowUpCalendarSync: (noteId: string) => Promise<CalendarSyncOutcome>;
}

function getCurrentUserId(): string {
  return useAuthStore.getState().user.id;
}

export const useVendorStore = create<VendorState>((set, get) => ({
  vendors: [],
  callLogsByVendor: {},
  notesByVendor: {},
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
        vendors: [],
        callLogsByVendor: {},
        notesByVendor: {},
        calendarSyncedNoteIds: [],
        pendingSyncCount: 0,
        isHydrating: false,
      });
      return;
    }

    set({ isHydrating: true });
    try {
      const [
        vendors,
        callLogsByVendor,
        notesByVendor,
        pendingSyncCount,
        calendarMappings,
      ] = await Promise.all([
        vendorRepo.getActiveVendors(userId),
        callLogRepo.getActiveCallLogsByVendorMap(userId),
        noteRepo.getActiveNotesByVendorMap(userId),
        getPendingOutboxCount(),
        calendarRepo.getAllMappings(userId),
      ]);

      if (getCurrentUserId() !== userId) {
        set({ isHydrating: false });
        return;
      }

      const activeNotesById = new Map<string, CallLogNote>();
      const activeVendorIds = new Set(vendors.map((v) => v.id));
      for (const [vendorId, notes] of Object.entries(notesByVendor)) {
        if (!activeVendorIds.has(vendorId)) {
          continue;
        }
        for (const note of notes) {
          if (note.deletedAt === null) {
            activeNotesById.set(note.id, note);
          }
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
        vendors,
        callLogsByVendor,
        notesByVendor,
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
                vendorId: item.mapping.vendorId,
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
      vendors: [],
      callLogsByVendor: {},
      notesByVendor: {},
      calendarSyncedNoteIds: [],
      searchQuery: '',
      activeFilter: 'All',
      isHydrating: false,
      isSyncing: false,
      pendingSyncCount: 0,
    });
  },

  addVendor: async (input) => {
    const newVendor = await vendorRepo.createVendorLocally(
      getCurrentUserId(),
      input,
      get().vendors.length
    );

    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return newVendor;
  },

  updateVendor: async (vendorId, input) => {
    const updatedVendor = await vendorRepo.updateVendorLocally(vendorId, input);
    if (!updatedVendor) {
      return undefined;
    }

    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return updatedVendor;
  },

  deleteVendors: async (vendorIds) => {
    if (vendorIds.length === 0) {
      return;
    }
    const mappings = await calendarRepo.getMappingsByVendorIds(vendorIds);
    await vendorRepo.softDeleteVendorsLocally(vendorIds);
    await cleanupCalendarMappings(mappings);
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  recordVendorCall: async (input) => {
    await callLogRepo.createCallLogLocally({
      userId: getCurrentUserId(),
      vendorId: input.vendorId,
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

  clearVendorEmptyCallLogs: async (vendorId) => {
    const deletedCount = await callLogRepo.softDeleteEmptyVendorCallLogsLocally(vendorId);
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return deletedCount;
  },

  clearVendorCallLogs: async (vendorId) => {
    const mappings = await calendarRepo.getMappingsByVendorIds([vendorId]);
    const deletedCount = await callLogRepo.softDeleteVendorCallLogsLocally(vendorId);
    await cleanupCalendarMappings(mappings);
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return deletedCount;
  },

  deleteCallLog: async (_vendorId, logId) => {
    await callLogRepo.softDeleteCallLogLocally(logId);
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  addCallNote: async (
    vendorId,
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
      vendorId,
      callLogId: logId,
      content: trimmed,
      followUpAt,
    });

    const calendarOutcome = createdNote
      ? await syncNoteCalendarState({
          noteId: createdNote.id,
          userId,
          vendorId,
          nextFollowUpAt: followUpAt,
          syncToCalendar,
        })
      : NOOP_CALENDAR_OUTCOME;

    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return calendarOutcome;
  },

  addManualNoteEntry: async (
    vendorId,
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
      vendorId,
      direction: 'manual',
      durationSeconds: 0,
      calledAt: now,
    });

    const createdNote = await noteRepo.createNoteLocally({
      userId,
      vendorId,
      callLogId: manualEntry?.id ?? null,
      content: trimmed,
      followUpAt,
    });

    const calendarOutcome = createdNote
      ? await syncNoteCalendarState({
          noteId: createdNote.id,
          userId,
          vendorId,
          nextFollowUpAt: followUpAt,
          syncToCalendar,
        })
      : NOOP_CALENDAR_OUTCOME;

    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return calendarOutcome;
  },

  updateCallNote: async (
    vendorId,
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

    const existingNote = (get().notesByVendor[vendorId] ?? []).find(
      (n) => n.id === noteId
    );
    const prevFollowUpAt = existingNote?.followUpAt ?? null;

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
      vendorId,
      prevFollowUpAt,
      nextFollowUpAt: resolvedFollowUpAt,
      syncToCalendar,
    });

    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
    return calendarOutcome;
  },

  deleteCallNote: async (_vendorId, _logId, noteId) => {
    const existingMapping = await calendarRepo.getMappingByNoteId(noteId);
    await noteRepo.softDeleteNoteLocally(noteId);
    if (existingMapping) {
      await cleanupCalendarMappings([existingMapping]);
    }
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  markFollowUpDone: async (noteId) => {
    const existingMapping = await calendarRepo.getMappingByNoteId(noteId);
    await noteRepo.markFollowUpDoneLocally(noteId);
    if (existingMapping) {
      await cleanupCalendarMappings([existingMapping]);
    }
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
    let targetVendorId = '';
    for (const [vId, notes] of Object.entries(get().notesByVendor)) {
      targetNote = notes.find(
        (n) => n.id === noteId && n.deletedAt === null
      );
      if (targetNote) {
        targetVendorId = targetNote.vendorId ?? vId;
        break;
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
      vendorId: targetVendorId,
      nextFollowUpAt: targetNote.followUpAt,
      syncToCalendar: true,
    });
    await get().hydrateFromDatabase();
    return outcome;
  },
}));
