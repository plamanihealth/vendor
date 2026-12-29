import { buttonClasses } from '@/components/ui/Button';
import { GooglePlayIcon } from '@/components/ui/GooglePlayIcon';
import { siteConfig } from '@/config/site.config';

export function ClosingBanner() {
  return (
    <section className="bg-surface py-14 lg:py-16">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="rounded-2xl bg-gradient-to-r from-banner-start to-banner-end border border-banner-border shadow-[var(--shadow-banner)] px-6 py-8 sm:px-9 sm:py-10 lg:px-12 lg:py-11 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="flex flex-col gap-2 max-w-lg">
            <h2 className="font-headline text-[22px] lg:text-[26px] leading-[1.2] tracking-[-0.02em] font-semibold text-ink text-balance">
              Keep every vendor and order clear.
            </h2>
            <p className="text-[14px] lg:text-[14.5px] leading-[1.6] text-ink-secondary text-pretty">
              Privacy-first local storage with no bulk contact uploads. Free to start on Android.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 shrink-0">
            <a
              href={siteConfig.playStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses('primary', 'h-10 px-4 text-[13.5px] font-medium rounded-lg')}
            >
              <GooglePlayIcon className="w-4 h-4" />
              <span>Get it on Google Play</span>
            </a>

            <a
              href={`mailto:${siteConfig.supportEmail}`}
              className="text-[13.5px] leading-[20px] font-medium text-accent hover:underline transition-colors duration-150 ease-out"
            >
              Contact support
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
