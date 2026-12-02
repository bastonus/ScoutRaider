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

function encodeBase65536(text: string, decode: boolean): string {
  // Clean 16-bit lossless mapping in CJK Unified Ideographs block U+4E00..U+FFFF via byte pairs
  if (!decode) {
    const bytes = toBytes(text);
    let out = bytes.length % 2 === 1 ? '\u2063' : '';
    const padded = bytes.length % 2 === 1 ? new Uint8Array([...bytes, 0]) : bytes;
    for (let i = 0; i < padded.length; i += 2) {
      const code = (padded[i] << 8) | padded[i + 1];
      out += String.fromCodePoint(0x10000 + code);
    }
    return out;
  }
  const odd = text.startsWith('\u2063');
  const raw = odd ? text.slice(1) : text;
  const bytes: number[] = [];
  for (const ch of raw) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined && cp >= 0x10000 && cp <= 0x1ffff) {
      const v = cp - 0x10000;
      bytes.push((v >> 8) & 0xff, v & 0xff);
    }
  }
  if (odd && bytes.length > 0) bytes.pop();
  return fromBytes(new Uint8Array(bytes));
}

const def: LocalCipherDef = {
    id: 'encodage_base65536',
    name: 'Base65536',
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => encodeBase65536(t, false),
    decode: (t) => encodeBase65536(t, true),
  };

export const ENCODAGE_BASE65536_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "encodage_base65536",
  name: "Base65536",
  capability: "alphanumeric" as const,
  settings: ENCODAGE_BASE65536_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
