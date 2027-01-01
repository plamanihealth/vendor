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
  'Personal info, saved business contacts, call notes, and reminders are never sold, rented, or traded.',
  'No third-party ad networks, behavioral tracking SDKs, analytics cookies, or third-party crash/diagnostic reporting SDKs are included in the app.',
  'Google Sign-In data follows the Google API Services User Data Policy (Limited Use).',
];

const PERMISSION_ITEMS: ReadonlyArray<{ title: string; description: string }> = [
  {
    title: 'Direct Calling (CALL_PHONE)',
    description:
      'Used only when you tap to place a call to a saved contact inside the app. If permission is not granted (or for USSD/MMI codes), the app falls back to the standard Android dialer.',
  },
  {
    title: 'Call Detection & Caller ID Overlay (READ_PHONE_STATE, CallScreeningService, SYSTEM_ALERT_WINDOW)',
    description:
      'Android call-state detection and our registered CallScreeningService match incoming and outgoing calls against contacts you saved in Plamani Vendor without blocking or delaying calls. An optional overlay card displays the contact name and your latest note during calls. No call audio or call recordings are accessed.',
  },
  {
    title: 'Recent Outgoing Call Matching (READ_CALL_LOG)',
    description:
      'Declared specifically to read the most recent outgoing call number (within the last 25 seconds) when the Android system event does not include it, so calls to saved business contacts can be identified and added to your in-app business call history. Only calls matching contacts you saved in Plamani Vendor are stored in your in-app business call history; your full OS dialer call log is not synced to our servers.',
  },
  {
    title: 'Notifications & Follow-Up Alarms (POST_NOTIFICATIONS, SCHEDULE_EXACT_ALARM, RECEIVE_BOOT_COMPLETED)',
    description:
      'Optional notifications deliver your scheduled follow-up reminders and backup Caller ID cards when the floating overlay is disabled. Exact alarm and boot-completed receivers reschedule your saved reminders after a device restart.',
  },
  {
    title: 'Permissions We Do Not Request',
    description:
      'READ_CONTACTS, WRITE_CONTACTS, WRITE_CALL_LOG, PROCESS_OUTGOING_CALLS, READ_SMS, and RECORD_AUDIO are not requested (explicitly removed or omitted in AndroidManifest.xml). Your personal phonebook contacts are not read or uploaded in bulk.',
  },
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
          {siteConfig.productName} Android application ({siteConfig.packageId}) and on{' '}
          {siteConfig.domain}, including what data is collected, how it is used and protected, and
          how you can manage or delete it. {siteConfig.productName} is intended for business use and
          is not directed to children under 13.
        </p>
      </section>

      <hr className="border-outline" />

      <section id="data-we-use" className="flex flex-col gap-5 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          2. Data We Use &amp; Android Permissions
        </h2>

        <div className="flex flex-col gap-1">
          <h3 className="font-title text-[15px] leading-[22px] font-semibold text-ink">
            Account Sign-In
          </h3>
          <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
            Basic Google account details (name, email, profile photo URL, and Google account ID) and
            any profile fields you choose to save (company name, phone number) are used solely to
            sign you in and sync your private workspace across devices. In v1.0, caller
            identification matches only your own saved business contacts — your profile, contact
            list, tags, and notes stay private to your account.
          </p>
        </div>

        <div className="flex flex-col gap-1">
          <h3 className="font-title text-[15px] leading-[22px] font-semibold text-ink">
            Saved Business Contacts, Call Notes &amp; Reminders
          </h3>
          <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
            Business contact names, phone numbers, companies, private tags, call notes, follow-up
            reminders, and in-app business call history (timestamp, direction, and duration for
            saved contacts only) are stored locally on your device and synced securely over HTTPS to
            our backend server ({siteConfig.apiHost}) when signed in. Personal phonebook contacts are
            not read or uploaded in bulk.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <h3 className="font-title text-[15px] leading-[22px] font-semibold text-ink">
            Android Permissions
          </h3>
          <ul className="flex flex-col gap-3">
            {PERMISSION_ITEMS.map((item) => (
              <li key={item.title} className="flex items-start gap-2.5">
                <span
                  className="w-1.5 h-1.5 rounded-full bg-ink-muted shrink-0 mt-2"
                  aria-hidden="true"
                />
                <span className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary">
                  <span className="font-medium text-ink">{item.title}:</span> {item.description}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <hr className="border-outline" />

      <section id="protection-sharing" className="flex flex-col gap-3.5 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          3. Protection, Diagnostics &amp; Sharing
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
          contacts, in-app business call history entries, notes, or follow-up reminders inside the
          app at any time. To permanently delete your account and cloud data (profile, synced
          business contacts, private tags, in-app business call history, notes, and follow-up
          reminders), use our{' '}
          <Link href={ROUTES.deleteAccount} className="text-accent hover:underline">
            Account &amp; Data Deletion
          </Link>{' '}
          page or email{' '}
          <a href={`mailto:${siteConfig.supportEmail}`} className="text-accent hover:underline">
            {siteConfig.supportEmail}
          </a>
          . Verified requests are processed within 7 business days, and encrypted server backups
          rotate out automatically on our backup retention cycle after deletion.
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
