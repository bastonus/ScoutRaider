/**
 * Hexahue Cipher Module (Josh Cramer)
 * Color grid definitions & OpenType COLR/CPAL font: hexahue.colr.ttf (Bryndan W. Meyerholt)
 * - 2x3 colored pixel blocks for A-Z (6 chromatic hues), 0-9 (black/gray/white), '.', ',', space (' ') / '_'
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import { HEXAHUE_COLORS, HEXAHUE_GLYPHS } from './hexahueGlyphs';

export type HexahueMode = 'svg' | 'font';
export type HexahueSpaceStyle = 'black' | 'white';

export const HEXAHUE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'hexahueMode',
    label: 'Rendu Hexahue',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (blocs 2×3 couleur)' },
      { value: 'font', label: 'Police couleur (hexahue.colr.ttf)' },
    ],
  },
  {
    key: 'hexahueSpaceStyle',
    label: 'Bloc d’espace entre mots',
    type: 'select',
    defaultValue: 'black',
    options: [
      { value: 'black', label: 'Bloc tout noir (_) — recommandé' },
      { value: 'white', label: 'Bloc tout blanc (espace)' },
    ],
    hint: 'Dans hexahue.colr.ttf, « _ » trace un bloc tout noir et l’espace un bloc tout blanc',
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les caractères sous les blocs',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface HexahueOptions {
  hexahueMode?: HexahueMode;
  hexahueSpaceStyle?: HexahueSpaceStyle;
  showSvgLabels?: boolean;
  decode?: boolean;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function normalizeHexahueText(
  text: string,
  spaceStyle: HexahueSpaceStyle = 'black',
): string {
  const cleaned = normalizeAccents(text)
    .toUpperCase()
    .replace(/[^A-Z0-9.,_ \n]/g, ' ')
    .replace(/ {2,}/g, ' ');
  if (spaceStyle === 'black') {
    return cleaned.replace(/ /g, '_');
  }
  return cleaned.replace(/_/g, ' ');
}

export function encodeHexahue(
  text: string,
  options: HexahueOptions = {},
): string {
  if (options.decode) return decodeHexahue(text);
  const spaceStyle: HexahueSpaceStyle = options.hexahueSpaceStyle ?? 'black';
  return normalizeHexahueText(text, spaceStyle);
}

export function decodeHexahue(cipher: string): string {
  return normalizeAccents(cipher)
    .toUpperCase()
    .replace(/_/g, ' ')
    .replace(/[^A-Z0-9., \n]/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

export function renderHexahueSVG(
  text: string,
  options: {
    hexahueSpaceStyle?: HexahueSpaceStyle;
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const spaceStyle: HexahueSpaceStyle = options.hexahueSpaceStyle ?? 'black';
  const stroke = options.strokeColor || 'currentColor';
  const encoded = normalizeHexahueText(text, spaceStyle);

  const cell = 8.5;
  const tileW = cell * 2; // 17
  const tileH = cell * 3; // 25.5
  const gapX = 5;
  const rowH = options.showLabels ? 40 : 31;
  const lines = encoded.split('\n');
  let maxW = 48;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 3 + rowIdx * rowH;
    let cx = 4;

    for (const ch of line) {
      const grid = HEXAHUE_GLYPHS[ch];
      if (!grid) continue;

      const rects: string[] = [];
      for (let idx = 0; idx < 6; idx++) {
        const colIdx = idx % 2;
        const rowCell = Math.floor(idx / 2);
        const rx = (cx + colIdx * cell).toFixed(1);
        const ry = (oy + rowCell * cell).toFixed(1);
        const fill = HEXAHUE_COLORS[grid[idx]].hex;
        rects.push(
          `<rect x="${rx}" y="${ry}" width="${cell}" height="${cell}" fill="${fill}"/>`,
        );
      }

      // Crisp hairline frame around each 2x3 block so white/black tiles stay readable on any theme
      parts.push(
        `<g>${rects.join('')}<rect x="${cx.toFixed(1)}" y="${oy.toFixed(1)}" width="${tileW}" height="${tileH}" fill="none" stroke="rgba(128,128,128,0.48)" stroke-width="0.9" rx="1.2"/></g>`,
      );

      if (options.showLabels) {
        const lbl = ch === '_' || ch === ' ' ? '␣' : ch;
        parts.push(
          `<text x="${(cx + tileW / 2).toFixed(1)}" y="${(oy + tileH + 10).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.72">${escapeXml(lbl)}</text>`,
        );
      }

      cx += tileW + gapX;
    }

    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(32, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Alphabet Hexahue">${parts.join('')}</svg>`;
}

export default {
  id: 'hexahue',
  name: 'Alphabet Hexahue',
  capability: 'symbolic_visual',
  settings: HEXAHUE_SETTINGS,
  transform: (text: string, options?: HexahueOptions) =>
    encodeHexahue(text, options),
  encode: encodeHexahue,
  decode: decodeHexahue,
  renderSvg: renderHexahueSVG,
};
