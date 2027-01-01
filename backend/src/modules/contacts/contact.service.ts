import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../common/errors/AppError';
import { prisma } from '../../lib/prisma';
import { decodeCursor, decodeStringCursor, encodeStringCursor } from '../../utils/cursor.util';
import {
  buildKeysetSlice,
  type SerializedMyContact,
  serializeMyContact,
} from '../../utils/serializer.util';
import { normalizePhoneToE164 } from '../../utils/validators.util';
import { contactRepository } from './contact.repository';
import type {
  ContactDeltaPullQuery,
  ContactListQuery,
  ContactSyncPushBody,
} from './contact.schema';

export interface ContactSyncPushResult {
  appliedMutationIds: string[];
  serverTimestamp: string;
}

export interface ContactDeltaPullResult {
  contacts: SerializedMyContact[];
  nextCursor: string | null;
  hasMore: boolean;
  serverTimestamp: string;
}

export class ContactService {
  async syncPush(
    userId: string,
    body: ContactSyncPushBody
  ): Promise<ContactSyncPushResult> {
    const appliedMutationIds: string[] = [];

    await prisma.$transaction(async (tx) => {
      for (const mutation of body.mutations) {
        const clientUpdatedAt = new Date(mutation.clientUpdatedAt);
        const existing = await contactRepository.findById(mutation.id, tx);

        if (existing && existing.userId !== userId) {
          throw new ForbiddenError('Cannot modify a contact owned by another user');
        }

        if (mutation.op === 'DELETE') {
          if (existing) {
            await contactRepository.hardDeleteWithCascade(
              userId,
              existing.id,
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

        const normalizedPhone = normalizePhoneToE164(mutation.payload.phoneRaw);
        const resolvedDeletedAt =
          mutation.payload.deletedAt === undefined
            ? null
            : mutation.payload.deletedAt
              ? new Date(mutation.payload.deletedAt)
              : null;

        if (resolvedDeletedAt === null) {
          const duplicateContact = await contactRepository.findOwnedActiveByPhoneInt64(
            userId,
            normalizedPhone.phoneInt64,
            existing?.id,
            tx
          );
          if (duplicateContact) {
            throw new ConflictError(
              `A contact with phone number ${normalizedPhone.phoneRaw} already exists (${duplicateContact.name}).`
            );
          }
        }

        if (existing) {
          await contactRepository.updateContact(
            existing.id,
            {
              name: mutation.payload.name,
              companyName: mutation.payload.companyName ?? null,
              memoryTag: mutation.payload.memoryTag ?? null,
              phoneRaw: normalizedPhone.phoneRaw,
              phoneE164: normalizedPhone.phoneE164,
              phoneInt64: normalizedPhone.phoneInt64,
              deletedAt: resolvedDeletedAt,
              updatedAt: clientUpdatedAt,
            },
            tx
          );
        } else {
          await contactRepository.createContact(
            {
              id: mutation.id,
              userId,
              name: mutation.payload.name,
              companyName: mutation.payload.companyName ?? null,
              memoryTag: mutation.payload.memoryTag ?? null,
              phoneRaw: normalizedPhone.phoneRaw,
              phoneE164: normalizedPhone.phoneE164,
              phoneInt64: normalizedPhone.phoneInt64,
              deletedAt: resolvedDeletedAt,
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
    query: ContactDeltaPullQuery
  ): Promise<ContactDeltaPullResult> {
    const sinceDate = query.since ? new Date(query.since) : undefined;
    const cursor = query.cursor ? decodeCursor(query.cursor) : undefined;

    const rows = await contactRepository.findDeltaSince({
      userId,
      since: sinceDate,
      cursor,
      limit: query.limit,
    });

    const pageRows = rows.length > query.limit ? rows.slice(0, query.limit) : rows;
    const activePhones = pageRows
      .filter((row) => row.deletedAt === null)
      .map((row) => row.phoneInt64);
    const ownersByPhone = await contactRepository.findPublicOwnersByPhoneInt64s(
      activePhones
    );

    const slice = buildKeysetSlice(
      rows,
      query.limit,
      (row) => row.updatedAt,
      (row) =>
        serializeMyContact(
          row,
          row.deletedAt === null
            ? (ownersByPhone.get(row.phoneInt64.toString()) ?? null)
            : null
        )
    );

    return {
      contacts: slice.items,
      nextCursor: slice.nextCursor,
      hasMore: slice.hasMore,
      serverTimestamp: slice.serverTimestamp,
    };
  }

  async listActiveContacts(userId: string): Promise<SerializedMyContact[]> {
    const rows = await contactRepository.findOwnedActiveByUser(userId);
    const ownersByPhone = await contactRepository.findPublicOwnersByPhoneInt64s(
      rows.map((row) => row.phoneInt64)
    );
    return rows.map((row) =>
      serializeMyContact(row, ownersByPhone.get(row.phoneInt64.toString()) ?? null)
    );
  }

  async listActiveContactsPage(
    userId: string,
    query: ContactListQuery
  ): Promise<{
    contacts: SerializedMyContact[];
    items: SerializedMyContact[];
    nextCursor: string | null;
    hasMore: boolean;
    serverTimestamp: string;
  }> {
    const limit = query.limit ?? 50;
    const cursor = query.cursor ? decodeStringCursor(query.cursor) : undefined;
    const rows = await contactRepository.findActivePage({
      userId,
      cursor,
      q: query.q,
      limit,
    });
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const ownersByPhone = await contactRepository.findPublicOwnersByPhoneInt64s(
      pageRows.map((row) => row.phoneInt64)
    );
    const items = pageRows.map((row) =>
      serializeMyContact(row, ownersByPhone.get(row.phoneInt64.toString()) ?? null)
    );
    const lastRow = pageRows[pageRows.length - 1];
    return {
      contacts: items,
      items,
      nextCursor: hasMore && lastRow ? encodeStringCursor(lastRow.sortKey, lastRow.id) : null,
      hasMore,
      serverTimestamp: new Date().toISOString(),
    };
  }

  async listDeletedContacts(userId: string): Promise<SerializedMyContact[]> {
    const rows = await contactRepository.findOwnedDeletedByUser(userId);
    return rows.map((row) => serializeMyContact(row, null));
  }

  async listDeletedContactsPage(
    userId: string,
    query: ContactListQuery
  ): Promise<{
    contacts: SerializedMyContact[];
    items: SerializedMyContact[];
    nextCursor: string | null;
    hasMore: boolean;
    serverTimestamp: string;
  }> {
    const limit = query.limit ?? 50;
    const cursor = query.cursor ? decodeCursor(query.cursor) : undefined;
    const rows = await contactRepository.findDeletedPage({
      userId,
      cursor,
      limit,
    });
    const slice = buildKeysetSlice(
      rows,
      limit,
      (row) => row.deletedAt ?? row.updatedAt,
      (row) => serializeMyContact(row, null)
    );
    return {
      contacts: slice.items,
      items: slice.items,
      nextCursor: slice.nextCursor,
      hasMore: slice.hasMore,
      serverTimestamp: slice.serverTimestamp,
    };
  }

  async softDeleteContact(
    userId: string,
    contactId: string
  ): Promise<SerializedMyContact> {
    return prisma.$transaction(async (tx) => {
      const existing = await contactRepository.findById(contactId, tx);
      if (!existing) {
        throw new NotFoundError('Contact not found');
      }
      if (existing.userId !== userId) {
        throw new ForbiddenError('Cannot delete a contact owned by another user');
      }

      const now = new Date();
      const updated = await contactRepository.updateContact(
        existing.id,
        {
          deletedAt: existing.deletedAt ?? now,
          updatedAt: now,
        },
        tx
      );
      return serializeMyContact(updated, null);
    });
  }

  async recoverContact(
    userId: string,
    contactId: string
  ): Promise<SerializedMyContact> {
    return prisma.$transaction(async (tx) => {
      const existing = await contactRepository.findById(contactId, tx);
      if (!existing) {
        throw new NotFoundError('Contact not found');
      }
      if (existing.userId !== userId) {
        throw new ForbiddenError('Cannot recover a contact owned by another user');
      }

      const duplicate = await contactRepository.findOwnedActiveByPhoneInt64(
        userId,
        existing.phoneInt64,
        existing.id,
        tx
      );
      if (duplicate) {
        throw new ConflictError(
          `A contact with phone number ${existing.phoneRaw} already exists (${duplicate.name}).`
        );
      }

      const now = new Date();
      const recovered = await contactRepository.updateContact(
        existing.id,
        {
          deletedAt: null,
          updatedAt: now,
        },
        tx
      );
      const ownersByPhone = await contactRepository.findPublicOwnersByPhoneInt64s(
        [recovered.phoneInt64],
        tx
      );
      return serializeMyContact(
        recovered,
        ownersByPhone.get(recovered.phoneInt64.toString()) ?? null
      );
    });
  }

  async deleteContact(
    userId: string,
    contactId: string
  ): Promise<{ id: string; deletedAt: string }> {
    return prisma.$transaction(async (tx) => {
      const existing = await contactRepository.findById(contactId, tx);
      if (!existing) {
        throw new NotFoundError('Contact not found');
      }
      if (existing.userId !== userId) {
        throw new ForbiddenError('Cannot delete a contact owned by another user');
      }

      const deleteTimestamp = new Date();
      await contactRepository.hardDeleteWithCascade(userId, existing.id, tx);

      return {
        id: existing.id,
        deletedAt: deleteTimestamp.toISOString(),
      };
    });
  }
}

export const contactService = new ContactService();
