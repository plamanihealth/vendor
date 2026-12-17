import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../common/errors/AppError';
import { prisma } from '../../lib/prisma';
import { decodeCursor } from '../../utils/cursor.util';
import {
  buildKeysetSlice,
  type SerializedVendorNote,
  serializeVendorNote,
} from '../../utils/serializer.util';
import { callLogRepository } from '../callLogs/callLog.repository';
import { vendorRepository } from '../vendors/vendor.repository';
import { noteRepository } from './note.repository';
import type { NoteDeltaPullQuery, NoteSyncPushBody } from './note.schema';

export interface NoteSyncPushResult {
  appliedMutationIds: string[];
  serverTimestamp: string;
}

export interface NoteDeltaPullResult {
  notes: SerializedVendorNote[];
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
      const upsertVendorIds = Array.from(
        new Set(
          body.mutations
            .filter((m) => m.op === 'UPSERT' && m.payload?.vendorId)
            .map((m) => m.payload!.vendorId)
        )
      );

      const ownedVendors = await vendorRepository.findOwnedByIds(
        userId,
        upsertVendorIds,
        tx
      );
      const ownedVendorIdSet = new Set(ownedVendors.map((v) => v.id));

      for (const mutation of body.mutations) {
        const clientUpdatedAt = new Date(mutation.clientUpdatedAt);
        const existing = await noteRepository.findById(mutation.id, tx);

        if (existing && existing.userId !== userId) {
          throw new ForbiddenError('Cannot modify a note owned by another user');
        }

        if (mutation.op === 'DELETE') {
          if (existing && existing.deletedAt === null) {
            const deleteTimestamp = new Date();
            await noteRepository.updateNote(
              existing.id,
              {
                deletedAt: deleteTimestamp,
                updatedAt: deleteTimestamp,
              },
              tx
            );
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

        if (!ownedVendorIdSet.has(mutation.payload.vendorId)) {
          throw new NotFoundError(
            `Vendor ${mutation.payload.vendorId} not found for user`
          );
        }

        let resolvedCallLogId: string | null = mutation.payload.callLogId ?? null;
        if (resolvedCallLogId) {
          const callLog = await callLogRepository.findById(
            resolvedCallLogId,
            tx
          );
          if (
            !callLog ||
            callLog.userId !== userId ||
            callLog.vendorId !== mutation.payload.vendorId
          ) {
            // CallLog may have been cleared/deleted concurrently; preserve note on vendor (SetNull parity).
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
              vendorId: mutation.payload.vendorId,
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
              vendorId: mutation.payload.vendorId,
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
      serializeVendorNote
    );

    return {
      notes: slice.items,
      nextCursor: slice.nextCursor,
      hasMore: slice.hasMore,
      serverTimestamp: slice.serverTimestamp,
    };
  }
}

export const noteService = new NoteService();
