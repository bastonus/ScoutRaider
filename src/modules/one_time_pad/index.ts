import { normalizeAccents, type ModuleSettingField } from '../utils';

export const ONE_TIME_PAD_SETTINGS: ModuleSettingField[] = [
  {
    key: 'key',
    label: 'Masque jetable (Pad A–Z)',
    type: 'text',
    defaultValue: 'SCOUTRAIDERECLAIREUR',
    placeholder: 'Ex. SCOUTRAIDERECLAIREUR',
    hint: 'Addition modulo 26 caractère par caractère (théoriquement inviolable si clé aléatoire ≥ message)',
  },
];

function sanitizePad(key: string): number[] {
  const letters = normalizeAccents(key || 'SCOUTRAIDERECLAIREUR')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  const eff = letters.length > 0 ? letters : 'SCOUT';
  return eff.split('').map((c) => c.charCodeAt(0) - 65);
}

export function encodeOneTimePad(
  text: string,
  key = 'SCOUTRAIDERECLAIREUR',
  decode = false,
): { encoded_text: string } {
  if (!text) return { encoded_text: '' };
  const pad = sanitizePad(key);
  const clean = normalizeAccents(text);
  let kIdx = 0;

  const out = clean
    .split('')
    .map((ch) => {
      if (/[a-zA-Z]/.test(ch)) {
        const isUpper = ch === ch.toUpperCase();
        const x = ch.toUpperCase().charCodeAt(0) - 65;
        const k = pad[kIdx % pad.length];
        kIdx++;
        const next = decode ? (x - k + 26) % 26 : (x + k) % 26;
        const letter = String.fromCharCode(65 + next);
        return isUpper ? letter : letter.toLowerCase();
      }
      return ch;
    })
    .join('');

  return { encoded_text: out };
}

export function decodeOneTimePad(
  text: string,
  key = 'SCOUTRAIDERECLAIREUR',
): { decoded_text: string } {
  return { decoded_text: encodeOneTimePad(text, key, true).encoded_text };
}

export default {
  id: 'one_time_pad',
  name: 'Masque jetable (Vernam / One-Time Pad)',
  capability: 'alphabetic',
  settings: ONE_TIME_PAD_SETTINGS,
  encode: encodeOneTimePad,
  decode: decodeOneTimePad,
};
