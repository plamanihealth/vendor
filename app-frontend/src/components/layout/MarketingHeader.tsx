import Link from 'next/link';
import { BrandMark } from '@/components/ui/BrandMark';
import { ROUTES } from '@/config/routes';
import { siteConfig } from '@/config/site.config';

/**
 * Sticky top header shared across marketing and legal pages.
 */
export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-30 h-[60px] bg-surface-header backdrop-blur-md border-b border-outline">
      <div className="w-full h-full px-5 sm:px-8 lg:px-10 flex items-center justify-between gap-4">
        <Link
          href={ROUTES.home}
          aria-label={`${siteConfig.brandName} home`}
          className="inline-flex items-center rounded-md shrink-0"
        >
          <BrandMark size="xs" wordmarkText={siteConfig.brandName} />
        </Link>
      </div>
    </header>
  );
}
