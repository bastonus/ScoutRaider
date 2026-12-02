import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

function encodeRot5(text: string): string {
  return text.replace(/[0-9]/g, (d) => String((Number(d) + 5) % 10));
}

const def: LocalCipherDef = {
    id: 'chiffre_rot5',
    name: "ROT-5",
    capability: 'alphabetic',
    settings: [],
    encode: (t) => encodeRot5(t),
    decode: (t) => encodeRot5(t),
  };

export const CHIFFRE_ROT5_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_rot5",
  name: "ROT-5",
  capability: "alphabetic" as const,
  settings: CHIFFRE_ROT5_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
