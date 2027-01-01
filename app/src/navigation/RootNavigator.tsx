import {
  DefaultTheme,
  type LinkingOptions,
  NavigationContainer,
} from '@react-navigation/native';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { PlamaniLogo } from '../components/ui/PlamaniLogo';
import { ConsentPermissionScreen } from '../screens/ConsentPermissionScreen';
import { useAuthStore } from '../store/useAuthStore';
import { useVendorStore } from '../store/useVendorStore';
import { SyncManager } from '../sync/SyncManager';
import { theme } from '../theme/theme';
import { AuthStack } from './AuthStack';
import { MainStack } from './MainStack';
import type { MainStackParamList } from './types';

const mainLinking: LinkingOptions<MainStackParamList> = {
  prefixes: ['plamani://'],
  config: {
    initialRouteName: 'HomeDashboard',
    screens: {
      HomeDashboard: '',
      VendorDetails: 'vendor/:vendorId',
      ProfileSettings: 'profile',
      EditProfile: 'profile/edit',
    },
  },
};

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: theme.colors.surfaceCard,
    card: theme.colors.surfaceCard,
    text: theme.colors.textPrimary,
    primary: theme.colors.actionBlue,
    border: theme.colors.border,
  },
};

export const RootNavigator: React.FC = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const needsPostSignInConsent = useAuthStore(
    (state) => state.needsPostSignInConsent
  );
  const isHydratingSession = useAuthStore((state) => state.isHydratingSession);
  const hydrateSession = useAuthStore((state) => state.hydrateSession);
  const setSyncedUser = useAuthStore((state) => state.setSyncedUser);
  const logout = useAuthStore((state) => state.logout);

  const hydrateFromDatabase = useVendorStore((state) => state.hydrateFromDatabase);
  const setSyncStatus = useVendorStore((state) => state.setSyncStatus);
  const setPendingSyncCount = useVendorStore((state) => state.setPendingSyncCount);
  const setInitialSyncMessage = useVendorStore(
    (state) => state.setInitialSyncMessage
  );
  const resetVendorStore = useVendorStore((state) => state.resetStore);

  useEffect(() => {
    void hydrateSession();
  }, [hydrateSession]);

  useEffect(() => {
    if (isHydratingSession) {
      return;
    }
    if (!isAuthenticated) {
      SyncManager.stopListeners();
      resetVendorStore();
      return;
    }

    let isCancelled = false;

    const bootstrapSyncedData = async (): Promise<void> => {
      await hydrateFromDatabase();
      if (isCancelled) {
        return;
      }

      SyncManager.startListeners({
        onProfileSynced: setSyncedUser,
        onDataSynced: async () => {
          await hydrateFromDatabase();
        },
        onPendingCountChanged: setPendingSyncCount,
        onSyncStateChanged: (syncing) => {
          setSyncStatus(syncing);
        },
        onInitialSyncProgress: setInitialSyncMessage,
        onUnauthorized: logout,
      });

      await SyncManager.pullAll();
    };

    void bootstrapSyncedData();

    return () => {
      isCancelled = true;
      SyncManager.stopListeners();
    };
  }, [
    hydrateFromDatabase,
    isAuthenticated,
    isHydratingSession,
    logout,
    resetVendorStore,
    setInitialSyncMessage,
    setPendingSyncCount,
    setSyncStatus,
    setSyncedUser,
  ]);

  if (isHydratingSession) {
    return (
      <View style={styles.splashLoader}>
        <PlamaniLogo size={64} />
        <ActivityIndicator
          size="small"
          color={theme.colors.actionBlue}
          style={styles.spinner}
        />
      </View>
    );
  }

  return (
    <NavigationContainer
      theme={navigationTheme}
      linking={isAuthenticated ? mainLinking : undefined}
    >
      {isAuthenticated ? (
        needsPostSignInConsent ? (
          <ConsentPermissionScreen />
        ) : (
          <MainStack />
        )
      ) : (
        <AuthStack />
      )}
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  splashLoader: {
    flex: 1,
    backgroundColor: theme.colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.spaceMd,
  },
  spinner: {
    marginTop: theme.spacing.spaceXs,
  },
});
