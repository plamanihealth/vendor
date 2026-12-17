import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '../../theme/theme';

export interface ClearHistoryDialogProps {
  visible: boolean;
  vendorName: string;
  onCancel: () => void;
  onDeleteCallLogsOnly: () => void;
  onDeleteAll: () => void;
}

export const ClearHistoryDialog: React.FC<ClearHistoryDialogProps> = React.memo(
  ({
    visible,
    vendorName,
    onCancel,
    onDeleteCallLogsOnly,
    onDeleteAll,
  }) => {
    return (
      <Modal
        animationType="fade"
        transparent
        visible={visible}
        onRequestClose={onCancel}
      >
        <View style={styles.scrim}>
          <Pressable style={styles.backdrop} onPress={onCancel} />

          <View style={styles.card}>
            <View style={styles.textGroup}>
              <Text style={styles.title}>Clear History</Text>
              <Text style={styles.subtitle}>
                Choose what to remove for {vendorName}:
              </Text>
            </View>

            <View style={styles.optionsList}>
              <Pressable
                accessibilityRole="button"
                onPress={onDeleteCallLogsOnly}
                style={({ pressed }) => [
                  styles.optionBtn,
                  pressed && styles.optionBtnPressed,
                ]}
              >
                <Text style={styles.optionTitle}>Delete call log only</Text>
                <Text style={styles.optionHint}>
                  Deletes empty call logs while keeping entries with chat notes.
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={onDeleteAll}
                style={({ pressed }) => [
                  styles.optionBtn,
                  styles.dangerOptionBtn,
                  pressed && styles.dangerOptionBtnPressed,
                ]}
              >
                <Text style={styles.dangerOptionTitle}>Delete all</Text>
                <Text style={styles.dangerOptionHint}>
                  Deletes all call logs and all chat notes for this contact.
                </Text>
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={onCancel}
              style={({ pressed }) => [
                styles.cancelBtn,
                pressed && styles.optionBtnPressed,
              ]}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    );
  }
);

ClearHistoryDialog.displayName = 'ClearHistoryDialog';

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.margin,
    backgroundColor: theme.colors.scrimOverlay,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: theme.colors.surfaceCard,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.spaceLg,
    gap: theme.spacing.spaceMd,
    ...theme.shadows.level3,
  },
  textGroup: {
    gap: 6,
  },
  title: {
    ...theme.typography.headlineSm,
    color: theme.colors.textHeading,
  },
  subtitle: {
    ...theme.typography.bodyMd,
    color: theme.colors.textSecondary,
  },
  optionsList: {
    gap: 10,
  },
  optionBtn: {
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceSubtle,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
  },
  optionBtnPressed: {
    backgroundColor: theme.colors.surfaceElevated,
  },
  optionTitle: {
    ...theme.typography.labelLg,
    color: theme.colors.textHeading,
  },
  optionHint: {
    ...theme.typography.bodySm,
    color: theme.colors.textMuted,
  },
  dangerOptionBtn: {
    borderColor: theme.colors.dangerContainer,
    backgroundColor: theme.colors.dangerContainerSoft,
  },
  dangerOptionBtnPressed: {
    opacity: 0.85,
  },
  dangerOptionTitle: {
    ...theme.typography.labelLg,
    color: theme.colors.danger,
  },
  dangerOptionHint: {
    ...theme.typography.bodySm,
    color: theme.colors.onDangerContainer,
  },
  cancelBtn: {
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceCard,
  },
  cancelText: {
    ...theme.typography.labelLg,
    color: theme.colors.textSecondary,
  },
});
