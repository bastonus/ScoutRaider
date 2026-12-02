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

const BASE91_ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,./:;<=>?@[]^_`{|}~"';

function encodeBase91(text: string, decode: boolean): string {
  if (!decode) {
    const bytes = toBytes(text);
    let b = 0, n = 0, out = '';
    for (const byte of bytes) {
      b |= byte << n;
      n += 8;
      if (n > 13) {
        let v = b & 8191;
        if (v > 88) { b >>= 13; n -= 13; }
        else { v = b & 16383; b >>= 14; n -= 14; }
        out += BASE91_ALPHA[v % 91] + BASE91_ALPHA[Math.floor(v / 91)];
      }
    }
    if (n > 0) {
      out += BASE91_ALPHA[b % 91];
      if (n > 7 || b > 90) out += BASE91_ALPHA[Math.floor(b / 91)];
    }
    return out;
  }
  let v = -1, b = 0, n = 0;
  const bytes: number[] = [];
  for (const ch of text) {
    const d = BASE91_ALPHA.indexOf(ch);
    if (d < 0) continue;
    if (v < 0) v = d;
    else {
      v += d * 91;
      b |= v << n;
      n += (v & 8191) > 88 ? 13 : 14;
      while (n > 7) {
        bytes.push(b & 255);
        b >>= 8;
        n -= 8;
      }
      v = -1;
    }
  }
  if (v >= 0) bytes.push((b | (v << n)) & 255);
  return fromBytes(new Uint8Array(bytes));
}

const def: LocalCipherDef = {
    id: 'code_base_91',
    name: "Base91",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => encodeBase91(t, false),
    decode: (t) => encodeBase91(t, true),
  };

export const CODE_BASE_91_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "code_base_91",
  name: "Base91",
  capability: "alphanumeric" as const,
  settings: CODE_BASE_91_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
