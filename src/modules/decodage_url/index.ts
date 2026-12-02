import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const enc = new TextEncoder();

function toBytes(text: string): Uint8Array {
  return enc.encode(text);
}

const def: LocalCipherDef = {
    id: 'decodage_url',
    name: "Décodage d'URL",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) =>
      Array.from(toBytes(t))
        .map((b) => `%${b.toString(16).toUpperCase().padStart(2, '0')}`)
        .join(''),
    decode: (t) => {
      try {
        return decodeURIComponent(t);
      } catch {
        return t;
      }
    },
  };

export const DECODAGE_URL_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "decodage_url",
  name: "Décodage d'URL",
  capability: "alphanumeric" as const,
  settings: DECODAGE_URL_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
