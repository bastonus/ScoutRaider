import { normalizeAccents, type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const def: LocalCipherDef = {
    id: 'lspk90_h_leet_speak_90_degres_horaire',
    name: 'Ecriture LSPK90 Horaire',
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => {
      const lines = normalizeAccents(t).toUpperCase().split(/\s+/);
      const maxLen = Math.max(1, ...lines.map((l) => l.length));
      const rotated: string[] = [];
      for (let col = 0; col < maxLen; col++) {
        rotated.push(lines.map((ln) => ln[ln.length - 1 - col] ?? ' ').reverse().join(' '));
      }
      return rotated.join('\n');
    },
    decode: (t) => t,
  };

export const LSPK90_H_LEET_SPEAK_90_DEGRES_HORAIRE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export default {
  id: "lspk90_h_leet_speak_90_degres_horaire",
  name: "Ecriture LSPK90 Horaire",
  capability: "alphanumeric" as const,
  settings: LSPK90_H_LEET_SPEAK_90_DEGRES_HORAIRE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
};
