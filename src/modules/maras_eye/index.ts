import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MarasEyeCase = 'upper' | 'lower' | 'preserve';

export interface MarasEyeOptions {
  marasEyeCase?: MarasEyeCase;
  decode?: boolean;
}

export const MARAS_EYE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'marasEyeCase',
    label: 'Casse Mara’s Eye',
    type: 'select',
    defaultValue: 'upper',
    options: [
      { value: 'upper', label: 'Majuscules (A–Z)' },
      { value: 'lower', label: 'Minuscules (a–z)' },
      { value: 'preserve', label: 'Conserver la casse' },
    ],
  },
];

export function encodeMarasEye(text: string, options: MarasEyeOptions = {}): string {
  if (options.decode) return decodeMarasEye(text);
  const clean = normalizeAccents(text);
  const mode = options.marasEyeCase ?? 'upper';
  if (mode === 'lower') return clean.toLowerCase();
  if (mode === 'preserve') return clean;
  return clean.toUpperCase();
}

export function decodeMarasEye(text: string): string {
  return normalizeAccents(text);
}

export default {
  id: 'maras_eye',
  name: "Mara's Eye",
  capability: 'symbolic_visual',
  settings: MARAS_EYE_SETTINGS,
  encode: encodeMarasEye,
  decode: decodeMarasEye,
};
