import { isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { EXTERNAL_LINKS } from '../config/site';
import { authRepository } from '../repositories/AuthRepository';
import { useAuthStore } from '../store/useAuthStore';
import {
  openDevicePermissionSettings,
  runOnboardingPermissionChain,
} from '../utils/callerIdPermissions';
import { openExternalUrl } from '../utils/linking';

export function useSplashTimer(onFinish: () => void, delayMs: number = 1800): void {
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    const timer = setTimeout(() => {
      onFinishRef.current();
    }, delayMs);
    return () => clearTimeout(timer);
  }, [delayMs]);
}

export interface PermissionErrorState {
  message: string;
  canAskAgain: boolean;
}

export interface ConsentControllerResult {
  isRequesting: boolean;
  permissionError: PermissionErrorState | null;
  handleAgreeAndContinue: () => Promise<void>;
  handleSkipForNow: () => void;
  handleOpenSettings: () => Promise<void>;
  handleOpenPrivacyInfo: (topic: 'privacy' | 'terms') => void;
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
      const outcome = await runOnboardingPermissionChain();

      if (!outcome.granted) {
        setPermissionError({
          message:
            outcome.errorMessage ??
            'Phone & Call Log permissions are required to recognize saved business contacts during calls and log call history.',
          canAskAgain: outcome.canAskAgain,
        });
        return;
      }

      acceptConsent();
      onProceed();
    } catch {
      setPermissionError({
        message:
          'Unable to verify Phone & Call Log permissions. Please grant permissions to continue or skip for now.',
        canAskAgain: true,
      });
    } finally {
      setIsRequesting(false);
    }
  }, [acceptConsent, isRequesting, onProceed]);

  const handleSkipForNow = useCallback(() => {
    if (isRequesting) {
      return;
    }
    acceptConsent();
    onProceed();
  }, [acceptConsent, isRequesting, onProceed]);

  const handleOpenSettings = useCallback(async () => {
    try {
      await openDevicePermissionSettings();
    } catch {
      Alert.alert(
        'Open Settings',
        'Please enable Phone, Call Logs, and Display over other apps permissions for Plamani in your device settings.'
      );
    }
  }, []);

  const handleOpenPrivacyInfo = useCallback((topic: 'privacy' | 'terms') => {
    const targetUrl =
      topic === 'terms' ? EXTERNAL_LINKS.terms : EXTERNAL_LINKS.privacy;
    void openExternalUrl(targetUrl).then((opened) => {
      if (opened) {
        return;
      }
      if (topic === 'terms') {
        Alert.alert(
          'Terms of Service',
          'Plamani Business Contacts terms apply to authorized accounts.'
        );
        return;
      }
      Alert.alert(
        'Privacy Policy & Data Handling',
        'Phone and Call Log permissions are used solely to show Caller ID for saved Plamani contacts and log calls matching those contacts. Your data is encrypted in transit (HTTPS) and never sold or shared.'
      );
    });
  }, []);

  return {
    isRequesting,
    permissionError,
    handleAgreeAndContinue,
    handleSkipForNow,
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
    const targetUrl =
      section === 'terms' ? EXTERNAL_LINKS.terms : EXTERNAL_LINKS.privacy;
    void openExternalUrl(targetUrl).then((opened) => {
      if (opened) {
        return;
      }
      if (section === 'terms') {
        Alert.alert(
          'Terms of Service',
          'Plamani Business Contacts terms apply to authorized accounts.'
        );
        return;
      }
      Alert.alert(
        'Privacy Policy',
        'Your Plamani business contact list is encrypted in transit (HTTPS) and never sold or shared.'
      );
    });
  }, []);

  return {
    isSigningIn,
    authError,
    handleGoogleSignIn,
    handleOpenLegal,
  };
}
