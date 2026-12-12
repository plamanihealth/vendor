import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';
import type { CallDirection } from '../models/CallLog';
import { vendorRepo, type CallerDirectoryEntry } from '../db/vendorRepo';
import { getDeviceContactIndex } from '../utils/contactMerge';

let directoryEpoch = 0;
let activeSyncDirectoryPromise: Promise<boolean> | null = null;
let pendingSyncDirectoryAgain = false;
let pendingSyncDirectoryEntries: CallerDirectoryEntry[] | undefined;

export interface CallerIdStatus {
  platform: 'android' | 'ios' | 'other';
  isSupported: boolean;
  apiLevel: number;
  isCallScreeningRoleSupported: boolean;
  isIgnoringBatteryOptimizations: boolean;
  hasContactsPermission: boolean;
  hasCallScreeningRole: boolean;
  hasOverlayPermission: boolean;
  hasPhonePermissions: boolean;
  callDirectoryEnabled: boolean;
}

export const DEFAULT_CALLER_ID_STATUS: CallerIdStatus = {
  platform: 'other',
  isSupported: false,
  apiLevel: 0,
  isCallScreeningRoleSupported: false,
  isIgnoringBatteryOptimizations: true,
  hasContactsPermission: false,
  hasCallScreeningRole: false,
  hasOverlayPermission: false,
  hasPhonePermissions: false,
  callDirectoryEnabled: false,
};

export interface RuntimePermissionsResult {
  granted: boolean;
  hasContactsPermission: boolean;
  hasPhonePermissions: boolean;
  canAskAgain: boolean;
}

export interface CompletedVendorCall {
  osCallKey: string;
  vendorId: string;
  phoneInt64: string;
  direction: CallDirection;
  durationSeconds: number;
  calledAt: string;
}

interface NativeCallerIdModule {
  getStatus: () => Promise<{
    apiLevel?: number;
    isCallScreeningRoleSupported?: boolean;
    isIgnoringBatteryOptimizations?: boolean;
    hasContactsPermission?: boolean;
    hasCallScreeningRole?: boolean;
    hasOverlayPermission?: boolean;
    hasPhonePermissions?: boolean;
    callDirectoryEnabled?: boolean;
  }>;
  requestRuntimePermissions?: () => Promise<{
    granted?: boolean;
    hasContactsPermission?: boolean;
    hasPhonePermissions?: boolean;
    canAskAgain?: boolean;
  }>;
  requestCallScreeningRole?: () => Promise<boolean>;
  requestOverlayPermission?: () => Promise<boolean>;
  requestPhonePermissions?: () => Promise<boolean>;
  openAppSettings?: () => Promise<boolean>;
  openCallDirectorySettings?: () => Promise<boolean>;
  syncDirectory?: (entriesJson: string) => Promise<boolean>;
  clearDirectory?: () => Promise<boolean>;
  consumeCompletedCalls?: () => Promise<string>;
  placeDirectCall?: (phoneNumber: string) => Promise<boolean>;
}

function getNativeModule(): NativeCallerIdModule | null {
  const mod = NativeModules.CallerIdModule as NativeCallerIdModule | undefined;
  return mod ?? null;
}

const VALID_DIRECTIONS: ReadonlyArray<CallDirection> = [
  'incoming',
  'outgoing',
  'missed',
];

function parseCompletedCalls(rawJson: string): CompletedVendorCall[] {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const result: CompletedVendorCall[] = [];
    for (const item of parsed) {
      if (typeof item !== 'object' || item === null) {
        continue;
      }
      const record = item as Record<string, unknown>;
      const osCallKey = typeof record.osCallKey === 'string' ? record.osCallKey : '';
      const vendorId = typeof record.vendorId === 'string' ? record.vendorId : '';
      const phoneInt64 =
        typeof record.phoneInt64 === 'string'
          ? record.phoneInt64
          : typeof record.phoneInt64 === 'number'
            ? String(record.phoneInt64)
            : '';
      const rawDirection =
        typeof record.direction === 'string' ? record.direction : 'incoming';
      const direction: CallDirection = VALID_DIRECTIONS.includes(
        rawDirection as CallDirection
      )
        ? (rawDirection as CallDirection)
        : 'incoming';
      const durationSeconds =
        typeof record.durationSeconds === 'number' &&
        Number.isFinite(record.durationSeconds)
          ? Math.max(0, Math.round(record.durationSeconds))
          : 0;
      const calledAt =
        typeof record.calledAt === 'string' && record.calledAt.length > 0
          ? record.calledAt
          : new Date().toISOString();

      if (osCallKey && vendorId) {
        result.push({
          osCallKey,
          vendorId,
          phoneInt64,
          direction,
          durationSeconds,
          calledAt,
        });
      }
    }
    return result;
  } catch {
    return [];
  }
}

export const CallerIdBridge = {
  async getStatus(): Promise<CallerIdStatus> {
    const mod = getNativeModule();
    if (Platform.OS === 'android') {
      if (!mod) {
        return {
          ...DEFAULT_CALLER_ID_STATUS,
          platform: 'android',
        };
      }
      try {
        const status = await mod.getStatus();
        const apiLevel = typeof status.apiLevel === 'number' ? status.apiLevel : 0;
        const isRoleSupported =
          typeof status.isCallScreeningRoleSupported === 'boolean'
            ? status.isCallScreeningRoleSupported
            : apiLevel >= 29;
        return {
          platform: 'android',
          isSupported: true,
          apiLevel,
          isCallScreeningRoleSupported: isRoleSupported,
          isIgnoringBatteryOptimizations:
            status.isIgnoringBatteryOptimizations !== false,
          hasContactsPermission: Boolean(status.hasContactsPermission),
          hasCallScreeningRole: Boolean(status.hasCallScreeningRole),
          hasOverlayPermission: Boolean(status.hasOverlayPermission),
          hasPhonePermissions: Boolean(status.hasPhonePermissions),
          callDirectoryEnabled: false,
        };
      } catch {
        return {
          ...DEFAULT_CALLER_ID_STATUS,
          platform: 'android',
        };
      }
    }

    if (Platform.OS === 'ios') {
      if (!mod) {
        return {
          ...DEFAULT_CALLER_ID_STATUS,
          platform: 'ios',
          hasContactsPermission: true,
          hasPhonePermissions: true,
        };
      }
      try {
        const status = await mod.getStatus();
        return {
          ...DEFAULT_CALLER_ID_STATUS,
          platform: 'ios',
          isSupported: true,
          hasContactsPermission: true,
          hasPhonePermissions: true,
          callDirectoryEnabled: Boolean(status.callDirectoryEnabled),
        };
      } catch {
        return {
          ...DEFAULT_CALLER_ID_STATUS,
          platform: 'ios',
          hasContactsPermission: true,
          hasPhonePermissions: true,
        };
      }
    }

    return { ...DEFAULT_CALLER_ID_STATUS };
  },

  async requestRuntimePermissions(): Promise<RuntimePermissionsResult> {
    const mod = getNativeModule();
    if (Platform.OS !== 'android' || !mod?.requestRuntimePermissions) {
      return {
        granted: false,
        hasContactsPermission: false,
        hasPhonePermissions: false,
        canAskAgain: true,
      };
    }
    try {
      const res = await mod.requestRuntimePermissions();
      return {
        granted: Boolean(res.granted),
        hasContactsPermission: Boolean(res.hasContactsPermission),
        hasPhonePermissions: Boolean(res.hasPhonePermissions),
        canAskAgain: res.canAskAgain !== false,
      };
    } catch {
      return {
        granted: false,
        hasContactsPermission: false,
        hasPhonePermissions: false,
        canAskAgain: true,
      };
    }
  },

  async openAppSettings(): Promise<boolean> {
    const mod = getNativeModule();
    if (Platform.OS !== 'android' || !mod?.openAppSettings) {
      return false;
    }
    try {
      return await mod.openAppSettings();
    } catch {
      return false;
    }
  },

  subscribeCompletedCalls(onChanged: () => void): () => void {
    if (Platform.OS !== 'android') {
      return () => {};
    }
    const sub = DeviceEventEmitter.addListener('CallerIdCompletedCallsChanged', onChanged);
    return () => {
      sub.remove();
    };
  },

  async requestCallScreeningRole(): Promise<boolean> {
    const mod = getNativeModule();
    if (Platform.OS !== 'android' || !mod?.requestCallScreeningRole) {
      return false;
    }
    try {
      return await mod.requestCallScreeningRole();
    } catch {
      return false;
    }
  },

  async requestOverlayPermission(): Promise<boolean> {
    const mod = getNativeModule();
    if (Platform.OS !== 'android' || !mod?.requestOverlayPermission) {
      return false;
    }
    try {
      return await mod.requestOverlayPermission();
    } catch {
      return false;
    }
  },

  async requestPhonePermissions(): Promise<boolean> {
    const mod = getNativeModule();
    if (Platform.OS !== 'android' || !mod?.requestPhonePermissions) {
      return false;
    }
    try {
      return await mod.requestPhonePermissions();
    } catch {
      return false;
    }
  },

  async openCallDirectorySettings(): Promise<boolean> {
    const mod = getNativeModule();
    if (Platform.OS !== 'ios' || !mod?.openCallDirectorySettings) {
      return false;
    }
    try {
      return await mod.openCallDirectorySettings();
    } catch {
      return false;
    }
  },

  async syncDirectory(entries?: CallerDirectoryEntry[]): Promise<boolean> {
    const mod = getNativeModule();
    if (!mod?.syncDirectory) {
      return false;
    }

    if (activeSyncDirectoryPromise) {
      pendingSyncDirectoryEntries = entries;
      pendingSyncDirectoryAgain = true;
      return activeSyncDirectoryPromise;
    }

    pendingSyncDirectoryEntries = undefined;

    const runLoop = async (
      initialEntries?: CallerDirectoryEntry[]
    ): Promise<boolean> => {
      let lastResult = false;
      let nextEntries = initialEntries;

      do {
        const epoch = directoryEpoch;
        pendingSyncDirectoryAgain = false;
        const explicitEntries = nextEntries ?? pendingSyncDirectoryEntries;
        pendingSyncDirectoryEntries = undefined;
        nextEntries = undefined;

        try {
          let payload = explicitEntries;
          if (!payload) {
            const contactIndex = await getDeviceContactIndex().catch(() => null);
            payload = await vendorRepo.getCallerDirectoryEntries(contactIndex);
          }
          if (epoch !== directoryEpoch) {
            lastResult = false;
            break;
          }
          lastResult = await mod.syncDirectory!(JSON.stringify(payload));
        } catch {
          lastResult = false;
        }
      } while (pendingSyncDirectoryAgain);

      return lastResult;
    };

    const task = runLoop(entries);
    activeSyncDirectoryPromise = task;
    try {
      return await task;
    } finally {
      activeSyncDirectoryPromise = null;
      pendingSyncDirectoryEntries = undefined;
    }
  },

  async clearDirectory(): Promise<boolean> {
    directoryEpoch += 1;
    pendingSyncDirectoryAgain = false;
    pendingSyncDirectoryEntries = undefined;
    if (activeSyncDirectoryPromise) {
      await activeSyncDirectoryPromise.catch(() => false);
    }

    const mod = getNativeModule();
    if (!mod?.clearDirectory) {
      return false;
    }
    try {
      return await mod.clearDirectory();
    } catch {
      return false;
    }
  },

  async consumeCompletedCalls(): Promise<CompletedVendorCall[]> {
    const mod = getNativeModule();
    if (Platform.OS !== 'android' || !mod?.consumeCompletedCalls) {
      return [];
    }
    try {
      const rawJson = await mod.consumeCompletedCalls();
      if (!rawJson) {
        return [];
      }
      return parseCompletedCalls(rawJson);
    } catch {
      return [];
    }
  },

  async placeDirectCall(phoneNumber: string): Promise<boolean> {
    const mod = getNativeModule();
    if (Platform.OS !== 'android' || !mod?.placeDirectCall) {
      return false;
    }
    try {
      return await mod.placeDirectCall(phoneNumber);
    } catch {
      return false;
    }
  },
};
