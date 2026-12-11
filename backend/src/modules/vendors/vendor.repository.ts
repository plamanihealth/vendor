import type { Prisma, Vendor } from '@prisma/client';

import { buildDeltaCursorFilter } from '../../common/schemas/sync.schema';
import { prisma } from '../../lib/prisma';
import type { KeysetCursor } from '../../utils/cursor.util';
import type { SerializedOwnerPublicProfile } from '../../utils/serializer.util';

export class VendorRepository {
  async findById(
    id: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<Vendor | null> {
    return tx.vendor.findUnique({ where: { id } });
  }

  async findOwnedActiveById(
    userId: string,
    vendorId: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<Vendor | null> {
    return tx.vendor.findFirst({
      where: {
        id: vendorId,
        userId,
        deletedAt: null,
      },
    });
  }

  async findOwnedActiveByPhoneInt64(
    userId: string,
    phoneInt64: bigint,
    excludeVendorId?: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<Vendor | null> {
    return tx.vendor.findFirst({
      where: {
        userId,
        phoneInt64,
        deletedAt: null,
        ...(excludeVendorId ? { id: { not: excludeVendorId } } : {}),
      },
    });
  }

  async findOwnedByIds(
    userId: string,
    vendorIds: string[],
    tx: Prisma.TransactionClient = prisma
  ): Promise<Vendor[]> {
    if (vendorIds.length === 0) {
      return [];
    }
    return tx.vendor.findMany({
      where: {
        userId,
        id: { in: vendorIds },
      },
    });
  }

  async findOwnedActiveByUser(
    userId: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<Vendor[]> {
    return tx.vendor.findMany({
      where: {
        userId,
        deletedAt: null,
      },
      orderBy: [{ updatedAt: 'desc' }, { name: 'asc' }],
    });
  }

  async createVendor(
    data: Prisma.VendorUncheckedCreateInput,
    tx: Prisma.TransactionClient = prisma
  ): Promise<Vendor> {
    return tx.vendor.create({ data });
  }

  async updateVendor(
    id: string,
    data: Prisma.VendorUncheckedUpdateInput,
    tx: Prisma.TransactionClient = prisma
  ): Promise<Vendor> {
    return tx.vendor.update({
      where: { id },
      data,
    });
  }

  async hardDeleteWithCascade(
    userId: string,
    vendorId: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<Vendor> {
    await tx.vendorNote.deleteMany({
      where: {
        userId,
        vendorId,
      },
    });

    await tx.callLog.deleteMany({
      where: {
        userId,
        vendorId,
      },
    });

    return tx.vendor.delete({
      where: { id: vendorId },
    });
  }

  async findDeltaSince(params: {
    userId: string;
    since?: Date;
    cursor?: KeysetCursor;
    limit: number;
  }): Promise<Vendor[]> {
    const deltaFilter = buildDeltaCursorFilter(params.since, params.cursor);

    return prisma.vendor.findMany({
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

export const vendorRepository = new VendorRepository();
