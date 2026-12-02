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

const WABUN_MAP: Record<string, string> = {
  KA: '.-..', KI: '-.-..', KU: '...-', KE: '-.--', KO: '----',
  SA: '-.-.-', SI: '--.-.', SU: '---.-', SE: '.---.', SO: '---.',
  TA: '-.', TI: '..-.', TU: '.--.', TE: '.-.--', TO: '..-..',
  NA: '.-.', NI: '-.-.', NU: '....', NE: '--.-', NO: '..--',
  HA: '-...', HI: '--..-', HU: '--..', HE: '.', HO: '-..',
  MA: '-..-', MI: '..-.-', MU: '-', ME: '-...-', MO: '-..-.',
  YA: '.--', YU: '-..--', YO: '--',
  RA: '...', RI: '--.', RU: '-.--.', RE: '---', RO: '.-.-',
  WA: '-.-', WO: '.---', NN: '.-.-.',
  A: '--.--', I: '.-', U: '..-', E: '-.---', O: '.-...',
  K: '.-..', G: '.-.. ..', S: '-.-.-', Z: '-.-.- ..', T: '-.', D: '-. ..',
  N: '.-.', H: '-...', B: '-... ..', P: '-... ..--.', M: '-..-',
  Y: '.--', R: '...', W: '-.-',
  C: '-.-..-', F: '..--..', J: '.---.-', L: '.-..-.', Q: '--.--.', V: '...--.', X: '-..--.',
};

const WABUN_REV = new Map<string, string>();

Object.entries(WABUN_MAP).forEach(([k, v]) => {
  if (!WABUN_REV.has(v)) WABUN_REV.set(v, k);
});

const def: LocalCipherDef = {
    id: 'code_wabun',
    name: "Wabun",
    capability: 'alphabetic',
    settings: [],
    encode: (t) =>
      cleanAlpha(t)
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w.split('').map((c) => WABUN_MAP[c] || c).join(' '))
        .join(' / '),
    decode: (t) =>
      t
        .split('/')
        .map((w) => {
          const toks = w.trim().split(/\s+/).filter(Boolean);
          let wordOut = '';
          for (let i = 0; i < toks.length; i++) {
            const pair = i + 1 < toks.length && (toks[i + 1] === '..' || toks[i + 1] === '..--.') ? `${toks[i]} ${toks[i + 1]}` : '';
            if (pair && WABUN_REV.has(pair)) {
              wordOut += WABUN_REV.get(pair)!;
              i++;
            } else {
              wordOut += WABUN_REV.get(toks[i]) ?? toks[i];
            }
          }
          return wordOut;
        })
        .join(' '),
  };

export const CODE_WABUN_SETTINGS: ModuleSettingField[] = def.settings;

export function encodeModule(text: string, opts?: ModuleSettingsValues) {
  const encoded_text = def.encode(text, opts);
  return { encoded_text };
}

export function decodeModule(text: string, opts?: ModuleSettingsValues) {
  return { decoded_text: def.decode(text, opts) };
}

export default {
  id: "code_wabun",
  name: "Wabun",
  capability: "alphabetic" as const,
  settings: CODE_WABUN_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode ? def.decode(text, opts) : def.encode(text, opts),
  encode: (text: string, opts?: ModuleSettingsValues) => def.encode(text, opts),
  decode: (text: string, opts?: ModuleSettingsValues) => def.decode(text, opts),
};
