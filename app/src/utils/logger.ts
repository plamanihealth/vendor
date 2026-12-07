import { appConfig } from '../config/env';

export const logger = {
  log(...args: unknown[]): void {
    if (!appConfig.isProd) {
      console.log(...args);
    }
  },
  warn(...args: unknown[]): void {
    if (!appConfig.isProd) {
      console.warn(...args);
    }
  },
  error(message: string, error?: unknown): void {
    if (appConfig.isProd) {
      const summary = error instanceof Error ? error.message : '';
      console.error(summary ? `${message}: ${summary}` : message);
      return;
    }
    if (error !== undefined) {
      console.error(message, error);
    } else {
      console.error(message);
    }
  },
};
