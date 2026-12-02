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
    id: 'codage_punycode',
    name: 'Punycode',
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => {
      const ascii = Array.from(t).filter((c) => c.charCodeAt(0) < 128).join('');
      const nonAscii = Array.from(t)
        .filter((c) => c.charCodeAt(0) >= 128)
        .map((c) => (c.codePointAt(0) ?? 0).toString(36));
      return nonAscii.length === 0 ? t : `xn--${ascii}-${nonAscii.join('.')}`;
    },
    decode: (t) => t,
  };

export const CODAGE_PUNYCODE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export default {
  id: "codage_punycode",
  name: "Punycode",
  capability: "alphanumeric" as const,
  settings: CODAGE_PUNYCODE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
};
