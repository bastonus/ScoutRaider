import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MappingMode = "reversible" | "phonetic";

export interface GeneratedCipherOptions {
  mappingMode?: MappingMode;
  sogdianFont?: string;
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
  "sogdian": {
    "className": "font-noto-sogdian-sogdian",
    "letters": {
      "A": "𐼰",
      "B": "𐼱",
      "C": "𐼲",
      "D": "𐼳",
      "E": "𐼴",
      "F": "𐼵",
      "G": "𐼶",
      "H": "𐼷",
      "I": "𐼸",
      "J": "𐼹",
      "K": "𐼺",
      "L": "𐼻",
      "M": "𐼼",
      "N": "𐼽",
      "O": "𐼾",
      "P": "𐼿",
      "Q": "𐽀",
      "R": "𐽁",
      "S": "𐽂",
      "T": "𐽃",
      "U": "𐽄",
      "V": "𐽅",
      "W": "𐽑",
      "X": "𐽒",
      "Y": "𐽓",
      "Z": "𐽔"
    },
    "digits": null,
    "digraphs": {},
    "cv": {},
    "atbash": null
  },
  "old_sogdian": {
    "className": "font-noto-sogdian-old-sogdian",
    "letters": {
      "A": "𐼀",
      "B": "𐼁",
      "C": "𐼂",
      "D": "𐼃",
      "E": "𐼄",
      "F": "𐼅",
      "G": "𐼆",
      "H": "𐼇",
      "I": "𐼈",
      "J": "𐼉",
      "K": "𐼊",
      "L": "𐼋",
      "M": "𐼌",
      "N": "𐼍",
      "O": "𐼎",
      "P": "𐼏",
      "Q": "𐼐",
      "R": "𐼑",
      "S": "𐼒",
      "T": "𐼓",
      "U": "𐼔",
      "V": "𐼕",
      "W": "𐼖",
      "X": "𐼗",
      "Y": "𐼘",
      "Z": "𐼙"
    },
    "digits": null,
    "digraphs": {
      "CH": "𐼚",
      "SH": "𐼛",
      "TH": "𐼜",
      "KH": "𐼧"
    },
    "cv": {},
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "sogdian";




function invertTable(rec: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (!out[v]) out[v] = k;
  }
  return out;
}

function getVariantKey(options: GeneratedCipherOptions = {}): string {
  const raw = String(options["sogdianFont"] ?? DEFAULT_VARIANT_KEY);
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
  {
    key: "sogdianFont",
    label: 'Variante / Police',
    type: 'select',
    defaultValue: "sogdian",
    renderAsFontPicker: true,
    options: [
      {
        value: "sogdian",
        label: "Sogdien classique (𐼰–𐽙)",
        fontClass: "font-noto-sogdian-sogdian",
        previewText: "𐽂𐼲𐼾𐽄𐽃",
        previewNote: "Noto SansSogdian",
      },
      {
        value: "old_sogdian",
        label: "Sogdien ancien (𐼀–𐼧)",
        fontClass: "font-noto-sogdian-old-sogdian",
        previewText: "𐼒𐼂𐼎𐼔𐼓",
        previewNote: "Noto SansOldSogdian",
      },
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
    title: "Alphabet Sogdien",
    subtitle: "2 écritures de la Route de la Soie (Sogdien ancien & Sogdien cursif)",
    explanation: "Langue et écriture des grands marchands caravaniers de Samarcande sur la Route de la Soie, ancêtre des alphabets ouïghour et mongol.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "sogdian",
  name: "Alphabet Sogdien (Ancien & Classique)",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
