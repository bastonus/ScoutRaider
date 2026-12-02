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

function encodeAscii85(text: string, decode: boolean): string {
  if (!decode) {
    const bytes = toBytes(text);
    let out = '';
    for (let i = 0; i < bytes.length; i += 4) {
      const len = Math.min(4, bytes.length - i);
      let val = 0;
      for (let j = 0; j < 4; j++) val = val * 256 + (j < len ? bytes[i + j] : 0);
      if (len === 4 && val === 0) {
        out += 'z';
      } else {
        const chars = Array(5);
        for (let j = 4; j >= 0; j--) {
          chars[j] = String.fromCharCode((val % 85) + 33);
          val = Math.floor(val / 85);
        }
        out += chars.slice(0, len + 1).join('');
      }
    }
    return `<~${out}~>`;
  }
  const clean = text.trim().replace(/^<~/, '').replace(/~>$/, '').replace(/z/g, '!!!!!');
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 5) {
    const chunk = clean.slice(i, i + 5);
    const len = chunk.length;
    if (len < 2) break;
    const padded = chunk.padEnd(5, 'u');
    let val = 0;
    for (const ch of padded) val = val * 85 + (ch.charCodeAt(0) - 33);
    for (let j = 3; j >= 4 - (len - 1); j--) {
      bytes.push((val >>> (j * 8)) & 0xff);
    }
  }
  return fromBytes(new Uint8Array(bytes));
}

const def: LocalCipherDef = {
    id: 'code_ascii_85',
    name: "ASCII85",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => encodeAscii85(t, false),
    decode: (t) => encodeAscii85(t, true),
  };

export const CODE_ASCII_85_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "code_ascii_85",
  name: "ASCII85",
  capability: "alphanumeric" as const,
  settings: CODE_ASCII_85_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
