/**
 * Polybe Module — Standard v2.1
 * Supports 6×6 alphanumeric checkerboard (A-Z, 0-9) and classic 5×5 (A-Z, I=J),
 * with clean word separation and lossless decoding.
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export type PolybeVariant = '6x6' | '5x5';

export const POLYBE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'polybeVariant',
    label: 'Taille de grille',
    type: 'select',
    defaultValue: '6x6',
    options: [
      { value: '6x6', label: 'Carré 6×6 (A–Z, 0–9)' },
      { value: '5x5', label: 'Carré 5×5 classique (I=J)' },
    ],
  },
];

export const POLYBE_GRID = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
export const POLYBE_GRID_5X5 = 'ABCDEFGHIKLMNOPQRSTUVWXYZ';

export const POLYBE_LOOKUP: Record<string, string> = {};
const REVERSE_6X6: Record<string, string> = {};
for (let i = 0; i < POLYBE_GRID.length; i++) {
  const row = Math.floor(i / 6) + 1;
  const col = (i % 6) + 1;
  const coord = `${row}${col}`;
  POLYBE_LOOKUP[POLYBE_GRID[i].toLowerCase()] = coord;
  REVERSE_6X6[coord] = POLYBE_GRID[i];
}

const POLYBE_5X5_LOOKUP: Record<string, string> = {};
const REVERSE_5X5: Record<string, string> = {};
for (let i = 0; i < POLYBE_GRID_5X5.length; i++) {
  const row = Math.floor(i / 5) + 1;
  const col = (i % 5) + 1;
  const coord = `${row}${col}`;
  POLYBE_5X5_LOOKUP[POLYBE_GRID_5X5[i]] = coord;
  REVERSE_5X5[coord] = POLYBE_GRID_5X5[i];
}
POLYBE_5X5_LOOKUP['J'] = POLYBE_5X5_LOOKUP['I'];

export function encodePolybe(
  text: string,
  variant: PolybeVariant = '6x6',
): { encoded_text: string; variant: PolybeVariant } {
  const normalized = normalizeAccents(text).toUpperCase();
  const lines = normalized.split(/\r?\n/);

  const encodedLines = lines.map((line) => {
    const words = line.trim().split(/\s+/).filter(Boolean);
    return words
      .map((word) =>
        word
          .split('')
          .map((ch) => {
            if (variant === '5x5') {
              return POLYBE_5X5_LOOKUP[ch] ?? ch;
            }
            return POLYBE_LOOKUP[ch.toLowerCase()] ?? ch;
          })
          .join(' '),
      )
      .join(' / ');
  });

  return { encoded_text: encodedLines.join('\n'), variant };
}

export function decodePolybe(
  text: string,
  variant: PolybeVariant = '6x6',
): string {
  const rev = variant === '5x5' ? REVERSE_5X5 : REVERSE_6X6;
  const coordPattern = variant === '5x5' ? /^[1-5]{2}$/ : /^[1-6]{2}$/;
  const lines = text.split(/\r?\n/);

  return lines
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return '';
      const words = trimmed.split(/\s*\/\s*|\s{3,}/);
      return words
        .map((w) =>
          w
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .map((tok) => (coordPattern.test(tok) && rev[tok] ? rev[tok] : tok))
            .join(''),
        )
        .join(' ');
    })
    .join('\n');
}

export default {
  id: 'polybe',
  name: 'Carré de Polybe',
  capability: 'alphanumeric',
  settings: POLYBE_SETTINGS,
  transform: (text: string, opts?: { variant?: PolybeVariant }) =>
    encodePolybe(text, opts?.variant ?? '6x6').encoded_text,
  encode: encodePolybe,
  decode: decodePolybe,
  lookup: POLYBE_LOOKUP,
  grid: POLYBE_GRID,
};
