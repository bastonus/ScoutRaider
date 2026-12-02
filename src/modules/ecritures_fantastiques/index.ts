import { normalizeAccents, type ModuleSettingField } from '../utils';

export type FantasyFont =
  | 'eladrin'
  | 'gargish'
  | 'greywolf'
  | 'ahlaholika'
  | 'lassus';

export interface EcrituresFantastiquesOptions {
  fantasyFont?: FantasyFont;
  decode?: boolean;
}

export const ECRITURES_FANTASTIQUES_SETTINGS: ModuleSettingField[] = [
  {
    key: 'fantasyFont',
    label: 'Police fantastique',
    type: 'select',
    defaultValue: 'eladrin',
    renderAsFontPicker: true,
    options: [
      {
        value: 'eladrin',
        label: 'Eladrin (Féerique)',
        fontClass: 'font-fantastique-eladrin',
        previewText: 'SCOUT RAIDER',
        previewNote: 'A–Z & 0–9',
      },
      {
        value: 'gargish',
        label: 'Gargish (Ultima)',
        fontClass: 'font-fantastique-gargish',
        previewText: 'SCOUT RAIDER',
        previewNote: 'A–Z & 0–9',
      },
      {
        value: 'greywolf',
        label: 'Greywolf Glyphs',
        fontClass: 'font-fantastique-greywolf',
        previewText: 'SCOUT RAIDER',
        previewNote: 'A–Z & 0–9',
      },
      {
        value: 'ahlaholika',
        label: 'Ahlaholika Ujo Palo',
        fontClass: 'font-fantastique-ahlaholika',
        previewText: 'SCOUT RAIDER',
        previewNote: 'A–Z & 0–9',
      },
      {
        value: 'lassus',
        label: 'Lassus',
        fontClass: 'font-fantastique-lassus',
        previewText: 'SCOUT RAIDER',
        previewNote: 'A–Z & 0–9',
      },
    ],
  },
];

export function encodeEcrituresFantastiques(
  text: string,
  options: EcrituresFantastiquesOptions = {},
): string {
  if (options.decode) return decodeEcrituresFantastiques(text);
  return normalizeAccents(text).toUpperCase();
}

export function decodeEcrituresFantastiques(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

export function getFontClass(options: EcrituresFantastiquesOptions = {}): string {
  switch (options.fantasyFont ?? 'eladrin') {
    case 'gargish':
      return 'font-fantastique-gargish';
    case 'greywolf':
      return 'font-fantastique-greywolf';
    case 'ahlaholika':
      return 'font-fantastique-ahlaholika';
    case 'lassus':
      return 'font-fantastique-lassus';
    default:
      return 'font-fantastique-eladrin';
  }
}

export default {
  id: 'ecritures_fantastiques',
  name: 'Écritures Fantastiques',
  capability: 'alphanumeric',
  settings: ECRITURES_FANTASTIQUES_SETTINGS,
  encode: encodeEcrituresFantastiques,
  decode: decodeEcrituresFantastiques,
  getFontClass,
};
