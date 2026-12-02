/**
 * Runes naines / Cirth (Angerthas) — Standard v1.0
 * Modes: Angerthas Erebor (Le Hobbit), Angerthas Moria (Khazad-dûm), Angerthas Daeron, Cirth Nûrlâm (Noir Parler).
 * Rendu : SVG gravé vectoriel (Certar #1–#60) OU polices embarquées (Cirth Erebor, Cirth Erebor-1, Cirth Erebor-2, Angerthas, Constructium CSUR).
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import {
  renderCirthTokensSVG,
  renderSingleCirthSvgBody,
  type CirthGlyphToken,
} from './cirthSvg';

export type CirthMode =
  | 'angerthas_erebor'
  | 'angerthas_moria'
  | 'angerthas_daeron'
  | 'cirth_nurlam';

export type CirthFontChoice =
  | 'svg'
  | 'cirth_erebor'
  | 'cirth_erebor_1'
  | 'cirth_erebor_2'
  | 'angerthas'
  | 'constructium';

export const CIRTH_FONT_OPTIONS: Array<{
  value: CirthFontChoice;
  label: string;
  cssClass: string;
  previewText?: string;
  previewNote?: string;
}> = [
  { value: 'svg', label: 'Runes gravées vectorielles (SVG)', cssClass: '', previewNote: 'Vectoriel' },
  { value: 'cirth_erebor', label: 'Cirth Erebor (Dan Smith)', cssClass: 'font-cirth-erebor', previewText: '123456', previewNote: 'Dan Smith' },
  { value: 'cirth_erebor_1', label: 'Cirth Erebor-1 (Dan Smith)', cssClass: 'font-cirth-erebor-1', previewText: '123456', previewNote: 'Dan Smith' },
  { value: 'cirth_erebor_2', label: 'Cirth Erebor-2 (Dan Smith)', cssClass: 'font-cirth-erebor-2', previewText: '123456', previewNote: 'Dan Smith' },
  { value: 'angerthas', label: 'Angerthas (classique)', cssClass: 'font-cirth-angerthas', previewText: '123456', previewNote: 'Dan Smith' },
  { value: 'constructium', label: 'Constructium (CSUR Unicode)', cssClass: 'font-cirth-constructium', previewText: '\uE080\uE081\uE082\uE083\uE084\uE085', previewNote: 'CSUR Unicode' },
];

export const CIRTH_FONT_CLASS_MAP: Record<string, string> = Object.fromEntries(
  CIRTH_FONT_OPTIONS.map((o) => [o.value, o.cssClass]),
);

export const CIRTH_SETTINGS: ModuleSettingField[] = [
  {
    key: 'cirthMode',
    label: 'Mode Angerthas',
    type: 'select',
    defaultValue: 'angerthas_erebor',
    options: [
      { value: 'angerthas_erebor', label: 'Angerthas Erebor (Le Hobbit / Balin)' },
      { value: 'angerthas_moria', label: 'Angerthas Moria (Khazad-dûm)' },
      { value: 'angerthas_daeron', label: 'Angerthas Daeron (Sindarin)' },
      { value: 'cirth_nurlam', label: 'Cirth Nûrlâm (Noir Parler)' },
    ],
  },
  {
    key: 'cirthFont',
    label: 'Police Cirth',
    type: 'select',
    defaultValue: 'svg',
    renderAsFontPicker: true,
    options: CIRTH_FONT_OPTIONS.map(({ value, label, cssClass, previewText, previewNote }) => ({
      value,
      label,
      ...(cssClass ? { fontClass: cssClass } : {}),
      ...(previewText ? { previewText } : {}),
      ...(previewNote ? { previewNote } : {}),
    })),
  },
  {
    key: 'cirthSeparator',
    label: 'Séparateur de mots',
    type: 'select',
    defaultValue: 'dot',
    options: [
      { value: 'dot', label: 'Point runique (·)' },
      { value: 'colon', label: 'Double point (:)' },
      { value: 'space', label: 'Espace simple' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher le texte latin sous les runes',
    type: 'toggle',
    defaultValue: false,
  },
];

interface CirthDef {
  id: number;
  csur: string;
  ds: string;
  sound: string;
}

// Canonical Certar mapping verified against BSSScribe CSUR (U+E080..E0EC) & CirthErebor Dan Smith
const CIRTH_CERTAR: Record<number, CirthDef> = {
  1: { id: 1, csur: '\uE080', ds: '1', sound: 'p' },
  2: { id: 2, csur: '\uE081', ds: '2', sound: 'b' },
  3: { id: 3, csur: '\uE082', ds: '3', sound: 'f' },
  4: { id: 4, csur: '\uE083', ds: '4', sound: 'v' },
  5: { id: 5, csur: '\uE084', ds: '5', sound: 'hw' },
  6: { id: 6, csur: '\uE085', ds: '6', sound: 'm' },
  7: { id: 7, csur: '\uE086', ds: '7', sound: 'mb' },
  8: { id: 8, csur: '\uE087', ds: '8', sound: 't' },
  9: { id: 9, csur: '\uE088', ds: '9', sound: 'd' },
  10: { id: 10, csur: '\uE089', ds: '0', sound: 'th' },
  11: { id: 11, csur: '\uE08A', ds: '!', sound: 'dh' },
  12: { id: 12, csur: '\uE08B', ds: '@', sound: 'r' },
  13: { id: 13, csur: '\uE093', ds: 't', sound: 'ch' },
  14: { id: 14, csur: '\uE08D', ds: '$', sound: 'j' },
  15: { id: 15, csur: '\uE08E', ds: '%', sound: 'sh' },
  16: { id: 16, csur: '\uE08F', ds: 'q', sound: 'zh' },
  17: { id: 17, csur: '\uE090', ds: 'w', sound: 'z' },
  18: { id: 18, csur: '\uE091', ds: 'e', sound: 'k' },
  19: { id: 19, csur: '\uE092', ds: 'r', sound: 'g' },
  20: { id: 20, csur: '\uE093', ds: 't', sound: 'kh' },
  21: { id: 21, csur: '\uE094', ds: 'y', sound: 'gh' },
  22: { id: 22, csur: '\uE095', ds: 'u', sound: 'n' },
  23: { id: 23, csur: '\uE091\uE0AC', ds: 'eF', sound: 'kw' },
  24: { id: 24, csur: '\uE097', ds: 'o', sound: 'gw' },
  25: { id: 25, csur: '\uE098', ds: 'p', sound: 'hw' },
  26: { id: 26, csur: '\uE09C', ds: 'R', sound: 'g' },
  27: { id: 27, csur: '\uE09D', ds: 'T', sound: 'gh' },
  28: { id: 28, csur: '\uE0C8', ds: 'á', sound: 'gw' },
  29: { id: 29, csur: '\uE0AF', ds: 'z', sound: 'j' },
  30: { id: 30, csur: '\uE0B8', ds: ',', sound: 'n' },
  31: { id: 31, csur: '\uE09E', ds: 'a', sound: 'l' },
  32: { id: 32, csur: '\uE09F', ds: 's', sound: 'lh' },
  33: { id: 33, csur: '\uE0A0', ds: 'd', sound: 'nd' },
  34: { id: 34, csur: '\uE0A1', ds: 'f', sound: 's' },
  35: { id: 35, csur: '\uE0A2', ds: 'g', sound: 's' },
  36: { id: 36, csur: '\uE0A4', ds: 'j', sound: 'j' },
  37: { id: 37, csur: '\uE0A5', ds: 'k', sound: 'nd' },
  38: { id: 38, csur: '\uE0AB', ds: 'D', sound: 'ng' },
  39: { id: 39, csur: '\uE0A7', ds: 'l', sound: 'i' },
  40: { id: 40, csur: '\uE0E1', ds: 'ø', sound: 'y' },
  41: { id: 41, csur: '\uE0AA', ds: 'S', sound: 'u' },
  42: { id: 42, csur: '\uE0AC', ds: 'F', sound: 'w' },
  43: { id: 43, csur: '\uE0AE', ds: 'ì', sound: 'ui' },
  44: { id: 44, csur: '\uE0D6', ds: 'ð', sound: 'o' },
  45: { id: 45, csur: '\uE0DC', ds: 'õ', sound: 'oe' },
  46: { id: 46, csur: '\uE0B3', ds: 'b', sound: 'e' },
  47: { id: 47, csur: '\uE0B1', ds: 'c', sound: 'a' },
  48: { id: 48, csur: '\uE0B1\uE0B1', ds: 'cc', sound: 'aa' },
  49: { id: 49, csur: '\uE0D2', ds: '&', sound: 'ae' },
  50: { id: 50, csur: '\uE0B3\uE0B3', ds: 'bb', sound: 'oo' },
  51: { id: 51, csur: '\uE0A6', ds: 'J', sound: 'ei' },
  52: { id: 52, csur: '\uE0D1', ds: '*', sound: 'au' },
  53: { id: 53, csur: '\uE0B9', ds: '.', sound: 'h' },
  54: { id: 54, csur: '\uE0A1', ds: 'f', sound: 'h' },
  55: { id: 55, csur: '\uE0C5', ds: 'ù', sound: 'ps' },
  56: { id: 56, csur: '\uE0B8', ds: ',', sound: 'n' },
  57: { id: 57, csur: '\uE0AF', ds: 'z', sound: 'z' },
};

const MODE_PHONEME_TABLE: Record<CirthMode, Record<string, number>> = {
  angerthas_erebor: {
    mb: 7, nd: 33, ng: 38, kw: 23, qu: 23, gw: 28, hw: 5,
    th: 10, dh: 11, ch: 13, sh: 15, zh: 16, kh: 20, gh: 21, rh: 12, lh: 32, ph: 3,
    ae: 49, oe: 45, ei: 51, ui: 43, au: 52, oo: 44, ee: 46, aa: 48,
    p: 1, b: 2, f: 3, v: 4, m: 6, t: 8, d: 9, r: 12, c: 18, k: 18, q: 18,
    g: 19, j: 29, n: 30, l: 31, s: 35, z: 57, h: 53,
    i: 39, y: 40, u: 41, w: 42, o: 44, e: 46, a: 47, x: 18,
  },
  angerthas_moria: {
    mb: 7, nd: 33, ng: 38, kw: 23, qu: 23, gw: 28, hw: 5,
    th: 10, dh: 11, ch: 13, sh: 15, zh: 16, kh: 20, gh: 21, rh: 12, lh: 32, ph: 3,
    ae: 49, oe: 45, ei: 51, ui: 43, au: 52, oo: 44, ee: 46, aa: 48,
    p: 1, b: 2, f: 3, v: 4, m: 6, t: 8, d: 9, r: 12, c: 18, k: 18, q: 18,
    g: 26, j: 29, n: 22, l: 31, s: 34, z: 17, h: 53,
    i: 39, y: 40, u: 41, w: 42, o: 44, e: 46, a: 47, x: 18,
  },
  angerthas_daeron: {
    mb: 7, nd: 37, ng: 33, kw: 23, qu: 23, gw: 24, hw: 25,
    th: 10, dh: 11, ch: 13, sh: 15, zh: 16, kh: 20, gh: 21, rh: 27, lh: 32, ph: 3,
    ae: 49, oe: 45, ei: 51, ui: 43, au: 52,
    p: 1, b: 2, f: 3, v: 4, m: 6, t: 8, d: 9, n: 12, r: 26, c: 18, k: 18, q: 18,
    g: 19, j: 14, l: 31, s: 35, z: 17, h: 53,
    i: 39, y: 40, u: 41, w: 42, o: 44, e: 46, a: 47, x: 18,
  },
  cirth_nurlam: {
    mb: 7, nd: 33, ng: 36, kw: 23, qu: 23, gw: 28, hw: 5,
    th: 10, dh: 11, ch: 13, sh: 15, zh: 16, kh: 20, gh: 21, rh: 12, lh: 32, ph: 3,
    p: 1, b: 2, f: 3, v: 4, m: 6, t: 8, d: 9, r: 12, c: 18, k: 18, q: 18,
    g: 19, j: 36, n: 22, l: 31, s: 34, z: 17, h: 53,
    i: 39, y: 39, u: 41, w: 42, o: 46, e: 29, a: 47, x: 18,
  },
};

export function transcribeCirth(
  text: string,
  mode: CirthMode = 'angerthas_erebor',
  separator: 'dot' | 'colon' | 'space' = 'dot',
): CirthGlyphToken[] {
  const table = MODE_PHONEME_TABLE[mode] || MODE_PHONEME_TABLE.angerthas_erebor;
  const clean = normalizeAccents(text).toLowerCase();
  const tokens: CirthGlyphToken[] = [];

  let i = 0;
  while (i < clean.length) {
    const ch = clean[i];
    if (ch === '\n') {
      tokens.push({ kind: 'newline', cirthId: 0, latin: '\n', csur: '\n', danSmith: '\n' });
      i++;
      continue;
    }
    if (/\s/.test(ch)) {
      if (separator === 'dot') {
        tokens.push({ kind: 'punct', cirthId: -1, latin: ' ', csur: '\uE0E7', danSmith: 'I' });
      } else if (separator === 'colon') {
        tokens.push({ kind: 'punct', cirthId: -2, latin: ' ', csur: '\uE0E8', danSmith: 'O' });
      } else {
        tokens.push({ kind: 'space', cirthId: 0, latin: ' ', csur: ' ', danSmith: ' ' });
      }
      while (i + 1 < clean.length && /[ \t]/.test(clean[i + 1])) i++;
      i++;
      continue;
    }
    if (ch === '.' || ch === '!' || ch === '?') {
      tokens.push({ kind: 'punct', cirthId: -2, latin: ch, csur: '\uE0E8', danSmith: 'O' });
      i++;
      continue;
    }
    if (ch === ',' || ch === '-' || ch === ';') {
      tokens.push({ kind: 'punct', cirthId: -1, latin: ch, csur: '\uE0E7', danSmith: 'I' });
      i++;
      continue;
    }

    const pair = clean.slice(i, i + 2);
    if (table[pair]) {
      const def = CIRTH_CERTAR[table[pair]];
      tokens.push({
        kind: 'rune',
        cirthId: def.id,
        latin: text.slice(i, i + 2),
        csur: def.csur,
        danSmith: def.ds,
      });
      i += 2;
      continue;
    }

    if (table[ch]) {
      const def = CIRTH_CERTAR[table[ch]];
      tokens.push({
        kind: 'rune',
        cirthId: def.id,
        latin: text.slice(i, i + 1),
        csur: def.csur,
        danSmith: def.ds,
      });
      i++;
      continue;
    }

    if (ch >= '0' && ch <= '9') {
      tokens.push({
        kind: 'rune',
        cirthId: -1,
        latin: ch,
        csur: ch,
        danSmith: ch,
      });
    }
    i++;
  }

  return tokens;
}

export function encodeCirth(
  text: string,
  mode: CirthMode = 'angerthas_erebor',
  font: CirthFontChoice = 'svg',
  separator: 'dot' | 'colon' | 'space' = 'dot',
): { encoded_text: string; tokens: CirthGlyphToken[] } {
  const tokens = transcribeCirth(text, mode, separator);
  if (font === 'constructium') {
    return {
      tokens,
      encoded_text: tokens.map((t) => t.csur).join(''),
    };
  }
  if (font !== 'svg') {
    return {
      tokens,
      encoded_text: tokens.map((t) => t.danSmith).join(''),
    };
  }
  return {
    tokens,
    encoded_text: tokens
      .map((t) =>
        t.kind === 'rune' ? `[C${t.cirthId}]` : t.kind === 'punct' ? (t.cirthId === -2 ? ' : ' : ' · ') : t.latin,
      )
      .join('')
      .trim(),
  };
}

export function renderCirthSVG(
  text: string,
  options: {
    mode?: CirthMode;
    separator?: 'dot' | 'colon' | 'space';
    showLabels?: boolean;
    scale?: number;
  } = {},
): string {
  const tokens = transcribeCirth(
    text,
    options.mode ?? 'angerthas_erebor',
    options.separator ?? 'dot',
  );
  return renderCirthTokensSVG(tokens, {
    showLabels: options.showLabels,
    scale: options.scale,
  });
}

const CSUR_CIRTH_REVERSE: Record<string, string> = {
  ...Object.fromEntries(Object.values(CIRTH_CERTAR).map((d) => [d.csur, d.sound])),
  '\uE0E7': ' ',
  '\uE0E8': '. ',
};

const DS_CIRTH_REVERSE: Record<string, string> = {
  ...Object.fromEntries(Object.values(CIRTH_CERTAR).map((d) => [d.ds, d.sound])),
  I: ' ',
  O: '. ',
};

export function decodeCirth(text: string): { decoded_text: string } {
  if (!text.trim()) return { decoded_text: '' };
  if (/\[C\d+\]/.test(text)) {
    return {
      decoded_text: text.replace(/\[C(\d+)\]/g, (_, n) => CIRTH_CERTAR[Number(n)]?.sound ?? '?'),
    };
  }
  if (/[\uE080-\uE0EF]/.test(text)) {
    return {
      decoded_text: Array.from(text)
        .map((ch) => CSUR_CIRTH_REVERSE[ch] ?? ch)
        .join(''),
    };
  }
  return {
    decoded_text: Array.from(text)
      .map((ch) => DS_CIRTH_REVERSE[ch] ?? ch)
      .join(''),
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderCirthAnnexeFiguresSVG(opts: {
  mode?: CirthMode;
  accentColor?: string;
  helpLevel?: 'all' | 'half';
  customLabels?: Record<string, string>;
} = {}): Array<{ id: string; label: string; svg: string }> {
  const accent = opts.accentColor || '#b45309';
  const custom = opts.customLabels ?? {};
  const isHalf = opts.helpLevel === 'half';

  const consTitle = custom.cr_cons || 'Certar consonantiques (Angerthas Erebor / Moria)';
  const vowTitle = custom.cr_vowels || 'Voyelles & digrammes Angerthas';

  const consItems: Array<{ cid: number; label: string }> = [
    { cid: 1, label: 'p' }, { cid: 2, label: 'b' }, { cid: 3, label: 'f' }, { cid: 4, label: 'v' },
    { cid: 6, label: 'm' }, { cid: 7, label: 'mb' }, { cid: 8, label: 't' }, { cid: 9, label: 'd' },
    { cid: 10, label: 'th' }, { cid: 11, label: 'dh' }, { cid: 12, label: 'r' }, { cid: 13, label: 'ch' },
    { cid: 15, label: 'sh' }, { cid: 18, label: 'c/k' }, { cid: 19, label: 'g' }, { cid: 20, label: 'kh' },
    { cid: 21, label: 'gh' }, { cid: 30, label: 'n' }, { cid: 31, label: 'l' }, { cid: 35, label: 's' },
    { cid: 53, label: 'h' }, { cid: 38, label: 'ng' }, { cid: 33, label: 'nd' }, { cid: 29, label: 'j' },
  ];

  const cols = 8;
  const cellW = 48;
  const cellH = 44;
  const cW = cols * cellW + 16;
  const cRows = Math.ceil(consItems.length / cols);
  const cH = 30 + cRows * cellH + 8;

  const cParts: string[] = [
    `<text x="${cW / 2}" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" data-annexe-role="text" data-annexe-key="cr_cons">${escapeXml(consTitle)}</text>`,
  ];
  consItems.forEach((it, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = 12 + col * cellW;
    const y = 26 + row * cellH;
    const body = renderSingleCirthSvgBody(it.cid, 'currentColor').body;
    cParts.push(`<g transform="translate(${x + 14}, ${y}) scale(0.95)">${body}</g>`);
    cParts.push(
      `<text x="${x + 22}" y="${y + 36}" text-anchor="middle" font-size="10" font-weight="700" font-family="ui-monospace, monospace" fill="${accent}" data-annexe-role="accent">${escapeXml(it.label)}</text>`,
    );
  });

  const figures: Array<{ id: string; label: string; svg: string }> = [
    {
      id: 'cr_cons',
      label: consTitle,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${cW}" height="${cH}" viewBox="0 0 ${cW} ${cH}">${cParts.join('')}</svg>`,
    },
  ];

  if (!isHalf) {
    const vowelItems = [
      { cid: 47, label: 'a' },
      { cid: 46, label: 'e' },
      { cid: 39, label: 'i' },
      { cid: 44, label: 'o' },
      { cid: 41, label: 'u' },
      { cid: 40, label: 'y' },
      { cid: 42, label: 'w' },
      { cid: 49, label: 'ae' },
      { cid: 45, label: 'oe' },
      { cid: 52, label: 'au' },
    ];
    const vCellW = 40;
    const vW = vowelItems.length * vCellW + 16;
    const vH = 74;
    const vParts: string[] = [
      `<text x="${vW / 2}" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" data-annexe-role="text" data-annexe-key="cr_vowels">${escapeXml(vowTitle)}</text>`,
    ];
    vowelItems.forEach((it, idx) => {
      const x = 10 + idx * vCellW;
      const body = renderSingleCirthSvgBody(it.cid, 'currentColor').body;
      vParts.push(`<g transform="translate(${x + 12}, 25) scale(0.95)">${body}</g>`);
      vParts.push(
        `<text x="${x + 20}" y="62" text-anchor="middle" font-size="10" font-weight="700" font-family="ui-monospace, monospace" fill="${accent}" data-annexe-role="accent">${escapeXml(it.label)}</text>`,
      );
    });
    figures.push({
      id: 'cr_vowels',
      label: vowTitle,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${vW}" height="${vH}" viewBox="0 0 ${vW} ${vH}">${vParts.join('')}</svg>`,
    });
  }

  return figures;
}

export default {
  id: 'cirth',
  name: 'Runes naines / Cirth (Angerthas)',
  capability: 'symbolic_visual',
  settings: CIRTH_SETTINGS,
  encode: encodeCirth,
  decode: decodeCirth,
};
