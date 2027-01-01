import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../common/errors/AppError';
import { prisma } from '../../lib/prisma';
import { decodeCursor } from '../../utils/cursor.util';
import {
  buildKeysetSlice,
  type SerializedContactNote,
  serializeContactNote,
} from '../../utils/serializer.util';
import { callLogRepository } from '../callLogs/callLog.repository';
import { contactRepository } from '../contacts/contact.repository';
import { noteRepository } from './note.repository';
import type {
  FollowUpListQuery,
  NoteDeltaPullQuery,
  NoteSyncPushBody,
} from './note.schema';

export interface NoteSyncPushResult {
  appliedMutationIds: string[];
  serverTimestamp: string;
}

export interface NoteDeltaPullResult {
  notes: SerializedContactNote[];
  nextCursor: string | null;
  hasMore: boolean;
  serverTimestamp: string;
}

export class NoteService {
  async syncPush(
    userId: string,
    body: NoteSyncPushBody
  ): Promise<NoteSyncPushResult> {
    const appliedMutationIds: string[] = [];

    await prisma.$transaction(async (tx) => {
      const upsertContactIds = Array.from(
        new Set(
          body.mutations
            .filter(
              (m): m is typeof m & { payload: { contactId: string } } =>
                m.op === 'UPSERT' && Boolean(m.payload?.contactId)
            )
            .map((m) => m.payload.contactId)
        )
      );

      const ownedContacts = await contactRepository.findOwnedByIds(
        userId,
        upsertContactIds,
        tx
      );
      const ownedContactIdSet = new Set(ownedContacts.map((c) => c.id));

      for (const mutation of body.mutations) {
        const clientUpdatedAt = new Date(mutation.clientUpdatedAt);
        const existing = await noteRepository.findById(mutation.id, tx);

        if (existing && existing.userId !== userId) {
          throw new ForbiddenError('Cannot modify a note owned by another user');
        }

        if (mutation.op === 'DELETE') {
          if (existing) {
            await noteRepository.deleteNote(existing.id, tx);
          }
          appliedMutationIds.push(mutation.mutationId);
          continue;
        }

        if (existing && clientUpdatedAt < existing.updatedAt) {
          appliedMutationIds.push(mutation.mutationId);
          continue;
        }

        if (!mutation.payload) {
          throw new BadRequestError(
            `Payload is required for UPSERT mutation ${mutation.mutationId}`
          );
        }

        const resolvedContactId = mutation.payload.contactId ?? null;
        if (resolvedContactId && !ownedContactIdSet.has(resolvedContactId)) {
          throw new NotFoundError(
            `Contact ${resolvedContactId} not found for user`
          );
        }

        let resolvedCallLogId: string | null = resolvedContactId
          ? (mutation.payload.callLogId ?? null)
          : null;
        if (resolvedCallLogId && resolvedContactId) {
          const callLog = await callLogRepository.findById(
            resolvedCallLogId,
            tx
          );
          if (
            !callLog ||
            callLog.userId !== userId ||
            callLog.contactId !== resolvedContactId
          ) {
            // CallLog may have been cleared/deleted concurrently; preserve note on contact (SetNull parity).
            resolvedCallLogId = null;
          }
        }

        const notedAt = new Date(mutation.payload.notedAt);
        const hasFollowUpAtField = mutation.payload.followUpAt !== undefined;
        const resolvedFollowUpAt = hasFollowUpAtField
          ? mutation.payload.followUpAt
            ? new Date(mutation.payload.followUpAt)
            : null
          : (existing?.followUpAt ?? null);
        const resolvedFollowUpStatus =
          resolvedFollowUpAt === null
            ? null
            : mutation.payload.followUpStatus ??
              (hasFollowUpAtField ? 'PENDING' : existing?.followUpStatus ?? 'PENDING');

        if (existing) {
          await noteRepository.updateNote(
            existing.id,
            {
              contactId: resolvedContactId,
              callLogId: resolvedCallLogId,
              content: mutation.payload.content,
              notedAt,
              followUpAt: resolvedFollowUpAt,
              followUpStatus: resolvedFollowUpStatus,
              deletedAt: null,
              updatedAt: clientUpdatedAt,
            },
            tx
          );
        } else {
          await noteRepository.createNote(
            {
              id: mutation.id,
              userId,
              contactId: resolvedContactId,
              callLogId: resolvedCallLogId,
              content: mutation.payload.content,
              notedAt,
              followUpAt: resolvedFollowUpAt,
              followUpStatus: resolvedFollowUpStatus,
              createdAt: clientUpdatedAt,
              updatedAt: clientUpdatedAt,
            },
            tx
          );
        }

        appliedMutationIds.push(mutation.mutationId);
      }
    });

    return {
      appliedMutationIds,
      serverTimestamp: new Date().toISOString(),
    };
  }

  async syncPull(
    userId: string,
    query: NoteDeltaPullQuery
  ): Promise<NoteDeltaPullResult> {
    const sinceDate = query.since ? new Date(query.since) : undefined;
    const cursor = query.cursor ? decodeCursor(query.cursor) : undefined;

    const rows = await noteRepository.findDeltaSince({
      userId,
      since: sinceDate,
      cursor,
      limit: query.limit,
    });

    const slice = buildKeysetSlice(
      rows,
      query.limit,
      (row) => row.updatedAt,
      serializeContactNote
    );

    return {
      notes: slice.items,
      nextCursor: slice.nextCursor,
      hasMore: slice.hasMore,
      serverTimestamp: slice.serverTimestamp,
    };
  }

  async listFollowUpsPage(
    userId: string,
    query: FollowUpListQuery
  ): Promise<{
    followUps: SerializedContactNote[];
    items: SerializedContactNote[];
    activeBadgeCount?: number;
    nextCursor: string | null;
    hasMore: boolean;
    serverTimestamp: string;
  }> {
    const cursor = query.cursor ? decodeCursor(query.cursor) : undefined;
    const [rows, activeBadgeCount] = await Promise.all([
      noteRepository.findFollowUpsPage({
        userId,
        segment: query.segment,
        cursor,
        limit: query.limit,
      }),
      query.cursor
        ? Promise.resolve(undefined)
        : noteRepository.countBoundedActiveFollowUps(userId),
    ]);

    const slice = buildKeysetSlice(
      rows,
      query.limit,
      (row) =>
        query.segment === 'active'
          ? (row.followUpAt ?? row.notedAt)
          : row.updatedAt,
      serializeContactNote
    );

    return {
      followUps: slice.items,
      items: slice.items,
      ...(activeBadgeCount !== undefined ? { activeBadgeCount } : {}),
      nextCursor: slice.nextCursor,
      hasMore: slice.hasMore,
      serverTimestamp: slice.serverTimestamp,
    };
  }
}

export const noteService = new NoteService();
