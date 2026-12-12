import { GoogleSignin } from '@react-native-google-signin/google-signin';

import {
  clearAuthToken,
  getAuthToken,
  getMe,
  postGoogleAuth,
  saveAuthToken,
} from '../api/client';
import { appConfig } from '../config/env';
import { clearAllDatabaseTables } from '../db/database';
import { mapApiUserToUser, profileRepo } from '../db/profileRepo';
import type { UpdateUserProfileInput, User } from '../models/User';
import { CallerIdBridge } from '../native/CallerIdBridge';
import { SyncManager } from '../sync/SyncManager';

export type GoogleSignInOutcome =
  | { status: 'success'; user: User; token: string }
  | { status: 'cancelled' };

export interface IAuthRepository {
  configureGoogleSignIn(): void;
  signInWithGoogle(): Promise<GoogleSignInOutcome>;
  restoreSession(): Promise<{ user: User; token: string } | null>;
  refreshProfileFromServer(): Promise<User>;
  updateUserProfile(currentUser: User, input: UpdateUserProfileInput): Promise<User>;
  signOut(): Promise<void>;
}

let isConfigured = false;

class NativeGoogleAuthRepository implements IAuthRepository {
  configureGoogleSignIn(): void {
    if (isConfigured) {
      return;
    }

    if (!appConfig.googleWebClientId) {
      throw new Error(
        'Missing Google Web Client ID configuration. Check EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID.'
      );
    }

    GoogleSignin.configure({
      webClientId: appConfig.googleWebClientId,
      iosClientId: appConfig.googleIosClientId || undefined,
      offlineAccess: false,
    });
    isConfigured = true;
  }

  async signInWithGoogle(): Promise<GoogleSignInOutcome> {
    this.configureGoogleSignIn();

    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();

    if (response.type !== 'success') {
      return { status: 'cancelled' };
    }

    const { idToken } = response.data;
    if (!idToken) {
      throw new Error(
        'Google Sign-In did not return an ID token. Check Google Web Client ID configuration.'
      );
    }

    const authResponse = await postGoogleAuth(idToken);
    const jwt = authResponse.token;
    const syncedUser = mapApiUserToUser(authResponse.user);

    await SyncManager.resetForLogout();
    const existingProfile = await profileRepo.getProfile();
    if (!existingProfile || existingProfile.id !== syncedUser.id) {
      await clearAllDatabaseTables();
      await CallerIdBridge.clearDirectory();
    }

    await saveAuthToken(jwt);
    await profileRepo.upsertSyncedProfile(syncedUser);

    return {
      status: 'success',
      user: syncedUser,
      token: jwt,
    };
  }

  async restoreSession(): Promise<{ user: User; token: string } | null> {
    const token = await getAuthToken();
    if (!token) {
      return null;
    }

    const localProfile = await profileRepo.getProfile();
    if (localProfile) {
      return { user: localProfile, token };
    }

    const meResponse = await getMe();
    const serverUser = mapApiUserToUser(meResponse.user);
    await profileRepo.upsertSyncedProfile(serverUser);
    return { user: serverUser, token };
  }

  async refreshProfileFromServer(): Promise<User> {
    const meResponse = await getMe();
    const serverUser = mapApiUserToUser(meResponse.user);
    return profileRepo.upsertSyncedProfile(serverUser);
  }

  async updateUserProfile(currentUser: User, input: UpdateUserProfileInput): Promise<User> {
    return profileRepo.updateProfileLocally(currentUser, input);
  }

  async signOut(): Promise<void> {
    try {
      this.configureGoogleSignIn();
      await GoogleSignin.signOut();
    } catch {
      // Safe fallback if native session is already cleared or running in dev mode.
    }
    await clearAuthToken();
  }
}

export const authRepository: IAuthRepository = new NativeGoogleAuthRepository();
