import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MappingMode = "reversible" | "phonetic";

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
  "noto_tibetan": {
    "className": "font-noto-tibetan-noto-tibetan",
    "letters": {
      "A": "ༀ",
      "B": "ཀ",
      "C": "ཁ",
      "D": "ག",
      "E": "གྷ",
      "F": "ང",
      "G": "ཅ",
      "H": "ཆ",
      "I": "ཇ",
      "J": "ཉ",
      "K": "ཊ",
      "L": "ཋ",
      "M": "ཌ",
      "N": "ཌྷ",
      "O": "ཎ",
      "P": "ཏ",
      "Q": "ཐ",
      "R": "ད",
      "S": "དྷ",
      "T": "ན",
      "U": "པ",
      "V": "ཕ",
      "W": "བ",
      "X": "བྷ",
      "Y": "མ",
      "Z": "ཙ"
    },
    "digits": {
      "0": "༠",
      "1": "༡",
      "2": "༢",
      "3": "༣",
      "4": "༤",
      "5": "༥",
      "6": "༦",
      "7": "༧",
      "8": "༨",
      "9": "༩"
    },
    "digraphs": {
      "CH": "ཚ",
      "SH": "ཛ",
      "TH": "ཛྷ",
      "KH": "ཝ",
      "GH": "ཞ",
      "PH": "ཟ",
      "OU": "འ",
      "AN": "ཡ",
      "ON": "ར",
      "QU": "ལ"
    },
    "cv": {},
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "noto_tibetan";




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
            "value": "phonetic",
            "label": "Phonétique (digrammes CH/SH/TH/KH/OU)"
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
    
    
    if (mode === 'phonetic' && i + 1 < clean.length) {
      const pair = clean.slice(i, i + 2);
      if (v.digraphs[pair]) {
        out += v.digraphs[pair];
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
  

  
  
  if (mode === 'phonetic') {
    return replaceLongestTokens(text, { ...mergedLetters, ...invertTable(active.digraphs) });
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
  
  if (mode === 'phonetic' && Object.keys(v.digraphs).length > 0) {
    extraGroups.push({
      label: 'Digrammes phonétiques',
      pairs: Object.entries(v.digraphs).map(([k, val]) => ({ key: k, value: val, valueClass })),
    });
  }

  return {
    title: "Tibétain (Uchen)",
    subtitle: "Abugida des monastères himalayens (ཀ–༔) & chiffres tibétains ༠–༩",
    explanation: "Écriture sacrée Uchen inspirée du gupta au VIIe siècle sous Songtsen Gampo, incluant les chiffres tibétains 0–9.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "tibetan",
  name: "Écriture Tibétaine (Uchen)",
  capability: "alphanumeric",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
