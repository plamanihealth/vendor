import React, { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';

import { theme } from '../../theme/theme';

export type AppButtonVariant = 'primary' | 'navy' | 'outline' | 'danger' | 'ghost';

export interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
  textStyle?: TextStyle;
  accessibilityLabel?: string;
}

export const AppButton: React.FC<AppButtonProps> = React.memo(
  ({
    label,
    onPress,
    variant = 'primary',
    leftIcon,
    rightIcon,
    disabled = false,
    loading = false,
    height = 48,
    borderRadius = theme.radii.md,
    style,
    textStyle,
    accessibilityLabel,
  }) => {
    const isDisabled = disabled || loading;

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        disabled={isDisabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.base,
          { height, borderRadius },
          variant === 'primary' && styles.primary,
          variant === 'navy' && styles.navy,
          variant === 'outline' && styles.outline,
          variant === 'danger' && styles.danger,
          variant === 'ghost' && styles.ghost,
          pressed && !isDisabled && variant === 'primary' && styles.primaryPressed,
          pressed && !isDisabled && variant === 'navy' && styles.navyPressed,
          pressed && !isDisabled && variant === 'outline' && styles.outlinePressed,
          pressed && !isDisabled && styles.pressedScale,
          isDisabled && styles.disabled,
          style,
        ]}
      >
        {loading ? (
          <ActivityIndicator
            size="small"
            color={
              variant === 'outline' || variant === 'ghost'
                ? theme.colors.textPrimary
                : theme.colors.onSecondary
            }
          />
        ) : (
          <View style={styles.content}>
            {leftIcon ? <View style={styles.iconSlot}>{leftIcon}</View> : null}
            <Text
              numberOfLines={1}
              style={[
                styles.labelBase,
                variant === 'primary' && styles.labelOnFilled,
                variant === 'navy' && styles.labelOnFilled,
                variant === 'danger' && styles.labelOnFilled,
                variant === 'outline' && styles.labelOnOutline,
                variant === 'ghost' && styles.labelOnGhost,
                isDisabled && styles.labelDisabled,
                textStyle,
              ]}
            >
              {label}
            </Text>
            {rightIcon ? <View style={styles.iconSlot}>{rightIcon}</View> : null}
          </View>
        )}
      </Pressable>
    );
  }
);

AppButton.displayName = 'AppButton';

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.spaceLg,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.spaceSm,
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: theme.colors.actionBlue,
    ...theme.shadows.level1,
  },
  primaryPressed: {
    backgroundColor: theme.colors.actionBluePressed,
  },
  navy: {
    backgroundColor: theme.colors.primaryContainer,
    ...theme.shadows.level1,
  },
  navyPressed: {
    backgroundColor: theme.colors.primaryPressed,
  },
  outline: {
    backgroundColor: theme.colors.surfaceCard,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  outlinePressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  danger: {
    backgroundColor: theme.colors.danger,
  },
  ghost: {
    backgroundColor: theme.colors.transparent,
    paddingHorizontal: theme.spacing.spaceMd,
  },
  pressedScale: {
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    backgroundColor: theme.colors.surfaceHigh,
    borderColor: theme.colors.transparent,
    ...theme.shadows.level0,
  },
  labelBase: {
    ...theme.typography.labelLg,
  },
  labelOnFilled: {
    color: theme.colors.onSecondary,
  },
  labelOnOutline: {
    color: theme.colors.textPrimary,
  },
  labelOnGhost: {
    color: theme.colors.textSecondary,
  },
  labelDisabled: {
    color: theme.colors.textMuted,
  },
});
