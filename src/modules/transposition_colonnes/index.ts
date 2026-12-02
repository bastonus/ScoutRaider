import { normalizeAccents, type ModuleSettingField } from '../utils';

export const TRANSPOSITION_COLONNES_SETTINGS: ModuleSettingField[] = [
  {
    key: 'key',
    label: 'Mot-clé des colonnes',
    type: 'text',
    defaultValue: 'SCOUT',
    placeholder: 'Ex: SCOUT',
  },
  {
    key: 'preserveSpaces',
    label: 'Conserver les espaces',
    type: 'toggle',
    defaultValue: false,
  },
];

function buildKeyOrder(rawKey: string): { cleanKey: string; order: number[] } {
  const clean = normalizeAccents(rawKey || 'SCOUT')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  const safeKey = clean.length >= 2 ? clean : 'SCOUT';
  const indexed = safeKey.split('').map((ch, idx) => ({ ch, idx }));
  indexed.sort((a, b) => (a.ch < b.ch ? -1 : a.ch > b.ch ? 1 : a.idx - b.idx));
  return {
    cleanKey: safeKey,
    order: indexed.map((item) => item.idx),
  };
}

export function encodeTranspositionColonnes(
  text: string,
  key = 'SCOUT',
  decode = false,
  preserveSpaces = false,
): { encoded_text: string; key_used: string } {
  const { cleanKey, order } = buildKeyOrder(key);
  const cols = cleanKey.length;
  const clean = normalizeAccents(text)
    .toUpperCase()
    .replace(preserveSpaces ? /[^A-Z0-9 ]/g : /[^A-Z0-9]/g, '');

  if (!clean) return { encoded_text: '', key_used: cleanKey };
  const len = clean.length;
  const rows = Math.ceil(len / cols);
  const rem = len % cols === 0 ? cols : len % cols;
  const colHeight = (c: number) => (c < rem ? rows : rows - 1);

  if (!decode) {
    const outCols: string[] = [];
    for (const c of order) {
      let colStr = '';
      const h = colHeight(c);
      for (let r = 0; r < h; r++) {
        colStr += clean[r * cols + c];
      }
      outCols.push(colStr);
    }
    return {
      encoded_text: outCols.join(' '),
      key_used: cleanKey,
    };
  }

  const compactCipher = clean.replace(/\s+/g, '');
  const cLen = compactCipher.length;
  const dRows = Math.ceil(cLen / cols);
  const dRem = cLen % cols === 0 ? cols : cLen % cols;
  const dColHeight = (c: number) => (c < dRem ? dRows : dRows - 1);

  const grid: string[][] = Array.from({ length: dRows }, () => Array(cols).fill(''));
  let cursor = 0;
  for (const c of order) {
    const h = dColHeight(c);
    for (let r = 0; r < h; r++) {
      grid[r][c] = compactCipher[cursor++] ?? '';
    }
  }

  let plain = '';
  for (let r = 0; r < dRows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r * cols + c < cLen) {
        plain += grid[r][c];
      }
    }
  }
  return { encoded_text: plain, key_used: cleanKey };
}

export default {
  id: 'transposition_colonnes',
  name: 'Transposition par colonnes',
  capability: 'alphabetic',
  settings: TRANSPOSITION_COLONNES_SETTINGS,
  transform: (text: string) => encodeTranspositionColonnes(text).encoded_text,
  encode: encodeTranspositionColonnes,
};
