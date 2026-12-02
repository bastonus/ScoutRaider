import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface ArtPrehistoriqueOptions {
  prehistoricFont?: 'prehistoric_paintings';
  decode?: boolean;
}

export const ART_PREHISTORIQUE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'prehistoricFont',
    label: 'Police rupestre',
    type: 'select',
    defaultValue: 'prehistoric_paintings',
    renderAsFontPicker: true,
    options: [
      {
        value: 'prehistoric_paintings',
        label: 'Prehistoric Paintings (Art pariétal)',
        fontClass: 'font-art-prehistorique',
        previewText: 'SCOUT RAIDER',
        previewNote: 'A–Z & 0–9',
      },
    ],
  },
];

export function encodeArtPrehistorique(
  text: string,
  options: ArtPrehistoriqueOptions = {},
): string {
  if (options.decode) return decodeArtPrehistorique(text);
  return normalizeAccents(text).toUpperCase();
}

export function decodeArtPrehistorique(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

export function getFontClass(): string {
  return 'font-art-prehistorique';
}

export default {
  id: 'art_prehistorique',
  name: 'Art Préhistorique (Rupestre)',
  capability: 'alphanumeric',
  settings: ART_PREHISTORIQUE_SETTINGS,
  encode: encodeArtPrehistorique,
  decode: decodeArtPrehistorique,
  getFontClass,
};
