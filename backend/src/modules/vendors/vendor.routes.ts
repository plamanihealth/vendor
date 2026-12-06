import { Router } from 'express';

import { authMiddleware } from '../../common/middleware/auth.middleware';
import { validateMiddleware } from '../../common/middleware/validate.middleware';
import * as vendorController from './vendor.controller';
import {
  vendorDeltaPullQuerySchema,
  vendorIdParamSchema,
  vendorSyncPushBodySchema,
} from './vendor.schema';

export const vendorRouter = Router();

vendorRouter.use(authMiddleware);

vendorRouter.get('/', vendorController.listVendors);

vendorRouter.post(
  '/sync',
  validateMiddleware({ body: vendorSyncPushBodySchema }),
  vendorController.syncPush
);

vendorRouter.get(
  '/sync',
  validateMiddleware({ query: vendorDeltaPullQuerySchema }),
  vendorController.syncPull
);

vendorRouter.delete(
  '/:id',
  validateMiddleware({ params: vendorIdParamSchema }),
  vendorController.deleteVendor
);
