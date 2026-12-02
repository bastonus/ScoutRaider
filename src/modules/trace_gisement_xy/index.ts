import type { ModuleSettingField } from '../utils';

/**
 * Conversion vectorielle Gisement (azimut°, distance_m) ↔ Coordonnées orthogonales (X Est, Y Nord).
 */
export const TRACE_GISEMENT_XY_SETTINGS: ModuleSettingField[] = [
  {
    key: 'preserveSpaces',
    label: 'Inclure bilan à vol d’oiseau',
    type: 'toggle',
    defaultValue: true,
  },
];

export function encodeTraceGisementXY(
  text: string,
  includeSummary = true,
): { encoded_text: string } {
  if (!text.trim()) return { encoded_text: '' };
  let cumX = 0;
  let cumY = 0;

  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((ln, idx) => {
      const m = ln.match(/^(\d+(?:[.,]\d+)?)\s*°?\s+(\d+(?:[.,]\d+)?)\s*m?(.*)$/i);
      if (!m) return ln;
      const az = parseFloat(m[1].replace(',', '.')) % 360;
      const dist = parseFloat(m[2].replace(',', '.'));
      const rad = (az * Math.PI) / 180;
      const dx = Math.round(dist * Math.sin(rad));
      const dy = Math.round(dist * Math.cos(rad));
      cumX += dx;
      cumY += dy;
      const fmtSign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
      return `V${idx + 1} (${Math.round(az)}° / ${Math.round(dist)} m) → ΔX=${fmtSign(dx)}m, ΔY=${fmtSign(dy)}m | Pos=(${cumX}, ${cumY})`;
    });

  if (includeSummary && lines.length > 0 && (cumX !== 0 || cumY !== 0)) {
    const netDist = Math.round(Math.hypot(cumX, cumY));
    const netAz = Math.round(((Math.atan2(cumX, cumY) * 180) / Math.PI + 360) % 360);
    const retAz = (netAz + 180) % 360;
    lines.push(`Vol d’oiseau : (${cumX} m Est, ${cumY} m Nord) · Cap ${netAz}° · ${netDist} m (Retour ${retAz}°)`);
  }

  return { encoded_text: lines.join('\n') };
}

export function decodeTraceGisementXY(text: string): { decoded_text: string } {
  return {
    decoded_text: text
      .split('\n')
      .filter((l) => !/^Vol d’oiseau\s*:/i.test(l.trim()))
      .map((l) => {
        const m = l.match(/ΔX=([+-]?\d+)m,\s*ΔY=([+-]?\d+)m/i);
        if (!m) return l;
        const dx = parseInt(m[1], 10);
        const dy = parseInt(m[2], 10);
        const dist = Math.round(Math.hypot(dx, dy));
        const az = Math.round(((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360);
        return `${az}° ${dist}m`;
      })
      .join('\n'),
  };
}

export default {
  id: 'trace_gisement_xy',
  name: 'Tracé par gisement & coordonnées XY',
  capability: 'alphanumeric',
  settings: TRACE_GISEMENT_XY_SETTINGS,
  encode: encodeTraceGisementXY,
  decode: decodeTraceGisementXY,
};
