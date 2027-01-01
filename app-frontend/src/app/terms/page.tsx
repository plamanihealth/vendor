import type { Metadata } from 'next';
import { JsonLd } from '@/components/seo/JsonLd';
import { ROUTES } from '@/config/routes';
import { buildLegalPageJsonLd, buildPageMetadata } from '@/config/seo.config';
import { siteConfig } from '@/config/site.config';
import { TermsOfServiceView } from '@/features/legal/components/TermsOfServiceView';

const PAGE_DESCRIPTION = `Terms governing use of the ${siteConfig.productName} Android app and ${siteConfig.domain} B2B contact directory, Caller ID, call notes, and follow-up reminder services.`;

export const metadata: Metadata = buildPageMetadata({
  title: 'Terms of Service',
  description: PAGE_DESCRIPTION,
  path: ROUTES.terms,
});

export default function TermsPage() {
  return (
    <>
      <JsonLd
        data={buildLegalPageJsonLd({
          name: 'Terms of Service',
          description: PAGE_DESCRIPTION,
          path: ROUTES.terms,
        })}
      />
      <TermsOfServiceView />
    </>
  );
}
