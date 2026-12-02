import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MappingMode = "syllabic" | "reversible";

export interface GeneratedCipherOptions {
  mappingMode?: MappingMode;
  nushuFont?: string;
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
  "traditional": {
    "className": "font-noto-nushu-traditional",
    "letters": {
      "A": "𛅰",
      "B": "𛅱",
      "C": "𛅲",
      "D": "𛅳",
      "E": "𛅴",
      "F": "𛅵",
      "G": "𛅶",
      "H": "𛅷",
      "I": "𛅸",
      "J": "𛅹",
      "K": "𛅺",
      "L": "𛅻",
      "M": "𛅼",
      "N": "𛅽",
      "O": "𛅾",
      "P": "𛅿",
      "Q": "𛆀",
      "R": "𛆁",
      "S": "𛆂",
      "T": "𛆃",
      "U": "𛆄",
      "V": "𛆅",
      "W": "𛆆",
      "X": "𛆇",
      "Y": "𛆈",
      "Z": "𛆉"
    },
    "digits": null,
    "digraphs": {
      "CH": "𛆊",
      "SH": "𛆋",
      "TH": "𛆌",
      "KH": "𛆍",
      "GH": "𛆎",
      "PH": "𛆏",
      "OU": "𛆐",
      "AN": "𛆑",
      "ON": "𛆒",
      "QU": "𛆓"
    },
    "cv": {
      "KA": "𛆊",
      "KE": "𛆋",
      "KI": "𛆌",
      "KO": "𛆍",
      "KU": "𛆎",
      "MA": "𛆏",
      "ME": "𛆐",
      "MI": "𛆑",
      "MO": "𛆒",
      "MU": "𛆓",
      "NA": "𛆔",
      "NE": "𛆕",
      "NI": "𛆖",
      "NO": "𛆗",
      "NU": "𛆘",
      "PA": "𛆙",
      "PE": "𛆚",
      "PI": "𛆛",
      "PO": "𛆜",
      "PU": "𛆝",
      "RA": "𛆞",
      "RE": "𛆟",
      "RI": "𛆠",
      "RO": "𛆡",
      "RU": "𛆢",
      "SA": "𛆣",
      "SE": "𛆤",
      "SI": "𛆥",
      "SO": "𛆦",
      "SU": "𛆧",
      "TA": "𛆨",
      "TE": "𛆩",
      "TI": "𛆪",
      "TO": "𛆫",
      "TU": "𛆬",
      "WA": "𛆭",
      "WE": "𛆮",
      "WI": "𛆯",
      "WO": "𛆰",
      "WU": "𛆱",
      "LA": "𛆲",
      "LE": "𛆳",
      "LI": "𛆴",
      "LO": "𛆵",
      "LU": "𛆶",
      "DA": "𛆷",
      "DE": "𛆸",
      "DI": "𛆹",
      "DO": "𛆺",
      "DU": "𛆻",
      "BA": "𛆼",
      "BE": "𛆽",
      "BI": "𛆾",
      "BO": "𛆿",
      "BU": "𛇀",
      "GA": "𛇁",
      "GE": "𛇂",
      "GI": "𛇃",
      "GO": "𛇄",
      "GU": "𛇅"
    },
    "atbash": null
  },
  "sans": {
    "className": "font-noto-nushu-sans",
    "letters": {
      "A": "𛅰",
      "B": "𛅱",
      "C": "𛅲",
      "D": "𛅳",
      "E": "𛅴",
      "F": "𛅵",
      "G": "𛅶",
      "H": "𛅷",
      "I": "𛅸",
      "J": "𛅹",
      "K": "𛅺",
      "L": "𛅻",
      "M": "𛅼",
      "N": "𛅽",
      "O": "𛅾",
      "P": "𛅿",
      "Q": "𛆀",
      "R": "𛆁",
      "S": "𛆂",
      "T": "𛆃",
      "U": "𛆄",
      "V": "𛆅",
      "W": "𛆆",
      "X": "𛆇",
      "Y": "𛆈",
      "Z": "𛆉"
    },
    "digits": null,
    "digraphs": {
      "CH": "𛆊",
      "SH": "𛆋",
      "TH": "𛆌",
      "KH": "𛆍",
      "GH": "𛆎",
      "PH": "𛆏",
      "OU": "𛆐",
      "AN": "𛆑",
      "ON": "𛆒",
      "QU": "𛆓"
    },
    "cv": {
      "KA": "𛆊",
      "KE": "𛆋",
      "KI": "𛆌",
      "KO": "𛆍",
      "KU": "𛆎",
      "MA": "𛆏",
      "ME": "𛆐",
      "MI": "𛆑",
      "MO": "𛆒",
      "MU": "𛆓",
      "NA": "𛆔",
      "NE": "𛆕",
      "NI": "𛆖",
      "NO": "𛆗",
      "NU": "𛆘",
      "PA": "𛆙",
      "PE": "𛆚",
      "PI": "𛆛",
      "PO": "𛆜",
      "PU": "𛆝",
      "RA": "𛆞",
      "RE": "𛆟",
      "RI": "𛆠",
      "RO": "𛆡",
      "RU": "𛆢",
      "SA": "𛆣",
      "SE": "𛆤",
      "SI": "𛆥",
      "SO": "𛆦",
      "SU": "𛆧",
      "TA": "𛆨",
      "TE": "𛆩",
      "TI": "𛆪",
      "TO": "𛆫",
      "TU": "𛆬",
      "WA": "𛆭",
      "WE": "𛆮",
      "WI": "𛆯",
      "WO": "𛆰",
      "WU": "𛆱",
      "LA": "𛆲",
      "LE": "𛆳",
      "LI": "𛆴",
      "LO": "𛆵",
      "LU": "𛆶",
      "DA": "𛆷",
      "DE": "𛆸",
      "DI": "𛆹",
      "DO": "𛆺",
      "DU": "𛆻",
      "BA": "𛆼",
      "BE": "𛆽",
      "BI": "𛆾",
      "BO": "𛆿",
      "BU": "𛇀",
      "GA": "𛇁",
      "GE": "𛇂",
      "GI": "𛇃",
      "GO": "𛇄",
      "GU": "𛇅"
    },
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "traditional";




function invertTable(rec: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (!out[v]) out[v] = k;
  }
  return out;
}

function getVariantKey(options: GeneratedCipherOptions = {}): string {
  const raw = String(options["nushuFont"] ?? DEFAULT_VARIANT_KEY);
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
  {
    key: "nushuFont",
    label: 'Variante / Police',
    type: 'select',
    defaultValue: "traditional",
    renderAsFontPicker: true,
    options: [
      {
        value: "traditional",
        label: "Noto Traditional Nushu (Calligraphique)",
        fontClass: "font-noto-nushu-traditional",
        previewText: "𛆂𛅲𛅾𛆄𛆃",
        previewNote: "Noto TraditionalNushu",
      },
      {
        value: "sans",
        label: "Noto Sans Nushu (Linéaire)",
        fontClass: "font-noto-nushu-sans",
        previewText: "𛆂𛅲𛅾𛆄𛆃",
        previewNote: "Noto SansNushu",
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
    title: "Nüshu (Sans & Traditionnel)",
    subtitle: "2 polices regroupées (Sans & Traditionnel) de l’écriture secrète du Hunan (𛅰–𛋻)",
    explanation: "Écriture syllabique secrète transmise exclusivement entre femmes dans le Jiangyong (Hunan, Chine) pour broder des messages et poèmes codés hors de vue des hommes.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "nushu",
  name: "Nüshu (Écriture secrète des femmes)",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
