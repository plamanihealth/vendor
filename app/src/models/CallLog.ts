import type { SyncStatus } from './User';
import type { CallDirection, DateGroup } from './Vendor';

export type { CallDirection, DateGroup };

export interface CallLogNote {
  id: string;
  vendorId?: string;
  callLogId?: string | null;
  text: string;
  timestamp: string;
  notedAt?: string;
  syncStatus?: SyncStatus;
  updatedAt?: string;
}

export interface CallLogEntry {
  id: string;
  vendorId: string;
  osCallKey?: string | null;
  direction: CallDirection;
  durationSeconds?: number;
  timeLabel: string;
  durationLabel: string;
  dateGroup: DateGroup;
  calledAt?: string;
  /**
   * Numeric timestamp (epoch ms) for deterministic chronological ordering in Recents.
   */
  timestampMs: number;
  syncStatus?: SyncStatus;
  notes: CallLogNote[];
}
