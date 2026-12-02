import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MappingMode = "reversible" | "phonetic";

export interface GeneratedCipherOptions {
  mappingMode?: MappingMode;
  khitansmallscriptFont?: string;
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
  "serif": {
    "className": "font-noto-khitan-small-script-serif",
    "letters": {
      "A": "𘬀",
      "B": "𘬁",
      "C": "𘬂",
      "D": "𘬃",
      "E": "𘬄",
      "F": "𘬅",
      "G": "𘬆",
      "H": "𘬇",
      "I": "𘬈",
      "J": "𘬉",
      "K": "𘬊",
      "L": "𘬋",
      "M": "𘬌",
      "N": "𘬍",
      "O": "𘬎",
      "P": "𘬏",
      "Q": "𘬐",
      "R": "𘬑",
      "S": "𘬒",
      "T": "𘬓",
      "U": "𘬔",
      "V": "𘬕",
      "W": "𘬖",
      "X": "𘬗",
      "Y": "𘬘",
      "Z": "𘬙"
    },
    "digits": null,
    "digraphs": {
      "CH": "𘬚",
      "SH": "𘬛",
      "TH": "𘬜",
      "KH": "𘬝",
      "GH": "𘬞",
      "PH": "𘬟",
      "OU": "𘬠",
      "AN": "𘬡",
      "ON": "𘬢",
      "QU": "𘬣"
    },
    "cv": {},
    "atbash": null
  },
  "vertical": {
    "className": "font-noto-khitan-small-script-vertical",
    "letters": {
      "A": "𘬀",
      "B": "𘬁",
      "C": "𘬂",
      "D": "𘬃",
      "E": "𘬄",
      "F": "𘬅",
      "G": "𘬆",
      "H": "𘬇",
      "I": "𘬈",
      "J": "𘬉",
      "K": "𘬊",
      "L": "𘬋",
      "M": "𘬌",
      "N": "𘬍",
      "O": "𘬎",
      "P": "𘬏",
      "Q": "𘬐",
      "R": "𘬑",
      "S": "𘬒",
      "T": "𘬓",
      "U": "𘬔",
      "V": "𘬕",
      "W": "𘬖",
      "X": "𘬗",
      "Y": "𘬘",
      "Z": "𘬙"
    },
    "digits": null,
    "digraphs": {
      "CH": "𘬚",
      "SH": "𘬛",
      "TH": "𘬜",
      "KH": "𘬝",
      "GH": "𘬞",
      "PH": "𘬟",
      "OU": "𘬠",
      "AN": "𘬡",
      "ON": "𘬢",
      "QU": "𘬣"
    },
    "cv": {},
    "atbash": null
  },
  "rotated": {
    "className": "font-noto-khitan-small-script-rotated",
    "letters": {
      "A": "𘬀",
      "B": "𘬁",
      "C": "𘬂",
      "D": "𘬃",
      "E": "𘬄",
      "F": "𘬅",
      "G": "𘬆",
      "H": "𘬇",
      "I": "𘬈",
      "J": "𘬉",
      "K": "𘬊",
      "L": "𘬋",
      "M": "𘬌",
      "N": "𘬍",
      "O": "𘬎",
      "P": "𘬏",
      "Q": "𘬐",
      "R": "𘬑",
      "S": "𘬒",
      "T": "𘬓",
      "U": "𘬔",
      "V": "𘬕",
      "W": "𘬖",
      "X": "𘬗",
      "Y": "𘬘",
      "Z": "𘬙"
    },
    "digits": null,
    "digraphs": {
      "CH": "𘬚",
      "SH": "𘬛",
      "TH": "𘬜",
      "KH": "𘬝",
      "GH": "𘬞",
      "PH": "𘬟",
      "OU": "𘬠",
      "AN": "𘬡",
      "ON": "𘬢",
      "QU": "𘬣"
    },
    "cv": {},
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "serif";




function invertTable(rec: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (!out[v]) out[v] = k;
  }
  return out;
}

function getVariantKey(options: GeneratedCipherOptions = {}): string {
  const raw = String(options["khitansmallscriptFont"] ?? DEFAULT_VARIANT_KEY);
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
    key: "khitansmallscriptFont",
    label: 'Variante / Police',
    type: 'select',
    defaultValue: "serif",
    renderAsFontPicker: true,
    options: [
      {
        value: "serif",
        label: "Noto Serif Khitan Small Script",
        fontClass: "font-noto-khitan-small-script-serif",
        previewText: "𘬒𘬂𘬎𘬔𘬓",
        previewNote: "Noto SerifKhitanSmallScript",
      },
      {
        value: "vertical",
        label: "Noto Fangsong KSS Vertical",
        fontClass: "font-noto-khitan-small-script-vertical",
        previewText: "𘬒𘬂𘬎𘬔𘬓",
        previewNote: "Noto FangsongKSSVertical",
      },
      {
        value: "rotated",
        label: "Noto Fangsong KSS Rotated",
        fontClass: "font-noto-khitan-small-script-rotated",
        previewText: "𘬒𘬂𘬎𘬔𘬓",
        previewNote: "Noto FangsongKSSRotated",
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
    title: "Khitan (Serif / Vertical / Rotatif)",
    subtitle: "3 polices impériales Liao regroupées (Serif, Vertical, Rotatif) 𘬀–𘳕",
    explanation: "Écriture secrète de la dynastie Liao (Xe–XIIe s.) inspirée des caractères chinois mais indéchiffrable par les lettrés Han. Regroupe les 3 polices Noto/Fangsong.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "khitan_small_script",
  name: "Petite Écriture Khitan",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
