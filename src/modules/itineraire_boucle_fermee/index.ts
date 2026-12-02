/**
 * Itinéraire en boucle fermée — Cheminement aveugle et calcul d'écart de fermeture vectorielle.
 */
import type { ModuleSettingField } from '../utils';

export const ITINERAIRE_BOUCLE_FERMEE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Boucle & écart vectoriel SVG' },
      { value: 'text', label: 'Bilan de fermeture (texte)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les vecteurs et le cap de fermeture',
    type: 'toggle',
    defaultValue: true,
  },
];

interface LoopLeg {
  azDeg: number;
  distM: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function normAngle(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function parseLoopLegs(input: string): LoopLeg[] {
  const chunks = input
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const legs: LoopLeg[] = [];
  let cx = 0;
  let cy = 0;

  for (const raw of chunks) {
    const m = raw.match(
      /^(-?\d+(?:[.,]\d+)?)\s*°?\s*(?:[,;/\s@]+)\s*(\d+(?:[.,]\d+)?)\s*(m|km)?$/i,
    );
    if (!m) continue;
    const azDeg = normAngle(parseFloat(m[1].replace(',', '.')));
    let distM = parseFloat(m[2].replace(',', '.'));
    if ((m[3] || '').toLowerCase() === 'km') distM *= 1000;
    if (!Number.isFinite(azDeg) || !Number.isFinite(distM)) continue;
    const rad = (azDeg * Math.PI) / 180;
    const nx = cx + distM * Math.sin(rad);
    const ny = cy + distM * Math.cos(rad);
    legs.push({ azDeg, distM, x0: cx, y0: cy, x1: nx, y1: ny });
    cx = nx;
    cy = ny;
  }
  return legs;
}

export function encodeItineraireBoucleFermee(text: string): { encoded_text: string } {
  const legs = parseLoopLegs(text);
  if (legs.length === 0) return { encoded_text: text.trim() };
  const last = legs[legs.length - 1];
  const perimeter = legs.reduce((s, l) => s + l.distM, 0);
  const gapDist = Math.hypot(last.x1, last.y1);
  const gapPct = perimeter > 0 ? Math.round((gapDist / perimeter) * 1000) / 10 : 0;
  const closeAz = Math.round(normAngle((Math.atan2(-last.x1, -last.y1) * 180) / Math.PI));
  const legsStr = legs
    .map((l) => `${Math.round(l.azDeg)}° ${Math.round(l.distM)}m`)
    .join(' | ');
  const status = gapDist <= 5 ? 'Boucle fermée' : `Écart ${Math.round(gapDist * 10) / 10} m (${gapPct}%) · Retour : ${closeAz}° / ${Math.round(gapDist)}m`;

  return {
    encoded_text: `Boucle ${legs.length} seg (${Math.round(perimeter)} m) · ${status} ← ${legsStr}`,
  };
}

export function decodeItineraireBoucleFermee(encoded: string): { decoded_text: string } {
  const arrowIdx = encoded.indexOf('←');
  if (arrowIdx >= 0) {
    return {
      decoded_text: encoded
        .slice(arrowIdx + 1)
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean)
        .join(' ; '),
    };
  }
  return { decoded_text: encoded };
}

export function renderItineraireBoucleFermeeSvg(
  text: string,
  options: { showLabels?: boolean; showSvgLabels?: boolean } = {},
): string {
  const legs = parseLoopLegs(text);
  const showLabels = options.showLabels ?? options.showSvgLabels ?? true;
  const w = 340;
  const h = 210;

  if (legs.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="8" fill="none" stroke="currentColor" stroke-opacity="0.25"/><text x="${w / 2}" y="${h / 2}" text-anchor="middle" font-size="11" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.75">Ex: 0° 250m ; 90° 250m ; 180° 250m ; 265° 240m</text></svg>`;
  }

  const pts = [{ x: 0, y: 0 }, ...legs.map((l) => ({ x: l.x1, y: l.y1 }))];
  let minX = Math.min(...pts.map((p) => p.x));
  let maxX = Math.max(...pts.map((p) => p.x));
  let minY = Math.min(...pts.map((p) => p.y));
  let maxY = Math.max(...pts.map((p) => p.y));
  const spanX = Math.max(80, maxX - minX);
  const spanY = Math.max(80, maxY - minY);
  const pad = 0.24;
  minX -= spanX * pad;
  maxX += spanX * pad;
  minY -= spanY * pad;
  maxY += spanY * pad;

  const scale = Math.min((w - 48) / (maxX - minX), (h - 48) / (maxY - minY));
  const ox = (w - (maxX - minX) * scale) / 2;
  const oy = (h - (maxY - minY) * scale) / 2;
  const mapPt = (p: { x: number; y: number }) => ({
    sx: ox + (p.x - minX) * scale,
    sy: h - (oy + (p.y - minY) * scale),
  });

  const mapped = pts.map(mapPt);
  const start = mapped[0];
  const end = mapped[mapped.length - 1];
  const last = legs[legs.length - 1];
  const gapDist = Math.hypot(last.x1, last.y1);
  const closeAz = Math.round(normAngle((Math.atan2(-last.x1, -last.y1) * 180) / Math.PI));

  const parts: string[] = [
    `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="8" fill="currentColor" fill-opacity="0.03" stroke="currentColor" stroke-opacity="0.22"/>`,
    `<text x="${w - 18}" y="20" text-anchor="middle" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.65">N↑</text>`,
  ];

  legs.forEach((l, idx) => {
    const pA = mapped[idx];
    const pB = mapped[idx + 1];
    parts.push(
      `<line x1="${pA.sx.toFixed(1)}" y1="${pA.sy.toFixed(1)}" x2="${pB.sx.toFixed(1)}" y2="${pB.sy.toFixed(1)}" stroke="#4338CA" stroke-width="2" stroke-linecap="round"/>`,
      `<circle cx="${pB.sx.toFixed(1)}" cy="${pB.sy.toFixed(1)}" r="3.2" fill="#4338CA"/>`,
    );
    if (showLabels) {
      parts.push(
        `<text x="${((pA.sx + pB.sx) / 2 + 4).toFixed(1)}" y="${((pA.sy + pB.sy) / 2 - 4).toFixed(1)}" font-size="8.5" font-weight="600" font-family="ui-monospace, monospace" fill="#4338CA">${Math.round(l.azDeg)}°/${Math.round(l.distM)}m</text>`,
      );
    }
  });

  if (gapDist > 1) {
    parts.push(
      `<line x1="${end.sx.toFixed(1)}" y1="${end.sy.toFixed(1)}" x2="${start.sx.toFixed(1)}" y2="${start.sy.toFixed(1)}" stroke="#D97706" stroke-width="1.8" stroke-dasharray="4 3"/>`,
    );
    if (showLabels) {
      parts.push(
        `<text x="${((end.sx + start.sx) / 2).toFixed(1)}" y="${((end.sy + start.sy) / 2 + 12).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="700" font-family="ui-monospace, monospace" fill="#D97706">Retour ${closeAz}° (${Math.round(gapDist)}m)</text>`,
      );
    }
  }

  parts.push(
    `<circle cx="${start.sx.toFixed(1)}" cy="${start.sy.toFixed(1)}" r="4.8" fill="#16A34A" stroke="#FFFFFF" stroke-width="1.4"/>`,
    `<circle cx="${end.sx.toFixed(1)}" cy="${end.sy.toFixed(1)}" r="4.5" fill="#DC2626" stroke="#FFFFFF" stroke-width="1.4"/>`,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="inline-block overflow-visible" role="img" aria-label="Boucle fermée">${parts.join('')}</svg>`;
}

export default {
  id: 'itineraire_boucle_fermee',
  name: 'Itinéraire en boucle fermée',
  capability: 'map_path',
  settings: ITINERAIRE_BOUCLE_FERMEE_SETTINGS,
  encode: encodeItineraireBoucleFermee,
  decode: decodeItineraireBoucleFermee,
  renderSvg: renderItineraireBoucleFermeeSvg,
  transform: (text: string) => encodeItineraireBoucleFermee(text).encoded_text,
};
