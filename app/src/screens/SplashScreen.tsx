import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';

import { ScreenWrapper } from '../components/layout/ScreenWrapper';
import { PlamaniLogo } from '../components/ui/PlamaniLogo';
import { useSplashTimer } from '../controllers/useOnboardingFlow';
import type { AuthStackParamList } from '../navigation/types';
import { theme } from '../theme/theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Splash'>;

export const SplashScreen: React.FC<Props> = ({ navigation }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 800,
      useNativeDriver: true,
    }).start();
  }, [fadeAnim]);

  const handleFinish = useCallback(() => {
    navigation.replace('ConsentPermission');
  }, [navigation]);

  useSplashTimer(handleFinish, 1800);

  return (
    <ScreenWrapper
      backgroundColor={theme.colors.splashBackground}
      barStyle="light-content"
    >
      <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
        <View style={styles.brandBlock}>
          <PlamaniLogo size={104} />
          <Text style={styles.title}>Plamani</Text>
          <Text style={styles.subtitle}>Smart B2B Vendor Directory</Text>
        </View>

        <View style={styles.footer}>
          <ActivityIndicator size="small" color={theme.colors.onPrimaryContainer} />
          <Text style={styles.footerText}>Enterprise Caller ID & Vendor Sync</Text>
        </View>
      </Animated.View>
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.spaceXl,
    paddingHorizontal: theme.spacing.spaceLg,
  },
  brandBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.spaceSm,
  },
  title: {
    ...theme.typography.display,
    color: theme.colors.onPrimary,
    marginTop: theme.spacing.spaceMd,
  },
  subtitle: {
    ...theme.typography.bodyLg,
    color: theme.colors.onPrimaryContainer,
  },
  footer: {
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
    paddingBottom: theme.spacing.spaceMd,
  },
  footerText: {
    ...theme.typography.labelMd,
    color: theme.colors.onPrimaryContainer,
  },
});
