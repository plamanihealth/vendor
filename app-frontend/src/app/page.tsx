import type { Metadata } from 'next';
import { JsonLd } from '@/components/seo/JsonLd';
import { ROUTES } from '@/config/routes';
import { buildHomeJsonLd, buildPageMetadata } from '@/config/seo.config';
import { siteConfig } from '@/config/site.config';
import { LandingPage } from '@/features/landing/components/LandingPage';

export const metadata: Metadata = buildPageMetadata({
  title: `${siteConfig.brandName} — ${siteConfig.tagline}`,
  description: siteConfig.description,
  path: ROUTES.home,
  absoluteTitle: true,
});

export default function HomePage() {
  return (
    <>
      <JsonLd data={buildHomeJsonLd()} />
      <LandingPage />
    </>
  );
}
