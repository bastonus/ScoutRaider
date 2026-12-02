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

const COPRIME_26 = [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25];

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

const def: LocalCipherDef = {
    id: 'chiffre_modulo',
    name: "Modulo",
    capability: 'alphabetic',
    settings: [
      { key: 'offset', label: 'Décalage (+b)', type: 'number', defaultValue: 7, min: 0, max: 25 },
      { key: 'affineA', label: 'Facteur (a)', type: 'select', defaultValue: 3, options: COPRIME_26.map((n) => ({ value: n, label: `a = ${n}` })) },
    ],
    encode: (t, o) => {
      const a = Number(o?.affineA ?? 3);
      const b = Number(o?.offset ?? 7);
      return mapLetters(t, (idx) => AZ[mod(a * idx + b, 26)]);
    },
    decode: (t, o) => {
      const inv = modInverse(Number(o?.affineA ?? 3), 26);
      const b = Number(o?.offset ?? 7);
      return mapLetters(t, (idx) => AZ[mod(inv * (idx - b), 26)]);
    },
  };

export const CHIFFRE_MODULO_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_modulo",
  name: "Modulo",
  capability: "alphabetic" as const,
  settings: CHIFFRE_MODULO_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
