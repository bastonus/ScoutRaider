/**
 * Trilatération — Localisation par intersection de 3 cercles de distance (x, y, r).
 * Format accepté : "Nom (X, Y) : R" ou "X,Y:R" séparés par ';' ou retour à la ligne.
 */
import type { ModuleSettingField } from '../utils';

export const TRILATERATION_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Cercles vectoriels SVG' },
      { value: 'text', label: 'Position calculée (texte)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les amers et rayons',
    type: 'toggle',
    defaultValue: true,
  },
];

interface CircleAnchor {
  label: string;
  x: number;
  y: number;
  r: number;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function parseAnchors(input: string): CircleAnchor[] {
  const chunks = input
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: CircleAnchor[] = [];
  for (let i = 0; i < chunks.length; i++) {
    const m = chunks[i].match(
      /^(.*?)\(?(-?\d+(?:[.,]\d+)?)\s*[,;]\s*(-?\d+(?:[.,]\d+)?)\)?\s*[:=@]\s*(?:d\s*=\s*)?(\d+(?:[.,]\d+)?)\s*m?$/i,
    );
    if (!m) continue;
    const label = m[1].replace(/[:@\-\s]+$/g, '').trim() || `Amer ${i + 1}`;
    const x = parseFloat(m[2].replace(',', '.'));
    const y = parseFloat(m[3].replace(',', '.'));
    const r = parseFloat(m[4].replace(',', '.'));
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(r) && r > 0) {
      out.push({ label, x, y, r });
    }
  }
  return out;
}

function solveTrilateration3(anchors: CircleAnchor[]): {
  point: { x: number; y: number } | null;
  residual: number;
} {
  if (anchors.length < 3) return { point: null, residual: 0 };
  const [p1, p2, p3] = anchors;
  const A = 2 * (p2.x - p1.x);
  const B = 2 * (p2.y - p1.y);
  const C = p1.r * p1.r - p2.r * p2.r - p1.x * p1.x + p2.x * p2.x - p1.y * p1.y + p2.y * p2.y;
  const D = 2 * (p3.x - p2.x);
  const E = 2 * (p3.y - p2.y);
  const F = p2.r * p2.r - p3.r * p3.r - p2.x * p2.x + p3.x * p3.x - p2.y * p2.y + p3.y * p3.y;
  const det = A * E - B * D;
  if (Math.abs(det) < 1e-6) return { point: null, residual: 0 };
  const x = (C * E - F * B) / det;
  const y = (A * F - C * D) / det;
  const residual = Math.max(
    ...anchors.map((a) => Math.abs(Math.hypot(x - a.x, y - a.y) - a.r)),
  );
  return { point: { x, y }, residual };
}

export function encodeTrilateration(text: string): { encoded_text: string } {
  const anchors = parseAnchors(text);
  if (anchors.length < 3) {
    return {
      encoded_text: `Fournissez 3 amers avec distances : A (0,0) : 500 ; B (800,0) : 500 ; C (400,700) : 400`,
    };
  }
  const solved = solveTrilateration3(anchors);
  if (!solved.point) {
    return { encoded_text: 'Amers alignés : système de trilatération singulier.' };
  }
  const rx = Math.round(solved.point.x * 10) / 10;
  const ry = Math.round(solved.point.y * 10) / 10;
  const res = Math.round(solved.residual * 10) / 10;
  const summary = anchors
    .map((a) => `${a.label} (${Math.round(a.x)}, ${Math.round(a.y)}) : ${Math.round(a.r)}m`)
    .join(' | ');
  return {
    encoded_text: `Position trilatérée : (${rx}, ${ry}) · Écart ±${res} m ← ${summary}`,
  };
}

export function decodeTrilateration(encoded: string): { decoded_text: string } {
  const idx = encoded.indexOf('←');
  if (idx >= 0) {
    return {
      decoded_text: encoded
        .slice(idx + 1)
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean)
        .join(' ; '),
    };
  }
  return { decoded_text: encoded };
}

export function renderTrilaterationSvg(
  text: string,
  options: { showLabels?: boolean; showSvgLabels?: boolean } = {},
): string {
  const anchors = parseAnchors(text);
  const showLabels = options.showLabels ?? options.showSvgLabels ?? true;
  const solved = solveTrilateration3(anchors);
  const w = 340;
  const h = 210;

  if (anchors.length < 3 || !solved.point) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="8" fill="none" stroke="currentColor" stroke-opacity="0.25"/><text x="${w / 2}" y="${h / 2}" text-anchor="middle" font-size="11" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.75">Fournissez 3 cercles : X,Y:distance</text></svg>`;
  }

  const minX = Math.min(...anchors.map((a) => a.x - a.r), solved.point.x);
  const maxX = Math.max(...anchors.map((a) => a.x + a.r), solved.point.x);
  const minY = Math.min(...anchors.map((a) => a.y - a.r), solved.point.y);
  const maxY = Math.max(...anchors.map((a) => a.y + a.r), solved.point.y);
  const scale = Math.min((w - 36) / Math.max(1, maxX - minX), (h - 36) / Math.max(1, maxY - minY));
  const ox = (w - (maxX - minX) * scale) / 2;
  const oy = (h - (maxY - minY) * scale) / 2;
  const mapPt = (x: number, y: number) => ({
    sx: ox + (x - minX) * scale,
    sy: h - (oy + (y - minY) * scale),
  });

  const target = mapPt(solved.point.x, solved.point.y);
  const colors = ['#0F766E', '#0369A1', '#7C3AED'];
  const parts: string[] = [
    `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="8" fill="currentColor" fill-opacity="0.03" stroke="currentColor" stroke-opacity="0.22"/>`,
  ];

  anchors.slice(0, 3).forEach((a, i) => {
    const p = mapPt(a.x, a.y);
    const sr = a.r * scale;
    const col = colors[i % colors.length];
    parts.push(
      `<circle cx="${p.sx.toFixed(1)}" cy="${p.sy.toFixed(1)}" r="${sr.toFixed(1)}" fill="${col}" fill-opacity="0.06" stroke="${col}" stroke-width="1.35" stroke-dasharray="4 2.5"/>`,
      `<circle cx="${p.sx.toFixed(1)}" cy="${p.sy.toFixed(1)}" r="3.5" fill="${col}"/>`,
    );
    if (showLabels) {
      parts.push(
        `<text x="${(p.sx + 5).toFixed(1)}" y="${(p.sy - 4).toFixed(1)}" font-size="9" font-weight="600" font-family="ui-monospace, monospace" fill="${col}">${escapeXml(a.label)} (${Math.round(a.r)}m)</text>`,
      );
    }
  });

  parts.push(
    `<circle cx="${target.sx.toFixed(1)}" cy="${target.sy.toFixed(1)}" r="5" fill="#DC2626" stroke="#FFFFFF" stroke-width="1.5"/>`,
  );
  if (showLabels) {
    parts.push(
      `<text x="${(target.sx + 8).toFixed(1)}" y="${(target.sy + 3).toFixed(1)}" font-size="10" font-weight="700" font-family="ui-monospace, monospace" fill="#DC2626">(${Math.round(solved.point.x)}, ${Math.round(solved.point.y)})</text>`,
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="inline-block overflow-visible" role="img" aria-label="Trilatération sur 3 amers">${parts.join('')}</svg>`;
}

export default {
  id: 'trilateration',
  name: 'Trilatération',
  capability: 'map_path',
  settings: TRILATERATION_SETTINGS,
  encode: encodeTrilateration,
  decode: decodeTrilateration,
  renderSvg: renderTrilaterationSvg,
  transform: (text: string) => encodeTrilateration(text).encoded_text,
};
