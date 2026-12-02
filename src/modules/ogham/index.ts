/**
 * Ogham — Standard v2.1
 * Uses Unicode Ogham block (U+1680..U+169C) in reversible 1:1 mode
 * and authentic Irish Forfeda digraph mode (NG→ᚍ, EA→ᚕ, OI→ᚖ, UI→ᚗ, IA→ᚘ, AE→ᚙ).
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export type OghamMode = 'reversible' | 'phonetic';

export const OGHAM_SETTINGS: ModuleSettingField[] = [
  {
    key: 'oghamMode',
    label: 'Mode Ogham',
    type: 'select',
    defaultValue: 'reversible',
    options: [
      { value: 'reversible', label: 'Réversible 1:1 (décodage exact)' },
      { value: 'phonetic', label: 'Forfeda authentiques (NG/EA/OI/UI)' },
    ],
  },
  {
    key: 'oghamFont',
    label: 'Police Ogham',
    type: 'select',
    defaultValue: 'noto_ogham',
    renderAsFontPicker: true,
    options: [
      { value: 'noto_ogham', label: 'Noto Sans Ogham (Embarquée)', fontClass: 'font-ogham', previewText: '᚛ᚄᚉᚑᚒᚈ ᚏᚐᚔᚇᚓᚏ᚜', previewNote: 'Noto Ogham' },
      { value: 'system_mono', label: 'Unicode système', fontClass: 'font-mono', previewText: '᚛ᚄᚉᚑᚒᚈ ᚏᚐᚔᚇᚓᚏ᚜', previewNote: 'Système' },
    ],
  },
  {
    key: 'oghamFeathers',
    label: 'Encadrer par plumes (᚛ … ᚜)',
    type: 'toggle',
    defaultValue: true,
  },
];

// 20 classical Ogham letters + 6 Forfeda/extended letters for reversible A-Z mapping
const OGHAM_MAP: Record<string, string> = {
  A: 'ᚐ', // Ailm
  B: 'ᚁ', // Beith
  C: 'ᚉ', // Coll
  D: 'ᚇ', // Dair
  E: 'ᚓ', // Eadhadh
  F: 'ᚃ', // Fearn
  G: 'ᚌ', // Gort
  H: 'ᚆ', // Uath
  I: 'ᚔ', // Iodhadh
  J: 'ᚍ', // nGéadal
  K: 'ᚕ', // Éabhadh
  L: 'ᚂ', // Luis
  M: 'ᚋ', // Muin
  N: 'ᚅ', // Nion
  O: 'ᚑ', // Onn
  P: 'ᚚ', // Peith
  Q: 'ᚊ', // Ceirt
  R: 'ᚏ', // Ruis
  S: 'ᚄ', // Sail
  T: 'ᚈ', // Tinne
  U: 'ᚒ', // Úr
  V: 'ᚖ', // Ór
  W: 'ᚗ', // Uilleann
  X: 'ᚘ', // Ifín
  Y: 'ᚙ', // Eamhancholl
  Z: 'ᚎ', // Straif
};

const OGHAM_DIGRAPHS: [string, string][] = [
  ['NG', 'ᚍ'],
  ['EA', 'ᚕ'],
  ['OI', 'ᚖ'],
  ['UI', 'ᚗ'],
  ['IA', 'ᚘ'],
  ['AE', 'ᚙ'],
];

const REVERSE_OGHAM: Record<string, string> = {
  ...Object.fromEntries(Object.entries(OGHAM_MAP).map(([k, v]) => [v, k])),
  ' ': ' ',
};

export function encodeOgham(
  text: string,
  withFeathers: boolean = true,
  mode: OghamMode = 'reversible',
): { encoded_text: string } {
  const clean = normalizeAccents(text).toUpperCase().trim();
  if (!clean) return { encoded_text: '' };

  const out: string[] = [];
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === ' ') {
      out.push(' ');
      continue;
    }
    if (mode === 'phonetic') {
      const pair = clean.slice(i, i + 2);
      const dig = OGHAM_DIGRAPHS.find(([k]) => k === pair);
      if (dig) {
        out.push(dig[1]);
        i++;
        continue;
      }
      if (ch === 'K') { out.push('ᚉ'); continue; }
      if (ch === 'V' || ch === 'W') { out.push('ᚃ'); continue; }
    }
    out.push(OGHAM_MAP[ch] ?? ch);
  }

  const body = out.join('');
  return {
    encoded_text: withFeathers ? `᚛${body}᚜` : body,
  };
}

export function decodeOgham(text: string, mode: OghamMode = 'reversible'): string {
  const stripped = text.replace(/^[᚛\s]+|[᚜\s]+$/g, '');
  return Array.from(stripped)
    .map((ch) => {
      if (mode === 'phonetic') {
        const dig = OGHAM_DIGRAPHS.find(([, glyph]) => glyph === ch);
        if (dig) return dig[0];
      }
      return REVERSE_OGHAM[ch] ?? ch;
    })
    .join('');
}

export default {
  id: 'ogham',
  name: 'Ogham',
  capability: 'symbolic_visual',
  settings: OGHAM_SETTINGS,
  encode: encodeOgham,
  decode: decodeOgham,
};
