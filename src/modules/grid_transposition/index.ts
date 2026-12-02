import { normalizeAccents, type ModuleSettingField } from '../utils';

export type GridTranspositionMode = 'columns' | 'snake' | 'diagonal';

export const GRID_TRANSPOSITION_SETTINGS: ModuleSettingField[] = [
  {
    key: 'faces',
    label: 'Largeur de la grille (colonnes)',
    type: 'number',
    defaultValue: 4,
    min: 2,
    max: 10,
  },
  {
    key: 'routePattern',
    label: 'Parcours de lecture',
    type: 'select',
    defaultValue: 'columns',
    options: [
      { value: 'columns', label: 'Colonnes haut → bas' },
      { value: 'snake', label: 'Colonnes en serpentin (aller-retour)' },
      { value: 'diagonal', label: 'Diagonales montantes' },
    ],
  },
  {
    key: 'preserveSpaces',
    label: 'Conserver les espaces',
    type: 'toggle',
    defaultValue: false,
  },
];

function buildGridIndices(
  len: number,
  cols: number,
  mode: GridTranspositionMode,
): number[] {
  const safeCols = Math.max(2, Math.min(10, cols));
  const rows = Math.ceil(len / safeCols);
  const coords: number[] = [];

  if (mode === 'columns') {
    for (let c = 0; c < safeCols; c++) {
      for (let r = 0; r < rows; r++) {
        const idx = r * safeCols + c;
        if (idx < len) coords.push(idx);
      }
    }
    return coords;
  }

  if (mode === 'snake') {
    for (let c = 0; c < safeCols; c++) {
      for (let step = 0; step < rows; step++) {
        const r = c % 2 === 0 ? step : rows - 1 - step;
        const idx = r * safeCols + c;
        if (idx < len) coords.push(idx);
      }
    }
    return coords;
  }

  // diagonal (top-left to bottom-right sums d = r + c)
  for (let d = 0; d <= rows + safeCols - 2; d++) {
    for (let r = d; r >= 0; r--) {
      const c = d - r;
      if (r < rows && c >= 0 && c < safeCols) {
        const idx = r * safeCols + c;
        if (idx < len) coords.push(idx);
      }
    }
  }
  return coords;
}

export function encodeGridTransposition(
  text: string,
  cols = 4,
  mode: GridTranspositionMode = 'columns',
  decode = false,
  preserveSpaces = false,
): { encoded_text: string } {
  const clean = normalizeAccents(text)
    .toUpperCase()
    .replace(preserveSpaces ? /[^A-Z0-9 ]/g : /[^A-Z0-9]/g, '');

  if (!clean) return { encoded_text: '' };
  const chars = Array.from(clean);
  const perm = buildGridIndices(chars.length, cols, mode);

  if (!decode) {
    const out = perm.map((idx) => chars[idx]).join('');
    return { encoded_text: out.replace(/(.{4})/g, '$1 ').trim() };
  }

  const cipherChars = Array.from(clean.replace(/\s+/g, ''));
  const dPerm = buildGridIndices(cipherChars.length, cols, mode);
  const restored = Array<string>(cipherChars.length).fill('');
  dPerm.forEach((origIdx, cipherPos) => {
    restored[origIdx] = cipherChars[cipherPos] ?? '';
  });
  return { encoded_text: restored.join('') };
}

export default {
  id: 'grid_transposition',
  name: 'Transposition sur grille',
  capability: 'alphabetic',
  settings: GRID_TRANSPOSITION_SETTINGS,
  transform: (text: string) => encodeGridTransposition(text).encoded_text,
  encode: encodeGridTransposition,
};
