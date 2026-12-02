import type { ModuleSettingField } from '../utils';

/**
 * Open Location Code (Plus Codes) — implémentation complète WGS84 ↔ OLC (sans dépendance).
 * Supporte les codes complets à 10 ou 11 caractères (ex. 48.8584, 2.2945 ↔ 8FW4V75V+9Q).
 */
const OLC_ALPHABET = '23456789CFGHJMPQRVWX';
const PAIR_RESOLUTIONS = [20.0, 1.0, 0.05, 0.0025, 0.000125];
const GRID_ROWS = 5;
const GRID_COLS = 4;

export const PLUS_CODES_SETTINGS: ModuleSettingField[] = [
  {
    key: 'precision',
    label: 'Longueur du Plus Code (10 = ~14 m, 11 = ~3 m)',
    type: 'select',
    defaultValue: '10',
    options: [
      { value: '10', label: '10 caractères (~14 m × 14 m)' },
      { value: '11', label: '11 caractères (~3 m × 3 m)' },
    ],
  },
];

function clipLatitude(lat: number): number {
  return Math.min(90, Math.max(-90, lat));
}

function normalizeLongitude(lng: number): number {
  let res = lng;
  while (res < -180) res += 360;
  while (res >= 180) res -= 360;
  return res;
}

export function encodeLatLngToPlusCode(lat: number, lng: number, codeLength = 10): string {
  const len = codeLength === 11 ? 11 : 10;
  let cLat = clipLatitude(lat);
  const cLng = normalizeLongitude(lng);
  if (cLat === 90) cLat -= PAIR_RESOLUTIONS[4];

  let latVal = Math.round((cLat + 90) * 8000 * 5);
  let lngVal = Math.round((cLng + 180) * 8000 * 4);

  let codeReversed = '';
  // Grid step (11th character)
  if (len === 11) {
    const row = latVal % GRID_ROWS;
    const col = lngVal % GRID_COLS;
    codeReversed += OLC_ALPHABET[row * GRID_COLS + col];
  }
  latVal = Math.floor(latVal / GRID_ROWS);
  lngVal = Math.floor(lngVal / GRID_COLS);

  // 5 base-20 pairs
  for (let i = 0; i < 5; i++) {
    if (i === 1) codeReversed += '+';
    codeReversed += OLC_ALPHABET[lngVal % 20];
    codeReversed += OLC_ALPHABET[latVal % 20];
    latVal = Math.floor(latVal / 20);
    lngVal = Math.floor(lngVal / 20);
  }

  return codeReversed.split('').reverse().join('');
}

export function decodePlusCodeToLatLng(code: string): {
  lat: number;
  lng: number;
  latLo: number;
  lngLo: number;
  latHi: number;
  lngHi: number;
} | null {
  const clean = code.toUpperCase().replace(/[^23456789CFGHJMPQRVWX]/g, '');
  if (clean.length < 10) return null;

  let latLo = -90;
  let lngLo = -180;
  let latRes = 400;
  let lngRes = 400;

  for (let i = 0; i < 10; i += 2) {
    latRes /= 20;
    lngRes /= 20;
    const latDigit = OLC_ALPHABET.indexOf(clean[i]);
    const lngDigit = OLC_ALPHABET.indexOf(clean[i + 1]);
    if (latDigit < 0 || lngDigit < 0) return null;
    latLo += latDigit * latRes;
    lngLo += lngDigit * lngRes;
  }

  if (clean.length >= 11) {
    const idx = OLC_ALPHABET.indexOf(clean[10]);
    if (idx >= 0) {
      latRes /= GRID_ROWS;
      lngRes /= GRID_COLS;
      latLo += Math.floor(idx / GRID_COLS) * latRes;
      lngLo += (idx % GRID_COLS) * lngRes;
    }
  }

  const latHi = latLo + latRes;
  const lngHi = lngLo + lngRes;
  return {
    lat: (latLo + latHi) / 2,
    lng: (lngLo + lngHi) / 2,
    latLo,
    lngLo,
    latHi,
    lngHi,
  };
}

export function encodePlusCodes(
  text: string,
  precision: string | number = '10',
): { encoded_text: string } {
  if (!text.trim()) return { encoded_text: '' };
  const len = Number(precision) === 11 ? 11 : 10;
  const lines = text.split('\n').map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return '';
    // Match Plus Code already -> normalize/re-center
    if (/^[23456789CFGHJMPQRVWX]{8}\+[23456789CFGHJMPQRVWX]{2,3}$/i.test(trimmed)) {
      const dec = decodePlusCodeToLatLng(trimmed);
      return dec ? encodeLatLngToPlusCode(dec.lat, dec.lng, len) : trimmed;
    }
    const nums = trimmed.match(/-?\d+(?:[.,]\d+)?/g);
    if (nums && nums.length >= 2) {
      const lat = parseFloat(nums[0].replace(',', '.'));
      const lng = parseFloat(nums[1].replace(',', '.'));
      if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
        return encodeLatLngToPlusCode(lat, lng, len);
      }
    }
    return `Saisir "lat, lon" (ex. 48.8584, 2.2945 → ${encodeLatLngToPlusCode(48.8584, 2.2945, len)})`;
  });
  return { encoded_text: lines.join('\n') };
}

export function decodePlusCodes(text: string): { decoded_text: string } {
  if (!text.trim()) return { decoded_text: '' };
  const lines = text.split('\n').map((line) => {
    const m = line.match(/[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,4}/i);
    if (!m) return line;
    const dec = decodePlusCodeToLatLng(m[0]);
    if (!dec) return line;
    return `${dec.lat.toFixed(5)}, ${dec.lng.toFixed(5)}`;
  });
  return { decoded_text: lines.join('\n') };
}

export default {
  id: 'plus_codes',
  name: 'Plus Codes (Open Location Code)',
  capability: 'alphanumeric',
  settings: PLUS_CODES_SETTINGS,
  encode: encodePlusCodes,
  decode: decodePlusCodes,
};
