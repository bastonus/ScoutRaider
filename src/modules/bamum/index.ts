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
  "noto_bamum": {
    "className": "font-noto-bamum-noto-bamum",
    "letters": {
      "A": "ꚠ",
      "B": "ꚡ",
      "C": "ꚢ",
      "D": "ꚣ",
      "E": "ꚤ",
      "F": "ꚥ",
      "G": "ꚦ",
      "H": "ꚧ",
      "I": "ꚨ",
      "J": "ꚩ",
      "K": "ꚪ",
      "L": "ꚫ",
      "M": "ꚬ",
      "N": "ꚭ",
      "O": "ꚮ",
      "P": "ꚯ",
      "Q": "ꚰ",
      "R": "ꚱ",
      "S": "ꚲ",
      "T": "ꚳ",
      "U": "ꚴ",
      "V": "ꚵ",
      "W": "ꚶ",
      "X": "ꚷ",
      "Y": "ꚸ",
      "Z": "ꚹ"
    },
    "digits": {
      "0": "ꛯ",
      "1": "ꛦ",
      "2": "ꛧ",
      "3": "ꛨ",
      "4": "ꛩ",
      "5": "ꛪ",
      "6": "ꛫ",
      "7": "ꛬ",
      "8": "ꛭ",
      "9": "ꛮ"
    },
    "digraphs": {
      "CH": "ꚺ",
      "SH": "ꚻ",
      "TH": "ꚼ",
      "KH": "ꚽ",
      "GH": "ꚾ",
      "PH": "ꚿ",
      "OU": "ꛀ",
      "AN": "ꛁ",
      "ON": "ꛂ",
      "QU": "ꛃ"
    },
    "cv": {
      "KA": "ꚺ",
      "KE": "ꚻ",
      "KI": "ꚼ",
      "KO": "ꚽ",
      "KU": "ꚾ",
      "MA": "ꚿ",
      "ME": "ꛀ",
      "MI": "ꛁ",
      "MO": "ꛂ",
      "MU": "ꛃ",
      "NA": "ꛄ",
      "NE": "ꛅ",
      "NI": "ꛆ",
      "NO": "ꛇ",
      "NU": "ꛈ",
      "PA": "ꛉ",
      "PE": "ꛊ",
      "PI": "ꛋ",
      "PO": "ꛌ",
      "PU": "ꛍ",
      "RA": "ꛎ",
      "RE": "ꛏ",
      "RI": "ꛐ",
      "RO": "ꛑ",
      "RU": "ꛒ",
      "SA": "ꛓ",
      "SE": "ꛔ",
      "SI": "ꛕ",
      "SO": "ꛖ",
      "SU": "ꛗ",
      "TA": "ꛘ",
      "TE": "ꛙ",
      "TI": "ꛚ",
      "TO": "ꛛ",
      "TU": "ꛜ",
      "WA": "ꛝ",
      "WE": "ꛞ",
      "WI": "ꛟ",
      "WO": "ꛠ",
      "WU": "ꛡ",
      "LA": "ꛢ",
      "LE": "ꛣ",
      "LI": "ꛤ",
      "LO": "ꛥ"
    },
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "noto_bamum";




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
    title: "Écriture Bamoun (Cameroun)",
    subtitle: "Syllabaire du roi Ibrahim Njoya (ꚠ–꛷) & chiffres ꛦ–ꛯ",
    explanation: "Écriture royale inventée à partir de 1896 par le sultan Ibrahim Njoya de Foumban (Cameroun) pour les archives et secrets de cour.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "bamum",
  name: "Écriture Bamoun (Shü-mom)",
  capability: "alphanumeric",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
