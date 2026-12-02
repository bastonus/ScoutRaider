/**
 * Wizpen Cipher Module — Standard v2.2
 * Dedicated implementation of Morgan Jones's Wizpen (https://github.com/numinit/wizpen):
 * - Compact form by default (glued characters sharing vertical strokes, stepX = cell)
 * - Expanded form option (spaced characters, like LaTeX \lsstyle)
 * - Case / dot modes: 1 dot (a–r), 2 dots (A–R), or preserve input case
 * - Exact Metafont/Ruby geometry (A–I open corners, J–R filled corners, S–V / W–Z crossed, 0–9 negative space)
 * - Supports both vector SVG (default) and Wizpen OTF/TTF font
 * - Dedicated theme-sensitive Annexe SVG figures derived from the Wizpen specification diagram.
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export type WizpenCaseMode = 'lowercase' | 'uppercase' | 'preserve';
export type WizpenSpacingMode = 'compact' | 'expanded';
export type WizpenRenderMode = 'svg' | 'font';

export const WIZPEN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'wizpenSpacing',
    label: 'Espacement (forme)',
    type: 'select',
    defaultValue: 'compact',
    options: [
      { value: 'compact', label: 'Compacte (caractères collés)' },
      { value: 'expanded', label: 'Espacée (caractères séparés)' },
    ],
  },
  {
    key: 'wizpenCase',
    label: 'Points (casse)',
    type: 'select',
    defaultValue: 'lowercase',
    options: [
      { value: 'lowercase', label: '1 point (a–r)' },
      { value: 'uppercase', label: '2 points (A–R)' },
      { value: 'preserve', label: 'Selon la casse (1 ou 2 pts)' },
    ],
  },
  {
    key: 'wizpenMode',
    label: 'Rendu Wizpen',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (traits partagés)' },
      { value: 'font', label: 'Police Wizpen (OTF/TTF)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les symboles',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface WizpenFigureItem {
  id: string;
  label: string;
  svg: string;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Renders a single Wizpen glyph in [0..S] × [0..S] matching script/wizpen.rb & the Wizpen key SVG.
 */
function renderWizpenGlyphInner(
  rawChar: string,
  S: number,
  stroke: string,
  accent: string,
): string {
  const h = S / 2;
  const sw = (S / 24) * 1.9;
  const upper = rawChar.toUpperCase();
  const parts: string[] = [];

  // Digits 0-9: negative space of A-I (1-9) and Z (0)
  if (rawChar >= '0' && rawChar <= '9') {
    if (rawChar === '0') {
      // Negative space of Z (solid square with strokes, matching wizpen.ttf)
      parts.push(`<rect x="0" y="0" width="${S}" height="${S}" fill="${stroke}"/>`);
      return parts.join('');
    }
    const idx = Number(rawChar) - 1; // 0..8 -> A..I
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const hasTop = row > 0;
    const hasRight = col < 2;
    const hasBottom = row < 2;
    const hasLeft = col > 0;

    // Negative polygon inside [0..S]x[0..S]: starts at corners/midpoints so corner triangles stay cut out
    // Exact vertices matching wizpen.rb `negative`:
    const negPolys: Record<number, string> = {
      0: `M0,0 L${S},0 L${S},${h} L${h},${S} L0,${S} Z`, // 1 (A)
      1: `M0,0 L${S},0 L${S},${h} L${h},${S} L0,${h} Z`, // 2 (B)
      2: `M0,0 L${S},0 L${S},${S} L${h},${S} L0,${h} Z`, // 3 (C)
      3: `M0,0 L${h},0 L${S},${h} L${h},${S} L0,${S} Z`, // 4 (D)
      4: `M${h},0 L${S},${h} L${h},${S} L0,${h} Z`, // 5 (E)
      5: `M${h},0 L${S},0 L${S},${S} L${h},${S} L0,${h} Z`, // 6 (F)
      6: `M0,0 L${h},0 L${S},${h} L${S},${S} L0,${S} Z`, // 7 (G)
      7: `M0,${h} L${h},0 L${S},${h} L${S},${S} L0,${S} Z`, // 8 (H)
      8: `M0,${h} L${h},0 L${S},0 L${S},${S} L0,${S} Z`, // 9 (I)
    };
    parts.push(`<path d="${negPolys[idx]}" fill="${stroke}" stroke="${stroke}" stroke-width="${sw * 0.55}" stroke-linejoin="miter"/>`);
    // Outer wall strokes as in wizpen.rb
    if (hasTop) parts.push(`<line x1="0" y1="0" x2="${S}" y2="0" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="square"/>`);
    if (hasRight) parts.push(`<line x1="${S}" y1="0" x2="${S}" y2="${S}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="square"/>`);
    if (hasBottom) parts.push(`<line x1="0" y1="${S}" x2="${S}" y2="${S}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="square"/>`);
    if (hasLeft) parts.push(`<line x1="0" y1="0" x2="0" y2="${S}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="square"/>`);
    return parts.join('');
  }

  const code = upper.charCodeAt(0) - 65;
  if (code < 0 || code > 25) return '';

  // GRID A: A-I (0..8 unfilled) & J-R (9..17 filled)
  if (code <= 17) {
    const filled = code >= 9;
    const idx = code % 9;
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const hasTop = row > 0;
    const hasRight = col < 2;
    const hasBottom = row < 2;
    const hasLeft = col > 0;

    // Walls
    if (hasTop) parts.push(`<line x1="0" y1="0" x2="${S}" y2="0" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="square"/>`);
    if (hasRight) parts.push(`<line x1="${S}" y1="0" x2="${S}" y2="${S}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="square"/>`);
    if (hasBottom) parts.push(`<line x1="0" y1="${S}" x2="${S}" y2="${S}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="square"/>`);
    if (hasLeft) parts.push(`<line x1="0" y1="0" x2="0" y2="${S}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="square"/>`);

    // Corner triangles where two walls meet
    const drawCorner = (dLine: string, dTri: string) => {
      if (filled) {
        parts.push(`<path d="${dTri}" fill="${stroke}" stroke="${stroke}" stroke-width="${sw * 0.75}" stroke-linejoin="miter"/>`);
      } else {
        parts.push(`<path d="${dLine}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="square" stroke-linejoin="miter"/>`);
      }
    };
    if (hasTop && hasLeft) drawCorner(`M0,${h} L${h},0`, `M0,${h} L0,0 L${h},0 Z`);
    if (hasTop && hasRight) drawCorner(`M${h},0 L${S},${h}`, `M${h},0 L${S},0 L${S},${h} Z`);
    if (hasRight && hasBottom) drawCorner(`M${S},${h} L${h},${S}`, `M${S},${h} L${S},${S} L${h},${S} Z`);
    if (hasBottom && hasLeft) drawCorner(`M${h},${S} L0,${h}`, `M${h},${S} L0,${S} L0,${h} Z`);

    // Dots: lowercase = 1 dot, uppercase = 2 dots (uniform color in encoded messages)
    const isTwoDots = rawChar >= 'A' && rawChar <= 'R';
    const dotR = Math.max(1.35, S * 0.068);
    if (isTwoDots) {
      parts.push(
        `<circle cx="${h}" cy="${S * 0.34}" r="${dotR}" fill="${stroke}"/>`,
        `<circle cx="${h}" cy="${S * 0.66}" r="${dotR}" fill="${stroke}"/>`,
      );
    } else {
      parts.push(`<circle cx="${h}" cy="${h}" r="${dotR}" fill="${stroke}"/>`);
    }
    return parts.join('');
  }

  // GRID B: S-V (unfilled) & W-Z (filled)
  const filled = upper >= 'W';
  const base = upper === 'S' || upper === 'W'
    ? 'S'
    : upper === 'T' || upper === 'X'
      ? 'T'
      : upper === 'U' || upper === 'Y'
        ? 'U'
        : 'V';

  if (base === 'S') {
    if (filled) parts.push(`<path d="M0,${h} L0,${S} L${h},${S} Z" fill="${stroke}" stroke="${stroke}" stroke-width="${sw * 0.75}" stroke-linejoin="miter"/>`);
    parts.push(`<path d="M0,0 V${S} H${S} V0 M0,0 L${S},${S} M0,${h} L${h},${S}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="square" stroke-linejoin="miter"/>`);
  } else if (base === 'U') {
    if (filled) parts.push(`<path d="M0,${h} L0,${S} L${h},${S} Z" fill="${stroke}" stroke="${stroke}" stroke-width="${sw * 0.75}" stroke-linejoin="miter"/>`);
    parts.push(`<path d="M${S},0 H0 V${S} H${S} M0,0 L${S},${S} M0,${h} L${h},${S}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="square" stroke-linejoin="miter"/>`);
  } else if (base === 'V') {
    if (filled) parts.push(`<path d="M${h},0 L${S},0 L${S},${h} Z" fill="${stroke}" stroke="${stroke}" stroke-width="${sw * 0.75}" stroke-linejoin="miter"/>`);
    parts.push(`<path d="M0,${S} V0 H${S} V${S} M0,0 L${S},${S} M${h},0 L${S},${h}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="square" stroke-linejoin="miter"/>`);
  } else {
    // T / X
    if (filled) parts.push(`<path d="M${h},0 L${S},0 L${S},${h} Z" fill="${stroke}" stroke="${stroke}" stroke-width="${sw * 0.75}" stroke-linejoin="miter"/>`);
    parts.push(`<path d="M0,0 H${S} V${S} H0 M0,0 L${S},${S} M${h},0 L${S},${h}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="square" stroke-linejoin="miter"/>`);
  }

  return parts.join('');
}

/**
 * Vector SVG Wizpen renderer.
 * - spacing='compact' (DEFAULT): characters in each word are glued together (stepX = S), sharing vertical strokes.
 * - spacing='expanded': characters have clear spacing between them (stepX = S + 7).
 */
export function renderWizpenSVG(
  text: string,
  options: {
    caseMode?: WizpenCaseMode;
    spacing?: WizpenSpacingMode;
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const caseMode = options.caseMode ?? 'lowercase';
  const spacing: WizpenSpacingMode = options.spacing ?? 'compact';
  const normalized = normalizeAccents(text).replace(/[^a-zA-Z0-9 \n]/g, '');
  const cased =
    caseMode === 'uppercase'
      ? normalized.toUpperCase()
      : caseMode === 'lowercase'
        ? normalized.toLowerCase()
        : normalized;

  const stroke = options.strokeColor || 'currentColor';
  const lines = cased.split('\n');
  const S = 24;
  const charGap = spacing === 'expanded' ? 7 : 0;
  const wordGap = spacing === 'expanded' ? 18 : 14;
  const stepX = S + charGap;
  const rowH = options.showLabels ? S + 17 : S + 6;
  const padX = 4;
  const padY = 4;
  let maxW = 56;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = padY + rowIdx * rowH;
    let cursorX = padX;
    const words = line.trim().split(/\s+/).filter(Boolean);
    words.forEach((word, wIdx) => {
      if (wIdx > 0) cursorX += wordGap;
      for (const ch of word) {
        parts.push(
          `<g transform="translate(${cursorX}, ${oy})">${renderWizpenGlyphInner(ch, S, stroke, stroke)}</g>`,
        );
        if (options.showLabels) {
          parts.push(
            `<text x="${cursorX + S / 2}" y="${oy + S + 11.5}" text-anchor="middle" font-size="9.5" font-weight="600" font-family="var(--font-ui)" fill="${stroke}" opacity="0.72">${escapeXml(ch.toUpperCase())}</text>`,
          );
        }
        cursorX += stepX;
      }
    });
    if (cursorX > maxW) maxW = cursorX;
  });

  const width = maxW + padX;
  const height = Math.max(32, lines.length * rowH + padY);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join('')}</svg>`;
}

export function encodeWizpen(
  text: string,
  caseMode: WizpenCaseMode = 'lowercase',
): {
  encoded_text: string;
  font_family: string;
  case_mode: WizpenCaseMode;
} {
  const clean = normalizeAccents(text).replace(/[^a-zA-Z0-9 \n.,!?'-]/g, '');
  const encoded_text =
    caseMode === 'uppercase'
      ? clean.toUpperCase()
      : caseMode === 'lowercase'
        ? clean.toLowerCase()
        : clean;

  return {
    encoded_text,
    font_family: 'Wizpen',
    case_mode: caseMode,
  };
}

export function decodeWizpen(text: string): string {
  return normalizeAccents(text).toUpperCase().replace(/[^A-Z0-9 \n.,!?'-]/g, '');
}

export const WIZPEN_REFERENCE_GROUPS = [
  { label: 'Grille 1 (A–I · coins ouverts)', chars: 'ABCDEFGHI'.split('') },
  { label: 'Grille 2 (J–R · coins remplis)', chars: 'JKLMNOPQR'.split('') },
  { label: 'Croix / Diagonales (S–V · ouverts)', chars: 'STUVWXYZ'.slice(0, 4).split('') },
  { label: 'Croix / Diagonales (W–Z · remplis)', chars: 'STUVWXYZ'.slice(4).split('') },
  { label: 'Chiffres (espace négatif 0–9)', chars: '1234567890'.split('') },
];

/**
 * Theme-sensitive responsive SVG figures converted directly from the user's Wizpen key SVG:
 * - Grid 1 (A–I): 3×3 grid with open corner ticks + dots
 * - Grid 2 (J–R): 3×3 grid with filled corner triangles + dots
 * - Cross 1 (S–V): 4-cell cross with open diagonals + corner ticks
 * - Cross 2 (W–Z): 4-cell cross with filled corner triangles + diagonals
 */
export function renderWizpenAnnexeFiguresSVG(
  caseMode: WizpenCaseMode = 'lowercase',
  options: {
    strokeColor?: string;
    accentColor?: string;
    helpLevel?: 'all' | 'half';
    dotRadius?: number;
    strokeWidth?: number;
    customLabels?: Record<string, string>;
  } = {},
): WizpenFigureItem[] {
  const stroke = options.strokeColor || 'currentColor';
  const accent = options.accentColor || '#c8102e';
  const dotR = options.dotRadius ?? 3.4;
  const mainW = options.strokeWidth ?? 3;
  const labels = options.customLabels || {};
  const lbl = (k: string, f: string) => escapeXml(labels[k] ?? f);
  const twoDots = caseMode === 'uppercase';

  const sAttr = `data-annexe-role="accent" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="miter" stroke-linecap="square" style="cursor:pointer"`;
  const fAttr = `data-annexe-role="accent" fill="${accent}" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="miter" style="cursor:pointer"`;
  const tNode = (x: number, y: number, key: string, fallback: string) =>
    `<text data-annexe-role="text" data-annexe-key="${key}" x="${x}" y="${y}" font-family="var(--font-ui)" font-size="18" font-weight="700" fill="${stroke}" text-anchor="middle" style="cursor:text">${lbl(key, fallback)}</text>`;
  const cNode = (x: number, y: number, key: string, fallback: string) =>
    `<text data-annexe-role="text" data-annexe-key="${key}" x="${x}" y="${y}" font-family="var(--font-ui)" font-size="11.5" font-weight="600" fill="${stroke}" text-anchor="middle" opacity="0.72" style="cursor:text">${lbl(key, fallback)}</text>`;

  const dotAt = (cx: number, cy: number) =>
    twoDots
      ? `<circle data-annexe-role="dot" cx="${cx}" cy="${cy - 4.5}" r="${Math.max(2.4, dotR * 0.88)}" fill="${accent}" style="cursor:pointer"/><circle data-annexe-role="dot" cx="${cx}" cy="${cy + 4.5}" r="${Math.max(2.4, dotR * 0.88)}" fill="${accent}" style="cursor:pointer"/>`
      : `<circle data-annexe-role="dot" cx="${cx}" cy="${cy}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`;

  const grid1Svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 208 228" width="166" height="182">
    <path ${sAttr} d="M0,64 H192 M0,128 H192 M64,0 V192 M128,0 V192"/>
    <path ${sAttr} d="M64,32 L32,64"/>${dotAt(32, 32)}${tNode(15, 22, 'A', 'A')}
    <path ${sAttr} d="M96,64 L64,32"/><path ${sAttr} d="M128,32 L96,64"/>${dotAt(96, 32)}${tNode(96, 22, 'B', 'B')}
    <path ${sAttr} d="M160,64 L128,32"/>${dotAt(160, 32)}${tNode(177, 22, 'C', 'C')}
    <path ${sAttr} d="M32,64 L64,96"/><path ${sAttr} d="M64,96 L32,128"/>${dotAt(32, 96)}${tNode(15, 102, 'D', 'D')}
    <path ${sAttr} d="M64,96 L96,64"/><path ${sAttr} d="M96,64 L128,96"/><path ${sAttr} d="M96,128 L64,96"/><path ${sAttr} d="M128,96 L96,128"/>${dotAt(86, 96)}${tNode(105, 102, 'E', 'E')}
    <path ${sAttr} d="M128,96 L160,64"/><path ${sAttr} d="M160,128 L128,96"/>${dotAt(160, 96)}${tNode(177, 102, 'F', 'F')}
    <path ${sAttr} d="M32,128 L64,160"/>${dotAt(32, 160)}${tNode(15, 182, 'G', 'G')}
    <path ${sAttr} d="M64,160 L96,128"/><path ${sAttr} d="M96,128 L128,160"/>${dotAt(96, 160)}${tNode(96, 182, 'H', 'H')}
    <path ${sAttr} d="M128,160 L160,128"/>${dotAt(160, 160)}${tNode(177, 182, 'I', 'I')}
    ${cNode(96, 212, 'wz_grid1', 'Grille A–I')}
  </svg>`;

  const grid2Svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 208 228" width="166" height="182">
    <path ${sAttr} d="M0,64 H192 M0,128 H192 M64,0 V192 M128,0 V192"/>
    <path ${fAttr} d="M64,32 L64,64 L32,64 Z"/>${dotAt(32, 32)}${tNode(15, 22, 'J', 'J')}
    <path ${fAttr} d="M96,64 L64,64 L64,32 Z"/><path ${fAttr} d="M128,32 L128,64 L96,64 Z"/>${dotAt(96, 32)}${tNode(96, 22, 'K', 'K')}
    <path ${fAttr} d="M160,64 L128,64 L128,32 Z"/>${dotAt(160, 32)}${tNode(177, 22, 'L', 'L')}
    <path ${fAttr} d="M32,64 L64,64 L64,96 Z"/><path ${fAttr} d="M64,96 L64,128 L32,128 Z"/>${dotAt(32, 96)}${tNode(15, 102, 'M', 'M')}
    <path ${fAttr} d="M64,96 L64,64 L96,64 Z"/><path ${fAttr} d="M96,64 L128,64 L128,96 Z"/><path ${fAttr} d="M96,128 L64,128 L64,96 Z"/><path ${fAttr} d="M128,96 L128,128 L96,128 Z"/>${dotAt(86, 96)}${tNode(105, 102, 'N', 'N')}
    <path ${fAttr} d="M128,96 L128,64 L160,64 Z"/><path ${fAttr} d="M160,128 L128,128 L128,96 Z"/>${dotAt(160, 96)}${tNode(177, 102, 'O', 'O')}
    <path ${fAttr} d="M32,128 L64,128 L64,160 Z"/>${dotAt(32, 160)}${tNode(15, 182, 'P', 'P')}
    <path ${fAttr} d="M64,160 L64,128 L96,128 Z"/><path ${fAttr} d="M96,128 L128,128 L128,160 Z"/>${dotAt(96, 160)}${tNode(96, 182, 'Q', 'Q')}
    <path ${fAttr} d="M128,160 L128,128 L160,128 Z"/>${dotAt(160, 160)}${tNode(177, 182, 'R', 'R')}
    ${cNode(96, 212, 'wz_grid2', 'Grille J–R (rempli)')}
  </svg>`;

  const cross1Svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 208 228" width="166" height="182">
    <g transform="translate(64 0)"><path ${sAttr} d="M0,0 V64 H64 V0 M0,0 L64,64 M0,32 L32,64"/></g>
    <g transform="translate(128 64)"><path ${sAttr} d="M64,0 H0 V64 H64 M0,0 L64,64 M0,32 L32,64"/></g>
    <g transform="translate(64 128)"><path ${sAttr} d="M0,64 V0 H64 V64 M0,0 L64,64 M32,0 L64,32"/></g>
    <g transform="translate(0 64)"><path ${sAttr} d="M0,0 H64 V64 H0 M0,0 L64,64 M32,0 L64,32"/></g>
    ${tNode(106.667, 27.333, 'S', 'S')}
    ${tNode(170.667, 91.333, 'U', 'U')}
    ${tNode(85.333, 176.667, 'V', 'V')}
    ${tNode(19, 112.667, 'T', 'T')}
    ${cNode(96, 212, 'wz_cross1', 'Croix S–V')}
  </svg>`;

  const cross2Svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 208 228" width="166" height="182">
    <g transform="translate(64 0)"><path ${fAttr} d="M0,32 L0,64 L32,64 Z"/><path ${sAttr} d="M0,0 V64 H64 V0 M0,0 L64,64 M0,32 L32,64"/></g>
    <g transform="translate(128 64)"><path ${fAttr} d="M0,32 L0,64 L32,64 Z"/><path ${sAttr} d="M64,0 H0 V64 H64 M0,0 L64,64 M0,32 L32,64"/></g>
    <g transform="translate(64 128)"><path ${fAttr} d="M32,0 L64,0 L64,32 Z"/><path ${sAttr} d="M0,64 V0 H64 V64 M0,0 L64,64 M32,0 L64,32"/></g>
    <g transform="translate(0 64)"><path ${fAttr} d="M32,0 L64,0 L64,32 Z"/><path ${sAttr} d="M0,0 H64 V64 H0 M0,0 L64,64 M32,0 L64,32"/></g>
    ${tNode(106.667, 27.333, 'W', 'W')}
    ${tNode(170.667, 91.333, 'Y', 'Y')}
    ${tNode(85.333, 176.667, 'Z', 'Z')}
    ${tNode(19, 112.667, 'X', 'X')}
    ${cNode(96, 212, 'wz_cross2', 'Croix W–Z (rempli)')}
  </svg>`;

  const gx = 28.5;
  const gy = 0;
  const dS = 45;
  const dh = dS / 2;
  const negCellPolys = [
    `M0,0 L${dS},0 L${dS},${dh} L${dh},${dS} L0,${dS} Z`,
    `M0,0 L${dS},0 L${dS},${dh} L${dh},${dS} L0,${dh} Z`,
    `M0,0 L${dS},0 L${dS},${dS} L${dh},${dS} L0,${dh} Z`,
    `M0,0 L${dh},0 L${dS},${dh} L${dh},${dS} L0,${dS} Z`,
    `M${dh},0 L${dS},${dh} L${dh},${dS} L0,${dh} Z`,
    `M${dh},0 L${dS},0 L${dS},${dS} L${dh},${dS} L0,${dh} Z`,
    `M0,0 L${dh},0 L${dS},${dh} L${dS},${dS} L0,${dS} Z`,
    `M0,${dh} L${dh},0 L${dS},${dh} L${dS},${dS} L0,${dS} Z`,
    `M0,${dh} L${dh},0 L${dS},0 L${dS},${dS} L0,${dS} Z`,
  ];
  const dLabelOffsets: Array<[number, number]> = [
    [19, 25],
    [22.5, 22],
    [26, 25],
    [19, 28],
    [22.5, 28],
    [26, 28],
    [19, 32],
    [22.5, 34],
    [26, 32],
  ];
  const dCellsSvg = negCellPolys
    .map((poly, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const ox = gx + col * dS;
      const oy = gy + row * dS;
      const [lx, ly] = dLabelOffsets[idx];
      const digit = String(idx + 1);
      return `<g transform="translate(${ox} ${oy})"><path data-annexe-role="accent" d="${poly}" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="${Math.max(1.4, mainW * 0.65)}" stroke-linejoin="miter" style="cursor:pointer"/></g><text data-annexe-role="text" data-annexe-key="${digit}" x="${ox + lx}" y="${oy + ly}" font-family="var(--font-ui)" font-size="16" font-weight="700" fill="${stroke}" text-anchor="middle" style="cursor:text">${lbl(digit, digit)}</text>`;
    })
    .join('');

  const digitsGridSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 208 228" width="166" height="182">
    <path ${sAttr} d="M${gx},${gy + dS} H${gx + dS * 3} M${gx},${gy + dS * 2} H${gx + dS * 3} M${gx + dS},${gy} V${gy + dS * 3} M${gx + dS * 2},${gy} V${gy + dS * 3}"/>
    ${dCellsSvg}
    <rect data-annexe-role="accent" x="76" y="148" width="40" height="40" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="${Math.max(1.4, mainW * 0.65)}" style="cursor:pointer"/>
    <text data-annexe-role="text" data-annexe-key="0" x="96" y="174" font-family="var(--font-ui)" font-size="16" font-weight="700" fill="${stroke}" text-anchor="middle" style="cursor:text">${lbl('0', '0')}</text>
    ${cNode(96, 212, 'wz_digits', 'Chiffres 1–9 & 0 (négatif)')}
  </svg>`;

  const g1: WizpenFigureItem = {
    id: 'wz_grid1',
    label: labels.wz_grid1 ?? 'Grille A–I',
    svg: grid1Svg,
  };
  const c1: WizpenFigureItem = {
    id: 'wz_cross1',
    label: labels.wz_cross1 ?? 'Croix S–V',
    svg: cross1Svg,
  };

  if (options.helpLevel === 'half') {
    return [g1, c1];
  }

  return [
    g1,
    {
      id: 'wz_grid2',
      label: labels.wz_grid2 ?? 'Grille J–R (rempli)',
      svg: grid2Svg,
    },
    c1,
    {
      id: 'wz_cross2',
      label: labels.wz_cross2 ?? 'Croix W–Z (rempli)',
      svg: cross2Svg,
    },
    {
      id: 'wz_digits',
      label: labels.wz_digits ?? 'Chiffres 1–9 & 0 (négatif)',
      svg: digitsGridSvg,
    },
  ];
}

export function renderWizpenKeySVG(
  caseMode: WizpenCaseMode = 'lowercase',
  options: { strokeColor?: string; accentColor?: string } = {},
): string {
  const figs = renderWizpenAnnexeFiguresSVG(caseMode, {
    strokeColor: options.strokeColor,
    accentColor: options.accentColor,
    helpLevel: 'all',
  });
  return figs[0]?.svg || '';
}

export default {
  id: 'wizpen',
  name: "Wizpen",
  capability: 'symbolic_visual',
  settings: WIZPEN_SETTINGS,
  transform: (text: string, opts?: { caseMode?: WizpenCaseMode }) =>
    encodeWizpen(text, opts?.caseMode ?? 'lowercase').encoded_text,
  encode: encodeWizpen,
  decode: decodeWizpen,
  renderSVG: renderWizpenSVG,
  renderKeySVG: renderWizpenKeySVG,
  renderAnnexeFiguresSVG: renderWizpenAnnexeFiguresSVG,
};
