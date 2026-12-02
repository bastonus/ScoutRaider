import { normalizeAccents, type ModuleSettingField } from '../utils';

export type GlagoliticFont = 'noto' | 'missal';

export interface GlagoliticOptions {
  glagoliticFont?: GlagoliticFont;
  decode?: boolean;
}

export const GLAGOLITIC_SETTINGS: ModuleSettingField[] = [
  {
    key: 'glagoliticFont',
    label: 'Police glagolitique',
    type: 'select',
    defaultValue: 'noto',
    renderAsFontPicker: true,
    options: [
      { value: 'noto', label: 'Noto Sans Glagolitic (ronde)', fontClass: 'font-glagolitic-noto', previewText: 'ⰔⰜⰑⰖⰕ ⰓⰀⰉⰄⰅⰓ', previewNote: 'Ronde' },
      { value: 'missal', label: 'Glagolica Missal (angulaire)', fontClass: 'font-glagolitic-missal', previewText: 'ⰔⰜⰑⰖⰕ ⰓⰀⰉⰄⰅⰓ', previewNote: 'Angulaire' },
    ],
  },
];

// All 26 Unicode Glagolitic codepoints exist in both NotoSansGlagolitic-Regular.ttf and GlagolicaMissalDPG.woff2
const GLAGOLITIC_MAP: Record<string, string> = {
  A: 'Ⰰ', // U+2C00 AZU
  B: 'Ⰱ', // U+2C01 BUKY
  C: 'Ⱌ', // U+2C1C TSI
  D: 'Ⰴ', // U+2C04 DOBRO
  E: 'Ⰵ', // U+2C05 YESTU
  F: 'Ⱇ', // U+2C17 FRITU
  G: 'Ⰳ', // U+2C03 GLAGOLI
  H: 'Ⱈ', // U+2C18 KHERU
  I: 'Ⰹ', // U+2C09 I
  J: 'Ⰼ', // U+2C0C DJERVI
  K: 'Ⰽ', // U+2C0D KAKO
  L: 'Ⰾ', // U+2C0E LJUDIJE
  M: 'Ⰿ', // U+2C0F MYSLITE
  N: 'Ⱀ', // U+2C10 NASHI
  O: 'Ⱁ', // U+2C11 ONU
  P: 'Ⱂ', // U+2C12 POKOJI
  Q: 'Ⱋ', // U+2C1B SHTA
  R: 'Ⱃ', // U+2C13 RITSI
  S: 'Ⱄ', // U+2C14 SLOVO
  T: 'Ⱅ', // U+2C15 TVRIDO
  U: 'Ⱆ', // U+2C16 UKU
  V: 'Ⰲ', // U+2C02 VEDE
  W: 'Ⱉ', // U+2C19 OTU
  X: 'Ⱍ', // U+2C1D CHRIVI
  Y: 'Ⰺ', // U+2C0A INITIAL IZHE
  Z: 'Ⰷ', // U+2C07 ZEMLJA
};

const REVERSE_GLAGOLITIC: Record<string, string> = {};
for (const [k, v] of Object.entries(GLAGOLITIC_MAP)) {
  REVERSE_GLAGOLITIC[v] = k;
  // Also reverse lowercase Glagolitic Unicode (U+2C30..U+2C5E = upper + 0x30)
  const lowerCp = v.codePointAt(0)! + 0x30;
  REVERSE_GLAGOLITIC[String.fromCodePoint(lowerCp)] = k;
}

export function encodeGlagolitic(
  text: string,
  options: GlagoliticOptions = {},
): string {
  if (options.decode) return decodeGlagolitic(text);
  const clean = normalizeAccents(text).toUpperCase();
  return Array.from(clean)
    .map((ch) => GLAGOLITIC_MAP[ch] ?? ch)
    .join('');
}

export function decodeGlagolitic(text: string): string {
  return Array.from(text)
    .map((ch) => REVERSE_GLAGOLITIC[ch] ?? ch)
    .join('');
}

export function getFontClass(options: GlagoliticOptions = {}): string {
  return (options.glagoliticFont ?? 'noto') === 'missal'
    ? 'font-glagolitic-missal'
    : 'font-glagolitic-noto';
}

export default {
  id: 'glagolitic',
  name: 'Glagolitique (alphabet slave)',
  capability: 'alphabetic',
  settings: GLAGOLITIC_SETTINGS,
  encode: encodeGlagolitic,
  decode: decodeGlagolitic,
  getFontClass,
};
