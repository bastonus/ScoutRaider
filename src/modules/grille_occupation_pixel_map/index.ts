/**
 * Grille d'occupation / matrice binaire (pixel map) — Matrice #/. 5 colonnes réversible.
 */
import type { ModuleSettingField } from '../utils';
import { normalizeAlpha } from '../utils';

export const GRILLE_OCCUPATION_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Matrice pixel map SVG' },
      { value: 'text', label: 'Lignes binaires (# / .) ou RLE' },
    ],
  },
  {
    key: 'pixelNotation',
    label: 'Format texte',
    type: 'select',
    defaultValue: 'grid',
    options: [
      { value: 'grid', label: 'Matrice # et . (5 colonnes)' },
      { value: 'rle', label: 'Compressé RLE (ex. 1.1#3.)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les indices de lignes',
    type: 'toggle',
    defaultValue: true,
  },
];

interface PixelMapOptions {
  pixelNotation?: 'grid' | 'rle';
}

function encodeRleRow(row: string): string {
  let out = '';
  let i = 0;
  while (i < row.length) {
    const ch = row[i];
    let count = 1;
    while (i + count < row.length && row[i + count] === ch) count++;
    out += `${count}${ch}`;
    i += count;
  }
  return out;
}

function decodeRleRow(rle: string): string {
  if (!/\d+[.#]/.test(rle)) return rle;
  return rle.replace(/(\d+)([.#])/g, (_, n, ch) => ch.repeat(parseInt(n, 10)));
}

function buildRowsFromInput(text: string): { rows: string[]; isExplicitGrid: boolean } {
  const trimmed = text.trim();
  const explicit = trimmed
    .split(/[\n/]+/)
    .map((r) => r.trim())
    .filter(Boolean);
  if (explicit.length > 0 && explicit.every((r) => /^[.#01\s]+$/.test(r))) {
    return {
      rows: explicit.map((r) => r.replace(/\s+/g, '').replace(/1/g, '#').replace(/0/g, '.')),
      isExplicitGrid: true,
    };
  }

  const clean = normalizeAlpha(trimmed);
  const rows: string[] = [];
  for (const ch of clean) {
    if (ch === ' ') {
      rows.push('.....');
      continue;
    }
    const code = ch.charCodeAt(0);
    let val = -1;
    if (code >= 65 && code <= 90) val = code - 64; // 1..26
    else if (code >= 48 && code <= 53) val = 27 + (code - 48); // 27..31 for 0..4
    if (val < 0) continue;
    rows.push(val.toString(2).padStart(5, '0').replace(/1/g, '#').replace(/0/g, '.'));
  }
  return { rows, isExplicitGrid: false };
}

export function encodeGrilleOccupationPixelMap(
  text: string,
  options: PixelMapOptions = {},
): { encoded_text: string } {
  const { rows } = buildRowsFromInput(text);
  if (rows.length === 0) return { encoded_text: text.trim() };
  if (options.pixelNotation === 'rle') {
    return { encoded_text: rows.map(encodeRleRow).join(' / ') };
  }
  return { encoded_text: rows.join('\n') };
}

export function decodeGrilleOccupationPixelMap(encoded: string): { decoded_text: string } {
  const rawRows = encoded
    .split(/[\n/]+/)
    .map((r) => decodeRleRow(r.trim()).replace(/1/g, '#').replace(/0/g, '.'))
    .filter((r) => /^[.#]+$/.test(r));
  if (rawRows.length === 0) return { decoded_text: encoded };

  let out = '';
  for (const row of rawRows) {
    if (row === '.....') {
      out += ' ';
      continue;
    }
    if (row.length === 5) {
      const val = parseInt(row.replace(/#/g, '1').replace(/\./g, '0'), 2);
      if (val >= 1 && val <= 26) {
        out += String.fromCharCode(64 + val);
      } else if (val >= 27 && val <= 31) {
        out += String.fromCharCode(48 + (val - 27));
      }
    }
  }
  return { decoded_text: out.trim() || encoded };
}

export function renderGrilleOccupationPixelMapSvg(
  text: string,
  options: { showLabels?: boolean; showSvgLabels?: boolean } = {},
): string {
  const showLabels = options.showLabels ?? options.showSvgLabels ?? true;
  const { rows } = buildRowsFromInput(text);
  if (rows.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 90" width="220" height="90"><rect x="4" y="4" width="212" height="82" rx="8" fill="none" stroke="currentColor" stroke-opacity="0.25"/><text x="110" y="48" text-anchor="middle" font-size="11" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.7">Ex: PISTE ou .#..# / ##...</text></svg>`;
  }

  const cols = Math.max(...rows.map((r) => r.length), 5);
  const cell = 20;
  const padL = showLabels ? 24 : 10;
  const padT = 18;
  const w = padL + cols * cell + 14;
  const h = padT + rows.length * cell + 12;

  const parts: string[] = [
    `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="8" fill="currentColor" fill-opacity="0.03" stroke="currentColor" stroke-opacity="0.22"/>`,
  ];

  rows.forEach((row, rIdx) => {
    if (showLabels) {
      parts.push(
        `<text x="12" y="${padT + rIdx * cell + cell / 2 + 3.5}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.6">${rIdx + 1}</text>`,
      );
    }
    for (let cIdx = 0; cIdx < cols; cIdx++) {
      const filled = row[cIdx] === '#';
      const x = padL + cIdx * cell;
      const y = padT + rIdx * cell;
      parts.push(
        `<rect x="${x + 1}" y="${y + 1}" width="${cell - 2}" height="${cell - 2}" rx="3" fill="${filled ? '#15803D' : 'currentColor'}" fill-opacity="${filled ? '0.82' : '0.07'}" stroke="currentColor" stroke-opacity="0.18"/>`,
      );
    }
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="inline-block overflow-visible" role="img" aria-label="Pixel map terrain">${parts.join('')}</svg>`;
}

export default {
  id: 'grille_occupation_pixel_map',
  name: 'Grille d’occupation / Pixel Map',
  capability: 'map_overview',
  settings: GRILLE_OCCUPATION_SETTINGS,
  encode: encodeGrilleOccupationPixelMap,
  decode: decodeGrilleOccupationPixelMap,
  renderSvg: renderGrilleOccupationPixelMapSvg,
  transform: (text: string, opts?: PixelMapOptions) =>
    encodeGrilleOccupationPixelMap(text, opts).encoded_text,
};
