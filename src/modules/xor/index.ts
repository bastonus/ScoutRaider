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

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function encodeXor(text: string, keyStr: string, decode: boolean): string {
  const k = toBytes(keyStr || 'KEY');
  const input = decode ? hexToBytes(text) : toBytes(text);
  const out = new Uint8Array(input.length);
  for (let i = 0; i < input.length; i++) {
    out[i] = input[i] ^ k[i % k.length];
  }
  return decode ? fromBytes(out) : bytesToHex(out);
}

const def: LocalCipherDef = {
    id: 'chiffre_xor',
    name: "XOR",
    capability: 'alphanumeric',
    settings: [{ key: 'key', label: 'Clé XOR', type: 'text', defaultValue: 'KEY' }],
    encode: (t, o) => encodeXor(t, String(o?.key ?? 'KEY'), false),
    decode: (t, o) => encodeXor(t, String(o?.key ?? 'KEY'), true),
  };

export const CHIFFRE_XOR_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_xor",
  name: "XOR",
  capability: "alphanumeric" as const,
  settings: CHIFFRE_XOR_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
