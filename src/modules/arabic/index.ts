import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MappingMode = "reversible" | "phonetic";

export interface GeneratedCipherOptions {
  mappingMode?: MappingMode;
  arabicFont?: string;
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
  "kufi": {
    "className": "font-noto-arabic-kufi",
    "letters": {
      "A": "ء",
      "B": "آ",
      "C": "أ",
      "D": "ؤ",
      "E": "إ",
      "F": "ئ",
      "G": "ا",
      "H": "ب",
      "I": "ة",
      "J": "ت",
      "K": "ث",
      "L": "ج",
      "M": "ح",
      "N": "خ",
      "O": "د",
      "P": "ذ",
      "Q": "ر",
      "R": "ز",
      "S": "س",
      "T": "ش",
      "U": "ص",
      "V": "ض",
      "W": "ط",
      "X": "ظ",
      "Y": "ع",
      "Z": "غ"
    },
    "digits": {
      "0": "٠",
      "1": "١",
      "2": "٢",
      "3": "٣",
      "4": "٤",
      "5": "٥",
      "6": "٦",
      "7": "٧",
      "8": "٨",
      "9": "٩"
    },
    "digraphs": {
      "CH": "ػ",
      "SH": "ؼ",
      "TH": "ؽ",
      "KH": "ؾ",
      "GH": "ؿ",
      "PH": "ف",
      "OU": "ق",
      "AN": "ك",
      "ON": "ل",
      "QU": "م"
    },
    "cv": {},
    "atbash": null
  },
  "naskh": {
    "className": "font-noto-arabic-naskh",
    "letters": {
      "A": "ء",
      "B": "آ",
      "C": "أ",
      "D": "ؤ",
      "E": "إ",
      "F": "ئ",
      "G": "ا",
      "H": "ب",
      "I": "ة",
      "J": "ت",
      "K": "ث",
      "L": "ج",
      "M": "ح",
      "N": "خ",
      "O": "د",
      "P": "ذ",
      "Q": "ر",
      "R": "ز",
      "S": "س",
      "T": "ش",
      "U": "ص",
      "V": "ض",
      "W": "ط",
      "X": "ظ",
      "Y": "ع",
      "Z": "غ"
    },
    "digits": {
      "0": "٠",
      "1": "١",
      "2": "٢",
      "3": "٣",
      "4": "٤",
      "5": "٥",
      "6": "٦",
      "7": "٧",
      "8": "٨",
      "9": "٩"
    },
    "digraphs": {
      "CH": "ػ",
      "SH": "ؼ",
      "TH": "ؽ",
      "KH": "ؾ",
      "GH": "ؿ",
      "PH": "ف",
      "OU": "ق",
      "AN": "ك",
      "ON": "ل",
      "QU": "م"
    },
    "cv": {},
    "atbash": null
  },
  "sans": {
    "className": "font-noto-arabic-sans",
    "letters": {
      "A": "ء",
      "B": "آ",
      "C": "أ",
      "D": "ؤ",
      "E": "إ",
      "F": "ئ",
      "G": "ا",
      "H": "ب",
      "I": "ة",
      "J": "ت",
      "K": "ث",
      "L": "ج",
      "M": "ح",
      "N": "خ",
      "O": "د",
      "P": "ذ",
      "Q": "ر",
      "R": "ز",
      "S": "س",
      "T": "ش",
      "U": "ص",
      "V": "ض",
      "W": "ط",
      "X": "ظ",
      "Y": "ع",
      "Z": "غ"
    },
    "digits": {
      "0": "٠",
      "1": "١",
      "2": "٢",
      "3": "٣",
      "4": "٤",
      "5": "٥",
      "6": "٦",
      "7": "٧",
      "8": "٨",
      "9": "٩"
    },
    "digraphs": {
      "CH": "ػ",
      "SH": "ؼ",
      "TH": "ؽ",
      "KH": "ؾ",
      "GH": "ؿ",
      "PH": "ف",
      "OU": "ق",
      "AN": "ك",
      "ON": "ل",
      "QU": "م"
    },
    "cv": {},
    "atbash": null
  },
  "nastaliq": {
    "className": "font-noto-arabic-nastaliq",
    "letters": {
      "A": "ء",
      "B": "آ",
      "C": "أ",
      "D": "ؤ",
      "E": "إ",
      "F": "ئ",
      "G": "ا",
      "H": "ب",
      "I": "ة",
      "J": "ت",
      "K": "ث",
      "L": "ج",
      "M": "ح",
      "N": "خ",
      "O": "د",
      "P": "ذ",
      "Q": "ر",
      "R": "ز",
      "S": "س",
      "T": "ش",
      "U": "ص",
      "V": "ض",
      "W": "ط",
      "X": "ظ",
      "Y": "ع",
      "Z": "غ"
    },
    "digits": {
      "0": "٠",
      "1": "١",
      "2": "٢",
      "3": "٣",
      "4": "٤",
      "5": "٥",
      "6": "٦",
      "7": "٧",
      "8": "٨",
      "9": "٩"
    },
    "digraphs": {
      "CH": "ػ",
      "SH": "ؼ",
      "TH": "ؽ",
      "KH": "ؾ",
      "GH": "ؿ",
      "PH": "ف",
      "OU": "ق",
      "AN": "ك",
      "ON": "ل",
      "QU": "م"
    },
    "cv": {},
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "kufi";




function invertTable(rec: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (!out[v]) out[v] = k;
  }
  return out;
}

function getVariantKey(options: GeneratedCipherOptions = {}): string {
  const raw = String(options["arabicFont"] ?? DEFAULT_VARIANT_KEY);
  return VARIANTS[raw] ? raw : DEFAULT_VARIANT_KEY;
}

export const SETTINGS: ModuleSettingField[] = [
  {
    key: 'mappingMode',
    label: 'Mode de codage',
    type: 'select',
    defaultValue: "reversible",
    options: [
      {
            "value": "reversible",
            "label": "Réversible 1:1 (A–Z)"
      },
      {
            "value": "phonetic",
            "label": "Phonétique (digrammes CH/SH/TH/KH/OU)"
      }
],
  },
  {
    key: "arabicFont",
    label: 'Variante / Police',
    type: 'select',
    defaultValue: "kufi",
    renderAsFontPicker: true,
    options: [
      {
        value: "kufi",
        label: "Noto Kufi Arabic (Koufique géométrique)",
        fontClass: "font-noto-arabic-kufi",
        previewText: "سأدصش",
        previewNote: "Noto KufiArabic",
      },
      {
        value: "naskh",
        label: "Noto Naskh Arabic (Calligraphie Naskh)",
        fontClass: "font-noto-arabic-naskh",
        previewText: "سأدصش",
        previewNote: "Noto NaskhArabic",
      },
      {
        value: "sans",
        label: "Noto Sans Arabic (Linéaire)",
        fontClass: "font-noto-arabic-sans",
        previewText: "سأدصش",
        previewNote: "Noto SansArabic",
      },
      {
        value: "nastaliq",
        label: "Noto Nastaliq Urdu (Persan / Nastaliq)",
        fontClass: "font-noto-arabic-nastaliq",
        previewText: "سأدصش",
        previewNote: "Noto NastaliqUrdu",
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
  const mode: MappingMode = (options.mappingMode ?? "reversible") as MappingMode;
  const clean = normalizeAccents(text).toUpperCase();

  

  let out = '';
  for (let i = 0; i < clean.length; i++) {
    
    
    if (mode === 'phonetic' && i + 1 < clean.length) {
      const pair = clean.slice(i, i + 2);
      if (v.digraphs[pair]) {
        out += v.digraphs[pair];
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
  const mode: MappingMode = (options.mappingMode ?? "reversible") as MappingMode;
  const active = VARIANTS[getVariantKey(options)];
  const mergedLetters: Record<string, string> = {};
  for (const variant of Object.values(VARIANTS)) {
    Object.assign(mergedLetters, invertTable(variant.letters));
    if (variant.digits) Object.assign(mergedLetters, invertTable(variant.digits));
  }
  Object.assign(mergedLetters, invertTable(active.letters));
  if (active.digits) Object.assign(mergedLetters, invertTable(active.digits));
  

  
  
  if (mode === 'phonetic') {
    return replaceLongestTokens(text, { ...mergedLetters, ...invertTable(active.digraphs) });
  }
  
  return replaceLongestTokens(text, mergedLetters);
}

export function getFontClass(options: GeneratedCipherOptions = {}): string {
  return VARIANTS[getVariantKey(options)].className;
}

export function getAnnexeData(options: GeneratedCipherOptions = {}) {
  const v = VARIANTS[getVariantKey(options)];
  const mode: MappingMode = (options.mappingMode ?? "reversible") as MappingMode;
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
  
  if (mode === 'phonetic' && Object.keys(v.digraphs).length > 0) {
    extraGroups.push({
      label: 'Digrammes phonétiques',
      pairs: Object.entries(v.digraphs).map(([k, val]) => ({ key: k, value: val, valueClass })),
    });
  }

  return {
    title: "Calligraphies Arabes",
    subtitle: "4 styles regroupés (Kufi géométrique, Naskh, Sans, Nastaliq Urdu) + chiffres ا–ي / ٠–٩",
    explanation: "Regroupe les grandes familles calligraphiques arabes de Monotype/Noto : Koufique géométrique (architecture et monnaies), Naskh manuscrit, Sans moderne et Nastaliq persan-ourdou.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "arabic",
  name: "Calligraphies Arabes (Kufi / Naskh / Nastaliq)",
  capability: "alphanumeric",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
