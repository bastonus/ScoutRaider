import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface PhasesLunairesOptions {
  moonPhasesFont?: 'moon_phases';
  decode?: boolean;
}

export const PHASES_LUNAIRES_SETTINGS: ModuleSettingField[] = [
  {
    key: 'moonPhasesFont',
    label: 'Police lunaire',
    type: 'select',
    defaultValue: 'moon_phases',
    renderAsFontPicker: true,
    options: [
      {
        value: 'moon_phases',
        label: 'Moon Phases (26 phases A–Z)',
        fontClass: 'font-phases-lunaires',
        previewText: 'SCOUT RAIDER',
        previewNote: 'A–Z astronomie',
      },
    ],
  },
];

export function encodePhasesLunaires(
  text: string,
  options: PhasesLunairesOptions = {},
): string {
  if (options.decode) return decodePhasesLunaires(text);
  return normalizeAccents(text).toUpperCase();
}

export function decodePhasesLunaires(text: string): string {
  return normalizeAccents(text).toUpperCase();
}

export function getFontClass(): string {
  return 'font-phases-lunaires';
}

export default {
  id: 'phases_lunaires',
  name: 'Phases Lunaires',
  capability: 'alphabetic',
  settings: PHASES_LUNAIRES_SETTINGS,
  encode: encodePhasesLunaires,
  decode: decodePhasesLunaires,
  getFontClass,
};
