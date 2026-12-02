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
  "noto_yi": {
    "className": "font-noto-yi-noto-yi",
    "letters": {
      "A": "ꀀ",
      "B": "ꀁ",
      "C": "ꀂ",
      "D": "ꀃ",
      "E": "ꀄ",
      "F": "ꀅ",
      "G": "ꀆ",
      "H": "ꀇ",
      "I": "ꀈ",
      "J": "ꀉ",
      "K": "ꀊ",
      "L": "ꀋ",
      "M": "ꀌ",
      "N": "ꀍ",
      "O": "ꀎ",
      "P": "ꀏ",
      "Q": "ꀐ",
      "R": "ꀑ",
      "S": "ꀒ",
      "T": "ꀓ",
      "U": "ꀔ",
      "V": "ꀕ",
      "W": "ꀖ",
      "X": "ꀗ",
      "Y": "ꀘ",
      "Z": "ꀙ"
    },
    "digits": null,
    "digraphs": {
      "CH": "ꀚ",
      "SH": "ꀛ",
      "TH": "ꀜ",
      "KH": "ꀝ",
      "GH": "ꀞ",
      "PH": "ꀟ",
      "OU": "ꀠ",
      "AN": "ꀡ",
      "ON": "ꀢ",
      "QU": "ꀣ"
    },
    "cv": {
      "KA": "ꀚ",
      "KE": "ꀛ",
      "KI": "ꀜ",
      "KO": "ꀝ",
      "KU": "ꀞ",
      "MA": "ꀟ",
      "ME": "ꀠ",
      "MI": "ꀡ",
      "MO": "ꀢ",
      "MU": "ꀣ",
      "NA": "ꀤ",
      "NE": "ꀥ",
      "NI": "ꀦ",
      "NO": "ꀧ",
      "NU": "ꀨ",
      "PA": "ꀩ",
      "PE": "ꀪ",
      "PI": "ꀫ",
      "PO": "ꀬ",
      "PU": "ꀭ",
      "RA": "ꀮ",
      "RE": "ꀯ",
      "RI": "ꀰ",
      "RO": "ꀱ",
      "RU": "ꀲ",
      "SA": "ꀳ",
      "SE": "ꀴ",
      "SI": "ꀵ",
      "SO": "ꀶ",
      "SU": "ꀷ",
      "TA": "ꀸ",
      "TE": "ꀹ",
      "TI": "ꀺ",
      "TO": "ꀻ",
      "TU": "ꀼ",
      "WA": "ꀽ",
      "WE": "ꀾ",
      "WI": "ꀿ",
      "WO": "ꁀ",
      "WU": "ꁁ",
      "LA": "ꁂ",
      "LE": "ꁃ",
      "LI": "ꁄ",
      "LO": "ꁅ",
      "LU": "ꁆ",
      "DA": "ꁇ",
      "DE": "ꁈ",
      "DI": "ꁉ",
      "DO": "ꁊ",
      "DU": "ꁋ",
      "BA": "ꁌ",
      "BE": "ꁍ",
      "BI": "ꁎ",
      "BO": "ꁏ",
      "BU": "ꁐ",
      "GA": "ꁑ",
      "GE": "ꁒ",
      "GI": "ꁓ",
      "GO": "ꁔ",
      "GU": "ꁕ"
    },
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "noto_yi";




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
    title: "Syllabaire Yi",
    subtitle: "Syllabaire standardisé de 819 signes du Yunnan & Sichuan (ꀀ–ꒌ)",
    explanation: "Écriture syllabique des montagnes du Liangshan (Chine du Sud-Ouest), aux formes géométriques et pictographiques nettes.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "yi",
  name: "Syllabaire Yi Classique",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
