import { normalizeAccents, type ModuleSettingField } from '../utils';

export const PLAYFAIR_SETTINGS: ModuleSettingField[] = [
  {
    key: 'key',
    label: 'Mot-clé grille 5×5',
    type: 'text',
    defaultValue: 'SCOUT',
    uppercase: true,
    placeholder: 'SCOUT',
  },
];

function buildPlayfairGrid(keyword: string = 'SCOUT'): string[] {
  const clean = normalizeAccents(keyword)
    .toUpperCase()
    .replace(/J/g, 'I')
    .replace(/[^A-Z]/g, '');
  const grid: string[] = [];
  for (const ch of clean + 'ABCDEFGHIKLMNOPQRSTUVWXYZ') {
    if (!grid.includes(ch)) grid.push(ch);
    if (grid.length === 25) break;
  }
  return grid;
}

export function encodePlayfair(
  text: string,
  key: string = 'SCOUT',
  decode: boolean = false,
): { encoded_text: string; grid: string[] } {
  const grid = buildPlayfairGrid(key);
  const pos = (ch: string) => {
    const idx = grid.indexOf(ch);
    return [Math.floor(idx / 5), idx % 5];
  };

  const letters = normalizeAccents(text)
    .toUpperCase()
    .replace(/J/g, 'I')
    .replace(/[^A-Z]/g, '');

  const pairs: [string, string][] = [];
  if (!decode) {
    let i = 0;
    while (i < letters.length) {
      const a = letters[i];
      const b = letters[i + 1];
      if (!b || a === b) {
        pairs.push([a, a === 'X' ? 'Z' : 'X']);
        i += 1;
      } else {
        pairs.push([a, b]);
        i += 2;
      }
    }
  } else {
    for (let i = 0; i < letters.length; i += 2) {
      pairs.push([letters[i], letters[i + 1] || 'X']);
    }
  }

  const step = decode ? 4 : 1;
  const outPairs = pairs.map(([a, b]) => {
    const [r1, c1] = pos(a);
    const [r2, c2] = pos(b);
    if (r1 === r2) {
      return grid[r1 * 5 + ((c1 + step) % 5)] + grid[r2 * 5 + ((c2 + step) % 5)];
    }
    if (c1 === c2) {
      return grid[((r1 + step) % 5) * 5 + c1] + grid[((r2 + step) % 5) * 5 + c2];
    }
    return grid[r1 * 5 + c2] + grid[r2 * 5 + c1];
  });

  return { encoded_text: outPairs.join(' '), grid };
}

export default {
  id: 'playfair',
  name: "Playfair",
  capability: 'alphabetic',
  settings: PLAYFAIR_SETTINGS,
  transform: (text: string, opts?: { key?: string; decode?: boolean }) =>
    encodePlayfair(text, opts?.key ?? 'SCOUT', opts?.decode ?? false).encoded_text,
  encode: encodePlayfair,
};
