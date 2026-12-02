import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const def: LocalCipherDef = {
    id: 'codage_unicode',
    name: "Unicode",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) =>
      Array.from(t)
        .map((c) => `U+${(c.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}`)
        .join(' '),
    decode: (t) =>
      t
        .trim()
        .split(/\s+/)
        .map((tok) => {
          const m = tok.match(/^U\+([0-9a-fA-F]+)$/i);
          return m ? String.fromCodePoint(parseInt(m[1], 16)) : tok;
        })
        .join(''),
  };

export const CODAGE_UNICODE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "codage_unicode",
  name: "Unicode",
  capability: "alphanumeric" as const,
  settings: CODAGE_UNICODE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
