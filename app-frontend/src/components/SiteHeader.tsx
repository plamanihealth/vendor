'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { APP_NAME, NAV_LINKS, ROUTES } from '@/config/site';
import { GooglePlayButton } from './GooglePlayButton';
import { PlamaniLogo } from './PlamaniLogo';

export function SiteHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (href: string): boolean => {
    if (href === ROUTES.home) {
      return pathname === '/' || pathname === '/index.html';
    }
    return pathname === href || pathname === `${href}.html` || pathname === `${href}/`;
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link
          href={ROUTES.home}
          className="flex items-center gap-3 text-slate-900 transition-opacity hover:opacity-90"
          onClick={() => setMobileMenuOpen(false)}
        >
          <PlamaniLogo size={38} />
          <div className="flex flex-col">
            <span className="text-base font-bold leading-tight tracking-tight text-[#011646]">
              {APP_NAME}
            </span>
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              B2B Caller ID &amp; Directory
            </span>
          </div>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isActive(item.href)
                  ? 'bg-blue-50 text-[#0A66C2]'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <GooglePlayButton size="sm" />
        </div>

        <button
          type="button"
          aria-expanded={mobileMenuOpen}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 md:hidden"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileMenuOpen ? (
        <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-2 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive(item.href)
                    ? 'bg-blue-50 text-[#0A66C2]'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <GooglePlayButton
              size="sm"
              className="mt-2 justify-center"
              onClick={() => setMobileMenuOpen(false)}
            />
          </nav>
        </div>
      ) : null}
    </header>
  );
}
