import { normalizeAccents, type ModuleSettingField } from '../utils';

export type AircraftCaseMode = 'upper' | 'lower' | 'preserve';

export interface AircraftOptions {
  aircraftCase?: AircraftCaseMode;
  decode?: boolean;
}

export const AIRCRAFT_SETTINGS: ModuleSettingField[] = [
  {
    key: 'aircraftCase',
    label: 'Casse des silhouettes',
    type: 'select',
    defaultValue: 'upper',
    options: [
      { value: 'upper', label: 'Majuscules (A–Z)' },
      { value: 'lower', label: 'Minuscules (a–z)' },
      { value: 'preserve', label: 'Conserver la casse saisie' },
    ],
  },
];

export function encodeAircraftIdentification(
  text: string,
  options: AircraftOptions = {},
): string {
  if (options.decode) return decodeAircraftIdentification(text);
  const clean = normalizeAccents(text);
  const mode = options.aircraftCase ?? 'upper';
  if (mode === 'lower') return clean.toLowerCase();
  if (mode === 'preserve') return clean;
  return clean.toUpperCase();
}

export function decodeAircraftIdentification(text: string): string {
  return normalizeAccents(text);
}

export default {
  id: 'aircraft_identification',
  name: "Aircrafts (Silhouettes d'avions)",
  capability: 'symbolic_visual',
  settings: AIRCRAFT_SETTINGS,
  encode: encodeAircraftIdentification,
  decode: decodeAircraftIdentification,
};
