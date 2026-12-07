import { isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import * as Contacts from 'expo-contacts';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, PermissionsAndroid, Platform } from 'react-native';

import { authRepository } from '../repositories/AuthRepository';
import { useAuthStore } from '../store/useAuthStore';

export function useSplashTimer(onFinish: () => void, delayMs: number = 1800): void {
  useEffect(() => {
    const timer = setTimeout(() => {
      onFinish();
    }, delayMs);
    return () => clearTimeout(timer);
  }, [onFinish, delayMs]);
}

export interface PermissionErrorState {
  message: string;
  canAskAgain: boolean;
}

export interface ConsentControllerResult {
  isRequesting: boolean;
  permissionError: PermissionErrorState | null;
  handleAgreeAndContinue: () => Promise<void>;
  handleOpenSettings: () => Promise<void>;
  handleOpenPrivacyInfo: (topic: 'privacy' | 'data') => void;
}

interface PhonePermissionCheckResult {
  granted: boolean;
  canAskAgain: boolean;
}

async function requestPhonePermissions(): Promise<PhonePermissionCheckResult> {
  if (Platform.OS !== 'android') {
    return { granted: true, canAskAgain: true };
  }

  const results = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE,
    PermissionsAndroid.PERMISSIONS.READ_CALL_LOG,
  ]);

  const phoneStateResult = results[PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE];
  const callLogResult = results[PermissionsAndroid.PERMISSIONS.READ_CALL_LOG];

  const granted =
    phoneStateResult === PermissionsAndroid.RESULTS.GRANTED &&
    callLogResult === PermissionsAndroid.RESULTS.GRANTED;

  const canAskAgain =
    phoneStateResult !== PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN &&
    callLogResult !== PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;

  return { granted, canAskAgain };
}

export function useConsentController(onProceed: () => void): ConsentControllerResult {
  const acceptConsent = useAuthStore((state) => state.acceptConsent);
  const [isRequesting, setIsRequesting] = useState(false);
  const [permissionError, setPermissionError] = useState<PermissionErrorState | null>(null);

  const handleAgreeAndContinue = useCallback(async () => {
    if (isRequesting) {
      return;
    }

    setIsRequesting(true);
    setPermissionError(null);

    try {
      const contactsResponse = await Contacts.requestPermissionsAsync();
      const phoneResponse = await requestPhonePermissions();

      const contactsGranted = contactsResponse.status === 'granted';
      const allGranted = contactsGranted && phoneResponse.granted;

      if (!allGranted) {
        const canAskAgain =
          contactsResponse.canAskAgain !== false && phoneResponse.canAskAgain;

        setPermissionError({
          message:
            'Contacts & Phone permissions are required to identify incoming vendor calls and sync your B2B directory.',
          canAskAgain,
        });
        return;
      }

      acceptConsent();
      onProceed();
    } catch {
      setPermissionError({
        message:
          'Unable to verify Contacts & Phone permissions. Please grant permissions to continue.',
        canAskAgain: true,
      });
    } finally {
      setIsRequesting(false);
    }
  }, [acceptConsent, isRequesting, onProceed]);

  const handleOpenSettings = useCallback(async () => {
    try {
      await Linking.openSettings();
    } catch {
      Alert.alert(
        'Open Settings',
        'Please enable Contacts and Phone permissions for Plamani in your device settings.'
      );
    }
  }, []);

  const handleOpenPrivacyInfo = useCallback((topic: 'privacy' | 'data') => {
    if (topic === 'privacy') {
      Alert.alert(
        'Plamani Privacy Policy',
        'Your B2B vendor contacts, memory tags, and call notes stay strictly private to your organization and are protected with 256-bit encryption.'
      );
      return;
    }
    Alert.alert(
      'How Plamani Handles Data',
      'Contacts and phone permissions are used solely to identify incoming vendor calls and keep your vendor directory synced across devices.'
    );
  }, []);

  return {
    isRequesting,
    permissionError,
    handleAgreeAndContinue,
    handleOpenSettings,
    handleOpenPrivacyInfo,
  };
}

export interface WelcomeAuthControllerResult {
  isSigningIn: boolean;
  authError: string | null;
  handleGoogleSignIn: () => Promise<void>;
  handleOpenLegal: (section: 'terms' | 'privacy') => void;
}

export function useWelcomeAuthController(): WelcomeAuthControllerResult {
  const loginWithGoogle = useAuthStore((state) => state.loginWithGoogle);
  const isSigningIn = useAuthStore((state) => state.isLoadingAuth);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    try {
      authRepository.configureGoogleSignIn();
    } catch (error: unknown) {
      setAuthError(
        error instanceof Error
          ? error.message
          : 'Google Sign-In configuration error.'
      );
    }
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    if (isSigningIn) {
      return;
    }

    setAuthError(null);

    try {
      const result = await loginWithGoogle();
      if (result === 'cancelled') {
        setAuthError('Google Sign-In was cancelled. Sign in to access your directory.');
      }
    } catch (error: unknown) {
      if (isErrorWithCode(error)) {
        if (error.code === statusCodes.SIGN_IN_CANCELLED) {
          setAuthError('Google Sign-In was cancelled. Sign in to access your directory.');
          return;
        }
        if (error.code === statusCodes.IN_PROGRESS) {
          return;
        }
        if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
          setAuthError('Google Play Services is unavailable or outdated on this device.');
          return;
        }
      }

      const message =
        error instanceof Error
          ? error.message
          : 'Google Sign-In failed. Please try again.';
      setAuthError(message);
    }
  }, [isSigningIn, loginWithGoogle]);

  const handleOpenLegal = useCallback((section: 'terms' | 'privacy') => {
    if (section === 'terms') {
      Alert.alert(
        'Terms of Service',
        'Plamani Enterprise B2B Directory terms apply to authorized workspace accounts.'
      );
      return;
    }
    Alert.alert(
      'Privacy Policy',
      'Plamani uses enterprise-grade 256-bit AES encryption. Your vendor list is never sold or shared.'
    );
  }, []);

  return {
    isSigningIn,
    authError,
    handleGoogleSignIn,
    handleOpenLegal,
  };
}
