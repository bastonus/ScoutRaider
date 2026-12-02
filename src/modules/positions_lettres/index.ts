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
    id: 'positions_lettres',
    name: 'Positions des Lettres',
    capability: 'alphabetic',
    settings: [
      { key: 'variant', label: 'Indexation', type: 'select', defaultValue: '1', options: [{ value: '1', label: 'A = 1 .. Z = 26' }, { value: '0', label: 'A = 0 .. Z = 25' }] },
    ],
    encode: (t, o) => {
      const start = Number(o?.variant ?? 1);
      return cleanAlpha(t)
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w.split('').map((c) => (AZ.includes(c) ? String(AZ.indexOf(c) + start) : c)).join('-'))
        .join(' ');
    },
    decode: (t, o) => {
      const start = Number(o?.variant ?? 1);
      return t
        .trim()
        .split(/\s+/)
        .map((w) =>
          w
            .split('-')
            .map((p) => {
              const n = parseInt(p, 10) - start;
              return n >= 0 && n < 26 ? AZ[n] : p;
            })
            .join(''),
        )
        .join(' ');
    },
  };

export const POSITIONS_LETTRES_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "positions_lettres",
  name: "Positions des Lettres",
  capability: "alphabetic" as const,
  settings: POSITIONS_LETTRES_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
