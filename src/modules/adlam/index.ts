import { normalizeAccents, type ModuleSettingField } from '../utils';

export type AdlamMode = 'noto' | 'noto_unjoined' | 'gc_font';

export interface AdlamOptions {
  adlamMode?: AdlamMode;
  decode?: boolean;
}

export const ADLAM_SETTINGS: ModuleSettingField[] = [
  {
    key: 'adlamMode',
    label: 'Police Adlam',
    type: 'select',
    defaultValue: 'noto',
    renderAsFontPicker: true,
    options: [
      { value: 'noto', label: 'Noto Sans Adlam (Cursive liée U+1E900)', fontClass: 'font-adlam-noto', previewText: '𞤅𞤂𞤎𞤓𞤃 𞤐𞤀𞤈𞤃𞤄𞤐', previewNote: 'Unicode liée' },
      { value: 'noto_unjoined', label: 'Noto Sans Adlam Unjoined (Lettres isolées)', fontClass: 'font-adlam-unjoined', previewText: '𞤅𞤂𞤎𞤓𞤃 𞤐𞤀𞤈𞤃𞤄𞤐', previewNote: 'Lettres séparées' },
      { value: 'gc_font', label: 'Police Adlam Geocaching', fontClass: 'font-adlam-gc', previewText: 'scout raider', previewNote: 'a–z & 0–9' },
    ],
  },
];

const UPPER_BASE = 0x1e900;
const LOWER_BASE = 0x1e922;
const DIGIT_BASE = 0x1e950;

const REVERSE_MAP = new Map<string, string>();
for (let i = 0; i < 26; i++) {
  const ch = String.fromCharCode(65 + i);
  REVERSE_MAP.set(String.fromCodePoint(UPPER_BASE + i), ch);
  REVERSE_MAP.set(String.fromCodePoint(LOWER_BASE + i), ch.toLowerCase());
}
for (let d = 0; d < 10; d++) {
  REVERSE_MAP.set(String.fromCodePoint(DIGIT_BASE + d), String(d));
}

export function encodeAdlam(text: string, options: AdlamOptions = {}): string {
  if (options.decode) return decodeAdlam(text);
  const clean = normalizeAccents(text);
  if ((options.adlamMode ?? 'noto') === 'gc_font') {
    return clean.toLowerCase();
  }
  const out: string[] = [];
  for (const ch of clean) {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) out.push(String.fromCodePoint(UPPER_BASE + (code - 65)));
    else if (code >= 97 && code <= 122) out.push(String.fromCodePoint(LOWER_BASE + (code - 97)));
    else if (code >= 48 && code <= 57) out.push(String.fromCodePoint(DIGIT_BASE + (code - 48)));
    else out.push(ch);
  }
  return out.join('');
}

export function decodeAdlam(text: string): string {
  const out: string[] = [];
  for (const ch of Array.from(text)) {
    const mapped = REVERSE_MAP.get(ch);
    out.push(mapped !== undefined ? mapped : ch);
  }
  return normalizeAccents(out.join('')).toUpperCase();
}

export function getFontClass(options: AdlamOptions = {}): string {
  switch (options.adlamMode ?? 'noto') {
    case 'noto_unjoined': return 'font-adlam-unjoined';
    case 'gc_font': return 'font-adlam-gc';
    default: return 'font-adlam-noto';
  }
}

export default {
  id: 'adlam',
  name: 'Adlam (alphabet peul)',
  capability: 'symbolic_visual',
  settings: ADLAM_SETTINGS,
  encode: encodeAdlam,
  decode: decodeAdlam,
  getFontClass,
};
