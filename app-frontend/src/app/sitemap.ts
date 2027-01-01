import type { MetadataRoute } from 'next';
import { buildCanonicalUrl, ROUTES } from '@/config/routes';

export const dynamic = 'force-static';

/**
 * Public sitemap containing marketing and legal routes.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date('2027-01-01');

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
