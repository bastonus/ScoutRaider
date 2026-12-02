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
  "noto_cuneiform": {
    "className": "font-noto-cuneiform-noto-cuneiform",
    "letters": {
      "A": "𒀀",
      "B": "𒀁",
      "C": "𒀂",
      "D": "𒀃",
      "E": "𒀄",
      "F": "𒀅",
      "G": "𒀆",
      "H": "𒀇",
      "I": "𒀈",
      "J": "𒀉",
      "K": "𒀊",
      "L": "𒀋",
      "M": "𒀌",
      "N": "𒀍",
      "O": "𒀎",
      "P": "𒀏",
      "Q": "𒀐",
      "R": "𒀑",
      "S": "𒀒",
      "T": "𒀓",
      "U": "𒀔",
      "V": "𒀕",
      "W": "𒀖",
      "X": "𒀗",
      "Y": "𒀘",
      "Z": "𒀙"
    },
    "digits": null,
    "digraphs": {
      "CH": "𒀚",
      "SH": "𒀛",
      "TH": "𒀜",
      "KH": "𒀝",
      "GH": "𒀞",
      "PH": "𒀟",
      "OU": "𒀠",
      "AN": "𒀡",
      "ON": "𒀢",
      "QU": "𒀣"
    },
    "cv": {
      "KA": "𒀚",
      "KE": "𒀛",
      "KI": "𒀜",
      "KO": "𒀝",
      "KU": "𒀞",
      "MA": "𒀟",
      "ME": "𒀠",
      "MI": "𒀡",
      "MO": "𒀢",
      "MU": "𒀣",
      "NA": "𒀤",
      "NE": "𒀥",
      "NI": "𒀦",
      "NO": "𒀧",
      "NU": "𒀨",
      "PA": "𒀩",
      "PE": "𒀪",
      "PI": "𒀫",
      "PO": "𒀬",
      "PU": "𒀭",
      "RA": "𒀮",
      "RE": "𒀯",
      "RI": "𒀰",
      "RO": "𒀱",
      "RU": "𒀲",
      "SA": "𒀳",
      "SE": "𒀴",
      "SI": "𒀵",
      "SO": "𒀶",
      "SU": "𒀷",
      "TA": "𒀸",
      "TE": "𒀹",
      "TI": "𒀺",
      "TO": "𒀻",
      "TU": "𒀼",
      "WA": "𒀽",
      "WE": "𒀾",
      "WI": "𒀿",
      "WO": "𒁀",
      "WU": "𒁁",
      "LA": "𒁂",
      "LE": "𒁃",
      "LI": "𒁄",
      "LO": "𒁅",
      "LU": "𒁆",
      "DA": "𒁇",
      "DE": "𒁈",
      "DI": "𒁉",
      "DO": "𒁊",
      "DU": "𒁋",
      "BA": "𒁌",
      "BE": "𒁍",
      "BI": "𒁎",
      "BO": "𒁏",
      "BU": "𒁐",
      "GA": "𒁑",
      "GE": "𒁒",
      "GI": "𒁓",
      "GO": "𒁔",
      "GU": "𒁕"
    },
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "noto_cuneiform";

const CUNEIFORM_DIGITS: Record<string, string> = {"0":"𒐕","1":"𒐀","2":"𒐁","3":"𒐂","4":"𒐃","5":"𒐄","6":"𒐅","7":"𒐆","8":"𒐇","9":"𒐈"};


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
    if (CUNEIFORM_DIGITS[ch]) { out += CUNEIFORM_DIGITS[ch]; continue; }
    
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
  Object.assign(mergedLetters, invertTable(CUNEIFORM_DIGITS));

  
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
    : '0123456789'.split('').map((d) => ({ key: d, value: CUNEIFORM_DIGITS[d], valueClass }));

  const extraGroups: Array<{ label: string; pairs: Array<{ key: string; value: string; valueClass?: string }> }> = [];
  if (mode === 'syllabic' && Object.keys(v.cv).length > 0) {
    extraGroups.push({
      label: 'Syllabes (CV)',
      pairs: Object.entries(v.cv).slice(0, 36).map(([k, val]) => ({ key: k, value: val, valueClass })),
    });
  }
  

  return {
    title: "Cunéiforme Suméro-Akkadien",
    subtitle: "Tablettes d’argile de Mésopotamie (𒀀–𒑳), syllabes & chiffres",
    explanation: "Le plus ancien système d’écriture complet de l’humanité (Sumer, Babylone, Assyrie), imprimé au roseau sur tablettes d’argile. Inclut un mode syllabique suméro-akkadien (CV) et une substitution 1:1.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "cuneiform",
  name: "Cunéiforme Suméro-Akkadien",
  capability: "alphanumeric",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
