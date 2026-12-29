import { siteConfig } from '@/config/site.config';

interface LegalContactCardProps {
  entityLabel?: string;
}

export function LegalContactCard({ entityLabel = 'Developer' }: LegalContactCardProps) {
  return (
    <div className="rounded-xl bg-surface-inset border border-outline px-4 py-3.5 flex flex-col gap-1.5 text-[13.5px] leading-[20px] text-ink-secondary">
      <p>
        <span className="text-ink font-medium">{entityLabel}:</span> {siteConfig.developerName}
      </p>
      <p>
        <span className="text-ink font-medium">App:</span> {siteConfig.productName} ({siteConfig.packageId})
      </p>
      <p>
        <span className="text-ink font-medium">Email:</span>{' '}
        <a
          href={`mailto:${siteConfig.supportEmail}`}
          className="text-accent hover:underline"
        >
          {siteConfig.supportEmail}
        </a>
      </p>
    </div>
  );
}
