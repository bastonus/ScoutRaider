import { describe, expect, it } from 'vitest';
import {
    calculateScaleForZoom,
    calculateZoomForScale,
    computeFittingScaleDenominator,
    computeMapLayout,
    formatScaleLabel,
    getBoundsPixelSize,
    metersPerPixelForScale,
    scaleDenominatorFromName,
} from '../mapLayout';

/** Ligne droite Nord-Sud d'environ 5,5 km à la longitude 2°. */
function straightRoute(): [number, number][] {
    const points: [number, number][] = [];
    for (let i = 0; i <= 20; i++) {
        points.push([45 + (0.05 * i) / 20, 2]);
    }
    return points;
}

describe('mapLayout', () => {
    it('parse et formate les échelles nommées', () => {
        expect(scaleDenominatorFromName('1:25000')).toBe(25000);
        expect(scaleDenominatorFromName('1:25 000')).toBe(25000);
        expect(scaleDenominatorFromName('auto')).toBeNull();
        expect(formatScaleLabel(25000)).toBe('1:25\u202f000');
    });

    it('respecte strictement l’échelle 1:25 000 (zoom fractionnaire exact)', () => {
        const zoom = calculateZoomForScale(25000, 45);
        expect(Number.isInteger(zoom)).toBe(false);
        expect(calculateScaleForZoom(zoom, 45)).toBeCloseTo(25000, 3);
        expect(metersPerPixelForScale(25000)).toBeCloseTo((25000 * 0.0254) / 96, 8);
    });

    it('affiche exactement l’échelle réellement rendue par Leaflet', () => {
        for (const lat of [43, 45, 48, 51]) {
            for (const denominator of [10000, 25000, 50000, 100000, 20000]) {
                const zoom = calculateZoomForScale(denominator, lat);
                // Formule de résolution Web Mercator utilisée par Leaflet.
                const metersPerPixel = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom);
                const displayed = metersPerPixel * (96 / 0.0254);
                // Tolérance relative : les constantes EPSG:3857 sont des arrondis.
                expect(displayed / denominator).toBeCloseTo(1, 5);
            }
        }
    });

    it('garde un seul bloc quand le tracé tient à l’échelle demandée', () => {
        const short: [number, number][] = [
            [45, 2],
            [45.001, 2.001],
        ];
        const layout = computeMapLayout(short, {
            scaleName: '1:25000',
            availableWidth: 700,
            maxHeightPx: 700,
        });
        expect(layout.chunks).toHaveLength(1);
        expect(layout.width).toBe(700);
        expect(layout.scaleDenominator).toBe(25000);
    });

    it('découpe un tracé long en tronçons contigus', () => {
        const layout = computeMapLayout(straightRoute(), {
            scaleName: '1:25000',
            availableWidth: 700,
            maxHeightPx: 320,
        });
        expect(layout.chunks.length).toBeGreaterThan(1);
        // Chaque tronçon partage un sommet avec le suivant (continuité).
        for (let i = 1; i < layout.chunks.length; i++) {
            const prev = layout.chunks[i - 1].latLngs;
            const curr = layout.chunks[i].latLngs;
            expect(prev[prev.length - 1]).toEqual(curr[0]);
        }
        // Le tracé complet est couvert.
        const first = layout.chunks[0].latLngs[0];
        const lastChunk = layout.chunks[layout.chunks.length - 1].latLngs;
        expect(first).toEqual([45, 2]);
        expect(lastChunk[lastChunk.length - 1]).toEqual([45.05, 2]);
    });

    it('garantit qu’aucun tronçon ne déborde du cadre, même en zigzag', () => {
        const zigzag: [number, number][] = [];
        for (let i = 0; i <= 120; i++) {
            zigzag.push([
                45 + i * 0.00035,
                2 + (i % 12 < 6 ? 1 : -1) * 0.0025,
            ]);
        }
        for (const maxHeightPx of [260, 420, 720]) {
            const padding = 22;
            const layout = computeMapLayout(zigzag, {
                scaleName: '1:25000',
                availableWidth: 520,
                maxHeightPx,
                paddingPx: padding,
            });
            for (const chunk of layout.chunks) {
                const pixels = getBoundsPixelSize(chunk.bounds, layout.zoom);
                expect(pixels.width).toBeLessThanOrEqual(layout.width - 2 * padding + 0.5);
                expect(pixels.height).toBeLessThanOrEqual(layout.height - 2 * padding + 0.5);
            }
        }
    });

    it('ne produit pas de tronçon plus court que 400 m', () => {
        const layout = computeMapLayout(straightRoute(), {
            scaleName: '1:25000',
            availableWidth: 700,
            maxHeightPx: 320,
        });
        expect(layout.chunks.length).toBeGreaterThan(1);
        const meters = (a: [number, number], b: [number, number]) => {
            const R = 6371000;
            const phi1 = (a[0] * Math.PI) / 180;
            const phi2 = (b[0] * Math.PI) / 180;
            const dPhi = phi2 - phi1;
            const dLambda = ((b[1] - a[1]) * Math.PI) / 180;
            const h = Math.sin(dPhi / 2) ** 2
                + Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
            return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
        };
        for (const chunk of layout.chunks) {
            let total = 0;
            for (let i = 1; i < chunk.latLngs.length; i++) {
                total += meters(chunk.latLngs[i - 1], chunk.latLngs[i]);
            }
            expect(total).toBeGreaterThanOrEqual(399);
        }
    });

    it('rassemble les tronçons quand une page plus haute libère de la place', () => {
        const compact = computeMapLayout(straightRoute(), {
            scaleName: '1:25000',
            availableWidth: 700,
            maxHeightPx: 320,
        });
        const roomy = computeMapLayout(straightRoute(), {
            scaleName: '1:25000',
            availableWidth: 700,
            maxHeightPx: 900,
        });
        expect(roomy.chunks.length).toBeLessThan(compact.chunks.length);
    });

    it('carte générale : calcule une échelle qui fait tenir tout le tracé sur la page', () => {
        const width = 700;
        const height = 500;
        const padding = 14;
        const denominator = computeFittingScaleDenominator(
            straightRoute(),
            width,
            height,
            45,
            padding,
        );
        const layout = computeMapLayout(straightRoute(), {
            scaleName: `1:${Math.ceil(denominator * 1.01)}`,
            width,
            height,
            availableWidth: width,
            split: false,
            maxHeightPx: height,
            latForScale: 45,
            paddingPx: padding,
        });
        expect(layout.chunks).toHaveLength(1);
        const size = getBoundsPixelSize(layout.chunks[0].bounds, layout.zoom);
        expect(size.width).toBeLessThanOrEqual(width - 2 * padding + 2);
        expect(size.height).toBeLessThanOrEqual(height - 2 * padding + 2);
    });
});
