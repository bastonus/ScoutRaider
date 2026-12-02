import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const enc = new TextEncoder();

const dec = new TextDecoder();

function toBytes(text: string): Uint8Array {
  return enc.encode(text);
}

function fromBytes(bytes: Uint8Array): string {
  try {
    return dec.decode(bytes);
  } catch {
    return '';
  }
}

const CROCKFORD_ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function encodeBitBase32(text: string, alphabet: string, decode: boolean, normalizeFn?: (s: string) => string): string {
  if (!decode) {
    const bytes = toBytes(text);
    let bits = 0, val = 0, out = '';
    for (const b of bytes) {
      val = (val << 8) | b;
      bits += 8;
      while (bits >= 5) {
        out += alphabet[(val >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) out += alphabet[(val << (5 - bits)) & 31];
    return out;
  }
  const clean = normalizeFn ? normalizeFn(text) : text.trim();
  let bits = 0, val = 0;
  const bytes: number[] = [];
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) continue;
    val = (val << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((val >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return fromBytes(new Uint8Array(bytes));
}

const def: LocalCipherDef = {
    id: 'code_base_32_crockford',
    name: 'Base-32 Crockford',
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => encodeBitBase32(t, CROCKFORD_ALPHA, false),
    decode: (t) =>
      encodeBitBase32(t, CROCKFORD_ALPHA, true, (s) =>
        s.toUpperCase().replace(/[OI]/g, (m) => (m === 'O' ? '0' : '1')).replace(/L/g, '1').replace(/-/g, ''),
      ),
  };

export const CODE_BASE_32_CROCKFORD_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "code_base_32_crockford",
  name: "Base-32 Crockford",
  capability: "alphanumeric" as const,
  settings: CODE_BASE_32_CROCKFORD_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
