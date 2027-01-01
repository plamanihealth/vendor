import { BellRing, PhoneCall, StickyNote } from 'lucide-react';
import { AppDownloadCta } from '@/components/ui/AppDownloadCta';
import { siteConfig } from '@/config/site.config';
import { HERO_FEATURE_PILLS } from '../constants';
import { PhoneMockup } from './PhoneMockup';

const PILL_ICONS = {
  'caller-id': PhoneCall,
  'call-notes': StickyNote,
  'follow-ups': BellRing,
} as const;

export function HeroSection() {
  return (
    <section className="relative bg-surface-tint border-b border-outline py-7 sm:py-8 lg:py-9 overflow-hidden">
      {/* Ultra-subtle radial-masked hairline grid */}
      <div
        className="bg-subtle-grid pointer-events-none absolute inset-0"
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-5xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] items-center gap-8 lg:gap-10">
          <div className="flex flex-col items-start gap-4">
            <h1 className="font-display text-[30px] sm:text-[36px] lg:text-[42px] font-semibold leading-[1.12] tracking-[-0.025em] text-ink text-balance max-w-[490px]">
              Know who is calling. Never miss a follow-up.
            </h1>

            <p className="text-[14.5px] lg:text-[15px] leading-[1.6] text-ink-secondary text-pretty max-w-[430px]">
              {siteConfig.description}
            </p>

            <ul
              aria-label="Key capabilities"
              className="flex flex-wrap items-center gap-2 pt-0.5"
            >
              {HERO_FEATURE_PILLS.map((pill) => {
                const Icon = PILL_ICONS[pill.id];
                return (
                  <li
                    key={pill.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface border border-outline shadow-[var(--shadow-bubble)] text-[12px] leading-[16px] font-medium text-ink-body"
                  >
                    <Icon className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                    <span>{pill.label}</span>
                  </li>
                );
              })}
            </ul>

            <div className="flex flex-col items-start gap-2.5 pt-1.5">
              <AppDownloadCta />

              <p className="text-[12.5px] leading-[18px] text-ink-muted">
                Free on Android · Works offline · No ads
              </p>
            </div>
          </div>

          <PhoneMockup />
        </div>
      </div>
    </section>
  );
}
