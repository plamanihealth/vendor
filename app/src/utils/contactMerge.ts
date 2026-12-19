import type { MyContact } from '../models/Vendor';

export interface MergedContactProfile extends MyContact {
  avatarUri?: string;
}

/**
 * Merges a saved contact profile with registered Plamani user fallback metadata
 * (Strictly from Plamani's own database—never from the device address book).
 */
export function mergeContactWithOwnerProfile(contact: MyContact): MergedContactProfile {
  const owner = contact.ownerProfile ?? null;
  const contactServices = contact.services.length > 0 ? contact.services : [];
  const ownerServices = owner?.services ?? [];

  const mergedServices = contactServices.length > 0 ? contactServices : ownerServices;
  const ownerNameFallback = owner?.name?.trim() || '';
  const ownerCompanyFallback = owner?.companyName?.trim() || '';

  return {
    ...contact,
    name: contact.name.trim() || ownerNameFallback || '',
    company: contact.company.trim() || ownerCompanyFallback || '',
    phone: contact.phone || '',
    services: mergedServices,
    memoryTag: contact.memoryTag.trim(),
    avatarUri: owner?.avatarUrl || undefined,
  };
}
