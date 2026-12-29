/**
 * Centralized public environment configuration.
 * Never place secrets in NEXT_PUBLIC_* variables.
 */
function normalizeUrl(raw: string | undefined, fallback: string): string {
  const value = raw?.trim();
  if (!value) return fallback;
  return value.replace(/\/+$/, '');
}

export const env = {
  siteUrl: normalizeUrl(process.env.NEXT_PUBLIC_SITE_URL, 'https://vendor.plamani.com'),
  playStoreUrl: normalizeUrl(
    process.env.NEXT_PUBLIC_PLAY_STORE_URL,
    // TODO: Confirm final Google Play listing URL once published.
    'https://play.google.com/store/apps/details?id=com.plamani.vendor'
  ),
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || 'support@plamani.com',
  apiHost: process.env.NEXT_PUBLIC_API_HOST?.trim() || 'api.plamani.com',
} as const;
