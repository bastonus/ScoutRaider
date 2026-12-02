/**
 * Système de coordonnées (grille / carroyage) — Carroyage local 6×6 et projection métrique (Est, Nord).
 */
import type { ModuleSettingField } from '../utils';
import { normalizeAlpha } from '../utils';

export const SYSTEME_COORDONNEES_GRILLE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Grille carroyée SVG' },
      { value: 'text', label: 'Liste de coordonnées (texte)' },
    ],
  },
  {
    key: 'gridFormat',
    label: 'Format de coordonnées',
    type: 'select',
    defaultValue: 'alpha6',
    options: [
      { value: 'alpha6', label: 'Carroyage alphanumérique 6×6 (A1–F6)' },
      { value: 'metric', label: 'Carroyage métrique (Est, Nord)' },
    ],
  },
  {
    key: 'stepMeters',
    label: 'Pas de la grille métrique (m)',
    type: 'number',
    defaultValue: 100,
    min: 10,
    max: 5000,
    step: 50,
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres dans les cases de la grille',
    type: 'toggle',
    defaultValue: true,
  },
];

const GRID_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const COL_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

interface GridCoordOptions {
  gridFormat?: 'alpha6' | 'metric';
  stepMeters?: number;
}

export function encodeSystemeCoordonneesGrille(
  text: string,
  options: GridCoordOptions = {},
): { encoded_text: string } {
  const fmt = options.gridFormat === 'metric' ? 'metric' : 'alpha6';
  const step = Math.max(10, Number(options.stepMeters ?? 100) || 100);
  const clean = normalizeAlpha(text);
  const words = clean.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { encoded_text: '' };

  const encodeWord = (word: string) => {
    const out: string[] = [];
    for (const ch of word) {
      const idx = GRID_CHARS.indexOf(ch);
      if (idx < 0) continue;
      const col = idx % 6;
      const row = Math.floor(idx / 6);
      if (fmt === 'metric') {
        out.push(`(${(col + 1) * step}E,${(6 - row) * step}N)`);
      } else {
        out.push(`${COL_LETTERS[col]}${row + 1}`);
      }
    }
    return out.join(' ');
  };

  return {
    encoded_text: words.map(encodeWord).filter(Boolean).join(' / '),
  };
}

export function decodeSystemeCoordonneesGrille(
  encoded: string,
  options: GridCoordOptions = {},
): { decoded_text: string } {
  const step = Math.max(10, Number(options.stepMeters ?? 100) || 100);
  const words = encoded.split(/\s*\/\s*/);
  const decodedWords = words.map((w) => {
    const tokens = w.trim().split(/\s+/).filter(Boolean);
    let out = '';
    for (const tok of tokens) {
      const am = tok.match(/^([A-F])([1-6])$/i);
      if (am) {
        const col = COL_LETTERS.indexOf(am[1].toUpperCase());
        const row = parseInt(am[2], 10) - 1;
        const idx = row * 6 + col;
        if (idx >= 0 && idx < GRID_CHARS.length) out += GRID_CHARS[idx];
        continue;
      }
      const mm = tok.match(/^\(?(\d+)E\s*,\s*(\d+)N\)?$/i);
      if (mm) {
        const col = Math.round(parseInt(mm[1], 10) / step) - 1;
        const row = 6 - Math.round(parseInt(mm[2], 10) / step);
        const idx = row * 6 + col;
        if (col >= 0 && col < 6 && row >= 0 && row < 6 && idx < GRID_CHARS.length) {
          out += GRID_CHARS[idx];
        }
      }
    }
    return out;
  });

  const joined = decodedWords.filter(Boolean).join(' ');
  return { decoded_text: joined || encoded };
}

export function renderSystemeCoordonneesGrilleSvg(
  text: string,
  options: GridCoordOptions & { showLabels?: boolean; showSvgLabels?: boolean } = {},
): string {
  const showLabels = options.showLabels ?? options.showSvgLabels ?? true;
  const clean = normalizeAlpha(text);
  const activeIndices = new Map<number, number[]>();
  let order = 1;
  for (const ch of clean) {
    const idx = GRID_CHARS.indexOf(ch);
    if (idx >= 0) {
      const list = activeIndices.get(idx) || [];
      list.push(order++);
      activeIndices.set(idx, list);
    }
  }

  const cell = 30;
  const padL = 26;
  const padT = 24;
  const w = padL + 6 * cell + 14;
  const h = padT + 6 * cell + 14;
  const parts: string[] = [
    `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="8" fill="currentColor" fill-opacity="0.03" stroke="currentColor" stroke-opacity="0.22"/>`,
  ];

  for (let c = 0; c < 6; c++) {
    parts.push(
      `<text x="${padL + c * cell + cell / 2}" y="16" text-anchor="middle" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.7">${COL_LETTERS[c]}</text>`,
    );
  }
  for (let r = 0; r < 6; r++) {
    parts.push(
      `<text x="14" y="${padT + r * cell + cell / 2 + 3.5}" text-anchor="middle" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.7">${r + 1}</text>`,
    );
  }

  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      const idx = r * 6 + c;
      const ch = GRID_CHARS[idx];
      const hits = activeIndices.get(idx);
      const x = padL + c * cell;
      const y = padT + r * cell;
      parts.push(
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${hits ? '#0284C7' : 'none'}" fill-opacity="${hits ? '0.24' : '0'}" stroke="currentColor" stroke-opacity="0.22"/>`,
      );
      if (showLabels || hits) {
        parts.push(
          `<text x="${x + cell / 2}" y="${y + cell / 2 + 3.5}" text-anchor="middle" font-size="11" font-weight="${hits ? '700' : '500'}" font-family="ui-monospace, monospace" fill="${hits ? '#0284C7' : 'currentColor'}" opacity="${hits ? '1' : '0.45'}">${ch}</text>`,
        );
      }
      if (hits) {
        parts.push(
          `<text x="${x + cell - 2.5}" y="${y + 9}" text-anchor="end" font-size="7.5" font-weight="700" font-family="ui-monospace, monospace" fill="#0284C7">${hits.join(',')}</text>`,
        );
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="inline-block overflow-visible" role="img" aria-label="Carroyage 6x6">${parts.join('')}</svg>`;
}

export default {
  id: 'systeme_coordonnees_grille',
  name: 'Système de coordonnées (grille)',
  capability: 'alphanumeric',
  settings: SYSTEME_COORDONNEES_GRILLE_SETTINGS,
  encode: encodeSystemeCoordonneesGrille,
  decode: decodeSystemeCoordonneesGrille,
  renderSvg: renderSystemeCoordonneesGrilleSvg,
  transform: (text: string, opts?: GridCoordOptions) =>
    encodeSystemeCoordonneesGrille(text, opts).encoded_text,
};
