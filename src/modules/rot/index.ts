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

function encodeRot(text: string, offset: number, decode: boolean): string {
  const s = decode ? -offset : offset;
  return mapLetters(text, (idx) => AZ[mod(idx + s, 26)]);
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
    id: 'chiffre_rot',
    name: "ROT (Rotation)",
    capability: 'alphabetic',
    settings: [{ ...OFFSET_FIELD, defaultValue: 13 }],
    encode: (t, o) => encodeRot(t, Number(o?.offset ?? 13), false),
    decode: (t, o) => encodeRot(t, Number(o?.offset ?? 13), true),
  };

export const CHIFFRE_ROT_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_rot",
  name: "ROT (Rotation)",
  capability: "alphabetic" as const,
  settings: CHIFFRE_ROT_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
