import * as Clipboard from 'expo-clipboard';
import { Linking, Platform, Share } from 'react-native';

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

/**
 * Launches the native device phone dialer for the given number.
 */
export async function openPhoneCall(phone: string, label?: string): Promise<LinkActionResult> {
  const normalized = normalizePhoneNumber(phone);
  const dialTarget = normalized.e164 || phone.replace(/\s+/g, '');
  const url = `tel:${dialTarget}`;

  try {
    if (Platform.OS === 'android') {
      const status = await CallerIdBridge.getStatus();
      if (status.isSupported) {
        await CallerIdBridge.placeDirectCall(dialTarget);
        return {
          ok: true,
          message: label
            ? `Dialing ${label}...`
            : `Dialing ${normalized.display}...`,
        };
      }
    }

    const supported = await Linking.canOpenURL(url);
    if (supported) {
      await Linking.openURL(url);
    }
    return {
      ok: true,
      message: label ? `Calling ${label}...` : `Calling ${normalized.display}...`,
    };
  } catch {
    return {
      ok: false,
      message: `Unable to start call for ${label ?? normalized.display}`,
    };
  }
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
