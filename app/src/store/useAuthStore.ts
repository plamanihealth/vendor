import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

import { ApiError } from '../api/client';
import { clearAllDatabaseTables } from '../db/database';
import { hasPendingOutboxForEntity } from '../db/outboxRepo';
import { profileRepo } from '../db/profileRepo';
import type { UpdateUserProfileInput, User } from '../models/User';
import { CallerIdBridge } from '../native/CallerIdBridge';
import { authRepository } from '../repositories/AuthRepository';
import { SyncManager } from '../sync/SyncManager';
import { isCallerIdSetupComplete } from '../utils/callerIdPermissions';

const ONBOARDING_CONSENT_DONE_KEY = 'plamani_onboarding_consent_done';

const EMPTY_USER: User = {
  id: '',
  fullName: '',
  email: '',
  companyName: '',
  industryTag: '',
  phone: '',
  services: [],
};

interface AuthState {
  hasAcceptedConsent: boolean;
  needsPostSignInConsent: boolean;
  isAuthenticated: boolean;
  isHydratingSession: boolean;
  isLoadingAuth: boolean;
  idToken: string | null;
  user: User;
  acceptConsent: () => void;
  completePostSignInConsent: () => Promise<void>;
  hydrateSession: () => Promise<boolean>;
  refreshProfile: () => Promise<User | null>;
  setSyncedUser: (user: User) => void;
  loginWithGoogle: () => Promise<'success' | 'cancelled'>;
  logout: () => Promise<void>;
  updateProfile: (input: UpdateUserProfileInput) => Promise<User>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  hasAcceptedConsent: false,
  needsPostSignInConsent: false,
  isAuthenticated: false,
  isHydratingSession: true,
  isLoadingAuth: false,
  idToken: null,
  user: EMPTY_USER,

  acceptConsent: () => {
    set({ hasAcceptedConsent: true });
  },

  completePostSignInConsent: async () => {
    try {
      await SecureStore.setItemAsync(ONBOARDING_CONSENT_DONE_KEY, '1');
    } catch {
      // Non-fatal if SecureStore write fails; dismiss for current session anyway.
    }
    set({
      hasAcceptedConsent: true,
      needsPostSignInConsent: false,
    });
  },

  hydrateSession: async () => {
    set({ isHydratingSession: true });
    try {
      const session = await authRepository.restoreSession();
      if (!session) {
        set({
          isAuthenticated: false,
          isHydratingSession: false,
          idToken: null,
        });
        return false;
      }

      set({
        user: session.user,
        idToken: session.token,
        hasAcceptedConsent: true,
        needsPostSignInConsent: false,
        isAuthenticated: true,
        isHydratingSession: false,
      });
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await SyncManager.resetForLogout();
        await authRepository.signOut();
        await clearAllDatabaseTables();
        await CallerIdBridge.clearDirectory();
      }
      set({
        isAuthenticated: false,
        isHydratingSession: false,
        idToken: null,
        user: EMPTY_USER,
      });
      return false;
    }
  },

  setSyncedUser: (user) => {
    set({ user });
  },

  refreshProfile: async () => {
    try {
      const hasPendingProfile = await hasPendingOutboxForEntity('PROFILE');
      let latestUser: User | null = null;
      if (!hasPendingProfile) {
        try {
          latestUser = await authRepository.refreshProfileFromServer();
        } catch {
          latestUser = await profileRepo.getProfile();
        }
      } else {
        latestUser = await profileRepo.getProfile();
      }
      if (latestUser) {
        set({ user: latestUser });
      }
      return latestUser;
    } catch {
      return null;
    }
  },

  loginWithGoogle: async () => {
    set({ isLoadingAuth: true });
    try {
      const outcome = await authRepository.signInWithGoogle();
      if (outcome.status === 'cancelled') {
        set({ isLoadingAuth: false });
        return 'cancelled';
      }

      let showConsentAfterSignIn = false;
      try {
        const [doneFlag, callerStatus] = await Promise.all([
          SecureStore.getItemAsync(ONBOARDING_CONSENT_DONE_KEY),
          CallerIdBridge.getStatus(),
        ]);
        showConsentAfterSignIn =
          doneFlag !== '1' && !isCallerIdSetupComplete(callerStatus);
      } catch {
        showConsentAfterSignIn = true;
      }

      set({
        user: outcome.user,
        idToken: outcome.token,
        hasAcceptedConsent: !showConsentAfterSignIn,
        needsPostSignInConsent: showConsentAfterSignIn,
        isAuthenticated: true,
        isLoadingAuth: false,
      });
      return 'success';
    } catch (error) {
      set({ isLoadingAuth: false });
      throw error;
    }
  },

  logout: async () => {
    await SyncManager.resetForLogout();
    await authRepository.signOut();
    await clearAllDatabaseTables();
    await CallerIdBridge.clearDirectory();
    set({
      isAuthenticated: false,
      needsPostSignInConsent: false,
      idToken: null,
      user: EMPTY_USER,
    });
  },

  updateProfile: async (input) => {
    const updatedUser = await authRepository.updateUserProfile(get().user, input);
    set({ user: updatedUser });
    try {
      await SyncManager.flushOutbox({ bypassReachabilityCheck: true });
    } catch {
      // Offline edits stay safely queued in SQLite sync_outbox for retry.
    }
    const persisted = await profileRepo.getProfile();
    if (persisted) {
      set({ user: persisted });
      return persisted;
    }
    return get().user.id ? get().user : updatedUser;
  },
}));
