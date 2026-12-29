import Link from 'next/link';
import { ArrowLeft, SearchX } from 'lucide-react';
import { MarketingHeader } from '@/components/layout/MarketingHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { buttonClasses } from '@/components/ui/Button';
import { ROUTES } from '@/config/routes';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-surface-tint">
      <MarketingHeader />

      <main
        id="main-content"
        className="flex-1 flex items-center justify-center px-5 py-16"
      >
        <section className="w-full max-w-md rounded-2xl bg-surface border border-outline shadow-sm p-7 flex flex-col items-center text-center">
          <div className="w-11 h-11 rounded-full bg-surface-inset border border-outline text-ink-muted flex items-center justify-center mb-4">
            <SearchX className="w-5 h-5" aria-hidden="true" />
          </div>

          <p className="text-[11.5px] leading-[16px] font-semibold tracking-[0.04em] text-accent uppercase mb-2">
            404 · Page not found
          </p>

          <h1 className="font-headline text-[22px] leading-[28px] tracking-[-0.02em] font-semibold text-ink mb-2">
            We couldn&apos;t find that page
          </h1>

          <p className="text-[14px] leading-[1.6] text-ink-secondary mb-6">
            The link may be outdated or moved. Return to the Plamani homepage to continue.
          </p>

          <Link
            href={ROUTES.home}
            className={buttonClasses('primary', 'h-9 px-4 text-[13.5px] shadow-none')}
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to home</span>
          </Link>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
