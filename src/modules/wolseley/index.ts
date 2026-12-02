import { normalizeAccents, type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function cleanAlpha(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

function buildKeyedAlphabet(key: string, alphabet = AZ): string {
  const seen = new Set<string>();
  let out = '';
  for (const ch of cleanAlpha(key) + alphabet) {
    if (alphabet.includes(ch) && !seen.has(ch)) {
      seen.add(ch);
      out += ch;
    }
  }
  return out;
}

function make5x5Grid(key: string): string {
  const base = 'ABCDEFGHIKLMNOPQRSTUVWXYZ';
  return buildKeyedAlphabet(key.replace(/J/gi, 'I'), base);
}

function encodeWolseley(text: string, keyStr: string): string {
  const alpha = make5x5Grid(keyStr || 'WOLSELEY');
  const rev = alpha.split('').reverse().join('');
  return cleanAlpha(text)
    .replace(/J/g, 'I')
    .split('')
    .map((ch) => {
      const i = alpha.indexOf(ch);
      return i >= 0 ? rev[i] : ch;
    })
    .join('');
}

const KEY_FIELD: ModuleSettingField = {
  key: 'key',
  label: 'Mot-clé',
  type: 'text',
  defaultValue: 'SCOUT',
  uppercase: true,
  placeholder: 'SCOUT',
};

const def: LocalCipherDef = {
    id: 'chiffre_wolseley',
    name: "Wolseley",
    capability: 'alphabetic',
    settings: [{ ...KEY_FIELD, defaultValue: 'WOLSELEY' }],
    encode: (t, o) => encodeWolseley(t, String(o?.key ?? 'WOLSELEY')),
    decode: (t, o) => encodeWolseley(t, String(o?.key ?? 'WOLSELEY')),
  };

export const CHIFFRE_WOLSELEY_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_wolseley",
  name: "Wolseley",
  capability: "alphabetic" as const,
  settings: CHIFFRE_WOLSELEY_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
