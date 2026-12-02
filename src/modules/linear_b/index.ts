import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MappingMode = "syllabic" | "reversible" | "ideograms";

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
  "noto_linear_b": {
    "className": "font-noto-linear-b-noto-linear-b",
    "letters": {
      "A": "𐀀",
      "B": "𐀁",
      "C": "𐀂",
      "D": "𐀃",
      "E": "𐀄",
      "F": "𐀟",
      "G": "𐁜",
      "H": "𐀆",
      "I": "𐁁",
      "J": "𐁊",
      "K": "𐁂",
      "L": "𐀋",
      "M": "𐀐",
      "N": "𐁑",
      "O": "𐀕",
      "P": "𐀚",
      "Q": "𐀠",
      "R": "𐀤",
      "S": "𐀩",
      "T": "𐀮",
      "U": "𐀳",
      "V": "𐁖",
      "W": "𐀸",
      "X": "𐁝",
      "Y": "𐀍",
      "Z": "𐀽"
    },
    "digits": null,
    "digraphs": {
      "CH": "𐀅",
      "SH": "𐀇",
      "TH": "𐀈",
      "KH": "𐀉",
      "GH": "𐀊",
      "PH": "𐀎",
      "OU": "𐀏",
      "AN": "𐀑",
      "ON": "𐀒",
      "QU": "𐀓"
    },
    "cv": {
      "DE": "𐀇",
      "DI": "𐀈",
      "DO": "𐀉",
      "DU": "𐀊",
      "JO": "𐀎",
      "JU": "𐀏",
      "KE": "𐀑",
      "KI": "𐀒",
      "KO": "𐀓",
      "KU": "𐀔",
      "ME": "𐀖",
      "MI": "𐀗",
      "MO": "𐀘",
      "MU": "𐀙",
      "NE": "𐀛",
      "NI": "𐀜",
      "NO": "𐀝",
      "NU": "𐀞",
      "PI": "𐀡",
      "PO": "𐀢",
      "PU": "𐀣",
      "QE": "𐀥",
      "QI": "𐀦",
      "QO": "𐀨",
      "RE": "𐀪",
      "RI": "𐀫",
      "RO": "𐀬",
      "RU": "𐀭",
      "SE": "𐀯",
      "SI": "𐀰",
      "SO": "𐀱",
      "SU": "𐀲",
      "TE": "𐀴",
      "TI": "𐀵",
      "TO": "𐀶",
      "TU": "𐀷",
      "WE": "𐀹",
      "WI": "𐀺",
      "WO": "𐀼",
      "ZE": "𐀿",
      "ZO": "𐁀",
      "BA": "𐁄",
      "BE": "𐁅",
      "BI": "𐁆",
      "BO": "𐁇",
      "BU": "𐁈",
      "GE": "𐁋",
      "GI": "𐁌",
      "GO": "𐁍",
      "GU": "𐁐",
      "LE": "𐁒",
      "LI": "𐁓",
      "LO": "𐁔",
      "LU": "𐁕",
      "VE": "𐁗",
      "VI": "𐁘",
      "VO": "𐁙",
      "VU": "𐁚",
      "FI": "𐁃",
      "FO": "𐁉",
      "FU": "𐁛"
    },
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "noto_linear_b";
const AEGEAN_NUMBERS: { zero: string; tiers: Array<{ base: number; glyphs: string[] }>; reverse: Record<string, number> } = {"zero":"𐄀","tiers":[{"base":10000,"glyphs":["𐄫","𐄬","𐄭","𐄮","𐄯","𐄰","𐄱","𐄲","𐄳"]},{"base":1000,"glyphs":["𐄢","𐄣","𐄤","𐄥","𐄦","𐄧","𐄨","𐄩","𐄪"]},{"base":100,"glyphs":["𐄙","𐄚","𐄛","𐄜","𐄝","𐄞","𐄟","𐄠","𐄡"]},{"base":10,"glyphs":["𐄐","𐄑","𐄒","𐄓","𐄔","𐄕","𐄖","𐄗","𐄘"]},{"base":1,"glyphs":["𐄇","𐄈","𐄉","𐄊","𐄋","𐄌","𐄍","𐄎","𐄏"]}],"reverse":{"𐄀":0,"𐄫":10000,"𐄬":20000,"𐄭":30000,"𐄮":40000,"𐄯":50000,"𐄰":60000,"𐄱":70000,"𐄲":80000,"𐄳":90000,"𐄢":1000,"𐄣":2000,"𐄤":3000,"𐄥":4000,"𐄦":5000,"𐄧":6000,"𐄨":7000,"𐄩":8000,"𐄪":9000,"𐄙":100,"𐄚":200,"𐄛":300,"𐄜":400,"𐄝":500,"𐄞":600,"𐄟":700,"𐄠":800,"𐄡":900,"𐄐":10,"𐄑":20,"𐄒":30,"𐄓":40,"𐄔":50,"𐄕":60,"𐄖":70,"𐄗":80,"𐄘":90,"𐄇":1,"𐄈":2,"𐄉":3,"𐄊":4,"𐄋":5,"𐄌":6,"𐄍":7,"𐄎":8,"𐄏":9}};

const IDEOGRAM_LETTERS: Record<string, string> = {"A":"𐂀","B":"𐂁","C":"𐂂","D":"𐂃","E":"𐂄","F":"𐂅","G":"𐂆","H":"𐂇","I":"𐂈","J":"𐂉","K":"𐂊","L":"𐂋","M":"𐂌","N":"𐂍","O":"𐂎","P":"𐂏","Q":"𐂐","R":"𐂑","S":"𐂒","T":"𐂓","U":"𐂔","V":"𐂕","W":"𐂖","X":"𐂗","Y":"𐂘","Z":"𐂙"};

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
      },
      {
            "value": "ideograms",
            "label": "Idéogrammes mycéniens (𐂀–𐃺)"
      }
],
  },

];

function encodeAegeanNumber(n: number): string {
  if (n === 0) return AEGEAN_NUMBERS.zero;
  const parts: string[] = [];
  let rem = Math.floor(Math.abs(n));
  for (const tier of AEGEAN_NUMBERS.tiers) {
    const count = Math.floor(rem / tier.base);
    if (count > 0 && count <= 9) {
      parts.push(tier.glyphs[count - 1]);
      rem %= tier.base;
    }
  }
  return parts.length > 0 ? parts.join('') : String(n);
}

function decodeAegeanToken(tok: string): string | null {
  if (tok === AEGEAN_NUMBERS.zero) return '0';
  let sum = 0;
  let matched = false;
  for (const ch of Array.from(tok)) {
    const val = AEGEAN_NUMBERS.reverse[ch];
    if (typeof val === 'number') {
      sum += val;
      matched = true;
    } else {
      return null;
    }
  }
  return matched ? String(sum) : null;
}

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

  if (mode === 'ideograms') {
    let out = '';
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (/\d/.test(ch)) {
        const m = clean.slice(i).match(/^\d+/);
        if (m) {
          const val = parseInt(m[0], 10);
          if (!/^0\d+/.test(m[0]) && val >= 0 && val <= 99999) {
            out += encodeAegeanNumber(val);
          } else {
            out += m[0].split('').map((d) => encodeAegeanNumber(Number(d))).join('\u{10101}');
          }
          i += m[0].length - 1;
          continue;
        }
      }
      out += IDEOGRAM_LETTERS[ch] ?? v.letters[ch] ?? ch;
    }
    return out;
  }

  let out = '';
  for (let i = 0; i < clean.length; i++) {
    if (/\d/.test(clean[i]) && mode !== 'reversible') {
      const m = clean.slice(i).match(/^\d+/);
      if (m) {
        const val = parseInt(m[0], 10);
        if (!/^0\d+/.test(m[0]) && val >= 0 && val <= 99999) {
          out += encodeAegeanNumber(val);
        } else {
          out += m[0].split('').map((d) => encodeAegeanNumber(Number(d))).join('\u{10101}');
        }
        i += m[0].length - 1;
        continue;
      }
    }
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
    
    if (/\d/.test(ch)) { out += encodeAegeanNumber(Number(ch)); continue; }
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
    const base = replaceLongestTokens(text, { ...mergedLetters, ...revCv });
    return base
      .replace(/[\u{10107}-\u{10133}\u{10100}]+/gu, (tok) => decodeAegeanToken(tok) ?? tok)
      .replace(/(?<=\d)\u{10101}(?=\d)/gu, '');
  }
  
  if (mode === 'ideograms') {
    const base = replaceLongestTokens(text, { ...mergedLetters, ...invertTable(IDEOGRAM_LETTERS) });
    return base
      .replace(/[\u{10107}-\u{10133}\u{10100}]+/gu, (tok) => decodeAegeanToken(tok) ?? tok)
      .replace(/(?<=\d)\u{10101}(?=\d)/gu, '');
  }
  if (mode === 'reversible') {
    const revDigits: Record<string, string> = { [AEGEAN_NUMBERS.zero]: '0' };
    AEGEAN_NUMBERS.tiers[AEGEAN_NUMBERS.tiers.length - 1].glyphs.forEach((g: string, idx: number) => { revDigits[g] = String(idx + 1); });
    return replaceLongestTokens(text, { ...mergedLetters, ...revDigits });
  }
  const base = replaceLongestTokens(text, mergedLetters);
  return base
    .replace(/[\u{10107}-\u{10133}\u{10100}]+/gu, (tok) => decodeAegeanToken(tok) ?? tok)
    .replace(/(?<=\d)\u{10101}(?=\d)/gu, '');
}

export function getFontClass(options: GeneratedCipherOptions = {}): string {
  return VARIANTS[getVariantKey(options)].className;
}

export function getAnnexeData(options: GeneratedCipherOptions = {}) {
  const v = VARIANTS[getVariantKey(options)];
  const mode: MappingMode = (options.mappingMode ?? "syllabic") as MappingMode;
  const valueClass = v.className;

  const activeLetterMap =
     mode === 'ideograms' ? IDEOGRAM_LETTERS : v.letters;

  const pairs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((ch) => ({
    key: ch,
    value: activeLetterMap[ch] ?? ch,
    valueClass,
  }));

  const digitsPairs = v.digits
    ? '0123456789'.split('').map((d) => ({ key: d, value: v.digits![d], valueClass }))
    : '0123456789'.split('').map((d) => ({ key: d, value: encodeAegeanNumber(Number(d)), valueClass }));

  const extraGroups: Array<{ label: string; pairs: Array<{ key: string; value: string; valueClass?: string }> }> = [];
  if (mode === 'syllabic' && Object.keys(v.cv).length > 0) {
    extraGroups.push({
      label: 'Syllabes (CV)',
      pairs: Object.entries(v.cv).slice(0, 36).map(([k, val]) => ({ key: k, value: val, valueClass })),
    });
  }
  

  return {
    title: "Linéaire B (Mycénien)",
    subtitle: "Syllabaire mycénien (𐀀–𐃺), idéogrammes & chiffres égéens",
    explanation: "Plus ancienne écriture grecque attestée (civilisation mycénienne), déchiffrée par Michael Ventris en 1952. Regroupe syllabaire CV authentique, mode réversible 1:1, idéogrammes mycéniens et chiffres égéens.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "linear_b",
  name: "Linéaire B (Mycénien)",
  capability: "alphanumeric",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
