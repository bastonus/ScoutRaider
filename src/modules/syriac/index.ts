import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MappingMode = "reversible" | "phonetic";

export interface GeneratedCipherOptions {
  mappingMode?: MappingMode;
  syriacFont?: string;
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
  "estrangelo": {
    "className": "font-noto-syriac-estrangelo",
    "letters": {
      "A": "ܐ",
      "B": "ܒ",
      "C": "ܓ",
      "D": "ܔ",
      "E": "ܕ",
      "F": "ܖ",
      "G": "ܗ",
      "H": "ܘ",
      "I": "ܙ",
      "J": "ܚ",
      "K": "ܛ",
      "L": "ܜ",
      "M": "ܝ",
      "N": "ܞ",
      "O": "ܟ",
      "P": "ܠ",
      "Q": "ܡ",
      "R": "ܢ",
      "S": "ܣ",
      "T": "ܤ",
      "U": "ܥ",
      "V": "ܦ",
      "W": "ܧ",
      "X": "ܨ",
      "Y": "ܩ",
      "Z": "ܪ"
    },
    "digits": null,
    "digraphs": {
      "CH": "ܫ",
      "SH": "ܬ",
      "TH": "ܭ",
      "KH": "ܮ",
      "GH": "ܯ"
    },
    "cv": {},
    "atbash": null
  },
  "eastern": {
    "className": "font-noto-syriac-eastern",
    "letters": {
      "A": "ܐ",
      "B": "ܒ",
      "C": "ܓ",
      "D": "ܔ",
      "E": "ܕ",
      "F": "ܖ",
      "G": "ܗ",
      "H": "ܘ",
      "I": "ܙ",
      "J": "ܚ",
      "K": "ܛ",
      "L": "ܜ",
      "M": "ܝ",
      "N": "ܞ",
      "O": "ܟ",
      "P": "ܠ",
      "Q": "ܡ",
      "R": "ܢ",
      "S": "ܣ",
      "T": "ܤ",
      "U": "ܥ",
      "V": "ܦ",
      "W": "ܧ",
      "X": "ܨ",
      "Y": "ܩ",
      "Z": "ܪ"
    },
    "digits": null,
    "digraphs": {
      "CH": "ܫ",
      "SH": "ܬ",
      "TH": "ܭ",
      "KH": "ܮ",
      "GH": "ܯ"
    },
    "cv": {},
    "atbash": null
  },
  "western": {
    "className": "font-noto-syriac-western",
    "letters": {
      "A": "ܐ",
      "B": "ܒ",
      "C": "ܓ",
      "D": "ܔ",
      "E": "ܕ",
      "F": "ܖ",
      "G": "ܗ",
      "H": "ܘ",
      "I": "ܙ",
      "J": "ܚ",
      "K": "ܛ",
      "L": "ܜ",
      "M": "ܝ",
      "N": "ܞ",
      "O": "ܟ",
      "P": "ܠ",
      "Q": "ܡ",
      "R": "ܢ",
      "S": "ܣ",
      "T": "ܤ",
      "U": "ܥ",
      "V": "ܦ",
      "W": "ܧ",
      "X": "ܨ",
      "Y": "ܩ",
      "Z": "ܪ"
    },
    "digits": null,
    "digraphs": {
      "CH": "ܫ",
      "SH": "ܬ",
      "TH": "ܭ",
      "KH": "ܮ",
      "GH": "ܯ"
    },
    "cv": {},
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "estrangelo";




function invertTable(rec: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (!out[v]) out[v] = k;
  }
  return out;
}

function getVariantKey(options: GeneratedCipherOptions = {}): string {
  const raw = String(options["syriacFont"] ?? DEFAULT_VARIANT_KEY);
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
    key: "syriacFont",
    label: 'Variante / Police',
    type: 'select',
    defaultValue: "estrangelo",
    renderAsFontPicker: true,
    options: [
      {
        value: "estrangelo",
        label: "Syriaque Estrangelo (Classique)",
        fontClass: "font-noto-syriac-estrangelo",
        previewText: "ܣܓܟܥܤ",
        previewNote: "Noto SansSyriac",
      },
      {
        value: "eastern",
        label: "Syriaque Oriental (Madnhaya)",
        fontClass: "font-noto-syriac-eastern",
        previewText: "ܣܓܟܥܤ",
        previewNote: "Noto SansSyriacEastern",
      },
      {
        value: "western",
        label: "Syriaque Occidental (Serto)",
        fontClass: "font-noto-syriac-western",
        previewText: "ܣܓܟܥܤ",
        previewNote: "Noto SansSyriacWestern",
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
    title: "Alphabet Syriaque",
    subtitle: "3 calligraphies syriaques regroupées (Estrangelo, Oriental, Serto)",
    explanation: "Écriture sémitique historique de la Route de la Soie et du Levant, regroupant les 3 grandes traditions calligraphiques : Estrangelo, Oriental (Madnhaya) et Occidental (Serto).",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "syriac",
  name: "Alphabet Syriaque (Estrangelo / Oriental / Occidental)",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
