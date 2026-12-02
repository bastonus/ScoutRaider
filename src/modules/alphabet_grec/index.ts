/**
 * Alphabet grec — Standard v2.1
 * Authentic Greek transliteration (phonetic mode: TH→Θ, PH→Φ, PS→Ψ, CH→Χ, KS→Ξ, X→Ξ, Y→Υ)
 * and clean lossless 1:1 cipher mode (C→Ϲ, Q→Ϙ, V→Ϝ, X→Ξ, Y→Ψ, W→Ω) with final sigma ς.
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export type GreekMode = 'reversible' | 'phonetic';
export type GreekCase = 'upper' | 'lower';

export const ALPHABET_GREC_SETTINGS: ModuleSettingField[] = [
  {
    key: 'greekMode',
    label: 'Mode grec',
    type: 'select',
    defaultValue: 'reversible',
    options: [
      { value: 'reversible', label: 'Réversible 1:1 (A–Z ↔ Α–Ω)' },
      { value: 'phonetic', label: 'Phonétique (TH→Θ, PH→Φ, PS→Ψ)' },
    ],
  },
  {
    key: 'greekCase',
    label: 'Casse grecque',
    type: 'select',
    defaultValue: 'upper',
    options: [
      { value: 'upper', label: 'Majuscules (Α Β Γ…)' },
      { value: 'lower', label: 'Minuscules (α β γ…)' },
    ],
  },
  {
    key: 'greekFont',
    label: 'Police grecque',
    type: 'select',
    defaultValue: 'ui',
    renderAsFontPicker: true,
    options: [
      { value: 'ui', label: 'Plus Jakarta Sans (Linéaire)', fontClass: 'font-ui-clean', previewText: 'ΣϹΟΥΤ ΡΑΙΔΕΡ', previewNote: 'Linéaire' },
      { value: 'serif', label: 'Source Serif 4 (Classique)', fontClass: 'font-editorial', previewText: 'ΣϹΟΥΤ ΡΑΙΔΕΡ', previewNote: 'Sérif' },
      { value: 'mono', label: 'JetBrains Mono (Chasse fixe)', fontClass: 'font-mono', previewText: 'ΣϹΟΥΤ ΡΑΙΔΕΡ', previewNote: 'Chasse fixe' },
    ],
  },
];

// Clean 1:1 bijective cipher mapping (no weird Ϊ/Ϋ hacks):
// Uses 22 standard Greek letters + archaic Koppa (Ϙ), Digamma (Ϝ), Lunate Sigma (Ϲ) + Θ for J
const GREEK_REVERSIBLE_MAP: Record<string, string> = {
  A: 'Α',
  B: 'Β',
  C: 'Ϲ', // Lunate Sigma (C-shaped standard Unicode Greek U+03F9)
  D: 'Δ',
  E: 'Ε',
  F: 'Φ',
  G: 'Γ',
  H: 'Η',
  I: 'Ι',
  J: 'Θ',
  K: 'Κ',
  L: 'Λ',
  M: 'Μ',
  N: 'Ν',
  O: 'Ο',
  P: 'Π',
  Q: 'Ϙ', // Archaic Koppa (Greek Q, U+03D8)
  R: 'Ρ',
  S: 'Σ',
  T: 'Τ',
  U: 'Υ',
  V: 'Ϝ', // Archaic Digamma (U+03DC)
  W: 'Ω',
  X: 'Ξ', // Xi
  Y: 'Ψ',
  Z: 'Ζ',
};

// Authentic Greek phonetic/transliteration single letters
const GREEK_PHONETIC_SINGLE: Record<string, string> = {
  A: 'Α',
  B: 'Β',
  C: 'Κ',
  D: 'Δ',
  E: 'Ε',
  F: 'Φ',
  G: 'Γ',
  H: 'Η',
  I: 'Ι',
  J: 'Ι',
  K: 'Κ',
  L: 'Λ',
  M: 'Μ',
  N: 'Ν',
  O: 'Ο',
  P: 'Π',
  Q: 'Κ',
  R: 'Ρ',
  S: 'Σ',
  T: 'Τ',
  U: 'Υ',
  V: 'Β',
  W: 'Ω',
  X: 'Ξ',
  Y: 'Υ',
  Z: 'Ζ',
};

const REVERSE_GREEK: Record<string, string> = {
  ...Object.fromEntries(Object.entries(GREEK_REVERSIBLE_MAP).map(([k, v]) => [v, k])),
  ...Object.fromEntries(Object.entries(GREEK_REVERSIBLE_MAP).map(([k, v]) => [v.toLowerCase(), k])),
  'ς': 'S',
  'Χ': 'CH',
  'χ': 'CH',
};

export function encodeAlphabetGrec(
  text: string,
  mode: GreekMode = 'reversible',
  caseMode: GreekCase = 'upper',
): { encoded_text: string } {
  const clean = normalizeAccents(text).toUpperCase();
  const out: string[] = [];

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (mode === 'phonetic') {
      const pair = clean.slice(i, i + 2);
      if (pair === 'TH') { out.push('Θ'); i++; continue; }
      if (pair === 'PH') { out.push('Φ'); i++; continue; }
      if (pair === 'PS') { out.push('Ψ'); i++; continue; }
      if (pair === 'CH') { out.push('Χ'); i++; continue; }
      if (pair === 'KS') { out.push('Ξ'); i++; continue; }
      if (pair === 'OU') { out.push('ΟΥ'); i++; continue; }
      out.push(GREEK_PHONETIC_SINGLE[ch] ?? ch);
      continue;
    }
    out.push(GREEK_REVERSIBLE_MAP[ch] ?? ch);
  }

  let res = out.join('');
  if (caseMode === 'lower') {
    res = res.toLowerCase().replace(/σ(?![α-ωά-ώ])/g, 'ς');
  }
  return { encoded_text: res };
}

export function decodeAlphabetGrec(text: string): string {
  return Array.from(text)
    .map((ch) => REVERSE_GREEK[ch] ?? ch)
    .join('');
}

export default {
  id: 'alphabet_grec',
  name: 'Alphabet grec',
  capability: 'alphabetic',
  settings: ALPHABET_GREC_SETTINGS,
  encode: encodeAlphabetGrec,
  decode: decodeAlphabetGrec,
};
