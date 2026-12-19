import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';

import { getLatestOutboxError } from '../db/outboxRepo';
import type { CallLogEntry, FollowUpItem } from '../models/CallLog';
import type { CreateVendorInput, DateGroup, Vendor } from '../models/Vendor';
import {
  CallerIdBridge,
  type CallerIdStatus,
  DEFAULT_CALLER_ID_STATUS,
} from '../native/CallerIdBridge';
import { useAuthStore } from '../store/useAuthStore';
import { useVendorStore, type VendorFilter } from '../store/useVendorStore';
import { SyncManager } from '../sync/SyncManager';
import {
  openDevicePermissionSettings,
  routeNextCallerIdPermission,
} from '../utils/callerIdPermissions';
import { mergeVendorWithOwnerProfile } from '../utils/contactMerge';
import {
  getActiveFollowUpSectionKey,
  getPastFollowUpSectionKey,
} from '../utils/formatters';
import { openPhoneCall } from '../utils/linking';

export type HomeTab = 'recents' | 'contacts' | 'followUps';
export type FollowUpSegment = 'active' | 'past';

export type HomeListRow =
  | { type: 'header'; id: string; title: string }
  | { type: 'recent'; id: string; vendor: Vendor; callLog: CallLogEntry }
  | { type: 'contact'; id: string; vendor: Vendor }
  | { type: 'followUp'; id: string; followUp: FollowUpItem; sectionIso?: string };

const DATE_GROUP_ORDER: readonly DateGroup[] = ['TODAY', 'YESTERDAY', 'EARLIER'];
const RECENTS_PAGE_SIZE = 50;

function matchesSearchQuery(vendor: Vendor, normalizedQuery: string): boolean {
  if (normalizedQuery.length === 0) {
    return true;
  }
  const haystack = [
    vendor.name,
    vendor.company,
    vendor.memoryTag,
    vendor.phone,
    ...vendor.services,
  ]
    .join(' ')
    .toLowerCase();

  return haystack.includes(normalizedQuery);
}

export interface HomeControllerResult {
  userFullName: string;
  userAvatarUrl?: string;
  activeTab: HomeTab;
  followUpSegment: FollowUpSegment;
  searchQuery: string;
  activeFilter: VendorFilter;
  missedCount: number;
  hasAnyCallLogs: boolean;
  recentsRows: HomeListRow[];
  contactsRows: HomeListRow[];
  followUpRows: HomeListRow[];
  calendarSyncedNoteIds: string[];
  activeFollowUpCount: number;
  pastFollowUpCount: number;
  isSelectionMode: boolean;
  selectedVendorIds: string[];
  allFilteredContactsSelected: boolean;
  isAddVendorVisible: boolean;
  isSyncing: boolean;
  pendingSyncCount: number;
  isRefreshing: boolean;
  callerIdStatus: CallerIdStatus;
  toastMessage: string | null;
  setActiveTab: (tab: HomeTab) => void;
  setFollowUpSegment: (segment: FollowUpSegment) => void;
  setSearchQuery: (query: string) => void;
  clearSearch: () => void;
  setActiveFilter: (filter: VendorFilter) => void;
  loadMoreRecents: () => void;
  handleRefresh: () => Promise<void>;
  handleAllowCallerId: () => Promise<void>;
  handleClearAllCallLogs: () => void;
  handleMarkFollowUpDone: (noteId: string) => Promise<void>;
  handleToggleFollowUpCalendar: (item: FollowUpItem) => Promise<void>;
  handleClearPastFollowUps: () => void;
  handleCallFollowUp: (item: FollowUpItem) => Promise<void>;
  enterSelectionMode: (vendorId: string) => void;
  toggleVendorSelection: (vendorId: string) => void;
  toggleSelectAllContacts: () => void;
  exitSelectionMode: () => void;
  handleDeleteSelectedVendors: () => void;
  openAddVendor: () => void;
  closeAddVendor: () => void;
  handleCallVendor: (vendor: Vendor) => Promise<void>;
  handleAddVendor: (input: CreateVendorInput) => Promise<void>;
}

export function useHomeController(): HomeControllerResult {
  const user = useAuthStore((state) => state.user);
  const vendors = useVendorStore((state) => state.vendors);
  const callLogsByVendor = useVendorStore((state) => state.callLogsByVendor);
  const notesByVendor = useVendorStore((state) => state.notesByVendor);
  const calendarSyncedNoteIds = useVendorStore(
    (state) => state.calendarSyncedNoteIds
  );
  const searchQuery = useVendorStore((state) => state.searchQuery);
  const activeFilter = useVendorStore((state) => state.activeFilter);
  const isSyncing = useVendorStore((state) => state.isSyncing);
  const pendingSyncCount = useVendorStore((state) => state.pendingSyncCount);
  const setSearchQuery = useVendorStore((state) => state.setSearchQuery);
  const setActiveFilter = useVendorStore((state) => state.setActiveFilter);
  const addVendor = useVendorStore((state) => state.addVendor);
  const deleteVendors = useVendorStore((state) => state.deleteVendors);
  const clearAllCallLogs = useVendorStore((state) => state.clearAllCallLogs);
  const markFollowUpDone = useVendorStore((state) => state.markFollowUpDone);
  const clearCompletedFollowUps = useVendorStore(
    (state) => state.clearCompletedFollowUps
  );
  const toggleFollowUpCalendarSync = useVendorStore(
    (state) => state.toggleFollowUpCalendarSync
  );
  const refreshFromBackend = useVendorStore((state) => state.refreshFromBackend);

  const [activeTab, setActiveTabState] = useState<HomeTab>('recents');
  const [followUpSegment, setFollowUpSegment] = useState<FollowUpSegment>('active');
  const [recentsPage, setRecentsPage] = useState(1);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedVendorIds, setSelectedVendorIds] = useState<string[]>([]);
  const [isAddVendorVisible, setIsAddVendorVisible] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [callerIdStatus, setCallerIdStatus] = useState<CallerIdStatus>(
    DEFAULT_CALLER_ID_STATUS
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshCallerIdStatus = useCallback(async () => {
    const status = await CallerIdBridge.getStatus();
    setCallerIdStatus(status);
  }, []);

  useEffect(() => {
    void refreshCallerIdStatus();
    const sub = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        void refreshCallerIdStatus();
      }
    });
    return () => {
      sub.remove();
    };
  }, [refreshCallerIdStatus]);

  useFocusEffect(
    useCallback(() => {
      void refreshCallerIdStatus();
      void SyncManager.syncNow();
    }, [refreshCallerIdStatus])
  );

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  const mergedVendors = useMemo(
    () => vendors.map((vendor) => mergeVendorWithOwnerProfile(vendor)),
    [vendors]
  );

  const vendorById = useMemo(() => {
    const map = new Map<string, Vendor>();
    for (const vendor of mergedVendors) {
      map.set(vendor.id, vendor);
    }
    return map;
  }, [mergedVendors]);

  const allCallRecords = useMemo(() => {
    const items: Array<{ callLog: CallLogEntry; vendor: Vendor }> = [];
    for (const [vendorId, logs] of Object.entries(callLogsByVendor)) {
      const vendor = vendorById.get(vendorId);
      if (!vendor) {
        continue;
      }
      for (const callLog of logs) {
        if (callLog.direction === 'manual') {
          continue;
        }
        items.push({ callLog, vendor });
      }
    }
    items.sort((a, b) => b.callLog.timestampMs - a.callLog.timestampMs);
    return items;
  }, [callLogsByVendor, vendorById]);

  const hasAnyCallLogs = allCallRecords.length > 0;

  const missedCount = useMemo(
    () => allCallRecords.filter((item) => item.callLog.direction === 'missed').length,
    [allCallRecords]
  );

  const filteredRecents = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return allCallRecords.filter(({ callLog, vendor }) => {
      const matchesFilter = activeFilter === 'All' || callLog.direction === 'missed';
      if (!matchesFilter) {
        return false;
      }
      return matchesSearchQuery(vendor, normalizedQuery);
    });
  }, [activeFilter, allCallRecords, searchQuery]);

  const paginatedRecents = useMemo(
    () => filteredRecents.slice(0, recentsPage * RECENTS_PAGE_SIZE),
    [filteredRecents, recentsPage]
  );

  const recentsRows = useMemo<HomeListRow[]>(() => {
    const grouped: Record<DateGroup, Array<{ callLog: CallLogEntry; vendor: Vendor }>> = {
      TODAY: [],
      YESTERDAY: [],
      EARLIER: [],
    };

    for (const item of paginatedRecents) {
      grouped[item.callLog.dateGroup].push(item);
    }

    const flattened: HomeListRow[] = [];
    for (const group of DATE_GROUP_ORDER) {
      const groupItems = grouped[group];
      if (groupItems.length === 0) {
        continue;
      }
      flattened.push({
        type: 'header',
        id: `recents-header-${group}`,
        title: group,
      });
      for (const { callLog, vendor } of groupItems) {
        flattened.push({
          type: 'recent',
          id: `recent-${callLog.id}`,
          vendor,
          callLog,
        });
      }
    }

    return flattened;
  }, [paginatedRecents]);

  const loadMoreRecents = useCallback(() => {
    if (paginatedRecents.length < filteredRecents.length) {
      setRecentsPage((prev) => prev + 1);
    }
  }, [filteredRecents.length, paginatedRecents.length]);

  const filteredSortedContacts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return mergedVendors
      .filter((vendor) => matchesSearchQuery(vendor, normalizedQuery))
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [mergedVendors, searchQuery]);

  const contactsRows = useMemo<HomeListRow[]>(() => {
    const flattened: HomeListRow[] = [];
    let currentLetter = '';

    for (const vendor of filteredSortedContacts) {
      const firstChar = vendor.name.trim().charAt(0).toUpperCase();
      const letter = /[A-Z]/.test(firstChar) ? firstChar : '#';

      if (letter !== currentLetter) {
        currentLetter = letter;
        flattened.push({
          type: 'header',
          id: `contacts-header-${letter}`,
          title: letter,
        });
      }

      flattened.push({
        type: 'contact',
        id: `contact-${vendor.id}`,
        vendor,
      });
    }

    return flattened;
  }, [filteredSortedContacts]);

  const { activeFollowUps, pastFollowUps } = useMemo(() => {
    const active: FollowUpItem[] = [];
    const past: FollowUpItem[] = [];

    for (const [vendorId, notes] of Object.entries(notesByVendor)) {
      const vendor = vendorById.get(vendorId);
      if (!vendor) {
        continue;
      }

      for (const note of notes) {
        if (note.deletedAt) {
          continue;
        }
        if (!note.followUpAt || !note.followUpStatus) {
          continue;
        }
        if (note.followUpStatus !== 'PENDING' && note.followUpStatus !== 'DONE') {
          continue;
        }

        const followUpAtMs = new Date(note.followUpAt).getTime();
        if (Number.isNaN(followUpAtMs)) {
          continue;
        }

        const item: FollowUpItem = {
          noteId: note.id,
          vendorId,
          contactName: vendor.name,
          contactPhone: vendor.phone,
          memoryTag: vendor.memoryTag,
          company: vendor.company,
          location: vendor.location,
          text: note.text,
          followUpAt: note.followUpAt,
          followUpAtMs,
          followUpStatus: note.followUpStatus,
          notedAt: note.notedAt ?? '',
          updatedAt: note.updatedAt ?? note.notedAt ?? '',
        };

        if (note.followUpStatus === 'PENDING') {
          active.push(item);
        } else {
          past.push(item);
        }
      }
    }

    // Active: soonest / overdue first
    active.sort((a, b) => a.followUpAtMs - b.followUpAtMs);
    // Past: most recent first
    past.sort((a, b) => {
      const aTime = new Date(a.updatedAt || a.followUpAt).getTime();
      const bTime = new Date(b.updatedAt || b.followUpAt).getTime();
      return bTime - aTime;
    });

    return { activeFollowUps: active, pastFollowUps: past };
  }, [notesByVendor, vendorById]);

  const followUpRows = useMemo<HomeListRow[]>(() => {
    const flattened: HomeListRow[] = [];
    if (followUpSegment === 'active') {
      const nowMs = Date.now();
      let currentKey = '';
      for (const followUp of activeFollowUps) {
        const section = getActiveFollowUpSectionKey(followUp.followUpAt, nowMs);
        if (section.key !== currentKey) {
          currentKey = section.key;
          flattened.push({
            type: 'header',
            id: `followup-active-header-${section.key}`,
            title: section.title,
          });
        }
        flattened.push({
          type: 'followUp',
          id: `followup-${followUp.noteId}`,
          followUp,
          sectionIso: followUp.followUpAt,
        });
      }
      return flattened;
    }

    let currentKey = '';
    for (const followUp of pastFollowUps) {
      const sectionIso = followUp.updatedAt || followUp.followUpAt;
      const section = getPastFollowUpSectionKey(sectionIso);
      if (section.key !== currentKey) {
        currentKey = section.key;
        flattened.push({
          type: 'header',
          id: `followup-past-header-${section.key}`,
          title: section.title,
        });
      }
      flattened.push({
        type: 'followUp',
        id: `followup-${followUp.noteId}`,
        followUp,
        sectionIso,
      });
    }
    return flattened;
  }, [activeFollowUps, followUpSegment, pastFollowUps]);

  const setActiveTab = useCallback((tab: HomeTab) => {
    setActiveTabState(tab);
    if (tab !== 'contacts') {
      setIsSelectionMode(false);
      setSelectedVendorIds([]);
    }
  }, []);

  const clearSearch = useCallback(() => {
    setSearchQuery('');
  }, [setSearchQuery]);

  const handleClearAllCallLogs = useCallback(() => {
    if (!hasAnyCallLogs) {
      return;
    }
    Alert.alert(
      'Clear All Call History?',
      'This will remove all recent call logs from your Recents tab. Your saved contacts will not be deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => {
            void clearAllCallLogs();
            setRecentsPage(1);
            showToast('Call history cleared');
          },
        },
      ]
    );
  }, [clearAllCallLogs, hasAnyCallLogs, showToast]);

  const handleMarkFollowUpDone = useCallback(
    async (noteId: string) => {
      await markFollowUpDone(noteId);
      showToast('Follow-up marked done');
    },
    [markFollowUpDone, showToast]
  );

  const handleClearPastFollowUps = useCallback(() => {
    if (pastFollowUps.length === 0) {
      return;
    }
    Alert.alert(
      'Clear Past Follow-Ups?',
      'Completed follow-ups will be removed from this Past list, while the original notes remain saved in each contact’s timeline.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => {
            void clearCompletedFollowUps().then((count) => {
              if (count > 0) {
                showToast('Past follow-ups cleared');
              }
            });
          },
        },
      ]
    );
  }, [clearCompletedFollowUps, pastFollowUps.length, showToast]);

  const handleCallFollowUp = useCallback(
    async (item: FollowUpItem) => {
      const result = await openPhoneCall(item.contactPhone, item.contactName);
      showToast(result.message);
    },
    [showToast]
  );

  const enterSelectionMode = useCallback((vendorId: string) => {
    setIsSelectionMode(true);
    setSelectedVendorIds([vendorId]);
  }, []);

  const toggleVendorSelection = useCallback((vendorId: string) => {
    setSelectedVendorIds((prev) =>
      prev.includes(vendorId)
        ? prev.filter((id) => id !== vendorId)
        : [...prev, vendorId]
    );
  }, []);

  const allFilteredContactsSelected = useMemo(() => {
    if (filteredSortedContacts.length === 0) {
      return false;
    }
    const selectedSet = new Set(selectedVendorIds);
    return filteredSortedContacts.every((vendor) => selectedSet.has(vendor.id));
  }, [filteredSortedContacts, selectedVendorIds]);

  const toggleSelectAllContacts = useCallback(() => {
    if (allFilteredContactsSelected) {
      setSelectedVendorIds([]);
      return;
    }
    setSelectedVendorIds(filteredSortedContacts.map((vendor) => vendor.id));
  }, [allFilteredContactsSelected, filteredSortedContacts]);

  const exitSelectionMode = useCallback(() => {
    setIsSelectionMode(false);
    setSelectedVendorIds([]);
  }, []);

  const handleDeleteSelectedVendors = useCallback(() => {
    if (selectedVendorIds.length === 0) {
      return;
    }
    const count = selectedVendorIds.length;
    const noun = count === 1 ? 'contact' : 'contacts';
    Alert.alert(
      `Delete ${count} ${noun}?`,
      `Are you sure you want to remove the selected ${noun} from your list?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void deleteVendors(selectedVendorIds);
            setIsSelectionMode(false);
            setSelectedVendorIds([]);
            showToast(`Deleted ${count} ${noun}`);
          },
        },
      ]
    );
  }, [deleteVendors, selectedVendorIds, showToast]);

  const openAddVendor = useCallback(() => {
    setIsAddVendorVisible(true);
  }, []);

  const closeAddVendor = useCallback(() => {
    setIsAddVendorVisible(false);
  }, []);

  const handleCallVendor = useCallback(
    async (vendor: Vendor) => {
      const result = await openPhoneCall(vendor.phone, vendor.name);
      showToast(result.message);
    },
    [showToast]
  );

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const hadPending = pendingSyncCount > 0;
      const synced = await refreshFromBackend();
      await refreshCallerIdStatus();

      if (synced) {
        if (hadPending) {
          showToast('All changes synced');
        }
      } else {
        const remaining = await SyncManager.getPendingCount();
        if (remaining > 0) {
          const lastError = await getLatestOutboxError();
          showToast(
            lastError
              ? `Sync pending (${remaining}): ${lastError}`
              : `${remaining} changes waiting for internet`
          );
        } else {
          showToast('Unable to refresh right now');
        }
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [pendingSyncCount, refreshCallerIdStatus, refreshFromBackend, showToast]);

  const handleAllowCallerId = useCallback(async () => {
    const updatedStatus = await routeNextCallerIdPermission(callerIdStatus);
    setCallerIdStatus(updatedStatus);
  }, [callerIdStatus]);

  const handleToggleFollowUpCalendar = useCallback(
    async (item: FollowUpItem) => {
      const outcome = await toggleFollowUpCalendarSync(item.noteId);
      if (outcome.ok) {
        showToast(
          outcome.synced
            ? 'Added to phone calendar'
            : 'Removed from phone calendar'
        );
        return;
      }
      if (outcome.permissionDenied && !outcome.canAskAgain) {
        Alert.alert(
          'Calendar Permission Needed',
          'Allow Calendar access in Settings to add this follow-up to your phone calendar.',
          [
            { text: 'Not Now', style: 'cancel' },
            {
              text: 'Open Settings',
              onPress: () => {
                void openDevicePermissionSettings();
              },
            },
          ]
        );
        return;
      }
      if (outcome.message) {
        showToast(outcome.message);
      }
    },
    [showToast, toggleFollowUpCalendarSync]
  );

  const handleAddVendor = useCallback(
    async (input: CreateVendorInput) => {
      const created = await addVendor(input);
      setIsAddVendorVisible(false);
      showToast(`Added ${created.name}`);
    },
    [addVendor, showToast]
  );

  return {
    userFullName: user.fullName,
    userAvatarUrl: user.avatarUrl,
    activeTab,
    followUpSegment,
    searchQuery,
    activeFilter,
    missedCount,
    hasAnyCallLogs,
    recentsRows,
    contactsRows,
    followUpRows,
    calendarSyncedNoteIds,
    activeFollowUpCount: activeFollowUps.length,
    pastFollowUpCount: pastFollowUps.length,
    isSelectionMode,
    selectedVendorIds,
    allFilteredContactsSelected,
    isAddVendorVisible,
    isSyncing,
    pendingSyncCount,
    isRefreshing,
    callerIdStatus,
    toastMessage,
    setActiveTab,
    setFollowUpSegment,
    setSearchQuery,
    clearSearch,
    setActiveFilter,
    loadMoreRecents,
    handleRefresh,
    handleAllowCallerId,
    handleClearAllCallLogs,
    handleMarkFollowUpDone,
    handleToggleFollowUpCalendar,
    handleClearPastFollowUps,
    handleCallFollowUp,
    enterSelectionMode,
    toggleVendorSelection,
    toggleSelectAllContacts,
    exitSelectionMode,
    handleDeleteSelectedVendors,
    openAddVendor,
    closeAddVendor,
    handleCallVendor,
    handleAddVendor,
  };
}
