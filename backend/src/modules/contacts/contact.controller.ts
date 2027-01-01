import type { Request, Response } from 'express';

import { asyncHandler, sendSuccess } from '../../common/middleware/asyncHandler';
import { requireUserId } from '../../common/middleware/auth.middleware';
import type {
  ContactDeltaPullQuery,
  ContactIdParam,
  ContactListQuery,
  ContactSyncPushBody,
} from './contact.schema';
import { contactService } from './contact.service';

export const listContacts = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const query = (req.validated?.query ?? {}) as ContactListQuery;
    if (
      query.cursor !== undefined ||
      query.limit !== undefined ||
      (query.q !== undefined && query.q.length > 0)
    ) {
      const page = await contactService.listActiveContactsPage(userId, query);
      sendSuccess(res, page);
      return;
    }
    const contacts = await contactService.listActiveContacts(userId);
    sendSuccess(res, { contacts });
  }
);

export const listDeletedContacts = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const query = (req.validated?.query ?? {}) as ContactListQuery;
    if (query.cursor !== undefined || query.limit !== undefined) {
      const page = await contactService.listDeletedContactsPage(userId, query);
      sendSuccess(res, page);
      return;
    }
    const contacts = await contactService.listDeletedContacts(userId);
    sendSuccess(res, { contacts });
  }
);

export const softDeleteContact = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const { id } = req.validated?.params as ContactIdParam;
    const contact = await contactService.softDeleteContact(userId, id);
    sendSuccess(res, { contact });
  }
);

export const recoverContact = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const { id } = req.validated?.params as ContactIdParam;
    const contact = await contactService.recoverContact(userId, id);
    sendSuccess(res, { contact });
  }
);

export const deleteContact = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const { id } = req.validated?.params as ContactIdParam;
    const result = await contactService.deleteContact(userId, id);
    sendSuccess(res, result);
  }
);

export const syncPush = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const body = req.body as ContactSyncPushBody;
    const result = await contactService.syncPush(userId, body);
    sendSuccess(res, result);
  }
);

export const syncPull = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const query = req.validated?.query as ContactDeltaPullQuery;
    const result = await contactService.syncPull(userId, query);
    sendSuccess(res, result);
  }
);
