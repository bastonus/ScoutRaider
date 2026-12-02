import { normalizeAccents, type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const PHONE_KEYS: Record<string, string> = {
  A:'2', B:'22', C:'222', D:'3', E:'33', F:'333', G:'4', H:'44', I:'444',
  J:'5', K:'55', L:'555', M:'6', N:'66', O:'666', P:'7', Q:'77', R:'777', S:'7777',
  T:'8', U:'88', V:'888', W:'9', X:'99', Y:'999', Z:'9999', ' ':'0',
  '1':'1', '2':'2222', '3':'3333', '4':'4444', '5':'5555', '6':'6666', '7':'77777', '8':'8888', '9':'99999', '0':'00',
};

const PHONE_REV = new Map<string, string>(Object.entries(PHONE_KEYS).map(([k, v]) => [v, k]));

const def: LocalCipherDef = {
    id: 'code_clavier_telephone',
    name: "Clavier de Téléphone",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) =>
      normalizeAccents(t)
        .toUpperCase()
        .split('')
        .map((c) => PHONE_KEYS[c] ?? c)
        .join(' '),
    decode: (t) =>
      t
        .trim()
        .split(/\s+/)
        .map((tok) => PHONE_REV.get(tok) ?? tok)
        .join(''),
  };

export const CODE_CLAVIER_TELEPHONE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "code_clavier_telephone",
  name: "Clavier de Téléphone",
  capability: "alphanumeric" as const,
  settings: CODE_CLAVIER_TELEPHONE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
