import type {
  CallDirection,
  CallLog,
  FollowUpStatus,
  User,
  Vendor,
  VendorNote,
} from '@prisma/client';

import { encodeCursor } from './cursor.util';

export interface SerializedUser {
  id: string;
  googleSub: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  companyName: string | null;
  phone: string | null;
  services: string[];
  callLogsClearedBefore: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedOwnerPublicProfile {
  name: string;
  companyName: string | null;
  services: string[];
  avatarUrl: string | null;
}

export interface SerializedVendor {
  id: string;
  userId: string;
  name: string;
  companyName: string | null;
  memoryTag: string | null;
  phoneRaw: string;
  phoneE164: string;
  phoneInt64: string;
  ownerProfile: SerializedOwnerPublicProfile | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedVendorNote {
  id: string;
  userId: string;
  vendorId: string;
  callLogId: string | null;
  content: string;
  notedAt: string;
  followUpAt: string | null;
  followUpStatus: FollowUpStatus | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedCallLog {
  id: string;
  userId: string;
  vendorId: string;
  osCallKey: string | null;
  direction: CallDirection;
  durationSeconds: number;
  calledAt: string;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  notes?: SerializedVendorNote[];
}

export function serializeUser(user: User): SerializedUser {
  return {
    id: user.id,
    googleSub: user.googleSub,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    companyName: user.companyName,
    phone: user.phone,
    services: user.services,
    callLogsClearedBefore: user.callLogsClearedBefore
      ? user.callLogsClearedBefore.toISOString()
      : null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export function serializeVendor(
  vendor: Vendor,
  ownerProfile: SerializedOwnerPublicProfile | null = null
): SerializedVendor {
  return {
    id: vendor.id,
    userId: vendor.userId,
    name: vendor.name,
    companyName: vendor.companyName,
    memoryTag: vendor.memoryTag,
    phoneRaw: vendor.phoneRaw,
    phoneE164: vendor.phoneE164,
    phoneInt64: vendor.phoneInt64.toString(),
    ownerProfile,
    deletedAt: vendor.deletedAt ? vendor.deletedAt.toISOString() : null,
    createdAt: vendor.createdAt.toISOString(),
    updatedAt: vendor.updatedAt.toISOString(),
  };
}

export function serializeVendorNote(note: VendorNote): SerializedVendorNote {
  return {
    id: note.id,
    userId: note.userId,
    vendorId: note.vendorId,
    callLogId: note.callLogId,
    content: note.content,
    notedAt: note.notedAt.toISOString(),
    followUpAt: note.followUpAt ? note.followUpAt.toISOString() : null,
    followUpStatus: note.followUpStatus ?? null,
    deletedAt: note.deletedAt ? note.deletedAt.toISOString() : null,
    createdAt: note.createdAt.toISOString(),
    updatedAt: note.updatedAt.toISOString(),
  };
}

export function serializeCallLog(
  log: CallLog & { notes?: VendorNote[] }
): SerializedCallLog {
  const base: SerializedCallLog = {
    id: log.id,
    userId: log.userId,
    vendorId: log.vendorId,
    osCallKey: log.osCallKey,
    direction: log.direction,
    durationSeconds: log.durationSeconds,
    calledAt: log.calledAt.toISOString(),
    deletedAt: log.deletedAt ? log.deletedAt.toISOString() : null,
    createdAt: log.createdAt.toISOString(),
    updatedAt: log.updatedAt.toISOString(),
  };

  if (log.notes) {
    base.notes = log.notes.map(serializeVendorNote);
  }

  return base;
}

export interface KeysetPage<TItem, TRow extends { id: string }> {
  items: TItem[];
  nextCursor: string | null;
  hasMore: boolean;
  serverTimestamp: string;
  lastRow: TRow | undefined;
}

/**
 * Shared keyset pagination slicer used across delta sync and history endpoints.
 * Expects `rows` fetched with `take: limit + 1`.
 */
export function buildKeysetSlice<
  TRow extends { id: string },
  TSerialized,
>(
  rows: TRow[],
  limit: number,
  getCursorDate: (row: TRow) => Date,
  serialize: (row: TRow) => TSerialized
): {
  items: TSerialized[];
  nextCursor: string | null;
  hasMore: boolean;
  serverTimestamp: string;
} {
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows[pageRows.length - 1];

  return {
    items: pageRows.map(serialize),
    nextCursor: hasMore && lastRow ? encodeCursor(getCursorDate(lastRow), lastRow.id) : null,
    hasMore,
    serverTimestamp: new Date().toISOString(),
  };
}
