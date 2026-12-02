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
    id: 'chiffre_decalage_unicode',
    name: 'Décalage Unicode',
    capability: 'alphanumeric',
    settings: [{ key: 'offset', label: 'Décalage points de code', type: 'number', defaultValue: 100, min: -10000, max: 10000 }],
    encode: (t, o) => {
      const off = Number(o?.offset ?? 100);
      return Array.from(t)
        .map((c) => (c === ' ' || c === '\n' ? c : String.fromCodePoint(Math.max(33, (c.codePointAt(0) ?? 33) + off))))
        .join('');
    },
    decode: (t, o) => {
      const off = Number(o?.offset ?? 100);
      return Array.from(t)
        .map((c) => (c === ' ' || c === '\n' ? c : String.fromCodePoint(Math.max(33, (c.codePointAt(0) ?? 33) - off))))
        .join('');
    },
  };

export const CHIFFRE_DECALAGE_UNICODE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_decalage_unicode",
  name: "Décalage Unicode",
  capability: "alphanumeric" as const,
  settings: CHIFFRE_DECALAGE_UNICODE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
