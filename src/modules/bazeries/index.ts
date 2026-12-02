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

const FRENCH_UNITS = ['', 'UN', 'DEUX', 'TROIS', 'QUATRE', 'CINQ', 'SIX', 'SEPT', 'HUIT', 'NEUF'];

const FRENCH_TEENS = ['DIX', 'ONZE', 'DOUZE', 'TREIZE', 'QUATORZE', 'QUINZE', 'SEIZE', 'DIXSEPT', 'DIXHUIT', 'DIXNEUF'];

const FRENCH_TENS = ['', 'DIX', 'VINGT', 'TRENTE', 'QUARANTE', 'CINQUANTE', 'SOIXANTE', 'SOIXANTEDIX', 'QUATREVINGT', 'QUATREVINGTDIX'];

function numberToFrenchWords(num: number): string {
  const n = Math.max(1, Math.min(99999, Math.floor(num) || 1945));
  const parts: string[] = [];
  const thousands = Math.floor(n / 1000);
  if (thousands > 0) {
    if (thousands > 1) parts.push(numberToFrenchWords(thousands));
    parts.push('MILLE');
  }
  const rem = n % 1000;
  const hundreds = Math.floor(rem / 100);
  if (hundreds > 0) {
    if (hundreds > 1) parts.push(FRENCH_UNITS[hundreds]);
    parts.push('CENT');
  }
  const lastTwo = rem % 100;
  if (lastTwo >= 10 && lastTwo <= 19) {
    parts.push(FRENCH_TEENS[lastTwo - 10]);
  } else if (lastTwo > 0) {
    const t = Math.floor(lastTwo / 10);
    const u = lastTwo % 10;
    if (t > 0) parts.push(FRENCH_TENS[t]);
    if (u > 0) parts.push(FRENCH_UNITS[u]);
  }
  return parts.join('');
}

function encodeBazeries(text: string, numKey: number, decode: boolean): string {
  const n = Math.max(1, Math.floor(Number(numKey) || 3752));
  const digits = String(n)
    .split('')
    .map((d) => Math.max(1, parseInt(d, 10) || 1));
  const wordKey = numberToFrenchWords(n);
  const gridKeyed = make5x5Grid(wordKey); // row-wise keyed
  // Standard vertical grid 5x5: A..Z written vertically
  const verticalGrid = Array.from({ length: 25 }, (_, i) => {
    const r = i % 5;
    const c = Math.floor(i / 5);
    return gridKeyed[r * 5 + c];
  }).join('');
  const cleanStd = 'ABCDEFGHIKLMNOPQRSTUVWXYZ';

  const reverseBlocks = (s: string): string => {
    let out = '';
    let i = 0;
    let d = 0;
    while (i < s.length) {
      const sz = digits[d % digits.length];
      out += s.slice(i, i + sz).split('').reverse().join('');
      i += sz;
      d++;
    }
    return out;
  };

  if (!decode) {
    const letters = cleanAlpha(text).replace(/J/g, 'I').replace(/[^A-Z]/g, '');
    const rev = reverseBlocks(letters);
    return rev
      .split('')
      .map((ch) => {
        const idx = cleanStd.indexOf(ch);
        return idx >= 0 ? verticalGrid[idx] : ch;
      })
      .join('');
  }
  const letters = cleanAlpha(text).replace(/J/g, 'I').replace(/[^A-Z]/g, '');
  const sub = letters
    .split('')
    .map((ch) => {
      const idx = verticalGrid.indexOf(ch);
      return idx >= 0 ? cleanStd[idx] : ch;
    })
    .join('');
  return reverseBlocks(sub);
}

const def: LocalCipherDef = {
    id: 'chiffre_bazeries',
    name: "Bazeries",
    capability: 'alphabetic',
    settings: [{ key: 'offset', label: 'Nombre clé (1–9999)', type: 'number', defaultValue: 3752, min: 1, max: 99999 }],
    encode: (t, o) => encodeBazeries(t, Number(o?.offset ?? 3752), false),
    decode: (t, o) => encodeBazeries(t, Number(o?.offset ?? 3752), true),
  };

export const CHIFFRE_BAZERIES_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_bazeries",
  name: "Bazeries",
  capability: "alphabetic" as const,
  settings: CHIFFRE_BAZERIES_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
