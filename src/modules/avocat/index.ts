/**
 * Avocat Module — Standard v2.0
 * Caesar cipher variant: A = K (offset +10).
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export const AVOCAT_SETTINGS: ModuleSettingField[] = [
  {
    key: 'offset',
    label: 'Décalage César',
    type: 'number',
    defaultValue: 10,
    min: 1,
    max: 25,
    hint: 'A = K correspond à +10',
  },
];

export function encodeAvocat(text: string, offset: number = 10): { encoded_text: string } {
  const normalized = normalizeAccents(text).toLowerCase();
  const encoded = normalized
    .split('')
    .map(c => {
      if (c >= 'a' && c <= 'z') {
        return String.fromCharCode(((c.charCodeAt(0) - 97 + offset) % 26) + 97);
      }
      return c;
    })
    .join('');

  return { encoded_text: encoded };
}

export default {
  id: 'avocat',
  name: "Avocat (A = K)",
  capability: 'alphabetic',
  settings: AVOCAT_SETTINGS,
  transform: (text: string, options?: { offset?: number }) => encodeAvocat(text, options?.offset ?? 10).encoded_text,
  encode: encodeAvocat
};
