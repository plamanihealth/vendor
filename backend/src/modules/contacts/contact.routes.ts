import { Router } from 'express';

import { authMiddleware } from '../../common/middleware/auth.middleware';
import { validateMiddleware } from '../../common/middleware/validate.middleware';
import * as contactController from './contact.controller';
import {
  contactDeltaPullQuerySchema,
  contactIdParamSchema,
  contactSyncPushBodySchema,
} from './contact.schema';

export const contactRouter = Router();

contactRouter.use(authMiddleware);

contactRouter.get('/', contactController.listContacts);
contactRouter.get('/deleted', contactController.listDeletedContacts);

contactRouter.post(
  '/sync',
  validateMiddleware({ body: contactSyncPushBodySchema }),
  contactController.syncPush
);

contactRouter.get(
  '/sync',
  validateMiddleware({ query: contactDeltaPullQuerySchema }),
  contactController.syncPull
);

contactRouter.post(
  '/:id/soft-delete',
  validateMiddleware({ params: contactIdParamSchema }),
  contactController.softDeleteContact
);

contactRouter.post(
  '/:id/recover',
  validateMiddleware({ params: contactIdParamSchema }),
  contactController.recoverContact
);

contactRouter.delete(
  '/:id',
  validateMiddleware({ params: contactIdParamSchema }),
  contactController.deleteContact
);
