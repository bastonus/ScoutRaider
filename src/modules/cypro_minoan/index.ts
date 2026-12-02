import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MappingMode = "reversible" | "syllabic";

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
  "noto_cypro_minoan": {
    "className": "font-noto-cypro-minoan-noto-cypro-minoan",
    "letters": {
      "A": "𒾐",
      "B": "𒾑",
      "C": "𒾒",
      "D": "𒾓",
      "E": "𒾔",
      "F": "𒾕",
      "G": "𒾖",
      "H": "𒾗",
      "I": "𒾘",
      "J": "𒾙",
      "K": "𒾚",
      "L": "𒾛",
      "M": "𒾜",
      "N": "𒾝",
      "O": "𒾞",
      "P": "𒾟",
      "Q": "𒾠",
      "R": "𒾡",
      "S": "𒾢",
      "T": "𒾣",
      "U": "𒾤",
      "V": "𒾥",
      "W": "𒾦",
      "X": "𒾧",
      "Y": "𒾨",
      "Z": "𒾩"
    },
    "digits": null,
    "digraphs": {
      "CH": "𒾪",
      "SH": "𒾫",
      "TH": "𒾬",
      "KH": "𒾭",
      "GH": "𒾮",
      "PH": "𒾯",
      "OU": "𒾰",
      "AN": "𒾱",
      "ON": "𒾲",
      "QU": "𒾳"
    },
    "cv": {
      "KA": "𒾪",
      "KE": "𒾫",
      "KI": "𒾬",
      "KO": "𒾭",
      "KU": "𒾮",
      "MA": "𒾯",
      "ME": "𒾰",
      "MI": "𒾱",
      "MO": "𒾲",
      "MU": "𒾳",
      "NA": "𒾴",
      "NE": "𒾵",
      "NI": "𒾶",
      "NO": "𒾷",
      "NU": "𒾸",
      "PA": "𒾹",
      "PE": "𒾺",
      "PI": "𒾻",
      "PO": "𒾼",
      "PU": "𒾽",
      "RA": "𒾾",
      "RE": "𒾿",
      "RI": "𒿀",
      "RO": "𒿁",
      "RU": "𒿂",
      "SA": "𒿃",
      "SE": "𒿄",
      "SI": "𒿅",
      "SO": "𒿆",
      "SU": "𒿇",
      "TA": "𒿈",
      "TE": "𒿉",
      "TI": "𒿊",
      "TO": "𒿋",
      "TU": "𒿌",
      "WA": "𒿍",
      "WE": "𒿎",
      "WI": "𒿏",
      "WO": "𒿐",
      "WU": "𒿑",
      "LA": "𒿒",
      "LE": "𒿓",
      "LI": "𒿔",
      "LO": "𒿕",
      "LU": "𒿖",
      "DA": "𒿗",
      "DE": "𒿘",
      "DI": "𒿙",
      "DO": "𒿚",
      "DU": "𒿛",
      "BA": "𒿜",
      "BE": "𒿝",
      "BI": "𒿞",
      "BO": "𒿟",
      "BU": "𒿠",
      "GA": "𒿡",
      "GE": "𒿢",
      "GI": "𒿣",
      "GO": "𒿤",
      "GU": "𒿥"
    },
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "noto_cypro_minoan";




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
    defaultValue: "reversible",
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
  const mode: MappingMode = (options.mappingMode ?? "reversible") as MappingMode;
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
  const mode: MappingMode = (options.mappingMode ?? "reversible") as MappingMode;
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
  if (mode === 'syllabic' && Object.keys(v.cv).length > 0) {
    extraGroups.push({
      label: 'Syllabes (CV)',
      pairs: Object.entries(v.cv).slice(0, 36).map(([k, val]) => ({ key: k, value: val, valueClass })),
    });
  }
  

  return {
    title: "Cypro-Minoen",
    subtitle: "Écriture énigmatique de Chypre (𒾐–𒿲) issue du Linéaire A",
    explanation: "Système syllabique non déchiffré de l’âge du bronze tardif à Chypre et Ougarit.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "cypro_minoan",
  name: "Cypro-Minoen",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
