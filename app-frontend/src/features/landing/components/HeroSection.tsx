import { buttonClasses } from '@/components/ui/Button';
import { GooglePlayIcon } from '@/components/ui/GooglePlayIcon';
import { siteConfig } from '@/config/site.config';
import { PhoneMockup } from './PhoneMockup';

export function HeroSection() {
  return (
    <section className="relative bg-surface-tint border-b border-outline py-12 sm:py-16 lg:py-20 overflow-hidden">
      {/* Ultra-subtle radial-masked hairline grid */}
      <div
        className="bg-subtle-grid pointer-events-none absolute inset-0"
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-[54fr_46fr] items-center gap-10 lg:gap-14">
          <div className="flex flex-col items-start gap-5">
            <h1 className="font-display text-[30px] sm:text-[36px] lg:text-[42px] font-semibold leading-[1.12] tracking-[-0.025em] text-ink text-balance max-w-[500px]">
              Know who is calling. Keep every order clear.
            </h1>

            <p className="text-[14.5px] lg:text-[15px] leading-[1.6] text-ink-secondary text-pretty max-w-[440px]">
              {siteConfig.description}
            </p>

            <div className="flex flex-col items-start gap-3 pt-1">
              <a
                href={siteConfig.playStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses('primary', 'h-10 px-4 text-[13.5px] font-medium rounded-lg')}
              >
                <GooglePlayIcon className="w-4 h-4" />
                <span>Get it on Google Play</span>
              </a>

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
