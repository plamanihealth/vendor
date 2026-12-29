import type { Metadata } from 'next';
import { JsonLd } from '@/components/seo/JsonLd';
import { ROUTES } from '@/config/routes';
import { buildLegalPageJsonLd, buildPageMetadata } from '@/config/seo.config';
import { siteConfig } from '@/config/site.config';
import { DeleteAccountView } from '@/features/legal/components/DeleteAccountView';

const PAGE_DESCRIPTION = `Request permanent deletion of your ${siteConfig.productName} account and synced cloud data, or learn how to clear local device storage.`;

export const metadata: Metadata = buildPageMetadata({
  title: 'Account & Data Deletion',
  description: PAGE_DESCRIPTION,
  path: ROUTES.deleteAccount,
});

export default function DeleteAccountPage() {
  return (
    <>
      <JsonLd
        data={buildLegalPageJsonLd({
          name: 'Account & Data Deletion',
          description: PAGE_DESCRIPTION,
          path: ROUTES.deleteAccount,
        })}
      />
      <DeleteAccountView />
    </>
  );
}
