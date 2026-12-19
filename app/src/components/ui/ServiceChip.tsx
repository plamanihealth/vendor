import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { theme } from '../../theme/theme';

export interface ServiceChipProps {
  label: string;
  variant?: 'subtle' | 'fixed';
  showLeadingIcon?: boolean;
  onRemove?: () => void;
  numberOfLines?: number;
  maxWidth?: number;
  style?: ViewStyle;
}

export const ServiceChip: React.FC<ServiceChipProps> = React.memo(
  ({
    label,
    variant = 'subtle',
    showLeadingIcon = false,
    onRemove,
    numberOfLines,
    maxWidth,
    style,
  }) => {
    const isFixed = variant === 'fixed';

    return (
      <View
        style={[
          styles.chip,
          isFixed ? styles.chipFixed : styles.chipSubtle,
          maxWidth !== undefined ? { maxWidth } : null,
          style,
        ]}
      >
        {showLeadingIcon ? (
          <MaterialIcons
            name="precision-manufacturing"
            size={14}
            color={theme.colors.actionBlue}
          />
        ) : null}
        <Text
          numberOfLines={numberOfLines}
          ellipsizeMode={numberOfLines ? 'tail' : undefined}
          style={[
            styles.label,
            isFixed ? styles.labelFixed : styles.labelSubtle,
            numberOfLines ? styles.labelShrink : styles.labelWrap,
          ]}
        >
          {label}
        </Text>
        {onRemove ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${label}`}
            hitSlop={8}
            onPress={onRemove}
            style={styles.removeBtn}
          >
            <MaterialIcons name="close" size={14} color={theme.colors.onSecondaryFixed} />
          </Pressable>
        ) : null}
      </View>
    );
  }
);

ServiceChip.displayName = 'ServiceChip';

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: theme.radii.full,
    paddingHorizontal: 12,
    paddingVertical: 5,
    maxWidth: '100%',
  },
  chipSubtle: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  chipFixed: {
    backgroundColor: theme.colors.secondaryFixed,
  },
  label: {
    ...theme.typography.labelMd,
  },
  labelShrink: {
    flexShrink: 1,
  },
  labelWrap: {
    flexShrink: 1,
  },
  labelSubtle: {
    color: theme.colors.textSecondary,
  },
  labelFixed: {
    color: theme.colors.onSecondaryFixed,
  },
  removeBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
});
