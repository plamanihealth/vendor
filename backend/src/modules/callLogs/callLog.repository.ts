import type { CallLog, ContactNote, Prisma } from '@prisma/client';

import { buildDeltaCursorFilter } from '../../common/schemas/sync.schema';
import { prisma } from '../../lib/prisma';
import type { KeysetCursor } from '../../utils/cursor.util';

export type CallLogWithNotes = CallLog & { notes: ContactNote[] };

export class CallLogRepository {
  async findById(
    id: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<CallLog | null> {
    return tx.callLog.findUnique({ where: { id } });
  }

  async findByIdOrOsCallKey(
    userId: string,
    id: string,
    osCallKey: string | null | undefined,
    tx: Prisma.TransactionClient = prisma
  ): Promise<CallLog | null> {
    const byId = await tx.callLog.findUnique({ where: { id } });
    if (byId) {
      return byId;
    }

    if (!osCallKey) {
      return null;
    }

    return tx.callLog.findUnique({
      where: {
        userId_osCallKey: {
          userId,
          osCallKey,
        },
      },
    });
  }

  async findOwnedActiveById(
    userId: string,
    callLogId: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<CallLog | null> {
    return tx.callLog.findFirst({
      where: {
        id: callLogId,
        userId,
        deletedAt: null,
      },
    });
  }

  async createCallLog(
    data: Prisma.CallLogUncheckedCreateInput,
    tx: Prisma.TransactionClient = prisma
  ): Promise<CallLog> {
    return tx.callLog.create({ data });
  }

  async updateCallLog(
    id: string,
    data: Prisma.CallLogUncheckedUpdateInput,
    tx: Prisma.TransactionClient = prisma
  ): Promise<CallLog> {
    return tx.callLog.update({
      where: { id },
      data,
    });
  }

  async findDeltaSince(params: {
    userId: string;
    since?: Date;
    cursor?: KeysetCursor;
    limit: number;
  }): Promise<CallLog[]> {
    const deltaFilter = buildDeltaCursorFilter(params.since, params.cursor);

    return prisma.callLog.findMany({
      where: {
        userId: params.userId,
        ...deltaFilter,
      },
      orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
      take: params.limit + 1,
    });
  }

  async findHistoryPage(params: {
    userId: string;
    contactId?: string;
    onlyMissed: boolean;
    cursor?: KeysetCursor;
    limit: number;
  }): Promise<CallLogWithNotes[]> {
    const cursorFilter: Prisma.CallLogWhereInput = params.cursor
      ? {
          OR: [
            { calledAt: { lt: params.cursor.timestamp } },
            {
              calledAt: params.cursor.timestamp,
              id: { lt: params.cursor.id },
            },
          ],
        }
      : {};

    return prisma.callLog.findMany({
      where: {
        userId: params.userId,
        deletedAt: null,
        contact: { deletedAt: null },
        ...(params.contactId ? { contactId: params.contactId } : {}),
        ...(params.onlyMissed
          ? { direction: 'MISSED' }
          : !params.contactId
            ? { direction: { not: 'MANUAL' } }
            : {}),
        ...cursorFilter,
      },
      include: {
        notes: {
          where: { deletedAt: null },
          orderBy: [{ notedAt: 'desc' }, { id: 'desc' }],
        },
      },
      orderBy: [{ calledAt: 'desc' }, { id: 'desc' }],
      take: params.limit + 1,
    });
  }

  async deleteCallLog(
    id: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<CallLog> {
    return tx.callLog.delete({ where: { id } });
  }

  async deleteForContact(
    userId: string,
    contactId: string
  ): Promise<number> {
    const result = await prisma.callLog.deleteMany({
      where: {
        userId,
        contactId,
      },
    });
    return result.count;
  }

  async clearAllForUser(userId: string, now: Date): Promise<number> {
    return prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { callLogsClearedBefore: now },
      });

      const result = await tx.callLog.deleteMany({
        where: {
          userId,
        },
      });

      return result.count;
    });
  }
}

export const callLogRepository = new CallLogRepository();
