const HEX_CHARS = '0123456789abcdef';

/**
 * Generates an RFC 4122 v4 UUID string compatible with PostgreSQL @db.Uuid
 * and backend Zod UUID validation.
 */
export function generateUuid(): string {
  const bytes = new Uint8Array(16);
  const cryptoObj = globalThis.crypto;

  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    cryptoObj.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  let uuid = '';
  for (let i = 0; i < 16; i += 1) {
    if (i === 4 || i === 6 || i === 8 || i === 10) {
      uuid += '-';
    }
    const byte = bytes[i];
    uuid += HEX_CHARS[(byte >> 4) & 0x0f];
    uuid += HEX_CHARS[byte & 0x0f];
  }

  return uuid;
}
