/**
 * Scytale (bâton de Sparte) — Standard v2.1
 * Columnar transposition with configurable faces and optional space preservation.
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export const SCYTALE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'faces',
    label: 'Faces du bâton',
    type: 'number',
    defaultValue: 4,
    min: 2,
    max: 12,
  },
  {
    key: 'preserveSpaces',
    label: 'Conserver les espaces',
    type: 'toggle',
    defaultValue: false,
  },
];

export function encodeScytale(
  text: string,
  faces: number = 4,
  decode: boolean = false,
  preserveSpaces: boolean = false,
): { encoded_text: string; faces: number } {
  const cols = Math.max(2, Math.min(12, Math.floor(faces)));
  const clean = preserveSpaces
    ? normalizeAccents(text).toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim()
    : normalizeAccents(text).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) return { encoded_text: '', faces: cols };

  const rows = Math.ceil(clean.length / cols);

  if (!decode) {
    let out = '';
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const idx = r * cols + c;
        if (idx < clean.length) out += clean[idx];
      }
    }
    return { encoded_text: out, faces: cols };
  }

  const fullCols = clean.length % cols === 0 ? cols : clean.length % cols;
  const grid: string[][] = Array.from({ length: rows }, () => Array(cols).fill(''));
  let cursor = 0;
  for (let c = 0; c < cols; c++) {
    const colRows = c < fullCols ? rows : rows - 1;
    for (let r = 0; r < colRows; r++) {
      grid[r][c] = clean[cursor++] || '';
    }
  }
  let decoded = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c]) decoded += grid[r][c];
    }
  }
  return { encoded_text: decoded, faces: cols };
}

const SCYTALE_DIAGRAM_SAMPLE = 'SCOUTENFORETRDVAUPONT14H';

export function renderScytaleAnnexeDiagramSVG(
  options: { faces?: number; accentColor?: string; strokeColor?: string } = {},
): string {
  const faces = Math.max(2, Math.min(12, Math.floor(options.faces ?? 4)));
  const stroke = options.strokeColor || 'currentColor';
  const accent =
    options.accentColor && options.accentColor !== 'currentColor'
      ? options.accentColor
      : '#92400E';

  const turns = faces === 2 ? 4 : faces <= 5 ? 3 : 2;
  const clearSample = SCYTALE_DIAGRAM_SAMPLE.slice(0, faces * turns);
  const cipherSample = encodeScytale(clearSample, faces, false, false).encoded_text;
  const firstFaceCipher = cipherSample.slice(0, turns);
  const restCipher = cipherSample.slice(turns);

  const parts: string[] = [];

  // Top instructions
  parts.push(
    `<text x="46" y="14" text-anchor="middle" font-size="10" font-weight="600" font-family="var(--font-ui), sans-serif" fill="${stroke}" opacity="0.82">Section (${faces}F)</text>`,
    `<text x="274" y="14" text-anchor="middle" font-size="10" font-weight="600" font-family="var(--font-ui), sans-serif" fill="${stroke}" opacity="0.86">1. Enrouler le ruban et lire le long de chaque face</text>`,
  );

  // Left: cross-section polygon of the baton
  const cxPoly = 46;
  const cyPoly = 64;
  const polyR = 24;
  if (faces === 2) {
    parts.push(
      `<rect x="24" y="50" width="44" height="28" rx="14" fill="${stroke}" fill-opacity="0.06" stroke="${stroke}" stroke-width="1.4"/>`,
      `<line x1="34" y1="50" x2="58" y2="50" stroke="${accent}" stroke-width="2.6" stroke-linecap="round"/>`,
      `<text x="${cxPoly}" y="${cyPoly + 4}" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono), monospace" fill="${accent}">2</text>`,
    );
  } else {
    const startAngle = -Math.PI / 2 - Math.PI / faces;
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < faces; i++) {
      const a = startAngle + (i * 2 * Math.PI) / faces;
      pts.push({
        x: cxPoly + polyR * Math.cos(a),
        y: cyPoly + polyR * Math.sin(a),
      });
    }
    const ptsAttr = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    parts.push(
      `<polygon points="${ptsAttr}" fill="${stroke}" fill-opacity="0.06" stroke="${stroke}" stroke-width="1.4" stroke-linejoin="round"/>`,
      `<line x1="${pts[0].x.toFixed(1)}" y1="${pts[0].y.toFixed(1)}" x2="${pts[1].x.toFixed(1)}" y2="${pts[1].y.toFixed(1)}" stroke="${accent}" stroke-width="2.6" stroke-linecap="round"/>`,
      `<text x="${cxPoly}" y="${cyPoly + 4.5}" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono), monospace" fill="${accent}">${faces}</text>`,
    );
  }
  parts.push(
    `<text x="${cxPoly}" y="104" text-anchor="middle" font-size="9" font-family="var(--font-ui), sans-serif" fill="${stroke}" opacity="0.65">${faces} faces</text>`,
  );

  // Right: baton horizontal barrel & helical wrapped ribbon
  const barrelX = 110;
  const barrelW = 324;
  const yTop = 28;
  const barrelH = 74;
  const yBot = yTop + barrelH;
  const visibleFaces = Math.min(faces, 3);
  const bandH = barrelH / visibleFaces;

  const maxSpan = 286;
  const stepX = Math.min(106, maxSpan / turns);
  const stripW = Math.min(26, stepX * 0.38);
  const slant = Math.min(26, stepX * 0.32);
  const totalHelixW = (turns - 1) * stepX + slant + stripW;
  const helixOffsetX = 138 + (maxSpan - totalHelixW) / 2;

  // Back helical passes (behind the baton)
  for (let t = 0; t < turns - 1; t++) {
    const x0 = helixOffsetX + t * stepX;
    const xNext = helixOffsetX + (t + 1) * stepX;
    const bx0 = x0 + slant;
    const bx1 = bx0 + stripW;
    const tx0 = xNext;
    const tx1 = xNext + stripW;
    parts.push(
      `<polygon points="${bx0.toFixed(1)},${yBot} ${bx1.toFixed(1)},${yBot} ${tx1.toFixed(1)},${yTop} ${tx0.toFixed(1)},${yTop}" fill="${accent}" fill-opacity="0.04" stroke="${accent}" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="3 2.5"/>`,
    );
  }

  // Baton barrel and wooden end caps
  parts.push(
    `<path d="M ${barrelX} ${yTop + 4} L ${barrelX - 10} ${yTop + 8} L ${barrelX - 10} ${yBot - 8} L ${barrelX} ${yBot - 4}" fill="${stroke}" fill-opacity="0.05" stroke="${stroke}" stroke-opacity="0.55" stroke-width="1.3" stroke-linejoin="round"/>`,
    `<rect x="${barrelX}" y="${yTop}" width="${barrelW}" height="${barrelH}" rx="4" fill="${stroke}" fill-opacity="0.035" stroke="${stroke}" stroke-opacity="0.6" stroke-width="1.4"/>`,
    `<path d="M ${barrelX + barrelW} ${yTop + 4} L ${barrelX + barrelW + 10} ${yTop + 8} L ${barrelX + barrelW + 10} ${yBot - 8} L ${barrelX + barrelW} ${yBot - 4}" fill="${stroke}" fill-opacity="0.05" stroke="${stroke}" stroke-opacity="0.55" stroke-width="1.3" stroke-linejoin="round"/>`,
    `<rect x="${barrelX + 1}" y="${yTop + 1}" width="${barrelW - 2}" height="${(bandH - 1).toFixed(1)}" rx="3" fill="${accent}" fill-opacity="0.08"/>`,
  );

  // Horizontal face dividers & left face labels
  for (let f = 0; f < visibleFaces; f++) {
    if (f > 0) {
      const ly = yTop + f * bandH;
      parts.push(
        `<line x1="${barrelX + 2}" y1="${ly.toFixed(1)}" x2="${barrelX + barrelW - 2}" y2="${ly.toFixed(1)}" stroke="${stroke}" stroke-opacity="0.2" stroke-dasharray="4 3"/>`,
      );
    }
    const labelY = yTop + (f + 0.5) * bandH + 3;
    parts.push(
      `<text x="${barrelX + 14}" y="${labelY.toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="700" font-family="var(--font-mono), monospace" fill="${f === 0 ? accent : stroke}" opacity="${f === 0 ? 0.95 : 0.55}">F${f + 1}</text>`,
    );
  }

  // Front helical ribbon passes and wrapped letters
  for (let t = 0; t < turns; t++) {
    const x0 = helixOffsetX + t * stepX;
    const polyPts = `${x0.toFixed(1)},${yTop} ${(x0 + stripW).toFixed(1)},${yTop} ${(x0 + slant + stripW).toFixed(1)},${yBot} ${(x0 + slant).toFixed(1)},${yBot}`;
    parts.push(
      `<polygon points="${polyPts}" fill="${accent}" fill-opacity="0.14" stroke="${accent}" stroke-width="1.4" stroke-linejoin="round"/>`,
    );

    for (let f = 0; f < visibleFaces; f++) {
      const ch = clearSample[t * faces + f];
      if (!ch) continue;
      const frac = (f + 0.5) / visibleFaces;
      const lx = x0 + stripW / 2 + slant * frac;
      const ly = yTop + (f + 0.5) * bandH + 4;
      parts.push(
        `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700" font-family="var(--font-mono), monospace" fill="${f === 0 ? accent : stroke}">${ch}</text>`,
      );
    }
  }

  // Horizontal reading arrow along Face 1
  if (turns >= 2) {
    const arrowY = yTop - 6;
    const ax1 = helixOffsetX + stripW / 2;
    const ax2 = helixOffsetX + (turns - 1) * stepX + stripW / 2;
    parts.push(
      `<line x1="${ax1.toFixed(1)}" y1="${arrowY}" x2="${(ax2 - 4).toFixed(1)}" y2="${arrowY}" stroke="${accent}" stroke-width="1.2" stroke-opacity="0.72"/>`,
      `<polygon points="${ax2.toFixed(1)},${arrowY} ${(ax2 - 5).toFixed(1)},${arrowY - 2.5} ${(ax2 - 5).toFixed(1)},${arrowY + 2.5}" fill="${accent}" opacity="0.82"/>`,
    );
  }

  // Divider between wrapped baton and unrolled strip
  parts.push(
    `<line x1="12" y1="120" x2="448" y2="120" stroke="${stroke}" stroke-opacity="0.14" stroke-dasharray="3 3"/>`,
    `<text x="12" y="138" font-size="10" font-weight="600" font-family="var(--font-ui), sans-serif" fill="${stroke}" opacity="0.86">2. Ruban déroulé (ordre d’écriture · une lettre par face)</text>`,
  );

  // Unrolled strip cells
  const stripX = 12;
  const stripY = 148;
  const stripTotalW = 436;
  const stripH = 28;
  const n = clearSample.length;
  const cellW = stripTotalW / n;

  for (let i = 0; i < n; i++) {
    const cx = stripX + i * cellW;
    const faceIdx = i % faces;
    const isF1 = faceIdx === 0;
    if (isF1) {
      parts.push(
        `<rect x="${cx.toFixed(1)}" y="${stripY}" width="${cellW.toFixed(1)}" height="${stripH}" fill="${accent}" fill-opacity="0.16"/>`,
      );
    }
    if (i > 0) {
      parts.push(
        `<line x1="${cx.toFixed(1)}" y1="${stripY}" x2="${cx.toFixed(1)}" y2="${stripY + stripH}" stroke="${isF1 ? accent : stroke}" stroke-opacity="${isF1 ? 0.55 : 0.18}" stroke-width="${isF1 ? 1.2 : 1}"/>`,
      );
    }
    parts.push(
      `<text x="${(cx + cellW / 2).toFixed(1)}" y="${stripY + 18}" text-anchor="middle" font-size="${n > 18 ? 9.5 : 11}" font-weight="700" font-family="var(--font-mono), monospace" fill="${isF1 ? accent : stroke}">${clearSample[i]}</text>`,
    );
    if (n <= 16 || isF1) {
      parts.push(
        `<text x="${(cx + cellW / 2).toFixed(1)}" y="${stripY + stripH + 11}" text-anchor="middle" font-size="7.5" font-weight="${isF1 ? 700 : 500}" font-family="var(--font-mono), monospace" fill="${isF1 ? accent : stroke}" opacity="${isF1 ? 0.92 : 0.48}">F${faceIdx + 1}</text>`,
      );
    }
  }

  parts.push(
    `<rect x="${stripX}" y="${stripY}" width="${stripTotalW}" height="${stripH}" rx="4" fill="none" stroke="${stroke}" stroke-opacity="0.38" stroke-width="1.2"/>`,
  );

  // Resulting cipher summary
  parts.push(
    `<text x="12" y="214" font-size="10.5" font-family="var(--font-ui), sans-serif" fill="${stroke}" opacity="0.78">Lecture par face (chiffré) : <tspan font-family="var(--font-mono), monospace" font-weight="700" fill="${accent}" opacity="1">${firstFaceCipher}</tspan><tspan font-family="var(--font-mono), monospace" font-weight="600" fill="${stroke}" opacity="0.9">${restCipher}</tspan></text>`,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 226" width="460" height="226" class="inline-block overflow-visible" role="img" aria-label="Schéma du bâton de la scytale à ${faces} faces">${parts.join('')}</svg>`;
}

export default {
  id: 'scytale',
  name: 'Scytale',
  capability: 'alphabetic',
  settings: SCYTALE_SETTINGS,
  transform: (text: string, opts?: { faces?: number; decode?: boolean; preserveSpaces?: boolean }) =>
    encodeScytale(text, opts?.faces ?? 4, opts?.decode ?? false, opts?.preserveSpaces ?? false).encoded_text,
  encode: encodeScytale,
  renderScytaleAnnexeDiagramSVG,
};

