/**
 * Énigmes topographiques simples — Fiches stéganographiques toponyme/altitude/cap réversibles.
 */
import type { ModuleSettingField } from '../utils';
import { normalizeAlpha } from '../utils';

export const ENIGMES_TOPOGRAPHIQUES_SETTINGS: ModuleSettingField[] = [
  {
    key: 'offset',
    label: 'Position de la lettre secrète dans le toponyme',
    type: 'number',
    defaultValue: 1,
    min: 1,
    max: 3,
    step: 1,
    hint: '1 = initiale (acrostiche), 2 = 2e lettre, 3 = 3e lettre du toponyme',
  },
];

const TOPONYMES: Record<string, { name: string; alt: number; az: number }> = {
  A: { name: 'Aiguille', alt: 1420, az: 15 },
  B: { name: 'Belvédère', alt: 980, az: 30 },
  C: { name: 'Colombe', alt: 760, az: 45 },
  D: { name: 'Dôme', alt: 1640, az: 60 },
  E: { name: 'Éperon', alt: 1120, az: 75 },
  F: { name: 'Fontaine', alt: 540, az: 90 },
  G: { name: 'Grange', alt: 820, az: 105 },
  H: { name: 'Hameau', alt: 610, az: 120 },
  I: { name: 'Îlot', alt: 320, az: 135 },
  J: { name: 'Jonc', alt: 410, az: 150 },
  K: { name: 'Kairn', alt: 1580, az: 165 },
  L: { name: 'Lande', alt: 690, az: 180 },
  M: { name: 'Moulin', alt: 460, az: 195 },
  N: { name: 'Nant', alt: 890, az: 210 },
  O: { name: 'Orme', alt: 510, az: 225 },
  P: { name: 'Puy', alt: 1280, az: 240 },
  Q: { name: 'Quai', alt: 280, az: 255 },
  R: { name: 'Roc', alt: 1190, az: 270 },
  S: { name: 'Source', alt: 730, az: 285 },
  T: { name: 'Torrents', alt: 1040, az: 300 },
  U: { name: 'Ubac', alt: 1350, az: 315 },
  V: { name: 'Vallon', alt: 670, az: 330 },
  W: { name: 'Wagon', alt: 590, az: 345 },
  X: { name: 'Xénon', alt: 1470, az: 350 },
  Y: { name: 'Yeuse', alt: 520, az: 20 },
  Z: { name: 'Zénith', alt: 1710, az: 5 },
};

const PREFIX_PAD = ['', 'Le ', 'Au ', 'Sur '];

export function encodeEnigmesTopographiques(
  text: string,
  options: { offset?: number } = {},
): { encoded_text: string } {
  const pos = Math.max(1, Math.min(3, Math.round(Number(options.offset ?? 1) || 1)));
  const clean = normalizeAlpha(text);
  const words = clean.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { encoded_text: '' };

  const clues: string[] = [];
  let idx = 1;
  for (let wIdx = 0; wIdx < words.length; wIdx++) {
    for (const ch of words[wIdx]) {
      const entry = TOPONYMES[ch];
      if (!entry) continue;
      const toponyme =
        pos === 1
          ? entry.name
          : pos === 2
            ? `${PREFIX_PAD[1].trim()[0]}${entry.name}`
            : `Au${entry.name}`;
      clues.push(`${idx}. ${toponyme} (alt. ${entry.alt} m · cap ${entry.az}°)`);
      idx++;
    }
    if (wIdx < words.length - 1) clues.push('—');
  }

  return {
    encoded_text: clues.join(' ; ').replace(/\s*;\s*—\s*;\s*/g, ' / '),
  };
}

export function decodeEnigmesTopographiques(
  encoded: string,
  options: { offset?: number } = {},
): { decoded_text: string } {
  const pos = Math.max(1, Math.min(3, Math.round(Number(options.offset ?? 1) || 1)));
  const groups = encoded.split(/\s*\/\s*/);
  const decodedWords = groups.map((g) =>
    g
      .split(/\s*;\s*/)
      .map((clue) => {
        const m = clue.match(/^\d+\.\s*([^\s(]+)/);
        if (!m) return '';
        const word = normalizeAlpha(m[1]);
        const target = word[pos - 1] ?? word[0] ?? '';
        return target;
      })
      .join(''),
  );
  const joined = decodedWords.filter(Boolean).join(' ');
  return { decoded_text: joined || encoded };
}

export default {
  id: 'enigmes_topographiques',
  name: 'Énigmes topographiques',
  capability: 'alphabetic',
  settings: ENIGMES_TOPOGRAPHIQUES_SETTINGS,
  encode: encodeEnigmesTopographiques,
  decode: decodeEnigmesTopographiques,
  transform: (text: string, opts?: { offset?: number }) =>
    encodeEnigmesTopographiques(text, opts).encoded_text,
};
