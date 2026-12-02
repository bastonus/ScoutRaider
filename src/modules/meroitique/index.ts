import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MeroitiqueScript = 'hieroglyphs' | 'cursive';
export type MeroitiqueFont = 'noto' | 'demotic';

export interface MeroitiqueOptions {
  meroitiqueScript?: MeroitiqueScript;
  meroitiqueFont?: MeroitiqueFont;
  decode?: boolean;
}

export const MEROITIQUE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'meroitiqueFont',
    label: 'Police méroïtique',
    type: 'select',
    defaultValue: 'noto',
    renderAsFontPicker: true,
    options: [
      {
        value: 'noto',
        label: 'Noto Sans Meroitic (Unicode)',
        fontClass: 'font-meroitique',
        previewText: '𐦒𐦂𐦎𐦔𐦓 𐦑𐦀𐦈',
        previewNote: 'Hiéro / Cursive',
      },
      {
        value: 'demotic',
        label: 'Meroitic Demotic (Gravure)',
        fontClass: 'font-meroitique-demotic',
        previewText: '\uF053\uF043\uF04F\uF055\uF054 \uF052\uF041\uF049',
        previewNote: 'Démotique',
      },
    ],
  },
  {
    key: 'meroitiqueScript',
    label: 'Style méroïtique (Noto)',
    type: 'select',
    defaultValue: 'hieroglyphs',
    options: [
      { value: 'hieroglyphs', label: 'Hiéroglyphes (𐦀–𐦙)' },
      { value: 'cursive', label: 'Cursive méroïtique (𐦠–𐦽)' },
    ],
  },
];

// 26 Meroitic hieroglyph codepoints U+10980..U+10999
const HIERO_CHARS = Array.from({ length: 26 }, (_, i) => String.fromCodePoint(0x10980 + i));
// 26 Meroitic cursive codepoints present in NotoSansMeroitic-Regular.ttf
const CURSIVE_CODEPOINTS = [
  ...Array.from({ length: 24 }, (_, i) => 0x109a0 + i),
  0x109bc,
  0x109bd,
];
const CURSIVE_CHARS = CURSIVE_CODEPOINTS.map((cp) => String.fromCodePoint(cp));

const REVERSE_MEROITIQUE: Record<string, string> = {};
for (let i = 0; i < 26; i++) {
  const ch = String.fromCharCode(65 + i);
  REVERSE_MEROITIQUE[HIERO_CHARS[i]] = ch;
  REVERSE_MEROITIQUE[CURSIVE_CHARS[i]] = ch;
  REVERSE_MEROITIQUE[String.fromCodePoint(0xf041 + i)] = ch;
  REVERSE_MEROITIQUE[String.fromCodePoint(0xf061 + i)] = ch;
}
for (let d = 0; d < 10; d++) {
  REVERSE_MEROITIQUE[String.fromCodePoint(0xf030 + d)] = String(d);
}

export function encodeMeroitique(
  text: string,
  options: MeroitiqueOptions = {},
): string {
  if (options.decode) return decodeMeroitique(text);
  const clean = normalizeAccents(text).toUpperCase();
  if ((options.meroitiqueFont ?? 'noto') === 'demotic') {
    return Array.from(clean)
      .map((ch) => {
        const code = ch.charCodeAt(0);
        if (code >= 65 && code <= 90) return String.fromCodePoint(0xf041 + (code - 65));
        if (code >= 48 && code <= 57) return String.fromCodePoint(0xf030 + (code - 48));
        return ch;
      })
      .join('');
  }
  const table = (options.meroitiqueScript ?? 'hieroglyphs') === 'cursive'
    ? CURSIVE_CHARS
    : HIERO_CHARS;
  return Array.from(clean)
    .map((ch) => {
      const idx = ch.charCodeAt(0) - 65;
      return idx >= 0 && idx < 26 ? table[idx] : ch;
    })
    .join('');
}

export function decodeMeroitique(text: string): string {
  return Array.from(text)
    .map((ch) => REVERSE_MEROITIQUE[ch] ?? ch)
    .join('');
}

export function getFontClass(options: MeroitiqueOptions = {}): string {
  return (options.meroitiqueFont ?? 'noto') === 'demotic'
    ? 'font-meroitique-demotic'
    : 'font-meroitique';
}

export default {
  id: 'meroitique',
  name: 'Méroïtique (Hiéroglyphes & Cursive)',
  capability: 'alphabetic',
  settings: MEROITIQUE_SETTINGS,
  encode: encodeMeroitique,
  decode: decodeMeroitique,
  getFontClass,
};
