import { normalizeAccents, type ModuleSettingField } from '../utils';

export type ScrabbleLang = 'fr' | 'nl' | 'en' | 'de';
export type ScrabbleMode = 'letters' | 'word_sum';

export interface ScrabbleOptions {
  scrabbleLang?: ScrabbleLang;
  scrabbleMode?: ScrabbleMode;
}

export const SCRABBLE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'scrabbleLang',
    label: 'Édition / Langue',
    type: 'select',
    defaultValue: 'fr',
    options: [
      { value: 'fr', label: 'Français (A=1, K/W/X/Y/Z=10)' },
      { value: 'nl', label: 'Néerlandais moderne (C/W=5, Q=10)' },
      { value: 'en', label: 'Anglais (Q/Z=10, K=5, X/J=8)' },
      { value: 'de', label: 'Allemand (Q/Y=10, X=8, J/V=6)' },
    ],
  },
  {
    key: 'scrabbleMode',
    label: 'Mode de calcul',
    type: 'select',
    defaultValue: 'letters',
    options: [
      { value: 'letters', label: 'Points par lettre (1-3-1-1-1)' },
      { value: 'word_sum', label: 'Somme par mot' },
    ],
  },
];

const TABLES: Record<ScrabbleLang, Record<string, number>> = {
  fr: {
    A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 10, L: 1, M: 2,
    N: 1, O: 1, P: 3, Q: 8, R: 1, S: 1, T: 1, U: 1, V: 4, W: 10, X: 10, Y: 10, Z: 10,
  },
  nl: {
    A: 1, B: 3, C: 5, D: 2, E: 1, F: 4, G: 3, H: 4, I: 1, J: 4, K: 3, L: 3, M: 3,
    N: 1, O: 1, P: 3, Q: 10, R: 2, S: 2, T: 2, U: 4, V: 4, W: 5, X: 8, Y: 8, Z: 4,
  },
  en: {
    A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
    N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
  },
  de: {
    A: 1, B: 3, C: 4, D: 1, E: 1, F: 4, G: 2, H: 2, I: 1, J: 6, K: 4, L: 2, M: 3,
    N: 1, O: 2, P: 4, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 6, W: 3, X: 8, Y: 10, Z: 3,
  },
};

export function encodeScrabble(text: string, options: ScrabbleOptions = {}): string {
  const lang = options.scrabbleLang ?? 'fr';
  const mode = options.scrabbleMode ?? 'letters';
  const table = TABLES[lang] ?? TABLES.fr;
  const clean = normalizeAccents(text).toUpperCase();

  return clean
    .split(/(\s+)/)
    .map((part) => {
      if (!part) return '';
      if (/^\s+$/.test(part)) return part;
      if (mode === 'word_sum') {
        let sum = 0;
        let hasAlpha = false;
        for (const ch of part) {
          if (table[ch] !== undefined) {
            sum += table[ch];
            hasAlpha = true;
          }
        }
        return hasAlpha ? String(sum) : part;
      }
      const vals: string[] = [];
      for (const ch of part) {
        vals.push(table[ch] !== undefined ? String(table[ch]) : ch);
      }
      return vals.join('-');
    })
    .join('');
}

export default {
  id: 'scrabble_letterwaarde',
  name: 'Valeurs Scrabble (FR / NL / EN / DE)',
  capability: 'alphabetic',
  settings: SCRABBLE_SETTINGS,
  encode: encodeScrabble,
};
