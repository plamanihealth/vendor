import type { Vendor } from '../models/Vendor';

export interface MergedVendorProfile extends Vendor {
  avatarUri?: string;
}

/**
 * Merges a saved contact profile with registered Plamani user fallback metadata
 * (Strictly from Plamani's own database—never from the device address book).
 */
export function mergeVendorWithOwnerProfile(vendor: Vendor): MergedVendorProfile {
  const owner = vendor.ownerProfile ?? null;
  const vendorServices = vendor.services.length > 0 ? vendor.services : [];
  const ownerServices = owner?.services ?? [];

  const mergedServices = vendorServices.length > 0 ? vendorServices : ownerServices;
  const ownerNameFallback = owner?.name?.trim() || '';
  const ownerCompanyFallback = owner?.companyName?.trim() || '';

  return {
    ...vendor,
    name: vendor.name.trim() || ownerNameFallback || '',
    company: vendor.company.trim() || ownerCompanyFallback || '',
    phone: vendor.phone || '',
    services: mergedServices,
    memoryTag: vendor.memoryTag.trim(),
    avatarUri: owner?.avatarUrl || undefined,
  };
}
