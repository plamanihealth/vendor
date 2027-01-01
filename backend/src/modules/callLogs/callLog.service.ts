import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../common/errors/AppError';
import { prisma } from '../../lib/prisma';
import { decodeCursor } from '../../utils/cursor.util';
import {
  buildKeysetSlice,
  type SerializedCallLog,
  serializeCallLog,
} from '../../utils/serializer.util';
import { contactRepository } from '../contacts/contact.repository';
import { callLogRepository } from './callLog.repository';
import type {
  CallLogDeltaPullQuery,
  CallLogHistoryQuery,
  CallLogSyncPushBody,
} from './callLog.schema';

export interface CallLogSyncPushResult {
  appliedMutationIds: string[];
  serverTimestamp: string;
}

export interface CallLogPageResult {
  callLogs: SerializedCallLog[];
  items?: SerializedCallLog[];
  nextCursor: string | null;
  hasMore: boolean;
  missedCount?: number;
  serverTimestamp: string;
}

export interface ClearCallLogsResult {
  contactId: string | null;
  clearedCount: number;
  clearedBefore: string | null;
  serverTimestamp: string;
}

export class CallLogService {
  async syncPush(
    userId: string,
    body: CallLogSyncPushBody
  ): Promise<CallLogSyncPushResult> {
    const appliedMutationIds: string[] = [];

    await prisma.$transaction(async (tx) => {
      const upsertContactIds = Array.from(
        new Set(
          body.mutations
            .filter((m) => m.op === 'UPSERT' && m.payload?.contactId)
            .map((m) => m.payload!.contactId)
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
        const existing = await callLogRepository.findByIdOrOsCallKey(
          userId,
          mutation.id,
          mutation.payload?.osCallKey ?? null,
          tx
        );

        if (existing && existing.userId !== userId) {
          throw new ForbiddenError('Cannot modify a call log owned by another user');
        }

        if (mutation.op === 'DELETE') {
          if (existing) {
            await callLogRepository.deleteCallLog(existing.id, tx);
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

        if (!ownedContactIdSet.has(mutation.payload.contactId)) {
          throw new NotFoundError(
            `Contact ${mutation.payload.contactId} not found for user`
          );
        }

        const calledAt = new Date(mutation.payload.calledAt);
        const cleanedOsCallKey = mutation.payload.osCallKey ?? null;

        if (existing) {
          await callLogRepository.updateCallLog(
            existing.id,
            {
              contactId: mutation.payload.contactId,
              osCallKey: cleanedOsCallKey ?? existing.osCallKey,
              direction: mutation.payload.direction,
              durationSeconds: mutation.payload.durationSeconds,
              calledAt,
              deletedAt: null,
              updatedAt: clientUpdatedAt,
            },
            tx
          );
        } else {
          await callLogRepository.createCallLog(
            {
              id: mutation.id,
              userId,
              contactId: mutation.payload.contactId,
              osCallKey: cleanedOsCallKey,
              direction: mutation.payload.direction,
              durationSeconds: mutation.payload.durationSeconds,
              calledAt,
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
    query: CallLogDeltaPullQuery
  ): Promise<CallLogPageResult> {
    const sinceDate = query.since ? new Date(query.since) : undefined;
    const cursor = query.cursor ? decodeCursor(query.cursor) : undefined;

    const rows = await callLogRepository.findDeltaSince({
      userId,
      since: sinceDate,
      cursor,
      limit: query.limit,
    });

    const slice = buildKeysetSlice(
      rows,
      query.limit,
      (row) => row.updatedAt,
      serializeCallLog
    );

    return {
      callLogs: slice.items,
      nextCursor: slice.nextCursor,
      hasMore: slice.hasMore,
      serverTimestamp: slice.serverTimestamp,
    };
  }

  async getHistory(
    userId: string,
    query: CallLogHistoryQuery
  ): Promise<CallLogPageResult> {
    const cursor = query.cursor ? decodeCursor(query.cursor) : undefined;

    const [rows, missedCount] = await Promise.all([
      callLogRepository.findHistoryPage({
        userId,
        contactId: query.contactId,
        onlyMissed: query.direction === 'MISSED',
        includeManual: query.includeManual === 'true',
        q: query.q,
        cursor,
        limit: query.limit,
      }),
      query.cursor || query.contactId
        ? Promise.resolve(undefined)
        : callLogRepository.countBoundedMissed(userId),
    ]);

    const slice = buildKeysetSlice(
      rows,
      query.limit,
      (row) => row.calledAt,
      serializeCallLog
    );

    return {
      callLogs: slice.items,
      items: slice.items,
      nextCursor: slice.nextCursor,
      hasMore: slice.hasMore,
      ...(missedCount !== undefined ? { missedCount } : {}),
      serverTimestamp: slice.serverTimestamp,
    };
  }

  async clearCallLogs(
    userId: string,
    contactId?: string
  ): Promise<ClearCallLogsResult> {
    const now = new Date();

    if (contactId) {
      const ownedContact = await contactRepository.findById(contactId);
      if (ownedContact && ownedContact.userId !== userId) {
        throw new ForbiddenError('Cannot clear call logs for another user contact');
      }

      const clearedCount = await callLogRepository.deleteForContact(
        userId,
        contactId
      );

      return {
        contactId,
        clearedCount,
        clearedBefore: null,
        serverTimestamp: now.toISOString(),
      };
    }

    const clearedCount = await callLogRepository.clearAllForUser(userId, now);

    return {
      contactId: null,
      clearedCount,
      clearedBefore: now.toISOString(),
      serverTimestamp: now.toISOString(),
    };
  }
}

export const callLogService = new CallLogService();
