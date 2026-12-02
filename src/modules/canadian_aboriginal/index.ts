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
  "noto_canadian": {
    "className": "font-noto-canadian-aboriginal-noto-canadian",
    "letters": {
      "A": "ᐁ",
      "B": "ᐂ",
      "C": "ᐃ",
      "D": "ᐄ",
      "E": "ᐅ",
      "F": "ᐆ",
      "G": "ᐇ",
      "H": "ᐈ",
      "I": "ᐉ",
      "J": "ᐊ",
      "K": "ᐋ",
      "L": "ᐌ",
      "M": "ᐍ",
      "N": "ᐎ",
      "O": "ᐏ",
      "P": "ᐐ",
      "Q": "ᐑ",
      "R": "ᐒ",
      "S": "ᐓ",
      "T": "ᐔ",
      "U": "ᐕ",
      "V": "ᐖ",
      "W": "ᐗ",
      "X": "ᐘ",
      "Y": "ᐙ",
      "Z": "ᐚ"
    },
    "digits": null,
    "digraphs": {
      "CH": "ᐛ",
      "SH": "ᐜ",
      "TH": "ᐝ",
      "KH": "ᐞ",
      "GH": "ᐟ",
      "PH": "ᐠ",
      "OU": "ᐡ",
      "AN": "ᐢ",
      "ON": "ᐣ",
      "QU": "ᐤ"
    },
    "cv": {
      "KA": "ᐛ",
      "KE": "ᐜ",
      "KI": "ᐝ",
      "KO": "ᐞ",
      "KU": "ᐟ",
      "MA": "ᐠ",
      "ME": "ᐡ",
      "MI": "ᐢ",
      "MO": "ᐣ",
      "MU": "ᐤ",
      "NA": "ᐥ",
      "NE": "ᐦ",
      "NI": "ᐧ",
      "NO": "ᐨ",
      "NU": "ᐩ",
      "PA": "ᐪ",
      "PE": "ᐫ",
      "PI": "ᐬ",
      "PO": "ᐭ",
      "PU": "ᐮ",
      "RA": "ᐯ",
      "RE": "ᐰ",
      "RI": "ᐱ",
      "RO": "ᐲ",
      "RU": "ᐳ",
      "SA": "ᐴ",
      "SE": "ᐵ",
      "SI": "ᐶ",
      "SO": "ᐷ",
      "SU": "ᐸ",
      "TA": "ᐹ",
      "TE": "ᐺ",
      "TI": "ᐻ",
      "TO": "ᐼ",
      "TU": "ᐽ",
      "WA": "ᐾ",
      "WE": "ᐿ",
      "WI": "ᑀ",
      "WO": "ᑁ",
      "WU": "ᑂ",
      "LA": "ᑃ",
      "LE": "ᑄ",
      "LI": "ᑅ",
      "LO": "ᑆ",
      "LU": "ᑇ",
      "DA": "ᑈ",
      "DE": "ᑉ",
      "DI": "ᑊ",
      "DO": "ᑋ",
      "DU": "ᑌ",
      "BA": "ᑍ",
      "BE": "ᑎ",
      "BI": "ᑏ",
      "BO": "ᑐ",
      "BU": "ᑑ",
      "GA": "ᑒ",
      "GE": "ᑓ",
      "GI": "ᑔ",
      "GO": "ᑕ",
      "GU": "ᑖ"
    },
    "atbash": null
  }
};
const DEFAULT_VARIANT_KEY = "noto_canadian";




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
    title: "Syllabaire Canadien (Inuktitut/Cris)",
    subtitle: "Triangles orientés des nations Cris, Inuktitut & Ojibwé (ᐁ–ᙿ)",
    explanation: "Système géométrique brillant où chaque orientation d’un triangle (haut, bas, gauche, droite) indique la voyelle de la syllabe ! Utilisé en Inuktitut et en Cris.",
    valueClass,
    pairs,
    ...(digitsPairs ? { digitsPairs } : {}),
    ...(extraGroups.length > 0 ? { extraGroups } : {}),
  };
}

export default {
  id: "canadian_aboriginal",
  name: "Syllabaire Autochtone Canadien",
  capability: "alphabetic",
  settings: SETTINGS,
  encode,
  decode,
  getFontClass,
  getAnnexeData,
};
