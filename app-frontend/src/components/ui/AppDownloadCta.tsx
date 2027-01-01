import { Clock, Download } from 'lucide-react';
import { buttonClasses } from '@/components/ui/Button';
import { GooglePlayIcon } from '@/components/ui/GooglePlayIcon';
import { siteConfig } from '@/config/site.config';
import { cn } from '@/utils/cn';

interface AppDownloadCtaProps {
  className?: string;
}

const CTA_SIZE_CLASSES = 'h-10 px-4 text-[13.5px] font-medium rounded-lg';

/**
 * Renders the primary Android download CTA based on `siteConfig.downloadMode`.
 * Switch `NEXT_PUBLIC_DOWNLOAD_MODE` between `play_store`, `apk`, and `coming_soon`
 * to avoid linking to an unpublished store listing.
 */
export function AppDownloadCta({ className }: AppDownloadCtaProps) {
  if (siteConfig.downloadMode === 'apk' && siteConfig.apkUrl) {
    return (
      <a
        href={siteConfig.apkUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(buttonClasses('primary', CTA_SIZE_CLASSES), className)}
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Download Android APK</span>
      </a>
    );
  }

  if (siteConfig.downloadMode === 'coming_soon' || siteConfig.downloadMode === 'apk') {
    return (
      <span
        role="status"
        className={cn(
          'inline-flex items-center justify-center gap-2 bg-surface text-ink-secondary border border-outline-strong select-none',
          CTA_SIZE_CLASSES,
          className
        )}
      >
        <Clock className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
        <span>Coming soon on Google Play</span>
      </span>
    );
  }

  return (
    <a
      href={siteConfig.playStoreUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(buttonClasses('primary', CTA_SIZE_CLASSES), className)}
    >
      <GooglePlayIcon className="w-4 h-4" />
      <span>Get it on Google Play</span>
    </a>
  );
}
