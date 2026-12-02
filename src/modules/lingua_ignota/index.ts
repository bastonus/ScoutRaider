import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface LinguaIgnotaOptions {
  linguaIgnotaFont?: 'litterae_ignotae';
  decode?: boolean;
}

export const LINGUA_IGNOTA_SETTINGS: ModuleSettingField[] = [
  {
    key: 'linguaIgnotaFont',
    label: 'Police médiévale',
    type: 'select',
    defaultValue: 'litterae_ignotae',
    renderAsFontPicker: true,
    options: [
      {
        value: 'litterae_ignotae',
        label: 'Litterae Ignotae (XIIe s.)',
        fontClass: 'font-lingua-ignota',
        previewText: 'SCOUT RAIDER',
        previewNote: 'A–Z médiéval',
      },
    ],
  },
];

export function encodeLinguaIgnota(
  text: string,
  options: LinguaIgnotaOptions = {},
): string {
  if (options.decode) return decodeLinguaIgnota(text);
  return normalizeAccents(text).toUpperCase();
}

export function decodeLinguaIgnota(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

export function getFontClass(): string {
  return 'font-lingua-ignota';
}

export default {
  id: 'code_lingua_ignota',
  name: 'Lingua Ignota (Hildegarde)',
  capability: 'alphabetic',
  settings: LINGUA_IGNOTA_SETTINGS,
  encode: encodeLinguaIgnota,
  decode: decodeLinguaIgnota,
  getFontClass,
};
