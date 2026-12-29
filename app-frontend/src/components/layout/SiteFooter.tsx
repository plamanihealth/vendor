import Link from 'next/link';
import { BrandMark } from '@/components/ui/BrandMark';
import { ROUTES } from '@/config/routes';
import { siteConfig } from '@/config/site.config';
import { cn } from '@/utils/cn';

export type FooterActiveRoute = 'privacy' | 'terms' | 'delete-account';

interface SiteFooterProps {
  activeRoute?: FooterActiveRoute;
}

const FOOTER_LINKS: ReadonlyArray<{
  key: FooterActiveRoute;
  label: string;
  href: string;
}> = [
  { key: 'privacy', label: 'Privacy Policy', href: ROUTES.privacy },
  { key: 'terms', label: 'Terms of Service', href: ROUTES.terms },
  { key: 'delete-account', label: 'Account Deletion', href: ROUTES.deleteAccount },
];

export function SiteFooter({ activeRoute }: SiteFooterProps) {
  return (
    <footer className="bg-surface border-t border-outline py-5">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5">
          <BrandMark size="sm" wordmarkText={siteConfig.brandName} />
          <span className="h-3.5 w-px bg-outline mx-1 hidden sm:inline-block" aria-hidden="true" />
          <span className="text-[13px] leading-[18px] text-ink-muted">
            © {siteConfig.copyrightYear} {siteConfig.brandName} · {siteConfig.domain}
          </span>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          {FOOTER_LINKS.map((item) => {
            const isActive = item.key === activeRoute;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'text-[13px] leading-[18px] transition-colors duration-150 ease-out',
                  isActive ? 'font-medium text-ink' : 'text-ink-muted hover:text-ink'
                )}
              >
                {item.label}
              </Link>
            );
          })}
          <a
            href={`mailto:${siteConfig.supportEmail}`}
            className="text-[13px] leading-[18px] text-ink-muted hover:text-ink transition-colors duration-150 ease-out"
          >
            Support
          </a>
        </nav>
      </div>
    </footer>
  );
}
