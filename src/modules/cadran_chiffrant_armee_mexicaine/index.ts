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

function encodeMexicanArmy(text: string, keysStr: string, decode: boolean): string {
  const parts = String(keysStr || '13,29,57,84')
    .split(/[\s,;]+/)
    .map((n) => parseInt(n, 10))
    .filter((n) => !Number.isNaN(n));
  const rings = [
    { start: 1, base: mod((parts[0] ?? 13) - 1, 26) },
    { start: 27, base: mod((parts[1] ?? 29) - 27, 26) },
    { start: 53, base: mod((parts[2] ?? 57) - 53, 26) },
    { start: 79, base: mod((parts[3] ?? 84) - 79, 26) },
  ];
  if (!decode) {
    let i = 0;
    const tokens: string[] = [];
    for (const ch of cleanAlpha(text)) {
      const idx = AZ.indexOf(ch);
      if (idx >= 0) {
        const r = rings[i % rings.length];
        const v = r.start + mod(idx - r.base, 26);
        const display = v === 100 ? '00' : String(v).padStart(2, '0');
        tokens.push(display);
        i++;
      } else if (ch === ' ') {
        tokens.push('/');
      }
    }
    return tokens.join(' ');
  }
  const toks = text.trim().split(/\s+/).filter(Boolean);
  let out = '';
  for (const t of toks) {
    if (t === '/' || t === '|') {
      out += ' ';
      continue;
    }
    const raw = parseInt(t, 10);
    if (Number.isNaN(raw)) {
      out += t;
      continue;
    }
    const n = raw === 0 ? 100 : raw;
    const r = n <= 26 ? rings[0] : n <= 52 ? rings[1] : n <= 78 ? rings[2] : rings[3];
    const letterIdx = mod((n - r.start) + r.base, 26);
    out += AZ[letterIdx];
  }
  return out;
}

const def: LocalCipherDef = {
    id: 'cadran_chiffrant_armee_mexicaine',
    name: "Cadran Chiffrant de l'Armée Mexicaine",
    capability: 'alphabetic',
    settings: [{ key: 'key', label: 'Clés des 4 anneaux', type: 'text', defaultValue: '13,29,57,84' }],
    encode: (t, o) => encodeMexicanArmy(t, String(o?.key ?? '13,29,57,84'), false),
    decode: (t, o) => encodeMexicanArmy(t, String(o?.key ?? '13,29,57,84'), true),
  };

export const CADRAN_CHIFFRANT_ARMEE_MEXICAINE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "cadran_chiffrant_armee_mexicaine",
  name: "Cadran Chiffrant de l'Armée Mexicaine",
  capability: "alphabetic" as const,
  settings: CADRAN_CHIFFRANT_ARMEE_MEXICAINE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
