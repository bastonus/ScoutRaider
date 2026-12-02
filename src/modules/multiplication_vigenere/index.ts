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

function modInverse(a: number, m: number): number {
  const na = mod(a, m);
  for (let x = 1; x < m; x++) {
    if ((na * x) % m === 1) return x;
  }
  return 1;
}

const COPRIME_26 = [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25];

function mapLetters(text: string, fn: (idx: number, pos: number, ch: string) => string): string {
  const norm = cleanAlpha(text);
  let pos = 0;
  let out = '';
  for (const ch of norm) {
    const idx = AZ.indexOf(ch);
    if (idx >= 0) {
      out += fn(idx, pos, ch);
      pos++;
    } else {
      out += ch;
    }
  }
  return out;
}

function encodeMultVigenere(text: string, keyStr: string, decode: boolean): string {
  const key = cleanKeyword(keyStr, 'SCOUT');
  return mapLetters(text, (idx, pos) => {
    const kCharIdx = AZ.indexOf(key[pos % key.length]);
    const mult = COPRIME_26[kCharIdx % COPRIME_26.length];
    if (!decode) return AZ[mod(idx * mult, 26)];
    const inv = modInverse(mult, 26);
    return AZ[mod(idx * inv, 26)];
  });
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
    id: 'chiffre_multiplication_vigenere',
    name: "Multiplication Vigenère",
    capability: 'alphabetic',
    settings: [KEY_FIELD],
    encode: (t, o) => encodeMultVigenere(t, String(o?.key ?? 'SCOUT'), false),
    decode: (t, o) => encodeMultVigenere(t, String(o?.key ?? 'SCOUT'), true),
  };

export const CHIFFRE_MULTIPLICATION_VIGENERE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_multiplication_vigenere",
  name: "Multiplication Vigenère",
  capability: "alphabetic" as const,
  settings: CHIFFRE_MULTIPLICATION_VIGENERE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
