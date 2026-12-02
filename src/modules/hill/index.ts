import { normalizeAccents, type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function cleanAlpha(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function modInverse(a: number, m: number): number {
  const na = mod(a, m);
  for (let x = 1; x < m; x++) {
    if ((na * x) % m === 1) return x;
  }
  return 1;
}

function parseHillMatrix(keyStr: string): [number, number, number, number] {
  const nums = String(keyStr || '')
    .split(/[\s,;]+/)
    .map((x) => parseInt(x, 10))
    .filter((n) => !Number.isNaN(n));
  if (nums.length >= 4) {
    const [a, b, c, d] = nums;
    const det = mod(a * d - b * c, 26);
    if (det % 2 !== 0 && det % 13 !== 0) return [mod(a, 26), mod(b, 26), mod(c, 26), mod(d, 26)];
  }
  const kw = cleanAlpha(keyStr || '').replace(/[^A-Z]/g, '');
  if (kw.length >= 4) {
    const a = AZ.indexOf(kw[0]);
    const b = AZ.indexOf(kw[1]);
    const c = AZ.indexOf(kw[2]);
    const d = AZ.indexOf(kw[3]);
    const det = mod(a * d - b * c, 26);
    if (det % 2 !== 0 && det % 13 !== 0) return [a, b, c, d];
  }
  return [3, 3, 2, 5]; // classic invertible Hill 2x2 ("DDcf")
}

function encodeHill(text: string, keyStr: string, decode: boolean): string {
  const [a, b, c, d] = parseHillMatrix(keyStr);
  const det = mod(a * d - b * c, 26);
  const detInv = modInverse(det, 26);
  const m: [number, number, number, number] = decode
    ? [mod(d * detInv, 26), mod(-b * detInv, 26), mod(-c * detInv, 26), mod(a * detInv, 26)]
    : [a, b, c, d];

  const letters = cleanAlpha(text).replace(/[^A-Z]/g, '').split('');
  if (!decode && letters.length % 2 === 1) letters.push('X');
  let out = '';
  for (let i = 0; i + 1 < letters.length; i += 2) {
    const x1 = AZ.indexOf(letters[i]);
    const x2 = AZ.indexOf(letters[i + 1]);
    out += AZ[mod(m[0] * x1 + m[1] * x2, 26)] + AZ[mod(m[2] * x1 + m[3] * x2, 26)];
  }
  return out;
}

const def: LocalCipherDef = {
    id: 'chiffre_hill',
    name: "Hill",
    capability: 'alphabetic',
    settings: [{ key: 'key', label: 'Matrice 2×2 (ex: 3 3 2 5)', type: 'text', defaultValue: '3 3 2 5' }],
    encode: (t, o) => encodeHill(t, String(o?.key ?? '3 3 2 5'), false),
    decode: (t, o) => encodeHill(t, String(o?.key ?? '3 3 2 5'), true),
  };

export const CHIFFRE_HILL_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_hill",
  name: "Hill",
  capability: "alphabetic" as const,
  settings: CHIFFRE_HILL_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
