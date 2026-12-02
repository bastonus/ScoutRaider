import { normalizeAccents, type ModuleSettingField } from '../utils';

export type WiccanFont =
  | 'wiccan_ways'
  | 'wiccan_italic'
  | 'wiccan_leftalic'
  | 'sigilos'
  | 'agathodaimon';

export interface WiccanOptions {
  wiccanFont?: WiccanFont;
  decode?: boolean;
}

export const WICCAN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'wiccanFont',
    label: 'Police symbolique',
    type: 'select',
    defaultValue: 'wiccan_ways',
    renderAsFontPicker: true,
    options: [
      {
        value: 'wiccan_ways',
        label: 'Wiccan Ways (Classique)',
        fontClass: 'font-wiccan-regular',
        previewText: 'SCOUT RAIDER',
        previewNote: 'A–Z & 0–9',
      },
      {
        value: 'wiccan_italic',
        label: 'Wiccan Ways (Italique)',
        fontClass: 'font-wiccan-italic',
        previewText: 'SCOUT RAIDER',
        previewNote: 'A–Z inclinée',
      },
      {
        value: 'wiccan_leftalic',
        label: 'Wiccan Ways (Inclinée gauche)',
        fontClass: 'font-wiccan-leftalic',
        previewText: 'SCOUT RAIDER',
        previewNote: 'A–Z inversée',
      },
      {
        value: 'sigilos',
        label: 'Sigilos de Conhecimento',
        fontClass: 'font-wiccan-sigilos',
        previewText: 'SCOUT RAIDER',
        previewNote: 'Sigils A–Z',
      },
      {
        value: 'agathodaimon',
        label: 'Agathodaimon',
        fontClass: 'font-wiccan-agathodaimon',
        previewText: 'SCOUT RAIDER',
        previewNote: 'Glyphes A–Z',
      },
    ],
  },
];

export function encodeWiccan(
  text: string,
  options: WiccanOptions = {},
): string {
  if (options.decode) return decodeWiccan(text);
  return normalizeAccents(text).toUpperCase();
}

export function decodeWiccan(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

export function getFontClass(options: WiccanOptions = {}): string {
  switch (options.wiccanFont ?? 'wiccan_ways') {
    case 'wiccan_italic':
      return 'font-wiccan-italic';
    case 'wiccan_leftalic':
      return 'font-wiccan-leftalic';
    case 'sigilos':
      return 'font-wiccan-sigilos';
    case 'agathodaimon':
      return 'font-wiccan-agathodaimon';
    default:
      return 'font-wiccan-regular';
  }
}

export default {
  id: 'ecriture_wiccane_occulte',
  name: 'Écritures Wiccanes & Occultes',
  capability: 'alphabetic',
  settings: WICCAN_SETTINGS,
  encode: encodeWiccan,
  decode: decodeWiccan,
  getFontClass,
};
