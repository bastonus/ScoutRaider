import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const QWERTY_STR = "`1234567890-=qwertyuiop[]\\asdfghjkl;'zxcvbnm,./~!@#$%^&*()_+QWERTYUIOP{}|ASDFGHJKL:\"ZXCVBNM<>?";

const AZERTY_STR = "²&é\"'(-è_çà)=azertyuiop^$*qsdfghjklmùwxcvbn,;:!1234567890°+AZERTYUIOP¨£µQSDFGHJKLM%WXCVBN?./§";

const def: LocalCipherDef = {
    id: 'chiffre_changement_clavier',
    name: 'Conversion de Clavier',
    capability: 'alphanumeric',
    settings: [
      { key: 'variant', label: 'Direction', type: 'select', defaultValue: 'az2qw', options: [
        { value: 'az2qw', label: 'AZERTY → QWERTY' },
        { value: 'qw2az', label: 'QWERTY → AZERTY' },
      ] },
    ],
    encode: (t, o) => {
      const from = o?.variant === 'qw2az' ? QWERTY_STR : AZERTY_STR;
      const to = o?.variant === 'qw2az' ? AZERTY_STR : QWERTY_STR;
      return Array.from(t).map((c) => { const i = from.indexOf(c); return i >= 0 ? to[i] : c; }).join('');
    },
    decode: (t, o) => {
      const from = o?.variant === 'qw2az' ? AZERTY_STR : QWERTY_STR;
      const to = o?.variant === 'qw2az' ? QWERTY_STR : AZERTY_STR;
      return Array.from(t).map((c) => { const i = from.indexOf(c); return i >= 0 ? to[i] : c; }).join('');
    },
  };

export const CHIFFRE_CHANGEMENT_CLAVIER_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_changement_clavier",
  name: "Conversion de Clavier",
  capability: "alphanumeric" as const,
  settings: CHIFFRE_CHANGEMENT_CLAVIER_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
