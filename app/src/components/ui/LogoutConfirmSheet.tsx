import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '../../theme/theme';
import { AppButton } from './AppButton';

export interface LogoutConfirmSheetProps {
  visible: boolean;
  companyLabel: string;
  onCancel: () => void;
  onConfirmLogout: () => Promise<void>;
}

export const LogoutConfirmSheet: React.FC<LogoutConfirmSheetProps> = React.memo(
  ({ visible, companyLabel, onCancel, onConfirmLogout }) => {
    return (
      <Modal
        animationType="slide"
        transparent
        visible={visible}
        onRequestClose={onCancel}
      >
        <View style={styles.scrim}>
          <Pressable style={styles.backdrop} onPress={onCancel} />

          <View style={styles.sheet}>
            <View style={styles.handle} />

            <View style={styles.textGroup}>
              <Text style={styles.title}>Log out of Plamani?</Text>
              <Text style={styles.subtitle}>
                You can sign back in anytime with your {companyLabel} business credentials.
              </Text>
            </View>

            <View style={styles.actions}>
              <AppButton
                label="Yes, Log Out"
                variant="danger"
                onPress={onConfirmLogout}
              />
              <AppButton
                label="Cancel"
                variant="outline"
                onPress={onCancel}
              />
            </View>
          </View>
        </View>
      </Modal>
    );
  }
);

LogoutConfirmSheet.displayName = 'LogoutConfirmSheet';

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: theme.colors.scrimOverlay,
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    backgroundColor: theme.colors.surfaceCard,
    borderTopLeftRadius: theme.radii.xl,
    borderTopRightRadius: theme.radii.xl,
    paddingHorizontal: theme.spacing.spaceLg,
    paddingTop: theme.spacing.spaceSm,
    paddingBottom: theme.spacing.spaceXl,
    gap: theme.spacing.spaceMd,
    ...theme.shadows.level3,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceHighest,
    alignSelf: 'center',
    marginBottom: theme.spacing.spaceXs,
  },
  textGroup: {
    alignItems: 'center',
    gap: theme.spacing.spaceXs,
  },
  title: {
    ...theme.typography.headlineSm,
    color: theme.colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    ...theme.typography.bodyMd,
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },
  actions: {
    gap: theme.spacing.spaceSm,
    paddingTop: theme.spacing.spaceSm,
  },
});
