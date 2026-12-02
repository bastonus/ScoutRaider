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
  "noto_medefaidrin": {
    "className": "font-noto-medefaidrin-noto-medefaidrin",
    "letters": {
      "A": "𖹀",
      "B": "𖹁",
      "C": "𖹂",
      "D": "𖹃",
      "E": "𖹄",
      "F": "𖹅",
      "G": "𖹆",
      "H": "𖹇",
      "I": "𖹈",
      "J": "𖹉",
      "K": "𖹊",
      "L": "𖹋",
      "M": "𖹌",
      "N": "𖹍",
      "O": "𖹎",
      "P": "𖹏",
      "Q": "𖹐",
      "R": "𖹑",
      "S": "𖹒",
      "T": "𖹓",
      "U": "𖹔",
      "V": "𖹕",
      "W": "𖹖",
      "X": "𖹗",
      "Y": "𖹘",
      "Z": "𖹙"
    },
    "digits": {
      "0": "𖹚",
      "1": "𖹛",
      "2": "𖹜",
      "3": "𖹝",
      "4": "𖹞",
      "5": "𖹟",
      "6": "𖹠",
      "7": "𖹡",
      "8": "𖹢",
      "9": "𖹣"
    },
    "digraphs": {
      "CH": "𖹤",
      "SH": "𖹥",
      "TH": "𖹦",
      "KH": "𖹧",
      "GH": "𖹨",
      "PH": "𖹩",
      "OU": "𖹪",
      "AN": "𖹫",
      "ON": "𖹬",
      "QU": "𖹭"
    },
    "cv": {},
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "noto_medefaidrin";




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
    title: "Médefaïdrine (Obɛri Ɔkaimɛ)",
    subtitle: "Écriture initiatique d’Ibibio au Nigeria (𖹀–𖺚) & chiffres vigésimaux 𖺀–𖺉",
    explanation: "Langue et écriture sacrées créées dans les années 1930 par la congrégation d’Obɛri Ɔkaimɛ au Nigeria, dotée de ses propres chiffres vigésimaux.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "medefaidrin",
  name: "Écriture Secrète Médefaïdrine",
  capability: "alphanumeric",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
