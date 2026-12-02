import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface DominoOptions {
  renderMode?: 'svg' | 'text';
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const DOMINO_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Dominos vectoriels SVG' },
      { value: 'text', label: 'Paires [haut|bas] ([0|1] [0|2]…)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les caractères sous les dominos',
    type: 'toggle',
    defaultValue: false,
  },
];

// Base-7 encoding on Double-Six dominos (0..6 top, 0..6 bottom):
// 1..26 -> A..Z, 27..36 -> 0..9
const CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const CHAR_TO_PAIR: Record<string, [number, number]> = {};
const PAIR_TO_CHAR: Record<string, string> = {};

for (let i = 0; i < CHARSET.length; i++) {
  const n = i + 1;
  const top = Math.floor(n / 7);
  const bot = n % 7;
  CHAR_TO_PAIR[CHARSET[i]] = [top, bot];
  PAIR_TO_CHAR[`${top}|${bot}`] = CHARSET[i];
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeDomino(text: string, options: DominoOptions = {}): string {
  if (options.decode) return decodeDomino(text);
  const clean = normalizeAccents(text).toUpperCase();
  return clean
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part)) return part.includes('\n') ? '\n' : '   ';
      return Array.from(part)
        .map((ch) => {
          const p = CHAR_TO_PAIR[ch];
          return p ? `[${p[0]}|${p[1]}]` : ch;
        })
        .join(' ');
    })
    .join('');
}

export function decodeDomino(text: string): string {
  return text
    .split('\n')
    .map((line) =>
      line
        .split(/ {2,}/)
        .map((word) =>
          word
            .trim()
            .split(/\s+/)
            .map((tok) => {
              const m = tok.match(/^\[?([0-6])\s*[|:/-]\s*([0-6])\]?$/);
              if (!m) return tok;
              return PAIR_TO_CHAR[`${m[1]}|${m[2]}`] ?? tok;
            })
            .join(''),
        )
        .join(' '),
    )
    .join('\n');
}

const PIP_POS: Record<number, Array<[number, number]>> = {
  0: [],
  1: [[0.5, 0.5]],
  2: [[0.26, 0.26], [0.74, 0.74]],
  3: [[0.26, 0.26], [0.5, 0.5], [0.74, 0.74]],
  4: [[0.26, 0.26], [0.74, 0.26], [0.26, 0.74], [0.74, 0.74]],
  5: [[0.26, 0.26], [0.74, 0.26], [0.5, 0.5], [0.26, 0.74], [0.74, 0.74]],
  6: [[0.26, 0.22], [0.74, 0.22], [0.26, 0.5], [0.74, 0.5], [0.26, 0.78], [0.74, 0.78]],
};

function drawHalfPips(val: number, x: number, y: number, w: number, h: number, stroke: string): string {
  return (PIP_POS[val] || [])
    .map(([px, py]) => `<circle cx="${(x + px * w).toFixed(1)}" cy="${(y + py * h).toFixed(1)}" r="1.55" fill="${stroke}"/>`)
    .join('');
}

export function renderDominoSVG(text: string, options: DominoOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const clean = normalizeAccents(text).toUpperCase();

  const w = 18;
  const halfH = 18;
  const fullH = halfH * 2;
  const gap = 4;
  const rowH = showLabels ? fullH + 18 : fullH + 8;
  const lines = clean.split('\n');
  let maxW = 30;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 3 + rowIdx * rowH;
    let cx = 4;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 9;
        continue;
      }
      const p = CHAR_TO_PAIR[ch];
      if (!p) {
        parts.push(
          `<text x="${(cx + 4).toFixed(1)}" y="${(oy + 22).toFixed(1)}" font-size="13" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(ch)}</text>`,
        );
        cx += 12;
        continue;
      }

      parts.push(
        `<rect x="${cx}" y="${oy}" width="${w}" height="${fullH}" rx="2.5" fill="none" stroke="${stroke}" stroke-width="1.45"/>`,
        `<line x1="${cx + 2}" y1="${oy + halfH}" x2="${cx + w - 2}" y2="${oy + halfH}" stroke="${stroke}" stroke-width="1.2" opacity="0.7"/>`,
        drawHalfPips(p[0], cx, oy, w, halfH, stroke),
        drawHalfPips(p[1], cx, oy + halfH, w, halfH, stroke),
      );

      if (showLabels) {
        parts.push(
          `<text x="${(cx + w / 2).toFixed(1)}" y="${(oy + fullH + 10).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.78">${escapeXml(ch)}</text>`,
        );
      }
      cx += w + gap;
    }
    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(42, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Code Domino">${parts.join('')}</svg>`;
}

export default {
  id: 'lecteur_domino',
  name: "Domino (Double-Six)",
  capability: 'alphanumeric',
  settings: DOMINO_SETTINGS,
  encode: encodeDomino,
  decode: decodeDomino,
  renderSvg: renderDominoSVG,
};
