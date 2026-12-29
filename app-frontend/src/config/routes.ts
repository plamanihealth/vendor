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
  order: '/order/',
} as const;

export const ORDER_PREVIEW_URLS = {
  login: `${ROUTES.order}?state=login`,
  ready: `${ROUTES.order}?state=ready`,
  invalid: `${ROUTES.order}?state=invalid`,
  removed: `${ROUTES.order}?state=removed`,
} as const;

/** Builds an absolute canonical URL with consistent trailing slash. */
export function buildCanonicalUrl(route: string): string {
  const normalizedPath = route.startsWith('/') ? route : `/${route}`;
  const withTrailingSlash = normalizedPath.endsWith('/') ? normalizedPath : `${normalizedPath}/`;
  return `${env.siteUrl}${withTrailingSlash}`;
}
