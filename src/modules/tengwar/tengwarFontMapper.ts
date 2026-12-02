/**
 * Tengwar Font Encoding Mapper (CSUR PUA U+E000..U+E07F & Dan Smith QWERTY)
 * Maps TengwarGlyphToken[] AST produced by Tecendil / Black Speech into:
 * - CSUR Private Use Area codepoints (Tengwar Artano, Alcarin, Eldamar CSUR, Formal CSUR, FreeMono, Miriel, Hanno, Racina, Annatar CSUR, Constructium)
 * - Legacy Dan Smith QWERTY encoding with 4-tier tehta width matching (Tengwar Annatar, Annatar Italic, Parmaite, Noldor, Quenya, Sindarin, Gothika, Elfic Caslin)
 */
import type { TengwarGlyphToken } from './tecendilEngine';

export type TengwarFontChoice =
  | 'svg'
  | 'svg_ring'
  | 'artano'
  | 'alcarin'
  | 'annatar_italic'
  | 'annatar'
  | 'annatar_bold'
  | 'annatar_bold_italic'
  | 'annatar_csur'
  | 'eldamar'
  | 'formal'
  | 'parmaite'
  | 'noldor'
  | 'noldor_cz'
  | 'quenya'
  | 'sindarin'
  | 'sindarin_cz'
  | 'miriel'
  | 'hanno'
  | 'racina'
  | 'gothika'
  | 'elfic_caslin'
  | 'freemono'
  | 'telcontar'
  | 'constructium';

export interface TengwarFontMeta {
  id: TengwarFontChoice;
  label: string;
  encoding: 'svg' | 'csur' | 'dan_smith';
  cssClass: string;
  previewNote?: string;
}

const CSUR_SPECIMEN = '\uE024\uE003\uE04A\uE02E\uE04C\uE000';
const DS_SPECIMEN = '8zJ`N1#';

export const TENGWAR_FONT_CATALOG: TengwarFontMeta[] = [
  { id: 'svg', label: 'Calligraphie vectorielle (SVG)', encoding: 'svg', cssClass: '', previewNote: 'SVG' },
  { id: 'svg_ring', label: 'Calligraphie Anneau Unique (SVG italique)', encoding: 'svg', cssClass: '', previewNote: 'SVG' },
  { id: 'artano', label: 'Tengwar Artano (Anneau)', encoding: 'csur', cssClass: 'font-tengwar-artano', previewNote: 'CSUR' },
  { id: 'alcarin', label: 'Alcarin Tengwar (Classique)', encoding: 'csur', cssClass: 'font-tengwar-alcarin', previewNote: 'CSUR' },
  { id: 'annatar_italic', label: 'Tengwar Annatar Italic', encoding: 'dan_smith', cssClass: 'font-tengwar-annatar-italic', previewNote: 'Dan Smith' },
  { id: 'annatar_bold_italic', label: 'Tengwar Annatar Bold Italic', encoding: 'dan_smith', cssClass: 'font-tengwar-annatar-bold-italic', previewNote: 'Dan Smith' },
  { id: 'annatar', label: 'Tengwar Annatar', encoding: 'dan_smith', cssClass: 'font-tengwar-annatar', previewNote: 'Dan Smith' },
  { id: 'annatar_bold', label: 'Tengwar Annatar Bold', encoding: 'dan_smith', cssClass: 'font-tengwar-annatar-bold', previewNote: 'Dan Smith' },
  { id: 'annatar_csur', label: 'Tengwar Annatar (CSUR)', encoding: 'csur', cssClass: 'font-tengwar-annatar-csur', previewNote: 'CSUR' },
  { id: 'eldamar', label: 'Tengwar Eldamar', encoding: 'csur', cssClass: 'font-tengwar-eldamar', previewNote: 'CSUR' },
  { id: 'formal', label: 'Tengwar Formal', encoding: 'csur', cssClass: 'font-tengwar-formal', previewNote: 'CSUR' },
  { id: 'parmaite', label: 'Tengwar Parmaite', encoding: 'dan_smith', cssClass: 'font-tengwar-parmaite', previewNote: 'Dan Smith' },
  { id: 'noldor', label: 'Tengwar Noldor', encoding: 'dan_smith', cssClass: 'font-tengwar-noldor', previewNote: 'Dan Smith' },
  { id: 'noldor_cz', label: 'Tengwar Noldor (CZ)', encoding: 'dan_smith', cssClass: 'font-tengwar-noldor-cz', previewNote: 'Dan Smith' },
  { id: 'quenya', label: 'Tengwar Quenya', encoding: 'dan_smith', cssClass: 'font-tengwar-quenya', previewNote: 'Dan Smith' },
  { id: 'sindarin', label: 'Tengwar Sindarin', encoding: 'dan_smith', cssClass: 'font-tengwar-sindarin', previewNote: 'Dan Smith' },
  { id: 'sindarin_cz', label: 'Tengwar Sindarin (CZ)', encoding: 'dan_smith', cssClass: 'font-tengwar-sindarin-cz', previewNote: 'Dan Smith' },
  { id: 'miriel', label: 'Tengwar Míriel', encoding: 'csur', cssClass: 'font-tengwar-miriel', previewNote: 'CSUR' },
  { id: 'hanno', label: 'Tengwar Hanno', encoding: 'csur', cssClass: 'font-tengwar-hanno', previewNote: 'CSUR' },
  { id: 'racina', label: 'Tengwar Rácina', encoding: 'csur', cssClass: 'font-tengwar-racina', previewNote: 'CSUR' },
  { id: 'gothika', label: 'Tengwar Gothika', encoding: 'dan_smith', cssClass: 'font-tengwar-gothika', previewNote: 'Dan Smith' },
  { id: 'elfic_caslin', label: 'Elfic Caslin', encoding: 'dan_smith', cssClass: 'font-tengwar-caslin', previewNote: 'Dan Smith' },
  { id: 'freemono', label: 'FreeMonoTengwar', encoding: 'csur', cssClass: 'font-tengwar-freemono', previewNote: 'CSUR' },
  { id: 'telcontar', label: 'Tengwar Telcontar', encoding: 'csur', cssClass: 'font-tengwar-telcontar', previewNote: 'CSUR' },
  { id: 'constructium', label: 'Constructium', encoding: 'csur', cssClass: 'font-tengwar-constructium', previewNote: 'CSUR' },
];

export const TENGWAR_FONT_META_MAP: Record<string, TengwarFontMeta> = Object.fromEntries(
  TENGWAR_FONT_CATALOG.map((m) => [m.id, m]),
);

function toSelectOption(m: TengwarFontMeta) {
  return {
    value: m.id,
    label: m.label,
    fontClass: m.cssClass || undefined,
    previewText:
      m.encoding === 'svg'
        ? 'Calligraphie vectorielle SVG'
        : m.encoding === 'dan_smith'
          ? DS_SPECIMEN
          : CSUR_SPECIMEN,
    previewNote: m.previewNote,
  };
}

export const TENGWAR_FONT_SELECT_OPTIONS = TENGWAR_FONT_CATALOG.filter((m) => m.id !== 'svg_ring').map(
  toSelectOption,
);

const NOIR_PARLER_FONT_IDS: TengwarFontChoice[] = [
  'svg_ring',
  'annatar_italic',
  'annatar_bold_italic',
  'artano',
  'alcarin',
  'annatar',
  'annatar_bold',
  'annatar_csur',
  'eldamar',
  'formal',
  'gothika',
  'racina',
  'parmaite',
];

export const NOIR_PARLER_FONT_SELECT_OPTIONS = NOIR_PARLER_FONT_IDS.map((id) =>
  toSelectOption(TENGWAR_FONT_META_MAP[id]),
);

export function isTengwarSvgFont(fontChoice?: string): boolean {
  return !fontChoice || fontChoice === 'svg' || fontChoice === 'svg_ring';
}

export function getTengwarFontCssClass(fontChoice?: string): string {
  if (!fontChoice) return '';
  return TENGWAR_FONT_META_MAP[fontChoice]?.cssClass || '';
}

// ── CSUR Private Use Area (U+E000..U+E07F) ─────────────────────────────────
const CSUR_BASE_MAP: Record<string, string> = {
  tinco: '\uE000',
  parma: '\uE001',
  calma: '\uE002',
  quesse: '\uE003',
  ando: '\uE004',
  umbar: '\uE005',
  anga: '\uE006',
  ungwe: '\uE007',
  thuule: '\uE008',
  formen: '\uE009',
  harma: '\uE00A',
  hwesta: '\uE00B',
  anto: '\uE00C',
  ampa: '\uE00D',
  anca: '\uE00E',
  unque: '\uE00F',
  nuumen: '\uE010',
  malta: '\uE011',
  noldo: '\uE012',
  nwalme: '\uE013',
  oore: '\uE014',
  vala: '\uE015',
  anna: '\uE016',
  vilya: '\uE017',
  'extended-tinco': '\uE018',
  'extended-parma': '\uE019',
  'extended-calma': '\uE01A',
  'extended-quesse': '\uE01B',
  'extended-ando': '\uE01C',
  'extended-umbar': '\uE01D',
  'extended-anga': '\uE01E',
  'extended-ungwe': '\uE01F',
  roomen: '\uE020',
  arda: '\uE021',
  lambe: '\uE022',
  alda: '\uE023',
  silme: '\uE024',
  'alt-silme': '\uE024',
  'silme-nuquerna': '\uE025',
  'alt-silme-nuquerna': '\uE025',
  esse: '\uE026',
  'alt-esse': '\uE026',
  'esse-nuquerna': '\uE027',
  hyarmen: '\uE028',
  'hwesta-sindarinwa': '\uE029',
  yanta: '\uE02A',
  uure: '\uE02B',
  aara: '\uE02C',
  halla: '\uE02D',
  telco: '\uE02E',
  'short-carrier': '\uE02E',
  'long-carrier': '\uE02C',
  osse: '\uE032',
  'the-shorthand': '\uE01C',
  'of-shorthand': '\uE01D',
  'of-the-shorthand': '\uE01D',
  'and-shorthand': '\uE004',
  // Punctuation & Numerals
  pusta: '\uE060',
  'double-pusta': '\uE061',
  colon: '\uE063',
  dash: '\uE069',
  zero: '\uE070',
  one: '\uE071',
  two: '\uE072',
  three: '\uE073',
  four: '\uE074',
  five: '\uE075',
  six: '\uE076',
  seven: '\uE077',
  eight: '\uE078',
  nine: '\uE079',
};

const CSUR_TEHTA_MAP: Record<string, string> = {
  'triple-dot-above': '\uE040',
  'reversed-triple-dot-above': '\uE041',
  'double-dot-above': '\uE042',
  'double-dot-below': '\uE043',
  'dot-above': '\uE044',
  'dot-below': '\uE045',
  acute: '\uE046',
  'double-acute': '\uE046\uE046',
  grave: '\uE048',
  'right-curl': '\uE04A',
  'double-right-curl': '\uE04A\uE04A',
  'left-curl': '\uE04C',
  'double-left-curl': '\uE04C\uE04C',
  breve: '\uE04E',
  'triple-dot-below': '\uE04F',
  'bar-above': '\uE050',
  'over-bar': '\uE050',
  'bar-below': '\uE051',
  'bar-inside': '\uE051',
  'tilde-above': '\uE052',
  'over-twist': '\uE058',
  'right-curl-below': '\uE057',
  'dot-inside': '\uE045',
  'double-dot-inside': '\uE043',
  'ring-below': '\uE056',
  'yanta-above': '\uE04E',
};

// ── Dan Smith QWERTY Mapping ────────────────────────────────────────────────
type TehtaWidthTier = 'wide' | 'medium' | 'narrow' | 'carrier';

const DS_BASE_MAP: Record<string, { ch: string; tier: TehtaWidthTier; isLambe?: boolean }> = {
  tinco: { ch: '1', tier: 'medium' },
  parma: { ch: 'q', tier: 'medium' },
  calma: { ch: 'a', tier: 'medium' },
  quesse: { ch: 'z', tier: 'medium' },
  ando: { ch: '2', tier: 'wide' },
  umbar: { ch: 'w', tier: 'wide' },
  anga: { ch: 's', tier: 'wide' },
  ungwe: { ch: 'x', tier: 'wide' },
  thuule: { ch: '3', tier: 'narrow' },
  formen: { ch: 'e', tier: 'narrow' },
  harma: { ch: 'd', tier: 'narrow' },
  hwesta: { ch: 'c', tier: 'narrow' },
  anto: { ch: '4', tier: 'wide' },
  ampa: { ch: 'r', tier: 'wide' },
  anca: { ch: 'f', tier: 'wide' },
  unque: { ch: 'v', tier: 'wide' },
  nuumen: { ch: '5', tier: 'wide' },
  malta: { ch: 't', tier: 'wide' },
  noldo: { ch: 'g', tier: 'wide' },
  nwalme: { ch: 'b', tier: 'wide' },
  oore: { ch: '6', tier: 'medium' },
  vala: { ch: 'y', tier: 'medium' },
  anna: { ch: 'h', tier: 'medium' },
  vilya: { ch: 'n', tier: 'medium' },
  'extended-tinco': { ch: '!', tier: 'narrow' },
  'extended-parma': { ch: 'Q', tier: 'narrow' },
  'extended-calma': { ch: 'A', tier: 'narrow' },
  'extended-quesse': { ch: 'Z', tier: 'narrow' },
  'extended-ando': { ch: '@', tier: 'wide' },
  'extended-umbar': { ch: 'W', tier: 'wide' },
  'extended-anga': { ch: 'S', tier: 'wide' },
  'extended-ungwe': { ch: 'X', tier: 'wide' },
  roomen: { ch: '7', tier: 'medium' },
  arda: { ch: 'u', tier: 'wide' },
  lambe: { ch: 'j', tier: 'wide', isLambe: true },
  alda: { ch: 'm', tier: 'wide' },
  silme: { ch: '8', tier: 'medium' },
  'alt-silme': { ch: '8', tier: 'medium' },
  'silme-nuquerna': { ch: 'i', tier: 'medium' },
  'alt-silme-nuquerna': { ch: 'i', tier: 'medium' },
  esse: { ch: 'k', tier: 'wide' },
  'alt-esse': { ch: 'k', tier: 'wide' },
  'esse-nuquerna': { ch: ',', tier: 'wide' },
  hyarmen: { ch: '9', tier: 'narrow' },
  'hwesta-sindarinwa': { ch: 'o', tier: 'medium' },
  yanta: { ch: 'l', tier: 'medium' },
  uure: { ch: '.', tier: 'medium' },
  telco: { ch: '`', tier: 'carrier' },
  'short-carrier': { ch: '`', tier: 'carrier' },
  aara: { ch: '~', tier: 'carrier' },
  'long-carrier': { ch: '~', tier: 'carrier' },
  halla: { ch: '0', tier: 'carrier' },
  osse: { ch: ']', tier: 'medium' },
  'the-shorthand': { ch: '@', tier: 'wide' },
  'of-shorthand': { ch: 'W', tier: 'wide' },
  'of-the-shorthand': { ch: 'W', tier: 'wide' },
  'and-shorthand': { ch: '2', tier: 'wide' },
  pusta: { ch: 'º', tier: 'carrier' },
  'double-pusta': { ch: '-', tier: 'carrier' },
  colon: { ch: '¬', tier: 'carrier' },
  dash: { ch: '-', tier: 'carrier' },
  zero: { ch: 'ð', tier: 'carrier' },
  one: { ch: 'ñ', tier: 'carrier' },
  two: { ch: 'ò', tier: 'carrier' },
  three: { ch: 'ó', tier: 'carrier' },
  four: { ch: 'ô', tier: 'carrier' },
  five: { ch: 'õ', tier: 'carrier' },
  six: { ch: 'ö', tier: 'carrier' },
  seven: { ch: '÷', tier: 'carrier' },
  eight: { ch: 'ø', tier: 'carrier' },
  nine: { ch: 'ù', tier: 'carrier' },
};

// Dan Smith tehta keys per width tier: [wide, medium, narrow, carrier]
const DS_TEHTA_TIERS: Record<string, [string, string, string, string]> = {
  'triple-dot-above': ['#', 'E', 'D', 'C'],
  'reversed-triple-dot-above': ['#', 'E', 'D', 'C'],
  acute: ['$', 'R', 'F', 'V'],
  'double-acute': ['$', 'R', 'F', 'V'],
  grave: ['$', 'R', 'F', 'V'],
  'dot-above': ['%', 'T', 'G', 'B'],
  'double-dot-above': ['Ô', 'Õ', 'Ö', '×'],
  'right-curl': ['U', 'J', 'U', 'M'],
  'double-right-curl': ['U', 'J', 'U', 'M'],
  'left-curl': ['Y', 'H', 'Y', 'N'],
  'double-left-curl': ['Y', 'H', 'Y', 'N'],
  breve: ['%', 'T', 'G', 'B'],
  'bar-above': ['P', 'P', 'P', 'P'],
  'over-bar': ['P', 'P', 'P', 'P'],
  'tilde-above': ['[', '[', '[', '['],
  'over-twist': ['[', '[', '[', '['],
  'bar-below': [';', ':', ':', ';'],
  'bar-inside': [';', ':', ':', ';'],
  'dot-below': ['Ê', 'Ë', 'Ì', 'Í'],
  'double-dot-below': ['Î', 'Ï', 'Ï', 'Î'],
  'right-curl-below': ['+', '+', '+', '+'],
};

export function tokensToCsur(tokens: TengwarGlyphToken[]): string {
  const out: string[] = [];
  for (const tok of tokens) {
    if (tok.kind === 'space') {
      out.push(' ');
      continue;
    }
    if (tok.kind === 'newline') {
      out.push('\n');
      continue;
    }
    if (tok.base === 'hook' || tok.base === 'hook-looped-left' || tok.base === 'lifted-hook') {
      out.push('\uE05C');
      continue;
    }
    const baseChar = CSUR_BASE_MAP[tok.base] ?? '\uE02E';
    out.push(baseChar);
    for (const t of tok.tehtar) {
      const mapped = CSUR_TEHTA_MAP[t];
      if (mapped) out.push(mapped);
    }
  }
  return out.join('');
}

export function tokensToDanSmith(tokens: TengwarGlyphToken[]): string {
  const tierIndex: Record<TehtaWidthTier, number> = {
    wide: 0,
    medium: 1,
    narrow: 2,
    carrier: 3,
  };
  const out: string[] = [];
  for (const tok of tokens) {
    if (tok.kind === 'space') {
      out.push(' ');
      continue;
    }
    if (tok.kind === 'newline') {
      out.push('\n');
      continue;
    }
    if (tok.base === 'hook' || tok.base === 'hook-looped-left' || tok.base === 'lifted-hook') {
      out.push(')');
      continue;
    }
    const baseInfo = DS_BASE_MAP[tok.base] ?? { ch: '`', tier: 'carrier' as TehtaWidthTier };
    out.push(baseInfo.ch);
    const idx = tierIndex[baseInfo.tier];
    for (const t of tok.tehtar) {
      if (baseInfo.isLambe && t === 'right-curl') {
        out.push('&');
        continue;
      }
      if (baseInfo.isLambe && t === 'left-curl') {
        out.push('^');
        continue;
      }
      const row = DS_TEHTA_TIERS[t];
      if (row) {
        out.push(row[idx]);
      }
    }
  }
  return out.join('');
}

export function formatTokensForTengwarFont(
  tokens: TengwarGlyphToken[],
  literalFallback: string,
  fontChoice?: string,
): string {
  if (!fontChoice || isTengwarSvgFont(fontChoice)) {
    return literalFallback;
  }
  const meta = TENGWAR_FONT_META_MAP[fontChoice];
  if (meta?.encoding === 'dan_smith') {
    return tokensToDanSmith(tokens);
  }
  return tokensToCsur(tokens);
}

// ── Reverse CSUR & Dan Smith -> Tengwar Literal Converter for Decoder ───────
const CSUR_TO_BASE: Record<string, string> = {
  ...Object.fromEntries(Object.entries(CSUR_BASE_MAP).map(([k, v]) => [v, k])),
};
const CSUR_TO_TEHTA: Record<string, string> = {
  '\uE040': 'triple-dot-above',
  '\uE041': 'reversed-triple-dot-above',
  '\uE042': 'double-dot-above',
  '\uE043': 'double-dot-below',
  '\uE044': 'dot-above',
  '\uE045': 'dot-below',
  '\uE046': 'acute',
  '\uE048': 'grave',
  '\uE04A': 'right-curl',
  '\uE04C': 'left-curl',
  '\uE04E': 'breve',
  '\uE04F': 'triple-dot-below',
  '\uE050': 'bar-above',
  '\uE051': 'bar-below',
  '\uE052': 'tilde-above',
  '\uE057': 'right-curl-below',
  '\uE058': 'over-twist',
  '\uE05C': 'hook',
};

export function csurToTengwarLiterals(input: string): string {
  const chars = Array.from(input);
  const out: string[] = [];
  for (const ch of chars) {
    if (ch === ' ' || ch === '\n' || ch === '\t') {
      out.push(ch);
      continue;
    }
    if (ch === '\uE05C') {
      out.push('{hook}');
      continue;
    }
    if (CSUR_TO_TEHTA[ch]) {
      out.push(`[${CSUR_TO_TEHTA[ch]}]`);
      continue;
    }
    if (CSUR_TO_BASE[ch]) {
      out.push(`{${CSUR_TO_BASE[ch]}}`);
      continue;
    }
    out.push(ch);
  }
  return out.join('');
}

const DS_CHAR_TO_BASE: Record<string, string> = Object.fromEntries(
  Object.entries(DS_BASE_MAP).map(([k, v]) => [v.ch, k]),
);
const DS_CHAR_TO_TEHTA: Record<string, string> = {
  '#': 'triple-dot-above',
  E: 'triple-dot-above',
  D: 'triple-dot-above',
  C: 'triple-dot-above',
  $: 'acute',
  R: 'acute',
  F: 'acute',
  V: 'acute',
  '%': 'dot-above',
  T: 'dot-above',
  G: 'dot-above',
  B: 'dot-above',
  'Ô': 'double-dot-above',
  'Õ': 'double-dot-above',
  'Ö': 'double-dot-above',
  '×': 'double-dot-above',
  U: 'right-curl',
  J: 'right-curl',
  M: 'right-curl',
  '&': 'right-curl',
  Y: 'left-curl',
  H: 'left-curl',
  N: 'left-curl',
  '^': 'left-curl',
  P: 'bar-above',
  '[': 'over-twist',
  ';': 'bar-below',
  ':': 'bar-below',
  'Ê': 'dot-below',
  'Ë': 'dot-below',
  'Ì': 'dot-below',
  'Í': 'dot-below',
  'Î': 'double-dot-below',
  'Ï': 'double-dot-below',
  '+': 'right-curl-below',
  ')': 'hook',
};

export function danSmithToTengwarLiterals(input: string): string {
  const out: string[] = [];
  for (const ch of Array.from(input)) {
    if (ch === ' ' || ch === '\n' || ch === '\t') {
      out.push(ch);
      continue;
    }
    if (ch === ')') {
      out.push('{hook}');
      continue;
    }
    if (DS_CHAR_TO_TEHTA[ch]) {
      out.push(`[${DS_CHAR_TO_TEHTA[ch]}]`);
      continue;
    }
    if (DS_CHAR_TO_BASE[ch]) {
      out.push(`{${DS_CHAR_TO_BASE[ch]}}`);
      continue;
    }
    out.push(ch);
  }
  return out.join('');
}
