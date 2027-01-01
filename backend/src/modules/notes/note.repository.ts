import { Prisma, type ContactNote } from '@prisma/client';

import { buildDeltaCursorFilter } from '../../common/schemas/sync.schema';
import { prisma } from '../../lib/prisma';
import type { KeysetCursor } from '../../utils/cursor.util';

export class NoteRepository {
  async findById(
    id: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<ContactNote | null> {
    return tx.contactNote.findUnique({ where: { id } });
  }

  async createNote(
    data: Prisma.ContactNoteUncheckedCreateInput,
    tx: Prisma.TransactionClient = prisma
  ): Promise<ContactNote> {
    return tx.contactNote.create({ data });
  }

  async updateNote(
    id: string,
    data: Prisma.ContactNoteUncheckedUpdateInput,
    tx: Prisma.TransactionClient = prisma
  ): Promise<ContactNote> {
    return tx.contactNote.update({
      where: { id },
      data,
    });
  }

  async deleteNote(
    id: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<ContactNote> {
    return tx.contactNote.delete({ where: { id } });
  }

  async findDeltaSince(params: {
    userId: string;
    since?: Date;
    cursor?: KeysetCursor;
    limit: number;
  }): Promise<ContactNote[]> {
    const deltaFilter = buildDeltaCursorFilter(params.since, params.cursor);

    return prisma.contactNote.findMany({
      where: {
        userId: params.userId,
        ...deltaFilter,
      },
      orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
      take: params.limit + 1,
    });
  }

  async findFollowUpsPage(params: {
    userId: string;
    segment: 'active' | 'past';
    cursor?: KeysetCursor;
    limit: number;
  }): Promise<ContactNote[]> {
    if (params.segment === 'active') {
      const cursorSql = params.cursor
        ? Prisma.sql`AND ("followUpAt", id) > (${params.cursor.timestamp.toISOString()}::timestamp(3), ${params.cursor.id}::uuid)`
        : Prisma.empty;

      return prisma.$queryRaw<ContactNote[]>`
        SELECT *
        FROM "ContactNote"
        WHERE "userId" = ${params.userId}::uuid
          AND "deletedAt" IS NULL
          AND "followUpStatus" = 'PENDING'::"FollowUpStatus"
          AND "followUpAt" IS NOT NULL
          ${cursorSql}
        ORDER BY "followUpAt" ASC, id ASC
        LIMIT ${params.limit + 1}
      `;
    }

    const cursorSql = params.cursor
      ? Prisma.sql`AND ("updatedAt", id) < (${params.cursor.timestamp.toISOString()}::timestamp(3), ${params.cursor.id}::uuid)`
      : Prisma.empty;

    return prisma.$queryRaw<ContactNote[]>`
      SELECT *
      FROM "ContactNote"
      WHERE "userId" = ${params.userId}::uuid
        AND "deletedAt" IS NULL
        AND "followUpStatus" = 'DONE'::"FollowUpStatus"
        ${cursorSql}
      ORDER BY "updatedAt" DESC, id DESC
      LIMIT ${params.limit + 1}
    `;
  }

  async countBoundedActiveFollowUps(userId: string): Promise<number> {
    const rows = await prisma.$queryRaw<Array<{ cnt: number }>>`
      SELECT COUNT(*)::int AS cnt
      FROM (
        SELECT 1
        FROM "ContactNote"
        WHERE "userId" = ${userId}::uuid
          AND "deletedAt" IS NULL
          AND "followUpStatus" = 'PENDING'
          AND "followUpAt" IS NOT NULL
        LIMIT 1000
      ) sub
    `;
    return rows[0]?.cnt ?? 0;
  }
}

export const noteRepository = new NoteRepository();
