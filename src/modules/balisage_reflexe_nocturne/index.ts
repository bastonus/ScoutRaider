import { normalizeAccents, type ModuleSettingField } from '../utils';

/**
 * Balisage nocturne catadioptres (séquences codées de réflecteurs Blanc / Rouge / Vert / Orange).
 * Chaque lettre A–Z (ou chiffre) est codée par un couple couleur + nombre de pastilles (1–9).
 */
export const BALISAGE_NOCTURNE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'preserveSpaces',
    label: 'Format détaillé (noms de couleurs complets)',
    type: 'toggle',
    defaultValue: true,
    hint: 'Sinon format compact B/R/V/O (Blanc, Rouge, Vert, Orange)',
  },
];

// A–Z + 0–9 répartis sur 4 couleurs (9 pastilles max par couleur = 36 codes uniques)
const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const COLORS_FULL = ['BLANC', 'ROUGE', 'VERT', 'ORANGE'] as const;
const COLORS_SHORT = ['B', 'R', 'V', 'O'] as const;

export function encodeBalisageNocturne(
  text: string,
  detailed = true,
): { encoded_text: string } {
  if (!text) return { encoded_text: '' };
  const clean = normalizeAccents(text).toUpperCase();
  const palette = detailed ? COLORS_FULL : COLORS_SHORT;

  const lines = clean.split('\n').map((line) =>
    line
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) =>
        word
          .split('')
          .map((ch) => {
            const idx = ALNUM.indexOf(ch);
            if (idx === -1) return ch;
            const cIdx = Math.floor(idx / 9);
            const count = (idx % 9) + 1;
            return `${palette[cIdx]}×${count}`;
          })
          .join(' · '),
      )
      .join('  /  '),
  );

  return { encoded_text: lines.join('\n') };
}

export function decodeBalisageNocturne(text: string): { decoded_text: string } {
  if (!text) return { decoded_text: '' };
  const colorMap: Record<string, number> = {
    BLANC: 0, B: 0,
    ROUGE: 1, R: 1,
    VERT: 2, V: 2,
    ORANGE: 3, O: 3,
  };

  const lines = text.split('\n').map((line) =>
    line
      .split(/\s*\/\s*/)
      .map((wordSeg) =>
        wordSeg
          .split(/\s*·\s*|\s+/)
          .filter(Boolean)
          .map((tok) => {
            const m = tok.match(/^(BLANC|ROUGE|VERT|ORANGE|[BRVO])[×x*](\d)$/i);
            if (!m) return tok;
            const cIdx = colorMap[m[1].toUpperCase()];
            const count = parseInt(m[2], 10);
            if (cIdx === undefined || count < 1 || count > 9) return tok;
            return ALNUM[cIdx * 9 + (count - 1)] ?? tok;
          })
          .join(''),
      )
      .join(' '),
  );
  return { decoded_text: lines.join('\n') };
}

export default {
  id: 'balisage_reflexe_nocturne',
  name: 'Balisage nocturne (Catadioptres)',
  capability: 'alphanumeric',
  settings: BALISAGE_NOCTURNE_SETTINGS,
  encode: encodeBalisageNocturne,
  decode: decodeBalisageNocturne,
};
