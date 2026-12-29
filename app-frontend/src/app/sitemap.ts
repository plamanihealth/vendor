import type { MetadataRoute } from 'next';
import { buildCanonicalUrl, ROUTES } from '@/config/routes';

export const dynamic = 'force-static';

/**
 * Public sitemap containing marketing and legal routes only.
 * `/order/` is intentionally excluded.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date('2026-12-27');

  return [
    {
      url: buildCanonicalUrl(ROUTES.home),
      lastModified,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: buildCanonicalUrl(ROUTES.privacy),
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: buildCanonicalUrl(ROUTES.terms),
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: buildCanonicalUrl(ROUTES.deleteAccount),
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
  ];
}
