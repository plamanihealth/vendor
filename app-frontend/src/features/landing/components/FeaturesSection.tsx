import {
  BellRing,
  BookOpen,
  CalendarClock,
  FilePenLine,
  Phone,
  PhoneCall,
  StickyNote,
} from 'lucide-react';
import { DIRECTORY_CATEGORIES } from '../constants';

export function FeaturesSection() {
  return (
    <section
      id="features"
      className="bg-surface border-b border-outline py-14 lg:py-16 scroll-mt-[60px]"
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="max-w-xl mb-9">
          <h2 className="font-headline text-[24px] lg:text-[28px] leading-[1.2] tracking-[-0.02em] font-semibold text-ink mb-2.5 text-balance">
            Built for every vendor you work with
          </h2>
          <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
            Replace mixed personal contacts and forgotten callbacks — across suppliers, buyers, transporters, contractors, and distributors.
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
                See the contact&apos;s name, memory tag, and latest note right on screen when a saved business call arrives.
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
                Separate B2B Directory
              </h3>
              <p className="text-[14px] leading-[1.6] text-ink-secondary text-pretty">
                Keep business contacts organized with private memory tags, completely outside your personal phonebook.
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
                Call History &amp; Notes
              </h3>
              <p className="text-[14px] leading-[1.6] text-ink-secondary text-pretty">
                Track recent and missed business calls, and attach quotes, updates, and quick notes to every contact timeline.
              </p>
            </div>
            <div className="rounded-lg bg-surface-inset border border-outline px-3.5 py-2 flex items-center gap-2">
              <StickyNote className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
              <span className="text-[13px] leading-[18px] text-ink-secondary">
                Yesterday · Confirm quote &amp; callback time
              </span>
            </div>
          </article>

          {/* Card 4 */}
          <article className="h-full rounded-xl bg-surface border border-outline p-6 shadow-[var(--shadow-card)] flex flex-col justify-between gap-5">
            <div className="flex flex-col items-start gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-accent-tint text-accent flex items-center justify-center">
                <BellRing className="w-[18px] h-[18px]" aria-hidden="true" />
              </div>
              <h3 className="font-title text-[16px] leading-[24px] tracking-[-0.015em] font-semibold text-ink pt-0.5">
                Follow-Up Reminders
              </h3>
              <p className="text-[14px] leading-[1.6] text-ink-secondary text-pretty">
                Add dated reminders straight from any note, spot overdue callbacks at a glance, and mark them done in one tap.
              </p>
            </div>
            <div className="rounded-lg bg-surface-inset border border-outline px-3.5 py-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <CalendarClock className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                <span className="text-[13px] leading-[18px] font-medium text-ink truncate">
                  Today, 6:30 PM · Follow up with Rahul
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[12px] leading-[16px] font-medium text-accent shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-hidden="true" />
                Due today
              </span>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
