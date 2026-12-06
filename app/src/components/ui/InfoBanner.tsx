import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { theme } from '../../theme/theme';

export interface InfoBannerProps {
  message: string;
  iconName?: keyof typeof MaterialIcons.glyphMap;
  tone?: 'security' | 'toast' | 'success';
  style?: ViewStyle;
}

export const InfoBanner: React.FC<InfoBannerProps> = React.memo(
  ({ message, iconName = 'lock', tone = 'security', style }) => {
    const isToast = tone === 'toast';
    const isSuccess = tone === 'success';

    return (
      <View
        style={[
          styles.container,
          isToast && styles.toastContainer,
          isSuccess && styles.successContainer,
          style,
        ]}
      >
        <MaterialIcons
          name={iconName}
          size={isToast || isSuccess ? 18 : 16}
          color={
            isToast || isSuccess ? theme.colors.inverseOnSurface : theme.colors.actionBlue
          }
        />
        <Text
          style={[
            styles.text,
            (isToast || isSuccess) && styles.toastText,
          ]}
        >
          {message}
        </Text>
      </View>
    );
  }
);

InfoBanner.displayName = 'InfoBanner';

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.spaceSm,
    paddingVertical: theme.spacing.spaceSm,
    paddingHorizontal: theme.spacing.gutterSm,
  },
  toastContainer: {
    backgroundColor: theme.colors.inverseSurface,
    borderRadius: theme.radii.full,
    paddingHorizontal: theme.spacing.spaceMd,
    paddingVertical: 10,
    ...theme.shadows.level2,
  },
  successContainer: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.spaceMd,
    paddingVertical: 12,
    ...theme.shadows.level2,
  },
  text: {
    ...theme.typography.labelMd,
    color: theme.colors.textHint,
    flexShrink: 1,
    textAlign: 'center',
  },
  toastText: {
    ...theme.typography.labelMd,
    color: theme.colors.inverseOnSurface,
  },
});
