import Link from 'next/link';
import {
  APP_NAME,
  DEVELOPER_NAME,
  NAV_LINKS,
  PACKAGE_NAME,
  ROUTES,
  SITE_URL,
  SUPPORT_EMAIL,
  SUPPORT_MAILTO,
} from '@/config/site';
import { GooglePlayButton } from './GooglePlayButton';
import { PlamaniLogo } from './PlamaniLogo';

export function SiteFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200 bg-[#011646] text-slate-300">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-3">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <PlamaniLogo size={36} />
              <div>
                <p className="text-base font-bold text-white">{APP_NAME}</p>
                <p className="text-xs text-slate-400">By {DEVELOPER_NAME}</p>
              </div>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-slate-300">
              Dedicated B2B vendor directory, follow-up call logger, and live Caller ID
              built for manufacturing teams, suppliers, and shop owners.
            </p>
            <p className="text-xs text-slate-400">
              Android Package:{' '}
              <code className="rounded bg-slate-900/70 px-1.5 py-0.5 text-slate-200">
                {PACKAGE_NAME}
              </code>
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              App &amp; Compliance
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {NAV_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-slate-300 transition-colors hover:text-white"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Download &amp; Support
            </h2>
            <div className="mt-4">
              <GooglePlayButton size="sm" />
            </div>
            <ul className="mt-4 space-y-2 text-sm">
              <li>
                <a
                  href={SUPPORT_MAILTO}
                  className="text-slate-300 transition-colors hover:text-white"
                >
                  {SUPPORT_EMAIL}
                </a>
              </li>
              <li>
                <Link
                  href={ROUTES.home}
                  className="text-slate-300 transition-colors hover:text-white"
                >
                  {SITE_URL.replace('https://', '')}
                </Link>
              </li>
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-slate-400">
              Zero third-party ads or behavioral tracking SDKs. Built for privacy-first B2B
              operations.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>
            &copy; {currentYear} {DEVELOPER_NAME}. All rights reserved.
          </p>
          <p>{APP_NAME} — Official Web &amp; Compliance Portal</p>
        </div>
      </div>
    </footer>
  );
}
