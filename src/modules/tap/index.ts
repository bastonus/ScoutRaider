/**
 * Code Tap (Knock Code / Polybius 5×5 knocks) — Standard v2.1
 * Preserves digits and punctuation cleanly instead of silently dropping them,
 * and supports Unicode dots (·) or numeric pairs (row·col).
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export type TapFormat = 'dots' | 'numbers';

export const TAP_CODE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'tapFormat',
    label: 'Notation Tap Code',
    type: 'select',
    defaultValue: 'dots',
    options: [
      { value: 'dots', label: 'Coups Unicode (· ·)' },
      { value: 'numbers', label: 'Chiffres (1-1 4-3)' },
    ],
  },
];

const TAP_GRID = 'ABCDE' + 'FGHIJ' + 'LMNOP' + 'QRSTU' + 'VWXYZ'; // K merged into C

export function encodeTapCode(
  text: string,
  format: TapFormat = 'dots',
): { encoded_text: string } {
  const clean = normalizeAccents(text).toUpperCase().replace(/K/g, 'C');
  const words = clean.trim().split(/\s+/).filter(Boolean);

  const encodedWords = words.map((word) => {
    const tokens: string[] = [];
    for (const ch of word) {
      const idx = TAP_GRID.indexOf(ch);
      if (idx >= 0) {
        const r = Math.floor(idx / 5) + 1;
        const c = (idx % 5) + 1;
        tokens.push(format === 'numbers' ? `${r}-${c}` : `${'·'.repeat(r)} ${'·'.repeat(c)}`);
      } else {
        tokens.push(ch);
      }
    }
    return tokens.join('   ');
  });

  return { encoded_text: encodedWords.join('  /  ') };
}

export function decodeTapCode(text: string): string {
  const words = text.split('/').map((w) => w.trim());
  return words
    .map((w) => {
      if (!w) return '';
      const pairs = w.split(/\s{2,}/).filter(Boolean);
      return pairs
        .map((p) => {
          const trimmed = p.trim();
          const numMatch = trimmed.match(/^([1-5])-([1-5])$/);
          if (numMatch) {
            const r = Number(numMatch[1]) - 1;
            const c = Number(numMatch[2]) - 1;
            return TAP_GRID[r * 5 + c] || '';
          }
          const parts = trimmed.split(/\s+/);
          if (parts.length === 2 && /^[·•.]+$/.test(parts[0]) && /^[·•.]+$/.test(parts[1])) {
            const r = parts[0].length - 1;
            const c = parts[1].length - 1;
            if (r >= 0 && r < 5 && c >= 0 && c < 5) {
              return TAP_GRID[r * 5 + c] || '';
            }
          }
          return trimmed;
        })
        .join('');
    })
    .join(' ');
}

export default {
  id: 'tap_code',
  name: "Tap (Knock)",
  capability: 'alphanumeric',
  settings: TAP_CODE_SETTINGS,
  transform: (text: string, opts?: { format?: TapFormat }) =>
    encodeTapCode(text, opts?.format ?? 'dots').encoded_text,
  encode: encodeTapCode,
  decode: decodeTapCode,
};
