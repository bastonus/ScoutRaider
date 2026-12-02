import { normalizeAccents, type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

function cleanAlpha(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

const VOWELS = 'AEIOUY';

const CONSONANTS = 'BCDFGHJKLMNPQRSTVWXZ';

function encodeConsonantVowelRank(text: string, decode: boolean): string {
  if (!decode) {
    return cleanAlpha(text)
      .split(/(\s+)/)
      .map((seg) => {
        if (/^\s+$/.test(seg)) return ' ';
        return seg
          .split('')
          .map((ch) => {
            const v = VOWELS.indexOf(ch);
            if (v >= 0) return `V${v + 1}`;
            const c = CONSONANTS.indexOf(ch);
            if (c >= 0) return `C${c + 1}`;
            return ch;
          })
          .join('·');
      })
      .join('')
      .trim();
  }
  return text
    .trim()
    .split(/\s+/)
    .map((word) =>
      word
        .split('·')
        .map((tok) => {
          const m = tok.match(/^([VC])(\d+)$/i);
          if (!m) return tok;
          const idx = parseInt(m[2], 10) - 1;
          return m[1].toUpperCase() === 'V' ? VOWELS[idx] ?? tok : CONSONANTS[idx] ?? tok;
        })
        .join(''),
    )
    .join(' ');
}

const def: LocalCipherDef = {
    id: 'chiffre_rang_consonnes_voyelles',
    name: "Rang Consonnes/Voyelles",
    capability: 'alphabetic',
    settings: [],
    encode: (t) => encodeConsonantVowelRank(t, false),
    decode: (t) => encodeConsonantVowelRank(t, true),
  };

export const CHIFFRE_RANG_CONSONNES_VOYELLES_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_rang_consonnes_voyelles",
  name: "Rang Consonnes/Voyelles",
  capability: "alphabetic" as const,
  settings: CHIFFRE_RANG_CONSONNES_VOYELLES_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
