import { createApp } from './app';
import { config } from './config/env';
import { disconnectPrisma, prisma } from './lib/prisma';

async function bootstrap(): Promise<void> {
  await prisma.$connect();

  const app = createApp();
  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(
      `[Plamani Backend] Listening on 0.0.0.0:${config.port} (profile=${config.profile}, nodeEnv=${config.nodeEnv})`
    );
  });

  let isShuttingDown = false;

  const shutdown = (signal: string): void => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    console.log(`[Plamani Backend] Received ${signal}, closing HTTP server...`);

    const forceExitTimer = setTimeout(async () => {
      console.error('[Plamani Backend] Forced shutdown after timeout');
      await disconnectPrisma();
      process.exit(1);
    }, 10_000);
    forceExitTimer.unref();

    server.close(async (closeErr) => {
      clearTimeout(forceExitTimer);
      await disconnectPrisma();
      if (closeErr) {
        console.error('[Plamani Backend] Error closing HTTP server:', closeErr);
        process.exit(1);
      }
      console.log('[Plamani Backend] Graceful shutdown complete');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch(async (error: unknown) => {
  console.error('[Plamani Backend] Failed to start server:', error);
  await disconnectPrisma();
  process.exit(1);
});
