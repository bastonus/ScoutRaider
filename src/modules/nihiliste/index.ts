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

function cleanKeyword(key: unknown, fallback = 'SCOUT'): string {
  const k = cleanAlpha(String(key ?? '')).replace(/[^A-Z]/g, '');
  return k || fallback;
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

function make5x5Grid(key: string): string {
  const base = 'ABCDEFGHIKLMNOPQRSTUVWXYZ';
  return buildKeyedAlphabet(key.replace(/J/gi, 'I'), base);
}

function encodeNihilist(text: string, gridKey: string, keyStr: string, decode: boolean): string {
  const grid = make5x5Grid(gridKey || 'NIHILIST');
  const key = cleanKeyword(keyStr, 'CLE').replace(/J/g, 'I');
  const coordOf = (ch: string) => {
    const i = grid.indexOf(ch === 'J' ? 'I' : ch);
    if (i < 0) return 0;
    return (Math.floor(i / 5) + 1) * 10 + (i % 5) + 1;
  };
  if (!decode) {
    const norm = cleanAlpha(text).replace(/J/g, 'I');
    let pos = 0;
    const toks: string[] = [];
    for (const ch of norm) {
      if (AZ.includes(ch)) {
        const c1 = coordOf(ch);
        const c2 = coordOf(key[pos % key.length]);
        toks.push(String(c1 + c2));
        pos++;
      } else if (ch === ' ') {
        toks.push('/');
      }
    }
    return toks.join(' ');
  }
  let pos = 0;
  return text
    .trim()
    .split(/\s+/)
    .map((tok) => {
      if (tok === '/') return ' ';
      const n = parseInt(tok, 10);
      if (Number.isNaN(n)) return tok;
      const k = coordOf(key[pos % key.length]);
      pos++;
      const diff = n - k;
      const r = Math.floor(diff / 10) - 1;
      const c = (diff % 10) - 1;
      return r >= 0 && r < 5 && c >= 0 && c < 5 ? grid[r * 5 + c] : '?';
    })
    .join('');
}

const def: LocalCipherDef = {
    id: 'chiffre_nihiliste',
    name: "Nihiliste",
    capability: 'alphabetic',
    settings: [
      { key: 'key2', label: 'Mot-clé grille 5×5', type: 'text', defaultValue: 'NIHILIST', uppercase: true },
      { key: 'key', label: 'Mot-clé surchiffrement', type: 'text', defaultValue: 'CLE', uppercase: true },
    ],
    encode: (t, o) => encodeNihilist(t, String(o?.key2 ?? 'NIHILIST'), String(o?.key ?? 'CLE'), false),
    decode: (t, o) => encodeNihilist(t, String(o?.key2 ?? 'NIHILIST'), String(o?.key ?? 'CLE'), true),
  };

export const CHIFFRE_NIHILISTE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_nihiliste",
  name: "Nihiliste",
  capability: "alphabetic" as const,
  settings: CHIFFRE_NIHILISTE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
