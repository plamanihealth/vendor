import type { Metadata } from 'next';
import Link from 'next/link';
import {
  API_HOST,
  APP_NAME,
  DEVELOPER_NAME,
  PACKAGE_NAME,
  POLICY_LAST_UPDATED,
  ROUTES,
  SITE_LINKS,
  SITE_URL,
  SUPPORT_EMAIL,
  SUPPORT_MAILTO,
} from '@/config/site';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: `Privacy Policy for ${APP_NAME} (${PACKAGE_NAME}) by ${DEVELOPER_NAME}. Learn how Google Sign-In, contacts, call logs, and vendor records are handled.`,
  alternates: {
    canonical: SITE_LINKS.privacy,
  },
  openGraph: {
    url: SITE_LINKS.privacy,
  },
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <header className="border-b border-slate-200 pb-6">
          <p className="text-xs font-bold uppercase tracking-widest text-[#0A66C2]">
            Legal &amp; Compliance
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#011646]">
            Privacy Policy — {APP_NAME}
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            <strong>Effective / Last Updated:</strong> {POLICY_LAST_UPDATED} &bull;{' '}
            <strong>App:</strong> {APP_NAME} (<code>{PACKAGE_NAME}</code>) &bull;{' '}
            <strong>Developer:</strong> {DEVELOPER_NAME} (
            <Link href={ROUTES.home} className="text-[#0A66C2] underline">
              vendor.plamani.com
            </Link>
            )
          </p>
        </header>

        <div className="mt-8 space-y-8 text-sm leading-relaxed text-slate-700 sm:text-base">
          <section className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">1. Overview</h2>
            <p>
              {DEVELOPER_NAME} (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;)
              provides the <strong>{APP_NAME}</strong> Android mobile application (
              <code>{PACKAGE_NAME}</code>) and this accompanying informational website at{' '}
              <code>{SITE_URL}</code>. This Privacy Policy explains what information the
              application accesses, why it is needed, how it is stored and protected, and
              how you can control or delete your data.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900">
              2. Information Collected &amp; Android Permissions Used
            </h2>
            <p>
              {APP_NAME} requests only the data and device permissions required to provide
              B2B vendor directory management, call logging, and live Caller ID features:
            </p>

            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="font-bold text-slate-900">
                  A. Google Sign-In Account Data
                </h3>
                <p className="mt-1">
                  When you sign in with Google, we receive your{' '}
                  <strong>name, email address, profile photo URL, and Google account
                  identifier</strong>. This data is used strictly to authenticate your
                  account and sync your vendor directory, call logs, and notes securely
                  across your devices. If you voluntarily add your business phone number,
                  company name, and services to your profile, those public business
                  profile fields may be displayed to other {APP_NAME} users who save or
                  call that phone number for B2B caller identification, while your saved
                  vendor list, call logs, and follow-up notes remain strictly private to
                  your account.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="font-bold text-slate-900">
                  B. Contacts (<code>READ_CONTACTS</code>)
                </h3>
                <p className="mt-1">
                  With your permission, {APP_NAME} accesses your device contacts{' '}
                  <strong>locally on the device</strong> solely to merge saved contact
                  names, company names, and job titles with matching vendor profiles when
                  displaying Caller ID cards and vendor details.{' '}
                  <strong>
                    Your full personal address book is never uploaded to our servers.
                  </strong>
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="font-bold text-slate-900">
                  C. Phone State, Call Logs &amp; Overlay (
                  <code>READ_CALL_LOG</code>, <code>READ_PHONE_STATE</code>,{' '}
                  <code>SYSTEM_ALERT_WINDOW</code>)
                </h3>
                <p className="mt-1">
                  With your explicit permission (and, on supported Android versions, the
                  Caller ID &amp; Spam role), {APP_NAME} detects incoming and outgoing calls
                  to match phone numbers against your saved vendor directory, display the
                  floating Caller ID card (or heads-up notification fallback), and record
                  call timestamps, direction, and durations in your private vendor log.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="font-bold text-slate-900">
                  D. User-Entered Business Data
                </h3>
                <p className="mt-1">
                  Vendor names, business phone numbers, company names, service tags, memory
                  notes, call logs, and follow-up notes that you create in the app are
                  stored locally on your device in an offline-first SQLite database and
                  synced securely to our API backend at <code>{API_HOST}</code>.
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">
              3. How Data Is Used, Stored &amp; Protected
            </h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong>Encrypted in Transit:</strong> All communication between the mobile
                app and <code>https://{API_HOST}</code> is encrypted using HTTPS/TLS.
              </li>
              <li>
                <strong>Protected Cloud Storage:</strong> Synced account, vendor, call
                log, and note records are stored in access-controlled, encrypted cloud
                infrastructure.
              </li>
              <li>
                <strong>No Sale or Rental of Data:</strong> We never sell, rent, or trade
                your personal information, contacts, or vendor directory to third parties.
              </li>
              <li>
                <strong>Zero Ads &amp; Zero Behavioral Analytics SDKs:</strong> {APP_NAME}{' '}
                contains no third-party advertising networks, behavioral tracking SDKs, or
                analytics cookies.
              </li>
              <li>
                <strong>Google API Services User Data Policy:</strong> Our use of
                information received from Google Sign-In adheres to the Google API Services
                User Data Policy, including Limited Use requirements.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">
              4. Data Retention &amp; Deletion
            </h2>
            <p>
              We retain your account and synced business records for as long as your{' '}
              {APP_NAME} account remains active. You may delete individual vendors, call
              logs, or notes directly inside the mobile app at any time.
            </p>
            <p>
              To request permanent deletion of your entire {APP_NAME} account and all
              associated cloud data, please follow the instructions on our{' '}
              <Link href={ROUTES.deleteAccount} className="font-semibold text-[#0A66C2] underline">
                Account &amp; Data Deletion page
              </Link>{' '}
              or email{' '}
              <a
                href={SUPPORT_MAILTO}
                className="font-semibold text-[#0A66C2] underline"
              >
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">
              5. Your Rights &amp; Contact Information
            </h2>
            <p>
              Depending on your jurisdiction, you have the right to access, correct,
              export, or request deletion of the personal and business data associated with
              your account. For privacy inquiries or data requests, contact {DEVELOPER_NAME}{' '}
              support at:
            </p>
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-sm">
              <p>
                <strong>Developer:</strong> {DEVELOPER_NAME}
              </p>
              <p>
                <strong>Application:</strong> {APP_NAME} (<code>{PACKAGE_NAME}</code>)
              </p>
              <p>
                <strong>Email:</strong>{' '}
                <a
                  href={SUPPORT_MAILTO}
                  className="font-semibold text-[#0A66C2] underline"
                >
                  {SUPPORT_EMAIL}
                </a>
              </p>
            </div>
          </section>
        </div>
      </article>
    </div>
  );
}
