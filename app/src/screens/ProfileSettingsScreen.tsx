import { MaterialIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ScreenWrapper } from '../components/layout/ScreenWrapper';
import { Avatar } from '../components/ui/Avatar';
import { LogoutConfirmSheet } from '../components/ui/LogoutConfirmSheet';
import type { MainStackParamList } from '../navigation/types';
import {
  CallerIdBridge,
  type CallerIdStatus,
  DEFAULT_CALLER_ID_STATUS,
} from '../native/CallerIdBridge';
import { useAuthStore } from '../store/useAuthStore';
import { theme } from '../theme/theme';
import {
  getCallerIdBannerCopy,
  isCallerIdSetupComplete,
  openDevicePermissionSettings,
  routeNextCallerIdPermission,
} from '../utils/callerIdPermissions';
import { formatUserProfileShareMessage, shareTextContent } from '../utils/linking';

type Props = NativeStackScreenProps<MainStackParamList, 'ProfileSettings'>;

export const ProfileSettingsScreen: React.FC<Props> = ({ navigation }) => {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const [isLogoutSheetOpen, setIsLogoutSheetOpen] = useState(false);
  const [callerIdStatus, setCallerIdStatus] = useState<CallerIdStatus>(
    DEFAULT_CALLER_ID_STATUS
  );

  const refreshCallerIdStatus = useCallback(async () => {
    const status = await CallerIdBridge.getStatus();
    setCallerIdStatus(status);
  }, []);

  useEffect(() => {
    void refreshCallerIdStatus();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void refreshCallerIdStatus();
      }
    });
    return () => {
      sub.remove();
    };
  }, [refreshCallerIdStatus]);

  const handleConfigureCallerId = useCallback(async () => {
    const updatedStatus = await routeNextCallerIdPermission(callerIdStatus);
    setCallerIdStatus(updatedStatus);
  }, [callerIdStatus]);

  const isCallerIdReady = isCallerIdSetupComplete(callerIdStatus);
  const callerIdStepCopy = getCallerIdBannerCopy(callerIdStatus);

  const handleShareProfile = useCallback(() => {
    void shareTextContent(
      `${user.fullName} — Plamani Business Card`,
      formatUserProfileShareMessage(user)
    );
  }, [user]);

  const handleConfirmLogout = useCallback(async () => {
    setIsLogoutSheetOpen(false);
    await logout();
  }, [logout]);

  const shortCompany =
    user.companyName.replace(/\s+Manufacturing$/i, '').trim() || user.companyName;

  return (
    <ScreenWrapper backgroundColor={theme.colors.surfaceCard}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => navigation.goBack()}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
          >
            <MaterialIcons name="arrow-back" size={24} color={theme.colors.textPrimary} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share profile"
            onPress={handleShareProfile}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
          >
            <MaterialIcons name="share" size={22} color={theme.colors.textPrimary} />
          </Pressable>
        </View>

        <View style={styles.profileHero}>
          <Avatar
            name={user.fullName}
            imageUri={user.avatarUrl}
            size="xl"
            tone="secondary"
          />
          <Text style={styles.fullName}>{user.fullName}</Text>
          <Text style={styles.industryTag}>{user.industryTag}</Text>
        </View>

        <View style={styles.menuList}>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('EditProfile')}
            style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
          >
            <View style={styles.menuLeft}>
              <View style={styles.menuIconTile}>
                <MaterialIcons name="edit" size={20} color={theme.colors.textPrimary} />
              </View>
              <Text style={styles.menuTitle}>Edit Profile</Text>
            </View>
            <MaterialIcons name="chevron-right" size={20} color={theme.colors.textOutline} />
          </Pressable>

          {callerIdStatus.isSupported ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void handleConfigureCallerId()}
              style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
            >
              <View style={styles.menuLeft}>
                <View style={styles.menuIconTile}>
                  <MaterialIcons
                    name="perm-phone-msg"
                    size={20}
                    color={theme.colors.actionBlue}
                  />
                </View>
                <View style={styles.menuTitleCol}>
                  <Text style={styles.menuTitle}>Vendor Caller ID</Text>
                  <Text style={styles.menuSubtitle}>
                    {isCallerIdReady
                      ? callerIdStatus.platform === 'ios'
                        ? 'Call Directory active'
                        : 'Caller ID & Overlay active'
                      : callerIdStepCopy.description}
                  </Text>
                </View>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={theme.colors.textOutline} />
            </Pressable>
          ) : null}

          {callerIdStatus.isSupported && callerIdStatus.platform === 'android' ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                void openDevicePermissionSettings();
              }}
              style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
            >
              <View style={styles.menuLeft}>
                <View style={styles.menuIconTile}>
                  <MaterialIcons
                    name="battery-saver"
                    size={20}
                    color={theme.colors.actionBlue}
                  />
                </View>
                <View style={styles.menuTitleCol}>
                  <Text style={styles.menuTitle}>App Info & Battery Settings</Text>
                  <Text style={styles.menuSubtitle}>
                    {callerIdStatus.isIgnoringBatteryOptimizations
                      ? 'Unrestricted battery active'
                      : 'Allow unrestricted battery & background pop-ups'}
                  </Text>
                </View>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={theme.colors.textOutline} />
            </Pressable>
          ) : null}

          <View style={styles.logoutSection}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setIsLogoutSheetOpen(true)}
              style={({ pressed }) => [styles.logoutItem, pressed && styles.logoutPressed]}
            >
              <View style={styles.menuLeft}>
                <View style={styles.menuIconTile}>
                  <MaterialIcons name="logout" size={20} color={theme.colors.danger} />
                </View>
                <Text style={styles.logoutTitle}>Logout</Text>
              </View>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <LogoutConfirmSheet
        visible={isLogoutSheetOpen}
        companyLabel={shortCompany}
        onCancel={() => setIsLogoutSheetOpen(false)}
        onConfirmLogout={handleConfirmLogout}
      />
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing.margin,
    paddingBottom: theme.spacing.spaceXl,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.spaceMd,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  profileHero: {
    alignItems: 'center',
    paddingTop: theme.spacing.spaceMd,
    paddingBottom: theme.spacing.spaceXl,
  },
  fullName: {
    ...theme.typography.headlineMd,
    color: theme.colors.textPrimary,
    marginTop: theme.spacing.spaceMd,
  },
  industryTag: {
    ...theme.typography.labelLg,
    color: theme.colors.secondary,
    marginTop: theme.spacing.spaceXs,
  },
  menuList: {
    gap: theme.spacing.spaceSm,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.spaceMd,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surfaceSubtle,
  },
  menuItemPressed: {
    backgroundColor: theme.colors.surfaceElevated,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceMd,
    flex: 1,
    minWidth: 0,
  },
  menuIconTile: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.default,
    backgroundColor: theme.colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadows.level1,
  },
  menuTitle: {
    ...theme.typography.bodyLg,
    color: theme.colors.textPrimary,
  },
  menuTitleCol: {
    flex: 1,
    gap: 2,
  },
  menuSubtitle: {
    ...theme.typography.bodySm,
    color: theme.colors.textMuted,
  },
  logoutSection: {
    paddingTop: theme.spacing.spaceLg,
  },
  logoutItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.spaceMd,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.dangerContainerSoft,
  },
  logoutPressed: {
    backgroundColor: theme.colors.dangerContainer,
  },
  logoutTitle: {
    ...theme.typography.labelLg,
    color: theme.colors.danger,
  },
});
