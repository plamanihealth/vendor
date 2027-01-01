import * as Clipboard from 'expo-clipboard';
import { Linking, PermissionsAndroid, Platform, Share } from 'react-native';

import { WEB_BASE_URL } from '../config/site';
import type { User } from '../models/User';
import type { MyContact } from '../models/Vendor';
import { CallerIdBridge } from '../native/CallerIdBridge';
import { normalizePhoneNumber } from './phoneNormalizer';

export interface LinkActionResult {
  ok: boolean;
  message: string;
}

/**
 * Opens an external web or mailto URL via the OS handler.
 */
export async function openExternalUrl(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Copies plain text to the device clipboard.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
}

const DIRECT_CALL_DEBOUNCE_MS = 600;
let lastCallTriggerAtMs = 0;

function sanitizeDirectCallTarget(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  if (!trimmed || trimmed.includes('*') || trimmed.includes('#')) {
    return '';
  }
  const normalized = normalizePhoneNumber(trimmed);
  const candidate = normalized.e164 || trimmed;
  let cleaned = '';
  for (let i = 0; i < candidate.length; i += 1) {
    const ch = candidate[i];
    if (ch >= '0' && ch <= '9') {
      cleaned += ch;
    } else if (ch === '+' && i === 0) {
      cleaned += ch;
    }
  }
  return /\d/.test(cleaned) ? cleaned : '';
}

function buildSafeTelDialUrl(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  const hasUssdOrMmi = trimmed.includes('*') || trimmed.includes('#');
  const dialChars = hasUssdOrMmi
    ? trimmed.replace(/[^0-9+*#]/g, '')
    : sanitizeDirectCallTarget(trimmed);
  if (!dialChars) {
    return '';
  }
  return `tel:${dialChars.replace(/#/g, '%23')}`;
}

async function openDialerUrl(telUrl: string): Promise<boolean> {
  if (!telUrl) {
    return false;
  }
  try {
    await Linking.openURL(telUrl);
    return true;
  } catch {
    return false;
  }
}

/**
 * Initiates a phone call for dedicated Call buttons.
 * Uses Android CALL_PHONE direct dial when permitted (except for USSD/MMI codes containing * or #),
 * and falls back silently to ACTION_DIAL (`tel:`) if permission is denied or unsupported.
 */
export async function callPhoneNumber(
  phoneRaw: string,
  label?: string
): Promise<LinkActionResult> {
  const nowMs = Date.now();
  if (nowMs - lastCallTriggerAtMs < DIRECT_CALL_DEBOUNCE_MS) {
    return { ok: true, message: '' };
  }
  lastCallTriggerAtMs = nowMs;

  const trimmed = phoneRaw.trim();
  const normalized = normalizePhoneNumber(trimmed);
  const hasUssdOrMmi = trimmed.includes('*') || trimmed.includes('#');
  const directTarget = sanitizeDirectCallTarget(trimmed);
  const dialUrl = buildSafeTelDialUrl(trimmed);

  if (!dialUrl) {
    return {
      ok: false,
      message: 'No valid phone number available',
    };
  }

  if (Platform.OS !== 'android' || hasUssdOrMmi || !directTarget) {
    const opened = await openDialerUrl(dialUrl);
    return {
      ok: opened,
      message: opened
        ? label
          ? `Calling ${label}...`
          : `Calling ${normalized.display || trimmed}...`
        : `Unable to start call for ${label ?? (normalized.display || trimmed)}`,
    };
  }

  try {
    let hasCallPerm = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.CALL_PHONE
    );

    if (!hasCallPerm) {
      const requestResult = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.CALL_PHONE,
        {
          title: 'Direct Call Permission',
          message:
            'Allow Plamani to place calls in one tap. If denied, calls open in your Phone app instead.',
          buttonPositive: 'Allow',
          buttonNegative: 'Use Phone App',
        }
      );
      hasCallPerm = requestResult === PermissionsAndroid.RESULTS.GRANTED;
    }

    if (hasCallPerm) {
      const started = await CallerIdBridge.placeDirectCall(directTarget);
      if (started) {
        return {
          ok: true,
          message: label
            ? `Dialing ${label}...`
            : `Dialing ${normalized.display || directTarget}...`,
        };
      }
    }
  } catch {
    // Fall through silently to dialer URI.
  }

  const fallbackOpened = await openDialerUrl(dialUrl);
  return {
    ok: fallbackOpened,
    message: fallbackOpened
      ? label
        ? `Calling ${label}...`
        : `Calling ${normalized.display || trimmed}...`
      : `Unable to start call for ${label ?? (normalized.display || trimmed)}`,
  };
}

/**
 * Launches a phone call using `callPhoneNumber`.
 */
export async function openPhoneCall(
  phone: string,
  label?: string
): Promise<LinkActionResult> {
  return callPhoneNumber(phone, label);
}

/**
 * Launches WhatsApp chat with the specified phone number using wa.me deep link.
 */
export async function openWhatsAppChat(
  phone: string,
  prefillMessage?: string
): Promise<LinkActionResult> {
  const normalized = normalizePhoneNumber(phone);
  const query = prefillMessage ? `?text=${encodeURIComponent(prefillMessage)}` : '';
  const whatsappUrl = `https://wa.me/${normalized.int64String}${query}`;

  try {
    const supported = await Linking.canOpenURL(whatsappUrl);
    if (supported) {
      await Linking.openURL(whatsappUrl);
    }
    return {
      ok: true,
      message: `Opening WhatsApp for ${normalized.display}`,
    };
  } catch {
    return {
      ok: false,
      message: 'Unable to open WhatsApp on this device',
    };
  }
}

/**
 * Opens the native OS Share Sheet with formatted vendor or profile details.
 */
export async function shareTextContent(title: string, message: string): Promise<LinkActionResult> {
  try {
    await Share.share({
      title,
      message,
    });
    return {
      ok: true,
      message: 'Shared successfully',
    };
  } catch {
    return {
      ok: false,
      message: 'Share cancelled or unavailable',
    };
  }
}

export interface ShareCardData {
  name: string;
  companyName?: string | null;
  phone?: string | null;
  location?: string | null;
}

export function formatShareDisplayPhone(phone?: string | null): string {
  const raw = phone?.trim();
  if (!raw) {
    return '';
  }
  return normalizePhoneNumber(raw).display || raw;
}

export function formatShareCardMessage(data: ShareCardData): string {
  const cleanName = data.name.trim();
  const cleanCompany = data.companyName?.trim();
  const formattedPhone = formatShareDisplayPhone(data.phone);
  const cleanLocation = data.location?.trim();

  const lines: string[] = [];
  if (cleanName) {
    lines.push(`👤 ${cleanName}`);
  }
  if (cleanCompany) {
    lines.push(`🏢 ${cleanCompany}`);
  }
  if (formattedPhone) {
    lines.push(`📞 ${formattedPhone}`);
  }
  if (cleanLocation) {
    lines.push(`📍 ${cleanLocation}`);
  }

  lines.push('');
  lines.push(
    WEB_BASE_URL ? `📲 Download Plamani — ${WEB_BASE_URL}` : '📲 Download Plamani'
  );

  return lines.join('\n');
}

export function formatContactShareMessage(
  contact: Pick<MyContact, 'name' | 'company' | 'phone' | 'location'>
): string {
  return formatShareCardMessage({
    name: contact.name,
    companyName: contact.company,
    phone: contact.phone,
    location: contact.location,
  });
}

export function formatUserProfileShareMessage(user: User): string {
  return formatShareCardMessage({
    name: user.fullName,
    companyName: user.companyName,
    phone: user.phone,
  });
}
