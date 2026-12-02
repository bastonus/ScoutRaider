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
    id: 'code_excess_3',
    name: "Excess-3 (Stibitz)",
    capability: 'alphanumeric',
    settings: [],
    encode: (t) =>
      Array.from(t)
        .map((c) => {
          if (/[0-9]/.test(c)) return (Number(c) + 3).toString(2).padStart(4, '0');
          return c.charCodeAt(0)
            .toString()
            .padStart(3, '0')
            .split('')
            .map((d) => (Number(d) + 3).toString(2).padStart(4, '0'))
            .join('');
        })
        .join(' '),
    decode: (t) =>
      t
        .trim()
        .split(/\s+/)
        .map((tok) => {
          if (tok.length === 4 && /^[01]+$/.test(tok)) return String(parseInt(tok, 2) - 3);
          if (tok.length === 12 && /^[01]+$/.test(tok)) {
            const digits = [0, 4, 8].map((i) => parseInt(tok.slice(i, i + 4), 2) - 3).join('');
            return String.fromCharCode(parseInt(digits, 10));
          }
          return tok;
        })
        .join(''),
  };

export const CODE_EXCESS_3_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "code_excess_3",
  name: "Excess-3 (Stibitz)",
  capability: "alphanumeric" as const,
  settings: CODE_EXCESS_3_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
