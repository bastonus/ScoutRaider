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

function encodeTritheme(text: string, offset: number, step: number, decode: boolean): string {
  const off = Number(offset) || 0;
  const st = Number(step) || 1;
  return mapLetters(text, (idx, pos) => {
    const delta = off + pos * st;
    return AZ[mod(idx + (decode ? -delta : delta), 26)];
  });
}

const def: LocalCipherDef = {
    id: 'chiffre_tritheme',
    name: "Trithème",
    capability: 'alphabetic',
    settings: [
      { key: 'offset', label: 'Décalage initial', type: 'number', defaultValue: 0, min: 0, max: 25 },
      { key: 'period', label: 'Pas de progression', type: 'number', defaultValue: 1, min: 1, max: 25 },
    ],
    encode: (t, o) => encodeTritheme(t, Number(o?.offset ?? 0), Number(o?.period ?? 1), false),
    decode: (t, o) => encodeTritheme(t, Number(o?.offset ?? 0), Number(o?.period ?? 1), true),
  };

export const CHIFFRE_TRITHEME_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_tritheme",
  name: "Trithème",
  capability: "alphabetic" as const,
  settings: CHIFFRE_TRITHEME_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
