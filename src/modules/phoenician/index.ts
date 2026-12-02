import { normalizeAccents, type ModuleSettingField } from '../utils';

export type PhoenicianMode = 'reversible' | 'phonetic';
export type PhoenicianFont = 'noto' | 'moabite';

export interface PhoenicianOptions {
  phoenicianMode?: PhoenicianMode;
  phoenicianFont?: PhoenicianFont;
  decode?: boolean;
}

export const PHOENICIAN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'phoenicianFont',
    label: 'Police phénicienne',
    type: 'select',
    defaultValue: 'noto',
    renderAsFontPicker: true,
    options: [
      {
        value: 'noto',
        label: 'Noto Sans Phoenician (Unicode)',
        fontClass: 'font-phoenician',
        previewText: '𐤔𐤂𐤏𐤅𐤕 𐤓𐤀𐤉𐤃',
        previewNote: '22 glyphes',
      },
      {
        value: 'moabite',
        label: 'Stèle Moabite (Gravure fine)',
        fontClass: 'font-phoenician-moabite',
        previewText: 'SKOWT RAYD@R',
        previewNote: 'Moabite',
      },
    ],
  },
  {
    key: 'phoenicianMode',
    label: 'Mode phénicien',
    type: 'select',
    defaultValue: 'reversible',
    options: [
      { value: 'reversible', label: 'Réversible 1:1 (décodage exact)' },
      { value: 'phonetic', label: 'Phonétique (22 lettres historiques)' },
    ],
  },
];

const DOT = '𐤟';

const REVERSIBLE_MAP: Record<string, string> = {
  A: '𐤀',
  B: '𐤁',
  C: '𐤔',
  D: '𐤃',
  E: '𐤇',
  F: '𐤐' + DOT,
  G: '𐤂',
  H: '𐤄',
  I: '𐤉',
  J: '𐤑',
  K: '𐤊',
  L: '𐤋',
  M: '𐤌',
  N: '𐤍',
  O: '𐤏',
  P: '𐤐',
  Q: '𐤒',
  R: '𐤓',
  S: '𐤎',
  T: '𐤕',
  U: '𐤅' + DOT,
  V: '𐤁' + DOT,
  W: '𐤅',
  X: '𐤈',
  Y: '𐤉' + DOT,
  Z: '𐤆',
};

const PHONETIC_MAP: Record<string, string> = {
  ...REVERSIBLE_MAP,
  C: '𐤊',
  F: '𐤐',
  J: '𐤉',
  U: '𐤅',
  V: '𐤅',
  X: '𐤎',
  Y: '𐤉',
};

// PhoenicianMoabiteThin.ttf valid glyphs: ABDGHKLMNOPQRSTWXYZ + '@' (Ayin)
const MOABITE_PHONETIC_MAP: Record<string, string> = {
  C: 'K',
  E: '@',
  F: 'P',
  I: 'Y',
  J: 'Y',
  U: 'W',
  V: 'W',
};

const REVERSE_TWO: Record<string, string> = {};
const REVERSE_ONE: Record<string, string> = {};
for (const [k, v] of Object.entries(REVERSIBLE_MAP)) {
  if (v.includes(DOT)) {
    REVERSE_TWO[v] = k;
  } else {
    REVERSE_ONE[v] = k;
  }
}

export function encodePhoenician(
  text: string,
  options: PhoenicianOptions = {},
): string {
  if (options.decode) return decodePhoenician(text);
  const clean = normalizeAccents(text).toUpperCase();
  const font = options.phoenicianFont ?? 'noto';
  if (font === 'moabite') {
    return Array.from(clean)
      .map((ch) => MOABITE_PHONETIC_MAP[ch] ?? ch)
      .join('');
  }
  const map = (options.phoenicianMode ?? 'reversible') === 'phonetic'
    ? PHONETIC_MAP
    : REVERSIBLE_MAP;
  return Array.from(clean)
    .map((ch) => map[ch] ?? ch)
    .join('');
}

export function decodePhoenician(text: string): string {
  const glyphs = Array.from(text);
  const out: string[] = [];
  for (let i = 0; i < glyphs.length; i++) {
    if (i + 1 < glyphs.length && glyphs[i + 1] === DOT) {
      const pair = glyphs[i] + DOT;
      if (REVERSE_TWO[pair]) {
        out.push(REVERSE_TWO[pair]);
        i++;
        continue;
      }
    }
    if (glyphs[i] === '@') {
      out.push('E');
      continue;
    }
    out.push(REVERSE_ONE[glyphs[i]] ?? glyphs[i]);
  }
  return out.join('');
}

export function getFontClass(options: PhoenicianOptions = {}): string {
  return (options.phoenicianFont ?? 'noto') === 'moabite'
    ? 'font-phoenician-moabite'
    : 'font-phoenician';
}

export default {
  id: 'phoenician',
  name: 'Phénicien (abjad antique)',
  capability: 'alphabetic',
  settings: PHOENICIAN_SETTINGS,
  encode: encodePhoenician,
  decode: decodePhoenician,
  getFontClass,
};
