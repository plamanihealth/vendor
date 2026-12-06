import type { AvatarTone } from '../theme/theme';
import type { SyncStatus } from './User';

export type CallDirection = 'incoming' | 'outgoing' | 'missed';
export type DateGroup = 'TODAY' | 'YESTERDAY' | 'EARLIER';

export interface Vendor {
  id: string;
  userId?: string;
  name: string;
  company: string;
  memoryTag: string;
  category?: string;
  services: string[];
  gstin?: string;
  phone: string;
  phoneE164?: string;
  /**
   * Sorted E.164 Int64 numeric string (e.g. "919876543210") required for
   * Android CallScreeningService and iOS CXCallDirectoryExtension Caller ID lookups.
   */
  phoneInt64: string;
  lastNoteSnippet?: string | null;
  callDirection: CallDirection;
  lastCallTime: string;
  dateGroup: DateGroup;
  avatarTone?: AvatarTone;
  location?: string;
  paymentTerms?: string;
  syncStatus?: SyncStatus;
  deletedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateVendorInput {
  name: string;
  phone: string;
  memoryTag?: string;
  company?: string;
  category?: string;
  services?: string[];
  gstin?: string;
}

export interface UpdateVendorInput {
  name: string;
  phone: string;
  memoryTag?: string;
}
