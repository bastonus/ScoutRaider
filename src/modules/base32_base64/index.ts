import type { ModuleSettingField } from '../utils';

export const BASE32_BASE64_SETTINGS: ModuleSettingField[] = [
  {
    key: 'variant',
    label: 'Variante d’encodage',
    type: 'select',
    defaultValue: 'base64',
    options: [
      { value: 'base64', label: 'Base64' },
      { value: 'base32', label: 'Base32 (RFC 4648)' },
    ],
  },
];

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function encodeBase32Bytes(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  while (output.length % 8 !== 0) output += '=';
  return output;
}

function decodeBase32Bytes(str: string): Uint8Array {
  const clean = str.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export function encodeBase32Base64(
  text: string,
  variant: 'base64' | 'base32' = 'base64',
  decode: boolean = false,
): { encoded_text: string; variant: 'base64' | 'base32' } {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  if (variant === 'base32') {
    if (!decode) {
      return { encoded_text: encodeBase32Bytes(encoder.encode(text)), variant };
    }
    return { encoded_text: decoder.decode(decodeBase32Bytes(text)), variant };
  }

  if (!decode) {
    const bytes = encoder.encode(text);
    let bin = '';
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return { encoded_text: btoa(bin), variant };
  }

  try {
    const bin = atob(text.trim());
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return { encoded_text: decoder.decode(bytes), variant };
  } catch {
    return { encoded_text: text, variant };
  }
}

export default {
  id: 'base32_base64',
  name: 'Base32 / Base64',
  capability: 'alphanumeric',
  settings: BASE32_BASE64_SETTINGS,
  transform: (text: string, opts?: { variant?: 'base64' | 'base32'; decode?: boolean }) =>
    encodeBase32Base64(text, opts?.variant ?? 'base64', opts?.decode ?? false).encoded_text,
  encode: encodeBase32Base64,
};
