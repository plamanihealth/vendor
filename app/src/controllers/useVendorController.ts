import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';

import type { PopoverAnchorRect } from '../components/PopoverMenu';
import type { CallLogEntry, CallLogNote } from '../models/CallLog';
import type { DateGroup, UpdateVendorInput, Vendor } from '../models/Vendor';
import { useVendorStore } from '../store/useVendorStore';
import { SyncManager } from '../sync/SyncManager';
import {
  type MergedVendorProfile,
  mergeVendorWithOwnerProfile,
} from '../utils/contactMerge';
import {
  copyTextToClipboard,
  formatVendorShareMessage,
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
  initialSyncToCalendar?: boolean;
}

export interface NoteOptionsTarget {
  note: CallLogNote;
  anchorRect: PopoverAnchorRect;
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
  vendor: MergedVendorProfile | undefined;
  rawVendor: Vendor | undefined;
  historyFilter: HistoryFilter;
  groupedLogs: GroupedCallLogs[];
  hasCallLogs: boolean;
  hasChatLogs: boolean;
  isEditVendorVisible: boolean;
  isClearDialogVisible: boolean;
  noteDialogState: NoteDialogState | null;
  noteOptionsTarget: NoteOptionsTarget | null;
  toastMessage: string | null;
  setHistoryFilter: (filter: HistoryFilter) => void;
  openEditVendor: () => void;
  closeEditVendor: () => void;
  handleUpdateVendor: (input: UpdateVendorInput) => Promise<void>;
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
    followUpAt: string | null,
    syncToCalendar: boolean
  ) => Promise<void>;
  openClearHistoryDialog: () => void;
  closeClearHistoryDialog: () => void;
  handleClearCallLogsOnly: () => Promise<void>;
  handleClearAllHistory: () => Promise<void>;
  handleCall: () => Promise<void>;
  handleWhatsApp: () => Promise<void>;
  handleShare: () => Promise<void>;
}

export function useVendorController(vendorId: string): VendorControllerResult {
  const vendors = useVendorStore((state) => state.vendors);
  const callLogsMap = useVendorStore((state) => state.callLogsByVendor);
  const calendarSyncedNoteIds = useVendorStore(
    (state) => state.calendarSyncedNoteIds
  );
  const updateVendor = useVendorStore((state) => state.updateVendor);
  const deleteVendors = useVendorStore((state) => state.deleteVendors);
  const clearVendorEmptyCallLogs = useVendorStore(
    (state) => state.clearVendorEmptyCallLogs
  );
  const clearVendorCallLogs = useVendorStore((state) => state.clearVendorCallLogs);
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

  const rawVendor = useMemo(
    () => vendors.find((item) => item.id === vendorId),
    [vendors, vendorId]
  );

  const vendor = useMemo(
    () => (rawVendor ? mergeVendorWithOwnerProfile(rawVendor) : undefined),
    [rawVendor]
  );

  const allLogs = useMemo(() => {
    const raw = callLogsMap[vendorId] ?? [];
    return raw
      .map((entry) => ({
        ...entry,
        notes: sortNotesNewestFirst(entry.notes.filter((n) => !n.deletedAt)),
      }))
      .sort((a, b) => b.timestampMs - a.timestampMs);
  }, [callLogsMap, vendorId]);

  const hasCallLogs = allLogs.length > 0;
  const hasChatLogs = useMemo(
    () => allLogs.some((entry) => entry.notes.length > 0),
    [allLogs]
  );

  const groupedLogs = useMemo<GroupedCallLogs[]>(() => {
    const filtered =
      historyFilter === 'chat'
        ? allLogs.filter((entry) => entry.notes.length > 0)
        : allLogs;

    const buckets: Record<DateGroup, CallLogEntry[]> = {
      TODAY: [],
      YESTERDAY: [],
      EARLIER: [],
    };
    for (const entry of filtered) {
      buckets[entry.dateGroup].push(entry);
    }

    return DESCENDING_GROUP_ORDER.filter((group) => buckets[group].length > 0).map(
      (group) => ({
        dateGroup: group,
        entries: buckets[group].slice().sort((a, b) => b.timestampMs - a.timestampMs),
      })
    );
  }, [allLogs, historyFilter]);

  const openEditVendor = useCallback(() => {
    setIsEditVendorVisible(true);
  }, []);

  const closeEditVendor = useCallback(() => {
    setIsEditVendorVisible(false);
  }, []);

  const handleUpdateVendor = useCallback(
    async (input: UpdateVendorInput) => {
      const updated = await updateVendor(vendorId, input);
      setIsEditVendorVisible(false);
      if (updated) {
        showToast('Contact updated');
      }
    },
    [showToast, updateVendor, vendorId]
  );

  const handleDeleteVendor = useCallback(
    (onDeleted: () => void) => {
      if (!vendor) {
        return;
      }
      Alert.alert(
        `Delete ${vendor.name}?`,
        'This will permanently remove this contact and its call history from your list.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => {
              void deleteVendors([vendorId]);
              onDeleted();
            },
          },
        ]
      );
    },
    [deleteVendors, vendor, vendorId]
  );

  const openAddNoteDialog = useCallback((logId: string | null) => {
    setNoteDialogState({
      visible: true,
      mode: 'create',
      logId,
      initialText: '',
      initialFollowUpAt: null,
      initialSyncToCalendar: false,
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
      initialSyncToCalendar: calendarSyncedNoteIds.includes(note.id),
    });
  }, [calendarSyncedNoteIds, noteOptionsTarget]);

  const handleChooseDeleteNote = useCallback(() => {
    if (!noteOptionsTarget) {
      return;
    }
    const { id, callLogId } = noteOptionsTarget.note;
    setNoteOptionsTarget(null);
    void deleteCallNote(vendorId, callLogId ?? null, id);
    showToast('Note deleted');
  }, [deleteCallNote, noteOptionsTarget, showToast, vendorId]);

  const closeNoteDialog = useCallback(() => {
    setNoteDialogState(null);
  }, []);

  const handleSaveNote = useCallback(
    async (
      text: string,
      followUpAt: string | null,
      syncToCalendar: boolean
    ) => {
      if (!noteDialogState || text.trim().length === 0) {
        return;
      }
      const activeDialog = noteDialogState;
      setNoteDialogState(null);

      try {
        let calendarOutcome;
        if (activeDialog.mode === 'edit' && activeDialog.noteId) {
          calendarOutcome = await updateCallNote(
            vendorId,
            activeDialog.logId,
            activeDialog.noteId,
            text,
            followUpAt,
            undefined,
            syncToCalendar
          );
          if (!calendarOutcome.ok && calendarOutcome.message) {
            showToast(calendarOutcome.message);
          } else {
            showToast(followUpAt ? 'Follow-up saved' : 'Note saved');
          }
        } else {
          if (activeDialog.logId) {
            calendarOutcome = await addCallNote(
              vendorId,
              activeDialog.logId,
              text,
              followUpAt,
              syncToCalendar
            );
          } else {
            calendarOutcome = await addManualNoteEntry(
              vendorId,
              text,
              followUpAt,
              syncToCalendar
            );
          }
          if (!calendarOutcome.ok && calendarOutcome.message) {
            showToast(calendarOutcome.message);
          } else {
            showToast(followUpAt ? 'Follow-up saved' : 'Note saved');
          }
        }
      } catch {
        showToast('Unable to save note');
      }
    },
    [
      addCallNote,
      addManualNoteEntry,
      noteDialogState,
      showToast,
      updateCallNote,
      vendorId,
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
    const clearedCount = await clearVendorEmptyCallLogs(vendorId);
    showToast(
      clearedCount > 0 ? 'Call logs cleared (notes kept)' : 'No empty call logs to clear'
    );
  }, [clearVendorEmptyCallLogs, showToast, vendorId]);

  const handleClearAllHistory = useCallback(async () => {
    setIsClearDialogVisible(false);
    await clearVendorCallLogs(vendorId);
    showToast('All history cleared');
  }, [clearVendorCallLogs, showToast, vendorId]);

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
    await shareTextContent(vendor.name, formatVendorShareMessage(vendor));
  }, [vendor]);

  return {
    vendor,
    rawVendor,
    historyFilter,
    groupedLogs,
    hasCallLogs,
    hasChatLogs,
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
