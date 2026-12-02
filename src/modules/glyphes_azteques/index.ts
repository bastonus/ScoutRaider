import { normalizeAccents, type ModuleSettingField } from '../utils';

export type AztecFont = 'aztecs_icons' | 'aztec_symbolz';

export interface AztecOptions {
  aztecFont?: AztecFont;
  decode?: boolean;
}

// AztecSymbolZ101.ttf has 20 authentic non-.notdef glyphs at lowercase: a b c d e f h i j k l m o p r s t v w x
const SYMBOLZ_FALLBACK: Record<string, string> = {
  G: 'c',
  N: 'm',
  Q: 'k',
  U: 'v',
  Y: 'i',
  Z: 's',
};

export const AZTEC_SETTINGS: ModuleSettingField[] = [
  {
    key: 'aztecFont',
    label: 'Police aztèque',
    type: 'select',
    defaultValue: 'aztecs_icons',
    renderAsFontPicker: true,
    options: [
      {
        value: 'aztecs_icons',
        label: 'Aztecs Icons (Complète)',
        fontClass: 'font-aztec-icons',
        previewText: 'SCOUT RAIDER',
        previewNote: '26 glyphes A–Z',
      },
      {
        value: 'aztec_symbolz',
        label: 'Aztec SymbolZ 101',
        fontClass: 'font-aztec-symbolz',
        previewText: 'scovt raider',
        previewNote: '20 symboles sculptés',
      },
    ],
  },
];

export function encodeAztec(
  text: string,
  options: AztecOptions = {},
): string {
  if (options.decode) return decodeAztec(text);
  const clean = normalizeAccents(text).toUpperCase();
  if ((options.aztecFont ?? 'aztecs_icons') === 'aztec_symbolz') {
    return Array.from(clean)
      .map((ch) => {
        if (SYMBOLZ_FALLBACK[ch]) return SYMBOLZ_FALLBACK[ch];
        if (ch >= 'A' && ch <= 'Z') return ch.toLowerCase();
        return ch;
      })
      .join('');
  }
  return clean;
}

export function decodeAztec(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

export function getFontClass(options: AztecOptions = {}): string {
  return (options.aztecFont ?? 'aztecs_icons') === 'aztec_symbolz'
    ? 'font-aztec-symbolz'
    : 'font-aztec-icons';
}

export default {
  id: 'glyphes_azteques',
  name: 'Glyphes Aztèques',
  capability: 'alphabetic',
  settings: AZTEC_SETTINGS,
  encode: encodeAztec,
  decode: decodeAztec,
  getFontClass,
};
