import { normalizeAccents, type ModuleSettingField } from '../utils';

export type KeyboardLayout = 'azerty' | 'qwerty';

export const KEYBOARD_CODE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'keyboardLayout',
    label: 'Disposition du clavier',
    type: 'select',
    defaultValue: 'azerty',
    options: [
      { value: 'azerty', label: 'AZERTY (France)' },
      { value: 'qwerty', label: 'QWERTY (International)' },
    ],
  },
  {
    key: 'offset',
    label: 'Décalage horizontal sur rangée',
    type: 'select',
    defaultValue: 1,
    options: [
      { value: 1, label: '+1 touche à droite' },
      { value: -1, label: '-1 touche à gauche' },
      { value: 2, label: '+2 touches à droite' },
    ],
  },
];

const KEYBOARD_ROWS: Record<KeyboardLayout, string[]> = {
  azerty: ['1234567890', 'AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN'],
  qwerty: ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'],
};

export function encodeKeyboardCode(
  text: string,
  layout: KeyboardLayout = 'azerty',
  offset = 1,
  decode = false,
): { encoded_text: string } {
  const rows = KEYBOARD_ROWS[layout] || KEYBOARD_ROWS.azerty;
  const shift = decode ? -offset : offset;
  const clean = normalizeAccents(text).toUpperCase();

  const mapChar = (ch: string): string => {
    for (const row of rows) {
      const idx = row.indexOf(ch);
      if (idx !== -1) {
        const nextIdx = ((idx + shift) % row.length + row.length) % row.length;
        return row[nextIdx];
      }
    }
    return ch;
  };

  return {
    encoded_text: Array.from(clean).map(mapChar).join(''),
  };
}

export default {
  id: 'keyboard_code',
  name: "Clavier (AZERTY / QWERTY)",
  capability: 'alphanumeric',
  settings: KEYBOARD_CODE_SETTINGS,
  transform: (text: string) => encodeKeyboardCode(text).encoded_text,
  encode: encodeKeyboardCode,
};
