import { useSyncExternalStore } from 'react';
import { getMapLayers, subscribeMapLayers, type MapLayer } from '../logic/MapConfig';

/**
 * Retourne toutes les couches cartographiques (intégrées + personnalisées)
 * et se met à jour dès qu'une couche est ajoutée, modifiée ou supprimée.
 */
export function useMapLayers(): Record<string, MapLayer> {
    return useSyncExternalStore(subscribeMapLayers, getMapLayers, getMapLayers);
}
