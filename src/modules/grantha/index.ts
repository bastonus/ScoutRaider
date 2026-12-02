import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MappingMode = "reversible" | "phonetic";

export interface GeneratedCipherOptions {
  mappingMode?: MappingMode;
  granthaFont?: string;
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
    "className": "font-noto-grantha-sans",
    "letters": {
      "A": "𑌅",
      "B": "𑌆",
      "C": "𑌇",
      "D": "𑌈",
      "E": "𑌉",
      "F": "𑌊",
      "G": "𑌋",
      "H": "𑌌",
      "I": "𑌏",
      "J": "𑌐",
      "K": "𑌓",
      "L": "𑌔",
      "M": "𑌕",
      "N": "𑌖",
      "O": "𑌗",
      "P": "𑌘",
      "Q": "𑌙",
      "R": "𑌚",
      "S": "𑌛",
      "T": "𑌜",
      "U": "𑌝",
      "V": "𑌞",
      "W": "𑌟",
      "X": "𑌠",
      "Y": "𑌡",
      "Z": "𑌢"
    },
    "digits": null,
    "digraphs": {
      "CH": "𑌣",
      "SH": "𑌤",
      "TH": "𑌥",
      "KH": "𑌦",
      "GH": "𑌧",
      "PH": "𑌨",
      "OU": "𑌪",
      "AN": "𑌫",
      "ON": "𑌬",
      "QU": "𑌭"
    },
    "cv": {},
    "atbash": null
  },
  "serif": {
    "className": "font-noto-grantha-serif",
    "letters": {
      "A": "𑌅",
      "B": "𑌆",
      "C": "𑌇",
      "D": "𑌈",
      "E": "𑌉",
      "F": "𑌊",
      "G": "𑌋",
      "H": "𑌌",
      "I": "𑌏",
      "J": "𑌐",
      "K": "𑌓",
      "L": "𑌔",
      "M": "𑌕",
      "N": "𑌖",
      "O": "𑌗",
      "P": "𑌘",
      "Q": "𑌙",
      "R": "𑌚",
      "S": "𑌛",
      "T": "𑌜",
      "U": "𑌝",
      "V": "𑌞",
      "W": "𑌟",
      "X": "𑌠",
      "Y": "𑌡",
      "Z": "𑌢"
    },
    "digits": null,
    "digraphs": {
      "CH": "𑌣",
      "SH": "𑌤",
      "TH": "𑌥",
      "KH": "𑌦",
      "GH": "𑌧",
      "PH": "𑌨",
      "OU": "𑌪",
      "AN": "𑌫",
      "ON": "𑌬",
      "QU": "𑌭"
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
  const raw = String(options["granthaFont"] ?? DEFAULT_VARIANT_KEY);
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
    key: "granthaFont",
    label: 'Variante / Police',
    type: 'select',
    defaultValue: "sans",
    renderAsFontPicker: true,
    options: [
      {
        value: "sans",
        label: "Noto Sans Grantha",
        fontClass: "font-noto-grantha-sans",
        previewText: "𑌛𑌇𑌗𑌝𑌜",
        previewNote: "Noto SansGrantha",
      },
      {
        value: "serif",
        label: "Noto Serif Grantha",
        fontClass: "font-noto-grantha-serif",
        previewText: "𑌛𑌇𑌗𑌝𑌜",
        previewNote: "Noto SerifGrantha",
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
    title: "Grantha (Sans & Serif)",
    subtitle: "2 polices regroupées (Sans & Serif) de l’écriture sacrée de l’Inde du Sud (𑌅–𑍴)",
    explanation: "Écriture historique d’Inde du Sud destinée au sanskrit et aux textes védiques sur feuilles de palmier.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "grantha",
  name: "Écriture Grantha (Sans & Serif)",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
