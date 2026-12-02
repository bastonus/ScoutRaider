import { normalizeAccents, type ModuleSettingField } from '../utils';

export type TifinaghMode = 'reversible' | 'phonetic';

export interface TifinaghOptions {
  tifinaghMode?: TifinaghMode;
  tifinaghFont?: string;
  decode?: boolean;
}

const FONT_CLASS_MAP: Record<string, string> = {
  standard: 'font-tifinagh',
  "adrar": "font-tifinagh-adrar",
  "agrawimazighen": "font-tifinagh-agrawimazighen",
  "ahaggar": "font-tifinagh-ahaggar",
  "air": "font-tifinagh-air",
  "apt": "font-tifinagh-apt",
  "azawagh": "font-tifinagh-azawagh",
  "ghat": "font-tifinagh-ghat",
  "hawad": "font-tifinagh-hawad",
  "rhissaixa": "font-tifinagh-rhissaixa",
  "sil": "font-tifinagh-sil",
  "tawellemmet": "font-tifinagh-tawellemmet",
};

export const TIFINAGH_SETTINGS: ModuleSettingField[] = [
  {
    key: 'tifinaghMode',
    label: 'Mode Tifinagh',
    type: 'select',
    defaultValue: 'reversible',
    options: [
      { value: 'reversible', label: 'Réversible 1:1 (A–Z ↔ ⴰ–ⵣ)' },
      { value: 'phonetic', label: 'Phonétique (GH→ⵖ, KH→ⵅ, SH/CH→ⵛ)' },
    ],
  },
  {
    key: 'tifinaghFont',
    label: 'Style régional Tifinagh',
    type: 'select',
    defaultValue: 'standard',
    renderAsFontPicker: true,
    options: [
      { value: 'standard', label: 'Néo-Tifinagh Standard (IRCAM)', fontClass: 'font-tifinagh', previewText: 'ⵙⵛⵓⵜ ⵔⴰⵉⴷ', previewNote: 'Standard' },
      { value: "adrar", label: "Tifinagh Adrar", fontClass: "font-tifinagh-adrar", previewText: 'ⵙⵛⵓⵜ ⵔⴰⵉⴷ', previewNote: 'Régional Noto' },
      { value: "agrawimazighen", label: "Tifinagh Agraw Imazighen", fontClass: "font-tifinagh-agrawimazighen", previewText: 'ⵙⵛⵓⵜ ⵔⴰⵉⴷ', previewNote: 'Régional Noto' },
      { value: "ahaggar", label: "Tifinagh Ahaggar (Touareg)", fontClass: "font-tifinagh-ahaggar", previewText: 'ⵙⵛⵓⵜ ⵔⴰⵉⴷ', previewNote: 'Régional Noto' },
      { value: "air", label: "Tifinagh Aïr (Niger)", fontClass: "font-tifinagh-air", previewText: 'ⵙⵛⵓⵜ ⵔⴰⵉⴷ', previewNote: 'Régional Noto' },
      { value: "apt", label: "Tifinagh APT (Académique)", fontClass: "font-tifinagh-apt", previewText: 'ⵙⵛⵓⵜ ⵔⴰⵉⴷ', previewNote: 'Régional Noto' },
      { value: "azawagh", label: "Tifinagh Azawagh", fontClass: "font-tifinagh-azawagh", previewText: 'ⵙⵛⵓⵜ ⵔⴰⵉⴷ', previewNote: 'Régional Noto' },
      { value: "ghat", label: "Tifinagh Ghat (Libye)", fontClass: "font-tifinagh-ghat", previewText: 'ⵙⵛⵓⵜ ⵔⴰⵉⴷ', previewNote: 'Régional Noto' },
      { value: "hawad", label: "Tifinagh Hawad", fontClass: "font-tifinagh-hawad", previewText: 'ⵙⵛⵓⵜ ⵔⴰⵉⴷ', previewNote: 'Régional Noto' },
      { value: "rhissaixa", label: "Tifinagh Rhissa Ixa", fontClass: "font-tifinagh-rhissaixa", previewText: 'ⵙⵛⵓⵜ ⵔⴰⵉⴷ', previewNote: 'Régional Noto' },
      { value: "sil", label: "Tifinagh SIL", fontClass: "font-tifinagh-sil", previewText: 'ⵙⵛⵓⵜ ⵔⴰⵉⴷ', previewNote: 'Régional Noto' },
      { value: "tawellemmet", label: "Tifinagh Tawellemmet", fontClass: "font-tifinagh-tawellemmet", previewText: 'ⵙⵛⵓⵜ ⵔⴰⵉⴷ', previewNote: 'Régional Noto' },
    ],
  },
];

const TIFINAGH_MAP: Record<string, string> = {
  A: 'ⴰ', B: 'ⴱ', C: 'ⵛ', D: 'ⴷ', E: 'ⴻ', F: 'ⴼ', G: 'ⴳ', H: 'ⵀ',
  I: 'ⵉ', J: 'ⵊ', K: 'ⴽ', L: 'ⵍ', M: 'ⵎ', N: 'ⵏ', O: 'ⵄ', P: 'ⵃ',
  Q: 'ⵇ', R: 'ⵔ', S: 'ⵙ', T: 'ⵜ', U: 'ⵓ', V: 'ⵖ', W: 'ⵡ', X: 'ⵅ',
  Y: 'ⵢ', Z: 'ⵣ',
};

const REVERSE_TIFINAGH: Record<string, string> = {
  ...Object.fromEntries(Object.entries(TIFINAGH_MAP).map(([k, v]) => [v, k])),
  'ⵋ': 'ZH',
  'ⵯ': 'W',
};

const PHONETIC_DIGRAPHS: [string, string][] = [
  ['GH', 'ⵖ'],
  ['KH', 'ⵅ'],
  ['SH', 'ⵛ'],
  ['CH', 'ⵛ'],
  ['ZH', 'ⵋ'],
  ['OU', 'ⵓ'],
];

export function encodeTifinagh(text: string, options: TifinaghOptions = {}): string {
  if (options.decode) return decodeTifinagh(text, options);
  const clean = normalizeAccents(text).toUpperCase();
  const mode = options.tifinaghMode ?? 'reversible';
  const out: string[] = [];
  for (let i = 0; i < clean.length; i++) {
    if (mode === 'phonetic') {
      const pair = clean.slice(i, i + 2);
      const match = PHONETIC_DIGRAPHS.find(([d]) => d === pair);
      if (match) {
        out.push(match[1]);
        i++;
        continue;
      }
      if (clean[i] === 'C') {
        out.push('ⴽ');
        continue;
      }
    }
    out.push(TIFINAGH_MAP[clean[i]] ?? clean[i]);
  }
  return out.join('');
}

export function decodeTifinagh(text: string, options: TifinaghOptions = {}): string {
  const mode = options.tifinaghMode ?? 'reversible';
  return Array.from(text)
    .map((ch) => {
      if (mode === 'phonetic') {
        if (ch === 'ⵖ') return 'GH';
        if (ch === 'ⵅ') return 'KH';
        if (ch === 'ⵛ') return 'SH';
      }
      return REVERSE_TIFINAGH[ch] ?? ch;
    })
    .join('');
}

export function getFontClass(options: TifinaghOptions = {}): string {
  return FONT_CLASS_MAP[options.tifinaghFont ?? 'standard'] ?? 'font-tifinagh';
}

export default {
  id: 'alphabet_tifinagh',
  name: 'Alphabet Tifinagh',
  capability: 'alphabetic',
  settings: TIFINAGH_SETTINGS,
  encode: encodeTifinagh,
  decode: decodeTifinagh,
  getFontClass,
};
