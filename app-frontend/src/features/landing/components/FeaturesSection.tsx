import { Fragment } from 'react';
import {
  BookOpen,
  FilePenLine,
  Package,
  Phone,
  PhoneCall,
  StickyNote,
} from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { cn } from '@/utils/cn';
import { DIRECTORY_CATEGORIES, ORDER_PROGRESS_STEPS } from '../constants';

export function FeaturesSection() {
  return (
    <section
      id="features"
      className="bg-surface border-b border-outline py-14 lg:py-18 scroll-mt-[60px]"
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="max-w-xl mb-9">
          <h2 className="font-headline text-[24px] lg:text-[28px] leading-[1.2] tracking-[-0.02em] font-semibold text-ink mb-2.5 text-balance">
            Built for every vendor you work with
          </h2>
          <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
            Replace mixed personal contacts and cluttered chats — across suppliers, contractors, distributors, and service teams.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          {/* Card 1 */}
          <article className="h-full rounded-xl bg-surface border border-outline p-6 shadow-[var(--shadow-card)] flex flex-col justify-between gap-5">
            <div className="flex flex-col items-start gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-accent-tint text-accent flex items-center justify-center">
                <Phone className="w-[18px] h-[18px]" aria-hidden="true" />
              </div>
              <h3 className="font-title text-[16px] leading-[24px] tracking-[-0.015em] font-semibold text-ink pt-0.5">
                Live Business Caller ID
              </h3>
              <p className="text-[14px] leading-[1.6] text-ink-secondary text-pretty">
                See the vendor&apos;s name, company, category, and last note right on screen when a call arrives.
              </p>
            </div>
            <div className="rounded-lg bg-surface-inset border border-outline px-3.5 py-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-1.5 h-1.5 rounded-full bg-success shrink-0" aria-hidden="true" />
                <span className="text-[13px] leading-[18px] font-medium text-ink truncate">
                  Mehta Traders · Calling
                </span>
              </div>
              <span className="w-6 h-6 rounded-md bg-accent-soft text-accent flex items-center justify-center shrink-0">
                <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </div>
          </article>

          {/* Card 2 */}
          <article className="h-full rounded-xl bg-surface border border-outline p-6 shadow-[var(--shadow-card)] flex flex-col justify-between gap-5">
            <div className="flex flex-col items-start gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-accent-tint text-accent flex items-center justify-center">
                <BookOpen className="w-[18px] h-[18px]" aria-hidden="true" />
              </div>
              <h3 className="font-title text-[16px] leading-[24px] tracking-[-0.015em] font-semibold text-ink pt-0.5">
                Separate Vendor Directory
              </h3>
              <p className="text-[14px] leading-[1.6] text-ink-secondary text-pretty">
                Keep business contacts organized by company and work category, outside your personal phonebook.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {DIRECTORY_CATEGORIES.map((category) => (
                <span
                  key={category}
                  className="px-2.5 py-1 rounded-full bg-surface-inset border border-outline text-[12px] leading-[16px] font-medium text-ink-secondary"
                >
                  {category}
                </span>
              ))}
            </div>
          </article>

          {/* Card 3 */}
          <article className="h-full rounded-xl bg-surface border border-outline p-6 shadow-[var(--shadow-card)] flex flex-col justify-between gap-5">
            <div className="flex flex-col items-start gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-accent-tint text-accent flex items-center justify-center">
                <FilePenLine className="w-[18px] h-[18px]" aria-hidden="true" />
              </div>
              <h3 className="font-title text-[16px] leading-[24px] tracking-[-0.015em] font-semibold text-ink pt-0.5">
                Call History &amp; Follow-Up Notes
              </h3>
              <p className="text-[14px] leading-[1.6] text-ink-secondary text-pretty">
                Log call outcomes and keep quotes, deadlines, and promises tied to every vendor timeline.
              </p>
            </div>
            <div className="rounded-lg bg-surface-inset border border-outline px-3.5 py-2 flex items-center gap-2">
              <StickyNote className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
              <span className="text-[13px] leading-[18px] text-ink-secondary">
                Yesterday · Confirm quote &amp; delivery schedule
              </span>
            </div>
          </article>

          {/* Card 4 */}
          <article className="h-full rounded-xl bg-surface border border-outline p-6 shadow-[var(--shadow-card)] flex flex-col justify-between gap-5">
            <div className="flex flex-col items-start gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-accent-tint text-accent flex items-center justify-center">
                <Package className="w-[18px] h-[18px]" aria-hidden="true" />
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <h3 className="font-title text-[16px] leading-[24px] tracking-[-0.015em] font-semibold text-ink">
                  Simple Order Room
                </h3>
                <StatusBadge tone="accent">Preview</StatusBadge>
              </div>
              <p className="text-[14px] leading-[1.6] text-ink-secondary text-pretty">
                Share one clean link for order status, job progress, proof files, and messages — no extra app needed.
              </p>
            </div>
            <div className="rounded-lg bg-surface-inset border border-outline px-3 py-2.5 flex items-center justify-between gap-2">
              {ORDER_PROGRESS_STEPS.map((step, index) => (
                <Fragment key={step.label}>
                  {index > 0 && (
                    <span className="flex-1 h-px bg-outline-strong" aria-hidden="true" />
                  )}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'w-1.5 h-1.5 rounded-full shrink-0',
                        step.isCurrent ? 'bg-accent' : 'bg-success'
                      )}
                    />
                    <span
                      className={cn(
                        'text-[12px] leading-[16px] font-medium',
                        step.isCurrent ? 'text-accent' : 'text-ink'
                      )}
                    >
                      {step.label}
                    </span>
                  </div>
                </Fragment>
              ))}
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
