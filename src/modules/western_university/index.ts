import { normalizeAccents, type ModuleSettingField } from '../utils';

/**
 * Western University Library Code (notation de cotes bibliothécaires).
 * Chaque caractère A–Z et 0–9 correspond à une cote unique Rayons / Étagère / Volume.
 */
export const WESTERN_UNIVERSITY_SETTINGS: ModuleSettingField[] = [
  {
    key: 'offset',
    label: 'Décalage de rayon (0–9)',
    type: 'number',
    defaultValue: 0,
    min: 0,
    max: 9,
    hint: 'Décale le numéro de travée de la bibliothèque sans casser la réversibilité',
  },
];

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const SECTORS = ['A', 'B', 'C', 'D', 'E', 'F'];

function encodeCharToShelf(ch: string, shelfShift: number): string {
  const idx = CHARS.indexOf(ch);
  if (idx === -1) return ch;
  const row = Math.floor(idx / 6);
  const col = idx % 6;
  const sector = SECTORS[(row + shelfShift) % SECTORS.length];
  const aisle = 100 + ((row + shelfShift) % 10) * 10 + (col + 1);
  const tome = String(idx + 1).padStart(2, '0');
  return `${aisle}.${sector}${tome}`;
}

export function encodeWesternUniversity(
  text: string,
  offset = 0,
): { encoded_text: string } {
  if (!text) return { encoded_text: '' };
  const shift = ((Math.round(offset || 0) % 10) + 10) % 10;
  const clean = normalizeAccents(text).toUpperCase();

  const lines = clean.split('\n').map((line) =>
    line
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) =>
        word
          .split('')
          .map((ch) => encodeCharToShelf(ch, shift))
          .join(' '),
      )
      .join(' / '),
  );

  return { encoded_text: lines.join('\n') };
}

export function decodeWesternUniversity(
  text: string,
  offset = 0,
): { decoded_text: string } {
  if (!text) return { decoded_text: '' };
  const shift = ((Math.round(offset || 0) % 10) + 10) % 10;
  const rev = new Map<string, string>();
  for (const ch of CHARS) {
    rev.set(encodeCharToShelf(ch, shift).toUpperCase(), ch);
  }

  const lines = text.split('\n').map((line) =>
    line
      .split(/\s*\/\s*/)
      .map((grp) =>
        grp
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .map((tok) => {
            const direct = rev.get(tok.toUpperCase());
            if (direct) return direct;
            const m = tok.match(/^\d+\.[A-Z](\d{2})$/i);
            if (m) {
              const idx = parseInt(m[1], 10) - 1;
              return CHARS[idx] ?? tok;
            }
            return tok;
          })
          .join(''),
      )
      .join(' '),
  );

  return { decoded_text: lines.join('\n') };
}

export default {
  id: 'western_university_code',
  name: "Western University (Cotes biblio)",
  capability: 'alphanumeric',
  settings: WESTERN_UNIVERSITY_SETTINGS,
  encode: encodeWesternUniversity,
  decode: decodeWesternUniversity,
};
