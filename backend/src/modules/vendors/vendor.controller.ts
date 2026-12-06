import type { Request, Response } from 'express';

import { asyncHandler, sendSuccess } from '../../common/middleware/asyncHandler';
import { requireUserId } from '../../common/middleware/auth.middleware';
import type {
  VendorDeltaPullQuery,
  VendorIdParam,
  VendorSyncPushBody,
} from './vendor.schema';
import { vendorService } from './vendor.service';

export const listVendors = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const vendors = await vendorService.listActiveVendors(userId);
    sendSuccess(res, { vendors });
  }
);

export const deleteVendor = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const { id } = req.validated?.params as VendorIdParam;
    const result = await vendorService.deleteVendor(userId, id);
    sendSuccess(res, result);
  }
);

export const syncPush = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const body = req.body as VendorSyncPushBody;
    const result = await vendorService.syncPush(userId, body);
    sendSuccess(res, result);
  }
);

export const syncPull = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const query = req.validated?.query as VendorDeltaPullQuery;
    const result = await vendorService.syncPull(userId, query);
    sendSuccess(res, result);
  }
);
