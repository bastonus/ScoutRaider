/**
 * Triangulation — Intersection de 2 ou 3 relèvements azimutaux depuis amers connus.
 * Format accepté : "Nom (X, Y) @ Azimut°" ou "X,Y@Azimut" séparés par ';' ou retour à la ligne.
 */
import type { ModuleSettingField } from '../utils';

export const TRIANGULATION_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Schéma vectoriel SVG' },
      { value: 'text', label: 'Coordonnées calculées (texte)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les amers et angles sur le schéma',
    type: 'toggle',
    defaultValue: true,
  },
];

interface BearingStation {
  label: string;
  x: number;
  y: number;
  azDeg: number;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function parseStations(input: string): BearingStation[] {
  const chunks = input
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: BearingStation[] = [];

  for (let i = 0; i < chunks.length; i++) {
    const raw = chunks[i];
    const m = raw.match(
      /^(.*?)\(?(-?\d+(?:[.,]\d+)?)\s*[,;]\s*(-?\d+(?:[.,]\d+)?)\)?\s*[@:/]\s*(-?\d+(?:[.,]\d+)?)\s*°?$/,
    );
    if (!m) continue;
    const label = m[1].replace(/[:@\-\s]+$/g, '').trim() || `Amer ${i + 1}`;
    const x = parseFloat(m[2].replace(',', '.'));
    const y = parseFloat(m[3].replace(',', '.'));
    const azDeg = ((parseFloat(m[4].replace(',', '.')) % 360) + 360) % 360;
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(azDeg)) {
      out.push({ label, x, y, azDeg });
    }
  }
  return out;
}

function intersectRays(
  a: BearingStation,
  b: BearingStation,
): { x: number; y: number } | null {
  const ra = (a.azDeg * Math.PI) / 180;
  const rb = (b.azDeg * Math.PI) / 180;
  const dxa = Math.sin(ra);
  const dya = Math.cos(ra);
  const dxb = Math.sin(rb);
  const dyb = Math.cos(rb);
  const det = -dxa * dyb + dya * dxb;
  if (Math.abs(det) < 1e-6) return null;
  const rx = b.x - a.x;
  const ry = b.y - a.y;
  const t = (-rx * dyb + ry * dxb) / det;
  return {
    x: a.x + t * dxa,
    y: a.y + t * dya,
  };
}

function solveTriangulation(stations: BearingStation[]): {
  point: { x: number; y: number } | null;
  intersections: Array<{ x: number; y: number }>;
  hatRadius: number;
} {
  const intersections: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < stations.length; i++) {
    for (let j = i + 1; j < stations.length; j++) {
      const p = intersectRays(stations[i], stations[j]);
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
        intersections.push(p);
      }
    }
  }
  if (intersections.length === 0) {
    return { point: null, intersections: [], hatRadius: 0 };
  }
  const cx = intersections.reduce((s, p) => s + p.x, 0) / intersections.length;
  const cy = intersections.reduce((s, p) => s + p.y, 0) / intersections.length;
  const hatRadius = Math.max(
    0,
    ...intersections.map((p) => Math.hypot(p.x - cx, p.y - cy)),
  );
  return { point: { x: cx, y: cy }, intersections, hatRadius };
}

export function encodeTriangulation(
  text: string,
): { encoded_text: string; point: { x: number; y: number } | null; hatRadius: number } {
  const stations = parseStations(text);
  if (stations.length < 2) {
    return {
      encoded_text: stations.length === 1
        ? `1 amer détecté (${stations[0].label}) — fournissez au moins 2 visées X,Y@Azimut°`
        : text.trim(),
      point: null,
      hatRadius: 0,
    };
  }
  const solved = solveTriangulation(stations);
  if (!solved.point) {
    return {
      encoded_text: 'Visées parallèles : aucune intersection unique trouvée.',
      point: null,
      hatRadius: 0,
    };
  }
  const rx = Math.round(solved.point.x * 10) / 10;
  const ry = Math.round(solved.point.y * 10) / 10;
  const hat = Math.round(solved.hatRadius * 10) / 10;
  const bearingsSummary = stations
    .map((s) => `${s.label} (${Math.round(s.x)}, ${Math.round(s.y)}) @ ${Math.round(s.azDeg)}°`)
    .join(' | ');
  const hatNote = stations.length >= 3 ? ` · Chapeau ±${hat} m` : '';
  return {
    encoded_text: `Position calculée : (${rx}, ${ry})${hatNote} ← ${bearingsSummary}`,
    point: solved.point,
    hatRadius: solved.hatRadius,
  };
}

export function decodeTriangulation(encoded: string): { decoded_text: string } {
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

export function renderTriangulationSvg(
  text: string,
  options: { showLabels?: boolean; showSvgLabels?: boolean } = {},
): string {
  const stations = parseStations(text);
  const showLabels = options.showLabels ?? options.showSvgLabels ?? true;
  const solved = solveTriangulation(stations);
  const w = 340;
  const h = 210;

  if (stations.length < 2 || !solved.point) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="8" fill="none" stroke="currentColor" stroke-opacity="0.25"/><text x="${w / 2}" y="${h / 2}" text-anchor="middle" font-size="11" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.75">Fournissez 2–3 amers : X,Y@Azimut°</text></svg>`;
  }

  const allPts = [...stations.map((s) => ({ x: s.x, y: s.y })), solved.point];
  let minX = Math.min(...allPts.map((p) => p.x));
  let maxX = Math.max(...allPts.map((p) => p.x));
  let minY = Math.min(...allPts.map((p) => p.y));
  let maxY = Math.max(...allPts.map((p) => p.y));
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

  const target = mapPt(solved.point);
  const parts: string[] = [
    `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="8" fill="currentColor" fill-opacity="0.03" stroke="currentColor" stroke-opacity="0.22"/>`,
    `<text x="${w - 18}" y="20" text-anchor="middle" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.65">N↑</text>`,
  ];

  // Rays from stations toward intersection + beyond
  stations.forEach((st) => {
    const p0 = mapPt(st);
    const rad = (st.azDeg * Math.PI) / 180;
    const distToTarget = Math.hypot(solved.point!.x - st.x, solved.point!.y - st.y);
    const rayLen = Math.max(distToTarget * 1.18, spanX * 0.4);
    const pEnd = mapPt({
      x: st.x + Math.sin(rad) * rayLen,
      y: st.y + Math.cos(rad) * rayLen,
    });
    parts.push(
      `<line x1="${p0.sx.toFixed(1)}" y1="${p0.sy.toFixed(1)}" x2="${pEnd.sx.toFixed(1)}" y2="${pEnd.sy.toFixed(1)}" stroke="#0369A1" stroke-width="1.35" stroke-dasharray="4 2.5" opacity="0.8"/>`,
      `<circle cx="${p0.sx.toFixed(1)}" cy="${p0.sy.toFixed(1)}" r="4" fill="currentColor"/>`,
    );
    if (showLabels) {
      parts.push(
        `<text x="${(p0.sx + 6).toFixed(1)}" y="${(p0.sy - 5).toFixed(1)}" font-size="9" font-weight="600" font-family="ui-monospace, monospace" fill="currentColor">${escapeXml(st.label)} (${Math.round(st.azDeg)}°)</text>`,
      );
    }
  });

  // Error triangle ("chapeau") if 3+ intersections
  if (solved.intersections.length >= 3) {
    const triPts = solved.intersections
      .slice(0, 3)
      .map(mapPt)
      .map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`)
      .join(' ');
    parts.push(
      `<polygon points="${triPts}" fill="#D97706" fill-opacity="0.22" stroke="#D97706" stroke-width="1.2"/>`,
    );
  }

  parts.push(
    `<circle cx="${target.sx.toFixed(1)}" cy="${target.sy.toFixed(1)}" r="5" fill="#DC2626" stroke="#FFFFFF" stroke-width="1.5"/>`,
  );
  if (showLabels) {
    const rx = Math.round(solved.point.x);
    const ry = Math.round(solved.point.y);
    parts.push(
      `<text x="${(target.sx + 8).toFixed(1)}" y="${(target.sy + 3).toFixed(1)}" font-size="10" font-weight="700" font-family="ui-monospace, monospace" fill="#DC2626">(${rx}, ${ry})</text>`,
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="inline-block overflow-visible" role="img" aria-label="Triangulation azimutale">${parts.join('')}</svg>`;
}

export default {
  id: 'triangulation',
  name: 'Triangulation',
  capability: 'map_path',
  settings: TRIANGULATION_SETTINGS,
  encode: encodeTriangulation,
  decode: decodeTriangulation,
  renderSvg: renderTriangulationSvg,
  transform: (text: string) => encodeTriangulation(text).encoded_text,
};
