import type { Request, Response } from 'express';

import { asyncHandler, sendSuccess } from '../../common/middleware/asyncHandler';
import { requireUserId } from '../../common/middleware/auth.middleware';
import type {
  CallLogDeltaPullQuery,
  CallLogHistoryQuery,
  CallLogSyncPushBody,
  ClearCallLogsQuery,
} from './callLog.schema';
import { callLogService } from './callLog.service';

export const syncPush = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const body = req.body as CallLogSyncPushBody;
    const result = await callLogService.syncPush(userId, body);
    sendSuccess(res, result);
  }
);

export const syncPull = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const query = req.validated?.query as CallLogDeltaPullQuery;
    const result = await callLogService.syncPull(userId, query);
    sendSuccess(res, result);
  }
);

export const getHistory = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const query = req.validated?.query as CallLogHistoryQuery;
    const result = await callLogService.getHistory(userId, query);
    sendSuccess(res, result);
  }
);

export const clearCallLogs = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const query = req.validated?.query as ClearCallLogsQuery;
    const result = await callLogService.clearCallLogs(userId, query.contactId);
    sendSuccess(res, result);
  }
);
