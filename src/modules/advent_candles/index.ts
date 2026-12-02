import { normalizeAccents, type ModuleSettingField } from '../utils';

export const ADVENT_CANDLES_SETTINGS: ModuleSettingField[] = [];

export function encodeAdventCandles(
  text: string,
  options: { decode?: boolean } = {},
): string {
  if (options.decode) return decodeAdventCandles(text);
  return normalizeAccents(text).toUpperCase();
}

export function decodeAdventCandles(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

export default {
  id: 'advent_candles',
  name: 'Advent Candles (Bougies)',
  capability: 'symbolic_visual',
  settings: ADVENT_CANDLES_SETTINGS,
  encode: encodeAdventCandles,
  decode: decodeAdventCandles,
};
