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

const PRIMES_50 = [
  2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71,
  73, 79, 83, 89, 97, 101, 103, 107, 109, 113, 127, 131, 137, 139, 149, 151,
  157, 163, 167, 173, 179, 181, 191, 193, 197, 199, 211, 223, 227, 229,
];

const def: LocalCipherDef = {
    id: 'substitution_nombres_premiers',
    name: 'Substitution par Nombres Premiers',
    capability: 'alphanumeric',
    settings: [],
    encode: (t) => {
      const SYMS = AZ + '0123456789';
      return cleanAlpha(t)
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w.split('').map((c) => (SYMS.includes(c) ? String(PRIMES_50[SYMS.indexOf(c)]) : c)).join('-'))
        .join(' ');
    },
    decode: (t) => {
      const SYMS = AZ + '0123456789';
      return t
        .trim()
        .split(/\s+/)
        .map((w) =>
          w
            .split('-')
            .map((p) => {
              const n = parseInt(p, 10);
              const idx = PRIMES_50.indexOf(n);
              return idx >= 0 && idx < SYMS.length ? SYMS[idx] : p;
            })
            .join(''),
        )
        .join(' ');
    },
  };

export const SUBSTITUTION_NOMBRES_PREMIERS_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "substitution_nombres_premiers",
  name: "Substitution par Nombres Premiers",
  capability: "alphanumeric" as const,
  settings: SUBSTITUTION_NOMBRES_PREMIERS_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
