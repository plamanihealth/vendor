import * as Contacts from 'expo-contacts';
import { Linking, PermissionsAndroid, Platform } from 'react-native';

import { CallerIdBridge, type CallerIdStatus } from '../native/CallerIdBridge';

export type MissingPermissionStep =
  | 'runtime'
  | 'role'
  | 'overlay'
  | 'ios_directory'
  | 'complete';

export interface CallerIdBannerCopy {
  visible: boolean;
  nextStep: MissingPermissionStep;
  title: string;
  description: string;
  actionLabel: string;
}

export interface OnboardingPermissionOutcome {
  granted: boolean;
  canAskAgain: boolean;
  errorMessage?: string;
}

export function isCallerIdSetupComplete(status: CallerIdStatus): boolean {
  if (!status.isSupported) {
    return true;
  }
  if (status.platform === 'ios') {
    return status.callDirectoryEnabled;
  }
  if (status.platform === 'android') {
    const roleOk = !status.isCallScreeningRoleSupported || status.hasCallScreeningRole;
    return (
      status.hasContactsPermission &&
      status.hasPhonePermissions &&
      status.hasOverlayPermission &&
      roleOk
    );
  }
  return true;
}

export function getNextMissingPermissionStep(
  status: CallerIdStatus
): MissingPermissionStep {
  if (!status.isSupported) {
    return 'complete';
  }
  if (status.platform === 'ios') {
    return status.callDirectoryEnabled ? 'complete' : 'ios_directory';
  }
  if (status.platform !== 'android') {
    return 'complete';
  }
  if (!status.hasContactsPermission || !status.hasPhonePermissions) {
    return 'runtime';
  }
  if (status.isCallScreeningRoleSupported && !status.hasCallScreeningRole) {
    return 'role';
  }
  if (!status.hasOverlayPermission) {
    return 'overlay';
  }
  return 'complete';
}

export function getCallerIdBannerCopy(status: CallerIdStatus): CallerIdBannerCopy {
  const nextStep = getNextMissingPermissionStep(status);
  if (nextStep === 'complete') {
    return {
      visible: false,
      nextStep,
      title: '',
      description: '',
      actionLabel: '',
    };
  }

  switch (nextStep) {
    case 'ios_directory':
      return {
        visible: true,
        nextStep,
        title: 'Enable Vendor Caller ID',
        description:
          'Open Settings → Phone → Call Blocking & Identification and turn on Plamani.',
        actionLabel: 'Allow Caller ID',
      };
    case 'runtime':
      return {
        visible: true,
        nextStep,
        title: 'Enable Vendor Caller ID',
        description: !status.hasContactsPermission
          ? 'Allow Contacts, Phone, and Call Log permissions to merge saved contacts and identify vendor calls.'
          : 'Allow Phone & Call Log access so Plamani detects incoming & outgoing calls even when closed.',
        actionLabel: 'Allow Caller ID',
      };
    case 'role':
      return {
        visible: true,
        nextStep,
        title: 'Enable Vendor Caller ID',
        description:
          'Set Plamani as your Caller ID & Spam app to identify unknown vendor calls immediately.',
        actionLabel: 'Allow Caller ID',
      };
    case 'overlay':
      return {
        visible: true,
        nextStep,
        title: 'Enable Vendor Caller ID',
        description:
          'Allow "Display over other apps" so vendor details and last call notes pop up during rings.',
        actionLabel: 'Allow Caller ID',
      };
  }
}

async function requestRuntimePermissionsUnified(): Promise<{
  granted: boolean;
  canAskAgain: boolean;
}> {
  if (Platform.OS !== 'android') {
    const contacts = await Contacts.requestPermissionsAsync();
    return {
      granted: contacts.status === 'granted',
      canAskAgain: contacts.canAskAgain !== false,
    };
  }

  const status = await CallerIdBridge.getStatus();
  if (status.isSupported) {
    const nativeRes = await CallerIdBridge.requestRuntimePermissions();
    if (nativeRes.granted || !nativeRes.canAskAgain) {
      return {
        granted: nativeRes.granted,
        canAskAgain: nativeRes.canAskAgain,
      };
    }
    return {
      granted: nativeRes.granted,
      canAskAgain: nativeRes.canAskAgain,
    };
  }

  // Fallback for Expo Go / environments without CallerIdModule linked
  const contacts = await Contacts.requestPermissionsAsync();
  const results = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE,
    PermissionsAndroid.PERMISSIONS.READ_CALL_LOG,
  ]);
  const phoneOk =
    results[PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE] ===
      PermissionsAndroid.RESULTS.GRANTED &&
    results[PermissionsAndroid.PERMISSIONS.READ_CALL_LOG] ===
      PermissionsAndroid.RESULTS.GRANTED;
  const canAskAgain =
    contacts.canAskAgain !== false &&
    results[PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE] !==
      PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN &&
    results[PermissionsAndroid.PERMISSIONS.READ_CALL_LOG] !==
      PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;
  return {
    granted: contacts.status === 'granted' && phoneOk,
    canAskAgain,
  };
}

export async function routeNextCallerIdPermission(
  status: CallerIdStatus
): Promise<CallerIdStatus> {
  const nextStep = getNextMissingPermissionStep(status);
  if (nextStep === 'ios_directory') {
    await CallerIdBridge.openCallDirectorySettings();
  } else if (nextStep === 'runtime') {
    const result = await requestRuntimePermissionsUnified();
    if (!result.granted && !result.canAskAgain) {
      const opened = await CallerIdBridge.openAppSettings();
      if (!opened) {
        await Linking.openSettings();
      }
    }
  } else if (nextStep === 'role') {
    await CallerIdBridge.requestCallScreeningRole();
  } else if (nextStep === 'overlay') {
    await CallerIdBridge.requestOverlayPermission();
  }
  return CallerIdBridge.getStatus();
}

export async function runOnboardingPermissionChain(): Promise<OnboardingPermissionOutcome> {
  const runtimeResult = await requestRuntimePermissionsUnified();
  if (!runtimeResult.granted) {
    return {
      granted: false,
      canAskAgain: runtimeResult.canAskAgain,
      errorMessage:
        'Contacts, Phone, and Call Log permissions are required to identify vendor calls and sync call history.',
    };
  }

  if (Platform.OS === 'android') {
    let status = await CallerIdBridge.getStatus();

    if (status.isCallScreeningRoleSupported && !status.hasCallScreeningRole) {
      await CallerIdBridge.requestCallScreeningRole();
      status = await CallerIdBridge.getStatus();
    }

    if (status.isSupported && !status.hasOverlayPermission) {
      await CallerIdBridge.requestOverlayPermission();
    }
  }

  return {
    granted: true,
    canAskAgain: true,
  };
}

export async function openDevicePermissionSettings(): Promise<void> {
  const openedNative =
    Platform.OS === 'android' ? await CallerIdBridge.openAppSettings() : false;
  if (!openedNative) {
    await Linking.openSettings();
  }
}
