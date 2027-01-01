export type AppDownloadMode = 'play_store' | 'apk' | 'coming_soon';

/**
 * Centralized public environment configuration.
 * Never place secrets in NEXT_PUBLIC_* variables.
 */
function normalizeUrl(raw: string | undefined, fallback: string): string {
  const value = raw?.trim();
  if (!value) return fallback;
  return value.replace(/\/+$/, '');
}

function resolveDownloadMode(raw: string | undefined): AppDownloadMode {
  const value = raw?.trim().toLowerCase();
  if (value === 'apk' || value === 'coming_soon' || value === 'play_store') {
    return value;
  }
  return 'play_store';
}

export const env = {
  siteUrl: normalizeUrl(process.env.NEXT_PUBLIC_SITE_URL, 'https://vendor.plamani.com'),
  downloadMode: resolveDownloadMode(process.env.NEXT_PUBLIC_DOWNLOAD_MODE),
  playStoreUrl: normalizeUrl(
    process.env.NEXT_PUBLIC_PLAY_STORE_URL,
    'https://play.google.com/store/apps/details?id=com.plamani.app'
  ),
  apkUrl: normalizeUrl(process.env.NEXT_PUBLIC_APK_URL, ''),
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || 'support@plamani.com',
  apiHost: process.env.NEXT_PUBLIC_API_HOST?.trim() || 'vendor-api.plamani.com',
} as const;
