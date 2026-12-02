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
    id: 'code_touches_javascript',
    name: "Touches JavaScript",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) =>
      Array.from(t.toUpperCase())
        .map((c) => String(c.charCodeAt(0)))
        .join(' '),
    decode: (t) =>
      t
        .trim()
        .split(/\s+/)
        .map((n) => (/^\d+$/.test(n) ? String.fromCharCode(Number(n)) : n))
        .join(''),
  };

export const CODE_TOUCHES_JAVASCRIPT_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export default {
  id: "code_touches_javascript",
  name: "Touches JavaScript",
  capability: "alphanumeric" as const,
  settings: CODE_TOUCHES_JAVASCRIPT_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
};
