import { type ModuleSettingField, type ModuleSettingsValues } from '../utils';

interface LocalCipherDef {
  id: string;
  name: string;
  capability: 'alphabetic' | 'numeric' | 'alphanumeric';
  settings: ModuleSettingField[];
  encode: (text: string, opts?: ModuleSettingsValues) => string;
  decode: (text: string, opts?: ModuleSettingsValues) => string;
}

const PGP_SYLL_1 = ['AD','AL','AM','AN','AR','AT','BA','BE','BI','BO','CA','CE','CI','CO','DA','DE','DI','DO','EL','EN','ER','ES','FA','FI','FO','GA','GE','GI','GO','HA','HE','HI'];

const PGP_SYLL_2 = ['BART','BECK','BILT','BOND','BRIM','BUCK','BURN','CARD','CAST','CLAD','CORD','CREST','DALE','DART','DELL','DOCK','FALK','FEND','FORD','FORT','GATE','GLEN','GOLD','HART','HELM','HOLD','KILN','LAND','MARK','MINT','PORT','WARD'];

const PGP_EVEN = Array.from({ length: 256 }, (_, i) => `${PGP_SYLL_1[i & 31]}${PGP_SYLL_2[(i >> 5) & 7]}`.toLowerCase());

const PGP_ODD = Array.from({ length: 256 }, (_, i) => `${PGP_SYLL_1[i & 31]}${PGP_SYLL_2[8 + ((i >> 5) & 7)]}`.toLowerCase());

const PGP_EVEN_REV = new Map(PGP_EVEN.map((w, i) => [w, i]));

const PGP_ODD_REV = new Map(PGP_ODD.map((w, i) => [w, i]));

function encodePgpWords(text: string, decode: boolean): string {
  if (!decode) {
    const bytes = new TextEncoder().encode(text);
    return Array.from(bytes)
      .map((b, i) => (i % 2 === 0 ? PGP_EVEN[b] : PGP_ODD[b]))
      .join(' ');
  }
  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const bytes: number[] = [];
  words.forEach((w, i) => {
    const v = i % 2 === 0 ? PGP_EVEN_REV.get(w) ?? PGP_ODD_REV.get(w) : PGP_ODD_REV.get(w) ?? PGP_EVEN_REV.get(w);
    if (v !== undefined) bytes.push(v);
  });
  try {
    return new TextDecoder().decode(new Uint8Array(bytes));
  } catch {
    return text;
  }
}

const def: LocalCipherDef = {
    id: 'liste_mots_pgp',
    name: 'Liste de Mots PGP',
    capability: 'alphabetic',
    settings: [],
    encode: (t) => encodePgpWords(t, false),
    decode: (t) => encodePgpWords(t, true),
  };

export const LISTE_MOTS_PGP_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export default {
  id: "liste_mots_pgp",
  name: "Liste de Mots PGP",
  capability: "alphabetic" as const,
  settings: LISTE_MOTS_PGP_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
};
