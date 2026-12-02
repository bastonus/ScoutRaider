import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MappingMode = "reversible" | "phonetic";

export interface GeneratedCipherOptions {
  mappingMode?: MappingMode;
  vithkuqiFont?: string;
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
  "sans": {
    "className": "font-noto-vithkuqi-sans",
    "letters": {
      "A": "𐕰",
      "B": "𐕱",
      "C": "𐕲",
      "D": "𐕳",
      "E": "𐕴",
      "F": "𐕵",
      "G": "𐕶",
      "H": "𐕷",
      "I": "𐕸",
      "J": "𐕹",
      "K": "𐕺",
      "L": "𐕼",
      "M": "𐕽",
      "N": "𐕾",
      "O": "𐕿",
      "P": "𐖀",
      "Q": "𐖁",
      "R": "𐖂",
      "S": "𐖃",
      "T": "𐖄",
      "U": "𐖅",
      "V": "𐖆",
      "W": "𐖇",
      "X": "𐖈",
      "Y": "𐖉",
      "Z": "𐖊"
    },
    "digits": null,
    "digraphs": {
      "CH": "𐖌",
      "SH": "𐖍",
      "TH": "𐖎",
      "KH": "𐖏",
      "GH": "𐖐",
      "PH": "𐖑",
      "OU": "𐖒",
      "AN": "𐖔",
      "ON": "𐖕",
      "QU": "𐖗"
    },
    "cv": {},
    "atbash": null
  },
  "serif": {
    "className": "font-noto-vithkuqi-serif",
    "letters": {
      "A": "𐕰",
      "B": "𐕱",
      "C": "𐕲",
      "D": "𐕳",
      "E": "𐕴",
      "F": "𐕵",
      "G": "𐕶",
      "H": "𐕷",
      "I": "𐕸",
      "J": "𐕹",
      "K": "𐕺",
      "L": "𐕼",
      "M": "𐕽",
      "N": "𐕾",
      "O": "𐕿",
      "P": "𐖀",
      "Q": "𐖁",
      "R": "𐖂",
      "S": "𐖃",
      "T": "𐖄",
      "U": "𐖅",
      "V": "𐖆",
      "W": "𐖇",
      "X": "𐖈",
      "Y": "𐖉",
      "Z": "𐖊"
    },
    "digits": null,
    "digraphs": {
      "CH": "𐖌",
      "SH": "𐖍",
      "TH": "𐖎",
      "KH": "𐖏",
      "GH": "𐖐",
      "PH": "𐖑",
      "OU": "𐖒",
      "AN": "𐖔",
      "ON": "𐖕",
      "QU": "𐖗"
    },
    "cv": {},
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "sans";




function invertTable(rec: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (!out[v]) out[v] = k;
  }
  return out;
}

function getVariantKey(options: GeneratedCipherOptions = {}): string {
  const raw = String(options["vithkuqiFont"] ?? DEFAULT_VARIANT_KEY);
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
    key: "vithkuqiFont",
    label: 'Variante / Police',
    type: 'select',
    defaultValue: "sans",
    renderAsFontPicker: true,
    options: [
      {
        value: "sans",
        label: "Noto Sans Vithkuqi",
        fontClass: "font-noto-vithkuqi-sans",
        previewText: "𐖃𐕲𐕿𐖅𐖄",
        previewNote: "Noto SansVithkuqi",
      },
      {
        value: "serif",
        label: "Noto Serif Vithkuqi",
        fontClass: "font-noto-vithkuqi-serif",
        previewText: "𐖃𐕲𐕿𐖅𐖄",
        previewNote: "Noto SerifVithkuqi",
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
    title: "Vithkuqi (Sans & Serif)",
    subtitle: "2 polices regroupées (Sans & Serif) de l’alphabet inventé par Naum Veqilharxhi (𐖗–𐖿)",
    explanation: "Alphabet original inventé en 1824 par Naum Veqilharxhi (l’« Evetar »), combinant élégance calligraphique et tracés totalement indépendants du latin et du grec.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "vithkuqi",
  name: "Alphabet Vithkuqi (Büthakukye)",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
