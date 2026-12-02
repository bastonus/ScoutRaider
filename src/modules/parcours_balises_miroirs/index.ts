/**
 * Parcours à balises miroirs — Symétries axiale/centrale sur vecteurs d'orientation.
 */
import type { ModuleSettingField } from '../utils';

export const PARCOURS_BALISES_MIROIRS_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Tracé réel & miroir SVG' },
      { value: 'text', label: 'Vecteurs miroirs (texte)' },
    ],
  },
  {
    key: 'mirrorAxis',
    label: 'Type de symétrie miroir',
    type: 'select',
    defaultValue: 'ns_mirror',
    options: [
      { value: 'ns_mirror', label: 'Miroir axe Nord–Sud (Est ↔ Ouest : 360° − az)' },
      { value: 'eo_mirror', label: 'Miroir axe Est–Ouest (Nord ↔ Sud : 180° − az)' },
      { value: 'central_180', label: 'Symétrie centrale (+180°)' },
      { value: 'reverse_order', label: 'Chemin retour (ordre inversé +180°)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les caps miroirs sur le tracé',
    type: 'toggle',
    defaultValue: true,
  },
];

type MirrorAxis = 'ns_mirror' | 'eo_mirror' | 'central_180' | 'reverse_order';

interface Leg {
  azDeg: number;
  distM: number;
}

function normAngle(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function parseLegs(input: string): Leg[] {
  const chunks = input
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const legs: Leg[] = [];
  for (const raw of chunks) {
    const m = raw.match(
      /^(-?\d+(?:[.,]\d+)?)\s*°?\s*(?:[,;/\s@]+)\s*(\d+(?:[.,]\d+)?)\s*(m|km)?$/i,
    );
    if (!m) continue;
    const azDeg = normAngle(parseFloat(m[1].replace(',', '.')));
    let distM = parseFloat(m[2].replace(',', '.'));
    if ((m[3] || '').toLowerCase() === 'km') distM *= 1000;
    if (Number.isFinite(azDeg) && Number.isFinite(distM)) {
      legs.push({ azDeg, distM });
    }
  }
  return legs;
}

function mirrorLegs(legs: Leg[], axis: MirrorAxis): Leg[] {
  const transformed = legs.map((l) => {
    let az = l.azDeg;
    if (axis === 'ns_mirror') az = normAngle(360 - l.azDeg);
    else if (axis === 'eo_mirror') az = normAngle(180 - l.azDeg);
    else az = normAngle(l.azDeg + 180);
    return { azDeg: az, distM: l.distM };
  });
  return axis === 'reverse_order' ? transformed.reverse() : transformed;
}

export function encodeParcoursBalisesMiroirs(
  text: string,
  options: { mirrorAxis?: MirrorAxis } = {},
): { encoded_text: string } {
  const axis: MirrorAxis = options.mirrorAxis ?? 'ns_mirror';
  const legs = parseLegs(text);
  if (legs.length === 0) return { encoded_text: text.trim() };
  const mirrored = mirrorLegs(legs, axis);
  return {
    encoded_text: mirrored
      .map((l) => `${Math.round(l.azDeg)}° ${Math.round(l.distM)}m`)
      .join(' ; '),
  };
}

export function decodeParcoursBalisesMiroirs(
  encoded: string,
  options: { mirrorAxis?: MirrorAxis } = {},
): { decoded_text: string } {
  // All 4 mirror transformations are strict mathematical involutions.
  return {
    decoded_text: encodeParcoursBalisesMiroirs(encoded, options).encoded_text,
  };
}

function buildCoords(legs: Leg[]): Array<{ x: number; y: number }> {
  const pts = [{ x: 0, y: 0 }];
  let cx = 0;
  let cy = 0;
  for (const l of legs) {
    const rad = (l.azDeg * Math.PI) / 180;
    cx += l.distM * Math.sin(rad);
    cy += l.distM * Math.cos(rad);
    pts.push({ x: cx, y: cy });
  }
  return pts;
}

export function renderParcoursBalisesMiroirsSvg(
  text: string,
  options: { mirrorAxis?: MirrorAxis; showLabels?: boolean; showSvgLabels?: boolean } = {},
): string {
  const axis: MirrorAxis = options.mirrorAxis ?? 'ns_mirror';
  const legs = parseLegs(text);
  const showLabels = options.showLabels ?? options.showSvgLabels ?? true;
  const w = 340;
  const h = 210;

  if (legs.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="8" fill="none" stroke="currentColor" stroke-opacity="0.25"/><text x="${w / 2}" y="${h / 2}" text-anchor="middle" font-size="11" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.75">Ex: 40° 200m ; 90° 150m ; 150° 180m</text></svg>`;
  }

  const mirrored = mirrorLegs(legs, axis);
  const origPts = buildCoords(legs);
  const mirPts = buildCoords(mirrored);
  const all = [...origPts, ...mirPts];

  let minX = Math.min(...all.map((p) => p.x));
  let maxX = Math.max(...all.map((p) => p.x));
  let minY = Math.min(...all.map((p) => p.y));
  let maxY = Math.max(...all.map((p) => p.y));
  const spanX = Math.max(100, maxX - minX);
  const spanY = Math.max(100, maxY - minY);
  const pad = 0.22;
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

  const oMapped = origPts.map(mapPt);
  const mMapped = mirPts.map(mapPt);
  const oPoly = oMapped.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ');
  const mPoly = mMapped.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ');
  const origin = oMapped[0];

  const parts: string[] = [
    `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="8" fill="currentColor" fill-opacity="0.03" stroke="currentColor" stroke-opacity="0.22"/>`,
    `<line x1="${origin.sx.toFixed(1)}" y1="10" x2="${origin.sx.toFixed(1)}" y2="${h - 10}" stroke="currentColor" stroke-opacity="0.16" stroke-dasharray="2 3"/>`,
    `<line x1="10" y1="${origin.sy.toFixed(1)}" x2="${w - 10}" y2="${origin.sy.toFixed(1)}" stroke="currentColor" stroke-opacity="0.16" stroke-dasharray="2 3"/>`,
    `<polyline points="${oPoly}" fill="none" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.6"/>`,
    `<polyline points="${mPoly}" fill="none" stroke="#9333EA" stroke-width="2.2" stroke-dasharray="5 2.5"/>`,
    `<circle cx="${origin.sx.toFixed(1)}" cy="${origin.sy.toFixed(1)}" r="4.5" fill="#16A34A" stroke="#FFFFFF" stroke-width="1.3"/>`,
  ];

  mirrored.forEach((l, i) => {
    const pB = mMapped[i + 1];
    parts.push(`<circle cx="${pB.sx.toFixed(1)}" cy="${pB.sy.toFixed(1)}" r="3.4" fill="#9333EA"/>`);
    if (showLabels) {
      parts.push(
        `<text x="${(pB.sx + 5).toFixed(1)}" y="${(pB.sy - 4).toFixed(1)}" font-size="8.5" font-weight="600" font-family="ui-monospace, monospace" fill="#9333EA">${Math.round(l.azDeg)}°</text>`,
      );
    }
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="inline-block overflow-visible" role="img" aria-label="Parcours balises miroirs">${parts.join('')}</svg>`;
}

export default {
  id: 'parcours_balises_miroirs',
  name: 'Parcours à balises miroirs',
  capability: 'map_path',
  settings: PARCOURS_BALISES_MIROIRS_SETTINGS,
  encode: encodeParcoursBalisesMiroirs,
  decode: decodeParcoursBalisesMiroirs,
  renderSvg: renderParcoursBalisesMiroirsSvg,
  transform: (text: string, opts?: { mirrorAxis?: MirrorAxis }) =>
    encodeParcoursBalisesMiroirs(text, opts).encoded_text,
};
