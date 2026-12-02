/**
 * Cistercien Module — Standard v2.0 (FRBCistercian)
 * Implements medieval Cistercian numerals (0–9999) using:
 * 1) Fredrick R. Brennan's FRBCistercian OpenType PUA codepoints (U+100002..U+100026)
 * 2) Clean SVG vector rendering matching FRBCistercian make_font.py geometry
 * 3) Reverse decoding from FRBCistercian Unicode sequences back to decimal integers
 */

import type { ModuleSettingField } from '../utils';

export const CISTERCIAN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'showSvgLabels',
    label: 'Afficher les valeurs sous le SVG',
    type: 'toggle',
    defaultValue: false,
  },
];

export const CISTERCIAN_STICK_CP = 0x100002;
export const CISTERCIAN_ONES_BASE = 0x100003;      // 1..9
export const CISTERCIAN_TENS_BASE = 0x10000c;      // 10..90
export const CISTERCIAN_HUNDREDS_BASE = 0x100015;  // 100..900
export const CISTERCIAN_THOUSANDS_BASE = 0x10001e; // 1000..9000

export interface CistercianGlyphInfo {
  value: number;
  fontText: string;
  codepointsHex: string[];
  digits: {
    thousands: number;
    hundreds: number;
    tens: number;
    ones: number;
  };
}

/**
 * Converts a single integer (0..9999) into its FRBCistercian PUA string.
 */
export function numberToFRBCistercian(n: number): CistercianGlyphInfo {
  const clamped = Math.max(0, Math.min(9999, Math.floor(Math.abs(n))));
  const thousands = Math.floor(clamped / 1000) % 10;
  const hundreds = Math.floor(clamped / 100) % 10;
  const tens = Math.floor(clamped / 10) % 10;
  const ones = clamped % 10;

  const cps: number[] = [CISTERCIAN_STICK_CP];
  if (thousands > 0) cps.push(CISTERCIAN_THOUSANDS_BASE + (thousands - 1));
  if (hundreds > 0) cps.push(CISTERCIAN_HUNDREDS_BASE + (hundreds - 1));
  if (tens > 0) cps.push(CISTERCIAN_TENS_BASE + (tens - 1));
  if (ones > 0) cps.push(CISTERCIAN_ONES_BASE + (ones - 1));

  return {
    value: clamped,
    fontText: String.fromCodePoint(...cps),
    codepointsHex: cps.map((cp) => `U+${cp.toString(16).toUpperCase()}`),
    digits: { thousands, hundreds, tens, ones },
  };
}

/**
 * Parses text containing numbers (0..9999) into FRBCistercian glyphs.
 * Numbers > 9999 are split into 4-digit chunks.
 */
export function encodeCistercian(text: string): {
  encoded_text: string;
  font_text: string;
  glyphs: CistercianGlyphInfo[];
  svg: string;
} {
  const matches = text.match(/\d+/g) || [];
  const numbers: number[] = [];

  for (const token of matches) {
    if (token.length <= 4) {
      numbers.push(parseInt(token, 10));
    } else {
      for (let i = 0; i < token.length; i += 4) {
        numbers.push(parseInt(token.slice(i, i + 4), 10));
      }
    }
  }

  const glyphs = numbers.map((n) => numberToFRBCistercian(n));
  const fontText = glyphs.map((g) => g.fontText).join(' ');
  const svg = renderCistercianSequenceSVG(numbers);

  return {
    encoded_text: fontText || String.fromCodePoint(CISTERCIAN_STICK_CP),
    font_text: fontText || String.fromCodePoint(CISTERCIAN_STICK_CP),
    glyphs,
    svg,
  };
}

/**
 * Decodes a string containing FRBCistercian Unicode codepoints back into numbers.
 */
export function decodeCistercian(fontText: string): string {
  const cps = Array.from(fontText).map((ch) => ch.codePointAt(0) ?? 0);
  const results: number[] = [];
  let current: number | null = null;

  for (const cp of cps) {
    if (cp === CISTERCIAN_STICK_CP) {
      if (current !== null) results.push(current);
      current = 0;
    } else if (cp >= CISTERCIAN_ONES_BASE && cp <= CISTERCIAN_ONES_BASE + 8) {
      if (current === null) current = 0;
      current += cp - CISTERCIAN_ONES_BASE + 1;
    } else if (cp >= CISTERCIAN_TENS_BASE && cp <= CISTERCIAN_TENS_BASE + 8) {
      if (current === null) current = 0;
      current += (cp - CISTERCIAN_TENS_BASE + 1) * 10;
    } else if (cp >= CISTERCIAN_HUNDREDS_BASE && cp <= CISTERCIAN_HUNDREDS_BASE + 8) {
      if (current === null) current = 0;
      current += (cp - CISTERCIAN_HUNDREDS_BASE + 1) * 100;
    } else if (cp >= CISTERCIAN_THOUSANDS_BASE && cp <= CISTERCIAN_THOUSANDS_BASE + 8) {
      if (current === null) current = 0;
      current += (cp - CISTERCIAN_THOUSANDS_BASE + 1) * 1000;
    }
  }
  if (current !== null) results.push(current);
  return results.join(' ');
}

/**
 * Exact stroke segments from FRBCistercian make_font.py
 * Base unit box for ones quadrant: x in [0, 30], y in [0, 30] from top-right of stem.
 */
function getDigitSegments(digit: number): [number, number, number, number][] {
  switch (digit) {
    case 1:
      return [[0, 0, 30, 0]];
    case 2:
      return [[0, 30, 30, 30]];
    case 3:
      return [[0, 0, 30, 30]];
    case 4:
      return [[0, 30, 30, 0]];
    case 5:
      return [
        [0, 0, 30, 0],
        [30, 0, 0, 30],
      ];
    case 6:
      return [[30, 0, 30, 30]];
    case 7:
      return [
        [0, 0, 30, 0],
        [30, 0, 30, 30],
      ];
    case 8:
      return [
        [0, 30, 30, 30],
        [30, 0, 30, 30],
      ];
    case 9:
      return [
        [0, 0, 30, 0],
        [30, 0, 30, 30],
        [0, 30, 30, 30],
      ];
    default:
      return [];
  }
}

function renderSingleGlyphInner(value: number, offsetX: number, strokeColor: string): string {
  const clamped = Math.max(0, Math.min(9999, Math.floor(Math.abs(value))));
  const thousands = Math.floor(clamped / 1000) % 10;
  const hundreds = Math.floor(clamped / 100) % 10;
  const tens = Math.floor(clamped / 10) % 10;
  const ones = clamped % 10;

  const cx = offsetX + 42;
  const topY = 12;
  const botY = 102;

  const lines: string[] = [
    `<line x1="${cx}" y1="${topY}" x2="${cx}" y2="${botY}" stroke="${strokeColor}" stroke-width="5.4" stroke-linecap="round" />`,
  ];

  const emit = (digit: number, mirrorX: boolean, mirrorY: boolean) => {
    for (const [x1, y1, x2, y2] of getDigitSegments(digit)) {
      const px1 = mirrorX ? cx - x1 : cx + x1;
      const py1 = mirrorY ? botY - y1 : topY + y1;
      const px2 = mirrorX ? cx - x2 : cx + x2;
      const py2 = mirrorY ? botY - y2 : topY + y2;
      lines.push(
        `<line x1="${px1}" y1="${py1}" x2="${px2}" y2="${py2}" stroke="${strokeColor}" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round" />`,
      );
    }
  };

  if (ones > 0) emit(ones, false, false);
  if (tens > 0) emit(tens, true, false);
  if (hundreds > 0) emit(hundreds, false, true);
  if (thousands > 0) emit(thousands, true, true);

  return lines.join('\n');
}

export function renderCistercianGlyphSVGs(
  numbers: number[],
  options: { strokeColor?: string; labelColor?: string; showLabels?: boolean } = {},
): Array<{ value: number; svg: string }> {
  const list = numbers.length > 0 ? numbers : [0];
  const strokeColor = options.strokeColor || 'currentColor';
  const labelColor = options.labelColor || 'currentColor';
  const showLabels = options.showLabels ?? false;
  const vbW = 86;
  const vbH = showLabels ? 132 : 114;
  const outW = 26;
  const outH = showLabels ? 40 : 34;

  return list.map((num) => {
    const inner = renderSingleGlyphInner(num, 0, strokeColor);
    const label = showLabels
      ? `<text x="42" y="124" text-anchor="middle" font-size="14" font-family="var(--font-mono)" fill="${labelColor}" opacity="0.78">${num}</text>`
      : '';
    return {
      value: num,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="0 0 ${vbW} ${vbH}"><g>${inner}${label}</g></svg>`,
    };
  });
}

export function renderCistercianSequenceSVG(
  numbers: number[],
  options: { strokeColor?: string; labelColor?: string; showLabels?: boolean; columnsPerRow?: number } = {},
): string {
  const list = numbers.length > 0 ? numbers : [0];
  const strokeColor = options.strokeColor || 'currentColor';
  const labelColor = options.labelColor || 'currentColor';
  const showLabels = options.showLabels ?? false;
  const cellW = 86;
  const rowH = showLabels ? 136 : 118;
  const cols = Math.max(1, options.columnsPerRow ?? 6);
  const actualCols = Math.min(list.length, cols);
  const rows = Math.ceil(list.length / cols);
  const vbWidth = Math.max(86, actualCols * cellW);
  const vbHeight = Math.max(showLabels ? 132 : 114, rows * rowH);
  const scale = 0.30;
  const outWidth = Math.max(26, Math.round(vbWidth * scale));
  const outHeight = Math.max(showLabels ? 40 : 34, Math.round(vbHeight * scale));

  const parts = list.map((num, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const ox = col * cellW;
    const oy = row * rowH;
    const inner = renderSingleGlyphInner(num, ox, strokeColor);
    const label = showLabels
      ? `<text x="${ox + 42}" y="124" text-anchor="middle" font-size="14" font-family="var(--font-mono)" fill="${labelColor}" opacity="0.78">${num}</text>`
      : '';
    return `<g transform="translate(0, ${oy})">${inner}${label}</g>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${outWidth}" height="${outHeight}" viewBox="0 0 ${vbWidth} ${vbHeight}">${parts.join('')}</svg>`;
}

/**
 * Compact responsive SVG key diagram showing the 4 Cistercian quadrants (x10, x1, x1000, x100),
 * the 1–9 digit strokes, and a worked composite example (1420).
 */
export function renderCistercianKeySVG(
  options: { strokeColor?: string; accentColor?: string } = {},
): string {
  const stroke = options.strokeColor || 'currentColor';
  const accent = options.accentColor || '#2563EB';
  const parts: string[] = [];

  // Left: 4-quadrant positional compass around a stave
  parts.push(
    `<text x="86" y="15" text-anchor="middle" font-size="10.5" font-weight="600" font-family="var(--font-ui)" fill="${stroke}" opacity="0.88">Position des 4 quadrants</text>`,
    `<line x1="86" y1="30" x2="86" y2="128" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>`,
    `<line x1="28" y1="79" x2="144" y2="79" stroke="${stroke}" stroke-opacity="0.22" stroke-dasharray="3 3"/>`,
    // Highlight sample strokes in the 4 quadrants
    `<rect x="52" y="30" width="32" height="32" fill="none" stroke="${accent}" stroke-opacity="0.38" stroke-dasharray="2 2"/>`,
    `<rect x="88" y="30" width="32" height="32" fill="none" stroke="${accent}" stroke-opacity="0.65" stroke-width="1.2"/>`,
    `<rect x="52" y="96" width="32" height="32" fill="none" stroke="${stroke}" stroke-opacity="0.28" stroke-dasharray="2 2"/>`,
    `<rect x="88" y="96" width="32" height="32" fill="none" stroke="${stroke}" stroke-opacity="0.28" stroke-dasharray="2 2"/>`,
    // Quadrant labels
    `<text x="48" y="45" text-anchor="end" font-size="9.5" font-weight="600" font-family="var(--font-mono)" fill="${stroke}" opacity="0.85">×10</text>`,
    `<text x="48" y="56" text-anchor="end" font-size="8.5" font-family="var(--font-ui)" fill="${stroke}" opacity="0.6">Diz.</text>`,
    `<text x="124" y="45" text-anchor="start" font-size="9.5" font-weight="700" font-family="var(--font-mono)" fill="${accent}">×1</text>`,
    `<text x="124" y="56" text-anchor="start" font-size="8.5" font-family="var(--font-ui)" fill="${stroke}" opacity="0.6">Unit.</text>`,
    `<text x="48" y="111" text-anchor="end" font-size="9.5" font-weight="600" font-family="var(--font-mono)" fill="${stroke}" opacity="0.85">×1000</text>`,
    `<text x="48" y="122" text-anchor="end" font-size="8.5" font-family="var(--font-ui)" fill="${stroke}" opacity="0.6">Mil.</text>`,
    `<text x="124" y="111" text-anchor="start" font-size="9.5" font-weight="600" font-family="var(--font-mono)" fill="${stroke}" opacity="0.85">×100</text>`,
    `<text x="124" y="122" text-anchor="start" font-size="8.5" font-family="var(--font-ui)" fill="${stroke}" opacity="0.6">Cent.</text>`,
  );

  // Divider
  parts.push(
    `<line x1="176" y1="20" x2="176" y2="142" stroke="${stroke}" stroke-opacity="0.18" stroke-dasharray="3 3"/>`,
    `<text x="318" y="15" text-anchor="middle" font-size="10.5" font-weight="600" font-family="var(--font-ui)" fill="${stroke}" opacity="0.88">Traits 1–9 (quadrant ×1) &amp; exemple 1420</text>`,
  );

  // Right: 1..9 compact glyphs + 1420 composite
  const samples = [1, 2, 3, 4, 5, 6, 7, 8, 9, 1420];
  samples.forEach((num, idx) => {
    const col = idx % 5;
    const row = Math.floor(idx / 5);
    const ox = 190 + col * 54;
    const oy = 25 + row * 62;
    const cx = ox + 12;
    const topY = oy + 4;
    const botY = oy + 42;
    const scale = 0.42; // 30 * 0.42 = 12.6px arm

    parts.push(`<line x1="${cx}" y1="${topY}" x2="${cx}" y2="${botY}" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round"/>`);

    const thousands = Math.floor(num / 1000) % 10;
    const hundreds = Math.floor(num / 100) % 10;
    const tens = Math.floor(num / 10) % 10;
    const ones = num % 10;
    const emit = (digit: number, mirrorX: boolean, mirrorY: boolean, color: string) => {
      for (const [x1, y1, x2, y2] of getDigitSegments(digit)) {
        const px1 = mirrorX ? cx - x1 * scale : cx + x1 * scale;
        const py1 = mirrorY ? botY - y1 * scale : topY + y1 * scale;
        const px2 = mirrorX ? cx - x2 * scale : cx + x2 * scale;
        const py2 = mirrorY ? botY - y2 * scale : topY + y2 * scale;
        parts.push(
          `<line x1="${px1.toFixed(1)}" y1="${py1.toFixed(1)}" x2="${px2.toFixed(1)}" y2="${py2.toFixed(1)}" stroke="${color}" stroke-width="2.1" stroke-linecap="round"/>`,
        );
      }
    };
    const c = num === 1420 ? accent : stroke;
    if (ones > 0) emit(ones, false, false, c);
    if (tens > 0) emit(tens, true, false, c);
    if (hundreds > 0) emit(hundreds, false, true, c);
    if (thousands > 0) emit(thousands, true, true, c);

    parts.push(
      `<text x="${cx}" y="${oy + 55}" text-anchor="middle" font-size="9.5" font-weight="${num === 1420 ? '700' : '600'}" font-family="var(--font-mono)" fill="${c}" opacity="0.85">${num}</text>`,
    );
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 154" width="460" height="154">${parts.join('')}</svg>`;
}

export default {
  id: 'cistercien',
  name: 'Numération Cistercienne (FRBCistercian)',
  capability: 'numeric',
  settings: CISTERCIAN_SETTINGS,
  transform: (text: string) => encodeCistercian(text).encoded_text,
  encode: encodeCistercian,
  decode: decodeCistercian,
  renderSVG: renderCistercianSequenceSVG,
  renderKeySVG: renderCistercianKeySVG,
};

