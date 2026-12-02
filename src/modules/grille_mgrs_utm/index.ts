import type { ModuleSettingField } from '../utils';

/**
 * Convertisseur WGS84 Lat/Lon ↔ UTM & MGRS (projections transverses de Mercator exactes).
 */
export const GRILLE_MGRS_UTM_SETTINGS: ModuleSettingField[] = [
  {
    key: 'utmFormat',
    label: 'Format de grille',
    type: 'select',
    defaultValue: 'mgrs',
    options: [
      { value: 'mgrs', label: 'MGRS (ex. 31UDQ 48251 11932)' },
      { value: 'utm', label: 'UTM complet (ex. 31N 448251E 5411932N)' },
    ],
  },
  {
    key: 'precision',
    label: 'Précision MGRS (chiffres par coordonnée)',
    type: 'select',
    defaultValue: '5',
    options: [
      { value: '3', label: '6 chiffres (100 m)' },
      { value: '4', label: '8 chiffres (10 m)' },
      { value: '5', label: '10 chiffres (1 m)' },
    ],
  },
];

const WGS84_A = 6378137.0;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = 2 * WGS84_F - WGS84_F * WGS84_F;
const WGS84_EP2 = WGS84_E2 / (1 - WGS84_E2);
const K0 = 0.9996;
const UTM_BANDS = 'CDEFGHJKLMNPQRSTUVWX';
const SET_ORIGIN_COL = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const SET_ORIGIN_ROW_ODD = 'ABCDEFGHJKLMNPQRSTUV';
const SET_ORIGIN_ROW_EVEN = 'FGHJKLMNPQRSTUVABCDE';

function degToRad(d: number): number {
  return (d * Math.PI) / 180;
}

function radToDeg(r: number): number {
  return (r * 180) / Math.PI;
}

function getUtmZone(lat: number, lon: number): number {
  let zone = Math.floor((lon + 180) / 6) + 1;
  if (lat >= 56 && lat < 64 && lon >= 3 && lon < 12) zone = 32;
  if (lat >= 72 && lat < 84) {
    if (lon >= 0 && lon < 9) zone = 31;
    else if (lon >= 9 && lon < 21) zone = 33;
    else if (lon >= 21 && lon < 33) zone = 35;
    else if (lon >= 33 && lon < 42) zone = 37;
  }
  return Math.max(1, Math.min(60, zone));
}

function getLatBand(lat: number): string {
  if (lat < -80 || lat > 84) return 'Z';
  const idx = Math.min(19, Math.max(0, Math.floor((lat + 80) / 8)));
  return UTM_BANDS[idx];
}

export function latLonToUtm(lat: number, lon: number): {
  zone: number;
  band: string;
  hemi: 'N' | 'S';
  easting: number;
  northing: number;
} {
  const zone = getUtmZone(lat, lon);
  const band = getLatBand(lat);
  const hemi: 'N' | 'S' = lat >= 0 ? 'N' : 'S';

  const phi = degToRad(lat);
  const lam = degToRad(lon);
  const lam0 = degToRad((zone - 1) * 6 - 180 + 3);

  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const tanPhi = Math.tan(phi);

  const N = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinPhi * sinPhi);
  const T = tanPhi * tanPhi;
  const C = WGS84_EP2 * cosPhi * cosPhi;
  const A = cosPhi * (lam - lam0);

  const M =
    WGS84_A *
    ((1 - WGS84_E2 / 4 - (3 * WGS84_E2 * WGS84_E2) / 64 - (5 * Math.pow(WGS84_E2, 3)) / 256) * phi -
      ((3 * WGS84_E2) / 8 + (3 * WGS84_E2 * WGS84_E2) / 32 + (45 * Math.pow(WGS84_E2, 3)) / 1024) *
        Math.sin(2 * phi) +
      ((15 * WGS84_E2 * WGS84_E2) / 256 + (45 * Math.pow(WGS84_E2, 3)) / 1024) * Math.sin(4 * phi) -
      ((35 * Math.pow(WGS84_E2, 3)) / 3072) * Math.sin(6 * phi));

  const easting =
    K0 *
      N *
      (A +
        ((1 - T + C) * Math.pow(A, 3)) / 6 +
        ((5 - 18 * T + T * T + 72 * C - 58 * WGS84_EP2) * Math.pow(A, 5)) / 120) +
    500000;

  let northing =
    K0 *
    (M +
      N *
        tanPhi *
        ((A * A) / 2 +
          ((5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4)) / 24 +
          ((61 - 58 * T + T * T + 600 * C - 330 * WGS84_EP2) * Math.pow(A, 6)) / 720));

  if (lat < 0) northing += 10000000;

  return {
    zone,
    band,
    hemi,
    easting: Math.round(easting),
    northing: Math.round(northing),
  };
}

export function utmToLatLon(
  zone: number,
  hemi: 'N' | 'S',
  easting: number,
  northing: number,
): { lat: number; lon: number } {
  const x = easting - 500000;
  const y = hemi === 'S' ? northing - 10000000 : northing;
  const e1 = (1 - Math.sqrt(1 - WGS84_E2)) / (1 + Math.sqrt(1 - WGS84_E2));
  const M = y / K0;
  const mu =
    M /
    (WGS84_A *
      (1 - WGS84_E2 / 4 - (3 * WGS84_E2 * WGS84_E2) / 64 - (5 * Math.pow(WGS84_E2, 3)) / 256));

  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * Math.pow(e1, 3)) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * Math.pow(e1, 4)) / 32) * Math.sin(4 * mu) +
    ((151 * Math.pow(e1, 3)) / 96) * Math.sin(6 * mu) +
    ((1097 * Math.pow(e1, 4)) / 512) * Math.sin(8 * mu);

  const sinP = Math.sin(phi1);
  const cosP = Math.cos(phi1);
  const tanP = Math.tan(phi1);
  const N1 = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinP * sinP);
  const R1 = (WGS84_A * (1 - WGS84_E2)) / Math.pow(1 - WGS84_E2 * sinP * sinP, 1.5);
  const T1 = tanP * tanP;
  const C1 = WGS84_EP2 * cosP * cosP;
  const D = x / (N1 * K0);

  const lat =
    phi1 -
    ((N1 * tanP) / R1) *
      ((D * D) / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * WGS84_EP2) * Math.pow(D, 4)) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * WGS84_EP2 - 3 * C1 * C1) * Math.pow(D, 6)) /
          720);

  const lam0 = degToRad((zone - 1) * 6 - 180 + 3);
  const lon =
    lam0 +
    (D -
      ((1 + 2 * T1 + C1) * Math.pow(D, 3)) / 6 +
      ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * WGS84_EP2 + 24 * T1 * T1) * Math.pow(D, 5)) / 120) /
      cosP;

  return { lat: radToDeg(lat), lon: radToDeg(lon) };
}

function utmToMgrs(
  utm: { zone: number; band: string; easting: number; northing: number },
  precisionDigits = 5,
): string {
  const set = ((utm.zone - 1) % 6);
  const colIdx = Math.floor(utm.easting / 100000) - 1;
  const colOrigin = (set % 3) * 8;
  const sqCol = SET_ORIGIN_COL[(colOrigin + colIdx + 24) % 24];

  const rowIdx = Math.floor(utm.northing / 100000) % 20;
  const rowAlphabet = utm.zone % 2 === 1 ? SET_ORIGIN_ROW_ODD : SET_ORIGIN_ROW_EVEN;
  const sqRow = rowAlphabet[rowIdx];

  const div = Math.pow(10, 5 - precisionDigits);
  const eStr = String(Math.floor((utm.easting % 100000) / div)).padStart(precisionDigits, '0');
  const nStr = String(Math.floor((utm.northing % 100000) / div)).padStart(precisionDigits, '0');
  return `${utm.zone}${utm.band}${sqCol}${sqRow} ${eStr} ${nStr}`;
}

export function encodeGrilleMgrsUtm(
  text: string,
  utmFormat: 'mgrs' | 'utm' = 'mgrs',
  precisionDigits: string | number = 5,
): { encoded_text: string } {
  if (!text.trim()) return { encoded_text: '' };
  const prec = Math.max(3, Math.min(5, Number(precisionDigits) || 5));

  const lines = text.split('\n').map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return '';
    const nums = trimmed.match(/-?\d+(?:[.,]\d+)?/g);
    if (nums && nums.length >= 2) {
      const lat = parseFloat(nums[0].replace(',', '.'));
      const lon = parseFloat(nums[1].replace(',', '.'));
      if (!Number.isNaN(lat) && !Number.isNaN(lon) && Math.abs(lat) <= 84 && Math.abs(lon) <= 180) {
        const utm = latLonToUtm(lat, lon);
        if (utmFormat === 'utm') {
          return `${utm.zone}${utm.band} (${utm.hemi}) ${utm.easting}E ${utm.northing}N`;
        }
        return utmToMgrs(utm, prec);
      }
    }
    const sample = latLonToUtm(48.8584, 2.2945);
    return `Saisir "lat, lon" (ex. 48.8584, 2.2945 → ${utmToMgrs(sample, prec)})`;
  });
  return { encoded_text: lines.join('\n') };
}

export function decodeGrilleMgrsUtm(text: string): { decoded_text: string } {
  if (!text.trim()) return { decoded_text: '' };
  const lines = text.split('\n').map((line) => {
    const utmMatch = line.match(/(\d{1,2})\s*[A-Z]?\s*\(?([NS])\)?\s+(\d{5,7})E?\s+(\d{5,7})N?/i);
    if (utmMatch) {
      const zone = parseInt(utmMatch[1], 10);
      const hemi = utmMatch[2].toUpperCase() as 'N' | 'S';
      const e = parseInt(utmMatch[3], 10);
      const n = parseInt(utmMatch[4], 10);
      const ll = utmToLatLon(zone, hemi, e, n);
      return `${ll.lat.toFixed(5)}, ${ll.lon.toFixed(5)}`;
    }
    const mgrsMatch = line.replace(/\s+/g, '').match(/^(\d{1,2})([C-X])([A-Z])([A-Z])(\d+)$/i);
    if (mgrsMatch && mgrsMatch[5].length % 2 === 0 && mgrsMatch[5].length >= 2) {
      const zone = parseInt(mgrsMatch[1], 10);
      const band = mgrsMatch[2].toUpperCase();
      const sqCol = mgrsMatch[3].toUpperCase();
      const sqRow = mgrsMatch[4].toUpperCase();
      const digits = mgrsMatch[5];
      const half = digits.length / 2;
      const mult = Math.pow(10, 5 - half);
      const eLocal = parseInt(digits.slice(0, half), 10) * mult;
      const nLocal = parseInt(digits.slice(half), 10) * mult;

      const set = (zone - 1) % 6;
      const colOrigin = (set % 3) * 8;
      const colIdx = (SET_ORIGIN_COL.indexOf(sqCol) - colOrigin + 24) % 24;
      const easting = (colIdx + 1) * 100000 + eLocal;

      const rowAlphabet = zone % 2 === 1 ? SET_ORIGIN_ROW_ODD : SET_ORIGIN_ROW_EVEN;
      const rowMod = rowAlphabet.indexOf(sqRow);
      const bandIdx = UTM_BANDS.indexOf(band);
      const approxLat = -80 + bandIdx * 8 + 4;
      const hemi: 'N' | 'S' = approxLat >= 0 ? 'N' : 'S';
      const approxUtm = latLonToUtm(approxLat, (zone - 1) * 6 - 180 + 3);
      const base2M = Math.floor(approxUtm.northing / 2000000) * 2000000;
      let northing = base2M + rowMod * 100000 + nLocal;
      if (Math.abs(northing - approxUtm.northing) > 1000000) {
        northing += northing < approxUtm.northing ? 2000000 : -2000000;
      }
      const ll = utmToLatLon(zone, hemi, easting, northing);
      return `${ll.lat.toFixed(5)}, ${ll.lon.toFixed(5)}`;
    }
    return line;
  });
  return { decoded_text: lines.join('\n') };
}

export default {
  id: 'grille_mgrs_utm',
  name: 'Grille MGRS / UTM (WGS84)',
  capability: 'alphanumeric',
  settings: GRILLE_MGRS_UTM_SETTINGS,
  encode: encodeGrilleMgrsUtm,
  decode: decodeGrilleMgrsUtm,
};
