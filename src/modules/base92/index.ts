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

const BASE92_ALPHA = '!#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_abcdefghijklmnopqrstuvwxyz{|}';

function encodeBase92(text: string, decode: boolean): string {
  if (!decode) {
    const bytes = toBytes(text);
    let bitStr = '';
    for (const b of bytes) bitStr += b.toString(2).padStart(8, '0');
    let out = '';
    for (let i = 0; i < bitStr.length; i += 13) {
      const chunk = bitStr.slice(i, i + 13);
      if (chunk.length < 7) {
        out += BASE92_ALPHA[parseInt(chunk.padEnd(6, '0'), 2)];
      } else {
        const val = parseInt(chunk.padEnd(13, '0'), 2);
        out += BASE92_ALPHA[Math.floor(val / 91)] + BASE92_ALPHA[val % 91];
      }
    }
    return out || '~';
  }
  if (text === '~') return '';
  let bitStr = '';
  for (let i = 0; i < text.length; i += 2) {
    if (i + 1 >= text.length) {
      const v = BASE92_ALPHA.indexOf(text[i]);
      if (v >= 0) bitStr += v.toString(2).padStart(6, '0');
    } else {
      const a = BASE92_ALPHA.indexOf(text[i]);
      const b = BASE92_ALPHA.indexOf(text[i + 1]);
      if (a >= 0 && b >= 0) {
        bitStr += (a * 91 + b).toString(2).padStart(13, '0');
      }
    }
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bitStr.length; i += 8) {
    bytes.push(parseInt(bitStr.slice(i, i + 8), 2));
  }
  return fromBytes(new Uint8Array(bytes));
}

const def: LocalCipherDef = {
    id: 'codage_base92',
    name: "Base 92",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => encodeBase92(t, false),
    decode: (t) => encodeBase92(t, true),
  };

export const CODAGE_BASE92_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "codage_base92",
  name: "Base 92",
  capability: "alphanumeric" as const,
  settings: CODAGE_BASE92_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
