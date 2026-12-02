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
  "noto_vai": {
    "className": "font-noto-vai-noto-vai",
    "letters": {
      "A": "ꔀ",
      "B": "ꔁ",
      "C": "ꔂ",
      "D": "ꔃ",
      "E": "ꔄ",
      "F": "ꔅ",
      "G": "ꔆ",
      "H": "ꔇ",
      "I": "ꔈ",
      "J": "ꔉ",
      "K": "ꔊ",
      "L": "ꔋ",
      "M": "ꔌ",
      "N": "ꔍ",
      "O": "ꔎ",
      "P": "ꔏ",
      "Q": "ꔐ",
      "R": "ꔑ",
      "S": "ꔒ",
      "T": "ꔓ",
      "U": "ꔔ",
      "V": "ꔕ",
      "W": "ꔖ",
      "X": "ꔗ",
      "Y": "ꔘ",
      "Z": "ꔙ"
    },
    "digits": {
      "0": "꘠",
      "1": "꘡",
      "2": "꘢",
      "3": "꘣",
      "4": "꘤",
      "5": "꘥",
      "6": "꘦",
      "7": "꘧",
      "8": "꘨",
      "9": "꘩"
    },
    "digraphs": {
      "CH": "ꔚ",
      "SH": "ꔛ",
      "TH": "ꔜ",
      "KH": "ꔝ",
      "GH": "ꔞ",
      "PH": "ꔟ",
      "OU": "ꔠ",
      "AN": "ꔡ",
      "ON": "ꔢ",
      "QU": "ꔣ"
    },
    "cv": {
      "KA": "ꔚ",
      "KE": "ꔛ",
      "KI": "ꔜ",
      "KO": "ꔝ",
      "KU": "ꔞ",
      "MA": "ꔟ",
      "ME": "ꔠ",
      "MI": "ꔡ",
      "MO": "ꔢ",
      "MU": "ꔣ",
      "NA": "ꔤ",
      "NE": "ꔥ",
      "NI": "ꔦ",
      "NO": "ꔧ",
      "NU": "ꔨ",
      "PA": "ꔩ",
      "PE": "ꔪ",
      "PI": "ꔫ",
      "PO": "ꔬ",
      "PU": "ꔭ",
      "RA": "ꔮ",
      "RE": "ꔯ",
      "RI": "ꔰ",
      "RO": "ꔱ",
      "RU": "ꔲ",
      "SA": "ꔳ",
      "SE": "ꔴ",
      "SI": "ꔵ",
      "SO": "ꔶ",
      "SU": "ꔷ",
      "TA": "ꔸ",
      "TE": "ꔹ",
      "TI": "ꔺ",
      "TO": "ꔻ",
      "TU": "ꔼ",
      "WA": "ꔽ",
      "WE": "ꔾ",
      "WI": "ꔿ",
      "WO": "ꕀ",
      "WU": "ꕁ",
      "LA": "ꕂ",
      "LE": "ꕃ",
      "LI": "ꕄ",
      "LO": "ꕅ",
      "LU": "ꕆ",
      "DA": "ꕇ",
      "DE": "ꕈ",
      "DI": "ꕉ",
      "DO": "ꕊ",
      "DU": "ꕋ",
      "BA": "ꕌ",
      "BE": "ꕍ",
      "BI": "ꕎ",
      "BO": "ꕏ",
      "BU": "ꕐ",
      "GA": "ꕑ",
      "GE": "ꕒ",
      "GI": "ꕓ",
      "GO": "ꕔ",
      "GU": "ꕕ"
    },
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "noto_vai";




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
    title: "Syllabaire Vaï (Libéria)",
    subtitle: "Syllabaire inventé vers 1833 par Momolu Duwalu Bukele (ꔀ–ꘫ) & chiffres ꘠–꘩",
    explanation: "L’un des plus célèbres systèmes d’écriture indigènes d’Afrique de l’Ouest, inventé au Libéria en 1833, avec 300 signes syllabiques et chiffres propres.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "vai",
  name: "Syllabaire Vaï",
  capability: "alphanumeric",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
