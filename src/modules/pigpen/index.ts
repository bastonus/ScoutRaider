/**
 * Pigpen Module (Francs-maçons classique) — Standard v2.3
 * - Pure classic Masonic Pigpen SVG (2 grids # + 2 crosses ×)
 * - Encoded cipher text uses uniform stroke color (no forced colored dots)
 * - Annexe dividing bars (# and ×) & dots use customizable accentColor
 * - Interactive data-annexe-role attributes for direct manipulation
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export const PIGPEN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'pigpenMode',
    label: 'Rendu & police Pigpen',
    type: 'select',
    defaultValue: 'svg',
    renderAsFontPicker: true,
    options: [
      {
        value: 'svg',
        label: 'Grille vectorielle SVG (classique)',
        previewText: 'Grille # + Croix ×',
        previewNote: 'SVG',
      },
      {
        value: 'font_masonic',
        label: 'Police MasonicCipher (gravée)',
        fontClass: 'font-pigpen-masonic',
        previewText: 'SCOUT RAIDER',
        previewNote: 'Police TTF',
      },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les symboles',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface PigpenFigureItem {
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

function drawGridWalls3x3(pos: number, stroke: string): string {
  const col = pos % 3;
  const row = Math.floor(pos / 3);
  const w: string[] = [];
  if (col === 0) w.push(`<line x1="23" y1="5" x2="23" y2="23" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>`);
  if (col === 1) {
    w.push(`<line x1="5" y1="5" x2="5" y2="23" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>`);
    w.push(`<line x1="23" y1="5" x2="23" y2="23" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>`);
  }
  if (col === 2) w.push(`<line x1="5" y1="5" x2="5" y2="23" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>`);
  if (row === 0) w.push(`<line x1="5" y1="23" x2="23" y2="23" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>`);
  if (row === 1) {
    w.push(`<line x1="5" y1="5" x2="23" y2="5" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>`);
    w.push(`<line x1="5" y1="23" x2="23" y2="23" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>`);
  }
  if (row === 2) w.push(`<line x1="5" y1="5" x2="23" y2="5" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>`);
  return w.join('');
}

function renderMasonicGlyphInner(ch: string, stroke: string): string {
  const code = ch.charCodeAt(0) - 65;
  if (code < 0 || code > 25) return '';

  if (code <= 8) {
    return drawGridWalls3x3(code, stroke);
  }
  if (code <= 17) {
    const pos = code - 9;
    const col = pos % 3;
    const row = Math.floor(pos / 3);
    const dx = col === 0 ? 13 : col === 2 ? 15 : 14;
    const dy = row === 0 ? 13 : row === 2 ? 15 : 14;
    return `${drawGridWalls3x3(pos, stroke)}<circle cx="${dx}" cy="${dy}" r="2.4" fill="${stroke}"/>`;
  }
  if (ch === 'S') return `<path d="M5,6 L14,22 L23,6" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (ch === 'T') return `<path d="M5,5 L22,14 L5,23" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (ch === 'U') return `<path d="M23,5 L6,14 L23,23" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (ch === 'V') return `<path d="M5,22 L14,6 L23,22" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (ch === 'W') return `<path d="M5,6 L14,22 L23,6" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14" cy="10.5" r="2.3" fill="${stroke}"/>`;
  if (ch === 'X') return `<path d="M5,5 L22,14 L5,23" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10.5" cy="14" r="2.3" fill="${stroke}"/>`;
  if (ch === 'Y') return `<path d="M23,5 L6,14 L23,23" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="17.5" cy="14" r="2.3" fill="${stroke}"/>`;
  return `<path d="M5,22 L14,6 L23,22" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14" cy="17.5" r="2.3" fill="${stroke}"/>`;
}

export function renderPigpenSVG(
  text: string,
  options: { strokeColor?: string; showLabels?: boolean } = {},
): string {
  const clean = normalizeAccents(text).toUpperCase().replace(/[^A-Z0-9 \n]/g, '');
  const stroke = options.strokeColor || 'currentColor';
  const lines = clean.split('\n');
  const cellW = 30;
  const rowH = options.showLabels ? 42 : 30;
  let maxW = 60;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 4 + rowIdx * rowH;
    let cursorX = 4;
    const words = line.trim().split(/\s+/).filter(Boolean);
    words.forEach((word, wIdx) => {
      if (wIdx > 0) cursorX += 14;
      for (const ch of word) {
        if (ch >= 'A' && ch <= 'Z') {
          parts.push(`<g transform="translate(${cursorX}, ${oy})">${renderMasonicGlyphInner(ch, stroke)}</g>`);
        } else {
          parts.push(
            `<text x="${cursorX + 12}" y="${oy + 19}" text-anchor="middle" font-size="14" font-weight="600" font-family="var(--font-ui)" fill="${stroke}">${escapeXml(ch)}</text>`,
          );
        }
        if (options.showLabels) {
          parts.push(
            `<text x="${cursorX + 14}" y="${oy + 35}" text-anchor="middle" font-size="10" font-family="var(--font-ui)" fill="${stroke}" opacity="0.72">${escapeXml(ch)}</text>`,
          );
        }
        cursorX += cellW;
      }
    });
    if (cursorX > maxW) maxW = cursorX;
  });

  const height = Math.max(36, lines.length * rowH + 6);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${maxW + 4}" height="${height}" viewBox="0 0 ${maxW + 4} ${height}">${parts.join('')}</svg>`;
}

export function encodePigpen(text: string): {
  encoded_text: string;
  svg: string;
} {
  const clean = normalizeAccents(text).toUpperCase().replace(/[^A-Z0-9 \n]/g, '');
  return {
    encoded_text: clean,
    svg: renderPigpenSVG(clean),
  };
}

export function decodePigpen(text: string): string {
  return normalizeAccents(text).toUpperCase().replace(/[^A-Z0-9 \n]/g, '');
}

/**
 * Independent responsive SVG figures for Classic Masonic Pigpen:
 * - # dividing bars and × cross dividing bars rendered in accentColor
 * - Dots rendered in accentColor with configurable dotRadius
 */
export function renderMasonicPigpenFiguresSVG(
  options: {
    strokeColor?: string;
    accentColor?: string;
    helpLevel?: 'all' | 'half';
    dotRadius?: number;
    strokeWidth?: number;
    customLabels?: Record<string, string>;
  } = {},
): PigpenFigureItem[] {
  const stroke = options.strokeColor || 'currentColor';
  const accent = options.accentColor || '#c8102e';
  const dotR = options.dotRadius ?? 3.4;
  const mainW = options.strokeWidth ?? 2.6;
  const labels = options.customLabels || {};
  const lbl = (k: string, f: string) => escapeXml(labels[k] ?? f);

  const buildGridSvg = (
    letters: string[],
    dotted: boolean,
    captionKey: string,
    defaultCaption: string,
  ) => {
    const s = 34;
    const ox = 12;
    const oy = 10;
    const w = ox * 2 + s * 3;
    const h = oy + s * 3 + 26;
    const parts: string[] = [
      `<line data-annexe-role="accent" x1="${ox + s}" y1="${oy}" x2="${ox + s}" y2="${oy + s * 3}" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" style="cursor:pointer"/>`,
      `<line data-annexe-role="accent" x1="${ox + s * 2}" y1="${oy}" x2="${ox + s * 2}" y2="${oy + s * 3}" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" style="cursor:pointer"/>`,
      `<line data-annexe-role="accent" x1="${ox}" y1="${oy + s}" x2="${ox + s * 3}" y2="${oy + s}" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" style="cursor:pointer"/>`,
      `<line data-annexe-role="accent" x1="${ox}" y1="${oy + s * 2}" x2="${ox + s * 3}" y2="${oy + s * 2}" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" style="cursor:pointer"/>`,
    ];
    letters.forEach((ch, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const cx = ox + col * s + s / 2;
      const cy = oy + row * s + s / 2;
      parts.push(
        `<text data-annexe-role="text" data-annexe-key="${ch}" x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" style="cursor:text">${lbl(ch, ch)}</text>`,
      );
      if (dotted) {
        parts.push(`<circle data-annexe-role="dot" cx="${cx + 9.5}" cy="${cy - 8.5}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`);
      }
    });
    parts.push(
      `<text data-annexe-role="text" data-annexe-key="${captionKey}" x="${w / 2}" y="${oy + s * 3 + 16}" text-anchor="middle" font-size="11" font-weight="600" font-family="var(--font-ui)" fill="${stroke}" opacity="0.72" style="cursor:text">${lbl(captionKey, defaultCaption)}</text>`,
    );
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${parts.join('')}</svg>`;
  };

  const buildCrossSvg = (
    letters: [string, string, string, string],
    dotted: boolean,
    captionKey: string,
    defaultCaption: string,
  ) => {
    const w = 126;
    const h = 138;
    const cx = 63;
    const cy = 61;
    const arm = 40;
    const parts: string[] = [
      `<line data-annexe-role="accent" x1="${cx - arm}" y1="${cy - arm}" x2="${cx + arm}" y2="${cy + arm}" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" style="cursor:pointer"/>`,
      `<line data-annexe-role="accent" x1="${cx + arm}" y1="${cy - arm}" x2="${cx - arm}" y2="${cy + arm}" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" style="cursor:pointer"/>`,
      `<text data-annexe-role="text" data-annexe-key="${letters[0]}" x="${cx}" y="${cy - 26}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" style="cursor:text">${lbl(letters[0], letters[0])}</text>`,
      `<text data-annexe-role="text" data-annexe-key="${letters[1]}" x="${cx - 28}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" style="cursor:text">${lbl(letters[1], letters[1])}</text>`,
      `<text data-annexe-role="text" data-annexe-key="${letters[2]}" x="${cx + 28}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" style="cursor:text">${lbl(letters[2], letters[2])}</text>`,
      `<text data-annexe-role="text" data-annexe-key="${letters[3]}" x="${cx}" y="${cy + 27}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" style="cursor:text">${lbl(letters[3], letters[3])}</text>`,
    ];
    if (dotted) {
      parts.push(
        `<circle data-annexe-role="dot" cx="${cx}" cy="${cy - 13}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
        `<circle data-annexe-role="dot" cx="${cx - 14}" cy="${cy}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
        `<circle data-annexe-role="dot" cx="${cx + 14}" cy="${cy}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
        `<circle data-annexe-role="dot" cx="${cx}" cy="${cy + 14}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
      );
    }
    parts.push(
      `<text data-annexe-role="text" data-annexe-key="${captionKey}" x="${cx}" y="128" text-anchor="middle" font-size="11" font-weight="600" font-family="var(--font-ui)" fill="${stroke}" opacity="0.72" style="cursor:text">${lbl(captionKey, defaultCaption)}</text>`,
    );
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${parts.join('')}</svg>`;
  };

  const grid1: PigpenFigureItem = {
    id: 'mp_grid1',
    label: labels.mp_grid1 ?? 'Grille A–I',
    svg: buildGridSvg('ABCDEFGHI'.split(''), false, 'mp_grid1', 'Grille A–I'),
  };
  const cross1: PigpenFigureItem = {
    id: 'mp_cross1',
    label: labels.mp_cross1 ?? 'Croix S–V',
    svg: buildCrossSvg(['S', 'T', 'U', 'V'], false, 'mp_cross1', 'Croix S–V'),
  };

  if (options.helpLevel === 'half') {
    return [grid1, cross1];
  }

  return [
    grid1,
    {
      id: 'mp_grid2',
      label: labels.mp_grid2 ?? 'Grille J–R (point)',
      svg: buildGridSvg('JKLMNOPQR'.split(''), true, 'mp_grid2', 'J–R (point)'),
    },
    cross1,
    {
      id: 'mp_cross2',
      label: labels.mp_cross2 ?? 'Croix W–Z (point)',
      svg: buildCrossSvg(['W', 'X', 'Y', 'Z'], true, 'mp_cross2', 'W–Z (point)'),
    },
  ];
}

export function getFontClass(options: { pigpenMode?: string } = {}): string {
  return options.pigpenMode === 'font_masonic' ? 'font-pigpen-masonic' : '';
}

export default {
  id: 'pigpen',
  name: 'Chiffre des francs-maçons (Pigpen)',
  capability: 'symbolic_visual',
  settings: PIGPEN_SETTINGS,
  transform: (text: string) => encodePigpen(text).encoded_text,
  encode: encodePigpen,
  decode: decodePigpen,
  getFontClass,
  renderSVG: renderPigpenSVG,
  renderMasonicFiguresSVG: renderMasonicPigpenFiguresSVG,
};
