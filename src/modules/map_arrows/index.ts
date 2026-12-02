/**
 * Map Cipher (Code Flèches / Grille 5×6) Module
 * 5×6 Polybius-style grid:
 *   Row 1: A B C D E F
 *   Row 2: G H I J K L
 *   Row 3: M N O P Q R
 *   Row 4: S T U V W X
 *   Row 5: Y Z . . . .
 * Each letter is drawn as an upward arrow whose left barbs equal the row (1..5)
 * and whose right barbs equal the column (1..6), including the arrowhead arms.
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MapCipherMode = 'svg' | 'text';

export const MAP_CIPHER_GRID: string[][] = [
  ['A', 'B', 'C', 'D', 'E', 'F'],
  ['G', 'H', 'I', 'J', 'K', 'L'],
  ['M', 'N', 'O', 'P', 'Q', 'R'],
  ['S', 'T', 'U', 'V', 'W', 'X'],
  ['Y', 'Z', '', '', '', ''],
];

const LETTER_TO_COORD: Record<string, { row: number; col: number }> = {};
const COORD_TO_LETTER: Record<string, string> = {};

MAP_CIPHER_GRID.forEach((rowArr, rIdx) => {
  rowArr.forEach((ch, cIdx) => {
    if (!ch) return;
    const row = rIdx + 1;
    const col = cIdx + 1;
    LETTER_TO_COORD[ch] = { row, col };
    COORD_TO_LETTER[`${row}${col}`] = ch;
    COORD_TO_LETTER[`${row},${col}`] = ch;
    COORD_TO_LETTER[`${row}-${col}`] = ch;
  });
});

export const MAP_CIPHER_SETTINGS: ModuleSettingField[] = [
  {
    key: 'mapCipherMode',
    label: 'Rendu Map Cipher',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (flèches à barbes 5×6)' },
      { value: 'text', label: 'Coordonnées grille 5×6 (11–52)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les flèches',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface MapCipherOptions {
  mapCipherMode?: MapCipherMode;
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

export function getMapCipherCoord(ch: string): { row: number; col: number } | null {
  const up = normalizeAccents(ch).toUpperCase();
  return LETTER_TO_COORD[up] ?? null;
}

export function encodeMapCipher(
  text: string,
  options: MapCipherOptions = {},
): string {
  if (options.decode) return decodeMapCipher(text);
  const clean = normalizeAccents(text).toUpperCase();
  const lines = clean.split('\n');
  const encodedLines = lines.map((line) => {
    const words = line.trim().split(/\s+/).filter(Boolean);
    return words
      .map((word) => {
        const coords: string[] = [];
        for (const ch of word) {
          const c = LETTER_TO_COORD[ch];
          if (c) coords.push(`${c.row}${c.col}`);
        }
        return coords.join(' ');
      })
      .filter(Boolean)
      .join(' / ');
  });
  return encodedLines.join('\n');
}

export function decodeMapCipher(cipher: string): string {
  const trimmed = cipher.trim();
  if (!trimmed) return '';
  const lines = trimmed.split('\n');
  return lines
    .map((line) => {
      const words = line.split(/\s*\/\s*/);
      return words
        .map((w) => {
          const tokens = w.trim().split(/[\s;]+/).filter(Boolean);
          let wordOut = '';
          for (const tok of tokens) {
            const cleanTok = tok.replace(/[()[\]]/g, '');
            if (COORD_TO_LETTER[cleanTok]) {
              wordOut += COORD_TO_LETTER[cleanTok];
            } else if (/^[A-Za-z]+$/.test(cleanTok)) {
              wordOut += normalizeAccents(cleanTok).toUpperCase();
            }
          }
          return wordOut;
        })
        .filter(Boolean)
        .join(' ');
    })
    .join('\n');
}

function renderArrowGlyphElements(
  row: number,
  col: number,
  ox: number,
  oy: number,
  stroke: string,
): string {
  const cx = ox + 12;
  const topY = oy + 2;
  const botY = oy + 26;
  const armDx = 6.2;
  const armDy = 5.6;
  const stepY = 3.0;

  const lines: string[] = [
    `<line x1="${cx}" y1="${botY}" x2="${cx}" y2="${topY}" stroke="${stroke}" stroke-width="1.7" stroke-linecap="round"/>`,
  ];

  for (let r = 0; r < row; r++) {
    const sy = topY + r * stepY;
    lines.push(
      `<line x1="${cx}" y1="${sy.toFixed(1)}" x2="${(cx - armDx).toFixed(1)}" y2="${(sy + armDy).toFixed(1)}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`,
    );
  }

  for (let c = 0; c < col; c++) {
    const sy = topY + c * stepY;
    lines.push(
      `<line x1="${cx}" y1="${sy.toFixed(1)}" x2="${(cx + armDx).toFixed(1)}" y2="${(sy + armDy).toFixed(1)}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`,
    );
  }

  return `<g>${lines.join('')}</g>`;
}

export function renderMapCipherSVG(
  text: string,
  options: {
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const stroke = options.strokeColor || 'currentColor';
  const normalized = normalizeAccents(text)
    .toUpperCase()
    .replace(/[^A-Z \n]/g, ' ')
    .replace(/ {2,}/g, ' ');

  const cellW = 24;
  const rowH = options.showLabels ? 40 : 30;
  const lines = normalized.split('\n');
  let maxW = 48;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 2 + rowIdx * rowH;
    let cx = 2;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 10;
        continue;
      }
      const coord = LETTER_TO_COORD[ch];
      if (!coord) continue;

      parts.push(renderArrowGlyphElements(coord.row, coord.col, cx, oy, stroke));

      if (options.showLabels) {
        parts.push(
          `<text x="${cx + 12}" y="${oy + 35}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.72">${escapeXml(ch)}</text>`,
        );
      }

      cx += cellW;
    }

    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(32, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Map Cipher (Grille flèches 5×6)">${parts.join('')}</svg>`;
}

/**
 * Renders the canonical 5×6 reference coordinate grid diagram (rows 1–5 × cols 1–6)
 */
export function renderMapCipherGridSVG(strokeColor = 'currentColor'): string {
  const cellW = 26;
  const cellH = 22;
  const leftPad = 20;
  const topPad = 20;
  const cols = 6;
  const rows = 5;
  const width = leftPad + cols * cellW + 8;
  const height = topPad + rows * cellH + 8;

  const parts: string[] = [];

  for (let c = 0; c < cols; c++) {
    const x = leftPad + c * cellW + cellW / 2;
    parts.push(
      `<text x="${x}" y="${topPad - 5}" text-anchor="middle" font-size="11" font-weight="700" font-family="ui-monospace,monospace" fill="${strokeColor}">${c + 1}</text>`,
    );
  }
  for (let r = 0; r < rows; r++) {
    const y = topPad + r * cellH + cellH / 2 + 4;
    parts.push(
      `<text x="${leftPad - 7}" y="${y}" text-anchor="end" font-size="11" font-weight="700" font-family="ui-monospace,monospace" fill="${strokeColor}">${r + 1}</text>`,
    );
  }

  parts.push(
    `<rect x="${leftPad}" y="${topPad}" width="${cols * cellW}" height="${rows * cellH}" fill="none" stroke="${strokeColor}" stroke-width="1.8"/>`,
  );

  for (let c = 1; c < cols; c++) {
    const x = leftPad + c * cellW;
    parts.push(
      `<line x1="${x}" y1="${topPad}" x2="${x}" y2="${topPad + rows * cellH}" stroke="${strokeColor}" stroke-width="1.1"/>`,
    );
  }
  for (let r = 1; r < rows; r++) {
    const y = topPad + r * cellH;
    parts.push(
      `<line x1="${leftPad}" y1="${y}" x2="${leftPad + cols * cellW}" y2="${y}" stroke="${strokeColor}" stroke-width="1.1"/>`,
    );
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = MAP_CIPHER_GRID[r][c];
      if (!ch) continue;
      const x = leftPad + c * cellW + cellW / 2;
      const y = topPad + r * cellH + cellH / 2 + 4;
      parts.push(
        `<text x="${x}" y="${y}" text-anchor="middle" font-size="12" font-weight="700" font-family="ui-monospace,monospace" fill="${strokeColor}">${ch}</text>`,
      );
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" class="inline-block overflow-visible" role="img" aria-label="Grille 5×6 Map Cipher">${parts.join('')}</svg>`;
}

export default {
  id: 'map_cipher',
  name: "Flèches 5×6 (Grille)",
  capability: 'symbolic_visual',
  settings: MAP_CIPHER_SETTINGS,
  transform: (text: string, options?: MapCipherOptions) =>
    encodeMapCipher(text, options),
  encode: encodeMapCipher,
  decode: decodeMapCipher,
  renderSvg: renderMapCipherSVG,
};
