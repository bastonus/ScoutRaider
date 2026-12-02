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

function encodeSlidefair(text: string, keyStr: string, decode: boolean): string {
  const k = cleanKeyword(keyStr, 'SLIDEFAIR');
  const letters = cleanAlpha(text).replace(/[^A-Z]/g, '').split('');
  if (!decode && letters.length % 2 === 1) letters.push('X');
  let out = '';
  for (let i = 0; i + 1 < letters.length; i += 2) {
    const a = AZ.indexOf(letters[i]);
    const b = AZ.indexOf(letters[i + 1]);
    const s = AZ.indexOf(k[(i / 2) % k.length]);
    if (a === mod(b - s, 26)) {
      out += AZ[mod(a - 1, 26)] + AZ[mod(b - 1, 26)];
    } else {
      out += AZ[mod(b - s, 26)] + AZ[mod(a + s, 26)];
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
    id: 'chiffre_slidefair',
    name: "Slidefair",
    capability: 'alphabetic',
    settings: [{ ...KEY_FIELD, defaultValue: 'SLIDEFAIR' }],
    encode: (t, o) => encodeSlidefair(t, String(o?.key ?? 'SLIDEFAIR'), false),
    decode: (t, o) => encodeSlidefair(t, String(o?.key ?? 'SLIDEFAIR'), true),
  };

export const CHIFFRE_SLIDEFAIR_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_slidefair",
  name: "Slidefair",
  capability: "alphabetic" as const,
  settings: CHIFFRE_SLIDEFAIR_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
