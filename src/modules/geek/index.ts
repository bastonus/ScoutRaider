import { normalizeAccents, type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const GEEK_TABLE: Record<string, string> = {
  A:'4', B:'8', C:'(', D:'|)', E:'3', F:'|=', G:'6', H:'#', I:'!', J:'_|',
  K:'|<', L:'1', M:'/\\/\\', N:'|\\|', O:'0', P:'|*', Q:'0_', R:'|2', S:'5',
  T:'7', U:'|_|', V:'\\/', W:'\\/\\/', X:'><', Y:'`/', Z:'2',
};

const def: LocalCipherDef = {
    id: 'code_geek',
    name: "Geek (Leetspeak)",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) =>
      normalizeAccents(t)
        .toUpperCase()
        .split('')
        .map((c) => GEEK_TABLE[c] ?? c)
        .join(''),
    decode: (t) => t,
  };

export const CODE_GEEK_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export default {
  id: "code_geek",
  name: "Geek (Leetspeak)",
  capability: "alphanumeric" as const,
  settings: CODE_GEEK_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
};
