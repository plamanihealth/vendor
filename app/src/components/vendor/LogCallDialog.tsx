import { MaterialIcons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { CallDirection } from '../../models/CallLog';
import { theme } from '../../theme/theme';
import { AppButton } from '../ui/AppButton';

export interface LogCallFormResult {
  direction: CallDirection;
  durationSeconds: number;
}

export interface LogCallDialogProps {
  visible: boolean;
  vendorName: string;
  onClose: () => void;
  onSave: (result: LogCallFormResult) => void;
}

const DIRECTION_OPTIONS: ReadonlyArray<{
  value: CallDirection;
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
}> = [
  { value: 'incoming', label: 'Incoming', icon: 'call-received' },
  { value: 'outgoing', label: 'Outgoing', icon: 'call-made' },
  { value: 'missed', label: 'Missed', icon: 'call-missed' },
];

export const LogCallDialog: React.FC<LogCallDialogProps> = React.memo(
  ({ visible, vendorName, onClose, onSave }) => {
    const [direction, setDirection] = useState<CallDirection>('outgoing');
    const [minutesText, setMinutesText] = useState('');
    const [secondsText, setSecondsText] = useState('');

    useEffect(() => {
      if (visible) {
        setDirection('outgoing');
        setMinutesText('');
        setSecondsText('');
      }
    }, [visible]);

    const handleSubmit = (): void => {
      const minutes = parseInt(minutesText.replace(/\D/g, ''), 10);
      const seconds = parseInt(secondsText.replace(/\D/g, ''), 10);
      const safeMinutes = Number.isFinite(minutes) ? minutes : 0;
      const safeSeconds = Number.isFinite(seconds) ? seconds : 0;
      const totalSeconds = direction === 'missed' ? 0 : safeMinutes * 60 + safeSeconds;

      onSave({
        direction,
        durationSeconds: Math.max(0, totalSeconds),
      });
    };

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
              <View style={styles.titleCol}>
                <Text style={styles.title}>Log Call</Text>
                <Text style={styles.subtitle} numberOfLines={1}>
                  {vendorName}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close dialog"
                onPress={onClose}
                style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
              >
                <MaterialIcons name="close" size={20} color={theme.colors.textMuted} />
              </Pressable>
            </View>

            <View style={styles.body}>
              <Text style={styles.label}>Call Type</Text>
              <View style={styles.directionRow}>
                {DIRECTION_OPTIONS.map((opt) => {
                  const selected = direction === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setDirection(opt.value)}
                      style={({ pressed }) => [
                        styles.directionChip,
                        selected && styles.directionChipSelected,
                        pressed && styles.directionChipPressed,
                      ]}
                    >
                      <MaterialIcons
                        name={opt.icon}
                        size={16}
                        color={
                          selected
                            ? theme.colors.onSecondary
                            : theme.colors.textSecondary
                        }
                      />
                      <Text
                        style={[
                          styles.directionLabel,
                          selected && styles.directionLabelSelected,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {direction !== 'missed' ? (
                <>
                  <Text style={styles.label}>Duration (Optional)</Text>
                  <View style={styles.durationRow}>
                    <View style={styles.durationField}>
                      <TextInput
                        keyboardType="number-pad"
                        maxLength={3}
                        placeholder="0"
                        placeholderTextColor={theme.colors.textHint}
                        style={styles.durationInput}
                        value={minutesText}
                        onChangeText={setMinutesText}
                      />
                      <Text style={styles.unitLabel}>min</Text>
                    </View>

                    <View style={styles.durationField}>
                      <TextInput
                        keyboardType="number-pad"
                        maxLength={2}
                        placeholder="0"
                        placeholderTextColor={theme.colors.textHint}
                        style={styles.durationInput}
                        value={secondsText}
                        onChangeText={setSecondsText}
                      />
                      <Text style={styles.unitLabel}>sec</Text>
                    </View>
                  </View>
                </>
              ) : null}

              <View style={styles.actions}>
                <AppButton
                  label="Cancel"
                  variant="ghost"
                  onPress={onClose}
                  height={44}
                />
                <AppButton
                  label="Save Call"
                  variant="primary"
                  onPress={handleSubmit}
                  height={44}
                />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  }
);

LogCallDialog.displayName = 'LogCallDialog';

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
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing.spaceSm,
  },
  titleCol: {
    flex: 1,
  },
  title: {
    ...theme.typography.headlineSm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  subtitle: {
    ...theme.typography.bodySm,
    color: theme.colors.textMuted,
    marginTop: 2,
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
  directionRow: {
    flexDirection: 'row',
    gap: theme.spacing.spaceSm,
    marginBottom: theme.spacing.spaceXs,
  },
  directionChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.borderVariant50,
    backgroundColor: theme.colors.surfaceSubtle,
  },
  directionChipSelected: {
    backgroundColor: theme.colors.actionBlue,
    borderColor: theme.colors.actionBlue,
  },
  directionChipPressed: {
    opacity: 0.85,
  },
  directionLabel: {
    ...theme.typography.labelMd,
    color: theme.colors.textSecondary,
  },
  directionLabelSelected: {
    color: theme.colors.onSecondary,
  },
  durationRow: {
    flexDirection: 'row',
    gap: theme.spacing.spaceSm,
  },
  durationField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.borderVariant50,
    paddingHorizontal: theme.spacing.spaceMd,
    height: 44,
    gap: theme.spacing.spaceXs,
  },
  durationInput: {
    flex: 1,
    ...theme.typography.bodyMd,
    color: theme.colors.textPrimary,
  },
  unitLabel: {
    ...theme.typography.labelMd,
    color: theme.colors.textMuted,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: theme.spacing.gutterSm,
    marginTop: theme.spacing.spaceSm,
  },
});
