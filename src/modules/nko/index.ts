import { normalizeAccents, type ModuleSettingField } from '../utils';

export type NkoMode = 'reversible' | 'phonetic';
export type NkoFont = 'noto' | 'noto_unjoined';

export interface NkoOptions {
  nkoMode?: NkoMode;
  nkoFont?: NkoFont;
  decode?: boolean;
}

export const NKO_SETTINGS: ModuleSettingField[] = [
  {
    key: 'nkoMode',
    label: "Mode N'Ko",
    type: 'select',
    defaultValue: 'reversible',
    options: [
      { value: 'reversible', label: 'Réversible 1:1 (A–Z ↔ ߊ–ߣ)' },
      { value: 'phonetic', label: 'Phonétique mandingue (CH/SH, GB, NY)' },
    ],
  },
  {
    key: 'nkoFont',
    label: "Police N'Ko",
    type: 'select',
    defaultValue: 'noto',
    renderAsFontPicker: true,
    options: [
      { value: 'noto', label: "Noto Sans N'Ko (Cursive liée)", fontClass: 'font-nko', previewText: 'ߛߍߎߕ ߙߊߌߘ', previewNote: 'Cursive liée' },
      { value: 'noto_unjoined', label: "Noto Sans N'Ko Unjoined (Isolée)", fontClass: 'font-nko-unjoined', previewText: 'ߛߍߎߕ ߙߊߌߘ', previewNote: 'Lettres séparées' },
    ],
  },
];

const NKO_LETTER_BASE = 0x07ca;
const NKO_DIGIT_BASE = 0x07c0;

const PHONETIC_MAP: Record<string, string> = {
  A: 'ߊ', B: 'ߓ', C: 'ߗ', D: 'ߘ', E: 'ߋ', F: 'ߝ', G: 'ߜ', H: 'ߤ',
  I: 'ߌ', J: 'ߖ', K: 'ߞ', L: 'ߟ', M: 'ߡ', N: 'ߣ', O: 'ߏ', P: 'ߔ',
  Q: 'ߞ', R: 'ߙ', S: 'ߛ', T: 'ߕ', U: 'ߎ', V: 'ߝ', W: 'ߥ', X: 'ߞߛ',
  Y: 'ߦ', Z: 'ߖ',
};
const PHONETIC_DIGRAPHS: Record<string, string> = {
  CH: 'ߗ', SH: 'ߗ', GB: 'ߜ', NY: 'ߢ', RR: 'ߚ', OU: 'ߎ',
};

const REVERSE_NKO_REVERSIBLE: Record<string, string> = {};
for (let i = 0; i < 26; i++) {
  REVERSE_NKO_REVERSIBLE[String.fromCodePoint(NKO_LETTER_BASE + i)] = String.fromCharCode(65 + i);
}
for (let d = 0; d < 10; d++) {
  REVERSE_NKO_REVERSIBLE[String.fromCodePoint(NKO_DIGIT_BASE + d)] = String(d);
}
const REVERSE_NKO_PHONETIC: Record<string, string> = { ...REVERSE_NKO_REVERSIBLE };
for (const [k, v] of Object.entries(PHONETIC_MAP)) {
  if (!REVERSE_NKO_PHONETIC[v]) REVERSE_NKO_PHONETIC[v] = k;
}
REVERSE_NKO_PHONETIC['ߢ'] = 'NY';
REVERSE_NKO_PHONETIC['ߚ'] = 'RR';
REVERSE_NKO_PHONETIC['ߗ'] = 'CH';
REVERSE_NKO_PHONETIC['ߜ'] = 'GB';

export function encodeNko(text: string, options: NkoOptions = {}): string {
  if (options.decode) return decodeNko(text, options);
  const clean = normalizeAccents(text).toUpperCase();
  const mode = options.nkoMode ?? 'reversible';
  let out = '';
  for (let i = 0; i < clean.length; i++) {
    if (mode === 'phonetic' && i + 1 < clean.length) {
      const pair = clean.slice(i, i + 2);
      if (PHONETIC_DIGRAPHS[pair]) {
        out += PHONETIC_DIGRAPHS[pair];
        i++;
        continue;
      }
    }
    const ch = clean[i];
    const code = ch.charCodeAt(0);
    if (code >= 48 && code <= 57) {
      out += String.fromCodePoint(NKO_DIGIT_BASE + (code - 48));
    } else if (code >= 65 && code <= 90) {
      out += mode === 'phonetic' ? (PHONETIC_MAP[ch] ?? ch) : String.fromCodePoint(NKO_LETTER_BASE + (code - 65));
    } else {
      out += ch;
    }
  }
  return out;
}

export function decodeNko(text: string, options: NkoOptions = {}): string {
  const rev = options.nkoMode === 'phonetic' ? REVERSE_NKO_PHONETIC : REVERSE_NKO_REVERSIBLE;
  return Array.from(text).map((ch) => rev[ch] ?? ch).join('');
}

export function getFontClass(options: NkoOptions = {}): string {
  return (options.nkoFont ?? 'noto') === 'noto_unjoined' ? 'font-nko-unjoined' : 'font-nko';
}

export default {
  id: 'nko',
  name: "N'Ko (alphabet mandingue)",
  capability: 'symbolic_visual',
  settings: NKO_SETTINGS,
  encode: encodeNko,
  decode: decodeNko,
  getFontClass,
};
