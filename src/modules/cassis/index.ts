/**
 * Cassis Module — Standard v2.0
 * Caesar cipher variant: K = 6 (offset +21).
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export const CASSIS_SETTINGS: ModuleSettingField[] = [
  {
    key: 'offset',
    label: 'Décalage César',
    type: 'number',
    defaultValue: 21,
    min: 1,
    max: 25,
    hint: 'K = 6 correspond à +21',
  },
];

export function encodeCassis(text: string, offset: number = 21): { encoded_text: string } {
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
  id: 'cassis',
  name: "Cassis (K = 6)",
  capability: 'alphabetic',
  settings: CASSIS_SETTINGS,
  transform: (text: string, options?: { offset?: number }) => encodeCassis(text, options?.offset ?? 21).encoded_text,
  encode: encodeCassis
};
