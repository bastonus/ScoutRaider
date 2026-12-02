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
    id: 'chiffre_decalage_ascii',
    name: "Décalage ASCII",
    capability: 'alphanumeric',
    settings: [{ key: 'offset', label: 'Décalage ASCII', type: 'number', defaultValue: 3, min: -94, max: 94 }],
    encode: (t, o) => {
      const off = Number(o?.offset ?? 3);
      return Array.from(t)
        .map((c) => {
          const code = c.charCodeAt(0);
          if (code >= 32 && code <= 126) {
            return String.fromCharCode(32 + ((((code - 32 + off) % 95) + 95) % 95));
          }
          return c;
        })
        .join('');
    },
    decode: (t, o) => {
      const off = Number(o?.offset ?? 3);
      return Array.from(t)
        .map((c) => {
          const code = c.charCodeAt(0);
          if (code >= 32 && code <= 126) {
            return String.fromCharCode(32 + ((((code - 32 - off) % 95) + 95) % 95));
          }
          return c;
        })
        .join('');
    },
  };

export const CHIFFRE_DECALAGE_ASCII_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_decalage_ascii",
  name: "Décalage ASCII",
  capability: "alphanumeric" as const,
  settings: CHIFFRE_DECALAGE_ASCII_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
