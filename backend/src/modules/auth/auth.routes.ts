import { Router } from 'express';

import { authMiddleware } from '../../common/middleware/auth.middleware';
import { validateMiddleware } from '../../common/middleware/validate.middleware';
import * as authController from './auth.controller';
import { googleLoginBodySchema, updateProfileBodySchema } from './auth.schema';

export const authRouter = Router();

authRouter.post(
  '/google',
  validateMiddleware({ body: googleLoginBodySchema }),
  authController.loginWithGoogle
);

authRouter.get('/me', authMiddleware, authController.getMe);

authRouter.patch(
  '/me',
  authMiddleware,
  validateMiddleware({ body: updateProfileBodySchema }),
  authController.updateMe
);
