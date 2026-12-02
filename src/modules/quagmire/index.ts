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

const def: LocalCipherDef = {
    id: 'chiffre_quagmire',
    name: "Quagmire",
    capability: 'alphabetic',
    settings: [
      { key: 'variant', label: 'Variante', type: 'select', defaultValue: '3', options: [
        { value: '1', label: 'Quagmire I' }, { value: '2', label: 'Quagmire II' },
        { value: '3', label: 'Quagmire III' }, { value: '4', label: 'Quagmire IV' },
      ] },
      { key: 'key', label: 'Clé alphabet clair', type: 'text', defaultValue: 'PLAIN', uppercase: true },
      { key: 'key2', label: 'Clé alphabet chiffré', type: 'text', defaultValue: 'CIPHER', uppercase: true },
      { key: 'key3', label: 'Clé indicatrice', type: 'text', defaultValue: 'KEY', uppercase: true },
    ],
    encode: (t, o) => encodeQuagmire(t, (Number(o?.variant ?? 3) as 1 | 2 | 3 | 4), String(o?.key ?? 'PLAIN'), String(o?.key2 ?? 'CIPHER'), String(o?.key3 ?? 'KEY'), false),
    decode: (t, o) => encodeQuagmire(t, (Number(o?.variant ?? 3) as 1 | 2 | 3 | 4), String(o?.key ?? 'PLAIN'), String(o?.key2 ?? 'CIPHER'), String(o?.key3 ?? 'KEY'), true),
  };

export const CHIFFRE_QUAGMIRE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_quagmire",
  name: "Quagmire",
  capability: "alphabetic" as const,
  settings: CHIFFRE_QUAGMIRE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
