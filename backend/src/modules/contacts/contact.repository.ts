import { type MyContact, Prisma } from '@prisma/client';

import { buildDeltaCursorFilter } from '../../common/schemas/sync.schema';
import { prisma } from '../../lib/prisma';
import type { KeysetCursor, StringKeysetCursor } from '../../utils/cursor.util';
import type { SerializedOwnerPublicProfile } from '../../utils/serializer.util';

export class ContactRepository {
  async findById(
    id: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<MyContact | null> {
    return tx.myContact.findUnique({ where: { id } });
  }

  async findOwnedActiveById(
    userId: string,
    contactId: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<MyContact | null> {
    return tx.myContact.findFirst({
      where: {
        id: contactId,
        userId,
        deletedAt: null,
      },
    });
  }

  async findOwnedActiveByPhoneInt64(
    userId: string,
    phoneInt64: bigint,
    excludeContactId?: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<MyContact | null> {
    return tx.myContact.findFirst({
      where: {
        userId,
        phoneInt64,
        deletedAt: null,
        ...(excludeContactId ? { id: { not: excludeContactId } } : {}),
      },
    });
  }

  async findOwnedByIds(
    userId: string,
    contactIds: string[],
    tx: Prisma.TransactionClient = prisma
  ): Promise<MyContact[]> {
    if (contactIds.length === 0) {
      return [];
    }
    return tx.myContact.findMany({
      where: {
        userId,
        id: { in: contactIds },
      },
    });
  }

  async findOwnedActiveByUser(
    userId: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<MyContact[]> {
    return tx.myContact.findMany({
      where: {
        userId,
        deletedAt: null,
      },
      orderBy: [{ updatedAt: 'desc' }, { name: 'asc' }],
    });
  }

  async findOwnedDeletedByUser(
    userId: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<MyContact[]> {
    return tx.myContact.findMany({
      where: {
        userId,
        deletedAt: { not: null },
      },
      orderBy: [{ deletedAt: 'desc' }, { updatedAt: 'desc' }],
    });
  }

  async findActivePage(params: {
    userId: string;
    cursor?: StringKeysetCursor;
    q?: string;
    limit: number;
  }): Promise<Array<MyContact & { sortKey: string }>> {
    const cleanQuery = params.q?.trim() ?? '';
    const digitsOnly = cleanQuery.replace(/\D/g, '');
    const likePattern = `%${cleanQuery}%`;
    const phonePattern = `%${digitsOnly.length > 10 && digitsOnly.startsWith('91') ? digitsOnly.slice(2) : digitsOnly}%`;

    const searchSql =
      cleanQuery.length > 0
        ? digitsOnly.length >= 3
          ? Prisma.sql`AND (
              "name" ILIKE ${likePattern}
              OR COALESCE("companyName", '') ILIKE ${likePattern}
              OR COALESCE("memoryTag", '') ILIKE ${likePattern}
              OR "phoneRaw" ILIKE ${likePattern}
              OR CAST("phoneInt64" AS TEXT) LIKE ${phonePattern}
            )`
          : Prisma.sql`AND (
              "name" ILIKE ${likePattern}
              OR COALESCE("companyName", '') ILIKE ${likePattern}
              OR COALESCE("memoryTag", '') ILIKE ${likePattern}
              OR "phoneRaw" ILIKE ${likePattern}
            )`
        : Prisma.empty;

    const cursorSql = params.cursor
      ? Prisma.sql`AND (
          LOWER(COALESCE(NULLIF(TRIM("name"), ''), '~')),
          "id"
        ) > (
          ${params.cursor.sortKey},
          ${params.cursor.id}::uuid
        )`
      : Prisma.empty;

    return prisma.$queryRaw<Array<MyContact & { sortKey: string }>>`
      SELECT *,
        LOWER(COALESCE(NULLIF(TRIM("name"), ''), '~')) AS "sortKey"
      FROM "MyContact"
      WHERE "userId" = ${params.userId}::uuid
        AND "deletedAt" IS NULL
        ${searchSql}
        ${cursorSql}
      ORDER BY LOWER(COALESCE(NULLIF(TRIM("name"), ''), '~')) ASC, "id" ASC
      LIMIT ${params.limit + 1}
    `;
  }

  async findDeletedPage(params: {
    userId: string;
    cursor?: KeysetCursor;
    limit: number;
  }): Promise<MyContact[]> {
    const cursorFilter: Prisma.MyContactWhereInput = params.cursor
      ? {
          OR: [
            { deletedAt: { lt: params.cursor.timestamp } },
            {
              deletedAt: params.cursor.timestamp,
              id: { lt: params.cursor.id },
            },
          ],
        }
      : {};

    return prisma.myContact.findMany({
      where: {
        userId: params.userId,
        deletedAt: { not: null },
        ...cursorFilter,
      },
      orderBy: [{ deletedAt: 'desc' }, { id: 'desc' }],
      take: params.limit + 1,
    });
  }

  async createContact(
    data: Prisma.MyContactUncheckedCreateInput,
    tx: Prisma.TransactionClient = prisma
  ): Promise<MyContact> {
    return tx.myContact.create({ data });
  }

  async updateContact(
    id: string,
    data: Prisma.MyContactUncheckedUpdateInput,
    tx: Prisma.TransactionClient = prisma
  ): Promise<MyContact> {
    return tx.myContact.update({
      where: { id },
      data,
    });
  }

  async hardDeleteWithCascade(
    userId: string,
    contactId: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<MyContact> {
    // Deletes only notes linked to this contact; standalone notes (contactId = null) stay untouched.
    await tx.contactNote.deleteMany({
      where: {
        userId,
        contactId,
      },
    });

    await tx.callLog.deleteMany({
      where: {
        userId,
        contactId,
      },
    });

    return tx.myContact.delete({
      where: { id: contactId },
    });
  }

  async findDeltaSince(params: {
    userId: string;
    since?: Date;
    cursor?: KeysetCursor;
    limit: number;
  }): Promise<MyContact[]> {
    const deltaFilter = buildDeltaCursorFilter(params.since, params.cursor);

    return prisma.myContact.findMany({
      where: {
        userId: params.userId,
        ...deltaFilter,
      },
      orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
      take: params.limit + 1,
    });
  }

  /**
   * Resolves public business profile fields ONLY for registered Plamani users
   * matching the supplied normalized Int64 phone numbers.
   */
  async findPublicOwnersByPhoneInt64s(
    phoneInt64s: bigint[],
    tx: Prisma.TransactionClient = prisma
  ): Promise<Map<string, SerializedOwnerPublicProfile>> {
    const map = new Map<string, SerializedOwnerPublicProfile>();
    if (phoneInt64s.length === 0) {
      return map;
    }

    const uniquePhones = Array.from(
      new Map(phoneInt64s.map((val) => [val.toString(), val])).values()
    );

    const owners = await tx.user.findMany({
      where: {
        phoneInt64: { in: uniquePhones },
      },
      select: {
        phoneInt64: true,
        name: true,
        companyName: true,
        services: true,
        avatarUrl: true,
      },
      orderBy: [{ updatedAt: 'desc' }],
    });

    for (const owner of owners) {
      if (owner.phoneInt64 === null) {
        continue;
      }
      const key = owner.phoneInt64.toString();
      if (!map.has(key)) {
        map.set(key, {
          name: owner.name,
          companyName: owner.companyName,
          services: owner.services,
          avatarUrl: owner.avatarUrl,
        });
      }
    }

    return map;
  }
}

export const contactRepository = new ContactRepository();
