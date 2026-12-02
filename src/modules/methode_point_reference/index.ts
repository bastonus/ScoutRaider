import type { ModuleSettingField } from '../utils';

/**
 * Méthode du point de référence (décalages ΔNord / ΔEst depuis un point secret).
 */
export const METHODE_POINT_REFERENCE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'refPoint',
    label: 'Point de référence secret (Lat, Lon)',
    type: 'text',
    defaultValue: '48.8566, 2.3522',
    placeholder: '48.8566, 2.3522',
    hint: 'Chaque coordonnée cible est exprimée en décalage métrique depuis ce repère caché',
  },
];

const METERS_PER_DEG_LAT = 111320;

function parseLatLon(raw: string, fallback: [number, number]): [number, number] | null {
  const nums = raw.match(/-?\d+(?:[.,]\d+)?/g);
  if (!nums || nums.length < 2) return fallback;
  const lat = parseFloat(nums[0].replace(',', '.'));
  const lon = parseFloat(nums[1].replace(',', '.'));
  if (Number.isNaN(lat) || Number.isNaN(lon)) return fallback;
  return [lat, lon];
}

export function encodePointReference(
  text: string,
  refPoint = '48.8566, 2.3522',
): { encoded_text: string } {
  if (!text.trim()) return { encoded_text: '' };
  const ref = parseLatLon(refPoint, [48.8566, 2.3522])!;
  const mPerDegLon = METERS_PER_DEG_LAT * Math.cos((ref[0] * Math.PI) / 180);

  const lines = text.split('\n').map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return '';
    const nums = trimmed.match(/-?\d+(?:[.,]\d+)?/g);
    if (!nums || nums.length < 2) {
      return `Saisir "lat, lon" (réf ${ref[0].toFixed(4)}, ${ref[1].toFixed(4)})`;
    }
    const tLat = parseFloat(nums[0].replace(',', '.'));
    const tLon = parseFloat(nums[1].replace(',', '.'));
    const dNorth = Math.round((tLat - ref[0]) * METERS_PER_DEG_LAT);
    const dEast = Math.round((tLon - ref[1]) * mPerDegLon);
    const dist = Math.round(Math.hypot(dEast, dNorth));
    const az = Math.round(((Math.atan2(dEast, dNorth) * 180) / Math.PI + 360) % 360);
    const ns = dNorth >= 0 ? `N+${dNorth}m` : `S+${Math.abs(dNorth)}m`;
    const ew = dEast >= 0 ? `E+${dEast}m` : `O+${Math.abs(dEast)}m`;
    return `Depuis Réf : ${ns}, ${ew} (${az}° / ${dist} m)`;
  });

  return { encoded_text: lines.join('\n') };
}

export function decodePointReference(
  text: string,
  refPoint = '48.8566, 2.3522',
): { decoded_text: string } {
  if (!text.trim()) return { decoded_text: '' };
  const ref = parseLatLon(refPoint, [48.8566, 2.3522])!;
  const mPerDegLon = METERS_PER_DEG_LAT * Math.cos((ref[0] * Math.PI) / 180);

  const lines = text.split('\n').map((line) => {
    const m = line.match(/([NS])\+(\d+)m,\s*([EO])\+(\d+)m/i);
    if (!m) return line;
    const dNorth = (m[1].toUpperCase() === 'N' ? 1 : -1) * parseInt(m[2], 10);
    const dEast = (m[3].toUpperCase() === 'E' ? 1 : -1) * parseInt(m[4], 10);
    const lat = ref[0] + dNorth / METERS_PER_DEG_LAT;
    const lon = ref[1] + dEast / mPerDegLon;
    return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  });

  return { decoded_text: lines.join('\n') };
}

export default {
  id: 'methode_point_reference',
  name: 'Méthode du point de référence',
  capability: 'alphanumeric',
  settings: METHODE_POINT_REFERENCE_SETTINGS,
  encode: encodePointReference,
  decode: decodePointReference,
};
