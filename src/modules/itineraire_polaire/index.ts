/**
 * Itinéraire polaire — Conversion bidirectionnelle (X, Y) ↔ (r m, θ° Nord).
 */
import type { ModuleSettingField } from '../utils';

export const ITINERAIRE_POLAIRE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Diagramme polaire SVG' },
      { value: 'text', label: 'Couples polaires (r, θ°)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les valeurs (r, θ°) sur le radar',
    type: 'toggle',
    defaultValue: true,
  },
];

interface PolarPoint {
  x: number;
  y: number;
  r: number;
  thetaDeg: number;
}

function parsePoints(input: string): PolarPoint[] {
  const chunks = input.split(/[;\n]+/).map((s) => s.trim()).filter(Boolean);
  const pts: PolarPoint[] = [];
  for (const c of chunks) {
    const pm = c.match(/^\(?(\d+(?:[.,]\d+)?)\s*m?\s*,\s*(-?\d+(?:[.,]\d+)?)\s*°\)?$/i);
    if (pm) {
      const r = parseFloat(pm[1].replace(',', '.'));
      const thetaDeg = ((parseFloat(pm[2].replace(',', '.')) % 360) + 360) % 360;
      const rad = (thetaDeg * Math.PI) / 180;
      pts.push({
        x: Math.round(r * Math.sin(rad) * 10) / 10,
        y: Math.round(r * Math.cos(rad) * 10) / 10,
        r,
        thetaDeg,
      });
      continue;
    }
    const cm = c.match(/^\(?(-?\d+(?:[.,]\d+)?)\s*[,; ]\s*(-?\d+(?:[.,]\d+)?)\)?$/);
    if (cm) {
      const x = parseFloat(cm[1].replace(',', '.'));
      const y = parseFloat(cm[2].replace(',', '.'));
      const r = Math.round(Math.hypot(x, y) * 10) / 10;
      const thetaDeg = Math.round((((Math.atan2(x, y) * 180) / Math.PI + 360) % 360) * 10) / 10;
      pts.push({ x, y, r, thetaDeg });
    }
  }
  return pts;
}

export function encodeItinerairePolaire(text: string): { encoded_text: string } {
  const pts = parsePoints(text);
  if (pts.length === 0) return { encoded_text: text.trim() };
  return {
    encoded_text: pts
      .map((p, idx) => `P${idx + 1}: (${Math.round(p.r)} m, ${Math.round(p.thetaDeg)}°)`)
      .join(' ; '),
  };
}

export function decodeItinerairePolaire(encoded: string): { decoded_text: string } {
  const matches = Array.from(
    encoded.matchAll(/\((\d+(?:[.,]\d+)?)\s*m\s*,\s*(-?\d+(?:[.,]\d+)?)\s*°\)/gi),
  );
  if (matches.length === 0) return { decoded_text: encoded };
  return {
    decoded_text: matches
      .map((m) => {
        const r = parseFloat(m[1].replace(',', '.'));
        const deg = parseFloat(m[2].replace(',', '.'));
        const rad = (deg * Math.PI) / 180;
        return `${Math.round(r * Math.sin(rad))}, ${Math.round(r * Math.cos(rad))}`;
      })
      .join(' ; '),
  };
}

export function renderItinerairePolaireSvg(
  text: string,
  options: { showLabels?: boolean; showSvgLabels?: boolean } = {},
): string {
  const pts = parsePoints(text);
  const showLabels = options.showLabels ?? options.showSvgLabels ?? true;
  const size = 220;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 80;
  const topR = Math.max(100, ...pts.map((p) => p.r));

  const parts: string[] = [
    `<circle cx="${cx}" cy="${cy}" r="${maxR}" fill="currentColor" fill-opacity="0.03" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.2"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${(maxR * 0.5).toFixed(1)}" fill="none" stroke="currentColor" stroke-opacity="0.16" stroke-dasharray="3 3"/>`,
    `<line x1="${cx}" y1="${cy - maxR - 6}" x2="${cx}" y2="${cy + maxR + 6}" stroke="currentColor" stroke-opacity="0.16"/>`,
    `<line x1="${cx - maxR - 6}" y1="${cy}" x2="${cx + maxR + 6}" y2="${cy}" stroke="currentColor" stroke-opacity="0.16"/>`,
    `<text x="${cx}" y="16" text-anchor="middle" font-size="9" font-weight="700" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.7">0° N</text>`,
    `<circle cx="${cx}" cy="${cy}" r="3" fill="currentColor"/>`,
  ];

  pts.forEach((p, idx) => {
    const rad = (p.thetaDeg * Math.PI) / 180;
    const pr = (p.r / topR) * maxR;
    const sx = cx + pr * Math.sin(rad);
    const sy = cy - pr * Math.cos(rad);
    parts.push(
      `<line x1="${cx}" y1="${cy}" x2="${sx.toFixed(1)}" y2="${sy.toFixed(1)}" stroke="#2563EB" stroke-width="1.4" opacity="0.8"/>`,
      `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4" fill="#2563EB"/>`,
    );
    if (showLabels) {
      parts.push(
        `<text x="${(sx + 6).toFixed(1)}" y="${(sy - 4).toFixed(1)}" font-size="8.5" font-weight="600" font-family="ui-monospace, monospace" fill="#2563EB">P${idx + 1} (${Math.round(p.r)}m,${Math.round(p.thetaDeg)}°)</text>`,
      );
    }
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="inline-block overflow-visible" role="img" aria-label="Diagramme polaire">${parts.join('')}</svg>`;
}

export default {
  id: 'itineraire_polaire',
  name: 'Itinéraire polaire',
  capability: 'map_path',
  settings: ITINERAIRE_POLAIRE_SETTINGS,
  encode: encodeItinerairePolaire,
  decode: decodeItinerairePolaire,
  renderSvg: renderItinerairePolaireSvg,
  transform: (text: string) => encodeItinerairePolaire(text).encoded_text,
};
