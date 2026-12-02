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

function encodeAutoclave(text: string, keyStr: string, decode: boolean): string {
  const key = cleanKeyword(keyStr, 'CLE');
  const norm = cleanAlpha(text);
  const keyQueue = key.split('').map((c) => AZ.indexOf(c));
  let qIdx = 0;
  let out = '';
  for (const ch of norm) {
    const idx = AZ.indexOf(ch);
    if (idx < 0) {
      out += ch;
      continue;
    }
    const k = keyQueue[qIdx++] ?? 0;
    if (!decode) {
      out += AZ[mod(idx + k, 26)];
      keyQueue.push(idx);
    } else {
      const plainIdx = mod(idx - k, 26);
      out += AZ[plainIdx];
      keyQueue.push(plainIdx);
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
    id: 'chiffre_autoclave',
    name: "Autoclave",
    capability: 'alphabetic',
    settings: [KEY_FIELD],
    encode: (t, o) => encodeAutoclave(t, String(o?.key ?? 'CLE'), false),
    decode: (t, o) => encodeAutoclave(t, String(o?.key ?? 'CLE'), true),
  };

export const CHIFFRE_AUTOCLAVE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_autoclave",
  name: "Autoclave",
  capability: "alphabetic" as const,
  settings: CHIFFRE_AUTOCLAVE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
