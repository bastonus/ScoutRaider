/**
 * Rosicrucien Module — Standard v2.3
 * Dedicated Rosicrucian cipher (single 3×3 grid, 3 letters per cell via dot position).
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export const ROSICRUCIEN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les symboles',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface RosicrucienFigureItem {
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

function renderRosicrucienGlyphInner(ch: string, stroke: string): string {
  const code = ch.charCodeAt(0) - 65;
  if (code < 0 || code > 25) return '';

  const cell = Math.floor(code / 3);
  const posInCell = code % 3;
  const walls = drawGridWalls3x3(cell, stroke);
  const col = cell % 3;
  const row = Math.floor(cell / 3);
  const cy = row === 0 ? 12 : row === 2 ? 16 : 14;
  let dx = 14;
  if (cell === 8) {
    dx = posInCell === 0 ? 10.5 : 17.5;
  } else {
    dx = posInCell === 0 ? 9.5 : posInCell === 1 ? 14 : 18.5;
  }
  if (col === 0) dx = Math.min(dx, 17);
  if (col === 2) dx = Math.max(dx, 11);
  return `${walls}<circle cx="${dx}" cy="${cy}" r="2.2" fill="${stroke}"/>`;
}

export function renderRosicrucienSVG(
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
          parts.push(`<g transform="translate(${cursorX}, ${oy})">${renderRosicrucienGlyphInner(ch, stroke)}</g>`);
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

export function encodeRosicrucien(text: string): {
  encoded_text: string;
  svg: string;
} {
  const clean = normalizeAccents(text).toUpperCase().replace(/[^A-Z0-9 \n]/g, '');
  return {
    encoded_text: clean,
    svg: renderRosicrucienSVG(clean),
  };
}

export function decodeRosicrucien(text: string): string {
  return normalizeAccents(text).toUpperCase().replace(/[^A-Z0-9 \n]/g, '');
}

/**
 * Independent responsive SVG figures for Rosicrucian Cipher:
 * - # dividing bars & position dots rendered in accentColor
 */
export function renderRosicrucianFiguresSVG(
  options: {
    strokeColor?: string;
    accentColor?: string;
    helpLevel?: 'all' | 'half';
    dotRadius?: number;
    strokeWidth?: number;
    customLabels?: Record<string, string>;
  } = {},
): RosicrucienFigureItem[] {
  const stroke = options.strokeColor || 'currentColor';
  const accent = options.accentColor || '#c8102e';
  const dotR = options.dotRadius ?? 3.1;
  const mainW = options.strokeWidth ?? 2.6;
  const labels = options.customLabels || {};
  const lbl = (k: string, f: string) => escapeXml(labels[k] ?? f);

  const cw = 64;
  const ch = 46;
  const ox = 12;
  const oy = 12;
  const gw = ox * 2 + cw * 3;
  const gh = oy + ch * 3 + 28;
  const cells = ['ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQR', 'STU', 'VWX', 'YZ'];
  const gridParts: string[] = [
    `<line data-annexe-role="accent" x1="${ox + cw}" y1="${oy}" x2="${ox + cw}" y2="${oy + ch * 3}" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" style="cursor:pointer"/>`,
    `<line data-annexe-role="accent" x1="${ox + cw * 2}" y1="${oy}" x2="${ox + cw * 2}" y2="${oy + ch * 3}" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" style="cursor:pointer"/>`,
    `<line data-annexe-role="accent" x1="${ox}" y1="${oy + ch}" x2="${ox + cw * 3}" y2="${oy + ch}" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" style="cursor:pointer"/>`,
    `<line data-annexe-role="accent" x1="${ox}" y1="${oy + ch * 2}" x2="${ox + cw * 3}" y2="${oy + ch * 2}" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" style="cursor:pointer"/>`,
  ];

  cells.forEach((group, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x0 = ox + col * cw;
    const y0 = oy + row * ch;
    const letters = group.split('');
    const xs =
      letters.length === 2
        ? [x0 + cw * 0.34, x0 + cw * 0.66]
        : [x0 + cw * 0.24, x0 + cw * 0.5, x0 + cw * 0.76];
    letters.forEach((chItem, lIdx) => {
      const lx = xs[lIdx];
      const ly = y0 + ch * 0.44;
      gridParts.push(
        `<text data-annexe-role="text" data-annexe-key="${chItem}" x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="central" font-size="13.5" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" style="cursor:text">${lbl(chItem, chItem)}</text>`,
        `<circle data-annexe-role="dot" cx="${lx}" cy="${y0 + ch * 0.76}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
      );
    });
  });

  gridParts.push(
    `<text data-annexe-role="text" data-annexe-key="rc_grid" x="${gw / 2}" y="${oy + ch * 3 + 17}" text-anchor="middle" font-size="11" font-weight="600" font-family="var(--font-ui)" fill="${stroke}" opacity="0.72" style="cursor:text">${lbl('rc_grid', 'Grille rosicrucienne (position du point)')}</text>`,
  );

  const mainGrid: RosicrucienFigureItem = {
    id: 'rc_grid',
    label: labels.rc_grid ?? 'Grille rosicrucienne',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${gw} ${gh}" width="${gw}" height="${gh}">${gridParts.join('')}</svg>`,
  };

  if (options.helpLevel === 'half') {
    return [mainGrid];
  }

  const renderWordExample = (word: string) => {
    const cell = 30;
    const gap = 4;
    const w = word.length * (cell + gap) + 8;
    const h = 54;
    const glyphs = word
      .split('')
      .map((chItem, idx) => {
        const gx = 4 + idx * (cell + gap);
        return `<g transform="translate(${gx}, 4)">${renderRosicrucienGlyphInner(chItem, stroke)}<text x="14" y="39" text-anchor="middle" font-size="11.5" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" opacity="0.82">${chItem}</text></g>`;
      })
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${glyphs}</svg>`;
  };

  return [
    mainGrid,
    { id: 'rc_ex_knights', label: 'Ex. KNIGHTS', svg: renderWordExample('KNIGHTS') },
    { id: 'rc_ex_templar', label: 'Ex. TEMPLAR', svg: renderWordExample('TEMPLAR') },
  ];
}

export default {
  id: 'rosicrucien',
  name: "Rosicrucien",
  capability: 'symbolic_visual',
  settings: ROSICRUCIEN_SETTINGS,
  transform: (text: string) => encodeRosicrucien(text).encoded_text,
  encode: encodeRosicrucien,
  decode: decodeRosicrucien,
  renderSVG: renderRosicrucienSVG,
  renderFiguresSVG: renderRosicrucianFiguresSVG,
};
