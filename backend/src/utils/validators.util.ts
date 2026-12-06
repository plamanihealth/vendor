import { BadRequestError } from '../common/errors/AppError';

export const INDIAN_GSTIN_REGEX =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

const DEFAULT_COUNTRY_CODE = '91';

export interface NormalizedPhoneRecord {
  phoneRaw: string;
  phoneE164: string;
  phoneInt64: bigint;
}

/**
 * Validates an Indian GSTIN string (empty string is treated as omitted).
 */
export function isValidIndianGstin(gstin: string): boolean {
  const normalized = gstin.trim().toUpperCase();
  if (normalized.length === 0) {
    return true;
  }
  return INDIAN_GSTIN_REGEX.test(normalized);
}

/**
 * Normalizes a raw phone string into E.164 string and BigInt Int64 numeric key
 * for PostgreSQL indexing and Android/iOS Caller ID sync.
 */
export function normalizePhoneToE164(rawPhone: string): NormalizedPhoneRecord {
  const trimmed = rawPhone.trim();
  const digitsOnly = trimmed.replace(/\D/g, '');

  let normalizedDigits = digitsOnly;
  if (digitsOnly.length === 10) {
    normalizedDigits = `${DEFAULT_COUNTRY_CODE}${digitsOnly}`;
  } else if (digitsOnly.length === 11 && digitsOnly.startsWith('0')) {
    normalizedDigits = `${DEFAULT_COUNTRY_CODE}${digitsOnly.slice(1)}`;
  }

  if (normalizedDigits.length < 10 || normalizedDigits.length > 15) {
    throw new BadRequestError(`Invalid phone number: ${rawPhone}`);
  }

  return {
    phoneRaw: trimmed,
    phoneE164: `+${normalizedDigits}`,
    phoneInt64: BigInt(normalizedDigits),
  };
}
