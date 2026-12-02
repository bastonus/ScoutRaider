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
    id: 'code_gray',
    name: "Gray",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) =>
      Array.from(toBytes(t))
        .map((b) => (b ^ (b >> 1)).toString(2).padStart(8, '0'))
        .join(' '),
    decode: (t) => {
      const bytes = t
        .trim()
        .split(/\s+/)
        .filter((tok) => /^[01]+$/.test(tok))
        .map((tok) => {
          let g = parseInt(tok, 2);
          let b = 0;
          while (g > 0) {
            b ^= g;
            g >>= 1;
          }
          return b;
        });
      return fromBytes(new Uint8Array(bytes));
    },
  };

export const CODE_GRAY_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "code_gray",
  name: "Gray",
  capability: "alphanumeric" as const,
  settings: CODE_GRAY_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
