import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker, {
  type DateTimePickerChangeEvent,
} from '@react-native-community/datetimepicker';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { CallerIdBridge } from '../../native/CallerIdBridge';
import { theme } from '../../theme/theme';
import { formatFollowUpDateTime } from '../../utils/formatters';
import { AppButton } from '../ui/AppButton';

export interface CallNoteDialogProps {
  visible: boolean;
  mode: 'create' | 'edit';
  requireFollowUp?: boolean;
  initialText: string;
  initialFollowUpAt?: string | null;
  initialSyncToCalendar?: boolean;
  onClose: () => void;
  onSave: (text: string, followUpAt: string | null, syncToCalendar: boolean) => void;
  onDelete?: () => void;
}

function getDefaultStandaloneFollowUpDate(): Date {
  const next = new Date();
  next.setSeconds(0, 0);
  next.setMinutes(next.getMinutes() + 30);
  if (next.getMinutes() > 0) {
    next.setHours(next.getHours() + 1, 0, 0, 0);
  }
  return next;
}

function getDefaultPickerDate(initialIso: string | null): Date {
  if (initialIso) {
    const parsed = new Date(initialIso);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  const next = new Date();
  next.setDate(next.getDate() + 1);
  next.setHours(10, 0, 0, 0);
  return next;
}

export const CallNoteDialog: React.FC<CallNoteDialogProps> = React.memo(
  ({
    visible,
    mode,
    requireFollowUp = false,
    initialText,
    initialFollowUpAt = null,
    initialSyncToCalendar = false,
    onClose,
    onSave,
    onDelete,
  }) => {
    const resolvedInitialFollowUp =
      initialFollowUpAt ??
      (requireFollowUp && mode === 'create'
        ? getDefaultStandaloneFollowUpDate().toISOString()
        : null);

    const [text, setText] = useState(initialText);
    const [followUpAt, setFollowUpAt] = useState<string | null>(
      resolvedInitialFollowUp
    );
    const [syncToCalendar, setSyncToCalendar] = useState(
      Boolean(initialSyncToCalendar && resolvedInitialFollowUp)
    );
    const [calendarHint, setCalendarHint] = useState<{
      message: string;
      showOpenSettings: boolean;
    } | null>(null);
    const [isCheckingCalendarPerm, setIsCheckingCalendarPerm] = useState(false);
    const [androidPickerStep, setAndroidPickerStep] = useState<'none' | 'date' | 'time'>('none');
    const [iosPickerVisible, setIosPickerVisible] = useState(false);
    const [pendingPickerDate, setPendingPickerDate] = useState<Date>(() =>
      getDefaultPickerDate(resolvedInitialFollowUp)
    );
    const [errorText, setErrorText] = useState<string | null>(null);

    useEffect(() => {
      if (visible) {
        const nextFollowUp =
          initialFollowUpAt ??
          (requireFollowUp && mode === 'create'
            ? getDefaultStandaloneFollowUpDate().toISOString()
            : null);
        setText(initialText);
        setFollowUpAt(nextFollowUp);
        setSyncToCalendar(Boolean(initialSyncToCalendar && nextFollowUp));
        setCalendarHint(null);
        setIsCheckingCalendarPerm(false);
        setAndroidPickerStep('none');
        setIosPickerVisible(false);
        setPendingPickerDate(getDefaultPickerDate(nextFollowUp));
        setErrorText(null);
      }
    }, [initialFollowUpAt, initialSyncToCalendar, initialText, mode, requireFollowUp, visible]);

    const handleOpenDirectPicker = (): void => {
      const seed = getDefaultPickerDate(followUpAt);
      setPendingPickerDate(seed);
      if (Platform.OS === 'android') {
        setAndroidPickerStep('date');
      } else {
        setIosPickerVisible((prev) => !prev);
      }
    };

    const handleAndroidDateValueChange = (
      _event: DateTimePickerChangeEvent,
      selectedDate: Date
    ): void => {
      const next = new Date(pendingPickerDate);
      next.setFullYear(
        selectedDate.getFullYear(),
        selectedDate.getMonth(),
        selectedDate.getDate()
      );
      setPendingPickerDate(next);
      setAndroidPickerStep('time');
    };

    const handleAndroidTimeValueChange = (
      _event: DateTimePickerChangeEvent,
      selectedTime: Date
    ): void => {
      setAndroidPickerStep('none');
      const finalDate = new Date(pendingPickerDate);
      finalDate.setHours(selectedTime.getHours(), selectedTime.getMinutes(), 0, 0);
      setPendingPickerDate(finalDate);
      setFollowUpAt(finalDate.toISOString());
    };

    const handleAndroidPickerDismiss = (): void => {
      setAndroidPickerStep('none');
    };

    const handleIosValueChange = (
      _event: DateTimePickerChangeEvent,
      selected: Date
    ): void => {
      const normalized = new Date(selected);
      normalized.setSeconds(0, 0);
      setPendingPickerDate(normalized);
      setFollowUpAt(normalized.toISOString());
    };

    const handleIosDismiss = (): void => {
      setIosPickerVisible(false);
    };

    const handleToggleCalendarSync = async (nextValue: boolean): Promise<void> => {
      if (!nextValue) {
        setSyncToCalendar(false);
        setCalendarHint(null);
        return;
      }
      if (isCheckingCalendarPerm) {
        return;
      }
      setIsCheckingCalendarPerm(true);
      setCalendarHint(null);
      try {
        let granted = await CallerIdBridge.checkCalendarPermission();
        let canAskAgain = true;
        if (!granted) {
          const req = await CallerIdBridge.requestCalendarPermissions();
          granted = req.granted;
          canAskAgain = req.canAskAgain;
        }
        if (granted) {
          setSyncToCalendar(true);
          setCalendarHint(null);
        } else {
          setSyncToCalendar(false);
          setCalendarHint({
            message: canAskAgain
              ? 'Calendar permission is required to add follow-ups to your phone calendar.'
              : 'Calendar permission is disabled. Open Settings to allow Calendar access.',
            showOpenSettings: !canAskAgain,
          });
        }
      } finally {
        setIsCheckingCalendarPerm(false);
      }
    };

    const handleOpenSettings = async (): Promise<void> => {
      const opened = await CallerIdBridge.openAppSettings();
      if (!opened) {
        await Linking.openSettings();
      }
    };

    const handleSubmit = (): void => {
      const trimmed = text.trim();
      if (trimmed.length === 0) {
        setErrorText('Please enter a note before saving.');
        return;
      }
      if (requireFollowUp && !followUpAt) {
        setErrorText('Choose a follow-up date and time to save.');
        return;
      }

      onSave(trimmed, followUpAt, Boolean(followUpAt && syncToCalendar));
    };

    const handleConfirmDelete = (): void => {
      if (!onDelete) {
        return;
      }
      const isFollowUpDelete = requireFollowUp || Boolean(initialFollowUpAt || followUpAt);
      Alert.alert(
        isFollowUpDelete ? 'Delete follow-up?' : 'Delete note?',
        'This action cannot be undone.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: onDelete,
          },
        ]
      );
    };

    const isSaveDisabled = requireFollowUp && !followUpAt;

    return (
      <Modal
        animationType="fade"
        transparent
        visible={visible}
        onRequestClose={onClose}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.backdrop}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

          <View style={styles.card}>
            <View style={styles.header}>
              <Text style={styles.title}>
                {mode === 'edit'
                  ? requireFollowUp
                    ? 'Edit Follow-Up'
                    : 'Edit Note'
                  : requireFollowUp
                    ? 'New Follow-Up'
                    : 'Add Note'}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close dialog"
                onPress={onClose}
                style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
              >
                <MaterialIcons name="close" size={20} color={theme.colors.textSecondary} />
              </Pressable>
            </View>

            <View style={styles.body}>
              <Text style={styles.label}>Note</Text>
              <TextInput
                autoFocus
                multiline
                numberOfLines={4}
                placeholder={
                  requireFollowUp
                    ? 'e.g., Call supplier, order stock, review quote...'
                    : 'Add pricing quote, meeting update, or follow-up...'
                }
                placeholderTextColor={theme.colors.textOutline}
                style={[styles.input, Boolean(errorText) && styles.inputError]}
                value={text}
                onChangeText={(value) => {
                  setText(value);
                  if (errorText) {
                    setErrorText(null);
                  }
                }}
              />
              {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}

              <View style={styles.followUpRow}>
                {followUpAt ? (
                  <View style={styles.selectedChip}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={handleOpenDirectPicker}
                      style={styles.selectedChipContent}
                    >
                      <MaterialIcons
                        name="event"
                        size={14}
                        color={theme.colors.actionBlue}
                      />
                      <Text style={styles.selectedChipText}>
                        {formatFollowUpDateTime(followUpAt)}
                      </Text>
                    </Pressable>
                    {!requireFollowUp ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Clear follow-up date"
                        hitSlop={8}
                        onPress={() => {
                          setFollowUpAt(null);
                          setSyncToCalendar(false);
                          setCalendarHint(null);
                          setIosPickerVisible(false);
                        }}
                      >
                        <MaterialIcons
                          name="close"
                          size={14}
                          color={theme.colors.actionBlue}
                        />
                      </Pressable>
                    ) : null}
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={handleOpenDirectPicker}
                    style={({ pressed }) => [
                      styles.addFollowUpChip,
                      pressed && styles.addFollowUpChipPressed,
                    ]}
                  >
                    <MaterialIcons
                      name="add"
                      size={15}
                      color={theme.colors.actionBlue}
                    />
                    <Text style={styles.addFollowUpText}>Follow-up date</Text>
                  </Pressable>
                )}
              </View>

              {requireFollowUp ? (
                <Text style={styles.requiredHint}>
                  {mode === 'edit'
                    ? 'Date & time stay required for personal follow-ups. Mark Done or Delete to remove.'
                    : 'Date & time required. Tap the date pill above to change.'}
                </Text>
              ) : null}

              {followUpAt && Platform.OS === 'android' ? (
                <View style={styles.calendarToggleBox}>
                  <Pressable
                    accessibilityRole="switch"
                    accessibilityState={{ checked: syncToCalendar }}
                    onPress={() => {
                      void handleToggleCalendarSync(!syncToCalendar);
                    }}
                    style={styles.calendarToggleRow}
                  >
                    <MaterialIcons
                      name="event-available"
                      size={18}
                      color={
                        syncToCalendar
                          ? theme.colors.actionBlue
                          : theme.colors.textSecondary
                      }
                    />
                    <View style={styles.calendarToggleTextCol}>
                      <Text style={styles.calendarToggleTitle}>
                        Sync to phone calendar
                      </Text>
                      <Text style={styles.calendarToggleSubtitle}>
                        Adds a private 15-min reminder on this device
                      </Text>
                    </View>
                    <Switch
                      value={syncToCalendar}
                      disabled={isCheckingCalendarPerm}
                      onValueChange={(val) => {
                        void handleToggleCalendarSync(val);
                      }}
                      trackColor={{
                        false: theme.colors.borderVariant,
                        true: theme.colors.actionBlue,
                      }}
                      thumbColor={theme.colors.surfaceCard}
                    />
                  </Pressable>
                  {calendarHint ? (
                    <View style={styles.calendarHintRow}>
                      <Text style={styles.calendarHintText}>
                        {calendarHint.message}
                      </Text>
                      {calendarHint.showOpenSettings ? (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            void handleOpenSettings();
                          }}
                        >
                          <Text style={styles.calendarSettingsLink}>
                            Open Settings
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {Platform.OS === 'ios' && iosPickerVisible ? (
                <View style={styles.iosPickerWrap}>
                  <DateTimePicker
                    value={pendingPickerDate}
                    mode="datetime"
                    display="spinner"
                    minimumDate={new Date()}
                    onValueChange={handleIosValueChange}
                    onDismiss={handleIosDismiss}
                  />
                </View>
              ) : null}

              <View
                style={[
                  styles.actions,
                  mode === 'edit' && onDelete && styles.actionsSpread,
                ]}
              >
                {mode === 'edit' && onDelete ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Delete note"
                    onPress={handleConfirmDelete}
                    style={({ pressed }) => [
                      styles.deleteBtn,
                      pressed && styles.deleteBtnPressed,
                    ]}
                  >
                    <MaterialIcons
                      name="delete-outline"
                      size={18}
                      color={theme.colors.dangerCritical}
                    />
                    <Text style={styles.deleteBtnText}>Delete</Text>
                  </Pressable>
                ) : null}

                <View style={styles.rightActions}>
                  {mode !== 'edit' ? (
                    <AppButton
                      label="Cancel"
                      variant="ghost"
                      onPress={onClose}
                      height={44}
                    />
                  ) : null}
                  <AppButton
                    label={requireFollowUp ? 'Save Follow-Up' : 'Save Note'}
                    variant="primary"
                    disabled={isSaveDisabled}
                    onPress={handleSubmit}
                    height={44}
                  />
                </View>
              </View>
            </View>
          </View>

          {Platform.OS === 'android' && androidPickerStep === 'date' ? (
            <DateTimePicker
              value={pendingPickerDate}
              mode="date"
              display="default"
              minimumDate={new Date()}
              onValueChange={handleAndroidDateValueChange}
              onDismiss={handleAndroidPickerDismiss}
            />
          ) : null}

          {Platform.OS === 'android' && androidPickerStep === 'time' ? (
            <DateTimePicker
              value={pendingPickerDate}
              mode="time"
              display="default"
              onValueChange={handleAndroidTimeValueChange}
              onDismiss={handleAndroidPickerDismiss}
            />
          ) : null}
        </KeyboardAvoidingView>
      </Modal>
    );
  }
);

CallNoteDialog.displayName = 'CallNoteDialog';

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: theme.colors.dialogScrim,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    backgroundColor: theme.colors.surfaceCard,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.spaceLg,
    ...theme.shadows.level3,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...theme.typography.headlineSm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  body: {
    marginTop: 18,
    gap: theme.spacing.spaceSm,
  },
  label: {
    ...theme.typography.labelMd,
    color: theme.colors.textSecondary,
    paddingHorizontal: theme.spacing.spaceXs,
  },
  input: {
    minHeight: 96,
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.borderVariant50,
    paddingHorizontal: theme.spacing.spaceMd,
    paddingVertical: theme.spacing.gutterSm,
    ...theme.typography.bodyMd,
    color: theme.colors.textPrimary,
    textAlignVertical: 'top',
  },
  inputError: {
    borderColor: theme.colors.dangerCritical,
    borderWidth: 1.5,
  },
  errorText: {
    ...theme.typography.labelSm,
    color: theme.colors.dangerCritical,
    paddingHorizontal: theme.spacing.spaceXs,
  },
  followUpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 2,
  },
  addFollowUpChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.actionBlueTint,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  addFollowUpChipPressed: {
    backgroundColor: theme.colors.noteBubblePressed,
  },
  addFollowUpText: {
    ...theme.typography.labelMd,
    color: theme.colors.actionBlue,
    fontWeight: '600',
  },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.actionBlueTint,
    borderWidth: 1,
    borderColor: theme.colors.actionBlue,
  },
  selectedChipContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  selectedChipText: {
    ...theme.typography.labelMd,
    color: theme.colors.actionBlue,
    fontWeight: '600',
  },
  requiredHint: {
    ...theme.typography.labelSm,
    color: theme.colors.textMuted,
    paddingHorizontal: theme.spacing.spaceXs,
  },
  iosPickerWrap: {
    marginTop: 4,
  },
  calendarToggleBox: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.borderVariant50,
    paddingHorizontal: theme.spacing.spaceMd,
    paddingVertical: theme.spacing.spaceSm,
    gap: 6,
  },
  calendarToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
  },
  calendarToggleTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  calendarToggleTitle: {
    ...theme.typography.labelMd,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  calendarToggleSubtitle: {
    ...theme.typography.labelSm,
    color: theme.colors.textMuted,
  },
  calendarHintRow: {
    gap: 4,
    paddingTop: 2,
  },
  calendarHintText: {
    ...theme.typography.labelSm,
    color: theme.colors.dangerCritical,
  },
  calendarSettingsLink: {
    ...theme.typography.labelSm,
    fontWeight: '700',
    color: theme.colors.actionBlue,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: theme.spacing.spaceSm,
  },
  actionsSpread: {
    justifyContent: 'space-between',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.gutterSm,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: theme.radii.md,
  },
  deleteBtnPressed: {
    backgroundColor: theme.colors.dangerContainerSoft,
  },
  deleteBtnText: {
    ...theme.typography.labelMd,
    color: theme.colors.dangerCritical,
    fontWeight: '600',
  },
});
