import type { Metadata } from 'next';
import { JsonLd } from '@/components/seo/JsonLd';
import { ROUTES } from '@/config/routes';
import { buildLegalPageJsonLd, buildPageMetadata } from '@/config/seo.config';
import { siteConfig } from '@/config/site.config';
import { PrivacyPolicyView } from '@/features/legal/components/PrivacyPolicyView';

const PAGE_DESCRIPTION = `How ${siteConfig.productName} collects, uses, protects, and deletes information in the Android app and on ${siteConfig.domain}.`;

export const metadata: Metadata = buildPageMetadata({
  title: 'Privacy Policy',
  description: PAGE_DESCRIPTION,
  path: ROUTES.privacy,
});

export default function PrivacyPage() {
  return (
    <>
      <JsonLd
        data={buildLegalPageJsonLd({
          name: 'Privacy Policy',
          description: PAGE_DESCRIPTION,
          path: ROUTES.privacy,
        })}
      />
      <PrivacyPolicyView />
    </>
  );
}
