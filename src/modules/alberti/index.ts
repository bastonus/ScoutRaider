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

function encodeAlberti(text: string, innerKey: string, initialShift: number, period: number, decode: boolean): string {
  const inner = buildKeyedAlphabet(innerKey || 'ALBERTI');
  const per = Math.max(1, Number(period) || 5);
  let shift = Number(initialShift) || 0;
  let count = 0;
  return mapLetters(text, (idx, _p, ch) => {
    const curShift = shift + Math.floor(count / per);
    count++;
    if (!decode) {
      const target = mod(idx - curShift, 26);
      return inner[target];
    }
    const posInInner = inner.indexOf(ch);
    return posInInner >= 0 ? AZ[mod(posInInner + curShift, 26)] : ch;
  });
}

const OFFSET_FIELD: ModuleSettingField = {
  key: 'offset',
  label: 'Décalage',
  type: 'number',
  defaultValue: 3,
  min: -25,
  max: 25,
};

const def: LocalCipherDef = {
    id: 'chiffre_alberti',
    name: "Alberti",
    capability: 'alphabetic',
    settings: [
      { key: 'key', label: 'Disque interne', type: 'text', defaultValue: 'ALBERTI', uppercase: true },
      OFFSET_FIELD,
      { key: 'period', label: 'Période de rotation', type: 'number', defaultValue: 5, min: 1, max: 30 },
    ],
    encode: (t, o) => encodeAlberti(t, String(o?.key ?? 'ALBERTI'), Number(o?.offset ?? 3), Number(o?.period ?? 5), false),
    decode: (t, o) => encodeAlberti(t, String(o?.key ?? 'ALBERTI'), Number(o?.offset ?? 3), Number(o?.period ?? 5), true),
  };

export const CHIFFRE_ALBERTI_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_alberti",
  name: "Alberti",
  capability: "alphabetic" as const,
  settings: CHIFFRE_ALBERTI_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
