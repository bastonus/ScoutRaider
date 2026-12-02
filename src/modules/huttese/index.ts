import { normalizeAccents, type ModuleSettingField } from '../utils';

/**
 * Langue Huttese (Star Wars — Tatooine / Nal Hutta).
 * Combine un lexique authentique Huttese pour les mots courants et une table phonétique réversible.
 */
export const HUTTESE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'preserveSpaces',
    label: 'Mode lexique + phonétique (sinon purement réversible)',
    type: 'toggle',
    defaultValue: true,
    hint: 'Remplace d’abord les mots connus en Huttese (pateesa, chuba, wonky…) puis translittère le reste',
  },
];

export const HUTTESE_LEXICON: Record<string, string> = {
  BONJOUR: 'chuba',
  SALUT: 'achuta',
  AMI: 'pateesa',
  AMIS: 'pateesu',
  NORD: 'norta',
  SUD: 'sudaa',
  EST: 'esta',
  OUEST: 'westa',
  CAMP: 'kampa',
  FEU: 'foya',
  CARTE: 'mapaa',
  DANGER: 'krunka',
  CHEF: 'mighty-hutta',
  MERCI: 'meechu',
  OUI: 'yih',
  NON: 'naa',
  EAU: 'wataa',
  NUIT: 'noxta',
  JOUR: 'diya',
  PISTE: 'traka',
  SIGNAL: 'blinka',
};

const REVERSE_HUTTESE_LEXICON: Record<string, string> = Object.fromEntries(
  Object.entries(HUTTESE_LEXICON).map(([fr, ht]) => [ht.toLowerCase(), fr]),
);

// Table syllabique Huttese 1:1 réversible par caractère A–Z
const HUTTESE_ALPHA_MAP: Record<string, string> = {
  A: 'aa', B: 'ba', C: 'cha', D: 'da', E: 'ee', F: 'fa', G: 'ga', H: 'ha',
  I: 'ii', J: 'ja', K: 'ka', L: 'la', M: 'ma', N: 'na', O: 'oo', P: 'pa',
  Q: 'qua', R: 'ra', S: 'sa', T: 'ta', U: 'uu', V: 'va', W: 'wa', X: 'xa',
  Y: 'ya', Z: 'za',
};

const REVERSE_SYLLABLES = Object.entries(HUTTESE_ALPHA_MAP).sort(
  (a, b) => b[1].length - a[1].length,
);

function encodeWordHuttese(word: string, useLexicon: boolean): string {
  const upper = normalizeAccents(word).toUpperCase();
  if (useLexicon && HUTTESE_LEXICON[upper]) {
    return HUTTESE_LEXICON[upper];
  }
  return upper
    .split('')
    .map((ch) => HUTTESE_ALPHA_MAP[ch] ?? ch)
    .join('-');
}

function decodeWordHuttese(word: string, useLexicon: boolean): string {
  const low = word.toLowerCase();
  if (useLexicon && REVERSE_HUTTESE_LEXICON[low]) {
    return REVERSE_HUTTESE_LEXICON[low];
  }
  if (low.includes('-')) {
    return low
      .split('-')
      .map((syl) => {
        const hit = REVERSE_SYLLABLES.find(([, s]) => s === syl);
        return hit ? hit[0] : syl.toUpperCase();
      })
      .join('');
  }
  return word.toUpperCase();
}

export function encodeHuttese(
  text: string,
  useLexicon = true,
): { encoded_text: string } {
  if (!text) return { encoded_text: '' };
  const lines = text.split('\n').map((line) =>
    line
      .split(/(\s+)/)
      .map((tok) => (/^\s+$/.test(tok) || !tok ? tok : encodeWordHuttese(tok, useLexicon)))
      .join(''),
  );
  return { encoded_text: lines.join('\n') };
}

export function decodeHuttese(
  text: string,
  useLexicon = true,
): { decoded_text: string } {
  if (!text) return { decoded_text: '' };
  const lines = text.split('\n').map((line) =>
    line
      .split(/(\s+)/)
      .map((tok) => (/^\s+$/.test(tok) || !tok ? tok : decodeWordHuttese(tok, useLexicon)))
      .join(''),
  );
  return { decoded_text: lines.join('\n') };
}

export default {
  id: 'huttese',
  name: 'Huttese (Star Wars)',
  capability: 'alphabetic',
  settings: HUTTESE_SETTINGS,
  encode: encodeHuttese,
  decode: decodeHuttese,
};
