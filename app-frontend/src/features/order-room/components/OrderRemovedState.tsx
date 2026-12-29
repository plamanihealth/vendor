import Link from 'next/link';
import { Lock } from 'lucide-react';
import { buttonClasses } from '@/components/ui/Button';
import { ROUTES } from '@/config/routes';
import { MOCK_REMOVED_EMAIL } from '../constants';

interface OrderRemovedStateProps {
  onSwitchAccount: () => void;
}

export function OrderRemovedState({ onSwitchAccount }: OrderRemovedStateProps) {
  return (
    <main
      id="main-content"
      className="min-h-[100dvh] w-full bg-surface-tint flex items-center justify-center p-4"
    >
      <section
        aria-labelledby="access-removed-title"
        className="w-full max-w-[380px] rounded-2xl bg-surface border border-outline shadow-sm p-6 sm:p-7 flex flex-col items-center text-center"
      >
        <div className="w-11 h-11 rounded-full bg-surface-inset border border-outline text-ink-muted flex items-center justify-center mb-4">
          <Lock className="w-5 h-5" aria-hidden="true" />
        </div>

        <h1
          id="access-removed-title"
          className="font-body text-[17px] leading-[24px] font-medium tracking-[-0.01em] text-ink mb-2"
        >
          Access removed
        </h1>

        <p className="text-[13.5px] leading-[20px] text-ink-secondary mb-6">
          Signed in as <span className="text-ink font-medium">{MOCK_REMOVED_EMAIL}</span>. You no
          longer have access to this order.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={onSwitchAccount}
            className={buttonClasses('primary', 'h-9 px-4 text-[13px] shadow-none')}
          >
            Switch account
          </button>
          <Link
            href={ROUTES.home}
            className="text-[13px] leading-[20px] font-medium text-accent hover:underline"
          >
            Back to home
          </Link>
        </div>
      </section>
    </main>
  );
}
