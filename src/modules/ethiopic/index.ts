import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MappingMode = "syllabic" | "reversible";

export interface GeneratedCipherOptions {
  mappingMode?: MappingMode;
  ethiopicFont?: string;
  decode?: boolean;
}

interface VariantTable {
  className: string;
  letters: Record<string, string>;
  digits: Record<string, string> | null;
  digraphs: Record<string, string>;
  cv: Record<string, string>;
  atbash: Record<string, string> | null;
}

const VARIANTS: Record<string, VariantTable> = {
  "sans": {
    "className": "font-noto-ethiopic-sans",
    "letters": {
      "A": "ሀ",
      "B": "ሁ",
      "C": "ሂ",
      "D": "ሃ",
      "E": "ሄ",
      "F": "ህ",
      "G": "ሆ",
      "H": "ሇ",
      "I": "ለ",
      "J": "ሉ",
      "K": "ሊ",
      "L": "ላ",
      "M": "ሌ",
      "N": "ል",
      "O": "ሎ",
      "P": "ሏ",
      "Q": "ሐ",
      "R": "ሑ",
      "S": "ሒ",
      "T": "ሓ",
      "U": "ሔ",
      "V": "ሕ",
      "W": "ሖ",
      "X": "ሗ",
      "Y": "መ",
      "Z": "ሙ"
    },
    "digits": {
      "0": "፻",
      "1": "፩",
      "2": "፪",
      "3": "፫",
      "4": "፬",
      "5": "፭",
      "6": "፮",
      "7": "፯",
      "8": "፰",
      "9": "፱"
    },
    "digraphs": {
      "CH": "ሚ",
      "SH": "ማ",
      "TH": "ሜ",
      "KH": "ም",
      "GH": "ሞ",
      "PH": "ሟ",
      "OU": "ሠ",
      "AN": "ሡ",
      "ON": "ሢ",
      "QU": "ሣ"
    },
    "cv": {
      "KA": "ሚ",
      "KE": "ማ",
      "KI": "ሜ",
      "KO": "ም",
      "KU": "ሞ",
      "MA": "ሟ",
      "ME": "ሠ",
      "MI": "ሡ",
      "MO": "ሢ",
      "MU": "ሣ",
      "NA": "ሤ",
      "NE": "ሥ",
      "NI": "ሦ",
      "NO": "ሧ",
      "NU": "ረ",
      "PA": "ሩ",
      "PE": "ሪ",
      "PI": "ራ",
      "PO": "ሬ",
      "PU": "ር",
      "RA": "ሮ",
      "RE": "ሯ",
      "RI": "ሰ",
      "RO": "ሱ",
      "RU": "ሲ",
      "SA": "ሳ",
      "SE": "ሴ",
      "SI": "ስ",
      "SO": "ሶ",
      "SU": "ሷ",
      "TA": "ሸ",
      "TE": "ሹ",
      "TI": "ሺ",
      "TO": "ሻ",
      "TU": "ሼ",
      "WA": "ሽ",
      "WE": "ሾ",
      "WI": "ሿ",
      "WO": "ቀ",
      "WU": "ቁ",
      "LA": "ቂ",
      "LE": "ቃ",
      "LI": "ቄ",
      "LO": "ቅ",
      "LU": "ቆ",
      "DA": "ቇ",
      "DE": "ቈ",
      "DI": "ቊ",
      "DO": "ቋ",
      "DU": "ቌ",
      "BA": "ቍ",
      "BE": "ቐ",
      "BI": "ቑ",
      "BO": "ቒ",
      "BU": "ቓ",
      "GA": "ቔ",
      "GE": "ቕ",
      "GI": "ቖ",
      "GO": "ቘ",
      "GU": "ቚ"
    },
    "atbash": null
  },
  "serif": {
    "className": "font-noto-ethiopic-serif",
    "letters": {
      "A": "ሀ",
      "B": "ሁ",
      "C": "ሂ",
      "D": "ሃ",
      "E": "ሄ",
      "F": "ህ",
      "G": "ሆ",
      "H": "ሇ",
      "I": "ለ",
      "J": "ሉ",
      "K": "ሊ",
      "L": "ላ",
      "M": "ሌ",
      "N": "ል",
      "O": "ሎ",
      "P": "ሏ",
      "Q": "ሐ",
      "R": "ሑ",
      "S": "ሒ",
      "T": "ሓ",
      "U": "ሔ",
      "V": "ሕ",
      "W": "ሖ",
      "X": "ሗ",
      "Y": "መ",
      "Z": "ሙ"
    },
    "digits": {
      "0": "፻",
      "1": "፩",
      "2": "፪",
      "3": "፫",
      "4": "፬",
      "5": "፭",
      "6": "፮",
      "7": "፯",
      "8": "፰",
      "9": "፱"
    },
    "digraphs": {
      "CH": "ሚ",
      "SH": "ማ",
      "TH": "ሜ",
      "KH": "ም",
      "GH": "ሞ",
      "PH": "ሟ",
      "OU": "ሠ",
      "AN": "ሡ",
      "ON": "ሢ",
      "QU": "ሣ"
    },
    "cv": {
      "KA": "ሚ",
      "KE": "ማ",
      "KI": "ሜ",
      "KO": "ም",
      "KU": "ሞ",
      "MA": "ሟ",
      "ME": "ሠ",
      "MI": "ሡ",
      "MO": "ሢ",
      "MU": "ሣ",
      "NA": "ሤ",
      "NE": "ሥ",
      "NI": "ሦ",
      "NO": "ሧ",
      "NU": "ረ",
      "PA": "ሩ",
      "PE": "ሪ",
      "PI": "ራ",
      "PO": "ሬ",
      "PU": "ር",
      "RA": "ሮ",
      "RE": "ሯ",
      "RI": "ሰ",
      "RO": "ሱ",
      "RU": "ሲ",
      "SA": "ሳ",
      "SE": "ሴ",
      "SI": "ስ",
      "SO": "ሶ",
      "SU": "ሷ",
      "TA": "ሸ",
      "TE": "ሹ",
      "TI": "ሺ",
      "TO": "ሻ",
      "TU": "ሼ",
      "WA": "ሽ",
      "WE": "ሾ",
      "WI": "ሿ",
      "WO": "ቀ",
      "WU": "ቁ",
      "LA": "ቂ",
      "LE": "ቃ",
      "LI": "ቄ",
      "LO": "ቅ",
      "LU": "ቆ",
      "DA": "ቇ",
      "DE": "ቈ",
      "DI": "ቊ",
      "DO": "ቋ",
      "DU": "ቌ",
      "BA": "ቍ",
      "BE": "ቐ",
      "BI": "ቑ",
      "BO": "ቒ",
      "BU": "ቓ",
      "GA": "ቔ",
      "GE": "ቕ",
      "GI": "ቖ",
      "GO": "ቘ",
      "GU": "ቚ"
    },
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "sans";




function invertTable(rec: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (!out[v]) out[v] = k;
  }
  return out;
}

function getVariantKey(options: GeneratedCipherOptions = {}): string {
  const raw = String(options["ethiopicFont"] ?? DEFAULT_VARIANT_KEY);
  return VARIANTS[raw] ? raw : DEFAULT_VARIANT_KEY;
}

export const SETTINGS: ModuleSettingField[] = [
  {
    key: 'mappingMode',
    label: 'Mode de codage',
    type: 'select',
    defaultValue: "syllabic",
    options: [
      {
            "value": "reversible",
            "label": "Réversible 1:1 (A–Z)"
      },
      {
            "value": "syllabic",
            "label": "Syllabaire authentique (CV + 1:1)"
      }
],
  },
  {
    key: "ethiopicFont",
    label: 'Variante / Police',
    type: 'select',
    defaultValue: "sans",
    renderAsFontPicker: true,
    options: [
      {
        value: "sans",
        label: "Noto Sans Ethiopic (Linéaire)",
        fontClass: "font-noto-ethiopic-sans",
        previewText: "ሒሂሎሔሓ",
        previewNote: "Noto SansEthiopic",
      },
      {
        value: "serif",
        label: "Noto Serif Ethiopic (Calligraphique)",
        fontClass: "font-noto-ethiopic-serif",
        previewText: "ሒሂሎሔሓ",
        previewNote: "Noto SerifEthiopic",
      },
    ],
  },
];



function replaceLongestTokens(input: string, dict: Record<string, string>): string {
  const tokens = Object.entries(dict).sort((a, b) => b[0].length - a[0].length);
  let out = '';
  let i = 0;
  while (i < input.length) {
    const slice = input.slice(i);
    let hit: [string, string] | null = null;
    for (const entry of tokens) {
      if (slice.startsWith(entry[0])) {
        hit = entry;
        break;
      }
    }
    if (hit) {
      out += hit[1];
      i += hit[0].length;
    } else {
      const cpLen = (input.codePointAt(i) ?? 0) > 0xffff ? 2 : 1;
      out += input.slice(i, i + cpLen);
      i += cpLen;
    }
  }
  return out;
}

export function encode(text: string, options: GeneratedCipherOptions = {}): string {
  if (options.decode) return decode(text, options);
  const v = VARIANTS[getVariantKey(options)];
  const mode: MappingMode = (options.mappingMode ?? "syllabic") as MappingMode;
  const clean = normalizeAccents(text).toUpperCase();

  

  let out = '';
  for (let i = 0; i < clean.length; i++) {
    
    if (mode === 'syllabic' && i + 1 < clean.length) {
      const pair = clean.slice(i, i + 2);
      if (v.cv[pair]) {
        out += v.cv[pair];
        i++;
        continue;
      }
    }
    
    const ch = clean[i];
    
    if (v.letters[ch]) {
      out += v.letters[ch];
      continue;
    }
    if (v.digits && v.digits[ch]) {
      out += v.digits[ch];
      continue;
    }
    
    
    out += ch;
  }
  return out;
}

export function decode(text: string, options: GeneratedCipherOptions = {}): string {
  const mode: MappingMode = (options.mappingMode ?? "syllabic") as MappingMode;
  const active = VARIANTS[getVariantKey(options)];
  const mergedLetters: Record<string, string> = {};
  for (const variant of Object.values(VARIANTS)) {
    Object.assign(mergedLetters, invertTable(variant.letters));
    if (variant.digits) Object.assign(mergedLetters, invertTable(variant.digits));
  }
  Object.assign(mergedLetters, invertTable(active.letters));
  if (active.digits) Object.assign(mergedLetters, invertTable(active.digits));
  

  
  if (mode === 'syllabic') {
    const revCv = invertTable(active.cv);
    return replaceLongestTokens(text, { ...mergedLetters, ...revCv });
  }
  
  
  return replaceLongestTokens(text, mergedLetters);
}

export function getFontClass(options: GeneratedCipherOptions = {}): string {
  return VARIANTS[getVariantKey(options)].className;
}

export function getAnnexeData(options: GeneratedCipherOptions = {}) {
  const v = VARIANTS[getVariantKey(options)];
  const mode: MappingMode = (options.mappingMode ?? "syllabic") as MappingMode;
  const valueClass = v.className;

  const activeLetterMap =
      v.letters;

  const pairs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((ch) => ({
    key: ch,
    value: activeLetterMap[ch] ?? ch,
    valueClass,
  }));

  const digitsPairs = v.digits
    ? '0123456789'.split('').map((d) => ({ key: d, value: v.digits![d], valueClass }))
    : undefined;

  const extraGroups: Array<{ label: string; pairs: Array<{ key: string; value: string; valueClass?: string }> }> = [];
  if (mode === 'syllabic' && Object.keys(v.cv).length > 0) {
    extraGroups.push({
      label: 'Syllabes (CV)',
      pairs: Object.entries(v.cv).slice(0, 36).map(([k, val]) => ({ key: k, value: val, valueClass })),
    });
  }
  

  return {
    title: "Éthiopien / Guèze (Sans & Serif)",
    subtitle: "2 polices regroupées (Sans & Serif), syllabaire fidel CV (ሀ–፼) & chiffres ፩–፱",
    explanation: "Abugida millénaire du royaume d’Aksoum et de l’Éthiopie (Guèze, Amharique), regroupant Sans & Serif avec modes syllabaire CV et réversible 1:1 + chiffres éthiopiens.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "ethiopic",
  name: "Écriture Guèze / Éthiopienne",
  capability: "alphanumeric",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
