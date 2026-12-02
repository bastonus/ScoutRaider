import { normalizeAccents, type ModuleSettingField } from '../utils';

export const CESAR_ROT13_SETTINGS: ModuleSettingField[] = [
  {
    key: 'offset',
    label: 'Décalage alphabétique',
    type: 'number',
    defaultValue: 13,
    min: 1,
    max: 25,
    hint: '13 pour ROT13 standard',
  },
];

export function encodeCesarRot13(
  text: string,
  offset: number = 13,
  decode: boolean = false,
): { encoded_text: string; offset: number } {
  const shift = ((decode ? -offset : offset) % 26 + 26) % 26;
  const clean = normalizeAccents(text);
  const encoded_text = clean.replace(/[a-zA-Z]/g, (ch) => {
    const base = ch <= 'Z' ? 65 : 97;
    return String.fromCharCode(((ch.charCodeAt(0) - base + shift) % 26) + base);
  });
  return { encoded_text, offset };
}

export default {
  id: 'cesar_rot13',
  name: "César & ROT13",
  capability: 'alphabetic',
  settings: CESAR_ROT13_SETTINGS,
  transform: (text: string, opts?: { offset?: number; decode?: boolean }) =>
    encodeCesarRot13(text, opts?.offset ?? 13, opts?.decode ?? false).encoded_text,
  encode: encodeCesarRot13,
};
