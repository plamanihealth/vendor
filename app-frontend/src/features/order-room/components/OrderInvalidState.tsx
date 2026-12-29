import Link from 'next/link';
import { Link2Off } from 'lucide-react';
import { buttonClasses } from '@/components/ui/Button';
import { ROUTES } from '@/config/routes';

export function OrderInvalidState() {
  return (
    <main
      id="main-content"
      className="min-h-[100dvh] w-full bg-surface-tint flex items-center justify-center p-4"
    >
      <section
        aria-labelledby="invalid-link-title"
        className="w-full max-w-[380px] rounded-2xl bg-surface border border-outline shadow-sm p-6 sm:p-7 flex flex-col items-center text-center"
      >
        <div className="w-11 h-11 rounded-full bg-surface-inset border border-outline text-ink-muted flex items-center justify-center mb-4">
          <Link2Off className="w-5 h-5" aria-hidden="true" />
        </div>

        <h1
          id="invalid-link-title"
          className="font-body text-[17px] leading-[24px] font-medium tracking-[-0.01em] text-ink mb-2"
        >
          This order link is no longer active
        </h1>

        <p className="text-[13.5px] leading-[20px] text-ink-secondary mb-6">
          Ask the sender for a fresh link from the Plamani Android app.
        </p>

        <Link
          href={ROUTES.home}
          className={buttonClasses('secondary', 'h-9 px-4')}
        >
          Back to home
        </Link>
      </section>
    </main>
  );
}
