import { normalizeAccents, type ModuleSettingField } from '../utils';

export type CuneiformeFont = 'behistun' | 'noto_old_persian';

export interface CuneiformeOptions {
  cuneiformeFont?: CuneiformeFont;
  decode?: boolean;
}

const OLD_PERSIAN_LETTERS: Record<string, string> = {
  "A": "𐎠",
  "B": "𐎡",
  "C": "𐎢",
  "D": "𐎣",
  "E": "𐎤",
  "F": "𐎥",
  "G": "𐎦",
  "H": "𐎧",
  "I": "𐎨",
  "J": "𐎩",
  "K": "𐎪",
  "L": "𐎫",
  "M": "𐎬",
  "N": "𐎭",
  "O": "𐎮",
  "P": "𐎯",
  "Q": "𐎰",
  "R": "𐎱",
  "S": "𐎲",
  "T": "𐎳",
  "U": "𐎴",
  "V": "𐎵",
  "W": "𐎶",
  "X": "𐎷",
  "Y": "𐎸",
  "Z": "𐎹"
};
const OLD_PERSIAN_DIGITS: Record<string, string> = {
  "0": "𐎺",
  "1": "𐎻",
  "2": "𐎼",
  "3": "𐎽",
  "4": "𐎾",
  "5": "𐎿",
  "6": "𐏀",
  "7": "𐏁",
  "8": "𐏂",
  "9": "𐏃"
};
const REVERSE_OLD_PERSIAN: Record<string, string> = {
  ...Object.fromEntries(Object.entries(OLD_PERSIAN_LETTERS).map(([k, v]) => [v, k])),
  ...Object.fromEntries(Object.entries(OLD_PERSIAN_DIGITS).map(([k, v]) => [v, k])),
};

export const CUNEIFORME_SETTINGS: ModuleSettingField[] = [
  {
    key: 'cuneiformeFont',
    label: 'Police cunéiforme',
    type: 'select',
    defaultValue: 'behistun',
    renderAsFontPicker: true,
    options: [
      {
        value: 'behistun',
        label: 'Behistun (Perse achéménide)',
        fontClass: 'font-cuneiforme-behistun',
        previewText: 'SCOUT RAIDER',
        previewNote: 'A–Z & 0–9',
      },
      {
        value: 'noto_old_persian',
        label: 'Noto Sans Old Persian (Unicode 𐎠–𐏕)',
        fontClass: 'font-cuneiforme-noto-persian',
        previewText: "𐎲𐎢𐎮𐎴𐎳",
        previewNote: 'Unicode U+103A0',
      },
    ],
  },
];

export function encodeCuneiforme(text: string, options: CuneiformeOptions = {}): string {
  if (options.decode) return decodeCuneiforme(text);
  const clean = normalizeAccents(text).toUpperCase();
  if ((options.cuneiformeFont ?? 'behistun') === 'noto_old_persian') {
    return Array.from(clean).map((ch) => OLD_PERSIAN_LETTERS[ch] ?? OLD_PERSIAN_DIGITS[ch] ?? ch).join('');
  }
  return clean;
}

export function decodeCuneiforme(text: string): string {
  const decodedUnicode = Array.from(text).map((ch) => REVERSE_OLD_PERSIAN[ch] ?? ch).join('');
  return normalizeAccents(decodedUnicode).toUpperCase();
}

export function getFontClass(options: CuneiformeOptions = {}): string {
  return (options.cuneiformeFont ?? 'behistun') === 'noto_old_persian'
    ? 'font-cuneiforme-noto-persian'
    : 'font-cuneiforme-behistun';
}

export function getAnnexeData(options: CuneiformeOptions = {}) {
  const isNoto = (options.cuneiformeFont ?? 'behistun') === 'noto_old_persian';
  const valueClass = getFontClass(options);
  return {
    title: isNoto ? 'Cunéiforme Persan · Noto Old Persian (Unicode)' : 'Cunéiforme Persan (Behistun)',
    subtitle: isNoto ? 'Clous achéménides Unicode U+103A0..U+103D5' : 'Clous cunéiformes achéménides A–Z & 0–9',
    valueClass,
    pairs: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((ch) => ({
      key: ch,
      value: isNoto ? OLD_PERSIAN_LETTERS[ch] : ch,
      valueClass,
    })),
    digitsPairs: '0123456789'.split('').map((d) => ({
      key: d,
      value: isNoto ? OLD_PERSIAN_DIGITS[d] : d,
      valueClass,
    })),
  };
}

export default {
  id: 'cuneiforme_persan',
  name: 'Cunéiforme Persan (Behistun)',
  capability: 'alphanumeric',
  settings: CUNEIFORME_SETTINGS,
  encode: encodeCuneiforme,
  decode: decodeCuneiforme,
  getFontClass,
  getAnnexeData,
};
