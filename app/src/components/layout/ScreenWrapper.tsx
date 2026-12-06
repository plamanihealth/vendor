import React, { type ReactNode } from 'react';
import { StatusBar, type StatusBarStyle, StyleSheet, type ViewStyle } from 'react-native';
import { type Edges, SafeAreaView } from 'react-native-safe-area-context';

import { theme } from '../../theme/theme';

const DEFAULT_EDGES: Edges = ['top', 'bottom'];

export interface ScreenWrapperProps {
  children: ReactNode;
  backgroundColor?: string;
  barStyle?: StatusBarStyle;
  edges?: Edges;
  style?: ViewStyle;
}

export const ScreenWrapper: React.FC<ScreenWrapperProps> = React.memo(
  ({
    children,
    backgroundColor = theme.colors.surfaceCard,
    barStyle = 'dark-content',
    edges = DEFAULT_EDGES,
    style,
  }) => {
    return (
      <SafeAreaView edges={edges} style={[styles.container, { backgroundColor }, style]}>
        <StatusBar barStyle={barStyle} />
        {children}
      </SafeAreaView>
    );
  }
);

ScreenWrapper.displayName = 'ScreenWrapper';

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
