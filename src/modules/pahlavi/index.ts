import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MappingMode = "reversible" | "phonetic";

export interface GeneratedCipherOptions {
  mappingMode?: MappingMode;
  pahlaviFont?: string;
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
  "inscriptional_pahlavi": {
    "className": "font-noto-pahlavi-inscriptional-pahlavi",
    "letters": {
      "A": "𐭠",
      "B": "𐭡",
      "C": "𐭢",
      "D": "𐭣",
      "E": "𐭤",
      "F": "𐭥",
      "G": "𐭦",
      "H": "𐭧",
      "I": "𐭨",
      "J": "𐭩",
      "K": "𐭪",
      "L": "𐭫",
      "M": "𐭬",
      "N": "𐭭",
      "O": "𐭮",
      "P": "𐭯",
      "Q": "𐭰",
      "R": "𐭱",
      "S": "𐭲",
      "T": "𐭸",
      "U": "𐭹",
      "V": "𐭺",
      "W": "𐭻",
      "X": "𐭼",
      "Y": "𐭽",
      "Z": "𐭾"
    },
    "digits": null,
    "digraphs": {},
    "cv": {},
    "atbash": null
  },
  "psalter_pahlavi": {
    "className": "font-noto-pahlavi-psalter-pahlavi",
    "letters": {
      "A": "𐮀",
      "B": "𐮁",
      "C": "𐮂",
      "D": "𐮃",
      "E": "𐮄",
      "F": "𐮅",
      "G": "𐮆",
      "H": "𐮇",
      "I": "𐮈",
      "J": "𐮉",
      "K": "𐮊",
      "L": "𐮋",
      "M": "𐮌",
      "N": "𐮍",
      "O": "𐮎",
      "P": "𐮏",
      "Q": "𐮐",
      "R": "𐮑",
      "S": "𐮩",
      "T": "𐮪",
      "U": "𐮫",
      "V": "𐮬",
      "W": "𐮭",
      "X": "𐮮",
      "Y": "𐮯",
      "Z": "𐮙"
    },
    "digits": null,
    "digraphs": {},
    "cv": {},
    "atbash": null
  },
  "parthian": {
    "className": "font-noto-pahlavi-parthian",
    "letters": {
      "A": "𐭀",
      "B": "𐭁",
      "C": "𐭂",
      "D": "𐭃",
      "E": "𐭄",
      "F": "𐭅",
      "G": "𐭆",
      "H": "𐭇",
      "I": "𐭈",
      "J": "𐭉",
      "K": "𐭊",
      "L": "𐭋",
      "M": "𐭌",
      "N": "𐭍",
      "O": "𐭎",
      "P": "𐭏",
      "Q": "𐭐",
      "R": "𐭑",
      "S": "𐭒",
      "T": "𐭓",
      "U": "𐭔",
      "V": "𐭕",
      "W": "𐭘",
      "X": "𐭙",
      "Y": "𐭚",
      "Z": "𐭛"
    },
    "digits": null,
    "digraphs": {},
    "cv": {},
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "inscriptional_pahlavi";




function invertTable(rec: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (!out[v]) out[v] = k;
  }
  return out;
}

function getVariantKey(options: GeneratedCipherOptions = {}): string {
  const raw = String(options["pahlaviFont"] ?? DEFAULT_VARIANT_KEY);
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
    key: "pahlaviFont",
    label: 'Variante / Police',
    type: 'select',
    defaultValue: "inscriptional_pahlavi",
    renderAsFontPicker: true,
    options: [
      {
        value: "inscriptional_pahlavi",
        label: "Pahlavi des inscriptions (𐭠–𐭿)",
        fontClass: "font-noto-pahlavi-inscriptional-pahlavi",
        previewText: "𐭲𐭢𐭮𐭹𐭸",
        previewNote: "Noto SansInscriptionalPahlavi",
      },
      {
        value: "psalter_pahlavi",
        label: "Pahlavi du Psautier (𐮀–𐮯)",
        fontClass: "font-noto-pahlavi-psalter-pahlavi",
        previewText: "𐮩𐮂𐮎𐮫𐮪",
        previewNote: "Noto SansPsalterPahlavi",
      },
      {
        value: "parthian",
        label: "Parthe impérial (𐭀–𐭟)",
        fontClass: "font-noto-pahlavi-parthian",
        previewText: "𐭒𐭂𐭎𐭔𐭓",
        previewNote: "Noto SansInscriptionalParthian",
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
    title: "Pahlavi & Parthe",
    subtitle: "3 écritures sassanides regroupées (Pahlavi monumental, Psautier, Parthe)",
    explanation: "Famille complète des écritures moyen-perses et parthes d’époque arsacide et sassanide (inscriptions royales et manuscrits du Psautier).",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "pahlavi",
  name: "Écritures Pahlavi & Parthe",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
