import { normalizeAccents, type ModuleSettingField } from '../utils';

export type SciFiFont = 'forerunner' | 'avali' | 'lal_proto';

export interface CovenantHaloOptions {
  scifiFont?: SciFiFont;
  decode?: boolean;
}

export const COVENANT_HALO_SETTINGS: ModuleSettingField[] = [
  {
    key: 'scifiFont',
    label: 'Police Sci-Fi',
    type: 'select',
    defaultValue: 'forerunner',
    renderAsFontPicker: true,
    options: [
      {
        value: 'forerunner',
        label: 'Forerunner V2 (Halo)',
        fontClass: 'font-covenant-forerunner',
        previewText: 'SCOUT RAIDER',
        previewNote: 'A–Z & 0–9',
      },
      {
        value: 'avali',
        label: 'Calligraphic Avali Scratch',
        fontClass: 'font-covenant-avali',
        previewText: 'SCOUT RAIDER',
        previewNote: 'A–Z & 0–9',
      },
      {
        value: 'lal_proto',
        label: 'LAL Proto Light',
        fontClass: 'font-covenant-lal',
        previewText: 'SCOUT RAIDER',
        previewNote: 'A–Z & 0–9',
      },
    ],
  },
];

export function encodeCovenantHalo(
  text: string,
  options: CovenantHaloOptions = {},
): string {
  if (options.decode) return decodeCovenantHalo(text);
  return normalizeAccents(text).toUpperCase();
}

export function decodeCovenantHalo(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

export function getFontClass(options: CovenantHaloOptions = {}): string {
  switch (options.scifiFont ?? 'forerunner') {
    case 'avali':
      return 'font-covenant-avali';
    case 'lal_proto':
      return 'font-covenant-lal';
    default:
      return 'font-covenant-forerunner';
  }
}

export default {
  id: 'langage_covenant_halo',
  name: 'Langage Covenant & Forerunner',
  capability: 'alphanumeric',
  settings: COVENANT_HALO_SETTINGS,
  encode: encodeCovenantHalo,
  decode: decodeCovenantHalo,
  getFontClass,
};
