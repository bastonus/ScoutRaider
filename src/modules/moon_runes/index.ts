/**
 * Runes lunaires / Futhorc anglo-saxon (Le Hobbit — Carte de Thrór) — Standard v1.0
 * Authentique alphabet Futhorc à 33 runes (Unicode U+16A0..U+16EA) :
 * - Digrammes tolkiéniens du Hobbit : TH→ᚦ, NG→ᛝ, OE→ᛟ, AE→ᚫ, EA→ᛠ, EO/IO→ᛡ, ST→ᛥ, EE→ᛇ, OO→ᚩ
 * - Polices embarquées : BabelStone Runic (sérif gravé), Noto Sans Runic (linéaire)
 * - Mode réversible 1:1 et décodeur bidirectionnel
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MoonRuneMode = 'hobbit_phonetic' | 'reversible';
export type MoonRunesFontChoice = 'babelstone_runic' | 'noto_runic' | 'system_mono';

export const MOON_RUNES_SETTINGS: ModuleSettingField[] = [
  {
    key: 'moonRuneMode',
    label: 'Mode Futhorc',
    type: 'select',
    defaultValue: 'hobbit_phonetic',
    options: [
      { value: 'hobbit_phonetic', label: 'Runes lunaires (Carte de Thrór · digrammes)' },
      { value: 'reversible', label: 'Réversible 1:1 (décodage exact)' },
    ],
  },
  {
    key: 'moonRunesFont',
    label: 'Police runique',
    type: 'select',
    defaultValue: 'babelstone_runic',
    renderAsFontPicker: true,
    options: [
      { value: 'babelstone_runic', label: 'BabelStone Runic (Sérif anglo-saxon)', fontClass: 'font-runes-babelstone', previewText: 'ᛋᚳᚩᚢᛏ ᚱᚪᛁᛞᛖᚱ', previewNote: 'Sérif gravé' },
      { value: 'noto_runic', label: 'Noto Sans Runic (Linéaire)', fontClass: 'font-runes-noto', previewText: 'ᛋᚳᚩᚢᛏ ᚱᚪᛁᛞᛖᚱ', previewNote: 'Linéaire' },
      { value: 'system_mono', label: 'Unicode système', fontClass: 'font-mono', previewText: 'ᛋᚳᚩᚢᛏ ᚱᚪᛁᛞᛖᚱ', previewNote: 'Système' },
    ],
  },
  {
    key: 'runeSeparator',
    label: 'Séparateur de mots',
    type: 'select',
    defaultValue: 'dot',
    options: [
      { value: 'dot', label: 'Point runique (᛫)' },
      { value: 'space', label: 'Espace simple' },
    ],
  },
];

// Authentic Hobbit / Anglo-Saxon Futhorc single-letter table
const HOBBIT_SINGLE_MAP: Record<string, string> = {
  A: 'ᚪ', // Ac
  B: 'ᛒ', // Beorc
  C: 'ᚳ', // Cen
  D: 'ᛞ', // Daeg
  E: 'ᛖ', // Eh
  F: 'ᚠ', // Feoh
  G: 'ᚷ', // Gyfu
  H: 'ᚻ', // Haegl
  I: 'ᛁ', // Is
  J: 'ᛡ', // Ior
  K: 'ᛣ', // Calc
  L: 'ᛚ', // Lagu
  M: 'ᛗ', // Mann
  N: 'ᚾ', // Nyd
  O: 'ᚩ', // Os
  P: 'ᛈ', // Peord
  Q: 'ᛢ', // Cweorth
  R: 'ᚱ', // Rad
  S: 'ᛋ', // Sigel
  T: 'ᛏ', // Tir
  U: 'ᚢ', // Ur
  V: 'ᚠ', // Feoh (contextual v/f)
  W: 'ᚹ', // Wynn
  X: 'ᛉ', // Eolhx
  Y: 'ᚣ', // Yr
  Z: 'ᛊ', // Sigel variant
};

// Strict 26-letter 1:1 bijective Futhorc mapping
const FUTHORC_REVERSIBLE_MAP: Record<string, string> = {
  ...HOBBIT_SINGLE_MAP,
  V: 'ᛠ', // Ear (distinct from F=ᚠ for 1:1 reversibility)
  J: 'ᛄ', // Ger
  Z: 'ᛥ', // Stan (distinct from S=ᛋ)
};

const HOBBIT_DIGRAPHS: Array<[string, string]> = [
  ['TH', 'ᚦ'], // Thorn
  ['NG', 'ᛝ'], // Ing
  ['OE', 'ᛟ'], // Ethel
  ['AE', 'ᚫ'], // Aesc
  ['EA', 'ᛠ'], // Ear
  ['EO', 'ᛡ'], // Ior
  ['IO', 'ᛡ'], // Ior
  ['ST', 'ᛥ'], // Stan
  ['GH', 'ᚸ'], // Gar
  ['QU', 'ᛢ'], // Cweorth
  ['EE', 'ᛇ'], // Eoh
  ['OO', 'ᚩ'], // Os
];

const FUTHORC_REVERSE_MAP: Record<string, string> = {
  ...Object.fromEntries(Object.entries(FUTHORC_REVERSIBLE_MAP).map(([k, v]) => [v, k])),
  'ᚦ': 'TH',
  'ᛝ': 'NG',
  'ᛟ': 'OE',
  'ᚫ': 'AE',
  'ᛠ': 'EA',
  'ᛡ': 'EO',
  'ᛥ': 'ST',
  'ᚸ': 'GH',
  'ᛢ': 'QU',
  'ᛇ': 'EE',
  'ᛊ': 'Z',
  '᛫': ' ',
  '᛬': ' ',
};

export function encodeMoonRunes(
  text: string,
  mode: MoonRuneMode = 'hobbit_phonetic',
  separator: 'dot' | 'space' = 'dot',
): { encoded_text: string } {
  const clean = normalizeAccents(text).toUpperCase();
  const sepChar = separator === 'dot' ? ' ᛫ ' : ' ';
  const out: string[] = [];

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === ' ') {
      out.push(sepChar);
      continue;
    }
    if (mode === 'hobbit_phonetic') {
      const pair = clean.slice(i, i + 2);
      const dig = HOBBIT_DIGRAPHS.find(([k]) => k === pair);
      if (dig) {
        out.push(dig[1]);
        i++;
        continue;
      }
      out.push(HOBBIT_SINGLE_MAP[ch] ?? ch);
      continue;
    }
    out.push(FUTHORC_REVERSIBLE_MAP[ch] ?? ch);
  }

  return { encoded_text: out.join('').replace(/\s+᛫\s+/g, ' ᛫ ').trim() };
}

export function decodeMoonRunes(
  text: string,
  mode: MoonRuneMode = 'hobbit_phonetic',
): string {
  const normalized = text.replace(/\s*᛫\s*/g, ' ').replace(/\s*᛬\s*/g, ' ');
  return Array.from(normalized)
    .map((ch) => {
      if (mode === 'reversible') {
        if (ch === 'ᛠ') return 'V';
        if (ch === 'ᛥ') return 'Z';
        if (ch === 'ᛄ') return 'J';
      }
      return FUTHORC_REVERSE_MAP[ch] ?? ch;
    })
    .join('');
}

export default {
  id: 'moon_runes',
  name: 'Runes lunaires / Futhorc anglo-saxon',
  capability: 'symbolic_visual',
  settings: MOON_RUNES_SETTINGS,
  encode: encodeMoonRunes,
  decode: decodeMoonRunes,
};
