import { NativeModules, Platform } from 'react-native';
import type { CallDirection } from '../models/CallLog';
import { vendorRepo, type CallerDirectoryEntry } from '../db/vendorRepo';

export interface CallerIdStatus {
  platform: 'android' | 'ios' | 'other';
  isSupported: boolean;
  hasCallScreeningRole: boolean;
  hasOverlayPermission: boolean;
  hasPhonePermissions: boolean;
  callDirectoryEnabled: boolean;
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
    hasCallScreeningRole?: boolean;
    hasOverlayPermission?: boolean;
    hasPhonePermissions?: boolean;
    callDirectoryEnabled?: boolean;
  }>;
  requestCallScreeningRole?: () => Promise<boolean>;
  requestOverlayPermission?: () => Promise<boolean>;
  requestPhonePermissions?: () => Promise<boolean>;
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
          platform: 'android',
          isSupported: false,
          hasCallScreeningRole: false,
          hasOverlayPermission: false,
          hasPhonePermissions: false,
          callDirectoryEnabled: false,
        };
      }
      try {
        const status = await mod.getStatus();
        return {
          platform: 'android',
          isSupported: true,
          hasCallScreeningRole: Boolean(status.hasCallScreeningRole),
          hasOverlayPermission: Boolean(status.hasOverlayPermission),
          hasPhonePermissions: Boolean(status.hasPhonePermissions),
          callDirectoryEnabled: false,
        };
      } catch {
        return {
          platform: 'android',
          isSupported: false,
          hasCallScreeningRole: false,
          hasOverlayPermission: false,
          hasPhonePermissions: false,
          callDirectoryEnabled: false,
        };
      }
    }

    if (Platform.OS === 'ios') {
      if (!mod) {
        return {
          platform: 'ios',
          isSupported: false,
          hasCallScreeningRole: false,
          hasOverlayPermission: false,
          hasPhonePermissions: true,
          callDirectoryEnabled: false,
        };
      }
      try {
        const status = await mod.getStatus();
        return {
          platform: 'ios',
          isSupported: true,
          hasCallScreeningRole: false,
          hasOverlayPermission: false,
          hasPhonePermissions: true,
          callDirectoryEnabled: Boolean(status.callDirectoryEnabled),
        };
      } catch {
        return {
          platform: 'ios',
          isSupported: false,
          hasCallScreeningRole: false,
          hasOverlayPermission: false,
          hasPhonePermissions: true,
          callDirectoryEnabled: false,
        };
      }
    }

    return {
      platform: 'other',
      isSupported: false,
      hasCallScreeningRole: false,
      hasOverlayPermission: false,
      hasPhonePermissions: false,
      callDirectoryEnabled: false,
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
    try {
      const payload = entries ?? (await vendorRepo.getCallerDirectoryEntries());
      return await mod.syncDirectory(JSON.stringify(payload));
    } catch {
      return false;
    }
  },

  async clearDirectory(): Promise<boolean> {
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
