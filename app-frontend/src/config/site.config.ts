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
  tagline: 'Know who is calling. Never miss a follow-up.',
  description:
    'A dedicated B2B contact directory with live Caller ID on Android — keep business calls, quick notes, and follow-up reminders organized in one place.',
  downloadMode: env.downloadMode,
  playStoreUrl: env.playStoreUrl,
  apkUrl: env.apkUrl,
  copyrightYear: 2026,

  // Legal & Google Play listing metadata
  // TODO: Confirm developerName matches Play Console listing name.
  developerName: 'Plamani',
  packageId: 'com.plamani.app',
  // TODO: Confirm active monitored support mailbox before launch.
  supportEmail: env.supportEmail,
  apiHost: env.apiHost,
  policyLastUpdated: 'January 1, 2027',

  // Social share & icon assets in /public
  // TODO: Replace /assets/plamani_cover.jpg with a dedicated 1200x630 Plamani Vendor OG image.
  ogImagePath: '/assets/plamani_cover.jpg',
  ogImageWidth: 1472,
  ogImageHeight: 704,
  ogImageAlt: 'Plamani Vendor — Live Caller ID, B2B contacts, call notes, and follow-up reminders',
} as const;
