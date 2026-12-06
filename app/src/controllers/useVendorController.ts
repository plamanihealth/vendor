import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Linking } from 'react-native';

import type { PopoverAnchorRect } from '../components/PopoverMenu';
import type { LogCallFormResult } from '../components/vendor/LogCallDialog';
import type { CallLogEntry } from '../models/CallLog';
import type { DateGroup, UpdateVendorInput, Vendor } from '../models/Vendor';
import { useVendorStore } from '../store/useVendorStore';
import { SyncManager } from '../sync/SyncManager';
import {
  copyTextToClipboard,
  formatVendorShareMessage,
  openPhoneCall,
  openWhatsAppChat,
  shareTextContent,
} from '../utils/linking';

export type VendorDetailsTab = 'history' | 'about';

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
  vendor: Vendor | undefined;
  activeTab: VendorDetailsTab;
  groupedLogs: GroupedCallLogs[];
  hasCallLogs: boolean;
  isEditVendorVisible: boolean;
  isLogCallVisible: boolean;
  noteDialogState: NoteDialogState | null;
  noteOptionsTarget: NoteOptionsTarget | null;
  toastMessage: string | null;
  setActiveTab: (tab: VendorDetailsTab) => void;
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
  handleClearHistory: () => void;
  handleCall: () => Promise<void>;
  handleWhatsApp: () => Promise<void>;
  handleShare: () => Promise<void>;
  handleOpenMaps: () => Promise<void>;
}

export function useVendorController(vendorId: string): VendorControllerResult {
  const vendors = useVendorStore((state) => state.vendors);
  const callLogsMap = useVendorStore((state) => state.callLogsByVendor);
  const updateVendor = useVendorStore((state) => state.updateVendor);
  const deleteVendors = useVendorStore((state) => state.deleteVendors);
  const clearVendorCallLogs = useVendorStore((state) => state.clearVendorCallLogs);
  const recordVendorCall = useVendorStore((state) => state.recordVendorCall);
  const addCallNote = useVendorStore((state) => state.addCallNote);
  const updateCallNote = useVendorStore((state) => state.updateCallNote);
  const deleteCallNote = useVendorStore((state) => state.deleteCallNote);

  const [activeTab, setActiveTab] = useState<VendorDetailsTab>('history');
  const [isEditVendorVisible, setIsEditVendorVisible] = useState(false);
  const [isLogCallVisible, setIsLogCallVisible] = useState(false);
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

  useFocusEffect(
    useCallback(() => {
      void SyncManager.syncNow();
    }, [])
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const vendor = useMemo(
    () => vendors.find((item) => item.id === vendorId),
    [vendors, vendorId]
  );

  const groupedLogs = useMemo<GroupedCallLogs[]>(() => {
    const logs = callLogsMap[vendorId] ?? [];
    const buckets: Record<DateGroup, CallLogEntry[]> = {
      TODAY: [],
      YESTERDAY: [],
      EARLIER: [],
    };
    for (const log of logs) {
      buckets[log.dateGroup].push(log);
    }
    return GROUP_ORDER.filter((group) => buckets[group].length > 0).map((group) => ({
      dateGroup: group,
      entries: buckets[group],
    }));
  }, [callLogsMap, vendorId]);

  const hasCallLogs = groupedLogs.length > 0;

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
    if (copyTextToClipboard(text)) {
      showToast('Note copied');
    }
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

  const handleClearHistory = useCallback(() => {
    if (!hasCallLogs) {
      return;
    }
    Alert.alert(
      'Clear Call History?',
      'Remove all call logs and notes for this vendor?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => {
            clearVendorCallLogs(vendorId);
            showToast('Call history cleared');
          },
        },
      ]
    );
  }, [clearVendorCallLogs, hasCallLogs, showToast, vendorId]);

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
      `Hello ${vendor.name}, reaching out regarding our manufacturing order.`
    );
    showToast(result.message);
  }, [showToast, vendor]);

  const handleShare = useCallback(async () => {
    if (!vendor) {
      return;
    }
    await shareTextContent(vendor.name, formatVendorShareMessage(vendor));
  }, [vendor]);

  const handleOpenMaps = useCallback(async () => {
    if (!vendor?.location) {
      return;
    }
    const mapsUrl = `https://maps.google.com/?q=${encodeURIComponent(vendor.location)}`;
    try {
      await Linking.openURL(mapsUrl);
    } catch {
      showToast(vendor.location);
    }
  }, [showToast, vendor]);

  return {
    vendor,
    activeTab,
    groupedLogs,
    hasCallLogs,
    isEditVendorVisible,
    isLogCallVisible,
    noteDialogState,
    noteOptionsTarget,
    toastMessage,
    setActiveTab,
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
    handleClearHistory,
    handleCall,
    handleWhatsApp,
    handleShare,
    handleOpenMaps,
  };
}
