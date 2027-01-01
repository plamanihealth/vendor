import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { fetchCallLogsHistoryPage } from '../api/client';
import type { PopoverAnchorRect } from '../components/PopoverMenu';
import { type CallLogCursor, callLogRepo } from '../db/callLogRepo';
import { contactRepo } from '../db/contactRepo';
import { getSyncMeta } from '../db/database';
import type { CallLogEntry, CallLogNote } from '../models/CallLog';
import type { DateGroup, MyContact, UpdateContactInput } from '../models/Vendor';
import { useAuthStore } from '../store/useAuthStore';
import { useVendorStore } from '../store/useVendorStore';
import { SyncManager } from '../sync/SyncManager';
import {
  type MergedContactProfile,
  mergeContactWithOwnerProfile,
} from '../utils/contactMerge';
import {
  copyTextToClipboard,
  formatContactShareMessage,
  openPhoneCall,
  openWhatsAppChat,
  shareTextContent,
} from '../utils/linking';

export type HistoryFilter = 'all' | 'chat';

export interface GroupedCallLogs {
  dateGroup: DateGroup;
  entries: CallLogEntry[];
}

export interface NoteDialogState {
  visible: boolean;
  mode: 'create' | 'edit';
  logId: string | null;
  noteId?: string;
  initialText: string;
  initialFollowUpAt?: string | null;
}

export interface NoteOptionsTarget {
  note: CallLogNote;
  anchorRect: PopoverAnchorRect;
}

function encodeBackendKeysetCursor(tsIso: string, id: string): string {
  const payload = JSON.stringify({
    ts: new Date(tsIso).toISOString(),
    id,
  });
  return btoa(payload)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

const DESCENDING_GROUP_ORDER: readonly DateGroup[] = [
  'TODAY',
  'YESTERDAY',
  'EARLIER',
];

function sortNotesNewestFirst(notes: CallLogNote[]): CallLogNote[] {
  if (notes.length <= 1) {
    return notes;
  }
  return notes.slice().sort((a, b) => {
    const aMs = a.notedAt ? new Date(a.notedAt).getTime() : 0;
    const bMs = b.notedAt ? new Date(b.notedAt).getTime() : 0;
    return (Number.isNaN(bMs) ? 0 : bMs) - (Number.isNaN(aMs) ? 0 : aMs);
  });
}

export interface VendorControllerResult {
  vendor: MergedContactProfile | undefined;
  rawVendor: MyContact | undefined;
  historyFilter: HistoryFilter;
  groupedLogs: GroupedCallLogs[];
  hasCallLogs: boolean;
  hasChatLogs: boolean;
  hasMoreLogs: boolean;
  isLoadingOlderLogs: boolean;
  loadOlderLogs: () => void;
  isEditVendorVisible: boolean;
  isClearDialogVisible: boolean;
  noteDialogState: NoteDialogState | null;
  noteOptionsTarget: NoteOptionsTarget | null;
  toastMessage: string | null;
  setHistoryFilter: (filter: HistoryFilter) => void;
  openEditVendor: () => void;
  closeEditVendor: () => void;
  handleUpdateVendor: (input: UpdateContactInput) => Promise<void>;
  handleDeleteVendor: (onDeleted: () => void) => void;
  openAddNoteDialog: (logId: string | null) => void;
  openNoteOptions: (note: CallLogNote, anchorRect: PopoverAnchorRect) => void;
  closeNoteOptions: () => void;
  handleChooseCopyNote: () => void;
  handleChooseMarkDone: () => Promise<void>;
  handleChooseEditNote: () => void;
  handleChooseDeleteNote: () => void;
  closeNoteDialog: () => void;
  handleSaveNote: (
    text: string,
    followUpAt: string | null
  ) => Promise<void>;
  openClearHistoryDialog: () => void;
  closeClearHistoryDialog: () => void;
  handleClearCallLogsOnly: () => Promise<void>;
  handleClearAllHistory: () => Promise<void>;
  handleCall: () => Promise<void>;
  handleWhatsApp: () => Promise<void>;
  handleShare: () => Promise<void>;
}

export function useVendorController(contactId: string): VendorControllerResult {
  const userId = useAuthStore((state) => state.user.id);
  const contacts = useVendorStore((state) => state.contacts);
  const dataVersion = useVendorStore((state) => state.dataVersion);
  const updateContact = useVendorStore((state) => state.updateContact);
  const deleteContacts = useVendorStore((state) => state.deleteContacts);
  const clearContactEmptyCallLogs = useVendorStore(
    (state) => state.clearContactEmptyCallLogs
  );
  const clearContactCallLogs = useVendorStore((state) => state.clearContactCallLogs);
  const addCallNote = useVendorStore((state) => state.addCallNote);
  const addManualNoteEntry = useVendorStore((state) => state.addManualNoteEntry);
  const updateCallNote = useVendorStore((state) => state.updateCallNote);
  const deleteCallNote = useVendorStore((state) => state.deleteCallNote);
  const markFollowUpDone = useVendorStore((state) => state.markFollowUpDone);

  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  const [isEditVendorVisible, setIsEditVendorVisible] = useState(false);
  const [isClearDialogVisible, setIsClearDialogVisible] = useState(false);
  const [noteDialogState, setNoteDialogState] = useState<NoteDialogState | null>(null);
  const [noteOptionsTarget, setNoteOptionsTarget] = useState<NoteOptionsTarget | null>(
    null
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      void SyncManager.syncNow();
    }, [])
  );

  const rawFromList = useMemo(
    () => contacts.find((item) => item.id === contactId),
    [contacts, contactId]
  );

  const [fallbackRawVendor, setFallbackRawVendor] = useState<MyContact | undefined>(
    undefined
  );
  const [timelineEntries, setTimelineEntries] = useState<CallLogEntry[]>([]);
  const [timelineCursor, setTimelineCursor] = useState<CallLogCursor | null>(null);
  const [localHasMore, setLocalHasMore] = useState(false);
  const [serverCursor, setServerCursor] = useState<string | null>(null);
  const [serverHasMore, setServerHasMore] = useState(false);
  const [isLoadingOlderLogs, setIsLoadingOlderLogs] = useState(false);
  const [hasCallLogs, setHasCallLogs] = useState(false);
  const [hasChatLogs, setHasChatLogs] = useState(false);

  useEffect(() => {
    if (!userId || rawFromList) {
      return;
    }
    let cancelled = false;
    void contactRepo.getContactById(userId, contactId).then((found) => {
      if (!cancelled && found) {
        setFallbackRawVendor(found);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [contactId, dataVersion, rawFromList, userId]);

  const rawVendor = rawFromList ?? fallbackRawVendor;

  const vendor = useMemo(
    () => (rawVendor ? mergeContactWithOwnerProfile(rawVendor) : undefined),
    [rawVendor]
  );

  useEffect(() => {
    if (!userId) {
      setTimelineEntries([]);
      setTimelineCursor(null);
      setLocalHasMore(false);
      setHasCallLogs(false);
      setHasChatLogs(false);
      return;
    }
    let cancelled = false;
    const loadFirstPage = async () => {
      const [page, flags, globalOldestCursor] = await Promise.all([
        callLogRepo.getContactTimelinePage({
          userId,
          contactId,
          onlyWithNotes: historyFilter === 'chat',
          limit: 50,
        }),
        callLogRepo.getContactTimelineFlags(userId, contactId),
        getSyncMeta('call_logs_oldest_cursor'),
      ]);
      if (cancelled) {
        return;
      }
      setTimelineEntries(page.items);
      setTimelineCursor(page.nextCursor);
      setLocalHasMore(page.hasMore);
      setServerCursor(null);
      setServerHasMore(Boolean(globalOldestCursor));
      setHasCallLogs(flags.hasCallLogs);
      setHasChatLogs(flags.hasChatLogs);
    };
    void loadFirstPage();
    return () => {
      cancelled = true;
    };
  }, [contactId, dataVersion, historyFilter, userId]);

  const loadOlderLogs = useCallback(() => {
    if (!userId || isLoadingOlderLogs) {
      return;
    }
    if (localHasMore && timelineCursor) {
      setIsLoadingOlderLogs(true);
      void callLogRepo
        .getContactTimelinePage({
          userId,
          contactId,
          onlyWithNotes: historyFilter === 'chat',
          cursor: timelineCursor,
          limit: 50,
        })
        .then((page) => {
          setTimelineEntries((prev) => {
            const byId = new Map(prev.map((e) => [e.id, e]));
            for (const entry of page.items) {
              byId.set(entry.id, entry);
            }
            return Array.from(byId.values());
          });
          setTimelineCursor(page.nextCursor);
          setLocalHasMore(page.hasMore);
        })
        .finally(() => {
          setIsLoadingOlderLogs(false);
        });
      return;
    }

    if (serverHasMore) {
      setIsLoadingOlderLogs(true);
      const oldestLoaded = timelineEntries[timelineEntries.length - 1];
      const cursorToUse =
        serverCursor ??
        (oldestLoaded?.calledAt
          ? encodeBackendKeysetCursor(oldestLoaded.calledAt, oldestLoaded.id)
          : undefined);

      void fetchCallLogsHistoryPage({
        contactId,
        cursor: cursorToUse,
        limit: 50,
      })
        .then(async (res) => {
          await callLogRepo.upsertCallLogsFromServer(res.callLogs);
          setServerCursor(res.nextCursor);
          setServerHasMore(res.hasMore && Boolean(res.nextCursor));
          if (res.callLogs.length > 0) {
            const page = await callLogRepo.getContactTimelinePage({
              userId,
              contactId,
              onlyWithNotes: historyFilter === 'chat',
              cursor: timelineCursor,
              limit: 50,
            });
            setTimelineEntries((prev) => {
              const byId = new Map(prev.map((e) => [e.id, e]));
              for (const entry of page.items) {
                byId.set(entry.id, entry);
              }
              return Array.from(byId.values());
            });
            setTimelineCursor(page.nextCursor);
            setLocalHasMore(page.hasMore);
          }
        })
        .catch(() => {
          setServerHasMore(false);
        })
        .finally(() => {
          setIsLoadingOlderLogs(false);
        });
    }
  }, [
    contactId,
    historyFilter,
    isLoadingOlderLogs,
    localHasMore,
    serverCursor,
    serverHasMore,
    timelineCursor,
    timelineEntries,
    userId,
  ]);

  const groupedLogs = useMemo<GroupedCallLogs[]>(() => {
    const normalized = timelineEntries
      .map((entry) => ({
        ...entry,
        notes: sortNotesNewestFirst(entry.notes.filter((n) => !n.deletedAt)),
      }))
      .sort((a, b) => b.timestampMs - a.timestampMs);

    const buckets: Record<DateGroup, CallLogEntry[]> = {
      TODAY: [],
      YESTERDAY: [],
      EARLIER: [],
    };
    for (const entry of normalized) {
      buckets[entry.dateGroup].push(entry);
    }

    return DESCENDING_GROUP_ORDER.filter((group) => buckets[group].length > 0).map(
      (group) => ({
        dateGroup: group,
        entries: buckets[group].slice().sort((a, b) => b.timestampMs - a.timestampMs),
      })
    );
  }, [timelineEntries]);

  const openEditVendor = useCallback(() => {
    setIsEditVendorVisible(true);
  }, []);

  const closeEditVendor = useCallback(() => {
    setIsEditVendorVisible(false);
  }, []);

  const handleUpdateVendor = useCallback(
    async (input: UpdateContactInput) => {
      const updated = await updateContact(contactId, input);
      setIsEditVendorVisible(false);
      if (updated) {
        showToast('Contact updated');
      }
    },
    [showToast, updateContact, contactId]
  );

  const handleDeleteVendor = useCallback(
    (onDeleted: () => void) => {
      if (!vendor) {
        return;
      }
      Alert.alert(
        'Delete 1 contact?',
        'This contact will be deleted. You can restore it anytime from Profile > Recover.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => {
              void deleteContacts([contactId]);
              showToast('Contact deleted');
              onDeleted();
            },
          },
        ]
      );
    },
    [contactId, deleteContacts, showToast, vendor]
  );

  const openAddNoteDialog = useCallback((logId: string | null) => {
    setNoteDialogState({
      visible: true,
      mode: 'create',
      logId,
      initialText: '',
      initialFollowUpAt: null,
    });
  }, []);

  const openNoteOptions = useCallback(
    (note: CallLogNote, anchorRect: PopoverAnchorRect) => {
      setNoteOptionsTarget({
        note,
        anchorRect,
      });
    },
    []
  );

  const closeNoteOptions = useCallback(() => {
    setNoteOptionsTarget(null);
  }, []);

  const handleChooseCopyNote = useCallback(() => {
    if (!noteOptionsTarget) {
      return;
    }
    const { text } = noteOptionsTarget.note;
    setNoteOptionsTarget(null);
    void copyTextToClipboard(text).then((copied) => {
      if (copied) {
        showToast('Note copied');
      }
    });
  }, [noteOptionsTarget, showToast]);

  const handleChooseMarkDone = useCallback(async () => {
    if (!noteOptionsTarget) {
      return;
    }
    const { id } = noteOptionsTarget.note;
    setNoteOptionsTarget(null);
    await markFollowUpDone(id);
    showToast('Follow-up marked done');
  }, [markFollowUpDone, noteOptionsTarget, showToast]);

  const handleChooseEditNote = useCallback(() => {
    if (!noteOptionsTarget) {
      return;
    }
    const { note } = noteOptionsTarget;
    setNoteOptionsTarget(null);
    setNoteDialogState({
      visible: true,
      mode: 'edit',
      logId: note.callLogId ?? null,
      noteId: note.id,
      initialText: note.text,
      initialFollowUpAt: note.followUpAt ?? null,
    });
  }, [noteOptionsTarget]);

  const handleChooseDeleteNote = useCallback(() => {
    if (!noteOptionsTarget) {
      return;
    }
    const { id, callLogId } = noteOptionsTarget.note;
    setNoteOptionsTarget(null);
    void deleteCallNote(contactId, callLogId ?? null, id);
    showToast('Note deleted');
  }, [contactId, deleteCallNote, noteOptionsTarget, showToast]);

  const closeNoteDialog = useCallback(() => {
    setNoteDialogState(null);
  }, []);

  const handleSaveNote = useCallback(
    async (text: string, followUpAt: string | null) => {
      if (!noteDialogState || text.trim().length === 0) {
        return;
      }
      const activeDialog = noteDialogState;
      setNoteDialogState(null);

      try {
        if (activeDialog.mode === 'edit' && activeDialog.noteId) {
          await updateCallNote(
            contactId,
            activeDialog.logId,
            activeDialog.noteId,
            text,
            followUpAt,
            undefined
          );
          showToast(followUpAt ? 'Follow-up saved' : 'Note saved');
        } else {
          if (activeDialog.logId) {
            await addCallNote(
              contactId,
              activeDialog.logId,
              text,
              followUpAt
            );
          } else {
            await addManualNoteEntry(contactId, text, followUpAt);
          }
          showToast(followUpAt ? 'Follow-up saved' : 'Note saved');
        }
      } catch {
        showToast('Unable to save note');
      }
    },
    [
      addCallNote,
      addManualNoteEntry,
      contactId,
      noteDialogState,
      showToast,
      updateCallNote,
    ]
  );

  const openClearHistoryDialog = useCallback(() => {
    if (!hasCallLogs) {
      showToast('No history to clear');
      return;
    }
    setIsClearDialogVisible(true);
  }, [hasCallLogs, showToast]);

  const closeClearHistoryDialog = useCallback(() => {
    setIsClearDialogVisible(false);
  }, []);

  const handleClearCallLogsOnly = useCallback(async () => {
    setIsClearDialogVisible(false);
    const clearedCount = await clearContactEmptyCallLogs(contactId);
    showToast(
      clearedCount > 0 ? 'Call logs cleared (notes kept)' : 'No empty call logs to clear'
    );
  }, [clearContactEmptyCallLogs, contactId, showToast]);

  const handleClearAllHistory = useCallback(async () => {
    setIsClearDialogVisible(false);
    await clearContactCallLogs(contactId);
    showToast('All history cleared');
  }, [clearContactCallLogs, contactId, showToast]);

  const handleCall = useCallback(async () => {
    if (!vendor) {
      return;
    }
    const result = await openPhoneCall(vendor.phone, vendor.name);
    showToast(result.message);
  }, [showToast, vendor]);

  const handleWhatsApp = useCallback(async () => {
    if (!vendor) {
      return;
    }
    const result = await openWhatsAppChat(
      vendor.phone,
      `Hi ${vendor.name}, following up on our conversation.`
    );
    showToast(result.message);
  }, [showToast, vendor]);

  const handleShare = useCallback(async () => {
    if (!vendor) {
      return;
    }
    await shareTextContent(vendor.name, formatContactShareMessage(vendor));
  }, [vendor]);

  return {
    vendor,
    rawVendor,
    historyFilter,
    groupedLogs,
    hasCallLogs,
    hasChatLogs,
    hasMoreLogs: localHasMore || serverHasMore,
    isLoadingOlderLogs,
    loadOlderLogs,
    isEditVendorVisible,
    isClearDialogVisible,
    noteDialogState,
    noteOptionsTarget,
    toastMessage,
    setHistoryFilter,
    openEditVendor,
    closeEditVendor,
    handleUpdateVendor,
    handleDeleteVendor,
    openAddNoteDialog,
    openNoteOptions,
    closeNoteOptions,
    handleChooseCopyNote,
    handleChooseMarkDone,
    handleChooseEditNote,
    handleChooseDeleteNote,
    closeNoteDialog,
    handleSaveNote,
    openClearHistoryDialog,
    closeClearHistoryDialog,
    handleClearCallLogsOnly,
    handleClearAllHistory,
    handleCall,
    handleWhatsApp,
    handleShare,
  };
}
