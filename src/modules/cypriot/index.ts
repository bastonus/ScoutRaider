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
  "noto_cypriot": {
    "className": "font-noto-cypriot-noto-cypriot",
    "letters": {
      "A": "𐠀",
      "B": "𐠁",
      "C": "𐠂",
      "D": "𐠃",
      "E": "𐠄",
      "F": "𐠅",
      "G": "𐠈",
      "H": "𐠊",
      "I": "𐠋",
      "J": "𐠌",
      "K": "𐠍",
      "L": "𐠎",
      "M": "𐠏",
      "N": "𐠐",
      "O": "𐠑",
      "P": "𐠒",
      "Q": "𐠓",
      "R": "𐠔",
      "S": "𐠕",
      "T": "𐠖",
      "U": "𐠗",
      "V": "𐠘",
      "W": "𐠙",
      "X": "𐠚",
      "Y": "𐠛",
      "Z": "𐠜"
    },
    "digits": null,
    "digraphs": {
      "CH": "𐠝",
      "SH": "𐠞",
      "TH": "𐠟",
      "KH": "𐠠",
      "GH": "𐠡",
      "PH": "𐠢",
      "OU": "𐠣",
      "AN": "𐠤",
      "ON": "𐠥",
      "QU": "𐠦"
    },
    "cv": {
      "NU": "𐠝",
      "PA": "𐠞",
      "PE": "𐠟",
      "PI": "𐠠",
      "PO": "𐠡",
      "PU": "𐠢",
      "RA": "𐠣",
      "RE": "𐠤",
      "RI": "𐠥",
      "RO": "𐠦",
      "RU": "𐠧",
      "SA": "𐠨",
      "SE": "𐠩",
      "SI": "𐠪",
      "SO": "𐠫",
      "SU": "𐠬",
      "TA": "𐠭",
      "TE": "𐠮",
      "TI": "𐠯",
      "TO": "𐠰",
      "TU": "𐠱",
      "WA": "𐠲",
      "WE": "𐠳",
      "WI": "𐠴",
      "WO": "𐠵",
      "XA": "𐠷",
      "XE": "𐠸",
      "ZA": "𐠼",
      "ZO": "𐠿"
    },
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "noto_cypriot";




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
    title: "Syllabaire Chypriote",
    subtitle: "Syllabaire grec de Chypre antique (𐠀–𐠿) CV & 1:1",
    explanation: "Écriture syllabique utilisée à Chypre du XIe au IIIe siècle av. J.-C. pour noter le grec arcadochypriote.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "cypriot",
  name: "Syllabaire Chypriote",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
