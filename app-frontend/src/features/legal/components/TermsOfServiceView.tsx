import Link from 'next/link';
import { ROUTES } from '@/config/routes';
import { siteConfig } from '@/config/site.config';
import type { LegalTocItem } from '../types/legal.types';
import { LegalContactCard } from './LegalContactCard';
import { LegalPageShell } from './LegalPageShell';

const TERMS_TOC: ReadonlyArray<LegalTocItem> = [
  { id: 'acceptance', label: '1. Acceptance' },
  { id: 'eligible-use', label: '2. Eligible Use' },
  { id: 'responsibilities', label: '3. Responsibilities' },
  { id: 'acceptable-use', label: '4. Acceptable Use' },
  { id: 'availability', label: '5. Availability' },
  { id: 'intellectual-property', label: '6. Intellectual Property' },
  { id: 'liability', label: '7. Liability' },
  { id: 'termination-contact', label: '8. Termination & Contact' },
];

const RESPONSIBILITY_ITEMS: ReadonlyArray<string> = [
  'Ensuring phone numbers, business contact data, private tags, in-app business call history, follow-up notes, and reminders you store or sync comply with applicable privacy, telecom, and data-protection laws.',
  'Obtaining any notices or consents required from your contacts before storing or sharing their business details.',
  'Safeguarding your Google account credentials and the Android device on which Plamani Vendor is installed.',
];

const ACCEPTABLE_USE_ITEMS: ReadonlyArray<string> = [
  'Attempting to reverse engineer, disrupt, scrape, overload, or bypass authentication and rate limits on our servers.',
  'Using the application for spam calling, harassment, unlawful surveillance, or storing prohibited or unlawful content.',
  'Impersonating another person, company, or registered business profile.',
];

export function TermsOfServiceView() {
  return (
    <LegalPageShell
      title="Terms of Service"
      subtitle={`${siteConfig.productName} · ${siteConfig.domain} · Last updated: ${siteConfig.policyLastUpdated}`}
      tocLabel="Terms of Service Sections"
      tocItems={TERMS_TOC}
      activeFooterRoute="terms"
    >
      <section id="acceptance" className="flex flex-col gap-3 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          1. Acceptance of Terms
        </h2>
        <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
          By installing, accessing, or using the {siteConfig.productName} mobile application (
          {siteConfig.packageId}) or visiting {siteConfig.domain}, you agree to these Terms of
          Service and our{' '}
          <Link href={ROUTES.privacy} className="text-accent hover:underline">
            Privacy Policy
          </Link>
          . If you do not agree, please do not use the application or services.
        </p>
      </section>

      <hr className="border-outline" />

      <section id="eligible-use" className="flex flex-col gap-3 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          2. Eligible Business &amp; Commercial Use
        </h2>
        <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
          {siteConfig.productName} is designed for B2B vendor directory management, contact
          organization, call tracking, and live Caller ID by businesses, suppliers, procurement teams,
          and authorized representatives. You must be legally capable of entering into a binding
          agreement and authorized to manage the business contact records you enter.
        </p>
      </section>

      <hr className="border-outline" />

      <section id="responsibilities" className="flex flex-col gap-4 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          3. User Responsibilities &amp; Lawful Records
        </h2>
        <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
          You retain ownership of the vendor details, call notes, and business contact records you
          create within {siteConfig.productName}. You are solely responsible for:
        </p>
        <ul className="flex flex-col gap-3">
          {RESPONSIBILITY_ITEMS.map((item) => (
            <li key={item} className="flex items-start gap-3">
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

      <section id="acceptable-use" className="flex flex-col gap-4 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          4. Acceptable Use
        </h2>
        <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
          You agree not to misuse {siteConfig.productName} or its supporting services, including:
        </p>
        <ul className="flex flex-col gap-3">
          {ACCEPTABLE_USE_ITEMS.map((item) => (
            <li key={item} className="flex items-start gap-3">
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

      <section id="availability" className="flex flex-col gap-3 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          5. Service Availability (&ldquo;As Is&rdquo;)
        </h2>
        <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
          {siteConfig.productName} is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo;
          basis without warranties of any kind, whether express or implied. Caller ID overlay
          visibility and call-state detection may depend on Android OS version, device manufacturer
          battery policies, and user-granted permissions. We reserve the right to update, modify, or
          discontinue features to maintain reliability and security.
        </p>
      </section>

      <hr className="border-outline" />

      <section id="intellectual-property" className="flex flex-col gap-3 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          6. Intellectual Property
        </h2>
        <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
          The {siteConfig.productName} name, brand logos, software code, interface designs, and
          associated trademarks remain the exclusive property of {siteConfig.developerName} (
          {siteConfig.domain}). These Terms do not grant you ownership of any{' '}
          {siteConfig.developerName} intellectual property.
        </p>
      </section>

      <hr className="border-outline" />

      <section id="liability" className="flex flex-col gap-3 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          7. Limitation of Liability
        </h2>
        <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
          To the maximum extent permitted by applicable law, {siteConfig.developerName} shall not be
          liable for any indirect, incidental, special, consequential, or punitive damages, or any
          loss of profits, revenue, or data arising out of your use or inability to use{' '}
          {siteConfig.productName}.
        </p>
      </section>

      <hr className="border-outline" />

      <section id="termination-contact" className="flex flex-col gap-4 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          8. Termination &amp; Contact Information
        </h2>
        <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
          You may stop using {siteConfig.productName} at any time by uninstalling the app and
          requesting cloud account deletion via our{' '}
          <Link href={ROUTES.deleteAccount} className="text-accent hover:underline">
            Account &amp; Data Deletion
          </Link>{' '}
          page. For questions regarding these Terms, contact us at{' '}
          <a href={`mailto:${siteConfig.supportEmail}`} className="text-accent hover:underline">
            {siteConfig.supportEmail}
          </a>
          .
        </p>
        <LegalContactCard entityLabel="Provider" />
      </section>
    </LegalPageShell>
  );
}
