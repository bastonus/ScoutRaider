import { normalizeAccents, type ModuleSettingField } from '../utils';

export const ORKHON_SETTINGS: ModuleSettingField[] = [];

// 26 distinct Old Turkic / Orkhon runes verified inside NotoSansOldTurkic-Regular.ttf
const ORKHON_MAP: Record<string, string> = {
  A: '𐰀', // U+10C00
  B: '𐰉', // U+10C09
  C: '𐰲', // U+10C32
  D: '𐰑', // U+10C11
  E: '𐰂', // U+10C02
  F: '𐰯', // U+10C2F
  G: '𐰍', // U+10C0D
  H: '𐰴', // U+10C34
  I: '𐰃', // U+10C03
  J: '𐰖', // U+10C16
  K: '𐰚', // U+10C1A
  L: '𐰞', // U+10C1E
  M: '𐰢', // U+10C22
  N: '𐰣', // U+10C23
  O: '𐰆', // U+10C06
  P: '𐰪', // U+10C2A
  Q: '𐰸', // U+10C38
  R: '𐰺', // U+10C3A
  S: '𐰽', // U+10C3D
  T: '𐱃', // U+10C43
  U: '𐰇', // U+10C07
  V: '𐰋', // U+10C0B
  W: '𐰘', // U+10C18
  X: '𐰾', // U+10C3E
  Y: '𐰡', // U+10C21
  Z: '𐰕', // U+10C15
};

const REVERSE_ORKHON: Record<string, string> = Object.fromEntries(
  Object.entries(ORKHON_MAP).map(([k, v]) => [v, k]),
);

export function encodeOrkhon(text: string, options: { decode?: boolean } = {}): string {
  if (options.decode) return decodeOrkhon(text);
  const clean = normalizeAccents(text).toUpperCase();
  return Array.from(clean)
    .map((ch) => ORKHON_MAP[ch] ?? ch)
    .join('');
}

export function decodeOrkhon(text: string): string {
  return Array.from(text)
    .map((ch) => REVERSE_ORKHON[ch] ?? ch)
    .join('');
}

export default {
  id: 'orkhon',
  name: 'Orkhon (runes turciques)',
  capability: 'alphabetic',
  settings: ORKHON_SETTINGS,
  encode: encodeOrkhon,
  decode: decodeOrkhon,
};
