import { MaterialIcons } from '@expo/vector-icons';
import React, { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenWrapper } from '../components/layout/ScreenWrapper';
import { AppButton } from '../components/ui/AppButton';
import { PlamaniLogo } from '../components/ui/PlamaniLogo';
import { useConsentController } from '../controllers/useOnboardingFlow';
import { useAuthStore } from '../store/useAuthStore';
import { theme } from '../theme/theme';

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
      'Android labels Phone state access as "make and manage phone calls"—used only to detect calls (Plamani only places calls when you tap Call) and log history for saved contacts.',
  },
  {
    id: 'caller-id-role',
    icon: 'verified-user',
    title: 'Caller ID & Spam App',
    description:
      'Matches calls against your saved Plamani business contacts even when the app is closed—not for spam blocking or unknown callers.',
  },
  {
    id: 'overlay-popup',
    icon: 'layers',
    title: 'Display Over Other Apps (Optional)',
    description:
      'Optional floating caller card showing memory tags and your latest note during calls with saved contacts.',
  },
  {
    id: 'backup-notifications',
    icon: 'notifications-none',
    title: 'Notifications (Optional)',
    description:
      'Used only for backup Caller ID notifications during calls when the floating card is turned off.',
  },
];

export const ConsentPermissionScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const completePostSignInConsent = useAuthStore(
    (state) => state.completePostSignInConsent
  );

  const handleProceed = useCallback(() => {
    void completePostSignInConsent();
  }, [completePostSignInConsent]);

  const {
    isRequesting,
    permissionError,
    handleAgreeAndContinue,
    handleSkipForNow,
    handleOpenSettings,
    handleOpenPrivacyInfo,
  } = useConsentController(handleProceed);

  return (
    <ScreenWrapper backgroundColor={theme.colors.surfaceCard} edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(theme.spacing.spaceXl, insets.bottom + theme.spacing.spaceLg) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topSection}>
          <View style={styles.heroHeader}>
            <PlamaniLogo size={72} style={styles.logo} />
            <Text style={styles.headline}>Caller ID &amp; Call Log Access</Text>
            <Text style={styles.intro}>
              Choose how Plamani identifies your saved business contacts during calls:
            </Text>
          </View>

          <View style={styles.cardList}>
            {PERMISSION_ITEMS.map((item) => (
              <View key={item.id} style={styles.permissionCard}>
                <View style={styles.iconCircle}>
                  <MaterialIcons
                    name={item.icon}
                    size={22}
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

          <View style={styles.privacyNoteBanner}>
            <MaterialIcons
              name="lock"
              size={16}
              color={theme.colors.actionBlue}
              style={styles.privacyNoteIcon}
            />
            <Text style={styles.privacyNoteText}>
              Calls are matched only against contacts you save in Plamani. Only call logs and notes for saved contacts are stored and synced to your private account.
            </Text>
          </View>
        </View>

        <View style={styles.bottomSection}>
          <AppButton
            label={permissionError ? 'Grant Permissions' : 'Agree & Continue'}
            variant="primary"
            height={54}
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

          <AppButton
            label="Skip for now"
            variant="ghost"
            height={44}
            disabled={isRequesting}
            onPress={handleSkipForNow}
          />

          {permissionError && !permissionError.canAskAgain ? (
            <AppButton
              label="Open Settings"
              variant="outline"
              height={46}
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
              <Text style={styles.linkText}>Privacy Policy &amp; Data Handling</Text>
            </Pressable>
            <Text style={styles.dot}>•</Text>
            <Pressable onPress={() => handleOpenPrivacyInfo('terms')}>
              <Text style={styles.linkText}>Terms of Service</Text>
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
    paddingTop: theme.spacing.spaceSm,
    paddingBottom: theme.spacing.spaceMd,
  },
  logo: {
    marginBottom: theme.spacing.spaceMd,
  },
  headline: {
    ...theme.typography.headlineLg,
    color: theme.colors.textHeading,
    textAlign: 'center',
    marginBottom: theme.spacing.gutterSm,
  },
  intro: {
    ...theme.typography.bodyMd,
    fontSize: 14,
    lineHeight: 20,
    color: theme.colors.textBody,
    textAlign: 'center',
    maxWidth: 330,
  },
  cardList: {
    gap: theme.spacing.gutterSm,
  },
  permissionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.gutterSm,
    padding: 14,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surface,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.actionBlueTint,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
    paddingTop: 1,
    gap: 2,
  },
  cardTitle: {
    ...theme.typography.bodyMd,
    fontWeight: '700',
    color: theme.colors.textSubheading,
  },
  cardDescription: {
    ...theme.typography.bodySm,
    lineHeight: 18,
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
  privacyNoteBanner: {
    marginTop: theme.spacing.spaceMd,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.spaceSm,
    paddingHorizontal: theme.spacing.gutterSm,
    paddingVertical: 10,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.neutralCanvas,
  },
  privacyNoteIcon: {
    marginTop: 2,
    flexShrink: 0,
  },
  privacyNoteText: {
    flex: 1,
    ...theme.typography.labelSm,
    lineHeight: 17,
    color: theme.colors.textBody,
  },
  bottomSection: {
    marginTop: theme.spacing.spaceMd,
    gap: theme.spacing.spaceSm,
  },
  footerLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.spaceSm,
    paddingTop: theme.spacing.spaceXs,
  },
  linkText: {
    ...theme.typography.labelMd,
    color: theme.colors.textSecondary,
    textDecorationLine: 'underline',
  },
  dot: {
    ...theme.typography.labelSm,
    color: theme.colors.borderVariant,
  },
});
