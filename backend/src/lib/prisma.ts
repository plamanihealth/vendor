import { PrismaClient } from '@prisma/client';

import { config } from '../config/env';

function withPgBouncerParam(databaseUrl: string): string {
  try {
    const parsed = new URL(databaseUrl);
    if (!parsed.searchParams.has('pgbouncer')) {
      parsed.searchParams.set('pgbouncer', 'true');
    }
    return parsed.toString();
  } catch {
    if (databaseUrl.includes('pgbouncer=')) {
      return databaseUrl;
    }
    const separator = databaseUrl.includes('?') ? '&' : '?';
    return `${databaseUrl}${separator}pgbouncer=true`;
  }
}

const globalForPrisma = globalThis as typeof globalThis & {
  __plamaniPrisma?: PrismaClient;
};

export const prisma: PrismaClient =
  globalForPrisma.__plamaniPrisma ??
  new PrismaClient({
    datasources: {
      db: {
        url: withPgBouncerParam(config.databaseUrl),
      },
    },
    log: config.isDev && config.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
  });

globalForPrisma.__plamaniPrisma = prisma;

export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
}
