import { describe, it, expect } from 'vitest';
import {
  parseScaleDenominator,
  computePrintZonePages,
  collectFullItineraryCoords,
} from '../PrintZoneUtils';
import type { CarnetStep, PolySegment } from '../types';

describe('PrintZoneUtils', () => {
  describe('parseScaleDenominator', () => {
    it('parses standard 1:N strings and falls back to 25000', () => {
      expect(parseScaleDenominator('1:10000')).toBe(10000);
      expect(parseScaleDenominator('1 : 50000')).toBe(50000);
      expect(parseScaleDenominator('100000')).toBe(100000);
      expect(parseScaleDenominator(undefined)).toBe(25000);
      expect(parseScaleDenominator('invalid')).toBe(25000);
    });
  });

  describe('computePrintZonePages', () => {
    // ~10km x ~10km box in France ([lon, lat])
    const zoneCoords: [number, number][] = [
      [2.25, 48.80],
      [2.40, 48.80],
      [2.40, 48.90],
      [2.25, 48.90],
    ];

    it('produces more pages at finer scale (1:10000) than at 1:50000', () => {
      const finePages = computePrintZonePages(zoneCoords, '1:10000', 'portrait');
      const coarsePages = computePrintZonePages(zoneCoords, '1:50000', 'portrait');

      expect(finePages.length).toBeGreaterThan(coarsePages.length);
      expect(coarsePages.length).toBeGreaterThanOrEqual(1);
      expect(finePages[0].total).toBe(finePages.length);
      expect(finePages[0].scaleName).toBe('1:10000');
    });

    it('uses A4 dimensions according to orientation', () => {
      const portrait = computePrintZonePages(zoneCoords, '1:25000', 'portrait');
      const landscape = computePrintZonePages(zoneCoords, '1:25000', 'landscape');

      expect(portrait[0].widthMm).toBe(190);
      expect(portrait[0].heightMm).toBe(277);
      expect(landscape[0].widthMm).toBe(277);
      expect(landscape[0].heightMm).toBe(190);
    });

    it('caps total pages at 24 for huge zones at very fine scales', () => {
      const hugeZone: [number, number][] = [
        [1.0, 47.0],
        [4.0, 49.0],
      ];
      const pages = computePrintZonePages(hugeZone, '1:5000', 'portrait');
      expect(pages.length).toBeLessThanOrEqual(24);
      expect(pages.length).toBeGreaterThan(0);
    });
  });

  describe('collectFullItineraryCoords', () => {
    it('collects and deduplicates route coordinates normalized to [lon, lat]', () => {
      const polygonal: PolySegment[] = [
        {
          coords: [
            [48.85, 2.35], // [lat, lon]
            [48.86, 2.36],
          ],
          distance: 1500,
          azimut: 45,
          properties: { azimut: 45, metrage: 1500, coords_intersection: [2.36, 48.86], start_idx: 0, point_idx: 1 },
        },
        {
          coords: [
            [2.36, 48.86], // duplicate in [lon, lat]
            [2.38, 48.87],
          ],
          distance: 1200,
          azimut: 60,
          properties: { azimut: 45, metrage: 1500, coords_intersection: [2.36, 48.86], start_idx: 0, point_idx: 1 },
        },
      ];

      const result = collectFullItineraryCoords(polygonal, []);
      expect(result).toEqual([
        [2.35, 48.85],
        [2.36, 48.86],
        [2.38, 48.87],
      ]);
    });

    it('falls back to non-manual carnet steps when polygonalSteps has fewer than 2 points', () => {
      const steps = [
        { id: 's1', isManual: true, coords: [[2.1, 48.1]] },
        { id: 's2', isManual: false, coords: [[2.2, 48.2], [2.3, 48.3]] },
      ] as unknown as CarnetStep[];

      expect(collectFullItineraryCoords([], steps)).toEqual([
        [2.2, 48.2],
        [2.3, 48.3],
      ]);
    });
  });
});
