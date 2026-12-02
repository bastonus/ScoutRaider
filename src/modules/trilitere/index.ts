import { normalizeAccents, type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function cleanAlpha(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

function encodeTrilitere(text: string, decode: boolean): string {
  const syms = AZ + ' ';
  const T = ['A', 'B', 'C'];
  if (!decode) {
    const out: string[] = [];
    for (const ch of cleanAlpha(text)) {
      const i = syms.indexOf(ch);
      if (i >= 0) {
        const a = Math.floor(i / 9);
        const b = Math.floor((i % 9) / 3);
        const c = i % 3;
        out.push(T[a] + T[b] + T[c]);
      }
    }
    return out.join(' ');
  }
  const letters = text.toUpperCase().replace(/[^ABC]/g, '');
  let out = '';
  for (let i = 0; i + 2 < letters.length; i += 3) {
    const v = T.indexOf(letters[i]) * 9 + T.indexOf(letters[i + 1]) * 3 + T.indexOf(letters[i + 2]);
    out += syms[v] ?? '';
  }
  return out;
}

const def: LocalCipherDef = {
    id: 'chiffre_trilitere',
    name: "Trilitère",
    capability: 'alphabetic',
    settings: [],
    encode: (t) => encodeTrilitere(t, false),
    decode: (t) => encodeTrilitere(t, true),
  };

export const CHIFFRE_TRILITERE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_trilitere",
  name: "Trilitère",
  capability: "alphabetic" as const,
  settings: CHIFFRE_TRILITERE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
