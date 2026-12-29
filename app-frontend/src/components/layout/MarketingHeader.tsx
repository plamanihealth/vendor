'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Inbox, LogOut } from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';
import { ORDER_PREVIEW_URLS, ROUTES } from '@/config/routes';
import { siteConfig } from '@/config/site.config';
import { useMockAuth } from '@/providers/MockAuthProvider';

/**
 * Sticky top header shared across marketing and legal pages.
 * Keeps strictly brand on the left and `Sign in` (or `PK` avatar menu) on the right.
 */
export function MarketingHeader() {
  const { isAuthenticated, user, openLoginDialog, signOut } = useMockAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
      }
    }

    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isMenuOpen]);

  return (
    <header className="sticky top-0 z-30 h-[60px] bg-surface-header backdrop-blur-md border-b border-outline">
      <div className="w-full h-full px-5 sm:px-8 lg:px-10 flex items-center justify-between gap-4">
        <Link
          href={ROUTES.home}
          aria-label={`${siteConfig.brandName} home`}
          className="inline-flex items-center rounded-md shrink-0"
        >
          <BrandMark size="xs" wordmarkText={siteConfig.brandName} />
        </Link>

        {!isAuthenticated || !user ? (
          <button
            type="button"
            onClick={openLoginDialog}
            className="inline-flex items-center justify-center h-8 px-3.5 rounded-lg bg-surface text-ink border border-outline-strong hover:bg-surface-inset text-[13px] leading-[18px] font-medium transition-colors duration-150 ease-out cursor-pointer shrink-0"
          >
            Sign in
          </button>
        ) : (
          <div className="relative shrink-0" ref={menuRef}>
            <button
              type="button"
              aria-label="Open account menu"
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              onClick={() => setIsMenuOpen((prev) => !prev)}
              className="w-8 h-8 rounded-full bg-accent-soft text-accent ring-1 ring-accent-border hover:ring-accent/50 flex items-center justify-center text-[11.5px] font-semibold transition-shadow cursor-pointer"
            >
              {user.initials}
            </button>

            {isMenuOpen && (
              <div
                role="menu"
                aria-label="Account menu"
                className="absolute right-0 top-10 z-40 w-[236px] max-w-[calc(100vw-24px)] rounded-xl bg-surface border border-outline shadow-lg overflow-hidden"
              >
                <div className="px-3.5 py-3 flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="w-8 h-8 rounded-full bg-accent-soft text-accent flex items-center justify-center text-[11.5px] font-semibold shrink-0"
                  >
                    {user.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] leading-[18px] font-semibold text-ink truncate">
                      {user.name}
                    </p>
                    <p className="text-[12px] leading-[16px] text-ink-muted truncate">
                      {user.email}
                    </p>
                  </div>
                </div>

                <hr className="border-outline" />

                <div className="p-1.5">
                  <Link
                    href={ORDER_PREVIEW_URLS.ready}
                    role="menuitem"
                    onClick={() => setIsMenuOpen(false)}
                    className="w-full px-2.5 py-2 rounded-lg text-[13px] leading-[18px] font-medium text-ink hover:bg-surface-inset flex items-center gap-2.5 transition-colors"
                  >
                    <Inbox className="w-4 h-4 text-ink-secondary shrink-0" aria-hidden="true" />
                    <span>Manage Order</span>
                  </Link>
                </div>

                <hr className="border-outline" />

                <div className="p-1.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      signOut();
                    }}
                    className="w-full px-2.5 py-2 rounded-lg text-[13px] leading-[18px] font-medium text-ink-secondary hover:text-ink hover:bg-surface-inset flex items-center gap-2.5 transition-colors cursor-pointer text-left"
                  >
                    <LogOut className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
