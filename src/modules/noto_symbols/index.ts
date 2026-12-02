import { normalizeAccents, type ModuleSettingField } from '../utils';

export type SymbolThemeMode = 'alchemy' | 'phaistos' | 'yijing' | 'astronomy' | 'kaktovik_rods';

export interface NotoSymbolsOptions {
  mappingMode?: SymbolThemeMode;
  decode?: boolean;
}

interface ThemeDef {
  label: string;
  className: string;
  letters: Record<string, string>;
  digits: Record<string, string>;
}

const THEMES: Record<SymbolThemeMode, ThemeDef> = {
  "alchemy": {
    "label": "Alchimie (Symboles spagyriques)",
    "className": "font-noto-noto-symbols-symbols1",
    "letters": {
      "A": "🜀",
      "B": "🜁",
      "C": "🜂",
      "D": "🜃",
      "E": "🜄",
      "F": "🜅",
      "G": "🜆",
      "H": "🜇",
      "I": "🜈",
      "J": "🜉",
      "K": "🜊",
      "L": "🜋",
      "M": "🜌",
      "N": "🜍",
      "O": "🜎",
      "P": "🜏",
      "Q": "🜐",
      "R": "🜑",
      "S": "🜒",
      "T": "🜓",
      "U": "🜔",
      "V": "🜕",
      "W": "🜖",
      "X": "🜗",
      "Y": "🜘",
      "Z": "🜙"
    },
    "digits": {
      "0": "🜚",
      "1": "🜛",
      "2": "🜜",
      "3": "🜝",
      "4": "🜞",
      "5": "🜟",
      "6": "🜠",
      "7": "🜡",
      "8": "🜢",
      "9": "🜣"
    }
  },
  "phaistos": {
    "label": "Disque de Phaistos (Crète)",
    "className": "font-noto-noto-symbols-symbols2",
    "letters": {
      "A": "𐇐",
      "B": "𐇑",
      "C": "𐇒",
      "D": "𐇓",
      "E": "𐇔",
      "F": "𐇕",
      "G": "𐇖",
      "H": "𐇗",
      "I": "𐇘",
      "J": "𐇙",
      "K": "𐇚",
      "L": "𐇛",
      "M": "𐇜",
      "N": "𐇝",
      "O": "𐇞",
      "P": "𐇟",
      "Q": "𐇠",
      "R": "𐇡",
      "S": "𐇢",
      "T": "𐇣",
      "U": "𐇤",
      "V": "𐇥",
      "W": "𐇦",
      "X": "𐇧",
      "Y": "𐇨",
      "Z": "𐇩"
    },
    "digits": {
      "0": "𐇪",
      "1": "𐇫",
      "2": "𐇬",
      "3": "𐇭",
      "4": "𐇮",
      "5": "𐇯",
      "6": "𐇰",
      "7": "𐇱",
      "8": "𐇲",
      "9": "𐇳"
    }
  },
  "yijing": {
    "label": "Hexagrammes du Yi Jing",
    "className": "font-noto-noto-symbols-symbols2",
    "letters": {
      "A": "䷀",
      "B": "䷁",
      "C": "䷂",
      "D": "䷃",
      "E": "䷄",
      "F": "䷅",
      "G": "䷆",
      "H": "䷇",
      "I": "䷈",
      "J": "䷉",
      "K": "䷊",
      "L": "䷋",
      "M": "䷌",
      "N": "䷍",
      "O": "䷎",
      "P": "䷏",
      "Q": "䷐",
      "R": "䷑",
      "S": "䷒",
      "T": "䷓",
      "U": "䷔",
      "V": "䷕",
      "W": "䷖",
      "X": "䷗",
      "Y": "䷘",
      "Z": "䷙"
    },
    "digits": {
      "0": "䷚",
      "1": "䷛",
      "2": "䷜",
      "3": "䷝",
      "4": "䷞",
      "5": "䷟",
      "6": "䷠",
      "7": "䷡",
      "8": "䷢",
      "9": "䷣"
    }
  },
  "astronomy": {
    "label": "Astronomie & Zodiaque",
    "className": "font-noto-noto-symbols-symbols1",
    "letters": {
      "A": "☽",
      "B": "☾",
      "C": "☿",
      "D": "♀",
      "E": "♁",
      "F": "♂",
      "G": "♃",
      "H": "♄",
      "I": "♅",
      "J": "♆",
      "K": "♇",
      "L": "♈",
      "M": "♉",
      "N": "♊",
      "O": "♋",
      "P": "♌",
      "Q": "♍",
      "R": "♎",
      "S": "♏",
      "T": "♐",
      "U": "♑",
      "V": "♒",
      "W": "♓",
      "X": "☊",
      "Y": "☋",
      "Z": "☌"
    },
    "digits": {
      "0": "Ⅰ",
      "1": "Ⅱ",
      "2": "Ⅲ",
      "3": "Ⅳ",
      "4": "Ⅴ",
      "5": "Ⅵ",
      "6": "Ⅶ",
      "7": "Ⅷ",
      "8": "Ⅸ",
      "9": "Ⅹ"
    }
  },
  "kaktovik_rods": {
    "label": "Bâtonnets & Kaktovik inuit",
    "className": "font-noto-noto-symbols-symbols2",
    "letters": {
      "A": "𝋊",
      "B": "𝋋",
      "C": "𝋌",
      "D": "𝋍",
      "E": "𝋎",
      "F": "𝋏",
      "G": "𝋐",
      "H": "𝋑",
      "I": "𝋒",
      "J": "𝋓",
      "K": "𝍠",
      "L": "𝍡",
      "M": "𝍢",
      "N": "𝍣",
      "O": "𝍤",
      "P": "𝍥",
      "Q": "𝍦",
      "R": "𝍧",
      "S": "𝍨",
      "T": "𝍩",
      "U": "𝍪",
      "V": "𝍫",
      "W": "𝍬",
      "X": "𝍭",
      "Y": "𝍮",
      "Z": "𝍯"
    },
    "digits": {
      "0": "𝋀",
      "1": "𝋁",
      "2": "𝋂",
      "3": "𝋃",
      "4": "𝋄",
      "5": "𝋅",
      "6": "𝋆",
      "7": "𝋇",
      "8": "𝋈",
      "9": "𝋉"
    }
  }
};

function invert(rec: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) out[v] = k;
  return out;
}

const ALL_REVERSE: Record<string, string> = Object.assign(
  {},
  ...Object.values(THEMES).map((t) => ({ ...invert(t.letters), ...invert(t.digits) })),
);

export const SETTINGS: ModuleSettingField[] = [
  {
    key: 'mappingMode',
    label: 'Thème symbolique',
    type: 'select',
    defaultValue: 'alchemy',
    renderAsFontPicker: true,
    options: [
      { value: 'alchemy', label: 'Alchimie (☿ 🜁 🜂 🜃)', fontClass: "font-noto-noto-symbols-symbols1", previewText: "🜒🜂🜎🜔🜓", previewNote: 'Noto Symbols' },
      { value: 'phaistos', label: 'Disque de Phaistos (Crète 𐇐)', fontClass: "font-noto-noto-symbols-symbols2", previewText: "𐇢𐇒𐇞𐇤𐇣", previewNote: 'Noto Symbols 2' },
      { value: 'yijing', label: 'Hexagrammes Yi Jing (䷀)', fontClass: "font-noto-noto-symbols-symbols2", previewText: "䷒䷂䷎䷔䷓", previewNote: 'Noto Symbols 2' },
      { value: 'astronomy', label: 'Astronomie & Zodiaque (☽ ♈)', fontClass: "font-noto-noto-symbols-symbols1", previewText: "♏☿♋♑♐", previewNote: 'Noto Symbols' },
      { value: 'kaktovik_rods', label: 'Bâtonnets & Kaktovik (𝋀–𝋉)', fontClass: "font-noto-noto-symbols-symbols2", previewText: "𝍨𝋌𝍤𝍪𝍩", previewNote: 'Noto Symbols 2' },
    ],
  },
];

export function encode(text: string, options: NotoSymbolsOptions = {}): string {
  if (options.decode) return decode(text);
  const mode: SymbolThemeMode = (options.mappingMode ?? 'alchemy') as SymbolThemeMode;
  const theme = THEMES[mode] ?? THEMES.alchemy;
  const clean = normalizeAccents(text).toUpperCase();
  return Array.from(clean)
    .map((ch) => theme.letters[ch] ?? theme.digits[ch] ?? ch)
    .join('');
}

export function decode(text: string): string {
  return Array.from(text)
    .map((ch) => ALL_REVERSE[ch] ?? ch)
    .join('');
}

export function getFontClass(options: NotoSymbolsOptions = {}): string {
  const mode: SymbolThemeMode = (options.mappingMode ?? 'alchemy') as SymbolThemeMode;
  return (THEMES[mode] ?? THEMES.alchemy).className;
}

export function getAnnexeData(options: NotoSymbolsOptions = {}) {
  const mode: SymbolThemeMode = (options.mappingMode ?? 'alchemy') as SymbolThemeMode;
  const theme = THEMES[mode] ?? THEMES.alchemy;
  return {
    title: `Symboles Noto · ${theme.label}`,
    subtitle: 'Correspondance réversible A–Z et 0–9 selon le thème choisi',
    valueClass: theme.className,
    pairs: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((ch) => ({ key: ch, value: theme.letters[ch], valueClass: theme.className })),
    digitsPairs: '0123456789'.split('').map((d) => ({ key: d, value: theme.digits[d], valueClass: theme.className })),
  };
}

export default {
  id: 'noto_symbols',
  name: 'Symboles Ésotériques (Alchimie, Phaistos, Yi Jing, Zodiaque)',
  capability: 'alphanumeric',
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
