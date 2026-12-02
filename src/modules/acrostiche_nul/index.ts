import { normalizeAccents, type ModuleSettingField } from '../utils';

export const NULL_CIPHER_SETTINGS: ModuleSettingField[] = [
  {
    key: 'offset',
    label: 'Position de la lettre significative (1 = 1re, 2 = 2e…)',
    type: 'number',
    defaultValue: 1,
    min: 1,
    max: 4,
    hint: 'Chaque mot porteur cache une lettre secrète à la position choisie',
  },
];

// Banque de mots scouts/nature couvrant les positions 1..4 pour A..Z et 0..9
const FRENCH_WORDS_BY_CHAR: Record<string, string[]> = {
  A: ['abris', 'azur', 'alpin', 'arbre', 'aigle', 'arc', 'amont'],
  B: ['bois', 'bivouac', 'boussole', 'brume', 'borne', 'branche'],
  C: ['camp', 'col', 'carte', 'crête', 'corde', 'clair'],
  D: ['dune', 'dôme', 'détour', 'drapeau', 'daim', 'delta'],
  E: ['étoile', 'étape', 'écho', 'eau', 'érable', 'essai'],
  F: ['feu', 'forêt', 'falaise', 'fanion', 'fougère', 'fjord'],
  G: ['guide', 'grès', 'glacier', 'gorge', 'gué', 'givre'],
  H: ['haie', 'halte', 'hêtre', 'horizon', 'houx', 'hameau'],
  I: ['îlot', 'indice', 'itinéraire', 'isba', 'if', 'ivoire'],
  J: ['jade', 'jardin', 'jonc', 'jour', 'jura', 'jalon'],
  K: ['kayak', 'képi', 'kermesse', 'kiwi', 'karst', 'koala'],
  L: ['lac', 'lune', 'lande', 'lichen', 'loup', 'ligne'],
  M: ['mont', 'mousse', 'marais', 'matin', 'mélèze', 'méridien'],
  N: ['nord', 'nuit', 'nid', 'nuage', 'nœud', 'neige'],
  O: ['ouest', 'ombre', 'orme', 'onde', 'ours', 'orage'],
  P: ['piste', 'pin', 'pic', 'pont', 'patrouille', 'pluie'],
  Q: ['quai', 'quartz', 'quête', 'quadrant', 'quille'],
  R: ['roc', 'ravin', 'rivière', 'repère', 'rose', 'raid'],
  S: ['sud', 'sentier', 'source', 'sapin', 'signal', 'sommet'],
  T: ['tente', 'torrents', 'trace', 'totem', 'talus', 'thym'],
  U: ['ubac', 'urne', 'union', 'usage', 'usure', 'ultra'],
  V: ['val', 'vent', 'vallon', 'voie', 'veille', 'vague'],
  W: ['wagon', 'watt', 'wapiti', 'weekend', 'western'],
  X: ['xylophone', 'xérès', 'xénon', 'xylo'],
  Y: ['yacht', 'yeuse', 'yole', 'yoga', 'yak'],
  Z: ['zénith', 'zéphyr', 'zone', 'zèbre', 'zinc'],
};

const GENERAL_FRENCH_POOL: string[] = Object.values(FRENCH_WORDS_BY_CHAR).flat();

function findCarrierWord(targetChar: string, nth1: number, wordIdx: number): string {
  const ch = targetChar.toUpperCase();
  const idx0 = Math.max(0, nth1 - 1);
  if (idx0 === 0 && FRENCH_WORDS_BY_CHAR[ch]) {
    const bank = FRENCH_WORDS_BY_CHAR[ch];
    return bank[wordIdx % bank.length];
  }
  const matching = GENERAL_FRENCH_POOL.filter((w) => {
    const norm = normalizeAccents(w).toUpperCase();
    return norm.length > idx0 && norm[idx0] === ch;
  });
  if (matching.length > 0) {
    return matching[wordIdx % matching.length];
  }
  // Fallback déterministe de mot d'apparence naturelle
  const pad = ['un', 'la', 'le', 'du', 'si', 'or'].slice(0, 1)[0];
  return `${pad.slice(0, idx0)}${ch.toLowerCase()}al`;
}

export function encodeNullCipher(
  text: string,
  nthPosition = 1,
): { encoded_text: string } {
  if (!text) return { encoded_text: '' };
  const pos = Math.max(1, Math.min(4, Math.round(nthPosition || 1)));
  const clean = normalizeAccents(text).toUpperCase();
  let counter = 0;

  const encodedLines = clean.split('\n').map((line) =>
    line
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => {
        const carrierWords = word
          .split('')
          .filter((ch) => /[A-Z0-9]/.test(ch))
          .map((ch) => {
            if (/[0-9]/.test(ch)) return ch;
            return findCarrierWord(ch, pos, counter++);
          });
        return carrierWords.join(' ');
      })
      .filter(Boolean)
      .join(' · '),
  );

  return { encoded_text: encodedLines.join('\n') };
}

export function decodeNullCipher(
  text: string,
  nthPosition = 1,
): { decoded_text: string } {
  if (!text) return { decoded_text: '' };
  const pos = Math.max(1, Math.min(4, Math.round(nthPosition || 1)));
  const idx0 = pos - 1;

  const decodedLines = text.split('\n').map((line) => {
    const groups = line.includes('·') ? line.split('·') : [line];
    return groups
      .map((grp) =>
        normalizeAccents(grp)
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .map((w) => {
            if (/^\d+$/.test(w)) return w;
            const cleanW = w.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
            return cleanW[idx0] || cleanW[0] || '';
          })
          .join(''),
      )
      .filter(Boolean)
      .join(' ');
  });

  return { decoded_text: decodedLines.join('\n') };
}

export default {
  id: 'null_cipher',
  name: "Acrostiche (Stéganographie par mots)",
  capability: 'alphabetic',
  settings: NULL_CIPHER_SETTINGS,
  encode: encodeNullCipher,
  decode: decodeNullCipher,
};
