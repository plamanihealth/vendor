import { MaterialIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenWrapper } from '../components/layout/ScreenWrapper';
import { AppButton } from '../components/ui/AppButton';
import { InfoBanner } from '../components/ui/InfoBanner';
import { PlamaniLogo } from '../components/ui/PlamaniLogo';
import { useConsentController } from '../controllers/useOnboardingFlow';
import type { AuthStackParamList } from '../navigation/types';
import { theme } from '../theme/theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'ConsentPermission'>;

interface PermissionItem {
  id: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  description: string;
}

const PERMISSION_ITEMS: readonly PermissionItem[] = [
  {
    id: 'phone-call-log',
    icon: 'call',
    title: 'Phone & Call Logs',
    description:
      'Detects calls and logs call history for your saved Plamani contacts.',
  },
  {
    id: 'caller-id-role',
    icon: 'verified-user',
    title: 'Caller ID & Spam App',
    description:
      'Identifies your saved callers instantly, even when the app is closed.',
  },
  {
    id: 'overlay-popup',
    icon: 'layers',
    title: 'Display Over Other Apps',
    description:
      'Shows a floating caller card with tags and your latest note during calls.',
  },
];

export const ConsentPermissionScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const handleProceed = useCallback(() => {
    navigation.replace('WelcomeAuth');
  }, [navigation]);

  const {
    isRequesting,
    permissionError,
    handleAgreeAndContinue,
    handleOpenSettings,
    handleOpenPrivacyInfo,
  } = useConsentController(handleProceed);

  return (
    <ScreenWrapper backgroundColor={theme.colors.surfaceCard} edges={['top']}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(theme.spacing.spaceXl, insets.bottom + theme.spacing.spaceLg) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topSection}>
          <View style={styles.heroHeader}>
            <PlamaniLogo size={80} style={styles.logo} />
            <Text style={styles.headline}>Smart Caller ID &amp; Call Logs</Text>
            <Text style={styles.intro}>
              Grant these permissions to identify your business callers and log
              call history:
            </Text>
          </View>

          <View style={styles.cardList}>
            {PERMISSION_ITEMS.map((item) => (
              <View key={item.id} style={styles.permissionCard}>
                <View style={styles.iconCircle}>
                  <MaterialIcons
                    name={item.icon}
                    size={24}
                    color={theme.colors.actionBlue}
                  />
                </View>
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardDescription}>{item.description}</Text>
                </View>
              </View>
            ))}
          </View>

          {permissionError ? (
            <View style={styles.warningBanner}>
              <MaterialIcons
                name="warning-amber"
                size={20}
                color={theme.colors.warning}
                style={styles.warningIcon}
              />
              <View style={styles.warningContent}>
                <Text style={styles.warningTitle}>Permissions Required</Text>
                <Text style={styles.warningMessage}>{permissionError.message}</Text>
              </View>
            </View>
          ) : null}

          <InfoBanner
            iconName="lock"
            message="Private by design—only the contacts you save in Plamani are matched."
            style={styles.encryptionBanner}
          />
        </View>

        <View style={styles.bottomSection}>
          <AppButton
            label={permissionError ? 'Grant Permissions' : 'Agree & Continue'}
            variant="primary"
            height={56}
            loading={isRequesting}
            onPress={() => void handleAgreeAndContinue()}
            rightIcon={
              <MaterialIcons
                name="arrow-forward"
                size={20}
                color={theme.colors.onSecondary}
              />
            }
          />

          {permissionError && !permissionError.canAskAgain ? (
            <AppButton
              label="Open Settings"
              variant="outline"
              height={48}
              onPress={() => void handleOpenSettings()}
              leftIcon={
                <MaterialIcons
                  name="settings"
                  size={18}
                  color={theme.colors.textPrimary}
                />
              }
            />
          ) : null}

          <View style={styles.footerLinks}>
            <Pressable onPress={() => handleOpenPrivacyInfo('privacy')}>
              <Text style={styles.linkText}>Read our Privacy Policy</Text>
            </Pressable>
            <Text style={styles.dot}>•</Text>
            <Pressable onPress={() => handleOpenPrivacyInfo('data')}>
              <Text style={styles.linkText}>How we handle data</Text>
            </Pressable>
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
    paddingHorizontal: theme.spacing.spaceLg,
    paddingTop: theme.spacing.spaceLg,
    paddingBottom: theme.spacing.spaceLg,
  },
  topSection: {
    width: '100%',
  },
  heroHeader: {
    alignItems: 'center',
    paddingTop: theme.spacing.spaceMd,
    paddingBottom: theme.spacing.spaceLg,
  },
  logo: {
    marginBottom: theme.spacing.spaceLg,
  },
  headline: {
    ...theme.typography.headlineLg,
    color: theme.colors.textHeading,
    textAlign: 'center',
    marginBottom: theme.spacing.gutterSm,
  },
  intro: {
    ...theme.typography.bodyMd,
    fontSize: 15,
    lineHeight: 24,
    color: theme.colors.textBody,
    textAlign: 'center',
    maxWidth: 330,
  },
  cardList: {
    gap: theme.spacing.spaceMd,
  },
  permissionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.spaceMd,
    padding: theme.spacing.spaceMd,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surface,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.actionBlueTint,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
    paddingTop: 2,
    gap: 4,
  },
  cardTitle: {
    ...theme.typography.bodyLg,
    fontWeight: '600',
    color: theme.colors.textSubheading,
  },
  cardDescription: {
    ...theme.typography.bodyMd,
    color: theme.colors.textMuted,
  },
  warningBanner: {
    marginTop: theme.spacing.spaceMd,
    padding: theme.spacing.gutterSm,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.warningContainer,
    borderWidth: 1,
    borderColor: theme.colors.warning,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.spaceSm,
  },
  warningIcon: {
    marginTop: 2,
  },
  warningContent: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  warningTitle: {
    ...theme.typography.labelLg,
    color: theme.colors.textHeading,
  },
  warningMessage: {
    ...theme.typography.bodySm,
    color: theme.colors.textBody,
    lineHeight: 18,
  },
  encryptionBanner: {
    marginTop: theme.spacing.spaceMd,
  },
  bottomSection: {
    marginTop: theme.spacing.spaceLg,
    gap: theme.spacing.gutterSm,
  },
  footerLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.spaceSm,
    paddingTop: theme.spacing.spaceXs,
  },
  linkText: {
    ...theme.typography.labelMd,
    color: theme.colors.textOutline,
  },
  dot: {
    ...theme.typography.labelSm,
    color: theme.colors.borderVariant,
  },
});
