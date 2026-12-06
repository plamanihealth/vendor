import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { theme } from '../../theme/theme';

export interface DateSectionHeaderProps {
  title: string;
  variant?: 'list' | 'pill';
}

export const DateSectionHeader: React.FC<DateSectionHeaderProps> = React.memo(
  ({ title, variant = 'list' }) => {
    if (variant === 'pill') {
      return (
        <View style={styles.pillWrapper}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>{title}</Text>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.listHeader}>
        <Text style={styles.listHeaderText}>{title}</Text>
      </View>
    );
  }
);

DateSectionHeader.displayName = 'DateSectionHeader';

const styles = StyleSheet.create({
  listHeader: {
    paddingHorizontal: theme.spacing.spaceSm,
    paddingTop: theme.spacing.gutterSm,
    paddingBottom: theme.spacing.spaceXs,
  },
  listHeaderText: {
    ...theme.typography.labelMd,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: theme.colors.textMuted,
    textTransform: 'uppercase',
  },
  pillWrapper: {
    alignItems: 'center',
    marginVertical: theme.spacing.spaceXs,
  },
  pill: {
    backgroundColor: theme.colors.surfaceCard,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.full,
    paddingHorizontal: theme.spacing.gutterSm,
    paddingVertical: theme.spacing.spaceXs,
  },
  pillText: {
    ...theme.typography.labelSm,
    color: theme.colors.textSecondary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
});
