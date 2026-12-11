export const SITE_URL = 'https://vendor.plamani.com';
export const APP_NAME = 'Plamani Vendor';
export const PACKAGE_NAME = 'com.plamani.app';
export const DEVELOPER_NAME = 'Plamani';
export const SUPPORT_EMAIL = 'support@plamani.com';
export const SUPPORT_MAILTO = `mailto:${SUPPORT_EMAIL}`;
export const API_HOST = 'vendor-api.plamani.com';

// Swap this URL with a Google Play Closed Testing opt-in URL when sharing test builds.
export const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.plamani.app';

export const POLICY_LAST_UPDATED = 'December 11, 2026';

export const ROUTES = {
  home: '/',
  about: '/',
  privacy: '/privacy',
  terms: '/terms',
  deleteAccount: '/delete-account',
} as const;

export const SITE_LINKS = {
  home: SITE_URL,
  about: SITE_URL,
  privacy: `${SITE_URL}${ROUTES.privacy}`,
  terms: `${SITE_URL}${ROUTES.terms}`,
  deleteAccount: `${SITE_URL}${ROUTES.deleteAccount}`,
} as const;

export interface NavLinkItem {
  label: string;
  href: string;
}

export const NAV_LINKS: readonly NavLinkItem[] = [
  { label: 'Home', href: ROUTES.home },
  { label: 'Privacy Policy', href: ROUTES.privacy },
  { label: 'Terms of Service', href: ROUTES.terms },
  { label: 'Account Deletion', href: ROUTES.deleteAccount },
];
