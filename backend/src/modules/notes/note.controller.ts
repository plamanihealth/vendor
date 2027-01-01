import type { Request, Response } from 'express';

import { asyncHandler, sendSuccess } from '../../common/middleware/asyncHandler';
import { requireUserId } from '../../common/middleware/auth.middleware';
import type {
  FollowUpListQuery,
  NoteDeltaPullQuery,
  NoteSyncPushBody,
} from './note.schema';
import { noteService } from './note.service';

export const syncPush = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const body = req.body as NoteSyncPushBody;
    const result = await noteService.syncPush(userId, body);
    sendSuccess(res, result);
  }
);

export const syncPull = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const query = req.validated?.query as NoteDeltaPullQuery;
    const result = await noteService.syncPull(userId, query);
    sendSuccess(res, result);
  }
);

export const listFollowUps = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const query = req.validated?.query as FollowUpListQuery;
    const result = await noteService.listFollowUpsPage(userId, query);
    sendSuccess(res, result);
  }
);
