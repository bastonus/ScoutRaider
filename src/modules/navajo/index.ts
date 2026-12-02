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

const NAVAJO_MAP: Record<string, string> = {
  A: 'WOL-LA-CHEE', B: 'SHUSH', C: 'MOASI', D: 'BE', E: 'DZIEH', F: 'MA-E',
  G: 'KLIZZIE', H: 'LIN', I: 'TKIN', J: 'TKELE-CHO-G', K: 'KLIZZIE-YAZZIE', L: 'DIBEH-YAZZIE',
  M: 'NA-AS-TSO-SI', N: 'NESH-CHEE', O: 'NE-AHS-JAH', P: 'BI-SO-DIH', Q: 'CA-YEILTH', R: 'GAH',
  S: 'DIBEH', T: 'THAN-ZIE', U: 'NO-DA-IH', V: 'A-KEH-DI-GLINI', W: 'GLOE-IH', X: 'AL-AN-AS-DZOH',
  Y: 'TSAH-AS-ZIH', Z: 'BESH-DO-GLIZ',
};

const NAVAJO_REV = new Map<string, string>(Object.entries(NAVAJO_MAP).map(([k, v]) => [v, k]));

const def: LocalCipherDef = {
    id: 'code_navajo',
    name: "Navajo",
    capability: 'alphabetic',
    settings: [],
    encode: (t) =>
      cleanAlpha(t)
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w.split('').map((c) => NAVAJO_MAP[c] || c).join(' · '))
        .join(' / '),
    decode: (t) =>
      t
        .split('/')
        .map((w) =>
          w
            .trim()
            .split(/\s*·\s*|\s+/)
            .map((tok) => NAVAJO_REV.get(tok.toUpperCase()) ?? tok)
            .join(''),
        )
        .join(' '),
  };

export const CODE_NAVAJO_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export default {
  id: "code_navajo",
  name: "Navajo",
  capability: "alphabetic" as const,
  settings: CODE_NAVAJO_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
};
