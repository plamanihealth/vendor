import type {
  CallDirection,
  CallLog,
  ContactNote,
  FollowUpStatus,
  MyContact,
  User,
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

export interface SerializedMyContact {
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

export interface SerializedContactNote {
  id: string;
  userId: string;
  contactId: string | null;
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
  contactId: string;
  osCallKey: string | null;
  direction: CallDirection;
  durationSeconds: number;
  calledAt: string;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  notes?: SerializedContactNote[];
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

export function serializeMyContact(
  contact: MyContact,
  ownerProfile: SerializedOwnerPublicProfile | null = null
): SerializedMyContact {
  return {
    id: contact.id,
    userId: contact.userId,
    name: contact.name,
    companyName: contact.companyName,
    memoryTag: contact.memoryTag,
    phoneRaw: contact.phoneRaw,
    phoneE164: contact.phoneE164,
    phoneInt64: contact.phoneInt64.toString(),
    ownerProfile,
    deletedAt: contact.deletedAt ? contact.deletedAt.toISOString() : null,
    createdAt: contact.createdAt.toISOString(),
    updatedAt: contact.updatedAt.toISOString(),
  };
}

export function serializeContactNote(note: ContactNote): SerializedContactNote {
  return {
    id: note.id,
    userId: note.userId,
    contactId: note.contactId,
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
  log: CallLog & { notes?: ContactNote[] }
): SerializedCallLog {
  const base: SerializedCallLog = {
    id: log.id,
    userId: log.userId,
    contactId: log.contactId,
    osCallKey: log.osCallKey,
    direction: log.direction,
    durationSeconds: log.durationSeconds,
    calledAt: log.calledAt.toISOString(),
    deletedAt: log.deletedAt ? log.deletedAt.toISOString() : null,
    createdAt: log.createdAt.toISOString(),
    updatedAt: log.updatedAt.toISOString(),
  };

  if (log.notes) {
    base.notes = log.notes.map(serializeContactNote);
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
