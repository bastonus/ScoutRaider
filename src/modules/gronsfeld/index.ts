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

function encodeGronsfeld(text: string, keyStr: string, decode: boolean): string {
  const digits = String(keyStr || '31415').replace(/\D/g, '') || '31415';
  return mapLetters(text, (idx, pos) => {
    const shift = Number(digits[pos % digits.length]);
    return AZ[mod(idx + (decode ? -shift : shift), 26)];
  });
}

const def: LocalCipherDef = {
    id: 'chiffre_gronsfeld',
    name: "Gronsfeld",
    capability: 'alphabetic',
    settings: [{ key: 'key', label: 'Clé numérique', type: 'text', defaultValue: '31415', placeholder: '31415' }],
    encode: (t, o) => encodeGronsfeld(t, String(o?.key ?? '31415'), false),
    decode: (t, o) => encodeGronsfeld(t, String(o?.key ?? '31415'), true),
  };

export const CHIFFRE_GRONSFELD_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_gronsfeld",
  name: "Gronsfeld",
  capability: "alphabetic" as const,
  settings: CHIFFRE_GRONSFELD_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
