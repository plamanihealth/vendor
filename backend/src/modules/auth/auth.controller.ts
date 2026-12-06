import type { Request, Response } from 'express';

import { asyncHandler, sendSuccess } from '../../common/middleware/asyncHandler';
import { requireUserId } from '../../common/middleware/auth.middleware';
import type { GoogleLoginBody, UpdateProfileBody } from './auth.schema';
import { authService } from './auth.service';

export const loginWithGoogle = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { idToken } = req.body as GoogleLoginBody;
    const result = await authService.loginWithGoogle(idToken);
    sendSuccess(res, result);
  }
);

export const getMe = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const userId = requireUserId(req);
  const result = await authService.getMe(userId);
  sendSuccess(res, result);
});

export const updateMe = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireUserId(req);
    const body = req.body as UpdateProfileBody;
    const result = await authService.updateMe(userId, body);
    sendSuccess(res, result);
  }
);
