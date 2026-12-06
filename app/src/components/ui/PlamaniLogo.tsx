import React from 'react';
import { Image, type ImageStyle, StyleSheet } from 'react-native';

const PLAMANI_LOGO_ASSET = require('../../../assets/logo/icon-512.png');

export interface PlamaniLogoProps {
  size?: number;
  style?: ImageStyle;
}

/**
 * Renders the official Plamani brand logo asset from app/assets/logo/.
 */
export const PlamaniLogo: React.FC<PlamaniLogoProps> = React.memo(
  ({ size = 80, style }) => {
    return (
      <Image
        accessibilityLabel="Plamani logo"
        source={PLAMANI_LOGO_ASSET}
        resizeMode="contain"
        style={[
          styles.logo,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
          },
          style,
        ]}
      />
    );
  }
);

PlamaniLogo.displayName = 'PlamaniLogo';

const styles = StyleSheet.create({
  logo: {
    flexShrink: 0,
  },
});
