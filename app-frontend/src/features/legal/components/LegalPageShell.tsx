import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { MarketingHeader } from '@/components/layout/MarketingHeader';
import { SiteFooter, type FooterActiveRoute } from '@/components/layout/SiteFooter';
import { ROUTES } from '@/config/routes';
import type { LegalTocItem } from '../types/legal.types';
import { LegalToc } from './LegalToc';

interface LegalPageShellProps {
  title: string;
  subtitle: string;
  tocLabel: string;
  tocItems: ReadonlyArray<LegalTocItem>;
  activeFooterRoute: FooterActiveRoute;
  children: ReactNode;
}

export function LegalPageShell({
  title,
  subtitle,
  tocLabel,
  tocItems,
  activeFooterRoute,
  children,
}: LegalPageShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <MarketingHeader />

      <main id="main-content" className="flex-1">
        <section className="relative bg-surface-tint border-b border-outline py-9 lg:py-11 overflow-hidden">
          <div
            className="bg-subtle-grid pointer-events-none absolute inset-0"
            aria-hidden="true"
          />
          <div className="relative z-10 max-w-5xl mx-auto px-5 sm:px-8 flex flex-col items-start gap-2.5">
            <Link
              href={ROUTES.home}
              className="inline-flex items-center gap-1.5 text-[13px] leading-[20px] font-medium text-accent hover:underline rounded"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to home</span>
            </Link>

            <h1 className="font-display text-[28px] leading-[1.15] lg:text-[34px] tracking-[-0.025em] font-semibold text-ink text-balance pt-0.5">
              {title}
            </h1>

            <p className="text-[13px] leading-[20px] text-ink-muted">{subtitle}</p>
          </div>
        </section>

        <section className="bg-surface py-10 lg:py-16">
          <div className="max-w-5xl mx-auto px-5 sm:px-8">
            <div className="grid grid-cols-1 md:grid-cols-[185px_1fr] gap-8 lg:gap-12 items-start">
              <LegalToc items={tocItems} ariaLabel={tocLabel} />
              <article className="max-w-[650px] flex flex-col gap-8">
                {children}
              </article>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter activeRoute={activeFooterRoute} />
    </div>
  );
}
