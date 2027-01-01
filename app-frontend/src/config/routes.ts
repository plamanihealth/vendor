import { env } from './env';

/**
 * Centralized application routes.
 * Trailing slashes match `trailingSlash: true` in `next.config.ts`,
 * keeping canonical URLs, sitemap entries, and internal links consistent.
 */
export const ROUTES = {
  home: '/',
  privacy: '/privacy/',
  terms: '/terms/',
  deleteAccount: '/delete-account/',
} as const;

/** Builds an absolute canonical URL with consistent trailing slash. */
export function buildCanonicalUrl(route: string): string {
  const normalizedPath = route.startsWith('/') ? route : `/${route}`;
  const withTrailingSlash = normalizedPath.endsWith('/') ? normalizedPath : `${normalizedPath}/`;
  return `${env.siteUrl}${withTrailingSlash}`;
}
