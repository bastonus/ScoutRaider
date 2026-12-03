import { describe, expect, it } from 'vitest';
import {
    calculateScaleForZoom,
    calculateZoomForScale,
    computeMapLayout,
    formatScaleLabel,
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
});
