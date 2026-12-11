import type { Metadata } from 'next';
import Link from 'next/link';
import { Clock, Mail, Smartphone, Trash2 } from 'lucide-react';
import {
  APP_NAME,
  DEVELOPER_NAME,
  PACKAGE_NAME,
  ROUTES,
  SITE_LINKS,
  SUPPORT_EMAIL,
  SUPPORT_MAILTO,
} from '@/config/site';

export const metadata: Metadata = {
  title: 'Account & Data Deletion',
  description: `How to request permanent deletion of your ${APP_NAME} (${PACKAGE_NAME}) account and associated cloud and local device data.`,
  alternates: {
    canonical: SITE_LINKS.deleteAccount,
  },
  openGraph: {
    url: SITE_LINKS.deleteAccount,
  },
};

const MAILTO_DELETE_HREF = `${SUPPORT_MAILTO}?subject=${encodeURIComponent(
  'Plamani Vendor Account Deletion Request'
)}&body=${encodeURIComponent(
  'Hello Plamani Support,\n\nPlease permanently delete my Plamani Vendor account and all associated cloud data.\n\nRegistered Google Email: \n'
)}`;

export default function DeleteAccountPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <header className="border-b border-slate-200 pb-6">
          <p className="text-xs font-bold uppercase tracking-widest text-[#0A66C2]">
            Google Play Data Safety
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#011646]">
            Account &amp; Data Deletion — {APP_NAME}
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            <strong>App:</strong> {APP_NAME} (<code>{PACKAGE_NAME}</code>) &bull;{' '}
            <strong>Developer:</strong> {DEVELOPER_NAME}
          </p>
        </header>

        <div className="mt-8 space-y-8 text-sm leading-relaxed text-slate-700 sm:text-base">
          <section className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">
              How to Request Permanent Cloud Account Deletion
            </h2>
            <p>
              You can request permanent deletion of your <strong>{APP_NAME}</strong>{' '}
              account and all associated cloud records at any time by sending an email from
              your registered Google Sign-In email address to{' '}
              <a
                href={SUPPORT_MAILTO}
                className="font-semibold text-[#0A66C2] underline"
              >
                {SUPPORT_EMAIL}
              </a>
              .
            </p>

            <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <p className="font-bold text-[#011646]">
                    Send Deletion Request by Email
                  </p>
                  <p className="text-sm text-slate-600">
                    Include subject:{' '}
                    <code>Plamani Vendor Account Deletion Request</code> and send from
                    your registered Google account email so we can verify ownership.
                  </p>
                </div>
                <a
                  href={MAILTO_DELETE_HREF}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0A66C2] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0853a0]"
                >
                  <Mail className="h-4 w-4" />
                  <span>Email {SUPPORT_EMAIL}</span>
                </a>
              </div>
            </div>
          </section>

          <section className="grid gap-5 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center gap-2.5 text-slate-900">
                <Trash2 className="h-5 w-5 text-[#0A66C2]" />
                <h2 className="text-base font-bold">Cloud Data Deleted</h2>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                Once verified, we permanently delete all server-side records linked to your
                account:
              </p>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                <li>Google Sign-In profile link (name, email, avatar URL, Google ID)</li>
                <li>Your private synced vendor directory entries</li>
                <li>Synced vendor call log records</li>
                <li>Synced vendor call notes and memory tags</li>
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center gap-2.5 text-slate-900">
                <Clock className="h-5 w-5 text-[#0A66C2]" />
                <h2 className="text-base font-bold">Processing Timeframe</h2>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                All verified deletion requests are completed permanently within{' '}
                <strong>7 business days</strong> of receiving your email, and you will
                receive a confirmation reply once the deletion is complete.
              </p>
              <p className="mt-3 text-xs text-slate-500">
                Note: Your device&rsquo;s native Android phone contacts and OS dialer call
                history are never modified or deleted by our cloud deletion process.
              </p>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2.5 text-slate-900">
              <Smartphone className="h-5 w-5 text-[#0A66C2]" />
              <h2 className="text-lg font-bold">Clearing Local Device Data Anytime</h2>
            </div>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              {APP_NAME} stores an offline-first SQLite copy of your vendor directory, call
              logs, and notes on your Android device. You can erase all local app data
              immediately at any time by:
            </p>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
              <li>
                Uninstalling the <strong>{APP_NAME}</strong> app from your device, or
              </li>
              <li>
                Opening Android <strong>Settings &rarr; Apps &rarr; {APP_NAME} &rarr;
                Storage &rarr; Clear storage</strong>.
              </li>
            </ol>
          </section>

          <section className="border-t border-slate-200 pt-6 text-sm text-slate-600">
            Need help before deleting your account? Review our{' '}
            <Link href={ROUTES.privacy} className="font-semibold text-[#0A66C2] underline">
              Privacy Policy
            </Link>{' '}
            or email{' '}
            <a
              href={SUPPORT_MAILTO}
              className="font-semibold text-[#0A66C2] underline"
            >
              {SUPPORT_EMAIL}
            </a>
            .
          </section>
        </div>
      </article>
    </div>
  );
}
