import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface MorseMountainOptions {
  renderMode?: 'svg' | 'text';
  showSvgLabels?: boolean;
  strokeColor?: string;
  maxWidthPx?: number;
  decode?: boolean;
}

export const MORSE_MOUNTAIN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Chaîne de montagnes SVG' },
      { value: 'text', label: 'Symboles texte (∧ petit / △ grand)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les sommets',
    type: 'toggle',
    defaultValue: false,
  },
];

const MORSE_MAP: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.',
  G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..',
  M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
  S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-',
  '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
};

const REVERSE_MORSE: Record<string, string> = Object.fromEntries(
  Object.entries(MORSE_MAP).map(([k, v]) => [v, k]),
);

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeMorseMountain(
  text: string,
  options: MorseMountainOptions = {},
): string {
  if (options.decode) return decodeMorseMountain(text);
  const clean = normalizeAccents(text).toUpperCase();
  return clean
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part)) return part.includes('\n') ? '\n' : ' / ';
      return Array.from(part)
        .map((ch) => {
          const m = MORSE_MAP[ch];
          return m ? m.replace(/\./g, '∧').replace(/-/g, '△') : ch;
        })
        .join(' ');
    })
    .join('');
}

export function decodeMorseMountain(text: string): string {
  return text
    .split('\n')
    .map((line) =>
      line
        .split(/\s*\/\s*/)
        .map((word) =>
          word
            .trim()
            .split(/\s+/)
            .map((tok) => {
              const m = tok
                .replace(/[∧·•]/g, '.')
                .replace(/[△▲—−]/g, '-');
              return REVERSE_MORSE[m] ?? tok;
            })
            .join(''),
        )
        .join(' '),
    )
    .join('\n');
}

function measureMorseCharAdvance(ch: string): number {
  if (ch === ' ') return 10;
  const morse = MORSE_MAP[ch];
  if (!morse) return 8;
  let w = 0;
  for (const sym of morse) {
    w += sym === '.' ? 8 : 13;
  }
  return w + 5;
}

function wrapMorseMountainLines(clean: string, maxWidthPx: number): string[] {
  const outLines: string[] = [];
  for (const rawLine of clean.split('\n')) {
    if (!rawLine) {
      outLines.push('');
      continue;
    }
    const tokens = rawLine.split(/( )/);
    let cur = '';
    let curW = 8;
    for (const tok of tokens) {
      if (tok === '') continue;
      if (tok === ' ') {
        if (cur && curW + 10 <= maxWidthPx) {
          cur += ' ';
          curW += 10;
        } else if (cur) {
          outLines.push(cur);
          cur = '';
          curW = 8;
        }
        continue;
      }
      const wordW = Array.from(tok).reduce((s, c) => s + measureMorseCharAdvance(c), 0);
      if (cur && curW + wordW <= maxWidthPx) {
        cur += tok;
        curW += wordW;
        continue;
      }
      if (cur) {
        outLines.push(cur);
        cur = '';
        curW = 8;
      }
      if (wordW <= maxWidthPx) {
        cur = tok;
        curW = 8 + wordW;
      } else {
        // Force splitting huge unbroken words across multiple lines
        for (const ch of tok) {
          const cw = measureMorseCharAdvance(ch);
          if (cur && curW + cw > maxWidthPx) {
            outLines.push(cur);
            cur = ch;
            curW = 8 + cw;
          } else {
            cur += ch;
            curW += cw;
          }
        }
      }
    }
    if (cur) outLines.push(cur);
  }
  return outLines.length > 0 ? outLines : [''];
}

export function renderMorseMountainSVG(
  text: string,
  options: MorseMountainOptions = {},
): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const clean = normalizeAccents(text).toUpperCase();
  const maxWidthPx = Math.max(120, Number(options.maxWidthPx ?? 460) || 460);

  const smallW = 8;
  const smallH = 10;
  const tallW = 13;
  const tallH = 22;
  const baseLineY = 26;
  const rowH = showLabels ? 42 : 31;
  const lines = wrapMorseMountainLines(clean, maxWidthPx);
  let maxW = 36;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = rowIdx * rowH;
    const by = oy + baseLineY;
    let cx = 4;
    let pathD = `M ${cx} ${by}`;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 10;
        pathD += ` L ${cx.toFixed(1)} ${by}`;
        continue;
      }
      const morse = MORSE_MAP[ch];
      if (!morse) {
        cx += 8;
        pathD += ` L ${cx.toFixed(1)} ${by}`;
        continue;
      }

      const startX = cx;
      for (const sym of morse) {
        if (sym === '.') {
          pathD += ` L ${(cx + smallW / 2).toFixed(1)} ${(by - smallH).toFixed(1)} L ${(cx + smallW).toFixed(1)} ${by}`;
          cx += smallW;
        } else {
          pathD += ` L ${(cx + tallW / 2).toFixed(1)} ${(by - tallH).toFixed(1)} L ${(cx + tallW).toFixed(1)} ${by}`;
          cx += tallW;
        }
      }
      const letterW = cx - startX;
      if (showLabels) {
        parts.push(
          `<text x="${(startX + letterW / 2).toFixed(1)}" y="${(by + 11).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.78">${escapeXml(ch)}</text>`,
        );
      }
      cx += 5;
      pathD += ` L ${cx.toFixed(1)} ${by}`;
    }

    parts.unshift(
      `<path d="${pathD}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`,
    );
    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(32, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Morse Mountain">${parts.join('')}</svg>`;
}

export default {
  id: 'morse_mountain',
  name: 'Morse Mountain (Sommets)',
  capability: 'alphanumeric',
  settings: MORSE_MOUNTAIN_SETTINGS,
  encode: encodeMorseMountain,
  decode: decodeMorseMountain,
  renderSvg: renderMorseMountainSVG,
};
