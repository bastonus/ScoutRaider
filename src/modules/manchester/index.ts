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
    id: 'code_manchester',
    name: "Manchester",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) =>
      Array.from(toBytes(t))
        .map((b) =>
          b
            .toString(2)
            .padStart(8, '0')
            .split('')
            .map((bit) => (bit === '1' ? '10' : '01'))
            .join(''),
        )
        .join(' '),
    decode: (t) => {
      const clean = t.replace(/[^01]/g, '');
      let bits = '';
      for (let i = 0; i + 1 < clean.length; i += 2) {
        bits += clean.slice(i, i + 2) === '10' ? '1' : '0';
      }
      const bytes: number[] = [];
      for (let i = 0; i + 8 <= bits.length; i += 8) {
        bytes.push(parseInt(bits.slice(i, i + 8), 2));
      }
      return fromBytes(new Uint8Array(bytes));
    },
  };

export const CODE_MANCHESTER_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "code_manchester",
  name: "Manchester",
  capability: "alphanumeric" as const,
  settings: CODE_MANCHESTER_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
