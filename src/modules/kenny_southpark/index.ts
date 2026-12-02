import { normalizeAccents, type ModuleSettingField } from '../utils';

export type KennyCase = 'preserve' | 'lower' | 'upper';

export interface KennyOptions {
  kennyCase?: KennyCase;
  decode?: boolean;
}

export const KENNY_SETTINGS: ModuleSettingField[] = [
  {
    key: 'kennyCase',
    label: 'Casse Kenny',
    type: 'select',
    defaultValue: 'preserve',
    options: [
      { value: 'preserve', label: 'Conserver la casse (A → Mmm, a → mmm)' },
      { value: 'lower', label: 'Tout en minuscules (mmm)' },
      { value: 'upper', label: 'Tout en majuscules (MMM)' },
    ],
  },
];

const SYMBOLS = ['m', 'p', 'f'] as const;
const LETTER_TO_KENNY: Record<string, string> = {};
const KENNY_TO_LETTER: Record<string, string> = {};

for (let i = 0; i < 26; i++) {
  const ch = String.fromCharCode(65 + i);
  const d0 = Math.floor(i / 9);
  const d1 = Math.floor((i % 9) / 3);
  const d2 = i % 3;
  const code = `${SYMBOLS[d0]}${SYMBOLS[d1]}${SYMBOLS[d2]}`;
  LETTER_TO_KENNY[ch] = code;
  KENNY_TO_LETTER[code] = ch;
}

export function encodeKenny(text: string, options: KennyOptions = {}): string {
  if (options.decode) return decodeKenny(text);
  const clean = normalizeAccents(text);
  const caseMode = options.kennyCase ?? 'preserve';
  const out: string[] = [];

  for (const ch of clean) {
    const upper = ch.toUpperCase();
    const triple = LETTER_TO_KENNY[upper];
    if (!triple) {
      out.push(ch);
      continue;
    }
    if (caseMode === 'upper') {
      out.push(triple.toUpperCase());
    } else if (caseMode === 'lower') {
      out.push(triple);
    } else {
      const isUpper = ch >= 'A' && ch <= 'Z';
      out.push(isUpper ? triple[0].toUpperCase() + triple.slice(1) : triple);
    }
  }
  return out.join('');
}

export function decodeKenny(text: string): string {
  return text.replace(/([mpfMPF]{3})/g, (match) => {
    const lower = match.toLowerCase();
    const decoded = KENNY_TO_LETTER[lower];
    if (!decoded) return match;
    const isUpper = match[0] >= 'A' && match[0] <= 'Z';
    return isUpper ? decoded : decoded.toLowerCase();
  });
}

export default {
  id: 'code_kenny_southpark',
  name: "Kenny (South Park)",
  capability: 'alphabetic',
  settings: KENNY_SETTINGS,
  encode: encodeKenny,
  decode: decodeKenny,
};
