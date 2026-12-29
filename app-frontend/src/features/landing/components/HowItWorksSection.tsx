import { ONBOARDING_STEPS } from '../constants';

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="bg-surface-tint border-b border-outline py-14 lg:py-18 scroll-mt-[60px]"
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="text-center mb-10">
          <h2 className="font-headline text-[24px] lg:text-[28px] leading-[1.2] tracking-[-0.02em] font-semibold text-ink text-balance">
            Simple from day one
          </h2>
        </div>

        <div className="relative">
          <div
            className="hidden md:block absolute top-[18px] left-0 right-0 h-px bg-outline z-0"
            aria-hidden="true"
          />

          <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
            {ONBOARDING_STEPS.map((step) => (
              <div key={step.number} className="flex flex-col items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-accent-tint border border-accent-border text-accent flex items-center justify-center ring-8 ring-surface-tint">
                  <span className="text-[13px] leading-[18px] font-semibold tabular-nums">
                    {step.number}
                  </span>
                </div>
                <h3 className="font-title text-[16px] leading-[24px] tracking-[-0.015em] font-semibold text-ink">
                  {step.title}
                </h3>
                <p className="text-[14px] leading-[1.6] text-ink-secondary text-pretty">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
