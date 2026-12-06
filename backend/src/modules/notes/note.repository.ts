import type { Prisma, VendorNote } from '@prisma/client';

import { buildDeltaCursorFilter } from '../../common/schemas/sync.schema';
import { prisma } from '../../lib/prisma';
import type { KeysetCursor } from '../../utils/cursor.util';

export class NoteRepository {
  async findById(
    id: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<VendorNote | null> {
    return tx.vendorNote.findUnique({ where: { id } });
  }

  async createNote(
    data: Prisma.VendorNoteUncheckedCreateInput,
    tx: Prisma.TransactionClient = prisma
  ): Promise<VendorNote> {
    return tx.vendorNote.create({ data });
  }

  async updateNote(
    id: string,
    data: Prisma.VendorNoteUncheckedUpdateInput,
    tx: Prisma.TransactionClient = prisma
  ): Promise<VendorNote> {
    return tx.vendorNote.update({
      where: { id },
      data,
    });
  }

  async findDeltaSince(params: {
    userId: string;
    since?: Date;
    cursor?: KeysetCursor;
    limit: number;
  }): Promise<VendorNote[]> {
    const deltaFilter = buildDeltaCursorFilter(params.since, params.cursor);

    return prisma.vendorNote.findMany({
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
