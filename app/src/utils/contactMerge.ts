import {
  Contact,
  ContactField,
  type ExistingAddress,
  getPermissionsAsync,
} from 'expo-contacts';

import type { Vendor } from '../models/Vendor';
import { normalizePhoneNumber } from './phoneNormalizer';

export interface DeviceContactDetails {
  contactId: string;
  nativeContactId?: string;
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

const CONTACT_CACHE_TTL_MS = 300_000;
let cachedIndex: ContactIndexCache | null = null;
let inFlightIndexPromise: Promise<ContactIndexCache | null> | null = null;

function formatContactAddress(addresses: ExistingAddress[] | undefined): string {
  if (!addresses || addresses.length === 0) {
    return '';
  }
  const primary = addresses[0];
  return [primary.city, primary.region || primary.state, primary.country]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter((part) => part.length > 0)
    .join(', ');
}

function resolveDeviceContactName(fields: {
  fullName?: string | null;
  givenName?: string | null;
  middleName?: string | null;
  familyName?: string | null;
}): string {
  const displayName =
    typeof fields.fullName === 'string' ? fields.fullName.trim() : '';
  if (displayName.length > 0) {
    return displayName;
  }
  return [fields.givenName, fields.middleName, fields.familyName]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter((part) => part.length > 0)
    .join(' ');
}

function buildDeviceContactServices(
  department: string | null | undefined,
  jobTitle: string | undefined,
  company: string
): string[] {
  const companyLower = company.trim().toLowerCase();
  const candidates = [department, jobTitle]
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

const REQUESTED_CONTACT_FIELDS = [
  ContactField.FULL_NAME,
  ContactField.GIVEN_NAME,
  ContactField.MIDDLE_NAME,
  ContactField.FAMILY_NAME,
  ContactField.PHONES,
  ContactField.COMPANY,
  ContactField.DEPARTMENT,
  ContactField.JOB_TITLE,
  ContactField.EMAILS,
  ContactField.ADDRESSES,
  ContactField.NOTE,
] as const;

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
      const permission = await getPermissionsAsync();
      if (permission.status !== 'granted') {
        return null;
      }

      const contacts = await Contact.getAll();
      const byInt64 = new Map<string, DeviceContactDetails>();
      const byLast10 = new Map<string, DeviceContactDetails>();

      const BATCH_SIZE = 25;
      for (let offset = 0; offset < contacts.length; offset += BATCH_SIZE) {
        const chunk = contacts.slice(offset, offset + BATCH_SIZE);
        const detailsList = await Promise.all(
          chunk.map(async (contact) => {
            try {
              const record = await contact.getDetails(REQUESTED_CONTACT_FIELDS);
              return { id: contact.id, record };
            } catch {
              return null;
            }
          })
        );

        for (const item of detailsList) {
          if (!item) {
            continue;
          }
          const { id, record } = item;
          const phones = record.phones ?? [];
          if (phones.length === 0) {
            continue;
          }

          const firstRawPhone =
            phones.find(
              (n) => typeof n.number === 'string' && n.number.trim().length > 0
            )?.number ?? '';
          const company =
            typeof record.company === 'string' ? record.company.trim() : '';
          const primaryPhoneDisplay = firstRawPhone
            ? normalizePhoneNumber(firstRawPhone).display
            : '';
          const email =
            record.emails?.find(
              (e) => typeof e.address === 'string' && e.address.trim().length > 0
            )?.address?.trim() ?? '';

          const details: DeviceContactDetails = {
            contactId: id || firstRawPhone,
            nativeContactId: id || undefined,
            name: resolveDeviceContactName(record),
            company,
            services: buildDeviceContactServices(
              record.department,
              record.jobTitle,
              company
            ),
            primaryPhoneDisplay,
            email,
            location: formatContactAddress(record.addresses),
            note: typeof record.note === 'string' ? record.note.trim() : '',
          };

          for (const phoneItem of phones) {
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
  options?: { forceRefresh?: boolean; includeAvatar?: boolean }
): Promise<DeviceContactDetails | null> {
  const index = await getDeviceContactIndex(Boolean(options?.forceRefresh));
  const match = matchDeviceContactFromIndex(index, vendor);
  if (!match) {
    return null;
  }

  if (options?.includeAvatar && match.nativeContactId && !match.imageUri) {
    try {
      const avatarRecord = await new Contact(match.nativeContactId).getDetails([
        ContactField.IMAGE,
        ContactField.THUMBNAIL,
      ]);
      const resolvedUri = avatarRecord.image ?? avatarRecord.thumbnail ?? undefined;
      if (resolvedUri) {
        match.imageUri = resolvedUri;
      }
    } catch {
      // Ignore single-contact avatar lookup failures.
    }
  }

  return match;
}

/**
 * Merges vendor profile using strict 3-tier priority:
 * 1. Primary: User's own saved vendor record
 * 2. Secondary: Registered Plamani user's public business profile
 * 3. Fallback: Local device contact details
 */
export function mergeDeviceContactWithVendor(
  vendor: Vendor,
  deviceContact: DeviceContactDetails | null
): MergedVendorProfile {
  const owner = vendor.ownerProfile ?? null;
  const vendorServices =
    vendor.services.length > 0
      ? vendor.services
      : vendor.category?.trim()
        ? [vendor.category.trim()]
        : [];
  const ownerServices = owner?.services ?? [];
  const deviceServices = deviceContact?.services ?? [];

  const mergedServices =
    vendorServices.length > 0
      ? vendorServices
      : ownerServices.length > 0
        ? ownerServices
        : deviceServices;

  const ownerNameFallback = owner?.name?.trim() || '';
  const ownerCompanyFallback = owner?.companyName?.trim() || '';

  return {
    ...vendor,
    name: vendor.name.trim() || ownerNameFallback || deviceContact?.name || '',
    company: vendor.company.trim() || ownerCompanyFallback || deviceContact?.company || '',
    phone: vendor.phone || deviceContact?.primaryPhoneDisplay || '',
    services: mergedServices,
    location: vendor.location || deviceContact?.location,
    memoryTag: vendor.memoryTag.trim() || deviceContact?.note || '',
    email: deviceContact?.email || undefined,
    avatarUri: owner?.avatarUrl || deviceContact?.imageUri || undefined,
    isDeviceContactMatched: Boolean(deviceContact),
  };
}
