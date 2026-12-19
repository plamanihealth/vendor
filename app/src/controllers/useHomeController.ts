import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, BackHandler } from 'react-native';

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
import {
  openDevicePermissionSettings,
  routeNextCallerIdPermission,
} from '../utils/callerIdPermissions';
import { mergeContactWithOwnerProfile } from '../utils/contactMerge';
import {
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
  initialSyncToCalendar: boolean;
}

const DATE_GROUP_ORDER: readonly DateGroup[] = ['TODAY', 'YESTERDAY', 'EARLIER'];
const RECENTS_PAGE_SIZE = 50;

function matchesSearchQuery(contact: MyContact, normalizedQuery: string): boolean {
  if (normalizedQuery.length === 0) {
    return true;
  }
  const haystack = [
    contact.name,
    contact.company,
    contact.memoryTag,
    contact.phone,
    ...contact.services,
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
  activeFilter: ContactFilter;
  missedCount: number;
  hasAnyCallLogs: boolean;
  recentsRows: HomeListRow[];
  contactsRows: HomeListRow[];
  followUpRows: HomeListRow[];
  calendarSyncedNoteIds: string[];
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
  isRefreshing: boolean;
  callerIdStatus: CallerIdStatus;
  toastMessage: string | null;
  setActiveTab: (tab: HomeTab) => void;
  setFollowUpSegment: (segment: FollowUpSegment) => void;
  setSearchQuery: (query: string) => void;
  clearSearch: () => void;
  setActiveFilter: (filter: ContactFilter) => void;
  loadMoreRecents: () => void;
  handleRefresh: () => Promise<void>;
  handleAllowCallerId: () => Promise<void>;
  handleClearAllCallLogs: () => void;
  handleMarkFollowUpDone: (noteId: string) => Promise<void>;
  handleToggleFollowUpCalendar: (item: FollowUpItem) => Promise<void>;
  handleClearPastFollowUps: () => void;
  handleCallFollowUp: (item: FollowUpItem) => Promise<void>;
  openAddStandaloneFollowUp: () => void;
  openEditFollowUp: (item: FollowUpItem) => void;
  closeFollowUpDialog: () => void;
  handleSaveFollowUpNote: (
    text: string,
    followUpAt: string | null,
    syncToCalendar: boolean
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
  const contacts = useVendorStore((state) => state.contacts);
  const callLogsByContact = useVendorStore((state) => state.callLogsByContact);
  const notesByContact = useVendorStore((state) => state.notesByContact);
  const standaloneNotes = useVendorStore((state) => state.standaloneNotes);
  const calendarSyncedNoteIds = useVendorStore(
    (state) => state.calendarSyncedNoteIds
  );
  const searchQuery = useVendorStore((state) => state.searchQuery);
  const activeFilter = useVendorStore((state) => state.activeFilter);
  const isSyncing = useVendorStore((state) => state.isSyncing);
  const pendingSyncCount = useVendorStore((state) => state.pendingSyncCount);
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
  const toggleFollowUpCalendarSync = useVendorStore(
    (state) => state.toggleFollowUpCalendarSync
  );
  const refreshFromBackend = useVendorStore((state) => state.refreshFromBackend);

  const [activeTab, setActiveTabState] = useState<HomeTab>('recents');
  const [followUpSegment, setFollowUpSegmentState] =
    useState<FollowUpSegment>('active');
  const [recentsPage, setRecentsPage] = useState(1);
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

  const mergedContacts = useMemo(
    () => contacts.map((contact) => mergeContactWithOwnerProfile(contact)),
    [contacts]
  );

  const contactById = useMemo(() => {
    const map = new Map<string, MyContact>();
    for (const contact of mergedContacts) {
      map.set(contact.id, contact);
    }
    return map;
  }, [mergedContacts]);

  const allCallRecords = useMemo(() => {
    const items: Array<{ callLog: CallLogEntry; contact: MyContact }> = [];
    for (const [contactId, logs] of Object.entries(callLogsByContact)) {
      const contact = contactById.get(contactId);
      if (!contact) {
        continue;
      }
      for (const callLog of logs) {
        if (callLog.direction === 'manual') {
          continue;
        }
        items.push({ callLog, contact });
      }
    }
    items.sort((a, b) => b.callLog.timestampMs - a.callLog.timestampMs);
    return items;
  }, [callLogsByContact, contactById]);

  const hasAnyCallLogs = allCallRecords.length > 0;

  const missedCount = useMemo(
    () => allCallRecords.filter((item) => item.callLog.direction === 'missed').length,
    [allCallRecords]
  );

  const filteredRecents = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return allCallRecords.filter(({ callLog, contact }) => {
      const matchesFilter = activeFilter === 'All' || callLog.direction === 'missed';
      if (!matchesFilter) {
        return false;
      }
      return matchesSearchQuery(contact, normalizedQuery);
    });
  }, [activeFilter, allCallRecords, searchQuery]);

  const paginatedRecents = useMemo(
    () => filteredRecents.slice(0, recentsPage * RECENTS_PAGE_SIZE),
    [filteredRecents, recentsPage]
  );

  const recentsRows = useMemo<HomeListRow[]>(() => {
    const grouped: Record<DateGroup, Array<{ callLog: CallLogEntry; contact: MyContact }>> = {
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
  }, [paginatedRecents]);

  const loadMoreRecents = useCallback(() => {
    if (paginatedRecents.length < filteredRecents.length) {
      setRecentsPage((prev) => prev + 1);
    }
  }, [filteredRecents.length, paginatedRecents.length]);

  const filteredSortedContacts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return mergedContacts
      .filter((contact) => matchesSearchQuery(contact, normalizedQuery))
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [mergedContacts, searchQuery]);

  const contactsRows = useMemo<HomeListRow[]>(() => {
    const flattened: HomeListRow[] = [];
    let currentLetter = '';

    for (const contact of filteredSortedContacts) {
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
  }, [filteredSortedContacts]);

  const { activeFollowUps, pastFollowUps } = useMemo(() => {
    const active: FollowUpItem[] = [];
    const past: FollowUpItem[] = [];

    const pushNoteItem = (
      note: (typeof standaloneNotes)[number],
      contact: MyContact | null
    ): void => {
      if (note.deletedAt) {
        return;
      }
      if (!note.followUpAt || !note.followUpStatus) {
        return;
      }
      if (note.followUpStatus !== 'PENDING' && note.followUpStatus !== 'DONE') {
        return;
      }

      const followUpAtMs = new Date(note.followUpAt).getTime();
      if (Number.isNaN(followUpAtMs)) {
        return;
      }

      const item: FollowUpItem = {
        noteId: note.id,
        contactId: contact ? contact.id : null,
        isStandalone: !contact,
        contactName: contact?.name ?? '',
        contactPhone: contact?.phone ?? '',
        memoryTag: contact?.memoryTag,
        company: contact?.company,
        location: contact?.location,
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
    };

    for (const [contactId, notes] of Object.entries(notesByContact)) {
      const contact = contactById.get(contactId);
      if (!contact) {
        continue;
      }
      for (const note of notes) {
        pushNoteItem(note, contact);
      }
    }

    for (const note of standaloneNotes) {
      pushNoteItem(note, null);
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
  }, [contactById, notesByContact, standaloneNotes]);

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
  }, [clearCompletedFollowUps, pastFollowUps.length, showToast]);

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
      initialSyncToCalendar: false,
    });
  }, []);

  const openEditFollowUp = useCallback(
    (item: FollowUpItem) => {
      setFollowUpDialogState({
        visible: true,
        mode: 'edit',
        noteId: item.noteId,
        contactId: item.contactId,
        isStandalone: item.isStandalone || !item.contactId,
        initialText: item.text,
        initialFollowUpAt: item.followUpAt,
        initialSyncToCalendar: calendarSyncedNoteIds.includes(item.noteId),
      });
    },
    [calendarSyncedNoteIds]
  );

  const closeFollowUpDialog = useCallback(() => {
    setFollowUpDialogState(null);
  }, []);

  const handleSaveFollowUpNote = useCallback(
    async (
      text: string,
      followUpAt: string | null,
      syncToCalendar: boolean
    ) => {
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
          const outcome = await addStandaloneFollowUp(
            text,
            followUpAt,
            syncToCalendar
          );
          if (!outcome.ok && outcome.message) {
            showToast(outcome.message);
          } else {
            showToast('Follow-up saved');
          }
          return;
        }

        if (activeDialog.noteId) {
          const outcome = await updateCallNote(
            activeDialog.contactId,
            null,
            activeDialog.noteId,
            text,
            followUpAt,
            undefined,
            syncToCalendar
          );
          if (!outcome.ok && outcome.message) {
            showToast(outcome.message);
          } else {
            showToast(followUpAt ? 'Follow-up saved' : 'Follow-up removed from active list');
          }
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
    if (filteredSortedContacts.length === 0) {
      return false;
    }
    const selectedSet = new Set(selectedContactIds);
    return filteredSortedContacts.every((contact) => selectedSet.has(contact.id));
  }, [filteredSortedContacts, selectedContactIds]);

  const toggleSelectAllContacts = useCallback(() => {
    if (allFilteredContactsSelected) {
      setSelectedContactIds([]);
      return;
    }
    setSelectedContactIds(filteredSortedContacts.map((contact) => contact.id));
  }, [allFilteredContactsSelected, filteredSortedContacts]);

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

  const visibleFollowUpItems = useMemo(
    () => (followUpSegment === 'active' ? activeFollowUps : pastFollowUps),
    [activeFollowUps, followUpSegment, pastFollowUps]
  );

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
    if (visibleFollowUpItems.length === 0) {
      return false;
    }
    const selectedSet = new Set(selectedFollowUpIds);
    return visibleFollowUpItems.every((item) => selectedSet.has(item.noteId));
  }, [selectedFollowUpIds, visibleFollowUpItems]);

  const toggleSelectAllFollowUps = useCallback(() => {
    if (allVisibleFollowUpsSelected) {
      setSelectedFollowUpIds([]);
      return;
    }
    setSelectedFollowUpIds(visibleFollowUpItems.map((item) => item.noteId));
  }, [allVisibleFollowUpsSelected, visibleFollowUpItems]);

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
      'This will permanently remove the selected follow-ups and any synced calendar reminders.',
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

  const handleAddContact = useCallback(
    async (input: CreateContactInput) => {
      const created = await addContact(input);
      setIsAddContactVisible(false);
      showToast(`Added ${created.name}`);
    },
    [addContact, showToast]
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
    selectedContactIds,
    allFilteredContactsSelected,
    isFollowUpSelectionMode,
    selectedFollowUpIds,
    allVisibleFollowUpsSelected,
    isAddContactVisible,
    followUpDialogState,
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
