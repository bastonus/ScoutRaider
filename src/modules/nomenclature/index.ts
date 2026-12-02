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

const NOMENCLATURE_WORDS: Record<string, string> = {
  RDV: '90',
  NORD: '91',
  SUD: '92',
  EST: '93',
  OUEST: '94',
  CAMP: '95',
  CHEF: '96',
  NUIT: '97',
  JOUR: '98',
  CODE: '99',
  AU: '80',
  DE: '81',
  LA: '82',
  LE: '83',
  A: '84',
  ET: '85',
};

const NOMENCLATURE_REV = new Map<string, string>(
  Object.entries(NOMENCLATURE_WORDS).map(([k, v]) => [v, k]),
);

function encodeNomenclature(text: string, offset: number, decode: boolean): string {
  const off = Number(offset) || 10;
  if (!decode) {
    return cleanAlpha(text)
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => {
        if (NOMENCLATURE_WORDS[w]) return NOMENCLATURE_WORDS[w];
        return w
          .split('')
          .map((ch) => (AZ.includes(ch) ? String(off + AZ.indexOf(ch)) : ch))
          .join('-');
      })
      .join(' ');
  }
  return text
    .trim()
    .split(/\s+/)
    .map((tok) => {
      if (NOMENCLATURE_REV.has(tok)) return NOMENCLATURE_REV.get(tok)!;
      return tok
        .split('-')
        .map((part) => {
          const n = parseInt(part, 10);
          if (!Number.isNaN(n) && n >= off && n < off + 26) return AZ[n - off];
          return part;
        })
        .join('');
    })
    .join(' ');
}

const def: LocalCipherDef = {
    id: 'chiffre_nomenclature',
    name: "Nomenclature",
    capability: 'alphabetic',
    settings: [{ key: 'offset', label: 'Base numérique lettres', type: 'number', defaultValue: 10, min: 10, max: 50 }],
    encode: (t, o) => encodeNomenclature(t, Number(o?.offset ?? 10), false),
    decode: (t, o) => encodeNomenclature(t, Number(o?.offset ?? 10), true),
  };

export const CHIFFRE_NOMENCLATURE_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "chiffre_nomenclature",
  name: "Nomenclature",
  capability: "alphabetic" as const,
  settings: CHIFFRE_NOMENCLATURE_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
