/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import type { ConfigContext, ExpoConfig } from 'expo/config';

type AppProfile = 'dev' | 'prod';

function resolveProfile(): AppProfile {
  const raw = process.env.APP_PROFILE?.trim().toLowerCase();
  if (raw === 'dev' || raw === 'prod') {
    return raw;
  }
  if (raw && raw.length > 0) {
    throw new Error(
      `Invalid APP_PROFILE "${process.env.APP_PROFILE}". Expected "dev" or "prod".`
    );
  }
  return 'dev';
}

function parseEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) {
    return {};
  }
  const result: Record<string, string> = {};
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) {
      continue;
    }
    const key = line.slice(0, eqIdx).trim();
    if (!key) {
      continue;
    }
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

const activeProfile = resolveProfile();
const projectRoot = __dirname;
const baseDotEnv = parseEnvFile(path.join(projectRoot, '.env'));
const profileDotEnv = parseEnvFile(path.join(projectRoot, `.env.${activeProfile}`));

// Precedence: explicit shell/EAS env vars > .env.<profile> > .env
for (const [key, value] of Object.entries(profileDotEnv)) {
  const current = process.env[key];
  const cameFromBaseDotEnv = current !== undefined && baseDotEnv[key] === current;
  if (current === undefined || current === '' || cameFromBaseDotEnv) {
    process.env[key] = value;
  }
}

for (const [key, value] of Object.entries(baseDotEnv)) {
  if (process.env[key] === undefined || process.env[key] === '') {
    process.env[key] = value;
  }
}

interface ProfileSettings {
  readonly name: string;
  readonly androidPackage: string;
  readonly iosBundleIdentifier: string;
  readonly apiUrl: string;
  readonly usesCleartextTraffic: boolean;
}

const PRODUCTION_API_URL = 'https://vendor-api.plamani.com';
const DEFAULT_DEV_API_URL = 'http://10.0.2.2:4000';

const configuredDevApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');

const resolvedDevApiUrl =
  configuredDevApiUrl && configuredDevApiUrl.length > 0
    ? configuredDevApiUrl
    : DEFAULT_DEV_API_URL;

const PROFILES: Record<AppProfile, ProfileSettings> = {
  dev: {
    name: 'Plamani (Dev)',
    androidPackage: 'com.plamani.app.dev',
    iosBundleIdentifier: 'com.plamani.app.dev',
    apiUrl: resolvedDevApiUrl,
    usesCleartextTraffic: resolvedDevApiUrl.startsWith('http://'),
  },
  prod: {
    name: 'Plamani',
    androidPackage: 'com.plamani.app',
    iosBundleIdentifier: 'com.plamani.app',
    apiUrl: PRODUCTION_API_URL,
    usesCleartextTraffic: false,
  },
};

function deriveIosUrlScheme(iosClientId: string | undefined): string {
  const trimmed = iosClientId?.trim() ?? '';
  if (trimmed.endsWith('.apps.googleusercontent.com')) {
    const prefix = trimmed.replace('.apps.googleusercontent.com', '');
    if (prefix.length > 0) {
      return `com.googleusercontent.apps.${prefix}`;
    }
  }
  return 'com.googleusercontent.apps.186307231629-0a1u546nrkcmmr44qsp2bs658sl8in2d';
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const settings = PROFILES[activeProfile];
  const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ?? '';
  const googleAndroidClientId =
    process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim() ?? '';
  const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() ?? '';
  const iosUrlScheme = deriveIosUrlScheme(googleIosClientId);

  return {
    ...config,
    name: settings.name,
    slug: 'plamani',
    scheme: 'plamani',
    version: '1.0.1',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'light',
    ios: {
      bundleIdentifier: settings.iosBundleIdentifier,
      supportsTablet: true,
    },
    android: {
      package: settings.androidPackage,
      versionCode: 2,
      adaptiveIcon: {
        backgroundColor: '#FFFFFF',
        foregroundImage: './assets/adaptive-icon.png',
      },
      permissions: [
        'android.permission.READ_PHONE_STATE',
        'android.permission.READ_CALL_LOG',
        'android.permission.CALL_PHONE',
        'android.permission.SYSTEM_ALERT_WINDOW',
        'android.permission.POST_NOTIFICATIONS',
        'android.permission.RECEIVE_BOOT_COMPLETED',
        'android.permission.SCHEDULE_EXACT_ALARM',
      ],
      blockedPermissions: [
        'android.permission.READ_CONTACTS',
        'android.permission.WRITE_CONTACTS',
        'android.permission.WRITE_CALL_LOG',
        'android.permission.PROCESS_OUTGOING_CALLS',
      ],
      predictiveBackGestureEnabled: false,
    },
    web: {
      favicon: './assets/logo/favicon-48x48.png',
    },
    extra: {
      appProfile: activeProfile,
      apiUrl: settings.apiUrl,
      usesCleartextTraffic: settings.usesCleartextTraffic,
      googleWebClientId,
      googleAndroidClientId,
      googleIosClientId,
    },
    plugins: [
      'expo-font',
      'expo-image',
      [
        '@react-native-google-signin/google-signin',
        {
          iosUrlScheme,
        },
      ],
      'expo-sqlite',
      'expo-secure-store',
      '@react-native-community/datetimepicker',
      './plugins/withNativeCallerId.ts',
      [
        './plugins/withAndroidProduction.ts',
        {
          usesCleartextTraffic: settings.usesCleartextTraffic,
        },
      ],
      [
        'expo-splash-screen',
        {
          image: './assets/splash-icon.png',
          imageWidth: 140,
          resizeMode: 'contain',
          backgroundColor: '#011646',
        },
      ],
    ],
  };
};
