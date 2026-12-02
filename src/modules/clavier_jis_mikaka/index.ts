import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const JIS_EN = 'abcdefghijklmnopqrstuvwxyz';

const JIS_KANA = 'ちとしはきくまのりれけむつさそひこみもねるめろぬふあ';

const def: LocalCipherDef = {
    id: 'clavier_jis_mikaka',
    name: 'Clavier JIS (みかか Mikaka)',
    capability: 'alphanumeric',
    settings: [],
    encode: (t) =>
      t
        .toLowerCase()
        .split('')
        .map((c) => {
          const i = JIS_EN.indexOf(c);
          return i >= 0 ? JIS_KANA[i] : c;
        })
        .join(''),
    decode: (t) =>
      Array.from(t)
        .map((c) => {
          const i = JIS_KANA.indexOf(c);
          return i >= 0 ? JIS_EN[i] : c;
        })
        .join(''),
  };

export const CLAVIER_JIS_MIKAKA_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "clavier_jis_mikaka",
  name: "Clavier JIS (みかか Mikaka)",
  capability: "alphanumeric" as const,
  settings: CLAVIER_JIS_MIKAKA_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
