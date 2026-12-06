import { Router } from 'express';

import { authMiddleware } from '../../common/middleware/auth.middleware';
import { validateMiddleware } from '../../common/middleware/validate.middleware';
import * as callLogController from './callLog.controller';
import {
  callLogDeltaPullQuerySchema,
  callLogHistoryQuerySchema,
  callLogSyncPushBodySchema,
  clearCallLogsQuerySchema,
} from './callLog.schema';

export const callLogRouter = Router();

callLogRouter.use(authMiddleware);

callLogRouter.post(
  '/sync',
  validateMiddleware({ body: callLogSyncPushBodySchema }),
  callLogController.syncPush
);

callLogRouter.get(
  '/sync',
  validateMiddleware({ query: callLogDeltaPullQuerySchema }),
  callLogController.syncPull
);

callLogRouter.get(
  '/',
  validateMiddleware({ query: callLogHistoryQuerySchema }),
  callLogController.getHistory
);

callLogRouter.delete(
  '/',
  validateMiddleware({ query: clearCallLogsQuerySchema }),
  callLogController.clearCallLogs
);
