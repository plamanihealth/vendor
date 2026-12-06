import React, { type ReactNode, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';

import { theme } from '../../theme/theme';

export interface AppInputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  required?: boolean;
  helperText?: string;
  errorText?: string;
  leftIcon?: ReactNode;
  containerStyle?: ViewStyle;
}

export const AppInput: React.FC<AppInputProps> = React.memo(
  ({
    label,
    required = false,
    helperText,
    errorText,
    leftIcon,
    containerStyle,
    onFocus,
    onBlur,
    ...inputProps
  }) => {
    const [isFocused, setIsFocused] = useState(false);

    return (
      <View style={[styles.wrapper, containerStyle]}>
        {label ? (
          <Text style={[styles.label, isFocused && styles.labelFocused]}>
            {label}
            {required ? <Text style={styles.requiredAsterisk}> *</Text> : null}
          </Text>
        ) : null}

        {helperText ? <Text style={styles.helperText}>{helperText}</Text> : null}

        <View
          style={[
            styles.inputContainer,
            isFocused && styles.inputFocused,
            Boolean(errorText) && styles.inputError,
          ]}
        >
          {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}
          <TextInput
            placeholderTextColor={theme.colors.textOutline}
            style={styles.input}
            onFocus={(event) => {
              setIsFocused(true);
              onFocus?.(event);
            }}
            onBlur={(event) => {
              setIsFocused(false);
              onBlur?.(event);
            }}
            {...inputProps}
          />
        </View>

        {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}
      </View>
    );
  }
);

AppInput.displayName = 'AppInput';

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  label: {
    ...theme.typography.labelMd,
    color: theme.colors.textSecondary,
    paddingHorizontal: theme.spacing.spaceXs,
  },
  labelFocused: {
    color: theme.colors.primaryContainer,
  },
  requiredAsterisk: {
    color: theme.colors.danger,
  },
  helperText: {
    ...theme.typography.bodySm,
    color: theme.colors.textOutline,
    paddingHorizontal: theme.spacing.spaceXs,
  },
  inputContainer: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.borderVariant50,
    paddingHorizontal: theme.spacing.spaceMd,
  },
  inputFocused: {
    borderColor: theme.colors.accentBlue,
    borderWidth: 1.5,
  },
  inputError: {
    borderColor: theme.colors.dangerCritical,
    borderWidth: 1.5,
  },
  leftIcon: {
    marginRight: theme.spacing.gutterSm,
  },
  input: {
    flex: 1,
    ...theme.typography.bodyMd,
    color: theme.colors.textPrimary,
    paddingVertical: 10,
  },
  errorText: {
    ...theme.typography.labelSm,
    color: theme.colors.dangerCritical,
    paddingHorizontal: theme.spacing.spaceXs,
  },
});
