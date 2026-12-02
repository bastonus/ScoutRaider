/**
 * Map Overview Module — Standard v2.0
 */
import type { ModuleSettingField } from '../utils';

export const APERCU_CARTE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'showNorthArrow',
    label: 'Afficher la rose des vents',
    type: 'toggle',
    defaultValue: true,
  },
  {
    key: 'showScale',
    label: 'Afficher l’échelle graphique',
    type: 'toggle',
    defaultValue: true,
  },
  {
    key: 'zoneNote',
    label: 'Secteur / référence IGN',
    type: 'text',
    defaultValue: 'Secteur topographique · Carte IGN 1:25 000',
    placeholder: 'Massif, carte IGN...',
  },
];

export interface MapOverviewConfig {
  show_north_arrow?: boolean;
  show_scale?: boolean;
  emergency_contacts?: string[];
}

export function generateSynopticCartouche(title: string, config: MapOverviewConfig = {}) {
  return {
    title,
    has_north_arrow: config.show_north_arrow ?? true,
    has_scale: config.show_scale ?? true,
    emergency_box: config.emergency_contacts || ['112 (Urgences Europe)', '15 (SAMU)']
  };
}

export default {
  id: 'apercu_carte',
  name: 'Aperçu Synoptique de Carte',
  capability: 'map_overview',
  settings: APERCU_CARTE_SETTINGS,
  transform: (title: string, config?: MapOverviewConfig) => generateSynopticCartouche(title, config)
};
