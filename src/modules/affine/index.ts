import { normalizeAccents, type ModuleSettingField } from '../utils';

function modInverse(a: number, m: number): number {
  const normA = ((a % m) + m) % m;
  for (let x = 1; x < m; x++) {
    if ((normA * x) % m === 1) return x;
  }
  return 1;
}

export const AFFINE_VALID_A = [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25];

export const AFFINE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'affineA',
    label: 'Multiplicateur (a)',
    type: 'select',
    defaultValue: 5,
    options: AFFINE_VALID_A.map((val) => ({ value: val, label: `a = ${val}` })),
    hint: 'Doit être premier avec 26',
  },
  {
    key: 'affineB',
    label: 'Décalage (b)',
    type: 'number',
    defaultValue: 8,
    min: 0,
    max: 25,
  },
];

export function encodeAffine(
  text: string,
  a: number = 5,
  b: number = 8,
  decode: boolean = false,
): { encoded_text: string; a: number; b: number } {
  const safeA = AFFINE_VALID_A.includes(a) ? a : 5;
  const aInv = modInverse(safeA, 26);
  const clean = normalizeAccents(text);
  const encoded_text = clean.replace(/[a-zA-Z]/g, (ch) => {
    const base = ch <= 'Z' ? 65 : 97;
    const x = ch.charCodeAt(0) - base;
    const mapped = decode
      ? (((aInv * (x - b)) % 26) + 26) % 26
      : (((safeA * x + b) % 26) + 26) % 26;
    return String.fromCharCode(base + mapped);
  });
  return { encoded_text, a: safeA, b };
}

export default {
  id: 'affine',
  name: "Affine",
  capability: 'alphabetic',
  settings: AFFINE_SETTINGS,
  transform: (text: string, opts?: { a?: number; b?: number; decode?: boolean }) =>
    encodeAffine(text, opts?.a ?? 5, opts?.b ?? 8, opts?.decode ?? false).encoded_text,
  encode: encodeAffine,
};
