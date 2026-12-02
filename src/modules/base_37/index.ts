import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

function encodeBigIntBase(text: string, alphabet: string, decode: boolean): string {
  const base = BigInt(alphabet.length);
  if (!decode) {
    const bytes = new TextEncoder().encode(text);
    if (bytes.length === 0) return '';
    // Prefix with 0x01 sentinel byte so leading 0x00 bytes preserve
    let n = 1n;
    for (const b of bytes) n = (n << 8n) + BigInt(b);
    let out = '';
    while (n > 0n) {
      out = alphabet[Number(n % base)] + out;
      n /= base;
    }
    return out;
  }
  const cleaned = text.trim();
  if (!cleaned) return '';
  let n = 0n;
  for (const ch of cleaned) {
    const v = alphabet.indexOf(ch.toUpperCase());
    if (v >= 0) n = n * base + BigInt(v);
  }
  if (n <= 1n) return '';
  const bytes: number[] = [];
  while (n > 1n) {
    bytes.push(Number(n & 0xffn));
    n >>= 8n;
  }
  bytes.reverse();
  try {
    return new TextDecoder().decode(new Uint8Array(bytes));
  } catch {
    return text;
  }
}

const def: LocalCipherDef = {
    id: 'chiffre_base_37',
    name: "Base 37",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => encodeBigIntBase(t, '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_', false),
    decode: (t) => encodeBigIntBase(t, '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_', true),
  };

export const CHIFFRE_BASE_37_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_base_37",
  name: "Base 37",
  capability: "alphanumeric" as const,
  settings: CHIFFRE_BASE_37_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
