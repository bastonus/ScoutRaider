import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const def: LocalCipherDef = {
    id: 'encodage_leb128',
    name: 'LEB128',
    capability: 'alphanumeric',
    settings: [],
    encode: (t) =>
      Array.from(t)
        .map((ch) => {
          let v = ch.codePointAt(0) ?? 0;
          const bytes: string[] = [];
          do {
            let byte = v & 0x7f;
            v >>>= 7;
            if (v !== 0) byte |= 0x80;
            bytes.push(byte.toString(16).toUpperCase().padStart(2, '0'));
          } while (v !== 0);
          return bytes.join(' ');
        })
        .join(' '),
    decode: (t) => {
      const hexes = t.trim().split(/\s+/).map((h) => parseInt(h, 16)).filter((n) => !Number.isNaN(n));
      let out = '', result = 0, shift = 0;
      for (const byte of hexes) {
        result |= (byte & 0x7f) << shift;
        if ((byte & 0x80) === 0) {
          out += String.fromCodePoint(result);
          result = 0;
          shift = 0;
        } else {
          shift += 7;
        }
      }
      return out;
    },
  };

export const ENCODAGE_LEB128_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "encodage_leb128",
  name: "LEB128",
  capability: "alphanumeric" as const,
  settings: ENCODAGE_LEB128_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
