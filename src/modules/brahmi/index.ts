import { normalizeAccents, type ModuleSettingField } from '../utils';

export const BRAHMI_SETTINGS: ModuleSettingField[] = [];

const BRAHMI_MAP: Record<string, string> = {
  A: '𑀅', // U+11005
  B: '𑀩', // U+11029
  C: '𑀘', // U+11018
  D: '𑀤', // U+11024
  E: '𑀏', // U+1100F
  F: '𑀨', // U+11028
  G: '𑀕', // U+11015
  H: '𑀳', // U+11033
  I: '𑀇', // U+11007
  J: '𑀚', // U+1101A
  K: '𑀓', // U+11013
  L: '𑀮', // U+1102E
  M: '𑀫', // U+1102B
  N: '𑀦', // U+11026
  O: '𑀑', // U+11011
  P: '𑀧', // U+11027
  Q: '𑀔', // U+11014
  R: '𑀭', // U+1102D
  S: '𑀲', // U+11032
  T: '𑀢', // U+11022
  U: '𑀉', // U+11009
  V: '𑀯', // U+1102F
  W: '𑀪', // U+1102A
  X: '𑀰', // U+11030
  Y: '𑀬', // U+1102C
  Z: '𑀛', // U+1101B
  '0': '𑁦', // U+11066
  '1': '𑁧',
  '2': '𑁨',
  '3': '𑁩',
  '4': '𑁪',
  '5': '𑁫',
  '6': '𑁬',
  '7': '𑁭',
  '8': '𑁮',
  '9': '𑁯',
};

const REVERSE_BRAHMI: Record<string, string> = Object.fromEntries(
  Object.entries(BRAHMI_MAP).map(([k, v]) => [v, k]),
);

export function encodeBrahmi(
  text: string,
  options: { decode?: boolean } = {},
): string {
  if (options.decode) return decodeBrahmi(text);
  const clean = normalizeAccents(text).toUpperCase();
  return Array.from(clean)
    .map((ch) => BRAHMI_MAP[ch] ?? ch)
    .join('');
}

export function decodeBrahmi(text: string): string {
  return Array.from(text)
    .map((ch) => REVERSE_BRAHMI[ch] ?? ch)
    .join('');
}

export default {
  id: 'brahmi',
  name: 'Brahmi',
  capability: 'symbolic_visual',
  settings: BRAHMI_SETTINGS,
  encode: encodeBrahmi,
  decode: decodeBrahmi,
};
