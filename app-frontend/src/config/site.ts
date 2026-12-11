export const SITE_URL = 'https://vendor.plamani.com';
export const APP_NAME = 'Plamani Vendor';
export const PACKAGE_NAME = 'com.plamani.app';
export const DEVELOPER_NAME = 'Plamani';
export const SUPPORT_EMAIL = 'support@plamani.com';
export const API_HOST = 'vendor-api.plamani.com';

// Swap this URL with a Google Play Closed Testing opt-in URL when sharing test builds.
export const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.plamani.app';

export const POLICY_LAST_UPDATED = 'December 11, 2026';

export interface NavLinkItem {
  label: string;
  href: string;
}

export const NAV_LINKS: readonly NavLinkItem[] = [
  { label: 'Home', href: '/' },
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Terms of Service', href: '/terms' },
  { label: 'Account Deletion', href: '/delete-account' },
];
