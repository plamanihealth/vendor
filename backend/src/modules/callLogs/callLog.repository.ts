import { Prisma, type CallLog, type ContactNote } from '@prisma/client';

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
    includeManual?: boolean;
    q?: string;
    cursor?: KeysetCursor;
    limit: number;
  }): Promise<CallLogWithNotes[]> {
    const cleanQuery = params.q?.trim() ?? '';
    const digitsOnly = cleanQuery.replace(/\D/g, '');
    const phoneSuffix =
      digitsOnly.length > 10 && digitsOnly.startsWith('91')
        ? digitsOnly.slice(2)
        : digitsOnly;
    const likePattern = `%${cleanQuery}%`;
    const phoneLikePattern = `%${phoneSuffix}%`;

    const contactSql = params.contactId
      ? Prisma.sql`AND c."contactId" = ${params.contactId}::uuid`
      : Prisma.empty;

    const directionSql = params.onlyMissed
      ? Prisma.sql`AND c.direction = 'MISSED'::"CallDirection"`
      : !params.contactId && !params.includeManual
        ? Prisma.sql`AND c.direction <> 'MANUAL'::"CallDirection"`
        : Prisma.empty;

    const searchSql =
      cleanQuery.length > 0
        ? phoneSuffix.length >= 3
          ? Prisma.sql`AND (
              m."name" ILIKE ${likePattern}
              OR COALESCE(m."memoryTag", '') ILIKE ${likePattern}
              OR m."phoneRaw" ILIKE ${likePattern}
              OR m."phoneE164" LIKE ${phoneLikePattern}
              OR EXISTS (
                SELECT 1
                FROM "ContactNote" n
                WHERE n."callLogId" = c.id
                  AND n."deletedAt" IS NULL
                  AND n.content ILIKE ${likePattern}
              )
            )`
          : Prisma.sql`AND (
              m."name" ILIKE ${likePattern}
              OR COALESCE(m."memoryTag", '') ILIKE ${likePattern}
              OR m."phoneRaw" ILIKE ${likePattern}
              OR EXISTS (
                SELECT 1
                FROM "ContactNote" n
                WHERE n."callLogId" = c.id
                  AND n."deletedAt" IS NULL
                  AND n.content ILIKE ${likePattern}
              )
            )`
        : Prisma.empty;

    const cursorSql = params.cursor
      ? Prisma.sql`AND (c."calledAt", c.id) < (${params.cursor.timestamp.toISOString()}::timestamp(3), ${params.cursor.id}::uuid)`
      : Prisma.empty;

    const callLogs = await prisma.$queryRaw<CallLog[]>`
      SELECT c.*
      FROM "CallLog" c
      INNER JOIN "MyContact" m ON m.id = c."contactId"
      WHERE c."userId" = ${params.userId}::uuid
        AND c."deletedAt" IS NULL
        AND m."deletedAt" IS NULL
        ${contactSql}
        ${directionSql}
        ${searchSql}
        ${cursorSql}
      ORDER BY c."calledAt" DESC, c.id DESC
      LIMIT ${params.limit + 1}
    `;

    if (callLogs.length === 0) {
      return [];
    }

    const logIds = callLogs.map((log) => log.id);
    const notes = await prisma.contactNote.findMany({
      where: {
        callLogId: { in: logIds },
        deletedAt: null,
      },
      orderBy: [{ notedAt: 'desc' }, { id: 'desc' }],
    });

    const notesByLogId = new Map<string, ContactNote[]>();
    for (const note of notes) {
      if (!note.callLogId) continue;
      const bucket = notesByLogId.get(note.callLogId);
      if (bucket) {
        bucket.push(note);
      } else {
        notesByLogId.set(note.callLogId, [note]);
      }
    }

    return callLogs.map((log) => ({
      ...log,
      notes: notesByLogId.get(log.id) ?? [],
    }));
  }

  async countBoundedMissed(userId: string): Promise<number> {
    const rows = await prisma.$queryRaw<Array<{ cnt: number }>>`
      SELECT COUNT(*)::int AS cnt
      FROM (
        SELECT 1
        FROM "CallLog"
        WHERE "userId" = ${userId}::uuid
          AND "deletedAt" IS NULL
          AND direction = 'MISSED'
        LIMIT 1000
      ) sub
    `;
    return rows[0]?.cnt ?? 0;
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
