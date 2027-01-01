import Link from 'next/link';
import { Mail } from 'lucide-react';
import { buttonClasses } from '@/components/ui/Button';
import { ROUTES } from '@/config/routes';
import { siteConfig } from '@/config/site.config';
import type { LegalTocItem } from '../types/legal.types';
import { LegalContactCard } from './LegalContactCard';
import { LegalPageShell } from './LegalPageShell';

const DELETE_ACCOUNT_TOC: ReadonlyArray<LegalTocItem> = [
  { id: 'request-deletion', label: '1. Request Deletion' },
  { id: 'data-deleted', label: '2. Data Deleted' },
  { id: 'timeframe', label: '3. Timeframe' },
  { id: 'local-device-data', label: '4. Local Device Data' },
  { id: 'contact', label: '5. Contact' },
];

const DELETED_DATA_ITEMS: ReadonlyArray<string> = [
  'Google Sign-In profile link (name, email address, profile photo URL, and Google account ID)',
  'Optional profile fields you entered (company name and phone number)',
  'Your private synced business contact directory entries',
  'Synced in-app business call history records',
  'Synced call notes and private tags',
  'Follow-up reminders and scheduled status',
];

const DELETION_SUBJECT = 'Plamani Vendor Account Deletion Request';
const DELETION_MAILTO = `mailto:${siteConfig.supportEmail}?subject=${encodeURIComponent(DELETION_SUBJECT)}`;

export function DeleteAccountView() {
  return (
    <LegalPageShell
      title="Account & Data Deletion"
      subtitle={`${siteConfig.productName} · ${siteConfig.domain} · ${siteConfig.packageId}`}
      tocLabel="Account Deletion Sections"
      tocItems={DELETE_ACCOUNT_TOC}
      activeFooterRoute="delete-account"
    >
      <section id="request-deletion" className="flex flex-col gap-4 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          1. How to Request Cloud Account Deletion
        </h2>
        <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
          You can request permanent deletion of your {siteConfig.productName} account and all
          associated cloud data directly from this page without logging in or reinstalling the app.
          Send an email from your registered Google Sign-In address to{' '}
          <a href={`mailto:${siteConfig.supportEmail}`} className="text-accent hover:underline">
            {siteConfig.supportEmail}
          </a>
          .
        </p>

        <div className="rounded-xl bg-surface-inset border border-outline px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-col gap-1">
            <p className="text-[15px] leading-[20px] font-semibold text-ink">Request by Email</p>
            <p className="text-[14px] leading-[21px] text-ink-secondary">
              Subject: {DELETION_SUBJECT}
            </p>
            <p className="text-[14px] leading-[21px] text-ink-muted">
              Send from your registered Google email so we can verify ownership.
            </p>
          </div>

          <a
            href={DELETION_MAILTO}
            className={buttonClasses('primary', 'h-9 px-4 rounded-lg text-[13px] shadow-none shrink-0')}
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            <span>Email Support</span>
          </a>
        </div>

        <p className="text-[14px] leading-[21px] text-ink-muted text-pretty">
          No email app configured? Write directly to{' '}
          <a href={`mailto:${siteConfig.supportEmail}`} className="text-accent hover:underline">
            {siteConfig.supportEmail}
          </a>{' '}
          using the subject above and include your registered Google email.
        </p>
      </section>

      <hr className="border-outline" />

      <section id="data-deleted" className="flex flex-col gap-4 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          2. Cloud Data Deleted
        </h2>
        <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
          Once ownership is verified, we permanently delete these server-side records linked to your
          account:
        </p>
        <ul className="flex flex-col gap-3">
          {DELETED_DATA_ITEMS.map((item) => (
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

      <section id="timeframe" className="flex flex-col gap-3 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          3. Processing Timeframe &amp; What Stays Untouched
        </h2>
        <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
          Verified deletion requests are completed within 7 business days of receiving your email,
          and you will receive a confirmation reply once the deletion is finished.
        </p>
        <p className="text-[14px] leading-[21px] text-ink-muted text-pretty">
          Note: Your device&apos;s native Android contacts and OS dialer call history are not modified
          or deleted by our cloud deletion process.
        </p>
      </section>

      <hr className="border-outline" />

      <section id="local-device-data" className="flex flex-col gap-4 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          4. Clearing Local Device Data Anytime
        </h2>
        <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
          {siteConfig.productName} keeps an offline-first local copy of your business contacts,
          in-app business call history, notes, private tags, and follow-up reminders on your Android
          device. You can erase all local app data immediately at any time by:
        </p>
        <ol className="flex flex-col gap-3">
          <li className="flex items-start gap-3">
            <span className="text-[14px] leading-[26px] font-semibold text-ink shrink-0 tabular-nums">
              1.
            </span>
            <span className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary">
              Uninstalling {siteConfig.productName} from your device, or
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="text-[14px] leading-[26px] font-semibold text-ink shrink-0 tabular-nums">
              2.
            </span>
            <span className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary">
              Opening Android Settings → Apps → {siteConfig.productName} → Storage → Clear storage.
            </span>
          </li>
        </ol>
      </section>

      <hr className="border-outline" />

      <section id="contact" className="flex flex-col gap-4 scroll-mt-20">
        <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-ink">
          5. Need Help
        </h2>
        <p className="text-[14px] lg:text-[14.5px] leading-[1.65] text-ink-secondary text-pretty">
          Before or after requesting deletion, review our{' '}
          <Link href={ROUTES.privacy} className="text-accent hover:underline">
            Privacy Policy
          </Link>{' '}
          or{' '}
          <Link href={ROUTES.terms} className="text-accent hover:underline">
            Terms of Service
          </Link>
          , or email{' '}
          <a href={`mailto:${siteConfig.supportEmail}`} className="text-accent hover:underline">
            {siteConfig.supportEmail}
          </a>
          .
        </p>
        <LegalContactCard entityLabel="Developer" />
      </section>
    </LegalPageShell>
  );
}
