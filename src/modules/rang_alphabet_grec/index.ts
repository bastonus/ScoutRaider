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

const GREEK_ALPHA = 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ';

const def: LocalCipherDef = {
    id: 'rang_alphabet_grec',
    name: 'Rang Alphabet Grec α=1, β=2, γ=3',
    capability: 'alphabetic',
    settings: [],
    encode: (t) =>
      t
        .toUpperCase()
        .split(/\s+/)
        .filter(Boolean)
        .map((w) =>
          w
            .split('')
            .map((c) => {
              const gi = GREEK_ALPHA.indexOf(c);
              if (gi >= 0) return String(gi + 1);
              const li = AZ.indexOf(normalizeAccents(c));
              return li >= 0 ? String((li % 24) + 1) : c;
            })
            .join('-'),
        )
        .join(' '),
    decode: (t) =>
      t
        .trim()
        .split(/\s+/)
        .map((w) =>
          w
            .split('-')
            .map((p) => {
              const n = parseInt(p, 10);
              return n >= 1 && n <= 24 ? GREEK_ALPHA[n - 1] : p;
            })
            .join(''),
        )
        .join(' '),
  };

export const RANG_ALPHABET_GREC_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export default {
  id: "rang_alphabet_grec",
  name: "Rang Alphabet Grec α=1, β=2, γ=3",
  capability: "alphabetic" as const,
  settings: RANG_ALPHABET_GREC_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
};
