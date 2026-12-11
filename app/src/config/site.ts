export const WEB_BASE_URL = 'https://vendor.plamani.com';
export const SUPPORT_EMAIL = 'support@plamani.com';

export const EXTERNAL_LINKS = {
  home: WEB_BASE_URL,
  about: WEB_BASE_URL,
  privacy: `${WEB_BASE_URL}/privacy`,
  terms: `${WEB_BASE_URL}/terms`,
  supportMailto: `mailto:${SUPPORT_EMAIL}`,
} as const;
