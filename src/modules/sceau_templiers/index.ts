/**
 * Sceau des Templiers Module — Standard v2.3
 * Dedicated Templar Pigpen cipher (2×3 grids ○/△, X-cross S–V, W–Z with ·/Z/α).
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export const SCEAU_TEMPLIERS_SETTINGS: ModuleSettingField[] = [
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les symboles',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface SceauTempliersFigureItem {
  id: string;
  label: string;
  svg: string;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function drawGridWalls2x3(pos: number, stroke: string): string {
  const col = pos % 3;
  const row = Math.floor(pos / 3);
  const w: string[] = [];
  if (row === 0) w.push(`<line x1="5" y1="23" x2="23" y2="23" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>`);
  if (row === 1) w.push(`<line x1="5" y1="5" x2="23" y2="5" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>`);
  if (col === 0) w.push(`<line x1="23" y1="5" x2="23" y2="23" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>`);
  if (col === 1) {
    w.push(`<line x1="5" y1="5" x2="5" y2="23" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>`);
    w.push(`<line x1="23" y1="5" x2="23" y2="23" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>`);
  }
  if (col === 2) w.push(`<line x1="5" y1="5" x2="5" y2="23" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>`);
  return w.join('');
}

function renderSceauGlyphInner(ch: string, stroke: string): string {
  const code = ch.charCodeAt(0) - 65;
  if (code < 0 || code > 25) return '';

  if (code <= 5) return drawGridWalls2x3(code, stroke);
  if (code <= 11) {
    return `${drawGridWalls2x3(code - 6, stroke)}<circle cx="14" cy="14" r="3.1" fill="none" stroke="${stroke}" stroke-width="1.8"/>`;
  }
  if (code <= 17) {
    return `${drawGridWalls2x3(code - 12, stroke)}<polygon points="14,10.5 17.6,17 10.4,17" fill="none" stroke="${stroke}" stroke-width="1.7" stroke-linejoin="round"/>`;
  }
  if (ch === 'S') return `<path d="M5,6 L14,22 L23,6" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (ch === 'T') return `<path d="M5,5 L22,14 L5,23" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (ch === 'U') return `<path d="M23,5 L6,14 L23,23" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (ch === 'V') return `<path d="M5,22 L14,6 L23,22" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (ch === 'W') return `<path d="M5,6 L14,22 L23,6" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14" cy="10.5" r="2.3" fill="${stroke}"/>`;
  if (ch === 'X') return `<path d="M5,22 L14,6 L23,22" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14" cy="17.5" r="2.3" fill="${stroke}"/>`;
  if (ch === 'Y') return `<text x="14" y="14.5" text-anchor="middle" dominant-baseline="central" font-size="16" font-weight="700" font-family="var(--font-ui)" fill="${stroke}">Z</text>`;
  return `<text x="14" y="14.5" text-anchor="middle" dominant-baseline="central" font-size="16" font-weight="700" font-family="var(--font-ui)" fill="${stroke}">α</text>`;
}

export function renderSceauTempliersSVG(
  text: string,
  options: { strokeColor?: string; showLabels?: boolean } = {},
): string {
  const clean = normalizeAccents(text).toUpperCase().replace(/[^A-Z0-9 \n]/g, '');
  const stroke = options.strokeColor || 'currentColor';
  const lines = clean.split('\n');
  const cellW = 30;
  const rowH = options.showLabels ? 42 : 30;
  let maxW = 60;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 4 + rowIdx * rowH;
    let cursorX = 4;
    const words = line.trim().split(/\s+/).filter(Boolean);
    words.forEach((word, wIdx) => {
      if (wIdx > 0) cursorX += 14;
      for (const ch of word) {
        if (ch >= 'A' && ch <= 'Z') {
          parts.push(`<g transform="translate(${cursorX}, ${oy})">${renderSceauGlyphInner(ch, stroke)}</g>`);
        } else {
          parts.push(
            `<text x="${cursorX + 12}" y="${oy + 19}" text-anchor="middle" font-size="14" font-weight="600" font-family="var(--font-ui)" fill="${stroke}">${escapeXml(ch)}</text>`,
          );
        }
        if (options.showLabels) {
          parts.push(
            `<text x="${cursorX + 14}" y="${oy + 35}" text-anchor="middle" font-size="10" font-family="var(--font-ui)" fill="${stroke}" opacity="0.72">${escapeXml(ch)}</text>`,
          );
        }
        cursorX += cellW;
      }
    });
    if (cursorX > maxW) maxW = cursorX;
  });

  const height = Math.max(36, lines.length * rowH + 6);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${maxW + 4}" height="${height}" viewBox="0 0 ${maxW + 4} ${height}">${parts.join('')}</svg>`;
}

export function encodeSceauTempliers(text: string): {
  encoded_text: string;
  svg: string;
} {
  const clean = normalizeAccents(text).toUpperCase().replace(/[^A-Z0-9 \n]/g, '');
  return {
    encoded_text: clean,
    svg: renderSceauTempliersSVG(clean),
  };
}

export function decodeSceauTempliers(text: string): string {
  return normalizeAccents(text).toUpperCase().replace(/[^A-Z0-9 \n]/g, '');
}

export function renderSceauTempliersFiguresSVG(
  options: {
    strokeColor?: string;
    accentColor?: string;
    helpLevel?: 'all' | 'half';
    dotRadius?: number;
    strokeWidth?: number;
    customLabels?: Record<string, string>;
  } = {},
): SceauTempliersFigureItem[] {
  const stroke = options.strokeColor || 'currentColor';
  const accent = options.accentColor || '#c8102e';
  const dotR = options.dotRadius ?? 3.4;
  const mainW = options.strokeWidth ?? 2.2;
  const labels = options.customLabels || {};
  const lbl = (k: string, f: string) => escapeXml(labels[k] ?? f);

  const draw2x3 = (
    letters: string[],
    marker: 'none' | 'circle' | 'triangle',
    captionKey: string,
    defaultCaption: string,
  ) => {
    const cw = 38;
    const ch = 36;
    const ox = 10;
    const oy = 12;
    const w = ox * 2 + cw * 3;
    const h = oy + ch * 2 + 28;
    const parts: string[] = [
      `<line x1="${ox + cw}" y1="${oy}" x2="${ox + cw}" y2="${oy + ch * 2}" stroke="${stroke}" stroke-width="${mainW}" stroke-linecap="round"/>`,
      `<line x1="${ox + cw * 2}" y1="${oy}" x2="${ox + cw * 2}" y2="${oy + ch * 2}" stroke="${stroke}" stroke-width="${mainW}" stroke-linecap="round"/>`,
      `<line x1="${ox}" y1="${oy + ch}" x2="${ox + cw * 3}" y2="${oy + ch}" stroke="${stroke}" stroke-width="${mainW}" stroke-linecap="round"/>`,
    ];
    letters.forEach((letter, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const cx = ox + col * cw + cw / 2;
      const cy = oy + row * ch + ch / 2;
      parts.push(
        `<text data-annexe-role="text" data-annexe-key="${letter}" x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" style="cursor:text">${lbl(letter, letter)}</text>`,
      );
      if (marker === 'circle') {
        parts.push(
          `<circle data-annexe-role="accent" cx="${cx + 11}" cy="${cy - 9}" r="${Math.max(2.6, dotR)}" fill="none" stroke="${accent}" stroke-width="1.8" style="cursor:pointer"/>`,
        );
      } else if (marker === 'triangle') {
        const tx = cx + 11;
        const ty = cy - 9;
        const rTri = Math.max(2.8, dotR * 1.05);
        parts.push(
          `<polygon data-annexe-role="accent" points="${tx},${ty - rTri} ${tx + rTri},${ty + rTri * 0.8} ${tx - rTri},${ty + rTri * 0.8}" fill="none" stroke="${accent}" stroke-width="1.7" stroke-linejoin="round" style="cursor:pointer"/>`,
        );
      }
    });
    parts.push(
      `<text data-annexe-role="text" data-annexe-key="${captionKey}" x="${w / 2}" y="${oy + ch * 2 + 16}" text-anchor="middle" font-size="11.5" font-weight="600" font-family="var(--font-ui)" fill="${stroke}" opacity="0.72" style="cursor:text">${lbl(captionKey, defaultCaption)}</text>`,
    );
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${parts.join('')}</svg>`;
  };

  const crossSvg = (() => {
    const w = 132;
    const h = 114;
    const cx = 66;
    const cy = 46;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <line x1="${cx - 34}" y1="${cy - 34}" x2="${cx + 34}" y2="${cy + 34}" stroke="${stroke}" stroke-width="${mainW}" stroke-linecap="round"/>
      <line x1="${cx + 34}" y1="${cy - 34}" x2="${cx - 34}" y2="${cy + 34}" stroke="${stroke}" stroke-width="${mainW}" stroke-linecap="round"/>
      <text data-annexe-role="text" data-annexe-key="S" x="${cx}" y="${cy - 22}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" style="cursor:text">${lbl('S', 'S')}</text>
      <text data-annexe-role="text" data-annexe-key="T" x="${cx - 24}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" style="cursor:text">${lbl('T', 'T')}</text>
      <text data-annexe-role="text" data-annexe-key="U" x="${cx + 24}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" style="cursor:text">${lbl('U', 'U')}</text>
      <text data-annexe-role="text" data-annexe-key="V" x="${cx}" y="${cy + 23}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" style="cursor:text">${lbl('V', 'V')}</text>
      <text data-annexe-role="text" data-annexe-key="tp_cross" x="${cx}" y="102" text-anchor="middle" font-size="11.5" font-weight="600" font-family="var(--font-ui)" fill="${stroke}" opacity="0.72" style="cursor:text">${lbl('tp_cross', 'Croix S–V')}</text>
    </svg>`;
  })();

  const crossAlphaSvg = (() => {
    const w = 148;
    const h = 114;
    const cx = 56;
    const cy = 46;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <line x1="${cx - 30}" y1="${cy - 30}" x2="${cx + 30}" y2="${cy + 30}" stroke="${stroke}" stroke-width="${mainW}" stroke-linecap="round"/>
      <line x1="${cx + 30}" y1="${cy - 30}" x2="${cx - 30}" y2="${cy + 30}" stroke="${stroke}" stroke-width="${mainW}" stroke-linecap="round"/>
      <circle data-annexe-role="dot" cx="${cx}" cy="${cy - 12}" r="${Math.max(2.4, dotR * 0.85)}" fill="${accent}" style="cursor:pointer"/>
      <circle data-annexe-role="dot" cx="${cx}" cy="${cy + 12}" r="${Math.max(2.4, dotR * 0.85)}" fill="${accent}" style="cursor:pointer"/>
      <text data-annexe-role="text" data-annexe-key="W" x="${cx}" y="${cy - 25}" text-anchor="middle" dominant-baseline="central" font-size="13.5" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" style="cursor:text">${lbl('W', 'W')}</text>
      <text data-annexe-role="text" data-annexe-key="X" x="${cx}" y="${cy + 25}" text-anchor="middle" dominant-baseline="central" font-size="13.5" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" style="cursor:text">${lbl('X', 'X')}</text>
      <text data-annexe-role="accent" x="118" y="34" text-anchor="middle" font-size="16" font-weight="700" font-family="var(--font-ui)" fill="${accent}" style="cursor:pointer">Z</text>
      <text data-annexe-role="text" data-annexe-key="Y" x="118" y="49" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" style="cursor:text">${lbl('Y', 'Y')}</text>
      <text data-annexe-role="accent" x="118" y="70" text-anchor="middle" font-size="16" font-weight="700" font-family="var(--font-ui)" fill="${accent}" style="cursor:pointer">α</text>
      <text data-annexe-role="text" data-annexe-key="Z" x="118" y="85" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" style="cursor:text">${lbl('Z', 'Z')}</text>
      <text data-annexe-role="text" data-annexe-key="tp_extra" x="${w / 2}" y="102" text-anchor="middle" font-size="11.5" font-weight="600" font-family="var(--font-ui)" fill="${stroke}" opacity="0.72" style="cursor:text">${lbl('tp_extra', 'W–Z (· / Z / α)')}</text>
    </svg>`;
  })();

  const baseItems: SceauTempliersFigureItem[] = [
    {
      id: 'tp_grid_af',
      label: labels.tp_af ?? 'Grille A–F',
      svg: draw2x3(['A', 'B', 'C', 'D', 'E', 'F'], 'none', 'tp_af', 'A–F'),
    },
    {
      id: 'tp_cross',
      label: labels.tp_cross ?? 'Croix S–V',
      svg: crossSvg,
    },
  ];

  if (options.helpLevel === 'half') {
    return baseItems;
  }

  const renderExampleWordSvg = (word: string) => {
    const cell = 30;
    const gap = 4;
    const totalW = word.length * (cell + gap) + 8;
    const totalH = 56;
    const glyphs = word
      .split('')
      .map((ch, idx) => {
        const gx = 4 + idx * (cell + gap);
        const sym = renderSceauGlyphInner(ch, stroke);
        return `<g transform="translate(${gx}, 6)">${sym}<text x="14" y="39" text-anchor="middle" font-size="11.5" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" opacity="0.82">${ch}</text></g>`;
      })
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}">${glyphs}</svg>`;
  };

  return [
    baseItems[0],
    {
      id: 'tp_grid_gl',
      label: labels.tp_gl ?? 'G–L (○)',
      svg: draw2x3(['G', 'H', 'I', 'J', 'K', 'L'], 'circle', 'tp_gl', 'G–L (○)'),
    },
    {
      id: 'tp_grid_mr',
      label: labels.tp_mr ?? 'M–R (△)',
      svg: draw2x3(['M', 'N', 'O', 'P', 'Q', 'R'], 'triangle', 'tp_mr', 'M–R (△)'),
    },
    baseItems[1],
    {
      id: 'tp_extra',
      label: labels.tp_extra ?? 'W–Z',
      svg: crossAlphaSvg,
    },
    {
      id: 'tp_ex_knights',
      label: 'Ex. KNIGHTS',
      svg: renderExampleWordSvg('KNIGHTS'),
    },
    {
      id: 'tp_ex_templar',
      label: 'Ex. TEMPLAR',
      svg: renderExampleWordSvg('TEMPLAR'),
    },
  ];
}

export default {
  id: 'sceau_templiers',
  name: 'Sceau des Templiers (Pigpen)',
  capability: 'symbolic_visual',
  settings: SCEAU_TEMPLIERS_SETTINGS,
  transform: (text: string) => encodeSceauTempliers(text).encoded_text,
  encode: encodeSceauTempliers,
  decode: decodeSceauTempliers,
  renderSVG: renderSceauTempliersSVG,
  renderFiguresSVG: renderSceauTempliersFiguresSVG,
};
