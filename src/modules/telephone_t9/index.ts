/**
 * Code téléphone (T9 / multi-tap) — Standard v2.1
 * Encodes letters (A=2..Z=9999), space ('0' or '/'), punctuation (1=., 11=,, 111=?, 1111=!)
 * and digits ([0]..[9]) so alphanumeric messages like "RDV 14H30!" round-trip losslessly.
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export const T9_SETTINGS: ModuleSettingField[] = [
  {
    key: 't9WordSeparator',
    label: 'Séparateur de mots',
    type: 'select',
    defaultValue: 'zero',
    options: [
      { value: 'zero', label: 'Touche 0 (standard)' },
      { value: 'slash', label: 'Barre oblique ( / )' },
    ],
  },
];

const T9_MAP: Record<string, string> = {
  A: '2', B: '22', C: '222',
  D: '3', E: '33', F: '333',
  G: '4', H: '44', I: '444',
  J: '5', K: '55', L: '555',
  M: '6', N: '66', O: '666',
  P: '7', Q: '77', R: '777', S: '7777',
  T: '8', U: '88', V: '888',
  W: '9', X: '99', Y: '999', Z: '9999',
  '.': '1', ',': '11', '?': '111', '!': '1111', "'": '11111', '-': '111111',
};

const REVERSE_T9: Record<string, string> = Object.fromEntries(
  Object.entries(T9_MAP).map(([k, v]) => [v, k]),
);

export function encodeTelephoneT9(
  text: string,
  wordSeparator: 'zero' | 'slash' = 'zero',
): { encoded_text: string } {
  const norm = normalizeAccents(text).toUpperCase();
  const tokens: string[] = [];

  for (const ch of norm) {
    if (ch === ' ') {
      tokens.push(wordSeparator === 'slash' ? '/' : '0');
    } else if (T9_MAP[ch]) {
      tokens.push(T9_MAP[ch]);
    } else if (ch >= '0' && ch <= '9') {
      tokens.push(`[${ch}]`);
    } else {
      tokens.push(ch);
    }
  }

  return { encoded_text: tokens.join(' ') };
}

export function decodeTelephoneT9(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return trimmed
    .split(/\s+/)
    .map((tok) => {
      if (tok === '0' || tok === '/') return ' ';
      const bracketDigit = tok.match(/^\[(\d)\]$/);
      if (bracketDigit) return bracketDigit[1];
      return REVERSE_T9[tok] ?? tok;
    })
    .join('');
}

export default {
  id: 'code_telephone_t9',
  name: "Téléphone (T9 / multi-tap)",
  capability: 'alphanumeric',
  settings: T9_SETTINGS,
  transform: (text: string, opts?: { wordSeparator?: 'zero' | 'slash' }) =>
    encodeTelephoneT9(text, opts?.wordSeparator ?? 'zero').encoded_text,
  encode: encodeTelephoneT9,
  decode: decodeTelephoneT9,
};
