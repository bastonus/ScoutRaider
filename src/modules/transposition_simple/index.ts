import type { ModuleSettingField } from '../utils';

export type SimpleTranspositionMode = 'word_reverse' | 'global_reverse' | 'pair_swap';

export const TRANSPOSITION_SIMPLE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'transpositionMode',
    label: 'Mode d’inversion',
    type: 'select',
    defaultValue: 'word_reverse',
    options: [
      { value: 'word_reverse', label: 'Inversion par mot (BONJOUR → RUOJNOB)' },
      { value: 'global_reverse', label: 'Inversion globale (lecture à l’envers)' },
      { value: 'pair_swap', label: 'Permutation par paires (AB CD → BA DC)' },
    ],
  },
];

function swapPairs(str: string): string {
  const chars = Array.from(str);
  for (let i = 0; i + 1 < chars.length; i += 2) {
    const tmp = chars[i];
    chars[i] = chars[i + 1];
    chars[i + 1] = tmp;
  }
  return chars.join('');
}

export function encodeTranspositionSimple(
  text: string,
  mode: SimpleTranspositionMode = 'word_reverse',
): { encoded_text: string } {
  if (!text) return { encoded_text: '' };

  if (mode === 'global_reverse') {
    const lines = text.split('\n');
    return {
      encoded_text: lines
        .map((line) => Array.from(line).reverse().join(''))
        .join('\n'),
    };
  }

  if (mode === 'pair_swap') {
    return {
      encoded_text: text
        .split(/(\s+)/)
        .map((tok) => (/^\s+$/.test(tok) ? tok : swapPairs(tok)))
        .join(''),
    };
  }

  // word_reverse: reverses contiguous word letters/digits while keeping spacing & punctuation places
  return {
    encoded_text: text.replace(/[\p{L}\p{N}]+/gu, (word) => Array.from(word).reverse().join('')),
  };
}

export default {
  id: 'transposition_simple',
  name: 'Transposition simple / Inversion',
  capability: 'alphabetic',
  settings: TRANSPOSITION_SIMPLE_SETTINGS,
  transform: (text: string) => encodeTranspositionSimple(text).encoded_text,
  encode: encodeTranspositionSimple,
};
