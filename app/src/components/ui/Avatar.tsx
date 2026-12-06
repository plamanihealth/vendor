import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { avatarToneMap, type AvatarTone, theme } from '../../theme/theme';
import { getInitials } from '../../utils/formatters';

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

const SIZE_MAP: Record<AvatarSize, number> = {
  sm: 34,
  md: 44,
  lg: 80,
  xl: 96,
};

export interface AvatarProps {
  name: string;
  imageUri?: string;
  size?: AvatarSize;
  tone?: AvatarTone;
  style?: ViewStyle;
}

export const Avatar: React.FC<AvatarProps> = React.memo(
  ({ name, imageUri, size = 'md', tone = 'secondary', style }) => {
    const dimension = SIZE_MAP[size];
    const palettePair = avatarToneMap[tone];
    const initials = getInitials(name);

    return (
      <View
        style={[
          styles.container,
          {
            width: dimension,
            height: dimension,
            borderRadius: dimension / 2,
            backgroundColor: palettePair.background,
          },
          size === 'lg' || size === 'xl' ? theme.shadows.level1 : undefined,
          style,
        ]}
      >
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            contentFit="cover"
            style={{
              width: dimension,
              height: dimension,
              borderRadius: dimension / 2,
            }}
          />
        ) : (
          <Text
            style={[
              size === 'sm' && styles.textSm,
              size === 'md' && styles.textMd,
              size === 'lg' && styles.textLg,
              size === 'xl' && styles.textXl,
              { color: palettePair.foreground },
            ]}
          >
            {initials}
          </Text>
        )}
      </View>
    );
  }
);

Avatar.displayName = 'Avatar';

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  textSm: {
    ...theme.typography.labelMd,
    fontWeight: '600',
  },
  textMd: {
    ...theme.typography.labelLg,
  },
  textLg: {
    ...theme.typography.headlineMd,
    fontWeight: '700',
  },
  textXl: {
    ...theme.typography.display,
  },
});
