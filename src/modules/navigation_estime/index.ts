import type { ModuleSettingField } from '../utils';

/**
 * Navigation à l’estime (azimut, distance en mètres → double-pas & temps de marche).
 */
export const NAVIGATION_ESTIME_SETTINGS: ModuleSettingField[] = [
  {
    key: 'paceLengthCm',
    label: 'Longueur du double-pas (cm)',
    type: 'number',
    defaultValue: 145,
    min: 100,
    max: 200,
    hint: 'Étalonnage individuel (en moyenne 140–150 cm pour 1 double-pas)',
  },
  {
    key: 'walkSpeedKmh',
    label: 'Allure de marche (km/h)',
    type: 'number',
    defaultValue: 4,
    min: 2,
    max: 8,
  },
];

export function encodeNavigationEstime(
  text: string,
  paceLengthCm = 145,
  walkSpeedKmh = 4,
): { encoded_text: string } {
  if (!text.trim()) return { encoded_text: '' };
  const paceM = Math.max(0.8, (paceLengthCm || 145) / 100);
  const speedKmh = Math.max(1, walkSpeedKmh || 4);
  let totalDist = 0;
  let totalSteps = 0;

  const lines = text
    .split('\n')
    .map((ln) => ln.trim())
    .filter(Boolean)
    .map((ln, idx) => {
      const m = ln.match(/^(\d+(?:[.,]\d+)?)\s*°?\s+(\d+(?:[.,]\d+)?)\s*m?(.*)$/i);
      if (!m) return ln;
      const az = Math.round(parseFloat(m[1].replace(',', '.')) % 360);
      const dist = Math.round(parseFloat(m[2].replace(',', '.')));
      const note = m[3].trim();
      const dp = Math.round(dist / paceM);
      const mins = Math.max(1, Math.round((dist / 1000 / speedKmh) * 60));
      totalDist += dist;
      totalSteps += dp;
      return `Étape ${idx + 1} · Az ${az}° · ${dist} m → ${dp} double-pas (~${mins} min)${note ? ` · ${note}` : ''}`;
    });

  if (totalDist > 0) {
    const totalMins = Math.round((totalDist / 1000 / speedKmh) * 60);
    lines.push(`Total : ${totalDist} m · ${totalSteps} double-pas · ~${totalMins} min`);
  }
  return { encoded_text: lines.join('\n') };
}

export function decodeNavigationEstime(text: string): { decoded_text: string } {
  const out = text
    .split('\n')
    .filter((l) => !/^Total\s*:/i.test(l.trim()))
    .map((l) => {
      const m = l.match(/Az\s*(\d+)\s*°\s*·\s*(\d+)\s*m(?:\s*→[^·]*(?:·\s*(.*))?)?/i);
      if (!m) return l;
      return `${m[1]}° ${m[2]}m${m[3] ? ` ${m[3].trim()}` : ''}`;
    });
  return { decoded_text: out.join('\n') };
}

export default {
  id: 'navigation_estime',
  name: 'Navigation à l’estime (Double-pas)',
  capability: 'alphanumeric',
  settings: NAVIGATION_ESTIME_SETTINGS,
  encode: encodeNavigationEstime,
  decode: decodeNavigationEstime,
};
