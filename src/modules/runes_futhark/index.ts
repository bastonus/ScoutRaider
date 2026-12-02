/**
 * Runes (Elder Futhark) — Standard v2.1
 * Strictly authentic 24-rune Elder Futhark in phonetic mode (TH→ᚦ, NG→ᛜ, Q→ᚲᚹ, X→ᚲᛊ, C/K→ᚲ, V→ᚹ),
 * plus lossless 1:1 bijective mode using all 24 Elder Futhark runes + 2 Anglo-Saxon runes (ᚫ, ᚣ).
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export type RunesMode = 'reversible' | 'phonetic';

export const RUNES_FUTHARK_SETTINGS: ModuleSettingField[] = [
  {
    key: 'runesMode',
    label: 'Mode runique',
    type: 'select',
    defaultValue: 'reversible',
    options: [
      { value: 'reversible', label: 'Réversible 1:1 (décodage exact)' },
      { value: 'phonetic', label: 'Elder Futhark authentique (24 runes)' },
    ],
  },
  {
    key: 'runesFont',
    label: 'Police runique',
    type: 'select',
    defaultValue: 'noto_runic',
    renderAsFontPicker: true,
    options: [
      {
        value: 'noto_runic',
        label: 'Noto Sans Runic (Linéaire)',
        fontClass: 'font-runes-noto',
        previewText: 'ᛊᚲᛟᚢᛏ ᚱᚨᛁᛞᛖᚱ',
        previewNote: 'Unicode',
      },
      {
        value: 'babelstone_runic',
        label: 'BabelStone Runic (Sérif gravé)',
        fontClass: 'font-runes-babelstone',
        previewText: 'ᛊᚲᛟᚢᛏ ᚱᚨᛁᛞᛖᚱ',
        previewNote: 'Unicode',
      },
      {
        value: 'runic_alt',
        label: 'RunicAlt (Gravure stylisée A–Z)',
        fontClass: 'font-runes-alt',
        previewText: 'SCOUT RAIDER 123',
        previewNote: 'A–Z & 0–9',
      },
      {
        value: 'system_mono',
        label: 'Unicode système',
        fontClass: 'font-mono',
        previewText: 'ᛊᚲᛟᚢᛏ ᚱᚨᛁᛞᛖᚱ',
        previewNote: 'Système',
      },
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

// 24 Elder Futhark runes + 2 Anglo-Saxon Futhorc extensions (ᚫ Æsc, ᚣ Yr) for 26-letter lossless cipher
const REVERSIBLE_MAP: Record<string, string> = {
  A: 'ᚨ', // Ansuz
  B: 'ᛒ', // Berkano
  C: 'ᚲ', // Kaunan
  D: 'ᛞ', // Dagaz
  E: 'ᛖ', // Ehwaz
  F: 'ᚠ', // Fehu
  G: 'ᚷ', // Gebo
  H: 'ᚺ', // Haglaz
  I: 'ᛁ', // Isaz
  J: 'ᛃ', // Jera
  K: 'ᚫ', // Anglo-Saxon Æsc (used in 1:1 cipher to preserve K ≠ C)
  L: 'ᛚ', // Laguz
  M: 'ᛗ', // Mannaz
  N: 'ᚾ', // Naudiz
  O: 'ᛟ', // Othala
  P: 'ᛈ', // Perthro
  Q: 'ᚦ', // Thurisaz
  R: 'ᚱ', // Raido
  S: 'ᛊ', // Sowilo
  T: 'ᛏ', // Tiwaz
  U: 'ᚢ', // Uruz
  V: 'ᚣ', // Anglo-Saxon Yr (used in 1:1 cipher to preserve V ≠ W)
  W: 'ᚹ', // Wunjo
  X: 'ᛜ', // Ingwaz
  Y: 'ᛇ', // Eihwaz
  Z: 'ᛉ', // Algiz
};

const PHONETIC_ELDER_MAP: Record<string, string> = {
  A: 'ᚨ',
  B: 'ᛒ',
  C: 'ᚲ',
  D: 'ᛞ',
  E: 'ᛖ',
  F: 'ᚠ',
  G: 'ᚷ',
  H: 'ᚺ',
  I: 'ᛁ',
  J: 'ᛃ',
  K: 'ᚲ',
  L: 'ᛚ',
  M: 'ᛗ',
  N: 'ᚾ',
  O: 'ᛟ',
  P: 'ᛈ',
  Q: 'ᚲᚹ', // kw
  R: 'ᚱ',
  S: 'ᛊ',
  T: 'ᛏ',
  U: 'ᚢ',
  V: 'ᚹ',
  W: 'ᚹ',
  X: 'ᚲᛊ', // ks
  Y: 'ᛇ',
  Z: 'ᛉ',
};

const REVERSE_RUNES_MAP: Record<string, string> = {
  ...Object.fromEntries(Object.entries(REVERSIBLE_MAP).map(([k, v]) => [v, k])),
  'ᛝ': 'NG',
  '᛫': ' ',
  '᛬': ' ',
};

export function encodeRunesFuthark(
  text: string,
  mode: RunesMode = 'reversible',
  separator: 'dot' | 'space' = 'dot',
  font: 'noto_runic' | 'babelstone_runic' | 'runic_alt' | 'system_mono' = 'noto_runic',
): { encoded_text: string } {
  const clean = normalizeAccents(text).toUpperCase();
  if (font === 'runic_alt') {
    const outRunicAlt = clean.replace(/[^A-Z0-9,\-.;:\s]/g, '');
    return { encoded_text: outRunicAlt };
  }
  const sepChar = separator === 'dot' ? ' ᛫ ' : ' ';
  const out: string[] = [];

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === ' ') {
      out.push(sepChar);
      continue;
    }
    if (mode === 'phonetic') {
      if (ch === 'T' && clean[i + 1] === 'H') {
        out.push('ᚦ');
        i++;
        continue;
      }
      if (ch === 'N' && clean[i + 1] === 'G') {
        out.push('ᛜ');
        i++;
        continue;
      }
      if (ch === 'E' && clean[i + 1] === 'I') {
        out.push('ᛇ');
        i++;
        continue;
      }
      out.push(PHONETIC_ELDER_MAP[ch] ?? ch);
      continue;
    }
    out.push(REVERSIBLE_MAP[ch] ?? ch);
  }

  return { encoded_text: out.join('').replace(/\s+᛫\s+/g, ' ᛫ ').trim() };
}

export function decodeRunesFuthark(text: string, mode: RunesMode = 'reversible'): string {
  const normalized = text.replace(/\s*᛫\s*/g, ' ').replace(/\s*᛬\s*/g, ' ');
  return Array.from(normalized)
    .map((ch) => {
      if (mode === 'phonetic') {
        if (ch === 'ᚦ') return 'TH';
        if (ch === 'ᛜ') return 'NG';
        if (ch === 'ᚲ') return 'K';
      }
      return REVERSE_RUNES_MAP[ch] ?? ch;
    })
    .join('');
}

export function getFontClass(options: { runesFont?: string } = {}): string {
  switch (options.runesFont ?? 'noto_runic') {
    case 'babelstone_runic':
      return 'font-runes-babelstone';
    case 'runic_alt':
      return 'font-runes-alt';
    case 'system_mono':
      return 'font-mono';
    default:
      return 'font-runes-noto';
  }
}

export default {
  id: 'runes_futhark',
  name: 'Runes (Elder Futhark)',
  capability: 'symbolic_visual',
  settings: RUNES_FUTHARK_SETTINGS,
  encode: encodeRunesFuthark,
  decode: decodeRunesFuthark,
  getFontClass,
};
