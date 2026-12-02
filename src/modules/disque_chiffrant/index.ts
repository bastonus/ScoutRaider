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

const OFFSET_FIELD: ModuleSettingField = {
  key: 'offset',
  label: 'Décalage',
  type: 'number',
  defaultValue: 3,
  min: -25,
  max: 25,
};

const def: LocalCipherDef = {
    id: 'disque_chiffrant',
    name: 'Disque Chiffrant',
    capability: 'alphabetic',
    settings: [
      { key: 'key', label: 'Alphabet interne', type: 'text', defaultValue: 'DISQUE', uppercase: true },
      OFFSET_FIELD,
    ],
    encode: (t, o) => {
      const alpha = buildKeyedAlphabet(String(o?.key ?? 'DISQUE'));
      const off = Number(o?.offset ?? 3);
      return mapLetters(t, (idx) => alpha[mod(idx + off, 26)]);
    },
    decode: (t, o) => {
      const alpha = buildKeyedAlphabet(String(o?.key ?? 'DISQUE'));
      const off = Number(o?.offset ?? 3);
      return cleanAlpha(t)
        .split('')
        .map((ch) => {
          const i = alpha.indexOf(ch);
          return i >= 0 ? AZ[mod(i - off, 26)] : ch;
        })
        .join('');
    },
  };

export const DISQUE_CHIFFRANT_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "disque_chiffrant",
  name: "Disque Chiffrant",
  capability: "alphabetic" as const,
  settings: DISQUE_CHIFFRANT_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
