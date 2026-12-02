import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface ThebainOptions {
  thebainFont?: 'witch_of_thebes';
  decode?: boolean;
}

export const THEBAIN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'thebainFont',
    label: 'Police thébaine',
    type: 'select',
    defaultValue: 'witch_of_thebes',
    renderAsFontPicker: true,
    options: [
      {
        value: 'witch_of_thebes',
        label: 'Witch of Thebes (Renaissance)',
        fontClass: 'font-thebain',
        previewText: 'SCOUT RAIDER',
        previewNote: 'A–Z & 0–9',
      },
    ],
  },
];

export function encodeThebain(
  text: string,
  options: ThebainOptions = {},
): string {
  if (options.decode) return decodeThebain(text);
  return normalizeAccents(text).toUpperCase();
}

export function decodeThebain(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

export function getFontClass(): string {
  return 'font-thebain';
}

export default {
  id: 'alphabet_thebain',
  name: 'Alphabet Thébain',
  capability: 'alphanumeric',
  settings: THEBAIN_SETTINGS,
  encode: encodeThebain,
  decode: decodeThebain,
  getFontClass,
};
