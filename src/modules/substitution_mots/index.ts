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

const WORD_SUB_LIST = [
  'AIGLE', 'BOUSSOLE', 'CAMP', 'DRAPEAU', 'ETOILE', 'FEU', 'GUIDE', 'HALTE', 'INDICE', 'JOURNAL',
  'KAYAK', 'LUMIERE', 'MONT', 'NORD', 'ORAGE', 'PISTE', 'QUART', 'ROCHE', 'SENTIER', 'TENTE',
  'UNION', 'VALLEE', 'WAGON', 'XERES', 'YACHT', 'ZENITH',
];

const WORD_SUB_REV = new Map(WORD_SUB_LIST.map((w, i) => [w, AZ[i]]));

const def: LocalCipherDef = {
    id: 'substitution_mots',
    name: 'Substitution par Mots',
    capability: 'alphabetic',
    settings: [],
    encode: (t) =>
      cleanAlpha(t)
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w.split('').map((c) => (AZ.includes(c) ? WORD_SUB_LIST[AZ.indexOf(c)] : c)).join(' '))
        .join(' / '),
    decode: (t) =>
      t
        .split('/')
        .map((w) =>
          w
            .trim()
            .split(/\s+/)
            .map((tok) => WORD_SUB_REV.get(tok.toUpperCase()) ?? tok)
            .join(''),
        )
        .join(' '),
  };

export const SUBSTITUTION_MOTS_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "substitution_mots",
  name: "Substitution par Mots",
  capability: "alphabetic" as const,
  settings: SUBSTITUTION_MOTS_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
