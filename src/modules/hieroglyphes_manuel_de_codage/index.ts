import { normalizeAccents, type ModuleSettingField } from '../utils';

export type HieroglyphesFont = 'egypt0' | 'glyph_basic2' | 'pharaoh_medium' | 'noto_gardiner';

export interface HieroglyphesOptions {
  hieroglyphesFont?: HieroglyphesFont;
  decode?: boolean;
}

const GARDINER_LETTERS: Record<string, string> = {
  "A": "𓄿",
  "B": "𓃀",
  "C": "𓎡",
  "D": "𓂧",
  "E": "𓇋",
  "F": "𓆑",
  "G": "𓎼",
  "H": "𓉔",
  "I": "𓇌",
  "J": "𓆓",
  "K": "𓎢",
  "L": "𓃭",
  "M": "𓅓",
  "N": "𓈖",
  "O": "𓂝",
  "P": "𓊪",
  "Q": "𓏘",
  "R": "𓂋",
  "S": "𓋴",
  "T": "𓏏",
  "U": "𓅱",
  "V": "𓆐",
  "W": "𓅿",
  "X": "𓍢",
  "Y": "𓇍",
  "Z": "𓊃"
};
const GARDINER_DIGITS: Record<string, string> = {
  "0": "𓏺",
  "1": "𓏤",
  "2": "𓏥",
  "3": "𓏦",
  "4": "𓏧",
  "5": "𓏨",
  "6": "𓏩",
  "7": "𓏪",
  "8": "𓏫",
  "9": "𓏬"
};
const REVERSE_GARDINER: Record<string, string> = {
  ...Object.fromEntries(Object.entries(GARDINER_LETTERS).map(([k, v]) => [v, k])),
  ...Object.fromEntries(Object.entries(GARDINER_DIGITS).map(([k, v]) => [v, k])),
};

export const HIEROGLYPHES_SETTINGS: ModuleSettingField[] = [
  {
    key: 'hieroglyphesFont',
    label: 'Police hiéroglyphique',
    type: 'select',
    defaultValue: 'egypt0',
    renderAsFontPicker: true,
    options: [
      { value: 'egypt0', label: 'Egypt0 (Classique)', fontClass: 'font-hieroglyphes-egypt0', previewText: 'SCOUT RAIDER', previewNote: 'A–Z & 0–9' },
      { value: 'glyph_basic2', label: 'GlyphBasic2 (Gardiner)', fontClass: 'font-hieroglyphes-basic2', previewText: 'SCOUT RAIDER', previewNote: 'A–Z & 0–9' },
      { value: 'pharaoh_medium', label: 'Pharaoh Glyph Medium', fontClass: 'font-hieroglyphes-pharaoh', previewText: 'SCOUT RAIDER', previewNote: 'A–Z & 0–9' },
      { value: 'noto_gardiner', label: 'Noto Egyptian Hieroglyphs (Unicode 𓄿–𓏺)', fontClass: 'font-hieroglyphes-noto', previewText: "𓋴𓎡𓂝𓅱𓏏", previewNote: 'Unilitères Gardiner' },
    ],
  },
];

export function encodeHieroglyphes(text: string, options: HieroglyphesOptions = {}): string {
  if (options.decode) return decodeHieroglyphes(text);
  const clean = normalizeAccents(text).toUpperCase();
  const font = options.hieroglyphesFont ?? 'egypt0';
  if (font === 'pharaoh_medium') return clean.replace(/9/g, '@');
  if (font === 'noto_gardiner') {
    return Array.from(clean).map((ch) => GARDINER_LETTERS[ch] ?? GARDINER_DIGITS[ch] ?? ch).join('');
  }
  return clean;
}

export function decodeHieroglyphes(text: string): string {
  const decodedGardiner = Array.from(text).map((ch) => REVERSE_GARDINER[ch] ?? ch).join('');
  return normalizeAccents(decodedGardiner).toUpperCase().replace(/@/g, '9');
}

export function getFontClass(options: HieroglyphesOptions = {}): string {
  switch (options.hieroglyphesFont ?? 'egypt0') {
    case 'glyph_basic2': return 'font-hieroglyphes-basic2';
    case 'pharaoh_medium': return 'font-hieroglyphes-pharaoh';
    case 'noto_gardiner': return 'font-hieroglyphes-noto';
    default: return 'font-hieroglyphes-egypt0';
  }
}

export function getAnnexeData(options: HieroglyphesOptions = {}) {
  const isNoto = (options.hieroglyphesFont ?? 'egypt0') === 'noto_gardiner';
  const valueClass = getFontClass(options);
  return {
    title: isNoto ? 'Hiéroglyphes · Unilitères Gardiner Unicode' : 'Hiéroglyphes (Manuel de Codage)',
    subtitle: isNoto ? 'Signes unilitères égyptiens U+13000..U+1342E' : 'A–Z & 0–9 selon la police choisie',
    valueClass,
    pairs: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((ch) => ({
      key: ch,
      value: isNoto ? GARDINER_LETTERS[ch] : ch,
      valueClass,
    })),
    digitsPairs: '0123456789'.split('').map((d) => ({
      key: d,
      value: isNoto ? GARDINER_DIGITS[d] : (options.hieroglyphesFont === 'pharaoh_medium' && d === '9' ? '@' : d),
      valueClass,
    })),
  };
}

export default {
  id: 'hieroglyphes_manuel_de_codage',
  name: 'Hiéroglyphes (Manuel de Codage)',
  capability: 'alphanumeric',
  settings: HIEROGLYPHES_SETTINGS,
  encode: encodeHieroglyphes,
  decode: decodeHieroglyphes,
  getFontClass,
  getAnnexeData,
};
