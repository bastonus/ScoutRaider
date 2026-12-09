import type { CarnetStep, PolySegment } from './types';

export type PrintOrientation = 'portrait' | 'landscape';

export interface PrintZonePage {
  index: number;
  total: number;
  row: number;
  col: number;
  rows: number;
  cols: number;
  center: [number, number]; // [lat, lon]
  bounds: [[number, number], [number, number]]; // [[south, west], [north, east]]
  scaleName: string;
  scaleDenominator: number;
  widthMm: number;
  heightMm: number;
}

const MAX_PRINT_PAGES = 24;

export function parseScaleDenominator(scaleName?: string): number {
  if (!scaleName) return 25000;
  const match = scaleName.match(/1\s*:\s*(\d+)/);
  if (match) {
    const val = parseInt(match[1], 10);
    if (Number.isFinite(val) && val >= 100) return val;
  }
  const num = parseInt(scaleName, 10);
  return Number.isFinite(num) && num >= 100 ? num : 25000;
}

/** Normalize [lon, lat] or [lat, lon] to [lat, lon] for France/Europe bounding boxes. */
export function normalizeToLatLon(pt: [number, number]): [number, number] {
  const [a, b] = pt;
  if (b >= 35 && b <= 60 && a > -25 && a < 35) {
    return [b, a];
  }
  return [a, b];
}

/** Normalize [lat, lon] or [lon, lat] to [lon, lat] (GeoJSON / MiniMap coords). */
export function normalizeToLonLat(pt: [number, number]): [number, number] {
  const [a, b] = pt;
  if (a >= 35 && a <= 60 && b > -25 && b < 35) {
    return [b, a];
  }
  return [a, b];
}

export function computePrintZonePages(
  rawCoords: [number, number][],
  scaleName = '1:25000',
  orientation: PrintOrientation = 'portrait',
): PrintZonePage[] {
  if (!rawCoords || rawCoords.length === 0) return [];

  const latLons = rawCoords.map(normalizeToLatLon);
  let south = Infinity;
  let north = -Infinity;
  let west = Infinity;
  let east = -Infinity;
  for (const [lat, lon] of latLons) {
    if (lat < south) south = lat;
    if (lat > north) north = lat;
    if (lon < west) west = lon;
    if (lon > east) east = lon;
  }

  if (!Number.isFinite(south) || !Number.isFinite(west)) return [];

  // Fallback minimum span for single point
  if (Math.abs(north - south) < 1e-4) {
    south -= 0.002;
    north += 0.002;
  }
  if (Math.abs(east - west) < 1e-4) {
    west -= 0.003;
    east += 0.003;
  }

  const scaleDenominator = parseScaleDenominator(scaleName);
  const widthMm = orientation === 'landscape' ? 277 : 190;
  const heightMm = orientation === 'landscape' ? 190 : 277;

  const midLat = (south + north) / 2;
  const metersPerDegLat = 110540;
  const metersPerDegLon = Math.max(1000, 111320 * Math.cos((midLat * Math.PI) / 180));

  const zoneWidthM = (east - west) * metersPerDegLon;
  const zoneHeightM = (north - south) * metersPerDegLat;

  const pageGroundWidthM = (widthMm / 1000) * scaleDenominator;
  const pageGroundHeightM = (heightMm / 1000) * scaleDenominator;

  let cols = Math.max(1, Math.ceil(zoneWidthM / pageGroundWidthM));
  let rows = Math.max(1, Math.ceil(zoneHeightM / pageGroundHeightM));

  // Cap total pages to keep rendering responsive
  if (cols * rows > MAX_PRINT_PAGES) {
    const ratio = Math.sqrt(MAX_PRINT_PAGES / (cols * rows));
    cols = Math.max(1, Math.floor(cols * ratio));
    rows = Math.max(1, Math.floor(rows * ratio));
  }

  const dLatPerPage = pageGroundHeightM / metersPerDegLat;
  const dLonPerPage = pageGroundWidthM / metersPerDegLon;

  const gridWidthDeg = cols * dLonPerPage;
  const gridHeightDeg = rows * dLatPerPage;
  const startWest = (west + east) / 2 - gridWidthDeg / 2;
  const startNorth = (south + north) / 2 + gridHeightDeg / 2;

  const total = cols * rows;
  const pages: PrintZonePage[] = [];
  let index = 0;

  for (let r = 0; r < rows; r++) {
    const pNorth = startNorth - r * dLatPerPage;
    const pSouth = pNorth - dLatPerPage;
    for (let c = 0; c < cols; c++) {
      const pWest = startWest + c * dLonPerPage;
      const pEast = pWest + dLonPerPage;
      pages.push({
        index: index++,
        total,
        row: r,
        col: c,
        rows,
        cols,
        center: [(pSouth + pNorth) / 2, (pWest + pEast) / 2],
        bounds: [
          [pSouth, pWest],
          [pNorth, pEast],
        ],
        scaleName: `1:${scaleDenominator}`,
        scaleDenominator,
        widthMm,
        heightMm,
      });
    }
  }

  return pages;
}

export function collectFullItineraryCoords(
  polygonalSteps?: PolySegment[],
  carnetSteps?: CarnetStep[],
): [number, number][] {
  const points: [number, number][] = [];
  const push = (pt: [number, number]) => {
    const p = normalizeToLonLat(pt);
    const prev = points[points.length - 1];
    if (prev && Math.abs(prev[0] - p[0]) < 1e-9 && Math.abs(prev[1] - p[1]) < 1e-9) return;
    points.push(p);
  };

  for (const seg of polygonalSteps || []) {
    for (const pt of seg.coords || []) push(pt as [number, number]);
  }
  if (points.length < 2) {
    for (const step of carnetSteps || []) {
      if (step.isManual) continue;
      for (const pt of step.coords || []) push(pt as [number, number]);
    }
  }
  return points;
}
