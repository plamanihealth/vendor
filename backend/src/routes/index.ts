import { Router, type Request, type Response } from 'express';

import { asyncHandler, sendSuccess } from '../common/middleware/asyncHandler';
import { prisma } from '../lib/prisma';
import { authRouter } from '../modules/auth/auth.routes';
import { callLogRouter } from '../modules/callLogs/callLog.routes';
import { noteRouter } from '../modules/notes/note.routes';
import { vendorRouter } from '../modules/vendors/vendor.routes';

export const healthCheckHandler = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      sendSuccess(res, {
        status: 'ok',
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({
        success: false,
        status: 'error',
        timestamp: new Date().toISOString(),
      });
    }
  }
);

export const apiRouter = Router();

apiRouter.get('/health', healthCheckHandler);

apiRouter.use('/auth', authRouter);
apiRouter.use('/vendors', vendorRouter);
apiRouter.use('/call-logs', callLogRouter);
apiRouter.use('/notes', noteRouter);
