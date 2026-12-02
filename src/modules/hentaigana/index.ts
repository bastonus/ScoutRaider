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
  "noto_hentaigana": {
    "className": "font-noto-hentaigana-noto-hentaigana",
    "letters": {
      "A": "𛀀",
      "B": "𛀁",
      "C": "𛀂",
      "D": "𛀃",
      "E": "𛀄",
      "F": "𛀅",
      "G": "𛀆",
      "H": "𛀇",
      "I": "𛀈",
      "J": "𛀉",
      "K": "𛀊",
      "L": "𛀋",
      "M": "𛀌",
      "N": "𛀍",
      "O": "𛀎",
      "P": "𛀏",
      "Q": "𛀐",
      "R": "𛀑",
      "S": "𛀒",
      "T": "𛀓",
      "U": "𛀔",
      "V": "𛀕",
      "W": "𛀖",
      "X": "𛀗",
      "Y": "𛀘",
      "Z": "𛀙"
    },
    "digits": null,
    "digraphs": {
      "CH": "𛀚",
      "SH": "𛀛",
      "TH": "𛀜",
      "KH": "𛀝",
      "GH": "𛀞",
      "PH": "𛀟",
      "OU": "𛀠",
      "AN": "𛀡",
      "ON": "𛀢",
      "QU": "𛀣"
    },
    "cv": {
      "KA": "𛀚",
      "KE": "𛀛",
      "KI": "𛀜",
      "KO": "𛀝",
      "KU": "𛀞",
      "MA": "𛀟",
      "ME": "𛀠",
      "MI": "𛀡",
      "MO": "𛀢",
      "MU": "𛀣",
      "NA": "𛀤",
      "NE": "𛀥",
      "NI": "𛀦",
      "NO": "𛀧",
      "NU": "𛀨",
      "PA": "𛀩",
      "PE": "𛀪",
      "PI": "𛀫",
      "PO": "𛀬",
      "PU": "𛀭",
      "RA": "𛀮",
      "RE": "𛀯",
      "RI": "𛀰",
      "RO": "𛀱",
      "RU": "𛀲",
      "SA": "𛀳",
      "SE": "𛀴",
      "SI": "𛀵",
      "SO": "𛀶",
      "SU": "𛀷",
      "TA": "𛀸",
      "TE": "𛀹",
      "TI": "𛀺",
      "TO": "𛀻",
      "TU": "𛀼",
      "WA": "𛀽",
      "WE": "𛀾",
      "WI": "𛀿",
      "WO": "𛁀",
      "WU": "𛁁",
      "LA": "𛁂",
      "LE": "𛁃",
      "LI": "𛁄",
      "LO": "𛁅",
      "LU": "𛁆",
      "DA": "𛁇",
      "DE": "𛁈",
      "DI": "𛁉",
      "DO": "𛁊",
      "DU": "𛁋",
      "BA": "𛁌",
      "BE": "𛁍",
      "BI": "𛁎",
      "BO": "𛁏",
      "BU": "𛁐",
      "GA": "𛁑",
      "GE": "𛁒",
      "GI": "𛁓",
      "GO": "𛁔",
      "GU": "𛁕"
    },
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "noto_hentaigana";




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
    title: "Hentaïgana (Japon)",
    subtitle: "Syllabaire cursif japonais de l’époque Heian (𛀀–𛄢)",
    explanation: "Variantes cursives historiques des hiragana japonais avant la réforme de 1900, utilisées dans les manuscrits du Dit du Genji et la calligraphie classique.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "hentaigana",
  name: "Hentaïgana (Kana archaïques japonais)",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
