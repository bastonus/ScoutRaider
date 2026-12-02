import { normalizeAccents, type ModuleSettingField } from '../utils';

export type EtruscanFont = 'noto' | 'classic' | 'epigraphic' | 'midlate';

export interface EtruscanOptions {
  etruscanFont?: EtruscanFont;
  decode?: boolean;
}

export const ETRUSCAN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'etruscanFont',
    label: 'Police étrusque',
    type: 'select',
    defaultValue: 'noto',
    renderAsFontPicker: true,
    options: [
      {
        value: 'noto',
        label: 'Noto Old Italic (Unicode)',
        fontClass: 'font-etruscan',
        previewText: '𐌔𐌂𐌏𐌖𐌕 𐌓𐌀𐌉𐌃𐌄𐌓',
        previewNote: '26 lettres',
      },
      {
        value: 'classic',
        label: 'Etruscan Classique',
        fontClass: 'font-etruscan-classic',
        previewText: 'SCOUT RAIDER',
        previewNote: '26 lettres',
      },
      {
        value: 'epigraphic',
        label: 'Étrusque Épigraphique',
        fontClass: 'font-etruscan-epigraphic',
        previewText: 'SCOUT RAIDER',
        previewNote: '22 archaïques',
      },
      {
        value: 'midlate',
        label: 'Étrusque Tardif Gras',
        fontClass: 'font-etruscan-midlate',
        previewText: 'SCOUT RAIDER',
        previewNote: '24 lettres',
      },
    ],
  },
];

const ETRUSCAN_MAP: Record<string, string> = {
  A: '𐌀',
  B: '𐌁',
  C: '𐌂',
  D: '𐌃',
  E: '𐌄',
  F: '𐌅',
  G: '𐌘',
  H: '𐌇',
  I: '𐌉',
  J: '𐌈',
  K: '𐌊',
  L: '𐌋',
  M: '𐌌',
  N: '𐌍',
  O: '𐌏',
  P: '𐌐',
  Q: '𐌒',
  R: '𐌓',
  S: '𐌔',
  T: '𐌕',
  U: '𐌖',
  V: '𐌚',
  W: '𐌞',
  X: '𐌗',
  Y: '𐌙',
  Z: '𐌆',
};

const REVERSE_ETRUSCAN: Record<string, string> = Object.fromEntries(
  Object.entries(ETRUSCAN_MAP).map(([k, v]) => [v, k]),
);

const EPIGRAPHIC_FALLBACK: Record<string, string> = {
  G: 'C',
  J: 'I',
  W: 'V',
  Y: 'I',
};

const MIDLATE_FALLBACK: Record<string, string> = {
  G: 'C',
  J: 'I',
};

export function encodeEtruscan(
  text: string,
  options: EtruscanOptions = {},
): string {
  if (options.decode) return decodeEtruscan(text);
  const clean = normalizeAccents(text).toUpperCase();
  const font = options.etruscanFont ?? 'noto';
  if (font === 'classic') {
    return clean;
  }
  if (font === 'epigraphic') {
    return Array.from(clean)
      .map((ch) => EPIGRAPHIC_FALLBACK[ch] ?? ch)
      .join('');
  }
  if (font === 'midlate') {
    return Array.from(clean)
      .map((ch) => MIDLATE_FALLBACK[ch] ?? ch)
      .join('');
  }
  return Array.from(clean)
    .map((ch) => ETRUSCAN_MAP[ch] ?? ch)
    .join('');
}

export function decodeEtruscan(text: string): string {
  return Array.from(text)
    .map((ch) => REVERSE_ETRUSCAN[ch] ?? ch)
    .join('');
}

export function getFontClass(options: EtruscanOptions = {}): string {
  switch (options.etruscanFont ?? 'noto') {
    case 'classic':
      return 'font-etruscan-classic';
    case 'epigraphic':
      return 'font-etruscan-epigraphic';
    case 'midlate':
      return 'font-etruscan-midlate';
    default:
      return 'font-etruscan';
  }
}

export default {
  id: 'etruscan',
  name: 'Étrusque (Old Italic)',
  capability: 'alphabetic',
  settings: ETRUSCAN_SETTINGS,
  encode: encodeEtruscan,
  decode: decodeEtruscan,
  getFontClass,
};
