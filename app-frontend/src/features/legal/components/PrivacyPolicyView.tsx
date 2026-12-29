import Link from 'next/link';
import { ROUTES } from '@/config/routes';
import { siteConfig } from '@/config/site.config';
import type { LegalTocItem } from '../types/legal.types';
import { LegalContactCard } from './LegalContactCard';
import { LegalPageShell } from './LegalPageShell';

const PRIVACY_TOC: ReadonlyArray<LegalTocItem> = [
  { id: 'overview', label: '1. Overview' },
  { id: 'data-we-use', label: '2. Data We Use' },
  { id: 'protection-sharing', label: '3. Protection & Sharing' },
  { id: 'retention-deletion', label: '4. Retention & Deletion' },
  { id: 'contact', label: '5. Contact' },
];

const PROTECTION_ITEMS: ReadonlyArray<string> = [
  'Data is encrypted in transit (HTTPS/TLS) and stored in access-controlled cloud infrastructure.',
  'Personal info, saved vendor records, and call notes are never sold, rented, or traded.',
  'No third-party ad networks, behavioral tracking SDKs, or analytics cookies.',
  'Google Sign-In data follows the Google API Services User Data Policy (Limited Use).',
];

export function PrivacyPolicyView() {
  return (
    <LegalPageShell
      title="Privacy Policy"
      subtitle={`${siteConfig.productName} · ${siteConfig.domain} · Last updated: ${siteConfig.policyLastUpdated}`}
      tocLabel="Privacy Policy Sections"
      tocItems={PRIVACY_TOC}
      activeFooterRoute="privacy"
    >
      <section id="overview" className="flex flex-col gap-2.5 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          1. Overview
        </h2>
        <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
          This Privacy Policy explains how {siteConfig.productName} handles your information in the{' '}
          {siteConfig.productName} Android application and on {siteConfig.domain}, including what data
          is collected, how it is used and protected, and how you can manage or delete it.
        </p>
      </section>

      <hr className="border-outline" />

      {/* TODO: Match Section 2 permissions and data disclosures against the production AndroidManifest.xml before publishing. */}
      <section id="data-we-use" className="flex flex-col gap-5 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          2. Data We Use
        </h2>

        <div className="flex flex-col gap-1">
          <h3 className="font-title text-[15px] leading-[22px] font-semibold text-ink">
            Account Sign-In
          </h3>
          <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
            Basic Google account details (name, email, profile photo URL, account ID) used to sign in
            and sync your workspace across devices. Voluntary business profile details (phone, company,
            services) may appear to other users for caller identification; saved lists and notes stay
            private.
          </p>
        </div>

        <div className="flex flex-col gap-1">
          <h3 className="font-title text-[15px] leading-[22px] font-semibold text-ink">
            Call Detection &amp; Call History
          </h3>
          <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
            With your permission, detects incoming calls (and outgoing calls where enabled by the app)
            to match numbers against saved vendors, display Caller ID details, and record call
            timestamps, direction, and duration in your private call timeline.
          </p>
        </div>

        <div className="flex flex-col gap-1">
          <h3 className="font-title text-[15px] leading-[22px] font-semibold text-ink">
            Saved Vendor Records
          </h3>
          <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
            Vendor names, phone numbers, companies, service tags, and follow-up notes you enter are
            stored locally on your device and synced securely to our backend server ({siteConfig.apiHost})
            when signed in.
          </p>
        </div>
      </section>

      <hr className="border-outline" />

      <section id="protection-sharing" className="flex flex-col gap-3.5 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          3. Protection &amp; Sharing
        </h2>
        <ul className="flex flex-col gap-2.5">
          {PROTECTION_ITEMS.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <span
                className="w-1.5 h-1.5 rounded-full bg-ink-muted shrink-0 mt-2"
                aria-hidden="true"
              />
              <span className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary">{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <hr className="border-outline" />

      <section id="retention-deletion" className="flex flex-col gap-2.5 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          4. Retention &amp; Deletion
        </h2>
        <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
          Your synced records remain active while your account is active. You can delete individual
          vendors, call logs, or notes inside the app at any time. To permanently delete your account
          and cloud data (profile, any voluntary business profile fields, synced vendor records, call
          logs, and notes), use our{' '}
          <Link href={ROUTES.deleteAccount} className="text-accent hover:underline">
            Account &amp; Data Deletion
          </Link>{' '}
          page or email{' '}
          <a href={`mailto:${siteConfig.supportEmail}`} className="text-accent hover:underline">
            {siteConfig.supportEmail}
          </a>
          . Verified requests are processed within 7 business days.
        </p>
      </section>

      <hr className="border-outline" />

      <section id="contact" className="flex flex-col gap-3.5 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          5. Contact
        </h2>
        <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
          For any privacy questions or data requests, reach out using the details below.
        </p>
        <LegalContactCard entityLabel="Developer" />
      </section>
    </LegalPageShell>
  );
}
