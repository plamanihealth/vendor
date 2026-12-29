import type { MetadataRoute } from 'next';
import { env } from '@/config/env';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/order', '/order/'],
      },
    ],
    sitemap: `${env.siteUrl}/sitemap.xml`,
  };
}
