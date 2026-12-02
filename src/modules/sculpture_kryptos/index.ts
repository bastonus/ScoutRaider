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

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function mapLetters(text: string, fn: (idx: number, pos: number, ch: string) => string): string {
  const norm = cleanAlpha(text);
  let pos = 0;
  let out = '';
  for (const ch of norm) {
    const idx = AZ.indexOf(ch);
    if (idx >= 0) {
      out += fn(idx, pos, ch);
      pos++;
    } else {
      out += ch;
    }
  }
  return out;
}

function encodeKryptos(text: string, alphaKey: string, vigKey: string, decode: boolean): string {
  const alpha = buildKeyedAlphabet(alphaKey || 'KRYPTOS');
  const k = cleanKeyword(vigKey || 'PALIMPSEST', 'PALIMPSEST');
  return mapLetters(text, (_idx, pos, ch) => {
    const shift = alpha.indexOf(k[pos % k.length]);
    const ci = alpha.indexOf(ch);
    return alpha[mod(ci + (decode ? -shift : shift), 26)];
  });
}

const def: LocalCipherDef = {
    id: 'sculpture_kryptos',
    name: 'Kryptos',
    capability: 'alphabetic',
    settings: [
      { key: 'key2', label: 'Alphabet clé', type: 'text', defaultValue: 'KRYPTOS', uppercase: true },
      { key: 'key', label: 'Mot-clé Vigenère', type: 'text', defaultValue: 'PALIMPSEST', uppercase: true },
    ],
    encode: (t, o) => encodeKryptos(t, String(o?.key2 ?? 'KRYPTOS'), String(o?.key ?? 'PALIMPSEST'), false),
    decode: (t, o) => encodeKryptos(t, String(o?.key2 ?? 'KRYPTOS'), String(o?.key ?? 'PALIMPSEST'), true),
  };

export const SCULPTURE_KRYPTOS_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "sculpture_kryptos",
  name: "Kryptos",
  capability: "alphabetic" as const,
  settings: SCULPTURE_KRYPTOS_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
