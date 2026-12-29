'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';
import { Button } from '@/components/ui/Button';
import { GoogleGlyph } from '@/components/ui/GoogleGlyph';
import { ROUTES } from '@/config/routes';

interface LoginDialogProps {
  onContinue: () => void;
  onClose?: () => void;
  subtitle?: string;
  helperNote?: string;
  showBackHome?: boolean;
}

/**
 * Shared Google-only sign-in dialog used both as an overlay modal from
 * `MarketingHeader` and inside the `/order` login gate.
 */
export function LoginDialog({
  onContinue,
  onClose,
  subtitle = 'Anyone with this link can sign in with Google to view updates, send messages, and appear in the viewed list.',
  helperNote = 'Opened inside WhatsApp? If sign-in is blocked, tap ⋮ and choose Open in Chrome.',
  showBackHome = false,
}: LoginDialogProps) {
  useEffect(() => {
    if (!onClose) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose?.();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-dialog-title"
      className="relative w-full max-w-[390px] rounded-2xl bg-surface border border-outline shadow-2xl p-6 sm:p-7 flex flex-col items-center text-center"
    >
      {onClose && (
        <Button
          variant="icon"
          aria-label="Close sign in dialog"
          onClick={onClose}
          className="absolute right-3 top-3 w-8 h-8"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </Button>
      )}

      <div className="mb-4">
        <BrandMark size="lg" showWordmark={false} />
      </div>

      <h2
        id="login-dialog-title"
        className="font-headline text-[19px] leading-[26px] tracking-[-0.02em] font-semibold text-ink mb-2"
      >
        {showBackHome ? 'Sign in to open this order' : 'Sign in to Plamani'}
      </h2>

      <p className="text-[13.5px] leading-[1.55] text-ink-secondary mb-5">
        {subtitle}
      </p>

      <button
        type="button"
        onClick={onContinue}
        className="w-full h-11 rounded-lg bg-surface border border-outline-strong hover:bg-surface-inset hover:shadow-sm transition-all duration-150 ease-out flex items-center justify-center gap-2.5 px-4 cursor-pointer"
      >
        <GoogleGlyph className="w-[18px] h-[18px]" />
        <span className="text-[13.5px] leading-[20px] font-medium text-ink">
          Continue with Google
        </span>
      </button>

      {helperNote && (
        <div className="w-full mt-3 rounded-lg bg-surface-inset border border-outline px-3 py-2 text-left">
          <p className="text-[12px] leading-[17px] text-ink-muted">{helperNote}</p>
        </div>
      )}

      <p className="text-[11.5px] leading-[16px] text-ink-muted mt-3">
        UI preview mode — mock Google sign-in only.
      </p>

      <div
        className={
          showBackHome
            ? 'w-full mt-5 pt-4 border-t border-outline flex items-center justify-between gap-3'
            : 'w-full mt-4 pt-3.5 border-t border-outline flex items-center justify-center gap-2'
        }
      >
        {showBackHome && (
          <Link
            href={ROUTES.home}
            className="text-[12px] leading-[18px] text-ink-muted hover:text-ink transition-colors duration-150"
          >
            ← Back to home
          </Link>
        )}
        <div className="flex items-center gap-2 text-[12px] leading-[18px]">
          <Link href={ROUTES.privacy} className="text-accent hover:underline">
            Privacy
          </Link>
          <span className="text-ink-muted" aria-hidden="true">
            ·
          </span>
          <Link href={ROUTES.terms} className="text-accent hover:underline">
            Terms
          </Link>
        </div>
      </div>
    </section>
  );
}
