import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../common/errors/AppError';
import { prisma } from '../../lib/prisma';
import { decodeCursor } from '../../utils/cursor.util';
import {
  buildKeysetSlice,
  type SerializedVendor,
  serializeVendor,
} from '../../utils/serializer.util';
import { normalizePhoneToE164 } from '../../utils/validators.util';
import { vendorRepository } from './vendor.repository';
import type { VendorDeltaPullQuery, VendorSyncPushBody } from './vendor.schema';

export interface VendorSyncPushResult {
  appliedMutationIds: string[];
  serverTimestamp: string;
}

export interface VendorDeltaPullResult {
  vendors: SerializedVendor[];
  nextCursor: string | null;
  hasMore: boolean;
  serverTimestamp: string;
}

export class VendorService {
  async syncPush(
    userId: string,
    body: VendorSyncPushBody
  ): Promise<VendorSyncPushResult> {
    const appliedMutationIds: string[] = [];

    await prisma.$transaction(async (tx) => {
      for (const mutation of body.mutations) {
        const clientUpdatedAt = new Date(mutation.clientUpdatedAt);
        const existing = await vendorRepository.findById(mutation.id, tx);

        if (existing && existing.userId !== userId) {
          throw new ForbiddenError('Cannot modify a vendor owned by another user');
        }

        if (mutation.op === 'DELETE') {
          if (existing) {
            await vendorRepository.hardDeleteWithCascade(
              userId,
              existing.id,
              tx
            );
          }
          appliedMutationIds.push(mutation.mutationId);
          continue;
        }

        if (existing && clientUpdatedAt < existing.updatedAt) {
          // Last-write-wins: older client mutation is idempotently acknowledged.
          appliedMutationIds.push(mutation.mutationId);
          continue;
        }

        if (!mutation.payload) {
          throw new BadRequestError(
            `Payload is required for UPSERT mutation ${mutation.mutationId}`
          );
        }

        const normalizedPhone = normalizePhoneToE164(mutation.payload.phoneRaw);

        const duplicateVendor = await vendorRepository.findOwnedActiveByPhoneInt64(
          userId,
          normalizedPhone.phoneInt64,
          existing?.id,
          tx
        );
        if (duplicateVendor) {
          throw new ConflictError(
            `A contact with phone number ${normalizedPhone.phoneRaw} already exists (${duplicateVendor.name}).`
          );
        }

        if (existing) {
          await vendorRepository.updateVendor(
            existing.id,
            {
              name: mutation.payload.name,
              companyName: mutation.payload.companyName ?? null,
              memoryTag: mutation.payload.memoryTag ?? null,
              category: mutation.payload.category ?? null,
              phoneRaw: normalizedPhone.phoneRaw,
              phoneE164: normalizedPhone.phoneE164,
              phoneInt64: normalizedPhone.phoneInt64,
              deletedAt: null,
              updatedAt: clientUpdatedAt,
            },
            tx
          );
        } else {
          await vendorRepository.createVendor(
            {
              id: mutation.id,
              userId,
              name: mutation.payload.name,
              companyName: mutation.payload.companyName ?? null,
              memoryTag: mutation.payload.memoryTag ?? null,
              category: mutation.payload.category ?? null,
              phoneRaw: normalizedPhone.phoneRaw,
              phoneE164: normalizedPhone.phoneE164,
              phoneInt64: normalizedPhone.phoneInt64,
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
    query: VendorDeltaPullQuery
  ): Promise<VendorDeltaPullResult> {
    const sinceDate = query.since ? new Date(query.since) : undefined;
    const cursor = query.cursor ? decodeCursor(query.cursor) : undefined;

    const rows = await vendorRepository.findDeltaSince({
      userId,
      since: sinceDate,
      cursor,
      limit: query.limit,
    });

    const pageRows = rows.length > query.limit ? rows.slice(0, query.limit) : rows;
    const activePhones = pageRows
      .filter((row) => row.deletedAt === null)
      .map((row) => row.phoneInt64);
    const ownersByPhone = await vendorRepository.findPublicOwnersByPhoneInt64s(activePhones);

    const slice = buildKeysetSlice(
      rows,
      query.limit,
      (row) => row.updatedAt,
      (row) =>
        serializeVendor(
          row,
          row.deletedAt === null ? (ownersByPhone.get(row.phoneInt64.toString()) ?? null) : null
        )
    );

    return {
      vendors: slice.items,
      nextCursor: slice.nextCursor,
      hasMore: slice.hasMore,
      serverTimestamp: slice.serverTimestamp,
    };
  }

  async listActiveVendors(userId: string): Promise<SerializedVendor[]> {
    const rows = await vendorRepository.findOwnedActiveByUser(userId);
    const ownersByPhone = await vendorRepository.findPublicOwnersByPhoneInt64s(
      rows.map((row) => row.phoneInt64)
    );
    return rows.map((row) =>
      serializeVendor(row, ownersByPhone.get(row.phoneInt64.toString()) ?? null)
    );
  }

  async deleteVendor(
    userId: string,
    vendorId: string
  ): Promise<{ id: string; deletedAt: string }> {
    return prisma.$transaction(async (tx) => {
      const existing = await vendorRepository.findById(vendorId, tx);
      if (!existing) {
        throw new NotFoundError('Vendor not found');
      }
      if (existing.userId !== userId) {
        throw new ForbiddenError('Cannot delete a vendor owned by another user');
      }

      const deleteTimestamp = new Date();
      await vendorRepository.hardDeleteWithCascade(
        userId,
        existing.id,
        tx
      );

      return {
        id: existing.id,
        deletedAt: deleteTimestamp.toISOString(),
      };
    });
  }
}

export const vendorService = new VendorService();
