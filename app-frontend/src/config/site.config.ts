import { env } from './env';

/**
 * Centralized brand, app, domain, and legal metadata.
 * Update placeholder values marked with TODO before production launch.
 */
export const siteConfig = {
  brandName: 'Plamani',
  productName: 'Plamani Vendor',
  shortName: 'Plamani',
  domain: 'vendor.plamani.com',
  url: env.siteUrl,
  locale: 'en_IN',
  themeColor: '#0B65D1',
  backgroundColor: '#FFFFFF',
  tagline: 'Know who is calling. Keep every order clear.',
  description:
    'A dedicated B2B vendor directory with live Caller ID on Android — plus one clean shareable link to track orders, jobs, and updates with any vendor.',
  playStoreUrl: env.playStoreUrl,
  copyrightYear: 2026,

  // Legal & Google Play listing metadata
  // TODO: Replace with registered legal entity / developer name before publishing.
  developerName: 'Plamani',
  // TODO: Confirm production Android applicationId in build.gradle / Play Console.
  packageId: 'com.plamani.vendor',
  // TODO: Confirm active monitored support mailbox before launch.
  supportEmail: env.supportEmail,
  // TODO: Confirm production API hostname before launch.
  apiHost: env.apiHost,
  // TODO: Update effective date when legal policies are finalized and published.
  policyLastUpdated: 'December 27, 2026',

  // Social share & icon assets in /public
  // TODO: Replace /og-image.png with final designed brand artwork before launch if desired.
  ogImagePath: '/og-image.png',
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageAlt: 'Plamani Vendor — B2B vendor directory, live Caller ID, and Order Room preview',
} as const;
