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
  "noto_tangut": {
    "className": "font-noto-tangut-noto-tangut",
    "letters": {
      "A": "𗀀",
      "B": "𗀁",
      "C": "𗀂",
      "D": "𗀃",
      "E": "𗀄",
      "F": "𗀅",
      "G": "𗀆",
      "H": "𗀇",
      "I": "𗀈",
      "J": "𗀉",
      "K": "𗀊",
      "L": "𗀋",
      "M": "𗀌",
      "N": "𗀍",
      "O": "𗀎",
      "P": "𗀏",
      "Q": "𗀐",
      "R": "𗀑",
      "S": "𗀒",
      "T": "𗀓",
      "U": "𗀔",
      "V": "𗀕",
      "W": "𗀖",
      "X": "𗀗",
      "Y": "𗀘",
      "Z": "𗀙"
    },
    "digits": null,
    "digraphs": {
      "CH": "𗀚",
      "SH": "𗀛",
      "TH": "𗀜",
      "KH": "𗀝",
      "GH": "𗀞",
      "PH": "𗀟",
      "OU": "𗀠",
      "AN": "𗀡",
      "ON": "𗀢",
      "QU": "𗀣"
    },
    "cv": {
      "KA": "𗀚",
      "KE": "𗀛",
      "KI": "𗀜",
      "KO": "𗀝",
      "KU": "𗀞",
      "MA": "𗀟",
      "ME": "𗀠",
      "MI": "𗀡",
      "MO": "𗀢",
      "MU": "𗀣",
      "NA": "𗀤",
      "NE": "𗀥",
      "NI": "𗀦",
      "NO": "𗀧",
      "NU": "𗀨",
      "PA": "𗀩",
      "PE": "𗀪",
      "PI": "𗀫",
      "PO": "𗀬",
      "PU": "𗀭",
      "RA": "𗀮",
      "RE": "𗀯",
      "RI": "𗀰",
      "RO": "𗀱",
      "RU": "𗀲",
      "SA": "𗀳",
      "SE": "𗀴",
      "SI": "𗀵",
      "SO": "𗀶",
      "SU": "𗀷",
      "TA": "𗀸",
      "TE": "𗀹",
      "TI": "𗀺",
      "TO": "𗀻",
      "TU": "𗀼",
      "WA": "𗀽",
      "WE": "𗀾",
      "WI": "𗀿",
      "WO": "𗁀",
      "WU": "𗁁",
      "LA": "𗁂",
      "LE": "𗁃",
      "LI": "𗁄",
      "LO": "𗁅",
      "LU": "𗁆",
      "DA": "𗁇",
      "DE": "𗁈",
      "DI": "𗁉",
      "DO": "𗁊",
      "DU": "𗁋",
      "BA": "𗁌",
      "BE": "𗁍",
      "BI": "𗁎",
      "BO": "𗁏",
      "BU": "𗁐",
      "GA": "𗁑",
      "GE": "𗁒",
      "GI": "𗁓",
      "GO": "𗁔",
      "GU": "𗁕"
    },
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "noto_tangut";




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
    title: "Tangoute (Xixia)",
    subtitle: "Écriture logographique monumentale des Xia occidentaux (𗀀–𘟷)",
    explanation: "Inventée sur ordre impérial en 1036 pour l’Empire Xixia, célèbre comme l’un des systèmes graphiques les plus denses jamais créés.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "tangut",
  name: "Écriture Tangoute (Xixia)",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
