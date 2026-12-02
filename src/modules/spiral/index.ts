import { normalizeAccents, type ModuleSettingField } from '../utils';

export type SpiralMode = 'inward' | 'outward';

export const SPIRAL_CIPHER_SETTINGS: ModuleSettingField[] = [
  {
    key: 'spiralMode',
    label: 'Sens de la spirale carrée',
    type: 'select',
    defaultValue: 'inward',
    options: [
      { value: 'inward', label: 'Bord haut-gauche → centre (horaire)' },
      { value: 'outward', label: 'Centre → bord (centrifuge)' },
    ],
  },
  {
    key: 'preserveSpaces',
    label: 'Conserver les espaces',
    type: 'toggle',
    defaultValue: false,
  },
];

function buildSquareSpiralIndices(len: number, mode: SpiralMode): number[] {
  const n = Math.max(1, Math.ceil(Math.sqrt(len)));
  const rawOrder: number[] = [];
  let top = 0;
  let bottom = n - 1;
  let left = 0;
  let right = n - 1;

  while (top <= bottom && left <= right) {
    for (let c = left; c <= right; c++) rawOrder.push(top * n + c);
    top++;
    for (let r = top; r <= bottom; r++) rawOrder.push(r * n + right);
    right--;
    if (top <= bottom) {
      for (let c = right; c >= left; c--) rawOrder.push(bottom * n + c);
      bottom--;
    }
    if (left <= right) {
      for (let r = bottom; r >= top; r--) rawOrder.push(r * n + left);
      left++;
    }
  }

  const ordered = mode === 'outward' ? [...rawOrder].reverse() : rawOrder;
  return ordered.filter((idx) => idx < len);
}

export function encodeSpiralCipher(
  text: string,
  mode: SpiralMode = 'inward',
  decode = false,
  preserveSpaces = false,
): { encoded_text: string } {
  const clean = normalizeAccents(text)
    .toUpperCase()
    .replace(preserveSpaces ? /[^A-Z0-9 ]/g : /[^A-Z0-9]/g, '');

  if (!clean) return { encoded_text: '' };

  if (!decode) {
    const chars = Array.from(clean);
    const perm = buildSquareSpiralIndices(chars.length, mode);
    const out = perm.map((idx) => chars[idx]).join('');
    return { encoded_text: out.replace(/(.{4})/g, '$1 ').trim() };
  }

  const cipherChars = Array.from(clean.replace(/\s+/g, ''));
  const perm = buildSquareSpiralIndices(cipherChars.length, mode);
  const restored = Array<string>(cipherChars.length).fill('');
  perm.forEach((origIdx, cipherPos) => {
    restored[origIdx] = cipherChars[cipherPos] ?? '';
  });
  return { encoded_text: restored.join('') };
}

export default {
  id: 'spiral_cipher',
  name: "Spirale (Escargot)",
  capability: 'alphanumeric',
  settings: SPIRAL_CIPHER_SETTINGS,
  transform: (text: string) => encodeSpiralCipher(text).encoded_text,
  encode: encodeSpiralCipher,
};
