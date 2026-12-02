import { normalizeAccents, type ModuleSettingField } from '../utils';

export const BIFIDE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'key',
    label: 'Mot-clé grille 5×5',
    type: 'text',
    defaultValue: 'SCOUT',
    uppercase: true,
    placeholder: 'SCOUT',
  },
  {
    key: 'period',
    label: 'Période de fractionnement',
    type: 'number',
    defaultValue: 5,
    min: 2,
    max: 15,
  },
];

function buildBifidGrid(keyword: string = ''): string {
  const clean = normalizeAccents(keyword)
    .toUpperCase()
    .replace(/J/g, 'I')
    .replace(/[^A-Z]/g, '');
  let grid = '';
  for (const ch of clean + 'ABCDEFGHIKLMNOPQRSTUVWXYZ') {
    if (!grid.includes(ch)) grid += ch;
    if (grid.length === 25) break;
  }
  return grid;
}

export function encodeBifide(
  text: string,
  key: string = '',
  period: number = 5,
  decode: boolean = false,
): { encoded_text: string } {
  const grid = buildBifidGrid(key);
  const letters = normalizeAccents(text)
    .toUpperCase()
    .replace(/J/g, 'I')
    .replace(/[^A-Z]/g, '');
  if (!letters) return { encoded_text: '' };

  const p = Math.max(2, Math.floor(period));
  let result = '';

  for (let start = 0; start < letters.length; start += p) {
    const chunk = letters.slice(start, start + p);
    const rows: number[] = [];
    const cols: number[] = [];
    for (const ch of chunk) {
      const idx = grid.indexOf(ch);
      rows.push(Math.floor(idx / 5));
      cols.push(idx % 5);
    }

    if (!decode) {
      const stream = [...rows, ...cols];
      for (let i = 0; i < stream.length; i += 2) {
        result += grid[stream[i] * 5 + stream[i + 1]];
      }
    } else {
      const stream: number[] = [];
      for (let i = 0; i < chunk.length; i++) {
        stream.push(rows[i], cols[i]);
      }
      const half = chunk.length;
      for (let i = 0; i < half; i++) {
        result += grid[stream[i] * 5 + stream[i + half]];
      }
    }
  }

  return { encoded_text: result };
}

export default {
  id: 'bifide',
  name: "Bifide",
  capability: 'alphabetic',
  settings: BIFIDE_SETTINGS,
  transform: (text: string, opts?: { key?: string; period?: number; decode?: boolean }) =>
    encodeBifide(text, opts?.key ?? '', opts?.period ?? 5, opts?.decode ?? false).encoded_text,
  encode: encodeBifide,
};
