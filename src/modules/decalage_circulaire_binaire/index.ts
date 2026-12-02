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

const def: LocalCipherDef = {
    id: 'decalage_circulaire_binaire',
    name: 'Décalage Circulaire Binaire',
    capability: 'alphanumeric',
    settings: [{ key: 'offset', label: 'Rotation (bits 1–7)', type: 'number', defaultValue: 3, min: 1, max: 7 }],
    encode: (t, o) => {
      const s = ((Number(o?.offset ?? 3) % 8) + 8) % 8;
      return bytesToHex(
        Uint8Array.from(toBytes(t), (b) => ((b << s) | (b >>> (8 - s))) & 0xff),
      );
    },
    decode: (t, o) => {
      const s = ((Number(o?.offset ?? 3) % 8) + 8) % 8;
      return fromBytes(
        Uint8Array.from(hexToBytes(t), (b) => ((b >>> s) | (b << (8 - s))) & 0xff),
      );
    },
  };

export const DECALAGE_CIRCULAIRE_BINAIRE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "decalage_circulaire_binaire",
  name: "Décalage Circulaire Binaire",
  capability: "alphanumeric" as const,
  settings: DECALAGE_CIRCULAIRE_BINAIRE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
