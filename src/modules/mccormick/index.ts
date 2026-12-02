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

function cleanKeyword(key: unknown, fallback = 'SCOUT'): string {
  const k = cleanAlpha(String(key ?? '')).replace(/[^A-Z]/g, '');
  return k || fallback;
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function encodeBellaso(text: string, keyStr: string): string {
  const key = cleanKeyword(keyStr, 'BELLASO');
  const norm = cleanAlpha(text);
  let kIdx = 0;
  let out = '';
  for (const ch of norm) {
    const idx = AZ.indexOf(ch);
    if (idx < 0) {
      out += ch;
      continue;
    }
    const shift = Math.floor(AZ.indexOf(key[kIdx % key.length]) / 2);
    kIdx++;
    if (idx < 13) {
      out += AZ[13 + mod(idx + shift, 13)];
    } else {
      out += AZ[mod(idx - 13 - shift, 13)];
    }
  }
  return out;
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
    id: 'chiffre_mccormick',
    name: "McCormick",
    capability: 'alphabetic',
    settings: [KEY_FIELD],
    encode: (t, o) => {
      const words = encodeBellaso(t, String(o?.key ?? 'MCCORMICK')).split(/\s+/).filter(Boolean);
      return words.map((w, i) => (i % 3 === 2 ? `(${w})` : w)).join(' ');
    },
    decode: (t, o) => encodeBellaso(t.replace(/[()]/g, ''), String(o?.key ?? 'MCCORMICK')),
  };

export const CHIFFRE_MCCORMICK_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_mccormick",
  name: "McCormick",
  capability: "alphabetic" as const,
  settings: CHIFFRE_MCCORMICK_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
