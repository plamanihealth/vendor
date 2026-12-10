import * as Contacts from 'expo-contacts';

import type { Vendor } from '../models/Vendor';
import { normalizePhoneNumber } from './phoneNormalizer';

export interface DeviceContactDetails {
  contactId: string;
  name: string;
  company: string;
  services: string[];
  primaryPhoneDisplay: string;
  email: string;
  location: string;
  note: string;
  imageUri?: string;
}

export interface MergedVendorProfile extends Vendor {
  isDeviceContactMatched: boolean;
  email?: string;
  avatarUri?: string;
}

export interface ContactIndexCache {
  fetchedAtMs: number;
  byInt64: Map<string, DeviceContactDetails>;
  byLast10: Map<string, DeviceContactDetails>;
}

const CONTACT_CACHE_TTL_MS = 15_000;
let cachedIndex: ContactIndexCache | null = null;
let inFlightIndexPromise: Promise<ContactIndexCache | null> | null = null;

function formatContactAddress(
  addresses: Contacts.Address[] | undefined
): string {
  if (!addresses || addresses.length === 0) {
    return '';
  }
  const primary = addresses[0];
  return [primary.city, primary.region, primary.country]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter((part) => part.length > 0)
    .join(', ');
}

function buildDeviceContactServices(
  contact: Contacts.ExistingContact,
  company: string
): string[] {
  const companyLower = company.trim().toLowerCase();
  const candidates = [contact.department, contact.jobTitle]
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(
      (item) => item.length > 0 && item.toLowerCase() !== companyLower
    );

  const unique: string[] = [];
  for (const item of candidates) {
    if (!unique.some((existing) => existing.toLowerCase() === item.toLowerCase())) {
      unique.push(item);
    }
  }
  return unique;
}

export async function getDeviceContactIndex(
  forceRefresh: boolean = false
): Promise<ContactIndexCache | null> {
  if (
    !forceRefresh &&
    cachedIndex &&
    Date.now() - cachedIndex.fetchedAtMs < CONTACT_CACHE_TTL_MS
  ) {
    return cachedIndex;
  }

  if (inFlightIndexPromise) {
    return inFlightIndexPromise;
  }

  inFlightIndexPromise = (async (): Promise<ContactIndexCache | null> => {
    try {
      const permission = await Contacts.getPermissionsAsync();
      if (permission.status !== 'granted') {
        return null;
      }

      const { data } = await Contacts.getContactsAsync({
        fields: [
          Contacts.Fields.Name,
          Contacts.Fields.PhoneNumbers,
          Contacts.Fields.Company,
          Contacts.Fields.JobTitle,
          Contacts.Fields.Department,
          Contacts.Fields.Emails,
          Contacts.Fields.Addresses,
          Contacts.Fields.Note,
          Contacts.Fields.Image,
        ],
      });

      const byInt64 = new Map<string, DeviceContactDetails>();
      const byLast10 = new Map<string, DeviceContactDetails>();

      for (const contact of data) {
        const numbers = contact.phoneNumbers ?? [];
        if (numbers.length === 0) {
          continue;
        }

        const firstRawPhone =
          numbers.find((n) => typeof n.number === 'string' && n.number.trim().length > 0)
            ?.number ?? '';
        const company = typeof contact.company === 'string' ? contact.company.trim() : '';
        const primaryPhoneDisplay = firstRawPhone
          ? normalizePhoneNumber(firstRawPhone).display
          : '';
        const email =
          contact.emails?.find((e) => typeof e.email === 'string' && e.email.trim())
            ?.email?.trim() ?? '';

        const details: DeviceContactDetails = {
          contactId: contact.id ?? firstRawPhone,
          name: typeof contact.name === 'string' ? contact.name.trim() : '',
          company,
          services: buildDeviceContactServices(contact, company),
          primaryPhoneDisplay,
          email,
          location: formatContactAddress(contact.addresses),
          note: typeof contact.note === 'string' ? contact.note.trim() : '',
          imageUri: contact.image?.uri,
        };

        for (const phoneItem of numbers) {
          const raw = phoneItem.number?.trim() ?? '';
          if (!raw) {
            continue;
          }
          const normalized = normalizePhoneNumber(raw);
          if (normalized.int64String && !byInt64.has(normalized.int64String)) {
            byInt64.set(normalized.int64String, details);
          }
          const last10 =
            normalized.int64String.length >= 10
              ? normalized.int64String.slice(-10)
              : normalized.int64String;
          if (last10.length === 10 && !byLast10.has(last10)) {
            byLast10.set(last10, details);
          }
        }
      }

      const nextIndex: ContactIndexCache = {
        fetchedAtMs: Date.now(),
        byInt64,
        byLast10,
      };
      cachedIndex = nextIndex;
      return nextIndex;
    } catch {
      return null;
    } finally {
      inFlightIndexPromise = null;
    }
  })();

  return inFlightIndexPromise;
}

export function invalidateDeviceContactCache(): void {
  cachedIndex = null;
}

export function matchDeviceContactFromIndex(
  index: ContactIndexCache | null,
  vendor: Pick<Vendor, 'phone' | 'phoneInt64'>
): DeviceContactDetails | null {
  if (!index) {
    return null;
  }

  const normalized = normalizePhoneNumber(vendor.phone || vendor.phoneInt64);
  const int64Candidate = vendor.phoneInt64 || normalized.int64String;
  if (int64Candidate && index.byInt64.has(int64Candidate)) {
    return index.byInt64.get(int64Candidate) ?? null;
  }

  const last10 =
    int64Candidate.length >= 10 ? int64Candidate.slice(-10) : int64Candidate;
  if (last10.length === 10 && index.byLast10.has(last10)) {
    return index.byLast10.get(last10) ?? null;
  }

  return null;
}

export async function findMatchingDeviceContactForVendor(
  vendor: Pick<Vendor, 'phone' | 'phoneInt64'>,
  options?: { forceRefresh?: boolean }
): Promise<DeviceContactDetails | null> {
  const index = await getDeviceContactIndex(Boolean(options?.forceRefresh));
  return matchDeviceContactFromIndex(index, vendor);
}

/**
 * Merges device contact details (primary) with the Plamani vendor record
 * (secondary fallback) so user-saved phone book fields take priority while
 * missing business metadata is filled in from the vendor directory.
 */
export function mergeDeviceContactWithVendor(
  vendor: Vendor,
  deviceContact: DeviceContactDetails | null
): MergedVendorProfile {
  if (!deviceContact) {
    return {
      ...vendor,
      isDeviceContactMatched: false,
    };
  }

  const fallbackServices =
    vendor.services.length > 0
      ? vendor.services
      : vendor.category
        ? [vendor.category]
        : [];

  return {
    ...vendor,
    name: deviceContact.name || vendor.name,
    company: deviceContact.company || vendor.company,
    phone: deviceContact.primaryPhoneDisplay || vendor.phone,
    services:
      deviceContact.services.length > 0 ? deviceContact.services : fallbackServices,
    location: deviceContact.location || vendor.location,
    memoryTag: deviceContact.note || vendor.memoryTag,
    email: deviceContact.email || undefined,
    avatarUri: deviceContact.imageUri,
    isDeviceContactMatched: true,
  };
}
