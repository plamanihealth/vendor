import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import type { CallerIdStatus } from '../../native/CallerIdBridge';
import { theme } from '../../theme/theme';

export interface CallerIdBannerProps {
  status: CallerIdStatus;
  onEnablePrimary: () => void;
  onEnableOverlay?: () => void;
  onEnablePhonePermissions?: () => void;
  onDismiss?: () => void;
}

export const CallerIdBanner: React.FC<CallerIdBannerProps> = React.memo(
  ({ status, onEnablePrimary, onEnableOverlay, onEnablePhonePermissions, onDismiss }) => {
    if (!status.isSupported) {
      return null;
    }

    const isAndroidComplete =
      status.platform === 'android' &&
      status.hasPhonePermissions &&
      status.hasCallScreeningRole &&
      status.hasOverlayPermission;
    const isIosComplete =
      status.platform === 'ios' && status.callDirectoryEnabled;

    if (isAndroidComplete || isIosComplete) {
      return null;
    }

    const title =
      Platform.OS === 'ios'
        ? 'Enable iOS Caller ID'
        : !status.hasPhonePermissions
          ? 'Allow Phone & Call Log Access'
          : !status.hasCallScreeningRole
            ? 'Enable Vendor Caller ID'
            : 'Enable Floating Call Banner';

    const description =
      Platform.OS === 'ios'
        ? 'Open Settings → Phone → Call Blocking & Identification and enable Plamani.'
        : !status.hasPhonePermissions
          ? 'Required so Plamani detects incoming & outgoing vendor calls even when the app is closed.'
          : !status.hasCallScreeningRole
            ? 'Set Plamani as your Caller ID & Spam app to identify B2B vendor calls instantly.'
            : 'Allow overlay permission so vendor details and your last call note pop up during rings.';

    const actionLabel =
      Platform.OS === 'ios'
        ? 'Open Settings'
        : !status.hasPhonePermissions
          ? 'Grant Permissions'
          : !status.hasCallScreeningRole
            ? 'Allow Caller ID'
            : 'Allow Overlay';

    const handlePressAction =
      Platform.OS === 'android'
        ? !status.hasPhonePermissions && onEnablePhonePermissions
          ? onEnablePhonePermissions
          : !status.hasCallScreeningRole
            ? onEnablePrimary
            : onEnableOverlay ?? onEnablePrimary
        : onEnablePrimary;

    return (
      <View style={styles.container}>
        <View style={styles.iconCircle}>
          <MaterialIcons
            name="perm-phone-msg"
            size={18}
            color={theme.colors.actionBlue}
          />
        </View>

        <View style={styles.content}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{title}</Text>
            {onDismiss ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dismiss Caller ID setup"
                onPress={onDismiss}
                hitSlop={8}
              >
                <MaterialIcons name="close" size={16} color={theme.colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
          <Text style={styles.description}>{description}</Text>

          <Pressable
            accessibilityRole="button"
            onPress={handlePressAction}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.actionBtnPressed]}
          >
            <Text style={styles.actionText}>{actionLabel}</Text>
            <MaterialIcons
              name="chevron-right"
              size={16}
              color={theme.colors.onSecondary}
            />
          </Pressable>
        </View>
      </View>
    );
  }
);

CallerIdBanner.displayName = 'CallerIdBanner';

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.gutterSm,
    backgroundColor: theme.colors.actionBlueTint,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.gutterSm,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  content: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.spaceSm,
  },
  title: {
    ...theme.typography.labelLg,
    color: theme.colors.textPrimary,
  },
  description: {
    ...theme.typography.bodySm,
    color: theme.colors.textBody,
  },
  actionBtn: {
    alignSelf: 'flex-start',
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.actionBlue,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radii.full,
  },
  actionBtnPressed: {
    backgroundColor: theme.colors.actionBluePressed,
  },
  actionText: {
    ...theme.typography.labelMd,
    color: theme.colors.onSecondary,
  },
});
