import { normalizeAccents, type ModuleSettingField } from '../utils';

export const DEFAULT_BOOK_PASSAGE = [
  'Au bivouac clair de forêt, gardons toujours honneur, joie et loyauté.',
  'Képi, boussole, carte d’état-major guident chaque pas vers l’étape.',
  'Même quand la nuit tombe, nul orage ou vent ne freine nos scouts.',
  'Wagons, xylophones, yachts et zébrures marquent les vieux sentiers 0123456789.',
].join('\n');

export const BOOK_CIPHER_SETTINGS: ModuleSettingField[] = [
  {
    key: 'bookText',
    label: 'Passage du livre de référence (multi-lignes)',
    type: 'text',
    defaultValue: DEFAULT_BOOK_PASSAGE,
    placeholder: 'Collez un extrait de roman ou de manuel scout…',
    hint: 'Notation ligne.mot.lettre (ex. 2.3.1 = ligne 2, mot 3, 1re lettre)',
  },
];

interface BookCoord {
  line: number;
  word: number;
  letter: number;
}

function parseBookGrid(bookText: string): string[][] {
  const lines = normalizeAccents(bookText || DEFAULT_BOOK_PASSAGE)
    .toUpperCase()
    .split('\n')
    .map((ln) => ln.split(/[^A-Z0-9]+/).filter(Boolean))
    .filter((arr) => arr.length > 0);
  if (lines.length > 0) return lines;
  return normalizeAccents(DEFAULT_BOOK_PASSAGE)
    .toUpperCase()
    .split('\n')
    .map((ln) => ln.split(/[^A-Z0-9]+/).filter(Boolean));
}

export function encodeBookCipher(
  text: string,
  bookText = DEFAULT_BOOK_PASSAGE,
): { encoded_text: string } {
  if (!text) return { encoded_text: '' };
  const grid = parseBookGrid(bookText);
  const coordMap = new Map<string, BookCoord[]>();

  grid.forEach((words, lIdx) => {
    words.forEach((w, wIdx) => {
      for (let cIdx = 0; cIdx < w.length; cIdx++) {
        const ch = w[cIdx];
        const list = coordMap.get(ch) || [];
        list.push({ line: lIdx + 1, word: wIdx + 1, letter: cIdx + 1 });
        coordMap.set(ch, list);
      }
    });
  });

  const clean = normalizeAccents(text).toUpperCase();
  const seen = new Map<string, number>();

  const encodedLines = clean.split('\n').map((line) =>
    line
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) =>
        word
          .split('')
          .map((ch) => {
            const list = coordMap.get(ch);
            if (!list || list.length === 0) return ch;
            const idx = seen.get(ch) ?? 0;
            seen.set(ch, idx + 1);
            const c = list[idx % list.length];
            return `${c.line}.${c.word}.${c.letter}`;
          })
          .join(' '),
      )
      .join(' / '),
  );

  return { encoded_text: encodedLines.join('\n') };
}

export function decodeBookCipher(
  text: string,
  bookText = DEFAULT_BOOK_PASSAGE,
): { decoded_text: string } {
  if (!text) return { decoded_text: '' };
  const grid = parseBookGrid(bookText);

  const decodedLines = text.split('\n').map((line) =>
    line
      .split(/\s*\/\s*/)
      .map((wordSeg) =>
        wordSeg
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .map((tok) => {
            const m = tok.match(/^(\d+)\.(\d+)\.(\d+)$/);
            if (!m) return tok;
            const l = parseInt(m[1], 10) - 1;
            const w = parseInt(m[2], 10) - 1;
            const c = parseInt(m[3], 10) - 1;
            return grid[l]?.[w]?.[c] ?? '?';
          })
          .join(''),
      )
      .join(' '),
  );

  return { decoded_text: decodedLines.join('\n') };
}

export default {
  id: 'book_cipher',
  name: "Ottendorf (Livre)",
  capability: 'alphanumeric',
  settings: BOOK_CIPHER_SETTINGS,
  encode: encodeBookCipher,
  decode: decodeBookCipher,
};
