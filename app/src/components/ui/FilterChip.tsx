import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '../../theme/theme';

export interface FilterChipProps {
  label: string;
  selected: boolean;
  badgeCount?: number;
  onPress: () => void;
}

export const FilterChip: React.FC<FilterChipProps> = React.memo(
  ({ label, selected, badgeCount, onPress }) => {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected }}
        onPress={onPress}
        style={({ pressed }) => [
          styles.chip,
          selected ? styles.chipSelected : styles.chipDefault,
          pressed && styles.pressed,
        ]}
      >
        <Text style={[styles.label, selected ? styles.labelSelected : styles.labelDefault]}>
          {label}
        </Text>
        {typeof badgeCount === 'number' && badgeCount > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {badgeCount >= 1000 ? '999+' : badgeCount}
            </Text>
          </View>
        ) : null}
      </Pressable>
    );
  }
);

FilterChip.displayName = 'FilterChip';

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: theme.spacing.spaceMd,
    paddingVertical: 6,
    borderRadius: theme.radii.full,
  },
  chipSelected: {
    backgroundColor: theme.colors.secondary,
  },
  chipDefault: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  pressed: {
    transform: [{ scale: 0.96 }],
  },
  label: {
    ...theme.typography.labelMd,
  },
  labelSelected: {
    color: theme.colors.onSecondary,
  },
  labelDefault: {
    color: theme.colors.textSecondary,
  },
  badge: {
    backgroundColor: theme.colors.dangerContainer,
    borderRadius: theme.radii.full,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    ...theme.typography.labelSm,
    color: theme.colors.onDangerContainer,
    lineHeight: 12,
  },
});
