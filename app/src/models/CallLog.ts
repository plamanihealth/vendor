import type { SyncStatus } from './User';
import type { CallDirection, DateGroup } from './Vendor';

export type { CallDirection, DateGroup };

export type FollowUpStatus = 'PENDING' | 'DONE' | 'CLEARED';

export interface CallLogNote {
  id: string;
  vendorId?: string;
  callLogId?: string | null;
  text: string;
  timestamp: string;
  notedAt?: string;
  followUpAt?: string | null;
  followUpStatus?: FollowUpStatus | null;
  deletedAt?: string | null;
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

export interface FollowUpItem {
  noteId: string;
  vendorId: string;
  contactName: string;
  contactPhone: string;
  memoryTag?: string;
  company?: string;
  location?: string;
  text: string;
  followUpAt: string;
  followUpAtMs: number;
  followUpStatus: FollowUpStatus;
  notedAt: string;
  updatedAt: string;
}
