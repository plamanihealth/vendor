import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';

import type { PopoverAnchorRect } from '../components/PopoverMenu';
import type { LogCallFormResult } from '../components/vendor/LogCallDialog';
import type { CallLogEntry } from '../models/CallLog';
import type { DateGroup, UpdateVendorInput, Vendor } from '../models/Vendor';
import { useVendorStore } from '../store/useVendorStore';
import { SyncManager } from '../sync/SyncManager';
import {
  type DeviceContactDetails,
  findMatchingDeviceContactForVendor,
  mergeDeviceContactWithVendor,
  type MergedVendorProfile,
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
  logId: string;
  noteId?: string;
  initialText: string;
}

export interface NoteOptionsTarget {
  logId: string;
  noteId: string;
  text: string;
  anchorRect: PopoverAnchorRect;
}

const GROUP_ORDER: readonly DateGroup[] = ['TODAY', 'YESTERDAY', 'EARLIER'];

export interface VendorControllerResult {
  vendor: MergedVendorProfile | undefined;
  rawVendor: Vendor | undefined;
  historyFilter: HistoryFilter;
  groupedLogs: GroupedCallLogs[];
  hasCallLogs: boolean;
  hasChatLogs: boolean;
  isEditVendorVisible: boolean;
  isLogCallVisible: boolean;
  isClearDialogVisible: boolean;
  noteDialogState: NoteDialogState | null;
  noteOptionsTarget: NoteOptionsTarget | null;
  toastMessage: string | null;
  setHistoryFilter: (filter: HistoryFilter) => void;
  openEditVendor: () => void;
  closeEditVendor: () => void;
  openLogCallDialog: () => void;
  closeLogCallDialog: () => void;
  handleSaveLoggedCall: (result: LogCallFormResult) => Promise<void>;
  handleUpdateVendor: (input: UpdateVendorInput) => Promise<void>;
  handleDeleteVendor: (onDeleted: () => void) => void;
  openAddNoteDialog: (logId: string) => void;
  openNoteOptions: (
    logId: string,
    noteId: string,
    currentText: string,
    anchorRect: PopoverAnchorRect
  ) => void;
  closeNoteOptions: () => void;
  handleChooseCopyNote: () => void;
  handleChooseEditNote: () => void;
  handleChooseDeleteNote: () => void;
  closeNoteDialog: () => void;
  handleSaveNote: (text: string) => void;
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
  const updateVendor = useVendorStore((state) => state.updateVendor);
  const deleteVendors = useVendorStore((state) => state.deleteVendors);
  const clearVendorEmptyCallLogs = useVendorStore(
    (state) => state.clearVendorEmptyCallLogs
  );
  const clearVendorCallLogs = useVendorStore((state) => state.clearVendorCallLogs);
  const recordVendorCall = useVendorStore((state) => state.recordVendorCall);
  const addCallNote = useVendorStore((state) => state.addCallNote);
  const updateCallNote = useVendorStore((state) => state.updateCallNote);
  const deleteCallNote = useVendorStore((state) => state.deleteCallNote);

  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  const [isEditVendorVisible, setIsEditVendorVisible] = useState(false);
  const [isLogCallVisible, setIsLogCallVisible] = useState(false);
  const [isClearDialogVisible, setIsClearDialogVisible] = useState(false);
  const [noteDialogState, setNoteDialogState] = useState<NoteDialogState | null>(null);
  const [noteOptionsTarget, setNoteOptionsTarget] = useState<NoteOptionsTarget | null>(
    null
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [deviceContact, setDeviceContact] = useState<DeviceContactDetails | null>(null);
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

  const rawVendor = useMemo(
    () => vendors.find((item) => item.id === vendorId),
    [vendors, vendorId]
  );

  const vendorPhoneKey = rawVendor?.phoneInt64 ?? '';
  const vendorPhoneRaw = rawVendor?.phone ?? '';

  const refreshMergedDeviceContact = useCallback(
    async (forceRefresh: boolean = false) => {
      if (!vendorPhoneKey && !vendorPhoneRaw) {
        setDeviceContact(null);
        return;
      }
      const match = await findMatchingDeviceContactForVendor(
        { phone: vendorPhoneRaw, phoneInt64: vendorPhoneKey },
        { forceRefresh, includeAvatar: true }
      );
      setDeviceContact(match);
    },
    [vendorPhoneKey, vendorPhoneRaw]
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async (): Promise<void> => {
      if (!vendorPhoneKey && !vendorPhoneRaw) {
        if (!cancelled) {
          setDeviceContact(null);
        }
        return;
      }
      const match = await findMatchingDeviceContactForVendor(
        {
          phone: vendorPhoneRaw,
          phoneInt64: vendorPhoneKey,
        },
        { includeAvatar: true }
      );
      if (!cancelled) {
        setDeviceContact(match);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [vendorPhoneKey, vendorPhoneRaw]);

  useFocusEffect(
    useCallback(() => {
      void refreshMergedDeviceContact(true);
      void SyncManager.syncNow();
    }, [refreshMergedDeviceContact])
  );

  const vendor = useMemo(
    () => (rawVendor ? mergeDeviceContactWithVendor(rawVendor, deviceContact) : undefined),
    [deviceContact, rawVendor]
  );

  const allLogs = useMemo(() => callLogsMap[vendorId] ?? [], [callLogsMap, vendorId]);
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
    for (const log of filtered) {
      buckets[log.dateGroup].push(log);
    }
    return GROUP_ORDER.filter((group) => buckets[group].length > 0).map((group) => ({
      dateGroup: group,
      entries: buckets[group],
    }));
  }, [allLogs, historyFilter]);

  const openEditVendor = useCallback(() => {
    setIsEditVendorVisible(true);
  }, []);

  const closeEditVendor = useCallback(() => {
    setIsEditVendorVisible(false);
  }, []);

  const openLogCallDialog = useCallback(() => {
    setIsLogCallVisible(true);
  }, []);

  const closeLogCallDialog = useCallback(() => {
    setIsLogCallVisible(false);
  }, []);

  const handleSaveLoggedCall = useCallback(
    async (result: LogCallFormResult) => {
      await recordVendorCall({
        vendorId,
        direction: result.direction,
        durationSeconds: result.durationSeconds,
      });
      setIsLogCallVisible(false);
      showToast('Call logged');
    },
    [recordVendorCall, showToast, vendorId]
  );

  const handleUpdateVendor = useCallback(
    async (input: UpdateVendorInput) => {
      const updated = await updateVendor(vendorId, input);
      setIsEditVendorVisible(false);
      if (updated) {
        showToast('Vendor updated');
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
        'This will permanently remove this vendor and its call history from your directory.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => {
              deleteVendors([vendorId]);
              onDeleted();
            },
          },
        ]
      );
    },
    [deleteVendors, vendor, vendorId]
  );

  const openAddNoteDialog = useCallback((logId: string) => {
    setNoteDialogState({
      visible: true,
      mode: 'create',
      logId,
      initialText: '',
    });
  }, []);

  const openNoteOptions = useCallback(
    (
      logId: string,
      noteId: string,
      currentText: string,
      anchorRect: PopoverAnchorRect
    ) => {
      setNoteOptionsTarget({
        logId,
        noteId,
        text: currentText,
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
    const { text } = noteOptionsTarget;
    setNoteOptionsTarget(null);
    void copyTextToClipboard(text).then((copied) => {
      if (copied) {
        showToast('Note copied');
      }
    });
  }, [noteOptionsTarget, showToast]);

  const handleChooseEditNote = useCallback(() => {
    if (!noteOptionsTarget) {
      return;
    }
    const target = noteOptionsTarget;
    setNoteOptionsTarget(null);
    setNoteDialogState({
      visible: true,
      mode: 'edit',
      logId: target.logId,
      noteId: target.noteId,
      initialText: target.text,
    });
  }, [noteOptionsTarget]);

  const handleChooseDeleteNote = useCallback(() => {
    if (!noteOptionsTarget) {
      return;
    }
    const { logId, noteId } = noteOptionsTarget;
    setNoteOptionsTarget(null);
    deleteCallNote(vendorId, logId, noteId);
    showToast('Call note deleted');
  }, [deleteCallNote, noteOptionsTarget, showToast, vendorId]);

  const closeNoteDialog = useCallback(() => {
    setNoteDialogState(null);
  }, []);

  const handleSaveNote = useCallback(
    (text: string) => {
      if (!noteDialogState || text.trim().length === 0) {
        return;
      }
      if (noteDialogState.mode === 'edit' && noteDialogState.noteId) {
        updateCallNote(
          vendorId,
          noteDialogState.logId,
          noteDialogState.noteId,
          text
        );
        showToast('Call note updated');
      } else {
        addCallNote(vendorId, noteDialogState.logId, text);
        showToast('Call note added');
      }
      setNoteDialogState(null);
    },
    [addCallNote, noteDialogState, showToast, updateCallNote, vendorId]
  );

  const openClearHistoryDialog = useCallback(() => {
    if (!hasCallLogs) {
      return;
    }
    setIsClearDialogVisible(true);
  }, [hasCallLogs]);

  const closeClearHistoryDialog = useCallback(() => {
    setIsClearDialogVisible(false);
  }, []);

  const handleClearCallLogsOnly = useCallback(async () => {
    setIsClearDialogVisible(false);
    const clearedCount = await clearVendorEmptyCallLogs(vendorId);
    showToast(
      clearedCount > 0 ? 'Call logs cleared (chats kept)' : 'No empty call logs to clear'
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
      `Hi ${vendor.name}, I have an inquiry and would like to connect with you.`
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
    isLogCallVisible,
    isClearDialogVisible,
    noteDialogState,
    noteOptionsTarget,
    toastMessage,
    setHistoryFilter,
    openEditVendor,
    closeEditVendor,
    openLogCallDialog,
    closeLogCallDialog,
    handleSaveLoggedCall,
    handleUpdateVendor,
    handleDeleteVendor,
    openAddNoteDialog,
    openNoteOptions,
    closeNoteOptions,
    handleChooseCopyNote,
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
