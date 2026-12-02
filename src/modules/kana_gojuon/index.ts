import { normalizeAccents, type ModuleSettingField } from '../utils';

export type KanaScript = 'hiragana' | 'katakana';

export interface KanaGojuonOptions {
  kanaScript?: KanaScript;
  decode?: boolean;
}

const HIRAGANA_26 = 'あいうえおかきくけこさしすせそたちつてとなにぬねのは';
const KATAKANA_26 = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハ';
const KANJI_DIGITS = '〇一二三四五六七八九';

const HIRA_ENC: Record<string, string> = {};
const KATA_ENC: Record<string, string> = {};
const KANA_DEC: Record<string, string> = {};

for (let i = 0; i < 26; i++) {
  const letter = String.fromCharCode(65 + i);
  const h = HIRAGANA_26[i];
  const k = KATAKANA_26[i];
  HIRA_ENC[letter] = h;
  KATA_ENC[letter] = k;
  KANA_DEC[h] = letter;
  KANA_DEC[k] = letter;
}

for (let d = 0; d < 10; d++) {
  const digit = String(d);
  const kj = KANJI_DIGITS[d];
  HIRA_ENC[digit] = kj;
  KATA_ENC[digit] = kj;
  KANA_DEC[kj] = digit;
}

export const KANA_GOJUON_SETTINGS: ModuleSettingField[] = [
  {
    key: 'kanaScript',
    label: 'Système Kana (GoJuOn)',
    type: 'select',
    defaultValue: 'hiragana',
    renderAsFontPicker: true,
    options: [
      {
        value: 'hiragana',
        label: 'Hiragana + Kanji (GoJuOn)',
        fontClass: 'font-kana-gojuon',
        previewText: 'てうそなと つあけえおつ',
        previewNote: 'あ–は & 〇–九',
      },
      {
        value: 'katakana',
        label: 'Katakana + Kanji (GoJuOn)',
        fontClass: 'font-kana-gojuon',
        previewText: 'テウソナト ツアケエオツ',
        previewNote: 'ア–ハ & 〇–九',
      },
    ],
  },
];

export function encodeKanaGojuon(
  text: string,
  options: KanaGojuonOptions = {},
): string {
  if (options.decode) return decodeKanaGojuon(text);
  const encMap = (options.kanaScript ?? 'hiragana') === 'katakana' ? KATA_ENC : HIRA_ENC;
  const clean = normalizeAccents(text).toUpperCase();
  return Array.from(clean)
    .map((ch) => encMap[ch] ?? ch)
    .join('');
}

export function decodeKanaGojuon(text: string): string {
  return Array.from(text)
    .map((ch) => KANA_DEC[ch] ?? ch.toUpperCase())
    .join('');
}

export function getFontClass(): string {
  return 'font-kana-gojuon';
}

export default {
  id: 'kana_gojuon',
  name: 'Kana Japonais (GoJuOn)',
  capability: 'alphanumeric',
  settings: KANA_GOJUON_SETTINGS,
  encode: encodeKanaGojuon,
  decode: decodeKanaGojuon,
  getFontClass,
};
