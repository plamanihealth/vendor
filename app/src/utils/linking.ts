import * as Clipboard from 'expo-clipboard';
import { Linking, Platform, Share } from 'react-native';

import type { User } from '../models/User';
import type { Vendor } from '../models/Vendor';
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
        const placedDirect = await CallerIdBridge.placeDirectCall(dialTarget);
        return {
          ok: true,
          message: placedDirect
            ? label
              ? `Calling ${label}...`
              : `Calling ${normalized.display}...`
            : label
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

export function formatVendorShareMessage(vendor: Vendor): string {
  const company = vendor.company?.trim();
  const headerLine = company ? `*${vendor.name}* (${company})` : `*${vendor.name}*`;

  const lines: string[] = [headerLine, `📞 ${vendor.phone}`];

  const detailParts: string[] = [];
  if (vendor.location?.trim()) {
    detailParts.push(vendor.location.trim());
  }
  if (vendor.category?.trim()) {
    detailParts.push(vendor.category.trim());
  }
  if (vendor.services.length > 0) {
    detailParts.push(vendor.services.join(', '));
  }
  if (detailParts.length > 0) {
    lines.push(`📍 ${detailParts.join(' • ')}`);
  }

  lines.push('');
  lines.push('Download the app Plamani');

  return lines.join('\n');
}

export function formatUserProfileShareMessage(user: User): string {
  const company = user.companyName?.trim();
  const headerLine = company ? `*${user.fullName}* (${company})` : `*${user.fullName}*`;

  const lines: string[] = [headerLine];
  if (user.phone?.trim()) {
    lines.push(`📞 ${user.phone.trim()}`);
  }
  if (user.services.length > 0) {
    lines.push(`📍 ${user.services.join(', ')}`);
  }

  lines.push('');
  lines.push('Download the app Plamani');

  return lines.join('\n');
}
