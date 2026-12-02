import { normalizeAccents, type ModuleSettingField } from '../utils';

export type RouteCipherPattern = 'spiral_cw' | 'snake_vert' | 'diag_tr';

export const ROUTE_CIPHER_SETTINGS: ModuleSettingField[] = [
  {
    key: 'faces',
    label: 'Colonnes de la matrice',
    type: 'number',
    defaultValue: 5,
    min: 2,
    max: 12,
  },
  {
    key: 'routePattern',
    label: 'Itinéraire de lecture',
    type: 'select',
    defaultValue: 'spiral_cw',
    options: [
      { value: 'spiral_cw', label: 'Spirale horaire (bord → centre)' },
      { value: 'snake_vert', label: 'Serpentin vertical alterné' },
      { value: 'diag_tr', label: 'Diagonales depuis haut-droite' },
    ],
  },
  {
    key: 'preserveSpaces',
    label: 'Conserver les espaces',
    type: 'toggle',
    defaultValue: false,
  },
];

function buildRoutePermutation(len: number, cols: number, pattern: RouteCipherPattern): number[] {
  const safeCols = Math.max(2, Math.min(12, cols));
  const rows = Math.ceil(len / safeCols);
  const perm: number[] = [];

  if (pattern === 'snake_vert') {
    for (let c = 0; c < safeCols; c++) {
      for (let step = 0; step < rows; step++) {
        const r = c % 2 === 0 ? step : rows - 1 - step;
        const idx = r * safeCols + c;
        if (idx < len) perm.push(idx);
      }
    }
    return perm;
  }

  if (pattern === 'diag_tr') {
    for (let s = 0; s <= rows + safeCols - 2; s++) {
      for (let r = 0; r < rows; r++) {
        const c = safeCols - 1 - (s - r);
        if (c >= 0 && c < safeCols) {
          const idx = r * safeCols + c;
          if (idx < len) perm.push(idx);
        }
      }
    }
    return perm;
  }

  // spiral_cw
  let top = 0;
  let bottom = rows - 1;
  let left = 0;
  let right = safeCols - 1;
  while (top <= bottom && left <= right) {
    for (let c = left; c <= right; c++) {
      const idx = top * safeCols + c;
      if (idx < len) perm.push(idx);
    }
    top++;
    for (let r = top; r <= bottom; r++) {
      const idx = r * safeCols + right;
      if (idx < len) perm.push(idx);
    }
    right--;
    if (top <= bottom) {
      for (let c = right; c >= left; c--) {
        const idx = bottom * safeCols + c;
        if (idx < len) perm.push(idx);
      }
      bottom--;
    }
    if (left <= right) {
      for (let r = bottom; r >= top; r--) {
        const idx = r * safeCols + left;
        if (idx < len) perm.push(idx);
      }
      left++;
    }
  }
  return perm;
}

export function encodeRouteCipher(
  text: string,
  cols = 5,
  pattern: RouteCipherPattern = 'spiral_cw',
  decode = false,
  preserveSpaces = false,
): { encoded_text: string } {
  const clean = normalizeAccents(text)
    .toUpperCase()
    .replace(preserveSpaces ? /[^A-Z0-9 ]/g : /[^A-Z0-9]/g, '');

  if (!clean) return { encoded_text: '' };

  if (!decode) {
    const chars = Array.from(clean);
    const perm = buildRoutePermutation(chars.length, cols, pattern);
    const out = perm.map((idx) => chars[idx]).join('');
    return { encoded_text: out.replace(/(.{5})/g, '$1 ').trim() };
  }

  const cipherChars = Array.from(clean.replace(/\s+/g, ''));
  const perm = buildRoutePermutation(cipherChars.length, cols, pattern);
  const restored = Array<string>(cipherChars.length).fill('');
  perm.forEach((origIdx, cipherPos) => {
    restored[origIdx] = cipherChars[cipherPos] ?? '';
  });
  return { encoded_text: restored.join('') };
}

export default {
  id: 'route_cipher',
  name: "Parcours en route",
  capability: 'alphabetic',
  settings: ROUTE_CIPHER_SETTINGS,
  transform: (text: string) => encodeRouteCipher(text).encoded_text,
  encode: encodeRouteCipher,
};
