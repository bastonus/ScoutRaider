import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MappingMode = "syllabic" | "reversible";

export interface GeneratedCipherOptions {
  mappingMode?: MappingMode;
  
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
  "noto_mende": {
    "className": "font-noto-mende-kikakui-noto-mende",
    "letters": {
      "A": "𞠀",
      "B": "𞠁",
      "C": "𞠂",
      "D": "𞠃",
      "E": "𞠄",
      "F": "𞠅",
      "G": "𞠆",
      "H": "𞠇",
      "I": "𞠈",
      "J": "𞠉",
      "K": "𞠊",
      "L": "𞠋",
      "M": "𞠌",
      "N": "𞠍",
      "O": "𞠎",
      "P": "𞠏",
      "Q": "𞠐",
      "R": "𞠑",
      "S": "𞠒",
      "T": "𞠓",
      "U": "𞠔",
      "V": "𞠕",
      "W": "𞠖",
      "X": "𞠗",
      "Y": "𞠘",
      "Z": "𞠙"
    },
    "digits": {
      "0": "𞣄",
      "1": "𞣇",
      "2": "𞣈",
      "3": "𞣉",
      "4": "𞣊",
      "5": "𞣋",
      "6": "𞣌",
      "7": "𞣍",
      "8": "𞣎",
      "9": "𞣏"
    },
    "digraphs": {
      "CH": "𞠚",
      "SH": "𞠛",
      "TH": "𞠜",
      "KH": "𞠝",
      "GH": "𞠞",
      "PH": "𞠟",
      "OU": "𞠠",
      "AN": "𞠡",
      "ON": "𞠢",
      "QU": "𞠣"
    },
    "cv": {
      "KA": "𞠚",
      "KE": "𞠛",
      "KI": "𞠜",
      "KO": "𞠝",
      "KU": "𞠞",
      "MA": "𞠟",
      "ME": "𞠠",
      "MI": "𞠡",
      "MO": "𞠢",
      "MU": "𞠣",
      "NA": "𞠤",
      "NE": "𞠥",
      "NI": "𞠦",
      "NO": "𞠧",
      "NU": "𞠨",
      "PA": "𞠩",
      "PE": "𞠪",
      "PI": "𞠫",
      "PO": "𞠬",
      "PU": "𞠭",
      "RA": "𞠮",
      "RE": "𞠯",
      "RI": "𞠰",
      "RO": "𞠱",
      "RU": "𞠲",
      "SA": "𞠳",
      "SE": "𞠴",
      "SI": "𞠵",
      "SO": "𞠶",
      "SU": "𞠷",
      "TA": "𞠸",
      "TE": "𞠹",
      "TI": "𞠺",
      "TO": "𞠻",
      "TU": "𞠼",
      "WA": "𞠽",
      "WE": "𞠾",
      "WI": "𞠿",
      "WO": "𞡀",
      "WU": "𞡁",
      "LA": "𞡂",
      "LE": "𞡃",
      "LI": "𞡄",
      "LO": "𞡅",
      "LU": "𞡆",
      "DA": "𞡇",
      "DE": "𞡈",
      "DI": "𞡉",
      "DO": "𞡊",
      "DU": "𞡋",
      "BA": "𞡌",
      "BE": "𞡍",
      "BI": "𞡎",
      "BO": "𞡏",
      "BU": "𞡐",
      "GA": "𞡑",
      "GE": "𞡒",
      "GI": "𞡓",
      "GO": "𞡔",
      "GU": "𞡕"
    },
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "noto_mende";




function invertTable(rec: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (!out[v]) out[v] = k;
  }
  return out;
}

function getVariantKey(options: GeneratedCipherOptions = {}): string {
  const raw = DEFAULT_VARIANT_KEY;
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
    title: "Mendé Kikakui (Sierra Leone)",
    subtitle: "Syllabaire de Kisimi Kamara (𞠀–𞣏) & chiffres 𞣇–𞣏",
    explanation: "Écriture mystérieuse de 195 syllabogrammes révélée en rêve à Kisimi Kamara en 1921 en Sierra Leone.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "mende_kikakui",
  name: "Syllabaire Mendé Kikakui",
  capability: "alphanumeric",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
