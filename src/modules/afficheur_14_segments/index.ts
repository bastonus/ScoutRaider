import { normalizeAccents, type ModuleSettingField } from '../utils';

export type SegmentLedColor = 'red' | 'green' | 'amber' | 'mono';

export interface FourteenSegOptions {
  renderMode?: 'svg' | 'text';
  segmentColor?: SegmentLedColor;
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const FOURTEEN_SEG_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Afficheur LED SVG' },
      { value: 'text', label: 'Liste des segments actifs' },
    ],
  },
  {
    key: 'segmentColor',
    label: 'Couleur des segments',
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
    label: 'Afficher les caractères sous l’afficheur',
    type: 'toggle',
    defaultValue: false,
  },
];

// Segments: a(top) b(tr) c(br) d(bot) e(bl) f(tl) g1(mid-L) g2(mid-R) h(tl-diag) i(top-mid) j(tr-diag) k(bl-diag) l(bot-mid) m(br-diag)
const SEG14_MAP: Record<string, string[]> = {
  A: ['a', 'b', 'c', 'e', 'f', 'g1', 'g2'],
  B: ['a', 'b', 'c', 'd', 'g2', 'i', 'l'],
  C: ['a', 'd', 'e', 'f'],
  D: ['a', 'b', 'c', 'd', 'i', 'l'],
  E: ['a', 'd', 'e', 'f', 'g1'],
  F: ['a', 'e', 'f', 'g1'],
  G: ['a', 'c', 'd', 'e', 'f', 'g2'],
  H: ['b', 'c', 'e', 'f', 'g1', 'g2'],
  I: ['a', 'd', 'i', 'l'],
  J: ['b', 'c', 'd', 'e'],
  K: ['e', 'f', 'g1', 'j', 'm'],
  L: ['d', 'e', 'f'],
  M: ['b', 'c', 'e', 'f', 'h', 'j'],
  N: ['b', 'c', 'e', 'f', 'h', 'm'],
  O: ['a', 'b', 'c', 'd', 'e', 'f'],
  P: ['a', 'b', 'e', 'f', 'g1', 'g2'],
  Q: ['a', 'b', 'c', 'd', 'e', 'f', 'm'],
  R: ['a', 'b', 'e', 'f', 'g1', 'g2', 'm'],
  S: ['a', 'c', 'd', 'f', 'g1', 'g2'],
  T: ['a', 'i', 'l'],
  U: ['b', 'c', 'd', 'e', 'f'],
  V: ['e', 'f', 'j', 'k'],
  W: ['b', 'c', 'e', 'f', 'k', 'm'],
  X: ['h', 'j', 'k', 'm'],
  Y: ['h', 'j', 'l'],
  Z: ['a', 'd', 'j', 'k'],
  '0': ['a', 'b', 'c', 'd', 'e', 'f', 'j', 'k'],
  '1': ['b', 'c', 'j'],
  '2': ['a', 'b', 'd', 'e', 'g1', 'g2'],
  '3': ['a', 'b', 'c', 'd', 'g2'],
  '4': ['b', 'c', 'f', 'g1', 'g2'],
  '5': ['a', 'd', 'f', 'g1', 'm'],
  '6': ['a', 'c', 'd', 'e', 'f', 'g1', 'g2'],
  '7': ['a', 'b', 'c'],
  '8': ['a', 'b', 'c', 'd', 'e', 'f', 'g1', 'g2'],
  '9': ['a', 'b', 'c', 'd', 'f', 'g1', 'g2'],
  '-': ['g1', 'g2'],
  '+': ['g1', 'g2', 'i', 'l'],
  '/': ['j', 'k'],
  '*': ['g1', 'g2', 'h', 'i', 'j', 'k', 'l', 'm'],
  '_': ['d'],
};

const REVERSE_SEG14: Record<string, string> = Object.fromEntries(
  Object.entries(SEG14_MAP).map(([ch, segs]) => [[...segs].sort().join(','), ch]),
);

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encode14Segments(text: string, options: FourteenSegOptions = {}): string {
  if (options.decode) return decode14Segments(text);
  const clean = normalizeAccents(text).toUpperCase();
  return clean
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part)) return part.includes('\n') ? '\n' : '   ';
      return Array.from(part)
        .map((ch) => (SEG14_MAP[ch] ? `[${SEG14_MAP[ch].join(',')}]` : ch))
        .join(' ');
    })
    .join('');
}

export function decode14Segments(text: string): string {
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
              const m = tok.match(/^\[([a-m0-9,]+)\]$/i);
              if (!m) return tok;
              const key = m[1]
                .toLowerCase()
                .split(',')
                .filter(Boolean)
                .sort()
                .join(',');
              return REVERSE_SEG14[key] ?? tok;
            })
            .join(''),
        )
        .join(' '),
    )
    .join('\n');
}

const SEG_COORDS: Record<string, [number, number, number, number]> = {
  a: [4, 4, 20, 4],
  b: [20, 4, 20, 18],
  c: [20, 18, 20, 32],
  d: [4, 32, 20, 32],
  e: [4, 18, 4, 32],
  f: [4, 4, 4, 18],
  g1: [4, 18, 12, 18],
  g2: [12, 18, 20, 18],
  h: [5.5, 5.5, 11, 16.5],
  i: [12, 4.5, 12, 17],
  j: [18.5, 5.5, 13, 16.5],
  k: [11, 19.5, 5.5, 30.5],
  l: [12, 19, 12, 31.5],
  m: [13, 19.5, 18.5, 30.5],
};

export function render14SegmentsSVG(text: string, options: FourteenSegOptions = {}): string {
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
  const cellW = 24;
  const cellH = 36;
  const gapX = 4;
  const rowH = showLabels ? 50 : 40;
  const lines = clean.split('\n');
  let maxW = 36;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 3 + rowIdx * rowH;
    let cx = 4;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 10;
        continue;
      }
      const segs = SEG14_MAP[ch];
      if (!segs) {
        parts.push(
          `<text x="${(cx + 6).toFixed(1)}" y="${(oy + 24).toFixed(1)}" font-size="14" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(ch)}</text>`,
        );
        cx += 14;
        continue;
      }

      const activeSet = new Set(segs);
      if (!isMono) {
        parts.push(
          `<rect x="${cx}" y="${oy}" width="${cellW}" height="${cellH}" rx="3" fill="#0F172A"/>`,
        );
      }

      for (const [segKey, [x1, y1, x2, y2]] of Object.entries(SEG_COORDS)) {
        const on = activeSet.has(segKey);
        parts.push(
          `<line x1="${(cx + x1).toFixed(1)}" y1="${(oy + y1).toFixed(1)}" x2="${(cx + x2).toFixed(1)}" y2="${(oy + y2).toFixed(1)}" stroke="${on ? activeColor : isMono ? stroke : '#334155'}" stroke-width="${on ? '2.4' : '1.4'}" stroke-linecap="round" opacity="${on ? '1' : isMono ? '0.12' : '0.32'}"/>`,
        );
      }

      if (showLabels) {
        parts.push(
          `<text x="${(cx + cellW / 2).toFixed(1)}" y="${(oy + cellH + 10).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.78">${escapeXml(ch)}</text>`,
        );
      }
      cx += cellW + gapX;
    }
    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(42, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Afficheur 14 segments">${parts.join('')}</svg>`;
}

export default {
  id: 'afficheur_14_segments',
  name: 'Afficheur 14 segments',
  capability: 'alphanumeric',
  settings: FOURTEEN_SEG_SETTINGS,
  encode: encode14Segments,
  decode: decode14Segments,
  renderSvg: render14SegmentsSVG,
};
