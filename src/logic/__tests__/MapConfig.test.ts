import { describe, expect, it } from 'vitest';
import {
    MAP_CATEGORIES,
    MAP_HIKING_PRIORITY,
    addCustomMapLayer,
    computeVisibleLayerStack,
    getMapLayer,
    getMapLayerCategories,
    getMapLayers,
    removeCustomMapLayer,
} from '../MapConfig';
import {
    SCOUTMAP_FX_LIST,
    buildScoutMapFxFilter,
    getScoutMapFxOverlays,
} from '../ScoutMapEffects';
import { getTileUrl } from '../MapExportUtils';

describe('MapConfig — custom layers', () => {
    it('registers and removes a WMS custom layer', () => {
        const { id, layer } = addCustomMapLayer({
            label: 'Test WMS',
            url: 'https://example.com/geoserver/wms',
            type: 'wms',
            wmsLayer: 'mon_calque',
            maxZoom: 15,
            attribution: '© Test',
        });

        expect(id).toMatch(/^CUSTOM_TEST_WMS/);
        expect(layer.type).toBe('wms');
        expect(layer.wmsLayer).toBe('mon_calque');
        expect(layer.maxZoom).toBe(15);
        expect(getMapLayers()[id]).toBe(layer);
        expect(getMapLayer(id)).toBe(layer);

        expect(removeCustomMapLayer(id)).toBe(true);
        expect(getMapLayers()[id]).toBeUndefined();
        expect(getMapLayer(id)).toBe(getMapLayer('PLAN.IGN'));
    });

    it('rejects an XYZ layer without {z}/{x}/{y} placeholders', () => {
        expect(() => addCustomMapLayer({
            label: 'Tuiles invalides',
            url: 'https://example.com/tiles.png',
            type: 'xyz',
            maxZoom: 18,
            attribution: '',
        })).toThrow();
    });

    it('rejects a WMS layer without a layer name', () => {
        expect(() => addCustomMapLayer({
            label: 'WMS sans calque',
            url: 'https://example.com/geoserver/wms',
            type: 'wms',
            maxZoom: 18,
            attribution: '',
        })).toThrow();
    });

    it('builds a GetMap URL for WMS layers', () => {
        const { id } = addCustomMapLayer({
            label: 'WMS export',
            url: 'https://example.com/geoserver/wms',
            type: 'wms',
            wmsLayer: 'mon_calque',
            maxZoom: 15,
            attribution: '© Test',
        });

        const url = getTileUrl(id, 12, 2074, 1548);
        expect(url).toContain('SERVICE=WMS');
        expect(url).toContain('REQUEST=GetMap');
        expect(url).toContain('LAYERS=mon_calque');
        expect(url).toContain('WIDTH=256');
        expect(url).toContain('HEIGHT=256');
        expect(url).toContain('BBOX=');
        expect(decodeURIComponent(url)).toContain('CRS=EPSG:3857');

        removeCustomMapLayer(id);
    });
});

describe('MapConfig — IGN layers', () => {
    it('exposes Cassini, Scan 50 and État-Major without an API key', () => {
        for (const id of ['CASSINI', 'SCAN50_1950', 'ETATMAJOR40']) {
            const layer = getMapLayer(id);
            expect(layer.needsKey, id).toBe(false);
            expect(layer.category, id).toBe('IGN');
            expect(layer.url, id).not.toContain('{key}');
            expect(layer.url, id).toContain('data.geopf.fr/wmts');
        }
    });

    it('keeps Scan 25 behind an API key', () => {
        const layer = getMapLayer('SCAN25');
        expect(layer.needsKey).toBe(true);
        expect(layer.url).toContain('{key}');
        expect(layer.url).toContain('data.geopf.fr/private/wmts');
    });

    it('no longer ships the abandoned self-hosted TOP 25 mirror', () => {
        expect(getMapLayers()['TOP25.IGN']).toBeUndefined();
        expect(Object.values(getMapLayers()).some((layer) => layer.url.includes('silverhorse'))).toBe(false);
    });

    it('places Refuges.info hiking map among the first layers and categorizes overlapping maps', () => {
        const layers = getMapLayers();
        const ids = Object.keys(layers);
        expect(ids.indexOf('REFUGES_INFO')).toBeGreaterThanOrEqual(0);
        expect(ids.indexOf('REFUGES_INFO')).toBeLessThan(3);

        const refuges = getMapLayer('REFUGES_INFO');
        expect(refuges.needsKey).toBe(false);
        expect(refuges.url).toContain('maps.refuges.info/hiking');

        expect(getMapLayerCategories('REFUGES_INFO', refuges)).toEqual(['hiking', 'osm']);
        expect(getMapLayerCategories('SCAN25', getMapLayer('SCAN25'))).toEqual(['hiking', 'ign', 'paid']);
        expect(getMapLayerCategories('SAT.IGN', getMapLayer('SAT.IGN'))).toEqual(['ign', 'satellite']);
        expect(getMapLayerCategories('MAPY_OUTDOOR', getMapLayer('MAPY_OUTDOOR'))).toEqual(['hiking', 'paid']);

        expect(MAP_CATEGORIES.map((c) => c.id)).toEqual([
            'all',
            'hiking',
            'ign',
            'osm',
            'satellite',
            'paid',
            'special',
        ]);
        expect(MAP_HIKING_PRIORITY.slice(0, 4)).toEqual([
            'SCAN25',
            'REFUGES_INFO',
            'SCAN_EXPRESS',
            'OPENTOPOMAP',
        ]);
    });

    it('imports free ScoutMap layers without API keys and with filter metadata', () => {
        const freeImportedIds = [
            'COURBES_NIVEAU',
            'LIDAR_HD',
            'PHOTO_1950',
            'CASSINI_BNF',
            'OSM_FR',
            'ESRI_SAT',
            'SENTIERS_GR',
        ];
        for (const id of freeImportedIds) {
            const layer = getMapLayer(id);
            expect(layer.needsKey, id).toBe(false);
            expect(layer.url, id).not.toContain('{key}');
        }

        expect(getMapLayer('COURBES_NIVEAU').isTransparent).toBe(true);
        expect(getMapLayer('COURBES_NIVEAU').filters?.minZoom).toBe(12);
        expect(getMapLayer('COURBES_NIVEAU').filters?.defaultOpacity).toBe(0.9);
        expect(getMapLayer('SENTIERS_GR').isTransparent).toBe(true);
        expect(getMapLayer('SENTIERS_GR').filters?.minZoom).toBe(10);
        expect(getMapLayer('LIDAR_HD').isTransparent).toBe(true);
    });

    it('optimizes modular layer stack by skipping hidden or occluded layers', () => {
        // 1. État-Major à 50 % sur Cassini -> les deux sont chargées
        const partial = computeVisibleLayerStack('CASSINI', [
            { id: 'ov-1', layerId: 'ETATMAJOR40', opacity: 0.5, visible: true },
        ]);
        expect(partial.map((l) => l.layerId)).toEqual(['CASSINI', 'ETATMAJOR40']);

        // 2. Une couche opaque à 100 % masque celles d'en dessous, mais une couche transparente à 100 % au-dessus ne les masque pas
        const occluded = computeVisibleLayerStack('CASSINI', [
            { id: 'ov-1', layerId: 'ETATMAJOR40', opacity: 0.5, visible: true },
            { id: 'ov-2', layerId: 'PLAN.IGN', opacity: 1, visible: true },
            { id: 'ov-3', layerId: 'COURBES_NIVEAU', opacity: 1, visible: true },
            { id: 'ov-4', layerId: 'PENTES', opacity: 0, visible: true },
        ]);
        expect(occluded.map((l) => l.layerId)).toEqual(['PLAN.IGN', 'COURBES_NIVEAU']);
    });

    it('registers procedural ink layers and ScoutMap combinable effects', () => {
        for (const id of ['CALQUE_RELIEF', 'CALQUE_FORET', 'CALQUE_EAU']) {
            const layer = getMapLayer(id);
            expect(layer.isProcedural, id).toBe(true);
            expect(layer.isTransparent, id).toBe(true);
            expect(layer.isOverlay, id).toBe(true);
            expect(layer.needsKey, id).toBe(false);
        }

        expect(SCOUTMAP_FX_LIST.map((f) => f.id)).toEqual([
            'parch',
            'crumple',
            'fold',
            'edge',
            'bw',
            'fade',
        ]);
        const fx = { parch: 0.6, fold: 0.75, bw: 1 };
        expect(buildScoutMapFxFilter(fx)).toContain('sepia(');
        expect(buildScoutMapFxFilter(fx)).toContain('grayscale(1)');
        expect(getScoutMapFxOverlays(fx).map((o) => o.id)).toEqual(['parch', 'fold']);

        for (const id of ['EFX_PARCH', 'EFX_CRUMPLE', 'EFX_FOLD', 'EFX_EDGE', 'EFX_BW', 'EFX_FADE']) {
            const layer = getMapLayer(id);
            expect(layer.isEffect, id).toBe(true);
            expect(layer.isTransparent, id).toBe(true);
            expect(layer.isOverlay, id).toBe(true);
            expect(layer.needsKey, id).toBe(false);
        }

        const withFxStack = computeVisibleLayerStack('PLAN.IGN', [
            { id: 'fx-1', layerId: 'EFX_PARCH', opacity: 0.6, visible: true },
            { id: 'fx-2', layerId: 'EFX_BW', opacity: 1, visible: true },
        ]);
        expect(withFxStack.map((l) => l.layerId)).toEqual(['PLAN.IGN', 'EFX_PARCH', 'EFX_BW']);
    });
});
