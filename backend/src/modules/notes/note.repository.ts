import type { ContactNote, Prisma } from '@prisma/client';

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
}

export const noteRepository = new NoteRepository();
