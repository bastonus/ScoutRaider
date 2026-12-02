import type { ModuleSettingField } from '../utils';

export const CESAR_NUMERIQUE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'offset',
    label: 'Décalage (0–9)',
    type: 'number',
    defaultValue: 3,
    min: 1,
    max: 9,
  },
];

export function encodeCesarNumerique(
  text: string,
  offset: number = 3,
  decode: boolean = false,
): { encoded_text: string; offset: number } {
  const shift = ((decode ? -offset : offset) % 10 + 10) % 10;
  const encoded_text = text.replace(/\d/g, (d) => String((Number(d) + shift) % 10));
  return { encoded_text, offset };
}

export default {
  id: 'cesar_numerique',
  name: "César Numérique",
  capability: 'numeric',
  settings: CESAR_NUMERIQUE_SETTINGS,
  transform: (text: string, opts?: { offset?: number; decode?: boolean }) =>
    encodeCesarNumerique(text, opts?.offset ?? 3, opts?.decode ?? false).encoded_text,
  encode: encodeCesarNumerique,
};
