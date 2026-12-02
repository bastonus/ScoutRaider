import { normalizeAccents, type ModuleSettingField } from '../utils';

export type BaybayinFont = 'panitik' | 'noto_tagalog';

export interface BaybayinOptions {
  baybayinFont?: BaybayinFont;
  decode?: boolean;
}

const NOTO_TAGALOG_LETTERS: Record<string, string> = {
  "A": "ᜀ",
  "B": "ᜁ",
  "C": "ᜂ",
  "D": "ᜃ",
  "E": "ᜄ",
  "F": "ᜅ",
  "G": "ᜆ",
  "H": "ᜇ",
  "I": "ᜈ",
  "J": "ᜉ",
  "K": "ᜊ",
  "L": "ᜋ",
  "M": "ᜌ",
  "N": "ᜍ",
  "O": "ᜎ",
  "P": "ᜏ",
  "Q": "ᜐ",
  "R": "ᜑ",
  "S": "ᜀᜒ",
  "T": "ᜁᜒ",
  "U": "ᜂᜒ",
  "V": "ᜃᜒ",
  "W": "ᜄᜒ",
  "X": "ᜅᜒ",
  "Y": "ᜆᜒ",
  "Z": "ᜇᜒ"
};
const REVERSE_NOTO_TAGALOG = Object.fromEntries(
  Object.entries(NOTO_TAGALOG_LETTERS).map(([k, v]) => [v, k]),
);

export const BAYBAYIN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'baybayinFont',
    label: 'Police Baybayin',
    type: 'select',
    defaultValue: 'panitik',
    renderAsFontPicker: true,
    options: [
      { value: 'panitik', label: 'Panitik 16 (Tagalog)', fontClass: 'font-baybayin-panitik', previewText: 'SCOUT RAIDER', previewNote: 'A–Z & 0–9' },
      { value: 'noto_tagalog', label: 'Noto Sans Tagalog (Unicode ᜀ–᜔)', fontClass: 'font-baybayin-noto', previewText: "ᜀᜒᜂᜎᜂᜒᜁᜒ", previewNote: 'Unicode U+1700' },
    ],
  },
];

export function encodeBaybayin(text: string, options: BaybayinOptions = {}): string {
  if (options.decode) return decodeBaybayin(text);
  const clean = normalizeAccents(text).toUpperCase();
  if ((options.baybayinFont ?? 'panitik') === 'noto_tagalog') {
    return Array.from(clean).map((ch) => NOTO_TAGALOG_LETTERS[ch] ?? ch).join('');
  }
  return clean;
}

export function decodeBaybayin(text: string): string {
  const tokens = Object.entries(REVERSE_NOTO_TAGALOG).sort((a, b) => b[0].length - a[0].length);
  let out = '';
  let i = 0;
  while (i < text.length) {
    const slice = text.slice(i);
    const hit = tokens.find(([glyph]) => slice.startsWith(glyph));
    if (hit) {
      out += hit[1];
      i += hit[0].length;
    } else {
      out += text[i];
      i++;
    }
  }
  return normalizeAccents(out).toUpperCase();
}

export function getFontClass(options: BaybayinOptions = {}): string {
  return (options.baybayinFont ?? 'panitik') === 'noto_tagalog'
    ? 'font-baybayin-noto'
    : 'font-baybayin-panitik';
}

export function getAnnexeData(options: BaybayinOptions = {}) {
  const isNoto = (options.baybayinFont ?? 'panitik') === 'noto_tagalog';
  const valueClass = getFontClass(options);
  return {
    title: isNoto ? 'Baybayin · Noto Sans Tagalog (Unicode)' : 'Baybayin (Panitik)',
    subtitle: isNoto ? 'Syllabaire Tagalog Unicode U+1700..U+1714' : 'Écriture Baybayin A–Z & 0–9',
    valueClass,
    pairs: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((ch) => ({
      key: ch,
      value: isNoto ? NOTO_TAGALOG_LETTERS[ch] : ch,
      valueClass,
    })),
    ...(isNoto ? {} : { digitsPairs: '0123456789'.split('').map((d) => ({ key: d, value: d, valueClass })) }),
  };
}

export default {
  id: 'baybayin_panitik',
  name: 'Baybayin (Panitik)',
  capability: 'alphanumeric',
  settings: BAYBAYIN_SETTINGS,
  encode: encodeBaybayin,
  decode: decodeBaybayin,
  getFontClass,
  getAnnexeData,
};
