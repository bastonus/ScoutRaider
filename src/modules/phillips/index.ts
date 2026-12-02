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

function buildKeyedAlphabet(key: string, alphabet = AZ): string {
  const seen = new Set<string>();
  let out = '';
  for (const ch of cleanAlpha(key) + alphabet) {
    if (alphabet.includes(ch) && !seen.has(ch)) {
      seen.add(ch);
      out += ch;
    }
  }
  return out;
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function make5x5Grid(key: string): string {
  const base = 'ABCDEFGHIKLMNOPQRSTUVWXYZ';
  return buildKeyedAlphabet(key.replace(/J/gi, 'I'), base);
}

function buildPhillipsSquares(key: string): string[][] {
  const base = make5x5Grid(key);
  const s1: string[] = [];
  for (let r = 0; r < 5; r++) s1.push(base.slice(r * 5, r * 5 + 5));
  const shiftRow = (sq: string[], rowIdx: number) => {
    const next = [...sq];
    const target = sq.splice(rowIdx, 1)[0];
    next.splice(rowIdx, 1);
    next.splice(rowIdx + 1, 0, target);
    return next;
  };
  const squares: string[][] = [s1];
  let cur = [...s1];
  for (let step = 0; step < 7; step++) {
    const rIdx = step % 4;
    cur = shiftRow(cur, rIdx);
    squares.push(cur);
  }
  return squares;
}

function encodePhillips(text: string, keyStr: string, decode: boolean): string {
  const squares = buildPhillipsSquares(keyStr || 'PHILLIPS');
  const norm = cleanAlpha(text).replace(/J/g, 'I');
  let pos = 0;
  let out = '';
  for (const ch of norm) {
    if (!AZ.includes(ch)) {
      out += ch;
      continue;
    }
    const sq = squares[Math.floor(pos / 5) % 8];
    pos++;
    const flat = sq.join('');
    const idx = flat.indexOf(ch);
    if (idx < 0) {
      out += ch;
      continue;
    }
    const r = Math.floor(idx / 5);
    const c = idx % 5;
    const d = decode ? -1 : 1;
    out += sq[mod(r + d, 5)][mod(c + d, 5)];
  }
  return out;
}

const KEY_FIELD: ModuleSettingField = {
  key: 'key',
  label: 'Mot-clé',
  type: 'text',
  defaultValue: 'SCOUT',
  uppercase: true,
  placeholder: 'SCOUT',
};

const def: LocalCipherDef = {
    id: 'chiffre_phillips',
    name: "Phillips",
    capability: 'alphabetic',
    settings: [{ ...KEY_FIELD, defaultValue: 'PHILLIPS' }],
    encode: (t, o) => encodePhillips(t, String(o?.key ?? 'PHILLIPS'), false),
    decode: (t, o) => encodePhillips(t, String(o?.key ?? 'PHILLIPS'), true),
  };

export const CHIFFRE_PHILLIPS_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_phillips",
  name: "Phillips",
  capability: "alphabetic" as const,
  settings: CHIFFRE_PHILLIPS_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
