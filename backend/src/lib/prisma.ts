import { PrismaClient } from '@prisma/client';

import { config } from '../config/env';

const globalForPrisma = globalThis as {
  prisma?: PrismaClient;
};

export const prisma: PrismaClient =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: config.isDev && config.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
  });

if (!config.isProd) {
  globalForPrisma.prisma = prisma;
}

export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
}
