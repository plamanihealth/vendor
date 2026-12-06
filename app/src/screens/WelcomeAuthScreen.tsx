import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ScreenWrapper } from '../components/layout/ScreenWrapper';
import { AppButton } from '../components/ui/AppButton';
import { InfoBanner } from '../components/ui/InfoBanner';
import { PlamaniLogo } from '../components/ui/PlamaniLogo';
import { useWelcomeAuthController } from '../controllers/useOnboardingFlow';
import { theme } from '../theme/theme';

interface FeatureHighlight {
  id: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  description: string;
}

const FEATURE_HIGHLIGHTS: readonly FeatureHighlight[] = [
  {
    id: 'instant-caller-id',
    icon: 'call',
    title: 'Instant Caller ID',
    description: 'Know exactly which vendor is calling before you pick up.',
  },
  {
    id: 'cloud-backup',
    icon: 'cloud-sync',
    title: 'Cloud Backup & Sync',
    description: 'Your vendor data is securely backed up across all devices.',
  },
  {
    id: 'secure-network',
    icon: 'verified-user',
    title: 'Secure Vendor Network',
    description: 'Build a private directory of your trusted business contacts.',
  },
];

export const WelcomeAuthScreen: React.FC = () => {
  const {
    isSigningIn,
    authError,
    handleGoogleSignIn,
    handleOpenLegal,
  } = useWelcomeAuthController();

  return (
    <ScreenWrapper backgroundColor={theme.colors.surfaceCard}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandSection}>
          <PlamaniLogo size={96} />
          <Text style={styles.headline}>The Smart B2B Vendor Directory.</Text>
          <Text style={styles.subtitle}>
            Identify vendors, manage contacts, and track interactions seamlessly.
          </Text>
        </View>

        <View style={styles.featuresList}>
          {FEATURE_HIGHLIGHTS.map((item) => (
            <View key={item.id} style={styles.featureCard}>
              <View style={styles.featureIconWrap}>
                <MaterialIcons
                  name={item.icon}
                  size={24}
                  color={theme.colors.actionBlue}
                />
              </View>
              <View style={styles.featureText}>
                <Text style={styles.featureTitle}>{item.title}</Text>
                <Text style={styles.featureDesc}>{item.description}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.authFooter}>
          {authError ? (
            <View style={styles.errorBanner}>
              <MaterialIcons
                name="error-outline"
                size={18}
                color={theme.colors.danger}
              />
              <Text style={styles.errorBannerText}>{authError}</Text>
            </View>
          ) : null}

          <AppButton
            label="Sign in with Google"
            variant="outline"
            height={50}
            loading={isSigningIn}
            onPress={() => void handleGoogleSignIn()}
            leftIcon={
              <View style={styles.googleIconBadge}>
                <Text style={styles.googleIconText}>G</Text>
              </View>
            }
          />

          <View style={styles.legalContainer}>
            <Text style={styles.legalText}>
              By continuing, you agree to Plamani&apos;s{' '}
              <Text
                onPress={() => handleOpenLegal('terms')}
                style={styles.legalLink}
              >
                Terms of Service
              </Text>{' '}
              &amp;{' '}
              <Text
                onPress={() => handleOpenLegal('privacy')}
                style={styles.legalLink}
              >
                Privacy Policy
              </Text>
              .
            </Text>

            <InfoBanner
              iconName="lock"
              message="Enterprise-grade 256-bit AES encryption"
              style={styles.encryptionNote}
            />
          </View>
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.margin,
    paddingTop: theme.spacing.spaceMd,
    paddingBottom: theme.spacing.spaceLg,
  },
  brandSection: {
    alignItems: 'center',
    paddingTop: theme.spacing.spaceMd,
  },
  headline: {
    ...theme.typography.headlineLg,
    fontSize: 24,
    lineHeight: 30,
    color: theme.colors.textHeading,
    textAlign: 'center',
    marginTop: theme.spacing.spaceMd,
  },
  subtitle: {
    ...theme.typography.bodyMd,
    fontSize: 15,
    lineHeight: 24,
    color: theme.colors.textBody,
    textAlign: 'center',
    maxWidth: 300,
    marginTop: theme.spacing.spaceXs,
  },
  featuresList: {
    gap: 20,
    marginVertical: theme.spacing.spaceXl,
    paddingHorizontal: theme.spacing.spaceXs,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceMd,
    padding: theme.spacing.spaceMd,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.neutralCanvas,
  },
  featureIconWrap: {
    width: 48,
    height: 48,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.secondaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  featureText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  featureTitle: {
    ...theme.typography.bodyLg,
    fontWeight: '600',
    color: theme.colors.textSubheading,
  },
  featureDesc: {
    ...theme.typography.bodyMd,
    color: theme.colors.textMuted,
  },
  authFooter: {
    gap: theme.spacing.spaceMd,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
    backgroundColor: theme.colors.dangerContainerSoft,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.gutterSm,
    paddingVertical: 10,
  },
  errorBannerText: {
    ...theme.typography.bodySm,
    color: theme.colors.onDangerContainer,
    flex: 1,
  },
  googleIconBadge: {
    width: 22,
    height: 22,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleIconText: {
    ...theme.typography.labelLg,
    fontWeight: '700',
    color: theme.colors.googleBlue,
  },
  legalContainer: {
    paddingHorizontal: theme.spacing.spaceMd,
    alignItems: 'center',
  },
  legalText: {
    ...theme.typography.labelSm,
    color: theme.colors.textOutline,
    textAlign: 'center',
    lineHeight: 16,
  },
  legalLink: {
    color: theme.colors.textPrimary,
    textDecorationLine: 'underline',
  },
  encryptionNote: {
    marginTop: 4,
    paddingVertical: 4,
  },
});
