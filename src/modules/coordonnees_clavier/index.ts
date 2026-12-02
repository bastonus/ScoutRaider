import { normalizeAccents, type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const QWERTY_ROWS = ['1234567890-=', 'QWERTYUIOP[]', 'ASDFGHJKL;\'\\', 'ZXCVBNM,./'];

const AZERTY_ROWS = ['&é"\'(-è_çà)=', 'AZERTYUIOP^$', 'QSDFGHJKLMù*', 'WXCVBN,;:!'];

const def: LocalCipherDef = {
    id: 'coordonnees_clavier',
    name: 'Coordonnées des Touches de Clavier',
    capability: 'alphanumeric',
    settings: [
      { key: 'keyboardLayout', label: 'Disposition', type: 'select', defaultValue: 'azerty', options: [
        { value: 'azerty', label: 'AZERTY' }, { value: 'qwerty', label: 'QWERTY' },
      ] },
    ],
    encode: (t, o) => {
      const rows = o?.keyboardLayout === 'qwerty' ? QWERTY_ROWS : AZERTY_ROWS;
      return normalizeAccents(t)
        .toUpperCase()
        .split('')
        .map((c) => {
          if (c === ' ') return '/';
          for (let r = 0; r < rows.length; r++) {
            const ci = rows[r].toUpperCase().indexOf(c);
            if (ci >= 0) return `(${r + 1},${ci + 1})`;
          }
          return c;
        })
        .join(' ');
    },
    decode: (t, o) => {
      const rows = o?.keyboardLayout === 'qwerty' ? QWERTY_ROWS : AZERTY_ROWS;
      return t
        .trim()
        .split(/\s+/)
        .map((tok) => {
          if (tok === '/') return ' ';
          const m = tok.match(/^\((\d+),(\d+)\)$/);
          if (!m) return tok;
          const r = Number(m[1]) - 1;
          const c = Number(m[2]) - 1;
          return rows[r]?.[c]?.toUpperCase() ?? tok;
        })
        .join('');
    },
  };

export const COORDONNEES_CLAVIER_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "coordonnees_clavier",
  name: "Coordonnées des Touches de Clavier",
  capability: "alphanumeric" as const,
  settings: COORDONNEES_CLAVIER_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
