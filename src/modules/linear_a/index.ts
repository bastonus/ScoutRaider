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
  "noto_linear_a": {
    "className": "font-noto-linear-a-noto-linear-a",
    "letters": {
      "A": "𐘀",
      "B": "𐘁",
      "C": "𐘂",
      "D": "𐘃",
      "E": "𐘄",
      "F": "𐘅",
      "G": "𐘆",
      "H": "𐘇",
      "I": "𐘈",
      "J": "𐘉",
      "K": "𐘊",
      "L": "𐘋",
      "M": "𐘌",
      "N": "𐘍",
      "O": "𐘎",
      "P": "𐘏",
      "Q": "𐘐",
      "R": "𐘑",
      "S": "𐘒",
      "T": "𐘓",
      "U": "𐘔",
      "V": "𐘕",
      "W": "𐘖",
      "X": "𐘗",
      "Y": "𐘘",
      "Z": "𐘙"
    },
    "digits": null,
    "digraphs": {
      "CH": "𐘚",
      "SH": "𐘛",
      "TH": "𐘜",
      "KH": "𐘝",
      "GH": "𐘞",
      "PH": "𐘟",
      "OU": "𐘠",
      "AN": "𐘡",
      "ON": "𐘢",
      "QU": "𐘣"
    },
    "cv": {
      "KA": "𐘚",
      "KE": "𐘛",
      "KI": "𐘜",
      "KO": "𐘝",
      "KU": "𐘞",
      "MA": "𐘟",
      "ME": "𐘠",
      "MI": "𐘡",
      "MO": "𐘢",
      "MU": "𐘣",
      "NA": "𐘤",
      "NE": "𐘥",
      "NI": "𐘦",
      "NO": "𐘧",
      "NU": "𐘨",
      "PA": "𐘩",
      "PE": "𐘪",
      "PI": "𐘫",
      "PO": "𐘬",
      "PU": "𐘭",
      "RA": "𐘮",
      "RE": "𐘯",
      "RI": "𐘰",
      "RO": "𐘱",
      "RU": "𐘲",
      "SA": "𐘳",
      "SE": "𐘴",
      "SI": "𐘵",
      "SO": "𐘶",
      "SU": "𐘷",
      "TA": "𐘸",
      "TE": "𐘹",
      "TI": "𐘺",
      "TO": "𐘻",
      "TU": "𐘼",
      "WA": "𐘽",
      "WE": "𐘾",
      "WI": "𐘿",
      "WO": "𐙀",
      "WU": "𐙁",
      "LA": "𐙂",
      "LE": "𐙃",
      "LI": "𐙄",
      "LO": "𐙅",
      "LU": "𐙆",
      "DA": "𐙇",
      "DE": "𐙈",
      "DI": "𐙉",
      "DO": "𐙊",
      "DU": "𐙋",
      "BA": "𐙌",
      "BE": "𐙍",
      "BI": "𐙎",
      "BO": "𐙏",
      "BU": "𐙐",
      "GA": "𐙑",
      "GE": "𐙒",
      "GI": "𐙓",
      "GO": "𐙔",
      "GU": "𐙕"
    },
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "noto_linear_a";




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
    title: "Linéaire A (Minoen)",
    subtitle: "Écriture minoenne non déchiffrée de Crète (𐘀–𐝧, Syllabaire & 1:1)",
    explanation: "Écriture syllabique et idéographique de la civilisation minoenne (Crète, ~1800–1450 av. J.-C.), avec mode syllabique CV et substitution réversible 1:1.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "linear_a",
  name: "Linéaire A (Crète minoenne)",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
