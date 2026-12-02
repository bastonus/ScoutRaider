/**
 * Alphabet Braille — Standard v2.1
 * Unicode Braille Patterns (U+2800..U+283F) with:
 * - Numeric prefix (⠼) + Letter-mode reset indicator (⠰) when A–J immediately follow digits (fixes 14H30 -> 14830)
 * - French Braille accented letters (é, à, è, ù, ç, â, ê, î, ô, û, ë, ï, ü, œ)
 * - Punctuation and lossless decodeBraille()
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export const BRAILLE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'brailleFont',
    label: 'Police Braille',
    type: 'select',
    defaultValue: 'noto_symbols2',
    renderAsFontPicker: true,
    options: [
      { value: 'noto_symbols2', label: 'Noto Sans Symbols 2 (Embarquée)', fontClass: 'font-braille-symbols2', previewText: '⠎⠉⠕⠥⠞ ⠗⠁⠊⠙⠑⠗', previewNote: 'Noto Symbols 2' },
      { value: 'system_mono', label: 'Unicode système', fontClass: 'font-mono', previewText: '⠎⠉⠕⠥⠞ ⠗⠁⠊⠙⠑⠗', previewNote: 'Système' },
    ],
  },
  {
    key: 'brailleNumericPrefix',
    label: 'Préfixe numérique (⠼)',
    type: 'toggle',
    defaultValue: true,
  },
  {
    key: 'brailleFrenchAccents',
    label: 'Accents français (é, è, à, ç…)',
    type: 'toggle',
    defaultValue: true,
  },
];

const BRAILLE_LETTERS: Record<string, string> = {
  A: '⠁', B: '⠃', C: '⠉', D: '⠙', E: '⠑',
  F: '⠋', G: '⠛', H: '⠓', I: '⠊', J: '⠚',
  K: '⠅', L: '⠇', M: '⠍', N: '⠝', O: '⠕',
  P: '⠏', Q: '⠟', R: '⠗', S: '⠎', T: '⠞',
  U: '⠥', V: '⠧', W: '⠺', X: '⠭', Y: '⠽', Z: '⠵',
};

// Official French Braille (Code Braille Français Uniformisé) accented letters
const BRAILLE_FRENCH_ACCENTS: Record<string, string> = {
  É: '⠿',
  À: '⠷',
  È: '⠮',
  Ù: '⠾',
  Ç: '⠯',
  Â: '⠡',
  Ê: '⠣',
  Î: '⠩',
  Ô: '⠹',
  Û: '⠱',
  Ë: '⠫',
  Ï: '⠻',
  Ü: '⠳',
  Œ: '⠪',
};

const BRAILLE_DIGITS: Record<string, string> = {
  '1': '⠁', '2': '⠃', '3': '⠉', '4': '⠙', '5': '⠑',
  '6': '⠋', '7': '⠛', '8': '⠓', '9': '⠊', '0': '⠚',
};

const BRAILLE_PUNCT: Record<string, string> = {
  ',': '⠂',
  ';': '⠆',
  ':': '⠒',
  '.': '⠲',
  '!': '⠖',
  '?': '⠦',
  '-': '⠤',
  "'": '⠄',
  '/': '⠌',
};

const REVERSE_BRAILLE_LETTERS: Record<string, string> = Object.fromEntries(
  Object.entries(BRAILLE_LETTERS).map(([k, v]) => [v, k]),
);
const REVERSE_BRAILLE_FRENCH: Record<string, string> = Object.fromEntries(
  Object.entries(BRAILLE_FRENCH_ACCENTS).map(([k, v]) => [v, k]),
);
const REVERSE_BRAILLE_DIGITS: Record<string, string> = Object.fromEntries(
  Object.entries(BRAILLE_DIGITS).map(([k, v]) => [v, k]),
);
const REVERSE_BRAILLE_PUNCT: Record<string, string> = Object.fromEntries(
  Object.entries(BRAILLE_PUNCT).map(([k, v]) => [v, k]),
);

const NUMERIC_PREFIX = '⠼'; // Dots 3-4-5-6
const LETTER_PREFIX = '⠰';  // Dots 5-6: exits numeric mode before A-J

export function encodeBraille(
  text: string,
  useNumericPrefix: boolean = true,
  useFrenchAccents: boolean = true,
): { encoded_text: string } {
  const upper = text.toUpperCase();
  const out: string[] = [];
  let inNumberMode = false;

  for (const rawCh of upper) {
    if (rawCh >= '0' && rawCh <= '9') {
      if (useNumericPrefix && !inNumberMode) {
        out.push(NUMERIC_PREFIX);
        inNumberMode = true;
      }
      out.push(BRAILLE_DIGITS[rawCh]);
      continue;
    }

    if (rawCh === ' ') {
      inNumberMode = false;
      out.push(' ');
      continue;
    }

    if (useFrenchAccents && BRAILLE_FRENCH_ACCENTS[rawCh]) {
      inNumberMode = false;
      out.push(BRAILLE_FRENCH_ACCENTS[rawCh]);
      continue;
    }

    const ch = normalizeAccents(rawCh);
    if (ch.length > 1) {
      // e.g. Æ -> AE, Œ -> OE when accents disabled
      for (const sub of ch) {
        if (BRAILLE_LETTERS[sub]) {
          if (inNumberMode && sub >= 'A' && sub <= 'J') {
            out.push(LETTER_PREFIX);
          }
          inNumberMode = false;
          out.push(BRAILLE_LETTERS[sub]);
        } else {
          inNumberMode = false;
          out.push(sub);
        }
      }
      continue;
    }

    if (BRAILLE_LETTERS[ch]) {
      // Letters A-J share Braille cells with 1-0; emit letter-sign ⠰ when exiting number mode!
      if (inNumberMode && ch >= 'A' && ch <= 'J') {
        out.push(LETTER_PREFIX);
      }
      inNumberMode = false;
      out.push(BRAILLE_LETTERS[ch]);
    } else if (BRAILLE_PUNCT[ch]) {
      inNumberMode = false;
      out.push(BRAILLE_PUNCT[ch]);
    } else {
      inNumberMode = false;
      out.push(ch);
    }
  }

  return { encoded_text: out.join('') };
}

export function decodeBraille(text: string): string {
  const out: string[] = [];
  let inNumberMode = false;

  for (const ch of Array.from(text)) {
    if (ch === NUMERIC_PREFIX) {
      inNumberMode = true;
      continue;
    }
    if (ch === LETTER_PREFIX) {
      inNumberMode = false;
      continue;
    }
    if (ch === ' ' || ch === '⠀') {
      inNumberMode = false;
      out.push(' ');
      continue;
    }
    if (inNumberMode && REVERSE_BRAILLE_DIGITS[ch]) {
      out.push(REVERSE_BRAILLE_DIGITS[ch]);
      continue;
    }
    inNumberMode = false;
    if (REVERSE_BRAILLE_LETTERS[ch]) {
      out.push(REVERSE_BRAILLE_LETTERS[ch]);
    } else if (REVERSE_BRAILLE_FRENCH[ch]) {
      out.push(REVERSE_BRAILLE_FRENCH[ch]);
    } else if (REVERSE_BRAILLE_PUNCT[ch]) {
      out.push(REVERSE_BRAILLE_PUNCT[ch]);
    } else {
      out.push(ch);
    }
  }

  return out.join('');
}

export default {
  id: 'braille',
  name: 'Alphabet Braille',
  capability: 'alphanumeric',
  settings: BRAILLE_SETTINGS,
  encode: encodeBraille,
  decode: decodeBraille,
};
