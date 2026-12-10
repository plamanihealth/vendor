import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { CallerIdStatus } from '../../native/CallerIdBridge';
import { theme } from '../../theme/theme';
import { getCallerIdBannerCopy } from '../../utils/callerIdPermissions';

export interface CallerIdBannerProps {
  status: CallerIdStatus;
  onAllowCallerId: () => void;
}

export const CallerIdBanner: React.FC<CallerIdBannerProps> = React.memo(
  ({ status, onAllowCallerId }) => {
    const copy = getCallerIdBannerCopy(status);
    if (!copy.visible) {
      return null;
    }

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
          <Text style={styles.title}>{copy.title}</Text>
          <Text style={styles.description}>{copy.description}</Text>

          <Pressable
            accessibilityRole="button"
            onPress={onAllowCallerId}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.actionBtnPressed]}
          >
            <Text style={styles.actionText}>{copy.actionLabel}</Text>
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
