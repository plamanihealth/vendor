'use client';

import Link from 'next/link';
import { AlertCircle, RotateCw } from 'lucide-react';
import { Button, buttonClasses } from '@/components/ui/Button';
import { ROUTES } from '@/config/routes';

interface ErrorPageProps {
  reset: () => void;
}

export default function ErrorPage({ reset }: ErrorPageProps) {
  return (
    <main
      id="main-content"
      className="min-h-screen bg-surface-tint flex items-center justify-center px-6 py-20"
    >
      <section className="w-full max-w-md rounded-2xl bg-surface border border-outline shadow-sm p-8 flex flex-col items-center text-center">
        <div className="w-12 h-12 rounded-full bg-surface-inset border border-outline text-ink-muted flex items-center justify-center mb-5">
          <AlertCircle className="w-6 h-6" aria-hidden="true" />
        </div>

        <h1 className="font-headline text-[22px] leading-[28px] tracking-[-0.02em] font-bold text-ink mb-2">
          Something went wrong
        </h1>

        <p className="text-[14px] leading-[21px] text-ink-secondary mb-6">
          An unexpected error interrupted this page. Try reloading the view or return home.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            variant="primary"
            onClick={reset}
            className="px-5 py-2.5 text-[14px] shadow-none"
          >
            <RotateCw className="w-4 h-4" aria-hidden="true" />
            <span>Try again</span>
          </Button>
          <Link
            href={ROUTES.home}
            className={buttonClasses('secondary', 'px-5 py-2.5 shadow-none')}
          >
            Back to home
          </Link>
        </div>
      </section>
    </main>
  );
}
