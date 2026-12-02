import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MappingMode = "reversible" | "phonetic" | "atbash_hebrew";

export interface GeneratedCipherOptions {
  mappingMode?: MappingMode;
  hebrewFont?: string;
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
    "className": "font-noto-hebrew-sans",
    "letters": {
      "A": "א",
      "B": "ב",
      "C": "ג",
      "D": "ד",
      "E": "ה",
      "F": "ו",
      "G": "ז",
      "H": "ח",
      "I": "ט",
      "J": "י",
      "K": "ך",
      "L": "כ",
      "M": "ל",
      "N": "ם",
      "O": "מ",
      "P": "ן",
      "Q": "נ",
      "R": "ס",
      "S": "ע",
      "T": "ף",
      "U": "פ",
      "V": "ץ",
      "W": "צ",
      "X": "ק",
      "Y": "ר",
      "Z": "ש"
    },
    "digits": null,
    "digraphs": {
      "CH": "ת"
    },
    "cv": {},
    "atbash": {
      "A": "ש",
      "B": "ר",
      "C": "ק",
      "D": "צ",
      "E": "ץ",
      "F": "פ",
      "G": "ף",
      "H": "ע",
      "I": "ס",
      "J": "נ",
      "K": "ן",
      "L": "מ",
      "M": "ם",
      "N": "ל",
      "O": "כ",
      "P": "ך",
      "Q": "י",
      "R": "ט",
      "S": "ח",
      "T": "ז",
      "U": "ו",
      "V": "ה",
      "W": "ד",
      "X": "ג",
      "Y": "ב",
      "Z": "א"
    }
  },
  "serif": {
    "className": "font-noto-hebrew-serif",
    "letters": {
      "A": "א",
      "B": "ב",
      "C": "ג",
      "D": "ד",
      "E": "ה",
      "F": "ו",
      "G": "ז",
      "H": "ח",
      "I": "ט",
      "J": "י",
      "K": "ך",
      "L": "כ",
      "M": "ל",
      "N": "ם",
      "O": "מ",
      "P": "ן",
      "Q": "נ",
      "R": "ס",
      "S": "ע",
      "T": "ף",
      "U": "פ",
      "V": "ץ",
      "W": "צ",
      "X": "ק",
      "Y": "ר",
      "Z": "ש"
    },
    "digits": null,
    "digraphs": {
      "CH": "ת"
    },
    "cv": {},
    "atbash": {
      "A": "ש",
      "B": "ר",
      "C": "ק",
      "D": "צ",
      "E": "ץ",
      "F": "פ",
      "G": "ף",
      "H": "ע",
      "I": "ס",
      "J": "נ",
      "K": "ן",
      "L": "מ",
      "M": "ם",
      "N": "ל",
      "O": "כ",
      "P": "ך",
      "Q": "י",
      "R": "ט",
      "S": "ח",
      "T": "ז",
      "U": "ו",
      "V": "ה",
      "W": "ד",
      "X": "ג",
      "Y": "ב",
      "Z": "א"
    }
  },
  "rashi": {
    "className": "font-noto-hebrew-rashi",
    "letters": {
      "A": "א",
      "B": "ב",
      "C": "ג",
      "D": "ד",
      "E": "ה",
      "F": "ו",
      "G": "ז",
      "H": "ח",
      "I": "ט",
      "J": "י",
      "K": "ך",
      "L": "כ",
      "M": "ל",
      "N": "ם",
      "O": "מ",
      "P": "ן",
      "Q": "נ",
      "R": "ס",
      "S": "ע",
      "T": "ף",
      "U": "פ",
      "V": "ץ",
      "W": "צ",
      "X": "ק",
      "Y": "ר",
      "Z": "ש"
    },
    "digits": null,
    "digraphs": {
      "CH": "ת"
    },
    "cv": {},
    "atbash": {
      "A": "ש",
      "B": "ר",
      "C": "ק",
      "D": "צ",
      "E": "ץ",
      "F": "פ",
      "G": "ף",
      "H": "ע",
      "I": "ס",
      "J": "נ",
      "K": "ן",
      "L": "מ",
      "M": "ם",
      "N": "ל",
      "O": "כ",
      "P": "ך",
      "Q": "י",
      "R": "ט",
      "S": "ח",
      "T": "ז",
      "U": "ו",
      "V": "ה",
      "W": "ד",
      "X": "ג",
      "Y": "ב",
      "Z": "א"
    }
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
  const raw = String(options["hebrewFont"] ?? DEFAULT_VARIANT_KEY);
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
      },
      {
            "value": "atbash_hebrew",
            "label": "Atbash biblique (א↔ת, ב↔ש…)"
      }
],
  },
  {
    key: "hebrewFont",
    label: 'Variante / Police',
    type: 'select',
    defaultValue: "sans",
    renderAsFontPicker: true,
    options: [
      {
        value: "sans",
        label: "Noto Sans Hebrew (Carré moderne)",
        fontClass: "font-noto-hebrew-sans",
        previewText: "עגמפף",
        previewNote: "Noto SansHebrew",
      },
      {
        value: "serif",
        label: "Noto Serif Hebrew (Carré traditionnel)",
        fontClass: "font-noto-hebrew-serif",
        previewText: "עגמפף",
        previewNote: "Noto SerifHebrew",
      },
      {
        value: "rashi",
        label: "Noto Rashi Hebrew (Semi-cursif Rachi)",
        fontClass: "font-noto-hebrew-rashi",
        previewText: "עגמפף",
        previewNote: "Noto RashiHebrew",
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
    if (mode === 'atbash_hebrew' && v.atbash && v.atbash[ch]) {
      out += v.atbash[ch];
      continue;
    }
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
  

  if (mode === 'atbash_hebrew' && active.atbash) {
    const revAtbash = invertTable(active.atbash);
    return replaceLongestTokens(text, { ...mergedLetters, ...revAtbash });
  }
  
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
    mode === 'atbash_hebrew' && v.atbash
      ? v.atbash
      :  v.letters;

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
    title: "Hébreu (Sans / Serif / Rachi)",
    subtitle: "3 polices hébraïques (Sans, Serif, Rachi) + mode Atbash biblique (א↔ת)",
    explanation: "Regroupe les trois styles historiques hébraïques (linéale, carré traditionnel et écriture rabbinique semi-cursive de Rachi) avec modes réversible, phonétique et le célèbre chiffre biblique Atbash.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "hebrew",
  name: "Alphabet Hébreu & Atbash Biblique",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
