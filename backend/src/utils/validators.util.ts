import { BadRequestError } from '../common/errors/AppError';

const DEFAULT_COUNTRY_CODE = '91';

export interface NormalizedPhoneRecord {
  phoneRaw: string;
  phoneE164: string;
  phoneInt64: bigint;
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

export function tryNormalizePhoneToInt64(
  rawPhone: string | null | undefined
): bigint | null {
  if (!rawPhone || rawPhone.trim().length === 0) {
    return null;
  }
  try {
    return normalizePhoneToE164(rawPhone).phoneInt64;
  } catch {
    return null;
  }
}
