import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MappingMode = "reversible" | "phonetic";

export interface GeneratedCipherOptions {
  mappingMode?: MappingMode;
  musicnotationFont?: string;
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
  "music": {
    "className": "font-noto-music-notation-music",
    "letters": {
      "A": "𝄀",
      "B": "𝄁",
      "C": "𝄂",
      "D": "𝄃",
      "E": "𝄄",
      "F": "𝄅",
      "G": "𝄆",
      "H": "𝄇",
      "I": "𝄈",
      "J": "𝄉",
      "K": "𝄊",
      "L": "𝄋",
      "M": "𝄌",
      "N": "𝄍",
      "O": "𝄎",
      "P": "𝄏",
      "Q": "𝄐",
      "R": "𝄑",
      "S": "𝄒",
      "T": "𝄓",
      "U": "𝄔",
      "V": "𝄕",
      "W": "𝄖",
      "X": "𝄗",
      "Y": "𝄘",
      "Z": "𝄙"
    },
    "digits": null,
    "digraphs": {
      "CH": "𝄚",
      "SH": "𝄛",
      "TH": "𝄜",
      "KH": "𝄝",
      "GH": "𝄞",
      "PH": "𝄟",
      "OU": "𝄠",
      "AN": "𝄡",
      "ON": "𝄢",
      "QU": "𝄣"
    },
    "cv": {},
    "atbash": null
  },
  "znamenny": {
    "className": "font-noto-music-notation-znamenny",
    "letters": {
      "A": "𜽐",
      "B": "𜽑",
      "C": "𜽒",
      "D": "𜽓",
      "E": "𜽔",
      "F": "𜽕",
      "G": "𜽖",
      "H": "𜽗",
      "I": "𜽘",
      "J": "𜽙",
      "K": "𜽚",
      "L": "𜽛",
      "M": "𜽜",
      "N": "𜽝",
      "O": "𜽞",
      "P": "𜽟",
      "Q": "𜽠",
      "R": "𜽡",
      "S": "𜽢",
      "T": "𜽣",
      "U": "𜽤",
      "V": "𜽥",
      "W": "𜽦",
      "X": "𜽧",
      "Y": "𜽨",
      "Z": "𜽩"
    },
    "digits": null,
    "digraphs": {
      "CH": "𜽪",
      "SH": "𜽫",
      "TH": "𜽬",
      "KH": "𜽭",
      "GH": "𜽮",
      "PH": "𜽯",
      "OU": "𜽰",
      "AN": "𜽱",
      "ON": "𜽲",
      "QU": "𜽳"
    },
    "cv": {},
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "music";




function invertTable(rec: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (!out[v]) out[v] = k;
  }
  return out;
}

function getVariantKey(options: GeneratedCipherOptions = {}): string {
  const raw = String(options["musicnotationFont"] ?? DEFAULT_VARIANT_KEY);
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
    key: "musicnotationFont",
    label: 'Variante / Police',
    type: 'select',
    defaultValue: "music",
    renderAsFontPicker: true,
    options: [
      {
        value: "music",
        label: "Noto Music (Notes, Clés & Solfège 𝄞–𝆕)",
        fontClass: "font-noto-music-notation-music",
        previewText: "𝄒𝄂𝄎𝄔𝄓",
        previewNote: "Noto Music",
      },
      {
        value: "znamenny",
        label: "Neumes Znamenny (Chant sacré 𜼀–𜿃)",
        fontClass: "font-noto-music-notation-znamenny",
        previewText: "𜽢𜽒𜽞𜽤𜽣",
        previewNote: "Noto ZnamennyMusicalNotation",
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
    title: "Musique & Neumes Znamenny",
    subtitle: "2 polices musicales regroupées (Noto Music 𝄞–𝈅 & Neumes Znamenny 𜼀–𜿃)",
    explanation: "Transforme un texte en partition cryptée : notes occidentales/byzantines/grecques antiques (Noto Music) ou neumes liturgiques russes Znamenny (Noto Znamenny), avec mode 1:1 ou solfège.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "music_notation",
  name: "Notations Musicales (Solfège & Neumes Znamenny)",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
