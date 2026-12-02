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

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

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

function encodeQuagmire(
  text: string,
  variant: 1 | 2 | 3 | 4,
  plainKey: string,
  cipherKey: string,
  indicatorKey: string,
  decode: boolean,
): string {
  const ind = cleanKeyword(indicatorKey, 'KEY');
  const pAlpha = variant === 1 || variant === 3 || variant === 4 ? buildKeyedAlphabet(plainKey || 'PLAIN') : AZ;
  const cAlpha =
    variant === 2 || variant === 4
      ? buildKeyedAlphabet(cipherKey || 'CIPHER')
      : variant === 3
        ? pAlpha
        : AZ;

  return mapLetters(text, (_idx, pos, ch) => {
    const indChar = ind[pos % ind.length];
    const shift = cAlpha.indexOf(indChar);
    if (!decode) {
      const pi = pAlpha.indexOf(ch);
      return cAlpha[mod(pi + shift, 26)];
    }
    const ci = cAlpha.indexOf(ch);
    return pAlpha[mod(ci - shift, 26)];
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
    id: 'chiffre_quagmire_3',
    name: "Quagmire 3",
    capability: 'alphabetic',
    settings: [KEY_FIELD, { key: 'key3', label: 'Clé indicatrice', type: 'text', defaultValue: 'KEY', uppercase: true }],
    encode: (t, o) => encodeQuagmire(t, 3, String(o?.key ?? 'SCOUT'), '', String(o?.key3 ?? 'KEY'), false),
    decode: (t, o) => encodeQuagmire(t, 3, String(o?.key ?? 'SCOUT'), '', String(o?.key3 ?? 'KEY'), true),
  };

export const CHIFFRE_QUAGMIRE_3_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_quagmire_3",
  name: "Quagmire 3",
  capability: "alphabetic" as const,
  settings: CHIFFRE_QUAGMIRE_3_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
