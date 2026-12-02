import { type ModuleSettingField } from '../utils';

export type JapaneseNumeralMode = 'standard' | 'digits';

export interface JapaneseNumeralOptions {
  japaneseMode?: JapaneseNumeralMode;
  decode?: boolean;
}

export const JAPANESE_NUMERAL_SETTINGS: ModuleSettingField[] = [
  {
    key: 'japaneseMode',
    label: 'Notation japonaise',
    type: 'select',
    defaultValue: 'standard',
    options: [
      { value: 'standard', label: 'Numération japonaise (42 → 四十二)' },
      { value: 'digits', label: 'Chiffre par chiffre (42 → 四二)' },
    ],
  },
];

const KANJI_DIGITS = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'] as const;
const DIGIT_MAP: Record<string, number> = {
  '〇': 0, '零': 0,
  '一': 1, '二': 2, '三': 3, '四': 4, '五': 5,
  '六': 6, '七': 7, '八': 8, '九': 9,
};
const SMALL_UNIT_MAP: Record<string, number> = { '十': 10, '百': 100, '千': 1000 };

function toJapaneseChunkUnder10000(n: number): string {
  if (n === 0) return '';
  let out = '';
  const thousands = Math.floor(n / 1000);
  const hundreds = Math.floor((n % 1000) / 100);
  const tens = Math.floor((n % 100) / 10);
  const ones = n % 10;

  if (thousands > 0) out += (thousands > 1 ? KANJI_DIGITS[thousands] : '') + '千';
  if (hundreds > 0) out += (hundreds > 1 ? KANJI_DIGITS[hundreds] : '') + '百';
  if (tens > 0) out += (tens > 1 ? KANJI_DIGITS[tens] : '') + '十';
  if (ones > 0) out += KANJI_DIGITS[ones];
  return out;
}

export function intToJapaneseKanji(n: number): string {
  if (!Number.isFinite(n) || n < 0) return String(n);
  const intVal = Math.floor(n);
  if (intVal === 0) return '〇';
  if (intVal >= 100000000) {
    // Fallback digit-by-digit above 1 oku
    return String(intVal)
      .split('')
      .map((d) => KANJI_DIGITS[Number(d)])
      .join('');
  }
  const man = Math.floor(intVal / 10000);
  const rem = intVal % 10000;
  let out = '';
  if (man > 0) out += toJapaneseChunkUnder10000(man) + '万';
  if (rem > 0) out += toJapaneseChunkUnder10000(rem);
  return out;
}

function parseKanjiSequence(seq: string): number {
  const chars = Array.from(seq);
  // Check if purely positional digits (no 十百千万)
  const hasUnits = chars.some((c) => c === '十' || c === '百' || c === '千' || c === '万');
  if (!hasUnits) {
    return parseInt(
      chars.map((c) => String(DIGIT_MAP[c] ?? 0)).join(''),
      10,
    );
  }
  let total = 0;
  let section = 0;
  let currentDigit = 0;
  let hasDigit = false;
  for (const ch of chars) {
    if (DIGIT_MAP[ch] !== undefined) {
      currentDigit = DIGIT_MAP[ch];
      hasDigit = true;
    } else if (SMALL_UNIT_MAP[ch] !== undefined) {
      const mul = SMALL_UNIT_MAP[ch];
      section += (hasDigit ? currentDigit : 1) * mul;
      currentDigit = 0;
      hasDigit = false;
    } else if (ch === '万') {
      if (hasDigit) {
        section += currentDigit;
        currentDigit = 0;
        hasDigit = false;
      }
      total += (section === 0 ? 1 : section) * 10000;
      section = 0;
    }
  }
  if (hasDigit) section += currentDigit;
  return total + section;
}

export function encodeJapaneseNumerals(
  text: string,
  options: JapaneseNumeralOptions = {},
): string {
  if (options.decode) return decodeJapaneseNumerals(text);
  const mode = options.japaneseMode ?? 'standard';
  return text.replace(/\d+/g, (numStr) => {
    if (mode === 'digits') {
      return numStr
        .split('')
        .map((d) => KANJI_DIGITS[Number(d)])
        .join('');
    }
    return intToJapaneseKanji(parseInt(numStr, 10));
  });
}

export function decodeJapaneseNumerals(text: string): string {
  return text.replace(/[〇零一二三四五六七八九十百千万]+/g, (seq) =>
    String(parseKanjiSequence(seq)),
  );
}

export default {
  id: 'japanse_cijfers',
  name: 'Chiffres japonais (Kanji)',
  capability: 'numeric',
  settings: JAPANESE_NUMERAL_SETTINGS,
  encode: encodeJapaneseNumerals,
  decode: decodeJapaneseNumerals,
};
