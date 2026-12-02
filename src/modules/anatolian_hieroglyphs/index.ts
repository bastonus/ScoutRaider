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
  "noto_anatolian": {
    "className": "font-noto-anatolian-hieroglyphs-noto-anatolian",
    "letters": {
      "A": "𔐀",
      "B": "𔐁",
      "C": "𔐂",
      "D": "𔐃",
      "E": "𔐄",
      "F": "𔐅",
      "G": "𔐆",
      "H": "𔐇",
      "I": "𔐈",
      "J": "𔐉",
      "K": "𔐊",
      "L": "𔐋",
      "M": "𔐌",
      "N": "𔐍",
      "O": "𔐎",
      "P": "𔐏",
      "Q": "𔐐",
      "R": "𔐑",
      "S": "𔐒",
      "T": "𔐓",
      "U": "𔐔",
      "V": "𔐕",
      "W": "𔐖",
      "X": "𔐗",
      "Y": "𔐘",
      "Z": "𔐙"
    },
    "digits": null,
    "digraphs": {
      "CH": "𔐚",
      "SH": "𔐛",
      "TH": "𔐜",
      "KH": "𔐝",
      "GH": "𔐞",
      "PH": "𔐟",
      "OU": "𔐠",
      "AN": "𔐡",
      "ON": "𔐢",
      "QU": "𔐣"
    },
    "cv": {
      "KA": "𔐚",
      "KE": "𔐛",
      "KI": "𔐜",
      "KO": "𔐝",
      "KU": "𔐞",
      "MA": "𔐟",
      "ME": "𔐠",
      "MI": "𔐡",
      "MO": "𔐢",
      "MU": "𔐣",
      "NA": "𔐤",
      "NE": "𔐥",
      "NI": "𔐦",
      "NO": "𔐧",
      "NU": "𔐨",
      "PA": "𔐩",
      "PE": "𔐪",
      "PI": "𔐫",
      "PO": "𔐬",
      "PU": "𔐭",
      "RA": "𔐮",
      "RE": "𔐯",
      "RI": "𔐰",
      "RO": "𔐱",
      "RU": "𔐲",
      "SA": "𔐳",
      "SE": "𔐴",
      "SI": "𔐵",
      "SO": "𔐶",
      "SU": "𔐷",
      "TA": "𔐸",
      "TE": "𔐹",
      "TI": "𔐺",
      "TO": "𔐻",
      "TU": "𔐼",
      "WA": "𔐽",
      "WE": "𔐾",
      "WI": "𔐿",
      "WO": "𔑀",
      "WU": "𔑁",
      "LA": "𔑂",
      "LE": "𔑃",
      "LI": "𔑄",
      "LO": "𔑅",
      "LU": "𔑆",
      "DA": "𔑇",
      "DE": "𔑈",
      "DI": "𔑉",
      "DO": "𔑊",
      "DU": "𔑋",
      "BA": "𔑌",
      "BE": "𔑍",
      "BI": "𔑎",
      "BO": "𔑏",
      "BU": "𔑐",
      "GA": "𔑑",
      "GE": "𔑒",
      "GI": "𔑓",
      "GO": "𔑔",
      "GU": "𔑕"
    },
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "noto_anatolian";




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
    title: "Hiéroglyphes Louvites",
    subtitle: "Hiéroglyphes hittites & louvites d’Anatolie (𔐀–𔙆)",
    explanation: "Écriture hiéroglyphique monumentale de l’Empire hittite et des royaumes néo-hittites (Anatolie & Syrie du Nord).",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "anatolian_hieroglyphs",
  name: "Hiéroglyphes Anatoliens (Louvite)",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
