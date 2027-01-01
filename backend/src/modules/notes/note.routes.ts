import { Router } from 'express';

import { authMiddleware } from '../../common/middleware/auth.middleware';
import { validateMiddleware } from '../../common/middleware/validate.middleware';
import * as noteController from './note.controller';
import {
  followUpListQuerySchema,
  noteDeltaPullQuerySchema,
  noteSyncPushBodySchema,
} from './note.schema';

export const noteRouter = Router();

noteRouter.use(authMiddleware);

noteRouter.post(
  '/sync',
  validateMiddleware({ body: noteSyncPushBodySchema }),
  noteController.syncPush
);

noteRouter.get(
  '/sync',
  validateMiddleware({ query: noteDeltaPullQuerySchema }),
  noteController.syncPull
);

noteRouter.get(
  '/follow-ups',
  validateMiddleware({ query: followUpListQuerySchema }),
  noteController.listFollowUps
);
