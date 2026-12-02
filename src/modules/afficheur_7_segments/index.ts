import { normalizeAccents, type ModuleSettingField } from '../utils';

export type Seg7Color = 'red' | 'green' | 'amber' | 'mono';

export interface SevenSegOptions {
  renderMode?: 'svg' | 'text';
  segmentColor?: Seg7Color;
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const SEVEN_SEG_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Afficheur 7 segments SVG' },
      { value: 'text', label: 'Segments a–g ([a,b,c,d,e,f])' },
    ],
  },
  {
    key: 'segmentColor',
    label: 'Couleur des LED',
    type: 'select',
    defaultValue: 'red',
    options: [
      { value: 'red', label: 'LED Rouge (#EF4444)' },
      { value: 'green', label: 'LED Vert (#22C55E)' },
      { value: 'amber', label: 'LED Ambre (#F59E0B)' },
      { value: 'mono', label: 'Monochrome (encre courante)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les chiffres sous l’afficheur',
    type: 'toggle',
    defaultValue: false,
  },
];

const SEG7_MAP: Record<string, string[]> = {
  '0': ['a', 'b', 'c', 'd', 'e', 'f'],
  '1': ['b', 'c'],
  '2': ['a', 'b', 'd', 'e', 'g'],
  '3': ['a', 'b', 'c', 'd', 'g'],
  '4': ['b', 'c', 'f', 'g'],
  '5': ['a', 'c', 'd', 'f', 'g'],
  '6': ['a', 'c', 'd', 'e', 'f', 'g'],
  '7': ['a', 'b', 'c'],
  '8': ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  '9': ['a', 'b', 'c', 'd', 'f', 'g'],
  A: ['a', 'b', 'c', 'e', 'f', 'g'],
  B: ['c', 'd', 'e', 'f', 'g'],
  C: ['a', 'd', 'e', 'f'],
  D: ['b', 'c', 'd', 'e', 'g'],
  E: ['a', 'd', 'e', 'f', 'g'],
  F: ['a', 'e', 'f', 'g'],
  G: ['a', 'c', 'd', 'e', 'f'],
  H: ['c', 'e', 'f', 'g'],
  I: ['e', 'f'],
  J: ['b', 'c', 'd', 'e'],
  K: ['a', 'c', 'e', 'f', 'g'],
  L: ['d', 'e', 'f'],
  M: ['a', 'c', 'e'],
  N: ['c', 'e', 'g'],
  O: ['c', 'd', 'e', 'g'],
  P: ['a', 'b', 'e', 'f', 'g'],
  Q: ['a', 'b', 'c', 'f', 'g'],
  R: ['e', 'g'],
  S: ['a', 'c', 'd', 'f', 'g'],
  T: ['d', 'e', 'f', 'g'],
  U: ['b', 'c', 'd', 'e', 'f'],
  V: ['c', 'd', 'e'],
  W: ['b', 'd', 'f'],
  X: ['b', 'c', 'e', 'f', 'g'],
  Y: ['b', 'c', 'd', 'f', 'g'],
  Z: ['a', 'b', 'd', 'e', 'g'],
  '-': ['g'],
  _: ['d'],
  '=': ['d', 'g'],
};

const REVERSE_SEG7: Record<string, string> = {};
for (const [ch, segs] of Object.entries(SEG7_MAP)) {
  const key = [...segs].sort().join(',');
  if (!(key in REVERSE_SEG7)) {
    REVERSE_SEG7[key] = ch;
  }
}

const SEG_NAMES = ['a', 'b', 'c', 'd', 'e', 'f', 'g'] as const;

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encode7Segments(text: string, options: SevenSegOptions = {}): string {
  if (options.decode) return decode7Segments(text);
  const clean = normalizeAccents(text).toUpperCase();
  return clean
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part)) return part.includes('\n') ? '\n' : '   ';
      return Array.from(part)
        .map((ch) => (SEG7_MAP[ch] ? `[${SEG7_MAP[ch].join(',')}]` : ch))
        .join(' ');
    })
    .join('');
}

export function decode7Segments(text: string): string {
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
              const m = tok.match(/^\[?([a-g](?:,[a-g])*)\]?$/i);
              if (m) {
                const key = m[1]
                  .toLowerCase()
                  .split(',')
                  .filter(Boolean)
                  .sort()
                  .join(',');
                return REVERSE_SEG7[key] ?? tok;
              }
              if (/^[01]{7}$/.test(tok)) {
                const active = SEG_NAMES.filter((_, i) => tok[i] === '1').join(',');
                return REVERSE_SEG7[active] ?? tok;
              }
              return tok;
            })
            .join(''),
        )
        .join(' '),
    )
    .join('\n');
}

const SEG7_COORDS: Record<string, [number, number, number, number]> = {
  a: [4.5, 4, 17.5, 4],
  b: [18, 5.2, 18, 16.8],
  c: [18, 19.2, 18, 30.8],
  d: [4.5, 32, 17.5, 32],
  e: [4, 19.2, 4, 30.8],
  f: [4, 5.2, 4, 16.8],
  g: [4.5, 18, 17.5, 18],
};

export function render7SegmentsSVG(text: string, options: SevenSegOptions = {}): string {
  if (options.renderMode === 'text') return '';
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const colorChoice = options.segmentColor ?? 'red';
  const activeColor =
    colorChoice === 'green'
      ? '#22C55E'
      : colorChoice === 'amber'
        ? '#F59E0B'
        : colorChoice === 'mono'
          ? stroke
          : '#EF4444';
  const isMono = colorChoice === 'mono';

  const clean = normalizeAccents(text).toUpperCase();
  const cellW = 22;
  const cellH = 36;
  const gapX = 4;
  const rowH = showLabels ? 50 : 40;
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
      const segs = SEG7_MAP[ch];
      if (!segs) {
        parts.push(
          `<text x="${(cx + 5).toFixed(1)}" y="${(oy + 24).toFixed(1)}" font-size="14" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(ch)}</text>`,
        );
        cx += 13;
        continue;
      }

      const activeSet = new Set(segs);
      if (!isMono) {
        parts.push(
          `<rect x="${cx}" y="${oy}" width="${cellW}" height="${cellH}" rx="3" fill="#0F172A"/>`,
        );
      }
      for (const [k, [x1, y1, x2, y2]] of Object.entries(SEG7_COORDS)) {
        const on = activeSet.has(k);
        parts.push(
          `<line x1="${(cx + x1).toFixed(1)}" y1="${(oy + y1).toFixed(1)}" x2="${(cx + x2).toFixed(1)}" y2="${(oy + y2).toFixed(1)}" stroke="${on ? activeColor : isMono ? stroke : '#334155'}" stroke-width="${on ? '2.8' : '1.4'}" stroke-linecap="round" opacity="${on ? '1' : isMono ? '0.14' : '0.32'}"/>`,
        );
      }

      if (showLabels) {
        parts.push(
          `<text x="${(cx + cellW / 2).toFixed(1)}" y="${(oy + cellH + 10).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.78">${escapeXml(ch)}</text>`,
        );
      }
      cx += cellW + gapX;
    }
    const lineEnd = cx > 4 ? cx : cx + 4;
    if (lineEnd > maxW) maxW = lineEnd;
  });

  const totalH = Math.max(42, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Afficheur 7 segments">${parts.join('')}</svg>`;
}

export default {
  id: 'afficheur_7_segments',
  name: 'Afficheur 7 segments',
  capability: 'alphanumeric',
  settings: SEVEN_SEG_SETTINGS,
  encode: encode7Segments,
  decode: decode7Segments,
  renderSvg: render7SegmentsSVG,
};
