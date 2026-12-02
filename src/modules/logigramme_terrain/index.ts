/**
 * Logigramme terrain (contraintes d'exclusion) — Matrice booléenne [✓ / ✗] réversible.
 */
import type { ModuleSettingField } from '../utils';
import { normalizeAlpha } from '../utils';

export const LOGIGRAMME_TERRAIN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Grille logique [✓ / ✗] SVG' },
      { value: 'text', label: 'Matrice booléenne (texte)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les étiquettes des critères',
    type: 'toggle',
    defaultValue: true,
  },
];

interface ConstraintRow {
  label: string;
  checks: Record<string, boolean>;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function parseConstraintRows(input: string): {
  rows: ConstraintRow[];
  cols: string[];
} {
  const chunks = input
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const rows: ConstraintRow[] = [];
  const colSet = new Set<string>();

  for (const chunk of chunks) {
    const m = chunk.match(/^([^:]+):\s*(.+)$/);
    if (!m) continue;
    const label = m[1].trim();
    const pairs = m[2].split(',').map((s) => s.trim()).filter(Boolean);
    const checks: Record<string, boolean> = {};
    let validPairs = 0;
    for (const p of pairs) {
      const kv = p.match(/^([^=]+)=\s*(oui|non|vrai|faux|1|0|ok|ko|✓|✗|x)$/i);
      if (!kv) continue;
      const key = kv[1].trim();
      const val = /^(oui|vrai|1|ok|✓)$/i.test(kv[2].trim());
      colSet.add(key);
      checks[key] = val;
      validPairs++;
    }
    if (validPairs > 0) rows.push({ label, checks });
  }

  return { rows, cols: Array.from(colSet) };
}

function buildMatrixFromInput(text: string): {
  rows: Array<{ label: string; bits: boolean[] }>;
  colHeaders: string[];
  isRuleMode: boolean;
} {
  const parsed = parseConstraintRows(text);
  if (parsed.rows.length > 0 && parsed.cols.length > 0) {
    return {
      rows: parsed.rows.map((r) => ({
        label: r.label,
        bits: parsed.cols.map((c) => Boolean(r.checks[c])),
      })),
      colHeaders: parsed.cols,
      isRuleMode: true,
    };
  }

  const clean = normalizeAlpha(text).replace(/\s+/g, '');
  const cols = ['C1', 'C2', 'C3', 'C4', 'C5'];
  const rows = Array.from(clean)
    .map((ch, idx) => {
      const val = ch.charCodeAt(0) - 64;
      if (val < 1 || val > 26) return null;
      const bits = val
        .toString(2)
        .padStart(5, '0')
        .split('')
        .map((b) => b === '1');
      return { label: `E${idx + 1}`, bits };
    })
    .filter((r): r is { label: string; bits: boolean[] } => Boolean(r));

  return { rows, colHeaders: cols, isRuleMode: false };
}

export function encodeLogigrammeTerrain(text: string): { encoded_text: string } {
  const { rows, colHeaders, isRuleMode } = buildMatrixFromInput(text);
  if (rows.length === 0) return { encoded_text: text.trim() };

  const header = `Point | ${colHeaders.join(' | ')}`;
  const body = rows.map(
    (r) =>
      `${r.label} | ${r.bits.map((b) => (b ? '✓' : '✗')).join(' | ')}`,
  );
  return {
    encoded_text: isRuleMode
      ? [header, ...body].join('\n')
      : rows
          .map((r) => `${r.label}:[${r.bits.map((b) => (b ? '✓' : '✗')).join('')}]`)
          .join(' '),
  };
}

export function decodeLogigrammeTerrain(encoded: string): { decoded_text: string } {
  const lines = encoded.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length >= 2 && lines[0].startsWith('Point |')) {
    const cols = lines[0].split('|').slice(1).map((c) => c.trim());
    const out = lines.slice(1).map((l) => {
      const cells = l.split('|').map((c) => c.trim());
      const name = cells[0];
      const kv = cols.map((c, i) => `${c}=${cells[i + 1] === '✓' ? 'oui' : 'non'}`);
      return `${name} : ${kv.join(', ')}`;
    });
    return { decoded_text: out.join(' ; ') };
  }

  const tokens = Array.from(encoded.matchAll(/E\d+:\[([✓✗]{5})\]/g));
  if (tokens.length > 0) {
    return {
      decoded_text: tokens
        .map((m) => {
          const val = parseInt(
            m[1].replace(/✓/g, '1').replace(/✗/g, '0'),
            2,
          );
          return val >= 1 && val <= 26 ? String.fromCharCode(64 + val) : '';
        })
        .join(''),
    };
  }
  return { decoded_text: encoded };
}

export function renderLogigrammeTerrainSvg(
  text: string,
  options: { showLabels?: boolean; showSvgLabels?: boolean } = {},
): string {
  const showLabels = options.showLabels ?? options.showSvgLabels ?? true;
  const { rows, colHeaders } = buildMatrixFromInput(text);

  if (rows.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 80" width="260" height="80"><rect x="4" y="4" width="252" height="72" rx="8" fill="none" stroke="currentColor" stroke-opacity="0.25"/><text x="130" y="44" text-anchor="middle" font-size="10.5" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.75">Ex: Nord : eau=oui, pont=non</text></svg>`;
  }

  const labelW = 72;
  const cellW = 46;
  const rowH = 24;
  const headH = showLabels ? 26 : 10;
  const w = labelW + colHeaders.length * cellW + 12;
  const h = headH + rows.length * rowH + 10;

  const parts: string[] = [
    `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="8" fill="currentColor" fill-opacity="0.03" stroke="currentColor" stroke-opacity="0.22"/>`,
  ];

  if (showLabels) {
    colHeaders.forEach((col, cIdx) => {
      const cx = labelW + cIdx * cellW + cellW / 2;
      parts.push(
        `<text x="${cx}" y="17" text-anchor="middle" font-size="9" font-weight="700" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.8">${escapeXml(col.slice(0, 7))}</text>`,
      );
    });
  }

  rows.forEach((row, rIdx) => {
    const ry = headH + rIdx * rowH;
    parts.push(
      `<text x="10" y="${ry + 15.5}" font-size="9.5" font-weight="700" font-family="sans-serif" fill="currentColor">${escapeXml(row.label.slice(0, 10))}</text>`,
    );
    row.bits.forEach((b, cIdx) => {
      const cx = labelW + cIdx * cellW;
      parts.push(
        `<rect x="${cx + 2}" y="${ry + 2}" width="${cellW - 4}" height="${rowH - 4}" rx="4" fill="${b ? '#16A34A' : '#DC2626'}" fill-opacity="${b ? '0.18' : '0.10'}" stroke="${b ? '#16A34A' : '#DC2626'}" stroke-opacity="0.4"/>`,
        `<text x="${cx + cellW / 2}" y="${ry + 15.5}" text-anchor="middle" font-size="11" font-weight="700" font-family="ui-monospace, monospace" fill="${b ? '#16A34A' : '#DC2626'}">${b ? '✓' : '✗'}</text>`,
      );
    });
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="inline-block overflow-visible" role="img" aria-label="Logigramme terrain">${parts.join('')}</svg>`;
}

export default {
  id: 'logigramme_terrain',
  name: 'Logigramme terrain',
  capability: 'alphanumeric',
  settings: LOGIGRAMME_TERRAIN_SETTINGS,
  encode: encodeLogigrammeTerrain,
  decode: decodeLogigrammeTerrain,
  renderSvg: renderLogigrammeTerrainSvg,
  transform: (text: string) => encodeLogigrammeTerrain(text).encoded_text,
};
