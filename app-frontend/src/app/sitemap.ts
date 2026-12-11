import type { MetadataRoute } from 'next';
import { SITE_LINKS } from '@/config/site';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    {
      url: SITE_LINKS.home,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: SITE_LINKS.privacy,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: SITE_LINKS.terms,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: SITE_LINKS.deleteAccount,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
  ];
}
