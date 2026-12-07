import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { getLatestOutboxError } from '../db/outboxRepo';
import type { CallLogEntry } from '../models/CallLog';
import type { CreateVendorInput, DateGroup, Vendor } from '../models/Vendor';
import { CallerIdBridge, type CallerIdStatus } from '../native/CallerIdBridge';
import { useAuthStore } from '../store/useAuthStore';
import { useVendorStore, type VendorFilter } from '../store/useVendorStore';
import { SyncManager } from '../sync/SyncManager';
import { openPhoneCall } from '../utils/linking';

export type HomeTab = 'recents' | 'contacts';

export type HomeListRow =
  | { type: 'header'; id: string; title: string }
  | { type: 'recent'; id: string; vendor: Vendor; callLog: CallLogEntry }
  | { type: 'contact'; id: string; vendor: Vendor };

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
  searchQuery: string;
  activeFilter: VendorFilter;
  missedCount: number;
  hasAnyCallLogs: boolean;
  recentsRows: HomeListRow[];
  contactsRows: HomeListRow[];
  isSelectionMode: boolean;
  selectedVendorIds: string[];
  allFilteredContactsSelected: boolean;
  isAddVendorVisible: boolean;
  isSyncing: boolean;
  pendingSyncCount: number;
  isRefreshing: boolean;
  callerIdStatus: CallerIdStatus;
  isCallerIdBannerDismissed: boolean;
  toastMessage: string | null;
  setActiveTab: (tab: HomeTab) => void;
  setSearchQuery: (query: string) => void;
  clearSearch: () => void;
  setActiveFilter: (filter: VendorFilter) => void;
  loadMoreRecents: () => void;
  handleRefresh: () => Promise<void>;
  handleRequestCallScreeningRole: () => Promise<void>;
  handleRequestOverlayPermission: () => Promise<void>;
  handleRequestPhonePermissions: () => Promise<void>;
  handleOpenCallDirectorySettings: () => Promise<void>;
  dismissCallerIdBanner: () => void;
  handleClearAllCallLogs: () => void;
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
  const searchQuery = useVendorStore((state) => state.searchQuery);
  const activeFilter = useVendorStore((state) => state.activeFilter);
  const isSyncing = useVendorStore((state) => state.isSyncing);
  const pendingSyncCount = useVendorStore((state) => state.pendingSyncCount);
  const setSearchQuery = useVendorStore((state) => state.setSearchQuery);
  const setActiveFilter = useVendorStore((state) => state.setActiveFilter);
  const addVendor = useVendorStore((state) => state.addVendor);
  const deleteVendors = useVendorStore((state) => state.deleteVendors);
  const clearAllCallLogs = useVendorStore((state) => state.clearAllCallLogs);
  const refreshFromBackend = useVendorStore((state) => state.refreshFromBackend);

  useFocusEffect(
    useCallback(() => {
      void SyncManager.syncNow();
    }, [])
  );

  const [activeTab, setActiveTabState] = useState<HomeTab>('recents');
  const [recentsPage, setRecentsPage] = useState(1);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedVendorIds, setSelectedVendorIds] = useState<string[]>([]);
  const [isAddVendorVisible, setIsAddVendorVisible] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCallerIdBannerDismissed, setIsCallerIdBannerDismissed] = useState(false);
  const [callerIdStatus, setCallerIdStatus] = useState<CallerIdStatus>({
    platform: 'other',
    isSupported: false,
    hasCallScreeningRole: false,
    hasOverlayPermission: false,
    hasPhonePermissions: false,
    callDirectoryEnabled: false,
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshCallerIdStatus = useCallback(async () => {
    const status = await CallerIdBridge.getStatus();
    setCallerIdStatus(status);
  }, []);

  useEffect(() => {
    void refreshCallerIdStatus();
  }, [refreshCallerIdStatus]);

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

  const vendorById = useMemo(() => {
    const map = new Map<string, Vendor>();
    for (const vendor of vendors) {
      map.set(vendor.id, vendor);
    }
    return map;
  }, [vendors]);

  const allCallRecords = useMemo(() => {
    const items: Array<{ callLog: CallLogEntry; vendor: Vendor }> = [];
    for (const [vendorId, logs] of Object.entries(callLogsByVendor)) {
      const vendor = vendorById.get(vendorId);
      if (!vendor) {
        continue;
      }
      for (const callLog of logs) {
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
    return vendors
      .filter((vendor) => matchesSearchQuery(vendor, normalizedQuery))
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [searchQuery, vendors]);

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
      'This will remove all recent call logs from your Recents tab. Your saved vendors in Contacts will not be deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => {
            clearAllCallLogs();
            setRecentsPage(1);
            showToast('Call history cleared');
          },
        },
      ]
    );
  }, [clearAllCallLogs, hasAnyCallLogs, showToast]);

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
    const noun = count === 1 ? 'vendor' : 'vendors';
    Alert.alert(
      `Delete ${count} ${noun}?`,
      `Are you sure you want to remove the selected ${noun} from your directory?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteVendors(selectedVendorIds);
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

  const handleRequestCallScreeningRole = useCallback(async () => {
    await CallerIdBridge.requestCallScreeningRole();
    await refreshCallerIdStatus();
  }, [refreshCallerIdStatus]);

  const handleRequestOverlayPermission = useCallback(async () => {
    await CallerIdBridge.requestOverlayPermission();
    await refreshCallerIdStatus();
  }, [refreshCallerIdStatus]);

  const handleRequestPhonePermissions = useCallback(async () => {
    await CallerIdBridge.requestPhonePermissions();
    await refreshCallerIdStatus();
  }, [refreshCallerIdStatus]);

  const handleOpenCallDirectorySettings = useCallback(async () => {
    await CallerIdBridge.openCallDirectorySettings();
    await refreshCallerIdStatus();
  }, [refreshCallerIdStatus]);

  const dismissCallerIdBanner = useCallback(() => {
    setIsCallerIdBannerDismissed(true);
  }, []);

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
    searchQuery,
    activeFilter,
    missedCount,
    hasAnyCallLogs,
    recentsRows,
    contactsRows,
    isSelectionMode,
    selectedVendorIds,
    allFilteredContactsSelected,
    isAddVendorVisible,
    isSyncing,
    pendingSyncCount,
    isRefreshing,
    callerIdStatus,
    isCallerIdBannerDismissed,
    toastMessage,
    setActiveTab,
    setSearchQuery,
    clearSearch,
    setActiveFilter,
    loadMoreRecents,
    handleRefresh,
    handleRequestCallScreeningRole,
    handleRequestOverlayPermission,
    handleRequestPhonePermissions,
    handleOpenCallDirectorySettings,
    dismissCallerIdBanner,
    handleClearAllCallLogs,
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
