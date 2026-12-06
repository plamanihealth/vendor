export interface NormalizedPhone {
  display: string;
  e164: string;
  int64String: string;
}

const DEFAULT_COUNTRY_CODE = '91';

/**
 * Strips formatting from an input phone number and normalizes it into:
 * - `display`: Human-readable format (e.g. "+91 98765 43210")
 * - `e164`: Standard E.164 string (e.g. "+919876543210")
 * - `int64String`: Unsigned numeric Int64 key (e.g. "919876543210") required by
 *   Android CallScreeningService and iOS CXCallDirectoryExtension.
 */
export function normalizePhoneNumber(rawPhone: string): NormalizedPhone {
  const digitsOnly = rawPhone.replace(/\D/g, '');

  let normalizedDigits = digitsOnly;
  if (digitsOnly.length === 10) {
    normalizedDigits = `${DEFAULT_COUNTRY_CODE}${digitsOnly}`;
  } else if (digitsOnly.length === 11 && digitsOnly.startsWith('0')) {
    normalizedDigits = `${DEFAULT_COUNTRY_CODE}${digitsOnly.slice(1)}`;
  }

  if (normalizedDigits.length === 12 && normalizedDigits.startsWith(DEFAULT_COUNTRY_CODE)) {
    const subscriber = normalizedDigits.slice(2);
    const display = `+${DEFAULT_COUNTRY_CODE} ${subscriber.slice(0, 5)} ${subscriber.slice(5)}`;
    return {
      display,
      e164: `+${normalizedDigits}`,
      int64String: normalizedDigits,
    };
  }

  if (normalizedDigits.length > 0) {
    return {
      display: rawPhone.trim().startsWith('+') ? rawPhone.trim() : `+${normalizedDigits}`,
      e164: `+${normalizedDigits}`,
      int64String: normalizedDigits,
    };
  }

  return {
    display: rawPhone.trim(),
    e164: '',
    int64String: '',
  };
}

/**
 * Compares two E.164 Int64 numeric strings in ascending order,
 * matching iOS CXCallDirectoryExtension sorted entry requirements.
 */
export function comparePhoneInt64Ascending(a: string, b: string): number {
  if (a.length !== b.length) {
    return a.length - b.length;
  }
  return a.localeCompare(b);
}
