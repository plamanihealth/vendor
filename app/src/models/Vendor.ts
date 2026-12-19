import type { AvatarTone } from '../theme/theme';
import type { SyncStatus } from './User';

export type CallDirection = 'incoming' | 'outgoing' | 'missed' | 'manual';
export type DateGroup = 'TODAY' | 'YESTERDAY' | 'EARLIER';

export interface ContactOwnerProfile {
  name: string;
  companyName: string | null;
  services: string[];
  avatarUrl: string | null;
}

export interface MyContact {
  id: string;
  userId?: string;
  name: string;
  company: string;
  memoryTag: string;
  services: string[];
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
  ownerProfile?: ContactOwnerProfile | null;
  syncStatus?: SyncStatus;
  deletedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateContactInput {
  name: string;
  phone: string;
  memoryTag?: string;
  company?: string;
  services?: string[];
}

export interface UpdateContactInput {
  name: string;
  phone: string;
  memoryTag?: string;
}
