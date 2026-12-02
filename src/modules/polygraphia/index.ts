import { normalizeAccents, type ModuleSettingField } from '../utils';

/**
 * Polygraphia de Trithème (1518) : table Ave Maria simplifiée à 3 colonnes cycliques.
 * Chaque colonne associe un mot latin/français unique par lettre A–Z (décodage exact 1:1).
 */
export const POLYGRAPHIA_SETTINGS: ModuleSettingField[] = [
  {
    key: 'period',
    label: 'Nombre de colonnes actives (1–3)',
    type: 'number',
    defaultValue: 3,
    min: 1,
    max: 3,
    hint: 'Alterne cycliquement entre 1 à 3 mots latins par lettre selon la méthode Ave Maria de Trithème',
  },
];

export const POLYGRAPHIA_COLUMNS: Record<string, [string, string, string]> = {
  A: ['Deus', 'Clemens', 'Pater'],
  B: ['Creator', 'Dominus', 'Rex'],
  C: ['Conditor', 'Salvator', 'Custos'],
  D: ['Opifex', 'Gubernator', 'Princeps'],
  E: ['Factor', 'Auctor', 'Pastor'],
  F: ['Moderator', 'Conservator', 'Judex'],
  G: ['Rector', 'Protector', 'Sanctus'],
  H: ['Arbiter', 'Defensor', 'Dux'],
  I: ['Pius', 'Bonus', 'Magnus'],
  J: ['Fortis', 'Justus', 'Verus'],
  K: ['Excelsus', 'Altissimus', 'Omnipotens'],
  L: ['Aeternus', 'Immortalis', 'Invisibilis'],
  M: ['Sapiens', 'Potens', 'Gloriosus'],
  N: ['Mitis', 'Benignus', 'Misericors'],
  O: ['Patriarcha', 'Propheta', 'Apostolus'],
  P: ['Martyr', 'Confessor', 'Virgo'],
  Q: ['Angelus', 'Archangelus', 'Seraphim'],
  R: ['Cherubim', 'Thronus', 'Virtus'],
  S: ['Potestas', 'Principatus', 'Lumen'],
  T: ['Pax', 'Via', 'Veritas'],
  U: ['Vita', 'Salus', 'Spes'],
  V: ['Fides', 'Caritas', 'Gratia'],
  W: ['Gloria', 'Honor', 'Laus'],
  X: ['Virtute', 'Sapientia', 'Consilio'],
  Y: ['Imperio', 'Regno', 'Semper'],
  Z: ['Amen', 'Alleluia', 'Hosanna'],
};

const REVERSE_POLYGRAPHIA = new Map<string, string>();
for (const [letter, words] of Object.entries(POLYGRAPHIA_COLUMNS)) {
  for (const w of words) {
    REVERSE_POLYGRAPHIA.set(w.toLowerCase(), letter);
  }
}

export function encodePolygraphia(
  text: string,
  columns = 3,
): { encoded_text: string } {
  if (!text) return { encoded_text: '' };
  const cols = Math.max(1, Math.min(3, Math.round(columns || 3)));
  const clean = normalizeAccents(text).toUpperCase();
  let step = 0;

  const lines = clean.split('\n').map((line) =>
    line
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) =>
        word
          .split('')
          .map((ch) => {
            const entry = POLYGRAPHIA_COLUMNS[ch];
            if (entry) {
              const w = entry[step % cols];
              step++;
              return w;
            }
            return ch;
          })
          .join(' '),
      )
      .join(' · '),
  );

  return { encoded_text: lines.join('\n') };
}

export function decodePolygraphia(text: string): { decoded_text: string } {
  if (!text) return { decoded_text: '' };
  const lines = text.split('\n').map((line) => {
    const groups = line.includes('·') ? line.split('·') : [line];
    return groups
      .map((grp) =>
        grp
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .map((tok) => REVERSE_POLYGRAPHIA.get(tok.toLowerCase()) ?? tok)
          .join(''),
      )
      .join(' ');
  });
  return { decoded_text: lines.join('\n') };
}

export default {
  id: 'polygraphia',
  name: 'Polygraphia de Trithème (Ave Maria)',
  capability: 'alphabetic',
  settings: POLYGRAPHIA_SETTINGS,
  encode: encodePolygraphia,
  decode: decodePolygraphia,
};
