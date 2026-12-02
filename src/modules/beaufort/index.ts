import { normalizeAccents, type ModuleSettingField } from '../utils';

export type BeaufortVariant = 'standard' | 'variante';

export interface BeaufortOptions {
  key?: string;
  beaufortVariant?: BeaufortVariant;
  decode?: boolean;
}

export const BEAUFORT_SETTINGS: ModuleSettingField[] = [
  {
    key: 'key',
    label: 'Mot-clé Beaufort',
    type: 'text',
    defaultValue: 'MOUSTACHE',
    uppercase: true,
    placeholder: 'Ex: MOUSTACHE',
  },
  {
    key: 'beaufortVariant',
    label: 'Variante',
    type: 'select',
    defaultValue: 'standard',
    options: [
      { value: 'standard', label: 'Beaufort standard (C = K − P mod 26, réciproque)' },
      { value: 'variante', label: 'Variante de Beaufort (C = P − K mod 26)' },
    ],
  },
];

function sanitizeKey(raw?: string): string {
  const letters = normalizeAccents(raw || 'MOUSTACHE')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  return letters || 'MOUSTACHE';
}

function applyBeaufort(
  text: string,
  keyStr: string,
  variant: BeaufortVariant,
  isDecode: boolean,
): string {
  const key = sanitizeKey(keyStr);
  const clean = normalizeAccents(text);
  let kIdx = 0;
  let out = '';

  for (const ch of clean) {
    const upper = ch.toUpperCase();
    const code = upper.charCodeAt(0);
    if (code >= 65 && code <= 90) {
      const p = code - 65;
      const k = key.charCodeAt(kIdx % key.length) - 65;
      kIdx++;
      let c: number;
      if (variant === 'standard') {
        // Reciprocal: encode and decode are identical
        c = (k - p + 26) % 26;
      } else {
        // Variante: encode P - K, decode C + K
        c = isDecode ? (p + k) % 26 : (p - k + 26) % 26;
      }
      const res = String.fromCharCode(65 + c);
      out += ch >= 'a' && ch <= 'z' ? res.toLowerCase() : res;
    } else {
      out += ch;
    }
  }
  return out;
}

export function encodeBeaufort(text: string, options: BeaufortOptions = {}): string {
  return applyBeaufort(
    text,
    options.key || 'MOUSTACHE',
    options.beaufortVariant ?? 'standard',
    Boolean(options.decode),
  );
}

export function decodeBeaufort(text: string, options: BeaufortOptions = {}): string {
  return applyBeaufort(
    text,
    options.key || 'MOUSTACHE',
    options.beaufortVariant ?? 'standard',
    true,
  );
}

export default {
  id: 'chiffre_beaufort',
  name: "Beaufort",
  capability: 'alphabetic',
  settings: BEAUFORT_SETTINGS,
  encode: encodeBeaufort,
  decode: decodeBeaufort,
};
