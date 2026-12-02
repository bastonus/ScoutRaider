import type { ModuleSettingField } from '../utils';

/**
 * Itinéraire chronométré (Règle de Naismith / Munter).
 * Entrée ligne par ligne : "distance_km +D_m [Nom d'étape]" (ex. "4.2 +180 Col du Vent").
 */
export const ITINERAIRE_CHRONOMETRE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'startTime',
    label: 'Heure de départ (HH:MM)',
    type: 'text',
    defaultValue: '08:30',
    placeholder: '08:30',
  },
  {
    key: 'walkSpeedKmh',
    label: 'Vitesse horizontale (km/h)',
    type: 'number',
    defaultValue: 4,
    min: 2,
    max: 7,
  },
];

function parseStartMinutes(startTime = '08:30'): number {
  const m = startTime.trim().match(/^(\d{1,2})[:h](\d{2})$/i);
  if (!m) return 8 * 60 + 30;
  return (parseInt(m[1], 10) % 24) * 60 + (parseInt(m[2], 10) % 60);
}

function fmtMinutes(totalMins: number): string {
  const m = Math.round(totalMins) % (24 * 60);
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}h${mm}`;
}

export function encodeItineraireChronometre(
  text: string,
  startTime = '08:30',
  walkSpeedKmh = 4,
): { encoded_text: string } {
  if (!text.trim()) return { encoded_text: '' };
  const speed = Math.max(1.5, walkSpeedKmh || 4);
  let curMin = parseStartMinutes(startTime);
  let totalKm = 0;
  let totalDPlus = 0;
  let totalWalkMin = 0;

  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((ln, idx) => {
      const m = ln.match(/^(\d+(?:[.,]\d+)?)\s*(?:km)?(?:\s*\+?(\d+)\s*m?)?(.*)$/i);
      if (!m) return ln;
      const km = parseFloat(m[1].replace(',', '.'));
      const dPlus = m[2] ? parseInt(m[2], 10) : 0;
      const label = m[3].trim() || `Tronçon ${idx + 1}`;
      // Règle de Naismith : temps plat (km / speed) + 1h par 600 m de D+
      const segMins = Math.max(1, Math.round((km / speed + dPlus / 600) * 60));
      const depStr = fmtMinutes(curMin);
      curMin += segMins;
      const arrStr = fmtMinutes(curMin);
      totalKm += km;
      totalDPlus += dPlus;
      totalWalkMin += segMins;
      return `${depStr}→${arrStr} (+${segMins} min) | ${km.toFixed(1)} km · D+ ${dPlus} m | ${label}`;
    });

  if (totalKm > 0) {
    lines.push(
      `Bilan : ${totalKm.toFixed(1)} km · D+ ${totalDPlus} m · Durée ${Math.floor(totalWalkMin / 60)}h${String(totalWalkMin % 60).padStart(2, '0')} · Arrivée ${fmtMinutes(curMin)}`,
    );
  }
  return { encoded_text: lines.join('\n') };
}

export function decodeItineraireChronometre(text: string): { decoded_text: string } {
  return {
    decoded_text: text
      .split('\n')
      .filter((l) => !/^Bilan\s*:/i.test(l.trim()))
      .map((l) => {
        const m = l.match(/\|\s*(\d+(?:[.,]\d+)?)\s*km\s*·\s*D\+\s*(\d+)\s*m\s*\|\s*(.*)$/i);
        if (!m) return l;
        return `${m[1]} +${m[2]} ${m[3].trim()}`;
      })
      .join('\n'),
  };
}

export default {
  id: 'itineraire_chronometre',
  name: 'Itinéraire chronométré (Naismith)',
  capability: 'alphanumeric',
  settings: ITINERAIRE_CHRONOMETRE_SETTINGS,
  encode: encodeItineraireChronometre,
  decode: decodeItineraireChronometre,
};
