import Constants from 'expo-constants';

export type AppProfile = 'dev' | 'prod';

interface ExpoExtraConfig {
  appProfile?: unknown;
  apiUrl?: unknown;
  usesCleartextTraffic?: unknown;
  googleWebClientId?: unknown;
  googleAndroidClientId?: unknown;
  googleIosClientId?: unknown;
}

const PRODUCTION_API_URL = 'https://vendor-api.plamani.com';

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function getExtra(): ExpoExtraConfig {
  const fromExpoConfig = Constants.expoConfig?.extra as ExpoExtraConfig | undefined;
  if (fromExpoConfig) {
    return fromExpoConfig;
  }
  const manifestFallback = (
    Constants as unknown as { manifest2?: { extra?: { expoClient?: { extra?: ExpoExtraConfig } } } }
  ).manifest2?.extra?.expoClient?.extra;
  return manifestFallback ?? {};
}

const extra = getExtra();

function resolveProfile(): AppProfile {
  const raw = readString(extra.appProfile).toLowerCase();
  if (raw === 'dev' || raw === 'prod') {
    return raw;
  }
  return __DEV__ ? 'dev' : 'prod';
}

const profile = resolveProfile();
const isDev = profile === 'dev';
const isProd = profile === 'prod';

function resolveApiUrl(): string {
  if (isProd) {
    const rawProdUrl = readString(extra.apiUrl).replace(/\/+$/, '');
    if (
      rawProdUrl.startsWith('https://') &&
      !rawProdUrl.includes('localhost') &&
      !rawProdUrl.includes('127.0.0.1') &&
      !rawProdUrl.includes('10.0.2.2')
    ) {
      return rawProdUrl;
    }
    return PRODUCTION_API_URL;
  }

  const rawDevUrl =
    readString(extra.apiUrl) || readString(process.env.EXPO_PUBLIC_API_URL);
  const cleaned = rawDevUrl.replace(/\/+$/, '');
  if (!cleaned) {
    throw new Error(
      'Missing extra.apiUrl for dev profile. Check app.config.ts / EXPO_PUBLIC_API_URL.'
    );
  }
  return cleaned;
}

export interface MobileAppConfig {
  readonly profile: AppProfile;
  readonly isDev: boolean;
  readonly isProd: boolean;
  readonly apiUrl: string;
  readonly googleWebClientId: string;
  readonly googleAndroidClientId: string;
  readonly googleIosClientId: string;
}

export const appConfig: MobileAppConfig = {
  profile,
  isDev,
  isProd,
  apiUrl: resolveApiUrl(),
  googleWebClientId:
    readString(extra.googleWebClientId) ||
    readString(process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID),
  googleAndroidClientId:
    readString(extra.googleAndroidClientId) ||
    readString(process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID),
  googleIosClientId:
    readString(extra.googleIosClientId) ||
    readString(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID),
};
