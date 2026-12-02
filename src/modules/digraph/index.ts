import { normalizeAccents, type ModuleSettingField } from '../utils';

export const DIGRAPH_CIPHER_SETTINGS: ModuleSettingField[] = [
  {
    key: 'key',
    label: 'Deux mots-clés (séparés par espace)',
    type: 'text',
    defaultValue: 'RAID SCOUT',
    placeholder: 'Ex: RAID SCOUT',
  },
];

const ALPHA_25 = 'ABCDEFGHIKLMNOPQRSTUVWXYZ';

function build5x5Square(rawKey: string): string[] {
  const clean = normalizeAccents(rawKey || '')
    .toUpperCase()
    .replace(/J/g, 'I')
    .replace(/[^A-Z]/g, '');
  const seen = new Set<string>();
  const sq: string[] = [];
  for (const ch of clean + ALPHA_25) {
    if (!seen.has(ch)) {
      seen.add(ch);
      sq.push(ch);
    }
  }
  return sq;
}

function parseTwoKeys(raw: string): [string, string] {
  const tokens = normalizeAccents(raw || 'RAID SCOUT')
    .toUpperCase()
    .replace(/[^A-Z ]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const k1 = tokens[0] || 'RAID';
  const k2 = tokens[1] || 'SCOUT';
  return [k1, k2];
}

export function encodeDigraphCipher(
  text: string,
  keys = 'RAID SCOUT',
  decode = false,
): { encoded_text: string; keys_used: [string, string] } {
  const [k1, k2] = parseTwoKeys(keys);
  const plainSq = ALPHA_25.split('');
  const topRightSq = build5x5Square(k1);
  const bottomLeftSq = build5x5Square(k2);

  const letters = normalizeAccents(text)
    .toUpperCase()
    .replace(/J/g, 'I')
    .replace(/[^A-Z]/g, '')
    .split('');

  if (letters.length === 0) return { encoded_text: '', keys_used: [k1, k2] };
  if (letters.length % 2 === 1) letters.push('X');

  const pairs: string[] = [];
  for (let i = 0; i < letters.length; i += 2) {
    const a = letters[i];
    const b = letters[i + 1];
    if (!decode) {
      const idxA = plainSq.indexOf(a);
      const idxB = plainSq.indexOf(b);
      const r1 = Math.floor(idxA / 5);
      const c1 = idxA % 5;
      const r2 = Math.floor(idxB / 5);
      const c2 = idxB % 5;
      pairs.push(`${topRightSq[r1 * 5 + c2]}${bottomLeftSq[r2 * 5 + c1]}`);
    } else {
      const idxC1 = topRightSq.indexOf(a);
      const idxC2 = bottomLeftSq.indexOf(b);
      const r1 = Math.floor(idxC1 / 5);
      const c2 = idxC1 % 5;
      const r2 = Math.floor(idxC2 / 5);
      const c1 = idxC2 % 5;
      pairs.push(`${plainSq[r1 * 5 + c1]}${plainSq[r2 * 5 + c2]}`);
    }
  }

  return {
    encoded_text: decode ? pairs.join('') : pairs.join(' '),
    keys_used: [k1, k2],
  };
}

export default {
  id: 'digraph_cipher',
  name: "Quatre carrés (Digrammes)",
  capability: 'alphabetic',
  settings: DIGRAPH_CIPHER_SETTINGS,
  transform: (text: string) => encodeDigraphCipher(text).encoded_text,
  encode: encodeDigraphCipher,
};
