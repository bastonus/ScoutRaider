import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MappingMode = "reversible" | "phonetic";

export interface GeneratedCipherOptions {
  mappingMode?: MappingMode;
  khojkiFont?: string;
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
    "className": "font-noto-khojki-sans",
    "letters": {
      "A": "𑈀",
      "B": "𑈁",
      "C": "𑈂",
      "D": "𑈃",
      "E": "𑈄",
      "F": "𑈅",
      "G": "𑈆",
      "H": "𑈇",
      "I": "𑈈",
      "J": "𑈉",
      "K": "𑈊",
      "L": "𑈋",
      "M": "𑈌",
      "N": "𑈍",
      "O": "𑈎",
      "P": "𑈏",
      "Q": "𑈐",
      "R": "𑈑",
      "S": "𑈓",
      "T": "𑈔",
      "U": "𑈕",
      "V": "𑈖",
      "W": "𑈗",
      "X": "𑈘",
      "Y": "𑈙",
      "Z": "𑈚"
    },
    "digits": null,
    "digraphs": {
      "CH": "𑈛",
      "SH": "𑈜",
      "TH": "𑈝",
      "KH": "𑈞",
      "GH": "𑈟",
      "PH": "𑈠",
      "OU": "𑈡",
      "AN": "𑈢",
      "ON": "𑈣",
      "QU": "𑈤"
    },
    "cv": {},
    "atbash": null
  },
  "serif": {
    "className": "font-noto-khojki-serif",
    "letters": {
      "A": "𑈀",
      "B": "𑈁",
      "C": "𑈂",
      "D": "𑈃",
      "E": "𑈄",
      "F": "𑈅",
      "G": "𑈆",
      "H": "𑈇",
      "I": "𑈈",
      "J": "𑈉",
      "K": "𑈊",
      "L": "𑈋",
      "M": "𑈌",
      "N": "𑈍",
      "O": "𑈎",
      "P": "𑈏",
      "Q": "𑈐",
      "R": "𑈑",
      "S": "𑈓",
      "T": "𑈔",
      "U": "𑈕",
      "V": "𑈖",
      "W": "𑈗",
      "X": "𑈘",
      "Y": "𑈙",
      "Z": "𑈚"
    },
    "digits": null,
    "digraphs": {
      "CH": "𑈛",
      "SH": "𑈜",
      "TH": "𑈝",
      "KH": "𑈞",
      "GH": "𑈟",
      "PH": "𑈠",
      "OU": "𑈡",
      "AN": "𑈢",
      "ON": "𑈣",
      "QU": "𑈤"
    },
    "cv": {},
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
  const raw = String(options["khojkiFont"] ?? DEFAULT_VARIANT_KEY);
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
    key: "khojkiFont",
    label: 'Variante / Police',
    type: 'select',
    defaultValue: "sans",
    renderAsFontPicker: true,
    options: [
      {
        value: "sans",
        label: "Noto Sans Khojki",
        fontClass: "font-noto-khojki-sans",
        previewText: "𑈓𑈂𑈎𑈕𑈔",
        previewNote: "Noto SansKhojki",
      },
      {
        value: "serif",
        label: "Noto Serif Khojki",
        fontClass: "font-noto-khojki-serif",
        previewText: "𑈓𑈂𑈎𑈕𑈔",
        previewNote: "Noto SerifKhojki",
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
    title: "Khojki (Sans & Serif)",
    subtitle: "2 polices regroupées (Sans & Serif) de l’écriture commerciale du Sind (𑈀–𑈾)",
    explanation: "Écriture secrète et commerciale historique de la communauté Khoja du Sind et du Gujarat.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "khojki",
  name: "Écriture Khojki (Sans & Serif)",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
