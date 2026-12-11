import type { Metadata } from 'next';
import Link from 'next/link';
import {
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
  title: 'Terms of Service',
  description: `Terms of Service for using ${APP_NAME} (${PACKAGE_NAME}) provided by ${DEVELOPER_NAME}.`,
  alternates: {
    canonical: SITE_LINKS.terms,
  },
  openGraph: {
    url: SITE_LINKS.terms,
  },
};

export default function TermsOfServicePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <header className="border-b border-slate-200 pb-6">
          <p className="text-xs font-bold uppercase tracking-widest text-[#0A66C2]">
            Legal &amp; Compliance
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#011646]">
            Terms of Service — {APP_NAME}
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            <strong>Effective / Last Updated:</strong> {POLICY_LAST_UPDATED} &bull;{' '}
            <strong>App:</strong> {APP_NAME} (<code>{PACKAGE_NAME}</code>) &bull;{' '}
            <strong>Provider:</strong> {DEVELOPER_NAME}
          </p>
        </header>

        <div className="mt-8 space-y-8 text-sm leading-relaxed text-slate-700 sm:text-base">
          <section className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">1. Acceptance of Terms</h2>
            <p>
              By installing, accessing, or using the <strong>{APP_NAME}</strong> mobile
              application (<code>{PACKAGE_NAME}</code>) or visiting{' '}
              <code>{SITE_URL}</code>, you agree to be bound by these Terms of Service and
              our{' '}
              <Link href={ROUTES.privacy} className="font-semibold text-[#0A66C2] underline">
                Privacy Policy
              </Link>
              . If you do not agree, please do not use the application or services.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">
              2. Eligible Business &amp; Commercial Use
            </h2>
            <p>
              {APP_NAME} is designed for B2B vendor directory management, supplier contact
              organization, call tracking, and live Caller ID by manufacturing businesses,
              procurement teams, suppliers, and authorized business representatives. You must
              be legally capable of entering into a binding agreement and authorized to
              manage the business contact records you enter into the app.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">
              3. User Responsibilities &amp; Lawful Handling of Records
            </h2>
            <p>
              You retain ownership of the vendor details, call notes, and business contact
              records you create within {APP_NAME}. You are solely responsible for:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                Ensuring that any phone numbers, business contact data, call logs, and
                follow-up notes you store or sync comply with all applicable privacy,
                telecommunications, and data-protection laws in your jurisdiction.
              </li>
              <li>
                Obtaining any notices or consents required from your contacts before
                storing or sharing their business details.
              </li>
              <li>
                Safeguarding your Google account credentials and the Android device on
                which {APP_NAME} is installed.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">4. Acceptable Use</h2>
            <p>You agree not to misuse {APP_NAME} or its supporting services, including:</p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                Attempting to reverse engineer, disrupt, scrape, overload, or bypass
                authentication and rate limits on our servers.
              </li>
              <li>
                Using the application for spam calling, harassment, unlawful surveillance,
                or storing prohibited or unlawful content.
              </li>
              <li>
                Impersonating another person, company, or registered business profile.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">
              5. Service Availability (&ldquo;As Is&rdquo;)
            </h2>
            <p>
              During early access and ongoing production operation, {APP_NAME} is provided
              on an <strong>&ldquo;as is&rdquo; and &ldquo;as available&rdquo;</strong>{' '}
              basis without warranties of any kind, whether express or implied. Caller ID
              overlay visibility and call-state detection may depend on Android OS version,
              device manufacturer battery policies, and user-granted permissions. We
              reserve the right to update, modify, or discontinue features to maintain
              reliability and security.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">
              6. Intellectual Property
            </h2>
            <p>
              The {APP_NAME} name, brand logos, software code, interface designs, and
              associated trademarks remain the exclusive property of {DEVELOPER_NAME} (
              <Link href={ROUTES.home} className="text-[#0A66C2] underline">
                vendor.plamani.com
              </Link>
              ). These Terms do not grant you ownership of any {DEVELOPER_NAME}{' '}
              intellectual property.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">
              7. Limitation of Liability
            </h2>
            <p>
              To the maximum extent permitted by applicable law, {DEVELOPER_NAME} shall not
              be liable for any indirect, incidental, special, consequential, or punitive
              damages, or any loss of profits, revenue, or data arising out of your use or
              inability to use {APP_NAME}.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">
              8. Termination &amp; Contact Information
            </h2>
            <p>
              You may stop using {APP_NAME} at any time by uninstalling the app and
              requesting cloud account deletion via our{' '}
              <Link href={ROUTES.deleteAccount} className="font-semibold text-[#0A66C2] underline">
                Account Deletion page
              </Link>
              . For questions regarding these Terms, please contact us at{' '}
              <a
                href={SUPPORT_MAILTO}
                className="font-semibold text-[#0A66C2] underline"
              >
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
