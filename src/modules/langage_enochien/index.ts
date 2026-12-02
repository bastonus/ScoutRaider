import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface EnochienOptions {
  enochienFont?: 'enochian';
  decode?: boolean;
}

// Enochian.ttf provides 22 lowercase glyphs: a b c d e f h i k l n o p q r s t u v x y z
const ENOCHIAN_FALLBACK: Record<string, string> = {
  G: 'c',
  J: 'i',
  M: 'n',
  W: 'v',
};

export const ENOCHIEN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'enochienFont',
    label: 'Police énochienne',
    type: 'select',
    defaultValue: 'enochian',
    renderAsFontPicker: true,
    options: [
      {
        value: 'enochian',
        label: 'Enochian (John Dee)',
        fontClass: 'font-enochien',
        previewText: 'scout raider',
        previewNote: '22 glyphes',
      },
    ],
  },
];

export function encodeEnochien(
  text: string,
  options: EnochienOptions = {},
): string {
  if (options.decode) return decodeEnochien(text);
  const clean = normalizeAccents(text).toUpperCase();
  return Array.from(clean)
    .map((ch) => {
      if (ENOCHIAN_FALLBACK[ch]) return ENOCHIAN_FALLBACK[ch];
      if (ch >= 'A' && ch <= 'Z') return ch.toLowerCase();
      return ch;
    })
    .join('');
}

export function decodeEnochien(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

export function getFontClass(): string {
  return 'font-enochien';
}

export default {
  id: 'langage_enochien',
  name: 'Alphabet Énochien',
  capability: 'alphabetic',
  settings: ENOCHIEN_SETTINGS,
  encode: encodeEnochien,
  decode: decodeEnochien,
  getFontClass,
};
