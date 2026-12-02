import { normalizeAccents, type ModuleSettingField } from '../utils';

export const TRIFID_SETTINGS: ModuleSettingField[] = [
  {
    key: 'key',
    label: 'Mot-clé du cube 3×3×3',
    type: 'text',
    defaultValue: 'SCOUT',
    placeholder: 'Ex: SCOUT',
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

const CUBE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ+';

function buildTrifidCube(rawKey: string): string[] {
  const clean = normalizeAccents(rawKey || '')
    .toUpperCase()
    .replace(/[^A-Z+]/g, '');
  const seen = new Set<string>();
  const cube: string[] = [];
  for (const ch of clean + CUBE_ALPHABET) {
    if (!seen.has(ch)) {
      seen.add(ch);
      cube.push(ch);
    }
  }
  return cube;
}

export function encodeTrifid(
  text: string,
  key = 'SCOUT',
  period = 5,
  decode = false,
): { encoded_text: string; cube: string[] } {
  const cube = buildTrifidCube(key);
  const p = Math.max(2, Math.min(15, Math.floor(period) || 5));
  const clean = normalizeAccents(text)
    .toUpperCase()
    .replace(/[^A-Z+]/g, '');

  if (!clean) return { encoded_text: '', cube };

  const charToCoords = (ch: string): [number, number, number] => {
    const idx = cube.indexOf(ch);
    const safe = idx >= 0 ? idx : 26;
    const layer = Math.floor(safe / 9);
    const rem = safe % 9;
    const row = Math.floor(rem / 3);
    const col = rem % 3;
    return [layer, row, col];
  };

  const coordsToChar = (l: number, r: number, c: number): string =>
    cube[l * 9 + r * 3 + c] ?? '+';

  if (!decode) {
    const outGroups: string[] = [];
    for (let i = 0; i < clean.length; i += p) {
      const block = clean.slice(i, i + p).split('');
      const layers: number[] = [];
      const rows: number[] = [];
      const cols: number[] = [];
      for (const ch of block) {
        const [l, r, c] = charToCoords(ch);
        layers.push(l);
        rows.push(r);
        cols.push(c);
      }
      const stream = [...layers, ...rows, ...cols];
      let g = '';
      for (let j = 0; j < stream.length; j += 3) {
        g += coordsToChar(stream[j], stream[j + 1], stream[j + 2]);
      }
      outGroups.push(g);
    }
    return { encoded_text: outGroups.join(' '), cube };
  }

  let plain = '';
  for (let i = 0; i < clean.length; i += p) {
    const block = clean.slice(i, i + p).split('');
    const len = block.length;
    const stream: number[] = [];
    for (const ch of block) {
      const [l, r, c] = charToCoords(ch);
      stream.push(l, r, c);
    }
    for (let j = 0; j < len; j++) {
      plain += coordsToChar(stream[j], stream[len + j], stream[2 * len + j]);
    }
  }
  return { encoded_text: plain, cube };
}

export default {
  id: 'trifid',
  name: "Trifide (Delastelle)",
  capability: 'alphabetic',
  settings: TRIFID_SETTINGS,
  transform: (text: string) => encodeTrifid(text).encoded_text,
  encode: encodeTrifid,
};
