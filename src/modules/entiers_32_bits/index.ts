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

const def: LocalCipherDef = {
    id: 'entiers_32_bits',
    name: 'Entiers 32 Bits',
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => {
      const b = toBytes(t);
      const out: string[] = [];
      for (let i = 0; i < b.length; i += 4) {
        const v = ((b[i] << 24) | ((b[i + 1] ?? 0) << 16) | ((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0)) >>> 0;
        out.push(v.toString());
      }
      return out.join(' ');
    },
    decode: (t) => {
      const bytes: number[] = [];
      for (const tok of t.trim().split(/\s+/)) {
        if (!/^\d+$/.test(tok)) continue;
        const v = Number(tok) >>> 0;
        bytes.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
      }
      return fromBytes(new Uint8Array(bytes)).replace(/\0+$/, '');
    },
  };

export const ENTIERS_32_BITS_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "entiers_32_bits",
  name: "Entiers 32 Bits",
  capability: "alphanumeric" as const,
  settings: ENTIERS_32_BITS_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
