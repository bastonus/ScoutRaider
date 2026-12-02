import { normalizeAccents, type ModuleSettingField } from '../utils';

/**
 * Charte scout pangrammatique couvrant toutes les lettres A–Z et chiffres 0–9 en 1re lettre.
 */
export const DEFAULT_BEALE_TEXT =
  'Au bord calme du fleuve gris habitants joyeux kayakistent librement mais nul orage puissant quand revient soleil tranquille uni vers wagons xylophones yachts zébrés zéro un deux trois quatre cinq six sept huit neuf';

export interface BealePresetText {
  id: string;
  label: string;
  description: string;
  text: string;
}

export const BEALE_PRESET_TEXTS: BealePresetText[] = [
  {
    id: 'charte_pangramme',
    label: 'Charte scoute (A–Z + 0–9)',
    description: 'Pangramme complet garantissant 100 % des lettres A–Z et des chiffres 0–9.',
    text: DEFAULT_BEALE_TEXT,
  },
  {
    id: 'loi_scoute',
    label: 'Loi scoute (10 articles)',
    description: 'Les dix articles traditionnels de la Loi scoute.',
    text:
      'Le scout met son honneur à mériter confiance. Le scout est loyal à son pays, ses parents, ses chefs et ses subordonnés. Le scout est fait pour servir et sauver son prochain. Le scout est l’ami de tous et le frère de tout autre scout. Le scout est courtois et chevaleresque. Le scout voit dans la nature l’œuvre de Dieu : il aime les plantes et les animaux. Le scout obéit sans réplique et ne fait rien à moitié. Le scout sourit et chante dans ses difficultés. Le scout est économe et prend soin du bien d’autrui. Le scout est pur dans ses pensées, ses paroles et ses actes.',
  },
  {
    id: 'promesse_scoute',
    label: 'Promesse & Principes',
    description: 'Texte de la Promesse, des trois Principes et de la B.A. quotidienne.',
    text:
      'Sur mon honneur, avec la grâce de Dieu, je m’engage à servir de mon mieux Dieu, l’Église et la Patrie, à aider mon prochain en toutes circonstances et à observer la Loi scoute. Le scout est fier de sa foi et lui soumet toute sa vie. Le scout est fils de France et bon citoyen. Le devoir du scout commence à la maison.',
  },
  {
    id: 'declaration_1789',
    label: 'Droits de l’Homme (1789)',
    description: 'Préambule et premiers articles de la Déclaration de 1789.',
    text:
      'Les représentants du peuple français, constitués en Assemblée nationale, considérant que l’ignorance, l’oubli ou le mépris des droits de l’homme sont les seules causes des malheurs publics et de la corruption des gouvernements, ont résolu d’exposer dans une déclaration solennelle les droits naturels, inaliénables et sacrés de l’homme. Les hommes naissent et demeurent libres et égaux en droits. Le but de toute association politique est la conservation des droits naturels et imprescriptibles de l’homme : la liberté, la propriété, la sûreté et la résistance à l’oppression.',
  },
  {
    id: 'beale_declaration_us',
    label: 'Beale #2 · Indépendance US (1776)',
    description: 'Extrait authentique de la Déclaration d’indépendance américaine utilisé dans le feuillet n°2 de Thomas Beale.',
    text:
      'When in the course of human events it becomes necessary for one people to dissolve the political bands which have connected them with another and to assume among the powers of the earth the separate and equal station to which the laws of nature and of nature’s God entitle them, a decent respect to the opinions of mankind requires that they should declare the causes which impel them to the separation. We hold these truths to be self evident, that all men are created equal, that they are endowed by their Creator with certain unalienable rights, that among these are life, liberty and the pursuit of happiness.',
  },
];

/**
 * Retourne les mots lisibles (avec casse/accents d'origine) alignés 1-pour-1 sur l'indexation 1-based de Beale.
 */
export function extractBealeDisplayWords(bookText = DEFAULT_BEALE_TEXT): string[] {
  const source = (bookText || '').trim() || DEFAULT_BEALE_TEXT;
  const rawTokens = source
    .split(/[^A-Za-zÀ-ÖØ-öø-ÿ0-9]+/)
    .filter((tok) => normalizeAccents(tok).toUpperCase().replace(/[^A-Z0-9]/g, '').length > 0);
  if (rawTokens.length > 0) return rawTokens;
  return DEFAULT_BEALE_TEXT.split(/\s+/).filter(Boolean);
}

/**
 * Calcule la couverture A–Z des initiales présentes dans un texte de référence Beale.
 */
export function getBealeAlphabetCoverage(bookText = DEFAULT_BEALE_TEXT): {
  wordCount: number;
  covered: string[];
  missing: string[];
} {
  const words = tokenizeBook(bookText);
  const seen = new Set<string>();
  for (const w of words) {
    if (w[0] && w[0] >= 'A' && w[0] <= 'Z') seen.add(w[0]);
  }
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  return {
    wordCount: words.length,
    covered: alphabet.filter((ch) => seen.has(ch)),
    missing: alphabet.filter((ch) => !seen.has(ch)),
  };
}

export const BEALE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'bookText',
    label: 'Texte de référence (mots numérotés)',
    type: 'text',
    multiline: true,
    rows: 7,
    allowFileImport: true,
    fileAccept: '.txt,.md,.text,text/plain',
    defaultValue: DEFAULT_BEALE_TEXT,
    placeholder: 'Saisissez, collez ou importez un texte de référence (.txt)…',
    presets: BEALE_PRESET_TEXTS.map((p) => ({
      label: p.label,
      value: p.text,
    })),
    hint: 'Chaque lettre est codée par le numéro (1, 2, 3…) d’un mot commençant par cette lettre',
  },
];

function tokenizeBook(bookText: string): string[] {
  const words = normalizeAccents(bookText || DEFAULT_BEALE_TEXT)
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
  return words.length > 0 ? words : normalizeAccents(DEFAULT_BEALE_TEXT).toUpperCase().split(/\s+/);
}

const DIGIT_FALLBACK_WORD_STARTS: Record<string, string> = {
  '0': 'ZERO',
  '1': 'UN',
  '2': 'DEUX',
  '3': 'TROIS',
  '4': 'QUATRE',
  '5': 'CINQ',
  '6': 'SIX',
  '7': 'SEPT',
  '8': 'HUIT',
  '9': 'NEUF',
};

export function encodeBealeCipher(
  text: string,
  bookText = DEFAULT_BEALE_TEXT,
): { encoded_text: string } {
  if (!text) return { encoded_text: '' };
  const words = tokenizeBook(bookText);
  const indexByInitial = new Map<string, number[]>();
  words.forEach((w, idx) => {
    const first = w[0];
    if (!first) return;
    const list = indexByInitial.get(first) || [];
    list.push(idx + 1);
    indexByInitial.set(first, list);
  });

  const clean = normalizeAccents(text).toUpperCase();
  const occurrenceCounter = new Map<string, number>();
  const outLines: string[] = [];

  for (const line of clean.split('\n')) {
    const encodedWords: string[] = [];
    for (const rawWord of line.trim().split(/\s+/).filter(Boolean)) {
      const tokens: string[] = [];
      for (const ch of rawWord) {
        let candidates = indexByInitial.get(ch);
        if (!candidates && DIGIT_FALLBACK_WORD_STARTS[ch]) {
          // Encode digit via literal index fallback if user supplies custom text without digits
          const fallbackInitial = DIGIT_FALLBACK_WORD_STARTS[ch][0];
          candidates = indexByInitial.get(fallbackInitial);
          if (!candidates) {
            tokens.push(`#${ch}`);
            continue;
          }
          tokens.push(`#${ch}`);
          continue;
        }
        if (candidates && candidates.length > 0) {
          const seen = occurrenceCounter.get(ch) ?? 0;
          occurrenceCounter.set(ch, seen + 1);
          tokens.push(String(candidates[seen % candidates.length]));
        } else {
          tokens.push(ch);
        }
      }
      if (tokens.length > 0) encodedWords.push(tokens.join('-'));
    }
    outLines.push(encodedWords.join(' / '));
  }

  return { encoded_text: outLines.join('\n') };
}

export function decodeBealeCipher(
  text: string,
  bookText = DEFAULT_BEALE_TEXT,
): { decoded_text: string } {
  if (!text) return { decoded_text: '' };
  const words = tokenizeBook(bookText);
  const outLines = text.split('\n').map((line) =>
    line
      .split(/\s*\/\s*/)
      .map((wordChunk) =>
        wordChunk
          .trim()
          .split(/[-\s,]+/)
          .filter(Boolean)
          .map((tok) => {
            if (tok.startsWith('#') && tok.length === 2) return tok[1];
            const n = parseInt(tok, 10);
            if (!Number.isNaN(n) && n >= 1 && n <= words.length) {
              return words[n - 1][0] || '?';
            }
            return tok;
          })
          .join(''),
      )
      .join(' '),
  );
  return { decoded_text: outLines.join('\n') };
}

export default {
  id: 'beale_cipher',
  name: "Beale",
  capability: 'alphanumeric',
  settings: BEALE_SETTINGS,
  encode: encodeBealeCipher,
  decode: decodeBealeCipher,
};
