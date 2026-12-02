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

const def: LocalCipherDef = {
    id: 'rang_alphabetique_additionne',
    name: 'Rang Alphabétique Additionné',
    capability: 'alphabetic',
    settings: [],
    encode: (t) =>
      cleanAlpha(t)
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => {
          let acc = 0;
          return w
            .split('')
            .map((ch) => {
              const i = AZ.indexOf(ch);
              if (i >= 0) {
                acc += i + 1;
                return String(acc);
              }
              return ch;
            })
            .join('-');
        })
        .join(' '),
    decode: (t) =>
      t
        .trim()
        .split(/\s+/)
        .map((w) => {
          let prev = 0;
          return w
            .split('-')
            .map((p) => {
              const n = parseInt(p, 10);
              if (!Number.isNaN(n) && n > prev) {
                const diff = n - prev;
                prev = n;
                return diff >= 1 && diff <= 26 ? AZ[diff - 1] : p;
              }
              return p;
            })
            .join('');
        })
        .join(' '),
  };

export const RANG_ALPHABETIQUE_ADDITIONNE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "rang_alphabetique_additionne",
  name: "Rang Alphabétique Additionné",
  capability: "alphabetic" as const,
  settings: RANG_ALPHABETIQUE_ADDITIONNE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
