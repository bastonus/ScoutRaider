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
    id: 'convertisseur_alt_codes',
    name: 'ALT-Codes',
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => Array.from(t).map((c) => `Alt+${c.charCodeAt(0)}`).join(' '),
    decode: (t) =>
      t
        .trim()
        .split(/\s+/)
        .map((p) => {
          const n = parseInt(p.replace(/^alt\+/i, ''), 10);
          return !Number.isNaN(n) ? String.fromCharCode(n) : p;
        })
        .join(''),
  };

export const CONVERTISSEUR_ALT_CODES_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "convertisseur_alt_codes",
  name: "ALT-Codes",
  capability: "alphanumeric" as const,
  settings: CONVERTISSEUR_ALT_CODES_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
