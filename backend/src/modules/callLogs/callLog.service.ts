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
import { vendorRepository } from '../vendors/vendor.repository';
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
  nextCursor: string | null;
  hasMore: boolean;
  serverTimestamp: string;
}

export interface ClearCallLogsResult {
  vendorId: string | null;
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
          if (existing && existing.deletedAt === null) {
            const deleteTimestamp = new Date();
            await callLogRepository.updateCallLog(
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

        const calledAt = new Date(mutation.payload.calledAt);
        const cleanedOsCallKey = mutation.payload.osCallKey ?? null;

        if (existing) {
          await callLogRepository.updateCallLog(
            existing.id,
            {
              vendorId: mutation.payload.vendorId,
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
              vendorId: mutation.payload.vendorId,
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

    const rows = await callLogRepository.findHistoryPage({
      userId,
      vendorId: query.vendorId,
      onlyMissed: query.direction === 'MISSED',
      cursor,
      limit: query.limit,
    });

    const slice = buildKeysetSlice(
      rows,
      query.limit,
      (row) => row.calledAt,
      serializeCallLog
    );

    return {
      callLogs: slice.items,
      nextCursor: slice.nextCursor,
      hasMore: slice.hasMore,
      serverTimestamp: slice.serverTimestamp,
    };
  }

  async clearCallLogs(
    userId: string,
    vendorId?: string
  ): Promise<ClearCallLogsResult> {
    const now = new Date();

    if (vendorId) {
      const ownedVendor = await vendorRepository.findById(vendorId);
      if (ownedVendor && ownedVendor.userId !== userId) {
        throw new ForbiddenError('Cannot clear call logs for another user vendor');
      }

      const clearedCount = await callLogRepository.softDeleteForVendor(
        userId,
        vendorId,
        now
      );

      return {
        vendorId,
        clearedCount,
        clearedBefore: null,
        serverTimestamp: now.toISOString(),
      };
    }

    const clearedCount = await callLogRepository.clearAllForUser(userId, now);

    return {
      vendorId: null,
      clearedCount,
      clearedBefore: now.toISOString(),
      serverTimestamp: now.toISOString(),
    };
  }
}

export const callLogService = new CallLogService();
