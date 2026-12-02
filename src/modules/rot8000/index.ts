import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

function encodeRot8000(text: string): string {
  const ROT_BASE = 33;
  const ROT_HALF = 0x4000;
  const ROT_RANGE = 0x8000;
  let out = '';
  for (const ch of text) {
    const c = ch.charCodeAt(0);
    if (c >= ROT_BASE && c < ROT_BASE + ROT_RANGE) {
      out += String.fromCharCode(((c - ROT_BASE + ROT_HALF) % ROT_RANGE) + ROT_BASE);
    } else {
      out += ch;
    }
  }
  return out;
}

const def: LocalCipherDef = {
    id: 'chiffre_rot8000',
    name: "ROT8000",
    capability: 'alphabetic',
    settings: [],
    encode: (t) => encodeRot8000(t),
    decode: (t) => encodeRot8000(t),
  };

export const CHIFFRE_ROT8000_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_rot8000",
  name: "ROT8000",
  capability: "alphabetic" as const,
  settings: CHIFFRE_ROT8000_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
