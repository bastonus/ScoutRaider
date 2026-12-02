import { normalizeAccents, type ModuleSettingField } from '../utils';

export const BAAL_SETTINGS: ModuleSettingField[] = [];

export function encodeBaal(
  text: string,
  options: { decode?: boolean } = {},
): string {
  if (options.decode) return decodeBaal(text);
  return normalizeAccents(text).toUpperCase();
}

export function decodeBaal(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

export default {
  id: 'baal',
  name: 'Baal (Stargate)',
  capability: 'alphabetic',
  settings: BAAL_SETTINGS,
  encode: encodeBaal,
  decode: decodeBaal,
};
