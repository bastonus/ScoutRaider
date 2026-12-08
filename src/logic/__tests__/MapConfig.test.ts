import { describe, expect, it } from 'vitest';
import { addCustomMapLayer, getMapLayer, getMapLayers, removeCustomMapLayer } from '../MapConfig';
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
});
