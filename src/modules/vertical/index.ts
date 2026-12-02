/**
 * Codage Vertical (Nouvelle police à un seul trait · Courbes manuscrites par défaut ou Géométrique droit)
 *
 * Pipeline géométrique par glyphe :
 * 1. Génération dans un carré unitaire centré [-1, +1] × [-1, +1] depuis la grille 3×5,
 *    avec courbure/tremblement manuscrit éventuel en espace carré.
 * 2. Rotation individuelle (-90° par défaut, ou aléatoire par lettre / libre / alternée).
 * 3. Redimensionnement en rectangle vertical (1:1.8) après rotation, avec épaisseur de trait constante,
 *    arrondi des angles (variante Courbes) et micro-coupures d'encre optionnelles.
 *
 * Sens de lecture par défaut (`rows_bottom_up`) identique à l'ancien code :
 * lignes horizontales de gauche à droite en commençant par la dernière ligne, sans couper les mots,
 * et sans lignes de cahier entre les lignes par défaut (`verticalRuledLines: false`).
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import {
  CODAGE_VERTICAL_STROKES_COURBES,
  CODAGE_VERTICAL_STROKES_DROIT,
  type VerticalGlyphStrokes,
} from './codageVerticalGlyphs';

export type CodageVerticalMode = 'svg' | 'font';
export type CodageVerticalStyle = 'courbes' | 'droit';
export type CodageVerticalDirection = 'bottom_up' | 'top_down' | 'rows_bottom_up';
export type CodageVerticalRotationMode =
  | 'fixed_90'
  | 'random_letter'
  | 'random_free'
  | 'alternating_line';

export const CODAGE_VERTICAL_SETTINGS: ModuleSettingField[] = [
  {
    key: 'verticalStyle',
    label: 'Style d’écriture',
    type: 'select',
    defaultValue: 'courbes',
    renderAsFontPicker: true,
    options: [
      { value: 'courbes', label: 'Courbes manuscrites (par défaut)', fontClass: 'font-codage-vertical', previewText: 'SCOUT RAIDER', previewNote: 'Courbes' },
      { value: 'droit', label: 'Géométrique droit (base non manuscrite)', fontClass: 'font-codage-vertical-droit', previewText: 'SCOUT RAIDER', previewNote: 'Géométrique' },
    ],
  },
  {
    key: 'verticalDirection',
    label: 'Sens de lecture',
    type: 'select',
    defaultValue: 'rows_bottom_up',
    options: [
      { value: 'rows_bottom_up', label: 'Lignes G → D, de bas en haut (historique)' },
      { value: 'bottom_up', label: 'Colonnes bas → haut, G → D' },
      { value: 'top_down', label: 'Colonnes haut → bas, G → D' },
    ],
  },
  {
    key: 'verticalRotationMode',
    label: 'Rotation des lettres',
    type: 'select',
    defaultValue: 'fixed_90',
    options: [
      { value: 'fixed_90', label: 'Vertical uniforme (-90°)' },
      { value: 'random_letter', label: 'Aléatoire par lettre (0° / 90° / 180° / 270°)' },
      { value: 'random_free', label: 'Aléatoire libre par lettre (0°–360°)' },
      { value: 'alternating_line', label: 'Alternance par ligne (0° / 90° / 180° / 270°)' },
    ],
  },
  {
    key: 'verticalStrokeWidth',
    label: 'Graisse du trait',
    type: 'number',
    defaultValue: 1.8,
    min: 0.8,
    max: 4.5,
    step: 0.2,
  },
  {
    key: 'verticalHandwritten',
    label: 'Effet manuscrit (%)',
    type: 'number',
    defaultValue: 65,
    min: 0,
    max: 100,
    step: 10,
  },
  {
    key: 'verticalCurveRadius',
    label: 'Arrondi des courbes (%)',
    type: 'number',
    defaultValue: 75,
    min: 0,
    max: 100,
    step: 10,
  },
  {
    key: 'verticalWearGaps',
    label: 'Coupures d’usure (%)',
    type: 'number',
    defaultValue: 35,
    min: 0,
    max: 100,
    step: 10,
  },
  {
    key: 'verticalMaxRows',
    label: 'Largeur max (car., 0 = complète)',
    type: 'number',
    defaultValue: 0,
    min: 0,
    max: 200,
    step: 1,
  },
  {
    key: 'verticalRuledLines',
    label: 'Lignes horizontales entre lignes',
    type: 'toggle',
    defaultValue: false,
  },
  {
    key: 'verticalMode',
    label: 'Rendu',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (courbes & réglages complets)' },
      { value: 'font', label: 'Police CodageVertical' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres de repère',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface CodageVerticalOptions {
  verticalStyle?: CodageVerticalStyle;
  verticalDirection?: CodageVerticalDirection;
  verticalRotationMode?: CodageVerticalRotationMode;
  verticalVariableRotation?: boolean;
  verticalStrokeWidth?: number;
  verticalHandwritten?: number;
  verticalCurveRadius?: number;
  verticalWearGaps?: number;
  verticalMaxRows?: number | string;
  verticalMaxWidthPx?: number;
  verticalRuledLines?: boolean;
  verticalMode?: CodageVerticalMode;
  showSvgLabels?: boolean;
  decodeGuide?: 'none' | 'space' | 'underline' | 'dashed';
  decode?: boolean;
}

const GLYPH_DISPLAY_W = 12.2;
const GLYPH_DISPLAY_H = 22;
const DEFAULT_COL_STEP = 15.5;
const DEFAULT_ROW_STEP = 27;

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function normalizeCodageVerticalText(text: string): string {
  return normalizeAccents(text)
    .toUpperCase()
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]{2,}/g, ' ').trim())
    .join('\n')
    .replace(/^\n+|\n+$/g, '');
}

function resolveStrokes(ch: string, style: CodageVerticalStyle): VerticalGlyphStrokes | undefined {
  const map = style === 'droit' ? CODAGE_VERTICAL_STROKES_DROIT : CODAGE_VERTICAL_STROKES_COURBES;
  return map[ch] ?? map[ch.toUpperCase()];
}

const QUARTER_ROTATIONS = [0, 90, 180, 270] as const;

function createSeededRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function resolveEffectiveRotationMode(options: {
  verticalRotationMode?: CodageVerticalRotationMode;
  verticalVariableRotation?: boolean;
}): CodageVerticalRotationMode {
  if (options.verticalRotationMode) return options.verticalRotationMode;
  if (options.verticalVariableRotation === true) return 'alternating_line';
  return 'fixed_90';
}

function getHorizontalAdvance(ch: string): number {
  if (ch === ' ') return 7.5;
  if (ch === '.' || ch === ',' || ch === ':' || ch === ';' || ch === "'") return 9.5;
  if (ch === '-' || ch === '"') return 10.5;
  if (ch === '(' || ch === ')' || ch === '!') return 11.5;
  return DEFAULT_COL_STEP;
}

function clampNum(val: number | undefined, fallback: number, min: number, max: number): number {
  if (val === undefined || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function wrapWordsWithoutLeadingSpace(
  words: string[],
  limit: number,
  measure: (str: string) => number,
  spaceMeasure: number,
  allowSplitOversizedWord: boolean,
): string[] {
  const lines: string[] = [];
  let current = '';
  let currentW = 0;

  const pushOversizedWord = (word: string) => {
    let part = '';
    let partW = 0;
    for (const ch of word) {
      const chW = measure(ch);
      if (part && partW + chW > limit) {
        lines.push(part);
        part = ch;
        partW = chW;
      } else {
        part += ch;
        partW += chW;
      }
    }
    current = part;
    currentW = partW;
  };

  for (const word of words) {
    if (!word) continue;
    const wordW = measure(word);
    if (!current) {
      if (allowSplitOversizedWord && wordW > limit) {
        pushOversizedWord(word);
      } else {
        current = word;
        currentW = wordW;
      }
    } else if (currentW + spaceMeasure + wordW <= limit) {
      current += ' ' + word;
      currentW += spaceMeasure + wordW;
    } else {
      lines.push(current);
      if (allowSplitOversizedWord && wordW > limit) {
        pushOversizedWord(word);
      } else {
        current = word;
        currentW = wordW;
      }
    }
  }

  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

export function buildCodageVerticalLines(
  text: string,
  maxWidthChars: number | string = 0,
  maxContentWidthPx = 660,
  direction: CodageVerticalDirection = 'rows_bottom_up',
): string[] {
  const normalized = normalizeCodageVerticalText(text);
  if (normalized.length === 0) return [''];

  const paragraphs = normalized.split('\n');
  const parsedMax =
    maxWidthChars === 'auto' || maxWidthChars === '' || maxWidthChars === undefined
      ? 0
      : Number(maxWidthChars);
  const hasCharLimit = Number.isFinite(parsedMax) && parsedMax > 0;
  const measurePx = (str: string) =>
    Array.from(str).reduce((acc, ch) => acc + getHorizontalAdvance(ch), 0);
  const spacePx = getHorizontalAdvance(' ');

  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const words = para.split(' ').filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    if (hasCharLimit) {
      lines.push(
        ...wrapWordsWithoutLeadingSpace(
          words,
          Math.floor(parsedMax),
          (s) => s.length,
          1,
          true,
        ),
      );
    } else if (
      direction === 'rows_bottom_up' &&
      Number.isFinite(maxContentWidthPx) &&
      maxContentWidthPx > 0
    ) {
      lines.push(
        ...wrapWordsWithoutLeadingSpace(
          words,
          Math.max(DEFAULT_COL_STEP, maxContentWidthPx),
          measurePx,
          spacePx,
          true,
        ),
      );
    } else {
      lines.push(words.join(' '));
    }
  }

  return lines.length > 0 ? lines : [''];
}

type Pt2D = readonly [number, number];

function dist2D(a: Pt2D, b: Pt2D): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function lerp2D(a: Pt2D, b: Pt2D, t: number): Pt2D {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function buildRoundedSvgPath(pts: Pt2D[], closed: boolean, radius: number): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  if (radius <= 0.15 || pts.length < 3) {
    const body = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
    return closed ? `${body}Z` : body;
  }

  const workPts = closed ? pts.slice(0, -1) : pts;
  const n = workPts.length;
  if (n < 3) {
    const body = workPts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
    return closed ? `${body}Z` : body;
  }

  const corner = (i: number): [Pt2D, Pt2D, Pt2D] => {
    const p0 = workPts[(i - 1 + n) % n];
    const p1 = workPts[i];
    const p2 = workPts[(i + 1) % n];
    const d1 = dist2D(p0, p1);
    const d2 = dist2D(p1, p2);
    const r1 = Math.min(radius, d1 / 2.2);
    const r2 = Math.min(radius, d2 / 2.2);
    const a = lerp2D(p1, p0, r1 / Math.max(d1, 1e-6));
    const b = lerp2D(p1, p2, r2 / Math.max(d2, 1e-6));
    return [a, p1, b];
  };

  const cmds: string[] = [];
  if (closed) {
    const [, , startB] = corner(0);
    cmds.push(`M${startB[0].toFixed(1)},${startB[1].toFixed(1)}`);
    for (let i = 1; i <= n; i++) {
      const [a, p, b] = corner(i % n);
      cmds.push(`L${a[0].toFixed(1)},${a[1].toFixed(1)}Q${p[0].toFixed(1)},${p[1].toFixed(1)} ${b[0].toFixed(1)},${b[1].toFixed(1)}`);
    }
    cmds.push('Z');
  } else {
    cmds.push(`M${workPts[0][0].toFixed(1)},${workPts[0][1].toFixed(1)}`);
    for (let i = 1; i < n - 1; i++) {
      const [a, p, b] = corner(i);
      cmds.push(`L${a[0].toFixed(1)},${a[1].toFixed(1)}Q${p[0].toFixed(1)},${p[1].toFixed(1)} ${b[0].toFixed(1)},${b[1].toFixed(1)}`);
    }
    const last = workPts[n - 1];
    cmds.push(`L${last[0].toFixed(1)},${last[1].toFixed(1)}`);
  }
  return cmds.join('');
}

function renderSingleGlyphPaths(
  ch: string,
  cx: number,
  cy: number,
  glyphW: number,
  glyphH: number,
  baseAngleDeg: number,
  strokeColor: string,
  salt: number,
  cfg: {
    style: CodageVerticalStyle;
    strokeWidth: number;
    handwritten: number;
    curveRadius: number;
    wearGaps: number;
  },
): string {
  const strokes = resolveStrokes(ch, cfg.style);
  if (!strokes) return '';

  const isDroit = cfg.style === 'droit';
  const hw = isDroit ? 0 : cfg.handwritten / 100;
  const radiusPx = isDroit ? 0 : (cfg.curveRadius / 100) * (glyphH * 0.2);
  const gapProb = isDroit ? 0 : cfg.wearGaps / 100;

  const rng = createSeededRng((ch.charCodeAt(0) * 7919 + salt * 104729 + 13) >>> 0);
  const microTilt = (rng() * 2 - 1) * 4.0 * hw;
  const microScale = 1 + (rng() * 2 - 1) * 0.06 * hw;
  const totalAngleRad = ((baseAngleDeg + microTilt) * Math.PI) / 180;
  const cosA = Math.cos(totalAngleRad);
  const sinA = Math.sin(totalAngleRad);
  const halfW = glyphW / 2;
  const halfH = glyphH / 2;

  const cap = isDroit ? 'square' : 'round';
  const join = isDroit ? 'miter' : 'round';
  const paths: string[] = [];

  for (const stroke of strokes) {
    const isClosed =
      stroke.length > 3 &&
      Math.abs(stroke[0][0] - stroke[stroke.length - 1][0]) < 1e-6 &&
      Math.abs(stroke[0][1] - stroke[stroke.length - 1][1]) < 1e-6;

    // 1. Génération dans le carré [-1, +1] × [-1, +1]
    const sqPts: Pt2D[] = stroke.map(([gx, gy]) => [gx - 1, (gy - 2) / 2]);

    // Subdivide & bow in square space when handwritten > 0
    const detailedSq: Pt2D[] = [sqPts[0]];
    for (let i = 0; i < sqPts.length - 1; i++) {
      const a = sqPts[i];
      const b = sqPts[i + 1];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (hw > 0.02 && len > 0.6) {
        const nx = -dy / len;
        const ny = dx / len;
        const bow = (rng() * 2 - 1) * 0.13 * hw;
        detailedSq.push([(a[0] + b[0]) / 2 + nx * bow, (a[1] + b[1]) / 2 + ny * bow]);
      }
      detailedSq.push(b);
    }

    // 2. Rotation individuelle dans l'espace carré (+ jitter/micro-scale en espace carré)
    // 3. Redimensionnement en rectangle vertical après rotation
    const rectPts: Pt2D[] = detailedSq.map(([sx0, sy0], idx) => {
      let sx = sx0;
      let sy = sy0;
      if (hw > 0.02) {
        if (isClosed && idx === detailedSq.length - 1) {
          // Keep closed loop closure consistent
          sx = detailedSq[0][0];
          sy = detailedSq[0][1];
        } else {
          sx += (rng() * 2 - 1) * 0.085 * hw;
          sy += (rng() * 2 - 1) * 0.085 * hw;
        }
      }
      const rx = (sx * cosA - sy * sinA) * microScale;
      const ry = (sx * sinA + sy * cosA) * microScale;
      return [cx + rx * halfW, cy + ry * halfH];
    });
    if (isClosed && hw > 0.02 && rectPts.length > 1) {
      rectPts[rectPts.length - 1] = rectPts[0];
    }

    const d = buildRoundedSvgPath(rectPts, isClosed, radiusPx);
    const sw = cfg.strokeWidth * (1 + (rng() * 2 - 1) * 0.14 * hw);
    const op = hw > 0.1 ? [1, 1, 0.94, 0.88][Math.floor(rng() * 4)] : 1;
    let extra = '';
    if (gapProb > 0 && rng() < gapProb) {
      const g0 = 24 + rng() * 52;
      extra = ` pathLength="100" stroke-dasharray="${g0.toFixed(0)} 3.5 100"`;
    }
    paths.push(
      `<path d="${d}" fill="none" stroke="${strokeColor}" stroke-width="${sw.toFixed(2)}" stroke-linecap="${cap}" stroke-linejoin="${join}" opacity="${op}"${extra}/>`,
    );
  }

  return paths.join('');
}

export function encodeCodageVertical(
  text: string,
  options: CodageVerticalOptions = {},
): string {
  if (options.decode) return decodeCodageVertical(text);
  return normalizeCodageVerticalText(text);
}

export function decodeCodageVertical(cipher: string): string {
  return normalizeCodageVerticalText(cipher);
}

export function renderCodageVerticalSVG(
  text: string,
  options: {
    strokeColor?: string;
    verticalStyle?: CodageVerticalStyle;
    verticalDirection?: CodageVerticalDirection;
    verticalRotationMode?: CodageVerticalRotationMode;
    verticalVariableRotation?: boolean;
    verticalStrokeWidth?: number;
    verticalHandwritten?: number;
    verticalCurveRadius?: number;
    verticalWearGaps?: number;
    verticalMaxRows?: number | string;
    verticalMaxWidthPx?: number;
    verticalRuledLines?: boolean;
    showLabels?: boolean;
    decodeGuide?: 'none' | 'space' | 'underline' | 'dashed';
  } = {},
): string {
  const stroke = options.strokeColor || 'currentColor';
  const style: CodageVerticalStyle = options.verticalStyle === 'droit' ? 'droit' : 'courbes';
  const direction: CodageVerticalDirection = options.verticalDirection ?? 'rows_bottom_up';
  const rotMode = resolveEffectiveRotationMode(options);
  const ruledLines = Boolean(options.verticalRuledLines ?? false);
  const showLabels = Boolean(options.showLabels);
  const decodeGuide = options.decodeGuide ?? 'none';

  const strokeWidth = clampNum(options.verticalStrokeWidth, 1.8, 0.8, 4.5);
  const handwritten = clampNum(options.verticalHandwritten, 65, 0, 100);
  const curveRadius = clampNum(options.verticalCurveRadius, 75, 0, 100);
  const wearGaps = clampNum(options.verticalWearGaps, 35, 0, 100);

  const colStep = DEFAULT_COL_STEP;
  const baseRowStep = showLabels ? 35 : DEFAULT_ROW_STEP;
  const guideExtraH = decodeGuide !== 'none' ? 20 : 0;
  const rowStep = baseRowStep + guideExtraH;
  const padX = 6;
  const padY = 6;

  const maxContentWidthPx = Math.max(
    DEFAULT_COL_STEP * 3,
    (options.verticalMaxWidthPx ?? 660) - padX * 2,
  );
  const lines = buildCodageVerticalLines(
    text,
    options.verticalMaxRows ?? 0,
    maxContentWidthPx,
    direction,
  );
  const maxLineLen = Math.max(1, ...lines.map((l) => l.length));

  const getLetterAngle = (lineOrColIdx: number, charIdx: number, ch: string): number => {
    if (rotMode === 'fixed_90') return -90;
    if (rotMode === 'alternating_line') return QUARTER_ROTATIONS[lineOrColIdx % 4];
    const rotRng = createSeededRng((ch.charCodeAt(0) * 3571 + lineOrColIdx * 997 + charIdx * 131 + 17) >>> 0);
    if (rotMode === 'random_letter') {
      return QUARTER_ROTATIONS[Math.floor(rotRng() * 4)];
    }
    return Math.round(rotRng() * 360);
  };

  let numRows: number;
  let contentW: number;
  if (direction === 'rows_bottom_up') {
    numRows = lines.length;
    contentW = Math.max(
      24,
      ...lines.map((line) => Array.from(line).reduce((acc, ch) => acc + getHorizontalAdvance(ch), 0)),
    );
  } else {
    numRows = maxLineLen;
    contentW = lines.length * colStep;
  }

  const totalW = Math.max(40, padX * 2 + contentW);
  const totalH = Math.max(38, padY * 2 + numRows * rowStep);

  const parts: string[] = [];

  if (ruledLines) {
    for (let r = 0; r <= numRows; r++) {
      const ly = padY + r * rowStep;
      parts.push(
        `<line x1="${padX - 2}" y1="${ly.toFixed(1)}" x2="${(totalW - padX + 2).toFixed(1)}" y2="${ly.toFixed(1)}" stroke="${stroke}" stroke-width="0.7" opacity="0.22"/>`,
      );
    }
  }

  if (decodeGuide === 'underline' || decodeGuide === 'dashed') {
    const dashAttr = decodeGuide === 'dashed' ? ' stroke-dasharray="5 4"' : '';
    for (let r = 0; r < numRows; r++) {
      if (direction === 'rows_bottom_up' && !lines[numRows - 1 - r]) continue;
      const lineY = padY + (r + 1) * rowStep - 5;
      parts.push(
        `<line x1="${padX - 2}" y1="${lineY.toFixed(1)}" x2="${(totalW - padX + 2).toFixed(1)}" y2="${lineY.toFixed(1)}" stroke="${stroke}" stroke-width="1.15" opacity="0.45"${dashAttr}/>`,
      );
    }
  }

  const placeGlyphAt = (
    ch: string,
    cx: number,
    rowIdx: number,
    angleDeg: number,
    salt: number,
  ) => {
    const cy = showLabels
      ? padY + rowIdx * rowStep + GLYPH_DISPLAY_H / 2 + 2
      : padY + rowIdx * rowStep + baseRowStep / 2;

    if (ch !== ' ') {
      parts.push(
        renderSingleGlyphPaths(ch, cx, cy, GLYPH_DISPLAY_W, GLYPH_DISPLAY_H, angleDeg, stroke, salt, {
          style,
          strokeWidth,
          handwritten,
          curveRadius,
          wearGaps,
        }),
      );
    }

    if (showLabels && ch !== ' ') {
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${(cy + GLYPH_DISPLAY_H / 2 + 8).toFixed(1)}" text-anchor="middle" font-size="7" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.68">${escapeXml(ch)}</text>`,
      );
    }
  };

  let charOccurrence = 0;
  if (direction === 'rows_bottom_up') {
    lines.forEach((line, lineIdx) => {
      const rowIdx = numRows - 1 - lineIdx;
      let cursorX = padX;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        const adv = getHorizontalAdvance(ch);
        const angle = getLetterAngle(lineIdx, i, ch);
        placeGlyphAt(ch, cursorX + adv / 2, rowIdx, angle, ++charOccurrence);
        cursorX += adv;
      }
    });
  } else if (direction === 'top_down') {
    lines.forEach((line, colIdx) => {
      const cx = padX + colIdx * colStep + colStep / 2;
      for (let i = 0; i < line.length; i++) {
        const angle = getLetterAngle(colIdx, i, line[i]);
        placeGlyphAt(line[i], cx, i, angle, ++charOccurrence);
      }
    });
  } else {
    lines.forEach((line, colIdx) => {
      const cx = padX + colIdx * colStep + colStep / 2;
      for (let i = 0; i < line.length; i++) {
        const rowIdx = numRows - 1 - i;
        const angle = getLetterAngle(colIdx, i, line[i]);
        placeGlyphAt(line[i], cx, rowIdx, angle, ++charOccurrence);
      }
    });
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(totalW)} ${Math.ceil(totalH)}" width="${Math.ceil(totalW)}" height="${Math.ceil(totalH)}" class="inline-block overflow-visible" role="img" aria-label="Codage vertical">${parts.join('')}</svg>`;
}

export function renderCodageVerticalSingleGlyphSVG(
  ch: string,
  options: {
    strokeColor?: string;
    rotated?: boolean;
    size?: number;
    verticalStyle?: CodageVerticalStyle;
    verticalStrokeWidth?: number;
    verticalHandwritten?: number;
    verticalCurveRadius?: number;
    verticalWearGaps?: number;
  } = {},
): string {
  const stroke = options.strokeColor || 'currentColor';
  const rotated = options.rotated ?? true;
  const h = options.size ?? 26;
  const w = Math.round(h * (GLYPH_DISPLAY_W / GLYPH_DISPLAY_H) * 10) / 10;
  const pad = 4;
  const boxW = w + pad * 2;
  const boxH = h + pad * 2;
  const style: CodageVerticalStyle = options.verticalStyle === 'droit' ? 'droit' : 'courbes';
  const glyphMarkup = renderSingleGlyphPaths(
    ch,
    boxW / 2,
    boxH / 2,
    w,
    h,
    rotated ? -90 : 0,
    stroke,
    1,
    {
      style,
      strokeWidth: clampNum(options.verticalStrokeWidth, 2.0, 0.8, 4.5),
      handwritten: clampNum(options.verticalHandwritten, 65, 0, 100),
      curveRadius: clampNum(options.verticalCurveRadius, 75, 0, 100),
      wearGaps: clampNum(options.verticalWearGaps, 0, 0, 100),
    },
  );
  if (!glyphMarkup) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${boxW} ${boxH}" width="${boxW}" height="${boxH}" class="inline-block overflow-visible"></svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${boxW} ${boxH}" width="${boxW}" height="${boxH}" class="inline-block overflow-visible" role="img" aria-label="${escapeXml(ch)}">${glyphMarkup}</svg>`;
}

export function renderCodageVerticalKeySVG(
  options: {
    strokeColor?: string;
    accentColor?: string;
    verticalStyle?: CodageVerticalStyle;
    verticalDirection?: CodageVerticalDirection;
    verticalRotationMode?: CodageVerticalRotationMode;
    verticalVariableRotation?: boolean;
  } = {},
): string {
  const stroke = options.strokeColor || 'currentColor';
  const accent = options.accentColor || '#4338CA';
  const style: CodageVerticalStyle = options.verticalStyle === 'droit' ? 'droit' : 'courbes';
  const direction = options.verticalDirection ?? 'rows_bottom_up';
  const rotMode = resolveEffectiveRotationMode(options);

  const parts: string[] = [];
  const gw = 12.5;
  const gh = 23;

  const angleFor = (idx: number, charIdx: number, ch: string): number => {
    if (rotMode === 'fixed_90') return -90;
    if (rotMode === 'alternating_line') return QUARTER_ROTATIONS[idx % 4];
    const r = createSeededRng((ch.charCodeAt(0) * 3571 + idx * 997 + charIdx * 131 + 17) >>> 0);
    if (rotMode === 'random_letter') return QUARTER_ROTATIONS[Math.floor(r() * 4)];
    return Math.round(r() * 360);
  };

  if (direction === 'rows_bottom_up') {
    const rowWords = ['SCOUT', 'NORD'];
    const colStep = 17;
    const rowStep = 28;
    const ox = 24;
    const oy = 24;

    rowWords.forEach((word, lIdx) => {
      const rIdx = 1 - lIdx;
      for (let i = 0; i < word.length; i++) {
        const ch = word[i];
        const cx = ox + i * colStep + colStep / 2;
        const cy = oy + rIdx * rowStep + rowStep / 2;
        parts.push(
          renderSingleGlyphPaths(ch, cx, cy, gw, gh, angleFor(lIdx, i, ch), stroke, lIdx * 10 + i + 1, {
            style,
            strokeWidth: 1.8,
            handwritten: style === 'droit' ? 0 : 45,
            curveRadius: 75,
            wearGaps: 0,
          }),
        );
      }
    });

    const ayStart = oy + 2 * rowStep - 4;
    const ayEnd = oy + 4;
    parts.push(
      `<line x1="12" y1="${ayStart}" x2="12" y2="${ayEnd}" stroke="${accent}" stroke-width="1.6" stroke-linecap="round"/>`,
      `<polygon points="12,${ayEnd - 3} 8.5,${ayEnd + 3} 15.5,${ayEnd + 3}" fill="${accent}"/>`,
      `<line x1="${ox}" y1="${oy + 2 * rowStep + 10}" x2="${ox + 5 * colStep}" y2="${oy + 2 * rowStep + 10}" stroke="${accent}" stroke-width="1.5" stroke-linecap="round"/>`,
      `<polygon points="${ox + 5 * colStep + 3},${oy + 2 * rowStep + 10} ${ox + 5 * colStep - 3},${oy + 2 * rowStep + 6.5} ${ox + 5 * colStep - 3},${oy + 2 * rowStep + 13.5}" fill="${accent}"/>`,
      `<text x="12" y="${oy - 7}" font-size="8.5" font-weight="700" font-family="ui-sans-serif,sans-serif" fill="${accent}" text-anchor="middle">2. Remonter</text>`,
      `<text x="${ox + 2.5 * colStep}" y="${oy + 2 * rowStep + 23}" font-size="8.5" font-weight="700" font-family="ui-sans-serif,sans-serif" fill="${accent}" text-anchor="middle">1. Lire G → D (bas en haut)</text>`,
    );

    const W = ox + 5 * colStep + 18;
    const H = oy + 2 * rowStep + 32;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="inline-block overflow-visible" role="img" aria-label="Principe du codage vertical">${parts.join('')}</svg>`;
  }

  const cols = ['SCOUT', 'NORD'];
  const colStep = 19;
  const rowStep = 28;
  const ox = 22;
  const oy = 24;

  cols.forEach((word, cIdx) => {
    for (let r = 0; r < word.length; r++) {
      const ch = word[r];
      const rowIdx = direction === 'top_down' ? r : 4 - r;
      const cx = ox + cIdx * colStep + colStep / 2;
      const cy = oy + rowIdx * rowStep + rowStep / 2;
      parts.push(
        renderSingleGlyphPaths(ch, cx, cy, gw, gh, angleFor(cIdx, r, ch), stroke, cIdx * 10 + r + 1, {
          style,
          strokeWidth: 1.8,
          handwritten: style === 'droit' ? 0 : 45,
          curveRadius: 75,
          wearGaps: 0,
        }),
      );
    }
  });

  const ayStart = direction === 'top_down' ? oy + 4 : oy + 5 * rowStep - 4;
  const ayEnd = direction === 'top_down' ? oy + 5 * rowStep - 4 : oy + 4;
  parts.push(
    `<line x1="12" y1="${ayStart}" x2="12" y2="${ayEnd}" stroke="${accent}" stroke-width="1.6" stroke-linecap="round"/>`,
    direction === 'top_down'
      ? `<polygon points="12,${ayEnd + 3} 8.5,${ayEnd - 3} 15.5,${ayEnd - 3}" fill="${accent}"/>`
      : `<polygon points="12,${ayEnd - 3} 8.5,${ayEnd + 3} 15.5,${ayEnd + 3}" fill="${accent}"/>`,
    `<text x="${ox + colStep}" y="${oy + 5 * rowStep + 16}" font-size="8.5" font-weight="700" font-family="ui-sans-serif,sans-serif" fill="${accent}" text-anchor="middle">${direction === 'top_down' ? 'Colonnes haut → bas' : 'Colonnes bas → haut'}</text>`,
  );

  const W = ox + cols.length * colStep + 18;
  const H = oy + 5 * rowStep + 26;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="inline-block overflow-visible" role="img" aria-label="Principe du codage vertical">${parts.join('')}</svg>`;
}

export default {
  id: 'codage_vertical',
  name: "Vertical (Courbes -90°)",
  capability: 'symbolic_visual',
  settings: CODAGE_VERTICAL_SETTINGS,
  transform: (text: string, options: CodageVerticalOptions = {}) =>
    encodeCodageVertical(text, options),
  encode: encodeCodageVertical,
  decode: decodeCodageVertical,
  renderSvg: renderCodageVerticalSVG,
};
