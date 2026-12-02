/**
 * Carte anamorphosée (schéma topologique) — Quantification octilinéaire type plan de métro.
 */
import type { ModuleSettingField } from '../utils';

export const CARTE_ANAMORPHOSEE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Plan topologique SVG' },
      { value: 'text', label: 'Graphe octilinéaire (texte)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les noms des stations / carrefours',
    type: 'toggle',
    defaultValue: true,
  },
];

interface TopoEdge {
  from: string;
  to: string;
  rawAz: number;
  octAz: number;
  distLabel: string;
}

const COMPASS_8: Record<number, string> = {
  0: 'N',
  45: 'NE',
  90: 'E',
  135: 'SE',
  180: 'S',
  225: 'SO',
  270: 'O',
  315: 'NO',
};

function snapOctilinear(deg: number): number {
  const norm = ((deg % 360) + 360) % 360;
  return (Math.round(norm / 45) * 45) % 360;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function parseTopoEdges(input: string): TopoEdge[] {
  const chunks = input
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const edges: TopoEdge[] = [];

  chunks.forEach((raw, idx) => {
    const m = raw.match(
      /^(.+?)\s*--+\s*(-?\d+(?:[.,]\d+)?)\s*°(?:\s+([^->]+?))?\s*--+>\s*(.+)$/,
    );
    if (m) {
      const rawAz = ((parseFloat(m[2].replace(',', '.')) % 360) + 360) % 360;
      edges.push({
        from: m[1].trim(),
        to: m[4].trim(),
        rawAz,
        octAz: snapOctilinear(rawAz),
        distLabel: (m[3] || '').trim(),
      });
      return;
    }
    const vm = raw.match(/^(-?\d+(?:[.,]\d+)?)\s*°?\s*(?:[,;/\s]+)\s*(\d+(?:[.,]\d+)?\s*(?:m|km)?)$/i);
    if (vm) {
      const rawAz = ((parseFloat(vm[1].replace(',', '.')) % 360) + 360) % 360;
      edges.push({
        from: `P${idx}`,
        to: `P${idx + 1}`,
        rawAz,
        octAz: snapOctilinear(rawAz),
        distLabel: vm[2].trim(),
      });
    }
  });
  return edges;
}

export function encodeCarteAnamorphosee(text: string): { encoded_text: string } {
  const edges = parseTopoEdges(text);
  if (edges.length === 0) return { encoded_text: text.trim() };

  return {
    encoded_text: edges
      .map((e) => {
        const dir = COMPASS_8[e.octAz] ?? `${e.octAz}°`;
        const extra = e.distLabel ? ` (${e.distLabel})` : '';
        return `${e.from} ==[${dir} ${e.octAz}°${extra}]==> ${e.to}`;
      })
      .join(' ; '),
  };
}

export function decodeCarteAnamorphosee(encoded: string): { decoded_text: string } {
  const parts = encoded
    .split(/\s*;\s*/)
    .map((seg) => {
      const m = seg.match(
        /^(.+?)\s*==\[[A-Z]{1,2}\s+(\d+)°(?:\s*\(([^)]+)\))?\]==>\s*(.+)$/,
      );
      if (!m) return seg;
      const dist = m[3] ? ` ${m[3]}` : '';
      return `${m[1].trim()} --${m[2]}°${dist}--> ${m[4].trim()}`;
    })
    .filter(Boolean);
  return { decoded_text: parts.join(' ; ') || encoded };
}

export function renderCarteAnamorphoseeSvg(
  text: string,
  options: { showLabels?: boolean; showSvgLabels?: boolean } = {},
): string {
  const showLabels = options.showLabels ?? options.showSvgLabels ?? true;
  const edges = parseTopoEdges(text);
  const w = 340;
  const h = 210;

  if (edges.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="8" fill="none" stroke="currentColor" stroke-opacity="0.25"/><text x="${w / 2}" y="${h / 2}" text-anchor="middle" font-size="10.5" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.75">Ex: Départ --35° 400m--&gt; Croix</text></svg>`;
  }

  // Topological unit-length steps along quantized octilinear angles
  const nodeCoords = new Map<string, { x: number; y: number }>();
  nodeCoords.set(edges[0].from, { x: 0, y: 0 });
  for (const e of edges) {
    const start = nodeCoords.get(e.from) ?? { x: 0, y: 0 };
    if (!nodeCoords.has(e.from)) nodeCoords.set(e.from, start);
    const rad = (e.octAz * Math.PI) / 180;
    if (!nodeCoords.has(e.to)) {
      nodeCoords.set(e.to, {
        x: start.x + Math.sin(rad),
        y: start.y + Math.cos(rad),
      });
    }
  }

  const pts = Array.from(nodeCoords.values());
  let minX = Math.min(...pts.map((p) => p.x));
  let maxX = Math.max(...pts.map((p) => p.x));
  let minY = Math.min(...pts.map((p) => p.y));
  let maxY = Math.max(...pts.map((p) => p.y));
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const pad = 0.28;
  minX -= spanX * pad;
  maxX += spanX * pad;
  minY -= spanY * pad;
  maxY += spanY * pad;

  const scale = Math.min((w - 56) / (maxX - minX), (h - 48) / (maxY - minY));
  const ox = (w - (maxX - minX) * scale) / 2;
  const oy = (h - (maxY - minY) * scale) / 2;
  const mapPt = (p: { x: number; y: number }) => ({
    sx: ox + (p.x - minX) * scale,
    sy: h - (oy + (p.y - minY) * scale),
  });

  const parts: string[] = [
    `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="8" fill="currentColor" fill-opacity="0.03" stroke="currentColor" stroke-opacity="0.22"/>`,
  ];

  for (const e of edges) {
    const a = mapPt(nodeCoords.get(e.from)!);
    const b = mapPt(nodeCoords.get(e.to)!);
    parts.push(
      `<line x1="${a.sx.toFixed(1)}" y1="${a.sy.toFixed(1)}" x2="${b.sx.toFixed(1)}" y2="${b.sy.toFixed(1)}" stroke="#E11D48" stroke-width="3.6" stroke-linecap="round"/>`,
    );
  }

  Array.from(nodeCoords.entries()).forEach(([label, pos], idx) => {
    const p = mapPt(pos);
    parts.push(
      `<circle cx="${p.sx.toFixed(1)}" cy="${p.sy.toFixed(1)}" r="5" fill="#FFFFFF" stroke="#E11D48" stroke-width="2.4"/>`,
    );
    if (showLabels) {
      parts.push(
        `<text x="${(p.sx + 7).toFixed(1)}" y="${(p.sy + (idx % 2 === 0 ? -7 : 12)).toFixed(1)}" font-size="9" font-weight="700" font-family="sans-serif" fill="currentColor">${escapeXml(label)}</text>`,
      );
    }
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="inline-block overflow-visible" role="img" aria-label="Carte anamorphosée">${parts.join('')}</svg>`;
}

export default {
  id: 'carte_anamorphosee',
  name: 'Carte anamorphosée',
  capability: 'map_path',
  settings: CARTE_ANAMORPHOSEE_SETTINGS,
  encode: encodeCarteAnamorphosee,
  decode: decodeCarteAnamorphosee,
  renderSvg: renderCarteAnamorphoseeSvg,
  transform: (text: string) => encodeCarteAnamorphosee(text).encoded_text,
};
