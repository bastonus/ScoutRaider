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

const BASE45_ALPHA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

function encodeBase45(text: string, decode: boolean): string {
  if (!decode) {
    const bytes = toBytes(text);
    let out = '';
    for (let i = 0; i < bytes.length; i += 2) {
      if (i + 1 < bytes.length) {
        const x = bytes[i] * 256 + bytes[i + 1];
        const e = Math.floor(x / (45 * 45));
        const d = Math.floor((x % (45 * 45)) / 45);
        const c = x % 45;
        out += BASE45_ALPHA[c] + BASE45_ALPHA[d] + BASE45_ALPHA[e];
      } else {
        const x = bytes[i];
        out += BASE45_ALPHA[x % 45] + BASE45_ALPHA[Math.floor(x / 45)];
      }
    }
    return out;
  }
  const clean = text.toUpperCase();
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 3) {
    const chunk = clean.slice(i, i + 3);
    if (chunk.length === 3) {
      const c = BASE45_ALPHA.indexOf(chunk[0]);
      const d = BASE45_ALPHA.indexOf(chunk[1]);
      const e = BASE45_ALPHA.indexOf(chunk[2]);
      if (c >= 0 && d >= 0 && e >= 0) {
        const v = c + d * 45 + e * 2025;
        bytes.push((v >> 8) & 0xff, v & 0xff);
      }
    } else if (chunk.length === 2) {
      const c = BASE45_ALPHA.indexOf(chunk[0]);
      const d = BASE45_ALPHA.indexOf(chunk[1]);
      if (c >= 0 && d >= 0) bytes.push(c + d * 45);
    }
  }
  return fromBytes(new Uint8Array(bytes));
}

const def: LocalCipherDef = {
    id: 'codage_base45',
    name: "Base45",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => encodeBase45(t, false),
    decode: (t) => encodeBase45(t, true),
  };

export const CODAGE_BASE45_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "codage_base45",
  name: "Base45",
  capability: "alphanumeric" as const,
  settings: CODAGE_BASE45_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
