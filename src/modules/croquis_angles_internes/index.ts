/**
 * Croquis par angles internes (polygone ouvert) — Cheminement par déflexions G/D.
 */
import type { ModuleSettingField } from '../utils';

export const CROQUIS_ANGLES_INTERNES_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Polygone vectoriel SVG' },
      { value: 'text', label: 'Tableau caps & coordonnées (texte)' },
    ],
  },
  {
    key: 'offset',
    label: 'Cap initial de départ (°)',
    type: 'number',
    defaultValue: 0,
    min: 0,
    max: 359,
    step: 5,
    hint: 'Orientation initiale du premier segment (0° = haut / Nord relatif)',
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les angles et distances sur le tracé',
    type: 'toggle',
    defaultValue: true,
  },
];

interface RelativeLeg {
  rawDeflection: string;
  deltaDeg: number;
  distM: number;
  absBearing: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function normAngle(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function parseRelativeLegs(input: string, initialHeadingDeg = 0): RelativeLeg[] {
  const chunks = input
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const legs: RelativeLeg[] = [];
  let heading = normAngle(initialHeadingDeg);
  let cx = 0;
  let cy = 0;

  for (const raw of chunks) {
    const m = raw.match(
      /^([DGRL+\-]?)\s*(-?\d+(?:[.,]\d+)?)\s*°?\s*(?:[,;/\s]+)\s*(\d+(?:[.,]\d+)?)\s*(?:m|km)?$/i,
    );
    if (!m) continue;
    const prefix = (m[1] || '').toUpperCase();
    let val = parseFloat(m[2].replace(',', '.'));
    let distM = parseFloat(m[3].replace(',', '.'));
    if (/km$/i.test(raw)) distM *= 1000;
    if (!Number.isFinite(val) || !Number.isFinite(distM)) continue;

    let deltaDeg = val;
    if (prefix === 'G' || prefix === 'L' || prefix === '-') {
      deltaDeg = -Math.abs(val);
    } else if (prefix === 'D' || prefix === 'R' || prefix === '+') {
      deltaDeg = Math.abs(val);
    }

    heading = normAngle(heading + deltaDeg);
    const rad = (heading * Math.PI) / 180;
    const nx = cx + distM * Math.sin(rad);
    const ny = cy + distM * Math.cos(rad);
    const rawDeflection =
      deltaDeg === 0
        ? '0°'
        : deltaDeg > 0
          ? `D${Math.round(deltaDeg * 10) / 10}°`
          : `G${Math.round(Math.abs(deltaDeg) * 10) / 10}°`;

    legs.push({
      rawDeflection,
      deltaDeg,
      distM,
      absBearing: heading,
      x0: cx,
      y0: cy,
      x1: nx,
      y1: ny,
    });
    cx = nx;
    cy = ny;
  }
  return legs;
}

export function encodeCroquisAnglesInternes(
  text: string,
  options: { offset?: number } = {},
): { encoded_text: string } {
  const initial = Number(options.offset ?? 0) || 0;
  const legs = parseRelativeLegs(text, initial);
  if (legs.length === 0) return { encoded_text: text.trim() };

  const last = legs[legs.length - 1];
  const totalDist = Math.round(legs.reduce((s, l) => s + l.distM, 0));
  const birdDist = Math.round(Math.hypot(last.x1, last.y1) * 10) / 10;
  const birdAz = Math.round(normAngle((Math.atan2(last.x1, last.y1) * 180) / Math.PI));
  const summary = legs
    .map(
      (l, i) =>
        `S${i + 1}[${l.rawDeflection}→${Math.round(l.absBearing)}° ${Math.round(l.distM)}m]→(${Math.round(l.x1)},${Math.round(l.y1)})`,
    )
    .join(' | ');
  return {
    encoded_text: `Polygone ${legs.length} seg (${totalDist} m) · Arrivée (${Math.round(last.x1)}, ${Math.round(last.y1)}) · Vol ${birdAz}°/${birdDist}m ← ${summary}`,
  };
}

export function decodeCroquisAnglesInternes(encoded: string): { decoded_text: string } {
  const arrowIdx = encoded.indexOf('←');
  const body = arrowIdx >= 0 ? encoded.slice(arrowIdx + 1) : encoded;
  const matches = Array.from(
    body.matchAll(/\[([^→\]]+)→[^\]]+\s+(\d+(?:[.,]\d+)?)m\]/gi),
  );
  if (matches.length > 0) {
    return {
      decoded_text: matches
        .map((m) => `${m[1].replace('°', '')}° ${m[2]}m`)
        .join(' ; '),
    };
  }
  return { decoded_text: encoded };
}

export function renderCroquisAnglesInternesSvg(
  text: string,
  options: { offset?: number; showLabels?: boolean; showSvgLabels?: boolean } = {},
): string {
  const initial = Number(options.offset ?? 0) || 0;
  const legs = parseRelativeLegs(text, initial);
  const showLabels = options.showLabels ?? options.showSvgLabels ?? true;
  const w = 340;
  const h = 210;

  if (legs.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="8" fill="none" stroke="currentColor" stroke-opacity="0.25"/><text x="${w / 2}" y="${h / 2}" text-anchor="middle" font-size="11" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.75">Ex: 0° 200m ; D90 150m ; G45 120m</text></svg>`;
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
  const poly = mapped.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ');
  const parts: string[] = [
    `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="8" fill="currentColor" fill-opacity="0.03" stroke="currentColor" stroke-opacity="0.22"/>`,
    `<text x="${w - 22}" y="20" text-anchor="middle" font-size="9" font-weight="700" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.6">Ref ${Math.round(initial)}°↑</text>`,
    `<line x1="${mapped[0].sx.toFixed(1)}" y1="${mapped[0].sy.toFixed(1)}" x2="${mapped[mapped.length - 1].sx.toFixed(1)}" y2="${mapped[mapped.length - 1].sy.toFixed(1)}" stroke="currentColor" stroke-opacity="0.3" stroke-dasharray="3 3"/>`,
    `<polyline points="${poly}" fill="none" stroke="#0F766E" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  ];

  legs.forEach((l, idx) => {
    const pA = mapped[idx];
    const pB = mapped[idx + 1];
    parts.push(
      `<circle cx="${pB.sx.toFixed(1)}" cy="${pB.sy.toFixed(1)}" r="3.4" fill="#0F766E"/>`,
    );
    if (showLabels) {
      const mx = (pA.sx + pB.sx) / 2;
      const my = (pA.sy + pB.sy) / 2;
      parts.push(
        `<text x="${(mx + 4).toFixed(1)}" y="${(my - 4).toFixed(1)}" font-size="8.5" font-weight="600" font-family="ui-monospace, monospace" fill="#0F766E">${l.rawDeflection} · ${Math.round(l.distM)}m</text>`,
      );
    }
  });

  parts.push(
    `<circle cx="${mapped[0].sx.toFixed(1)}" cy="${mapped[0].sy.toFixed(1)}" r="4.5" fill="#16A34A" stroke="#FFFFFF" stroke-width="1.3"/>`,
    `<circle cx="${mapped[mapped.length - 1].sx.toFixed(1)}" cy="${mapped[mapped.length - 1].sy.toFixed(1)}" r="4.8" fill="#DC2626" stroke="#FFFFFF" stroke-width="1.3"/>`,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="inline-block overflow-visible" role="img" aria-label="Croquis par angles internes">${parts.join('')}</svg>`;
}

export default {
  id: 'croquis_angles_internes',
  name: 'Croquis par angles internes',
  capability: 'map_path',
  settings: CROQUIS_ANGLES_INTERNES_SETTINGS,
  encode: encodeCroquisAnglesInternes,
  decode: decodeCroquisAnglesInternes,
  renderSvg: renderCroquisAnglesInternesSvg,
  transform: (text: string, opts?: { offset?: number }) =>
    encodeCroquisAnglesInternes(text, opts).encoded_text,
};
