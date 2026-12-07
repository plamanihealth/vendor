import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '../../theme/theme';

export interface SyncStatusPillProps {
  isSyncing: boolean;
  pendingCount: number;
  onPress?: () => void;
}

export const SyncStatusPill: React.FC<SyncStatusPillProps> = React.memo(
  ({ isSyncing, pendingCount, onPress }) => {
    if (!isSyncing && pendingCount <= 0) {
      return null;
    }

    const content = (
      <>
        {isSyncing ? (
          <ActivityIndicator size="small" color={theme.colors.actionBlue} />
        ) : (
          <MaterialIcons
            name="cloud-upload"
            size={14}
            color={theme.colors.warning}
          />
        )}
        <Text
          style={[
            styles.label,
            isSyncing ? styles.labelSyncing : styles.labelPending,
          ]}
        >
          {isSyncing ? 'Syncing' : `${pendingCount} pending`}
        </Text>
      </>
    );

    if (!isSyncing && onPress) {
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Retry syncing ${pendingCount} pending changes`}
          onPress={onPress}
          style={({ pressed }) => [
            styles.pill,
            styles.pillPending,
            pressed && styles.pillPressed,
          ]}
        >
          {content}
        </Pressable>
      );
    }

    return (
      <View
        style={[
          styles.pill,
          isSyncing ? styles.pillSyncing : styles.pillPending,
        ]}
      >
        {content}
      </View>
    );
  }
);

SyncStatusPill.displayName = 'SyncStatusPill';

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radii.full,
  },
  pillSyncing: {
    backgroundColor: theme.colors.actionBlueTint,
  },
  pillPending: {
    backgroundColor: theme.colors.warningContainer,
  },
  pillPressed: {
    opacity: 0.75,
  },
  label: {
    ...theme.typography.labelSm,
  },
  labelSyncing: {
    color: theme.colors.actionBlue,
  },
  labelPending: {
    color: theme.colors.warning,
  },
});
