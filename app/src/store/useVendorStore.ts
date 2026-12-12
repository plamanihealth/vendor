import { create } from 'zustand';

import { callLogRepo } from '../db/callLogRepo';
import { noteRepo } from '../db/noteRepo';
import { getPendingOutboxCount } from '../db/outboxRepo';
import { vendorRepo } from '../db/vendorRepo';
import type { CallDirection, CallLogEntry } from '../models/CallLog';
import type { CreateVendorInput, UpdateVendorInput, Vendor } from '../models/Vendor';
import { CallerIdBridge } from '../native/CallerIdBridge';
import { SyncManager } from '../sync/SyncManager';
import { useAuthStore } from './useAuthStore';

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
  addCallNote: (vendorId: string, logId: string, noteText: string) => Promise<void>;
  updateCallNote: (
    vendorId: string,
    logId: string,
    noteId: string,
    noteText: string
  ) => Promise<void>;
  deleteCallNote: (vendorId: string, logId: string, noteId: string) => Promise<void>;
}

function getCurrentUserId(): string {
  return useAuthStore.getState().user.id;
}

export const useVendorStore = create<VendorState>((set, get) => ({
  vendors: [],
  callLogsByVendor: {},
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
        pendingSyncCount: 0,
        isHydrating: false,
      });
      return;
    }

    set({ isHydrating: true });
    try {
      const [vendors, callLogsByVendor, pendingSyncCount] = await Promise.all([
        vendorRepo.getActiveVendors(userId),
        callLogRepo.getActiveCallLogsByVendorMap(userId),
        getPendingOutboxCount(),
      ]);

      if (getCurrentUserId() !== userId) {
        set({ isHydrating: false });
        return;
      }

      set({
        vendors,
        callLogsByVendor,
        pendingSyncCount,
        isHydrating: false,
      });

      void CallerIdBridge.syncDirectory();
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
    void CallerIdBridge.syncDirectory();
    void SyncManager.syncNow();
    return newVendor;
  },

  updateVendor: async (vendorId, input) => {
    const updatedVendor = await vendorRepo.updateVendorLocally(vendorId, input);
    if (!updatedVendor) {
      return undefined;
    }

    await get().hydrateFromDatabase();
    void CallerIdBridge.syncDirectory();
    void SyncManager.syncNow();
    return updatedVendor;
  },

  deleteVendors: async (vendorIds) => {
    if (vendorIds.length === 0) {
      return;
    }
    await vendorRepo.softDeleteVendorsLocally(vendorIds);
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
    const deletedCount = await callLogRepo.softDeleteVendorCallLogsLocally(vendorId);
    await get().hydrateFromDatabase();
    void CallerIdBridge.syncDirectory();
    void SyncManager.syncNow();
    return deletedCount;
  },

  deleteCallLog: async (_vendorId, logId) => {
    await callLogRepo.softDeleteCallLogLocally(logId);
    await get().hydrateFromDatabase();
    void SyncManager.syncNow();
  },

  addCallNote: async (vendorId, logId, noteText) => {
    const trimmed = noteText.trim();
    if (!trimmed) {
      return;
    }

    await noteRepo.createNoteLocally({
      userId: getCurrentUserId(),
      vendorId,
      callLogId: logId,
      content: trimmed,
    });
    await get().hydrateFromDatabase();
    void CallerIdBridge.syncDirectory();
    void SyncManager.syncNow();
  },

  updateCallNote: async (_vendorId, _logId, noteId, noteText) => {
    const trimmed = noteText.trim();
    if (!trimmed) {
      return;
    }

    await noteRepo.updateNoteLocally(noteId, trimmed);
    await get().hydrateFromDatabase();
    void CallerIdBridge.syncDirectory();
    void SyncManager.syncNow();
  },

  deleteCallNote: async (_vendorId, _logId, noteId) => {
    await noteRepo.softDeleteNoteLocally(noteId);
    await get().hydrateFromDatabase();
    void CallerIdBridge.syncDirectory();
    void SyncManager.syncNow();
  },
}));
