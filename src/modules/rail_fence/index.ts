/**
 * Chiffre en zigzag (Rail Fence) — Standard v2.1
 * Configurable rails (2–10) and optional space preservation.
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export const RAIL_FENCE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'rails',
    label: 'Nombre de rails',
    type: 'number',
    defaultValue: 3,
    min: 2,
    max: 10,
  },
  {
    key: 'preserveSpaces',
    label: 'Conserver les espaces',
    type: 'toggle',
    defaultValue: false,
  },
];

export function encodeRailFence(
  text: string,
  rails: number = 3,
  decode: boolean = false,
  preserveSpaces: boolean = false,
): { encoded_text: string; rails: number } {
  const n = Math.max(2, Math.min(10, Math.floor(rails)));
  const clean = preserveSpaces
    ? normalizeAccents(text).toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim()
    : normalizeAccents(text).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) return { encoded_text: '', rails: n };

  const pattern: number[] = [];
  let rail = 0;
  let dir = 1;
  for (let i = 0; i < clean.length; i++) {
    pattern.push(rail);
    if (rail === 0) dir = 1;
    else if (rail === n - 1) dir = -1;
    rail += dir;
  }

  if (!decode) {
    const buckets: string[] = Array(n).fill('');
    for (let i = 0; i < clean.length; i++) {
      buckets[pattern[i]] += clean[i];
    }
    return { encoded_text: buckets.join(''), rails: n };
  }

  const counts = Array(n).fill(0);
  pattern.forEach((r) => counts[r]++);
  const buckets: string[][] = [];
  let cursor = 0;
  for (let r = 0; r < n; r++) {
    buckets.push(clean.slice(cursor, cursor + counts[r]).split(''));
    cursor += counts[r];
  }
  const out = pattern.map((r) => buckets[r].shift() || '').join('');
  return { encoded_text: out, rails: n };
}

export default {
  id: 'rail_fence',
  name: "Zigzag (Rail Fence)",
  capability: 'alphabetic',
  settings: RAIL_FENCE_SETTINGS,
  transform: (text: string, opts?: { rails?: number; decode?: boolean; preserveSpaces?: boolean }) =>
    encodeRailFence(text, opts?.rails ?? 3, opts?.decode ?? false, opts?.preserveSpaces ?? false).encoded_text,
  encode: encodeRailFence,
};
