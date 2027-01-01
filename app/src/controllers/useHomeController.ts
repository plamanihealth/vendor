import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, BackHandler } from 'react-native';

import { fetchCallLogsHistoryPage } from '../api/client';
import {
  type CallLogCursor,
  callLogRepo,
  fromBackendDirection,
  type RecentCallRecord,
} from '../db/callLogRepo';
import { type ContactPageCursor, contactRepo } from '../db/contactRepo';
import { type FollowUpCursor, noteRepo } from '../db/noteRepo';
import { getLatestOutboxError } from '../db/outboxRepo';
import type { CallLogEntry, FollowUpItem } from '../models/CallLog';
import type { CreateContactInput, DateGroup, MyContact } from '../models/Vendor';
import {
  CallerIdBridge,
  type CallerIdStatus,
  DEFAULT_CALLER_ID_STATUS,
} from '../native/CallerIdBridge';
import { useAuthStore } from '../store/useAuthStore';
import { type ContactFilter, useVendorStore } from '../store/useVendorStore';
import { SyncManager } from '../sync/SyncManager';
import { routeNextCallerIdPermission } from '../utils/callerIdPermissions';
import { mergeContactWithOwnerProfile } from '../utils/contactMerge';
import {
  formatDateGroupFromIso,
  formatDurationLabel,
  formatTimeLabelFromIso,
  getActiveFollowUpSectionKey,
  getPastFollowUpSectionKey,
} from '../utils/formatters';
import { openPhoneCall } from '../utils/linking';

export type HomeTab = 'recents' | 'contacts' | 'followUps';
export type FollowUpSegment = 'active' | 'past';

export type HomeListRow =
  | { type: 'header'; id: string; title: string }
  | { type: 'recent'; id: string; contact: MyContact; callLog: CallLogEntry }
  | { type: 'contact'; id: string; contact: MyContact }
  | { type: 'followUp'; id: string; followUp: FollowUpItem; sectionIso?: string };

export interface FollowUpNoteDialogState {
  visible: boolean;
  mode: 'create' | 'edit';
  noteId?: string;
  contactId: string | null;
  isStandalone: boolean;
  initialText: string;
  initialFollowUpAt: string | null;
}

const DATE_GROUP_ORDER: readonly DateGroup[] = ['TODAY', 'YESTERDAY', 'EARLIER'];
const PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 180;

function dedupeRecentsById(items: RecentCallRecord[]): RecentCallRecord[] {
  const byId = new Map<string, RecentCallRecord>();
  for (const item of items) {
    byId.set(item.callLog.id, {
      ...item,
      contact: mergeContactWithOwnerProfile(item.contact),
    });
  }
  return Array.from(byId.values());
}

function dedupeContactsById(items: MyContact[]): MyContact[] {
  const byId = new Map<string, MyContact>();
  for (const item of items) {
    byId.set(item.id, mergeContactWithOwnerProfile(item));
  }
  return Array.from(byId.values());
}

function dedupeFollowUpsById(items: FollowUpItem[]): FollowUpItem[] {
  const byId = new Map<string, FollowUpItem>();
  for (const item of items) {
    byId.set(item.noteId, item);
  }
  return Array.from(byId.values());
}

export interface HomeControllerResult {
  userFullName: string;
  userAvatarUrl?: string;
  activeTab: HomeTab;
  followUpSegment: FollowUpSegment;
  searchQuery: string;
  activeFilter: ContactFilter;
  missedCount: number;
  hasAnyCallLogs: boolean;
  recentsRows: HomeListRow[];
  contactsRows: HomeListRow[];
  followUpRows: HomeListRow[];
  activeFollowUpCount: number;
  pastFollowUpCount: number;
  isSelectionMode: boolean;
  selectedContactIds: string[];
  allFilteredContactsSelected: boolean;
  isFollowUpSelectionMode: boolean;
  selectedFollowUpIds: string[];
  allVisibleFollowUpsSelected: boolean;
  isAddContactVisible: boolean;
  followUpDialogState: FollowUpNoteDialogState | null;
  isSyncing: boolean;
  pendingSyncCount: number;
  initialSyncMessage: string | null;
  isRefreshing: boolean;
  callerIdStatus: CallerIdStatus;
  toastMessage: string | null;
  scrollResetToken: number;
  setActiveTab: (tab: HomeTab) => void;
  setFollowUpSegment: (segment: FollowUpSegment) => void;
  setSearchQuery: (query: string) => void;
  clearSearch: () => void;
  setActiveFilter: (filter: ContactFilter) => void;
  loadMoreRecents: () => void;
  loadMoreContacts: () => void;
  loadMoreFollowUps: () => void;
  handleRefresh: () => Promise<void>;
  handleAllowCallerId: () => Promise<void>;
  handleClearAllCallLogs: () => void;
  handleMarkFollowUpDone: (noteId: string) => Promise<void>;
  handleClearPastFollowUps: () => void;
  handleCallFollowUp: (item: FollowUpItem) => Promise<void>;
  openAddStandaloneFollowUp: () => void;
  openEditFollowUp: (item: FollowUpItem) => void;
  closeFollowUpDialog: () => void;
  handleSaveFollowUpNote: (
    text: string,
    followUpAt: string | null
  ) => Promise<void>;
  enterSelectionMode: (contactId: string) => void;
  toggleContactSelection: (contactId: string) => void;
  toggleSelectAllContacts: () => void;
  exitSelectionMode: () => void;
  handleDeleteSelectedContacts: () => void;
  enterFollowUpSelectionMode: (noteId: string) => void;
  toggleFollowUpSelection: (noteId: string) => void;
  toggleSelectAllFollowUps: () => void;
  exitFollowUpSelectionMode: () => void;
  handleBatchMarkFollowUpsDone: () => void;
  handleBatchDeleteFollowUps: () => void;
  openAddContact: () => void;
  closeAddContact: () => void;
  handleCallContact: (contact: MyContact) => Promise<void>;
  handleAddContact: (input: CreateContactInput) => Promise<void>;
}

export function useHomeController(): HomeControllerResult {
  const user = useAuthStore((state) => state.user);
  const dataVersion = useVendorStore((state) => state.dataVersion);
  const searchQuery = useVendorStore((state) => state.searchQuery);
  const activeFilter = useVendorStore((state) => state.activeFilter);
  const isSyncing = useVendorStore((state) => state.isSyncing);
  const pendingSyncCount = useVendorStore((state) => state.pendingSyncCount);
  const initialSyncMessage = useVendorStore(
    (state) => state.initialSyncMessage
  );
  const setSearchQuery = useVendorStore((state) => state.setSearchQuery);
  const setActiveFilter = useVendorStore((state) => state.setActiveFilter);
  const addContact = useVendorStore((state) => state.addContact);
  const deleteContacts = useVendorStore((state) => state.deleteContacts);
  const clearAllCallLogs = useVendorStore((state) => state.clearAllCallLogs);
  const addStandaloneFollowUp = useVendorStore(
    (state) => state.addStandaloneFollowUp
  );
  const updateCallNote = useVendorStore((state) => state.updateCallNote);
  const deleteNotes = useVendorStore((state) => state.deleteNotes);
  const markFollowUpDone = useVendorStore((state) => state.markFollowUpDone);
  const markFollowUpsDone = useVendorStore((state) => state.markFollowUpsDone);
  const clearCompletedFollowUps = useVendorStore(
    (state) => state.clearCompletedFollowUps
  );
  const refreshFromBackend = useVendorStore((state) => state.refreshFromBackend);

  const [activeTab, setActiveTabState] = useState<HomeTab>('recents');
  const [followUpSegment, setFollowUpSegmentState] =
    useState<FollowUpSegment>('active');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState(searchQuery);

  // Recents paged state
  const [recentsItems, setRecentsItems] = useState<RecentCallRecord[]>([]);
  const [recentsCursor, setRecentsCursor] = useState<CallLogCursor | null>(null);
  const [recentsHasMore, setRecentsHasMore] = useState(false);
  const [serverRecentsHasMore, setServerRecentsHasMore] = useState(true);
  const [serverSearchCursor, setServerSearchCursor] = useState<string | null>(
    null
  );
  const [serverSearchHasMore, setServerSearchHasMore] = useState(false);
  const [missedCount, setMissedCount] = useState(0);
  const [hasAnyCallLogs, setHasAnyCallLogs] = useState(false);
  const loadingMoreRecentsRef = useRef(false);

  // Contacts paged state
  const [contactsItems, setContactsItems] = useState<MyContact[]>([]);
  const [contactsCursor, setContactsCursor] =
    useState<ContactPageCursor | null>(null);
  const [contactsHasMore, setContactsHasMore] = useState(false);
  const loadingMoreContactsRef = useRef(false);

  // Follow-ups paged state
  const [followUpItems, setFollowUpItems] = useState<FollowUpItem[]>([]);
  const [followUpCursor, setFollowUpCursor] = useState<FollowUpCursor | null>(
    null
  );
  const [followUpHasMore, setFollowUpHasMore] = useState(false);
  const [activeFollowUpCount, setActiveFollowUpCount] = useState(0);
  const [pastFollowUpCount, setPastFollowUpCount] = useState(0);
  const loadingMoreFollowUpsRef = useRef(false);

  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [isFollowUpSelectionMode, setIsFollowUpSelectionMode] = useState(false);
  const [selectedFollowUpIds, setSelectedFollowUpIds] = useState<string[]>([]);
  const [isAddContactVisible, setIsAddContactVisible] = useState(false);
  const [followUpDialogState, setFollowUpDialogState] =
    useState<FollowUpNoteDialogState | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [callerIdStatus, setCallerIdStatus] = useState<CallerIdStatus>(
    DEFAULT_CALLER_ID_STATUS
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [recentsScrollToken, setRecentsScrollToken] = useState(0);
  const [contactsScrollToken, setContactsScrollToken] = useState(0);
  const [followUpsScrollToken, setFollowUpsScrollToken] = useState(0);
  const lastRecentsQueryRef = useRef({
    searchQuery: debouncedSearchQuery,
    activeFilter,
  });
  const lastContactsQueryRef = useRef(debouncedSearchQuery);
  const lastFollowUpSegmentRef = useRef(followUpSegment);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchQuery]);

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

  // Load page 1 for Recents + bounded counts when user, filter, search, or DB data changes
  useEffect(() => {
    const userId = user.id;
    if (!userId) {
      setRecentsItems([]);
      setRecentsCursor(null);
      setRecentsHasMore(false);
      setMissedCount(0);
      setHasAnyCallLogs(false);
      return;
    }

    let cancelled = false;
    loadingMoreRecentsRef.current = false;
    const shouldResetScroll =
      lastRecentsQueryRef.current.searchQuery !== debouncedSearchQuery ||
      lastRecentsQueryRef.current.activeFilter !== activeFilter;
    lastRecentsQueryRef.current = {
      searchQuery: debouncedSearchQuery,
      activeFilter,
    };

    const loadFirstRecentsPage = async () => {
      const [page, missed, hasLogs] = await Promise.all([
        callLogRepo.getRecentsPage({
          userId,
          onlyMissed: activeFilter === 'Missed',
          searchQuery: debouncedSearchQuery,
          limit: PAGE_SIZE,
        }),
        callLogRepo.getBoundedMissedCount(userId),
        callLogRepo.getHasAnyCallLogs(userId),
      ]);
      if (cancelled) {
        return;
      }
      setRecentsItems(dedupeRecentsById(page.items));
      setRecentsCursor(page.nextCursor);
      setRecentsHasMore(page.hasMore);
      setServerRecentsHasMore(true);
      setServerSearchCursor(null);
      setServerSearchHasMore(debouncedSearchQuery.trim().length > 0 && !page.hasMore);
      setMissedCount(missed);
      setHasAnyCallLogs(hasLogs);
      if (shouldResetScroll) {
        setRecentsScrollToken((token) => token + 1);
      }
    };

    void loadFirstRecentsPage();
    return () => {
      cancelled = true;
    };
  }, [activeFilter, dataVersion, debouncedSearchQuery, user.id]);

  // Load page 1 for Contacts when user, search, or DB data changes
  useEffect(() => {
    const userId = user.id;
    if (!userId) {
      setContactsItems([]);
      setContactsCursor(null);
      setContactsHasMore(false);
      return;
    }

    let cancelled = false;
    loadingMoreContactsRef.current = false;
    const shouldResetScroll =
      lastContactsQueryRef.current !== debouncedSearchQuery;
    lastContactsQueryRef.current = debouncedSearchQuery;

    const loadFirstContactsPage = async () => {
      const page = await contactRepo.getContactsPage({
        userId,
        searchQuery: debouncedSearchQuery,
        limit: PAGE_SIZE,
      });
      if (cancelled) {
        return;
      }
      setContactsItems(dedupeContactsById(page.items));
      setContactsCursor(page.nextCursor);
      setContactsHasMore(page.hasMore);
      if (shouldResetScroll) {
        setContactsScrollToken((token) => token + 1);
      }
    };

    void loadFirstContactsPage();
    return () => {
      cancelled = true;
    };
  }, [dataVersion, debouncedSearchQuery, user.id]);

  // Load page 1 for Follow-Ups + bounded tab/segment counts
  useEffect(() => {
    const userId = user.id;
    if (!userId) {
      setFollowUpItems([]);
      setFollowUpCursor(null);
      setFollowUpHasMore(false);
      setActiveFollowUpCount(0);
      setPastFollowUpCount(0);
      return;
    }

    let cancelled = false;
    loadingMoreFollowUpsRef.current = false;
    const shouldResetScroll =
      lastFollowUpSegmentRef.current !== followUpSegment;
    lastFollowUpSegmentRef.current = followUpSegment;

    const loadFirstFollowUpsPage = async () => {
      const [page, activeCount, pastCount] = await Promise.all([
        noteRepo.getFollowUpsPage({
          userId,
          segment: followUpSegment,
          limit: PAGE_SIZE,
        }),
        noteRepo.getBoundedActiveFollowUpCount(userId),
        noteRepo.getBoundedPastFollowUpCount(userId),
      ]);
      if (cancelled) {
        return;
      }
      setFollowUpItems(dedupeFollowUpsById(page.items));
      setFollowUpCursor(page.nextCursor);
      setFollowUpHasMore(page.hasMore);
      setActiveFollowUpCount(activeCount);
      setPastFollowUpCount(pastCount);
      if (shouldResetScroll) {
        setFollowUpsScrollToken((token) => token + 1);
      }
    };

    void loadFirstFollowUpsPage();
    return () => {
      cancelled = true;
    };
  }, [dataVersion, followUpSegment, user.id]);

  const loadMoreRecents = useCallback(() => {
    const userId = user.id;
    if (!userId || loadingMoreRecentsRef.current) {
      return;
    }

    if (recentsHasMore && recentsCursor) {
      loadingMoreRecentsRef.current = true;
      void callLogRepo
        .getRecentsPage({
          userId,
          onlyMissed: activeFilter === 'Missed',
          searchQuery: debouncedSearchQuery,
          cursor: recentsCursor,
          limit: PAGE_SIZE,
        })
        .then((page) => {
          setRecentsItems((prev) => dedupeRecentsById([...prev, ...page.items]));
          setRecentsCursor(page.nextCursor);
          setRecentsHasMore(page.hasMore);
          if (!page.hasMore && debouncedSearchQuery.trim().length > 0) {
            setServerSearchHasMore(true);
          }
        })
        .finally(() => {
          loadingMoreRecentsRef.current = false;
        });
      return;
    }

    // Past local 2,000 logs on search -> online server search fallback
    if (debouncedSearchQuery.trim().length > 0 && serverSearchHasMore) {
      loadingMoreRecentsRef.current = true;
      void fetchCallLogsHistoryPage({
        direction: activeFilter === 'Missed' ? 'MISSED' : 'ALL',
        q: debouncedSearchQuery.trim(),
        cursor: serverSearchCursor ?? undefined,
        limit: PAGE_SIZE,
      })
        .then(async (res) => {
          await callLogRepo.upsertCallLogsFromServer(res.callLogs);
          const mapped: RecentCallRecord[] = [];
          for (const dto of res.callLogs) {
            const contact = await contactRepo.getContactById(userId, dto.contactId);
            if (!contact) continue;
            const direction = fromBackendDirection(dto.direction);
            const calledMs = new Date(dto.calledAt).getTime();
            mapped.push({
              contact,
              callLog: {
                id: dto.id,
                contactId: dto.contactId,
                osCallKey: dto.osCallKey,
                direction,
                durationSeconds: dto.durationSeconds,
                timeLabel: formatTimeLabelFromIso(dto.calledAt),
                durationLabel: formatDurationLabel(dto.durationSeconds, direction),
                dateGroup: formatDateGroupFromIso(dto.calledAt),
                calledAt: dto.calledAt,
                timestampMs: Number.isNaN(calledMs) ? Date.now() : calledMs,
                syncStatus: 'SYNCED',
                notes: [],
              },
            });
          }
          setRecentsItems((prev) => dedupeRecentsById([...prev, ...mapped]));
          setServerSearchCursor(res.nextCursor);
          setServerSearchHasMore(res.hasMore && Boolean(res.nextCursor));
        })
        .catch(() => {
          setServerSearchHasMore(false);
        })
        .finally(() => {
          loadingMoreRecentsRef.current = false;
        });
      return;
    }

    // Past local 2,000 logs without search -> fetch older history from server into SQLite
    if (debouncedSearchQuery.trim().length === 0 && serverRecentsHasMore) {
      loadingMoreRecentsRef.current = true;
      void SyncManager.pullOlderCallLogsFromServer({ limit: PAGE_SIZE })
        .then(async (older) => {
          setServerRecentsHasMore(older.hasMore);
          if (older.loadedCount > 0) {
            const nextPage = await callLogRepo.getRecentsPage({
              userId,
              onlyMissed: activeFilter === 'Missed',
              cursor: recentsCursor,
              limit: PAGE_SIZE,
            });
            setRecentsItems((prev) =>
              dedupeRecentsById([...prev, ...nextPage.items])
            );
            setRecentsCursor(nextPage.nextCursor);
            setRecentsHasMore(nextPage.hasMore);
          }
        })
        .catch(() => {
          setServerRecentsHasMore(false);
        })
        .finally(() => {
          loadingMoreRecentsRef.current = false;
        });
    }
  }, [
    activeFilter,
    debouncedSearchQuery,
    recentsCursor,
    recentsHasMore,
    serverRecentsHasMore,
    serverSearchCursor,
    serverSearchHasMore,
    user.id,
  ]);

  const loadMoreContacts = useCallback(() => {
    const userId = user.id;
    if (
      !userId ||
      !contactsHasMore ||
      !contactsCursor ||
      loadingMoreContactsRef.current
    ) {
      return;
    }
    loadingMoreContactsRef.current = true;
    void contactRepo
      .getContactsPage({
        userId,
        searchQuery: debouncedSearchQuery,
        cursor: contactsCursor,
        limit: PAGE_SIZE,
      })
      .then((page) => {
        setContactsItems((prev) => dedupeContactsById([...prev, ...page.items]));
        setContactsCursor(page.nextCursor);
        setContactsHasMore(page.hasMore);
      })
      .finally(() => {
        loadingMoreContactsRef.current = false;
      });
  }, [contactsCursor, contactsHasMore, debouncedSearchQuery, user.id]);

  const loadMoreFollowUps = useCallback(() => {
    const userId = user.id;
    if (
      !userId ||
      !followUpHasMore ||
      !followUpCursor ||
      loadingMoreFollowUpsRef.current
    ) {
      return;
    }
    loadingMoreFollowUpsRef.current = true;
    void noteRepo
      .getFollowUpsPage({
        userId,
        segment: followUpSegment,
        cursor: followUpCursor,
        limit: PAGE_SIZE,
      })
      .then((page) => {
        setFollowUpItems((prev) => dedupeFollowUpsById([...prev, ...page.items]));
        setFollowUpCursor(page.nextCursor);
        setFollowUpHasMore(page.hasMore);
      })
      .finally(() => {
        loadingMoreFollowUpsRef.current = false;
      });
  }, [followUpCursor, followUpHasMore, followUpSegment, user.id]);

  const recentsRows = useMemo<HomeListRow[]>(() => {
    const grouped: Record<DateGroup, RecentCallRecord[]> = {
      TODAY: [],
      YESTERDAY: [],
      EARLIER: [],
    };
    for (const item of recentsItems) {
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
      for (const { callLog, contact } of groupItems) {
        flattened.push({
          type: 'recent',
          id: `recent-${callLog.id}`,
          contact,
          callLog,
        });
      }
    }
    return flattened;
  }, [recentsItems]);

  const contactsRows = useMemo<HomeListRow[]>(() => {
    const flattened: HomeListRow[] = [];
    let currentLetter = '';

    for (const contact of contactsItems) {
      const firstChar = contact.name.trim().charAt(0).toUpperCase();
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
        id: `contact-${contact.id}`,
        contact,
      });
    }

    return flattened;
  }, [contactsItems]);

  const followUpRows = useMemo<HomeListRow[]>(() => {
    const flattened: HomeListRow[] = [];
    if (followUpSegment === 'active') {
      const nowMs = Date.now();
      let currentKey = '';
      for (const followUp of followUpItems) {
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
    for (const followUp of followUpItems) {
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
  }, [followUpItems, followUpSegment]);

  const setActiveTab = useCallback((tab: HomeTab) => {
    setActiveTabState(tab);
    if (tab !== 'contacts') {
      setIsSelectionMode(false);
      setSelectedContactIds([]);
    }
    if (tab !== 'followUps') {
      setIsFollowUpSelectionMode(false);
      setSelectedFollowUpIds([]);
    }
  }, []);

  const setFollowUpSegment = useCallback((segment: FollowUpSegment) => {
    setFollowUpSegmentState(segment);
    setIsFollowUpSelectionMode(false);
    setSelectedFollowUpIds([]);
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
    if (pastFollowUpCount === 0) {
      return;
    }
    Alert.alert(
      'Clear Past Follow-Ups?',
      'Completed follow-ups will be removed from this Past list, while contact-linked notes remain saved in their contact timeline.',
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
  }, [clearCompletedFollowUps, pastFollowUpCount, showToast]);

  const handleCallFollowUp = useCallback(
    async (item: FollowUpItem) => {
      if (item.isStandalone || !item.contactPhone) {
        return;
      }
      const result = await openPhoneCall(item.contactPhone, item.contactName);
      showToast(result.message);
    },
    [showToast]
  );

  const openAddStandaloneFollowUp = useCallback(() => {
    setFollowUpDialogState({
      visible: true,
      mode: 'create',
      contactId: null,
      isStandalone: true,
      initialText: '',
      initialFollowUpAt: null,
    });
  }, []);

  const openEditFollowUp = useCallback((item: FollowUpItem) => {
    setFollowUpDialogState({
      visible: true,
      mode: 'edit',
      noteId: item.noteId,
      contactId: item.contactId,
      isStandalone: item.isStandalone || !item.contactId,
      initialText: item.text,
      initialFollowUpAt: item.followUpAt,
    });
  }, []);

  const closeFollowUpDialog = useCallback(() => {
    setFollowUpDialogState(null);
  }, []);

  const handleSaveFollowUpNote = useCallback(
    async (text: string, followUpAt: string | null) => {
      if (!followUpDialogState || text.trim().length === 0) {
        return;
      }
      const activeDialog = followUpDialogState;
      setFollowUpDialogState(null);

      try {
        if (activeDialog.mode === 'create') {
          if (!followUpAt) {
            return;
          }
          await addStandaloneFollowUp(text, followUpAt);
          showToast('Follow-up saved');
          return;
        }

        if (activeDialog.noteId) {
          await updateCallNote(
            activeDialog.contactId,
            null,
            activeDialog.noteId,
            text,
            followUpAt,
            undefined
          );
          showToast(
            followUpAt
              ? 'Follow-up saved'
              : 'Follow-up removed from active list'
          );
        }
      } catch {
        showToast('Unable to save follow-up');
      }
    },
    [addStandaloneFollowUp, followUpDialogState, showToast, updateCallNote]
  );

  const enterSelectionMode = useCallback((contactId: string) => {
    setIsSelectionMode(true);
    setSelectedContactIds([contactId]);
  }, []);

  const toggleContactSelection = useCallback((contactId: string) => {
    setSelectedContactIds((prev) =>
      prev.includes(contactId)
        ? prev.filter((id) => id !== contactId)
        : [...prev, contactId]
    );
  }, []);

  const allFilteredContactsSelected = useMemo(() => {
    if (contactsItems.length === 0) {
      return false;
    }
    const selectedSet = new Set(selectedContactIds);
    return contactsItems.every((contact) => selectedSet.has(contact.id));
  }, [contactsItems, selectedContactIds]);

  const toggleSelectAllContacts = useCallback(() => {
    if (allFilteredContactsSelected) {
      setSelectedContactIds([]);
      return;
    }
    setSelectedContactIds(contactsItems.map((contact) => contact.id));
  }, [allFilteredContactsSelected, contactsItems]);

  const exitSelectionMode = useCallback(() => {
    setIsSelectionMode(false);
    setSelectedContactIds([]);
  }, []);

  const handleDeleteSelectedContacts = useCallback(() => {
    if (selectedContactIds.length === 0) {
      return;
    }
    const count = selectedContactIds.length;
    const isSingle = count === 1;
    Alert.alert(
      isSingle ? 'Delete 1 contact?' : `Delete ${count} contacts?`,
      isSingle
        ? 'This contact will be deleted. You can restore it anytime from Profile > Recover.'
        : 'These contacts will be deleted. You can restore them anytime from Profile > Recover.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void deleteContacts(selectedContactIds);
            setIsSelectionMode(false);
            setSelectedContactIds([]);
            showToast(
              isSingle ? 'Contact deleted' : `${count} contacts deleted`
            );
          },
        },
      ]
    );
  }, [deleteContacts, selectedContactIds, showToast]);

  const enterFollowUpSelectionMode = useCallback((noteId: string) => {
    setIsFollowUpSelectionMode(true);
    setSelectedFollowUpIds([noteId]);
  }, []);

  const toggleFollowUpSelection = useCallback((noteId: string) => {
    setSelectedFollowUpIds((prev) =>
      prev.includes(noteId)
        ? prev.filter((id) => id !== noteId)
        : [...prev, noteId]
    );
  }, []);

  const allVisibleFollowUpsSelected = useMemo(() => {
    if (followUpItems.length === 0) {
      return false;
    }
    const selectedSet = new Set(selectedFollowUpIds);
    return followUpItems.every((item) => selectedSet.has(item.noteId));
  }, [followUpItems, selectedFollowUpIds]);

  const toggleSelectAllFollowUps = useCallback(() => {
    if (allVisibleFollowUpsSelected) {
      setSelectedFollowUpIds([]);
      return;
    }
    setSelectedFollowUpIds(followUpItems.map((item) => item.noteId));
  }, [allVisibleFollowUpsSelected, followUpItems]);

  const exitFollowUpSelectionMode = useCallback(() => {
    setIsFollowUpSelectionMode(false);
    setSelectedFollowUpIds([]);
  }, []);

  const handleBatchMarkFollowUpsDone = useCallback(() => {
    if (selectedFollowUpIds.length === 0) {
      return;
    }
    const ids = [...selectedFollowUpIds];
    const count = ids.length;
    setIsFollowUpSelectionMode(false);
    setSelectedFollowUpIds([]);
    void markFollowUpsDone(ids).then(() => {
      showToast(
        count === 1 ? 'Follow-up marked done' : `Marked ${count} follow-ups done`
      );
    });
  }, [markFollowUpsDone, selectedFollowUpIds, showToast]);

  const handleBatchDeleteFollowUps = useCallback(() => {
    if (selectedFollowUpIds.length === 0) {
      return;
    }
    const ids = [...selectedFollowUpIds];
    const count = ids.length;
    const noun = count === 1 ? 'follow-up' : 'follow-ups';
    const title =
      followUpSegment === 'past'
        ? `Delete ${count} past ${noun}?`
        : `Delete ${count} ${noun}?`;

    Alert.alert(
      title,
      'This will permanently remove the selected follow-ups and cancel their scheduled reminders.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setIsFollowUpSelectionMode(false);
            setSelectedFollowUpIds([]);
            void deleteNotes(ids).then(() => {
              showToast(`Deleted ${count} ${noun}`);
            });
          },
        },
      ]
    );
  }, [deleteNotes, followUpSegment, selectedFollowUpIds, showToast]);

  useEffect(() => {
    if (!isSelectionMode && !isFollowUpSelectionMode) {
      return;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isFollowUpSelectionMode) {
        setIsFollowUpSelectionMode(false);
        setSelectedFollowUpIds([]);
        return true;
      }
      if (isSelectionMode) {
        setIsSelectionMode(false);
        setSelectedContactIds([]);
        return true;
      }
      return false;
    });
    return () => {
      subscription.remove();
    };
  }, [isFollowUpSelectionMode, isSelectionMode]);

  const openAddContact = useCallback(() => {
    setIsAddContactVisible(true);
  }, []);

  const closeAddContact = useCallback(() => {
    setIsAddContactVisible(false);
  }, []);

  const handleCallContact = useCallback(
    async (contact: MyContact) => {
      const result = await openPhoneCall(contact.phone, contact.name);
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

  const handleAddContact = useCallback(
    async (input: CreateContactInput) => {
      const created = await addContact(input);
      setIsAddContactVisible(false);
      showToast(`Added ${created.name}`);
    },
    [addContact, showToast]
  );

  const scrollResetToken =
    activeTab === 'recents'
      ? recentsScrollToken
      : activeTab === 'contacts'
        ? contactsScrollToken
        : followUpsScrollToken;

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
    activeFollowUpCount,
    pastFollowUpCount,
    isSelectionMode,
    selectedContactIds,
    allFilteredContactsSelected,
    isFollowUpSelectionMode,
    selectedFollowUpIds,
    allVisibleFollowUpsSelected,
    isAddContactVisible,
    followUpDialogState,
    isSyncing,
    pendingSyncCount,
    initialSyncMessage,
    isRefreshing,
    callerIdStatus,
    toastMessage,
    scrollResetToken,
    setActiveTab,
    setFollowUpSegment,
    setSearchQuery,
    clearSearch,
    setActiveFilter,
    loadMoreRecents,
    loadMoreContacts,
    loadMoreFollowUps,
    handleRefresh,
    handleAllowCallerId,
    handleClearAllCallLogs,
    handleMarkFollowUpDone,
    handleClearPastFollowUps,
    handleCallFollowUp,
    openAddStandaloneFollowUp,
    openEditFollowUp,
    closeFollowUpDialog,
    handleSaveFollowUpNote,
    enterSelectionMode,
    toggleContactSelection,
    toggleSelectAllContacts,
    exitSelectionMode,
    handleDeleteSelectedContacts,
    enterFollowUpSelectionMode,
    toggleFollowUpSelection,
    toggleSelectAllFollowUps,
    exitFollowUpSelectionMode,
    handleBatchMarkFollowUpsDone,
    handleBatchDeleteFollowUps,
    openAddContact,
    closeAddContact,
    handleCallContact,
    handleAddContact,
  };
}
