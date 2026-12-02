import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface DecabitOptions {
  renderMode?: 'svg' | 'text';
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const DECABIT_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Chronogramme SVG (onde carrée)' },
      { value: 'text', label: 'Impulsions texte (+ / -)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les caractères sous les signaux',
    type: 'toggle',
    defaultValue: false,
  },
];

// 36 alphanumeric characters mapped to indices 1..36 encoded as 6-bit +/- pulses
const CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const CHAR_TO_PULSE: Record<string, string> = {};
const PULSE_TO_CHAR: Record<string, string> = {};

for (let i = 0; i < CHARSET.length; i++) {
  const ch = CHARSET[i];
  const bin = (i + 1).toString(2).padStart(6, '0');
  const pulse = bin.replace(/1/g, '+').replace(/0/g, '-');
  CHAR_TO_PULSE[ch] = pulse;
  PULSE_TO_CHAR[pulse] = ch;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeDecabit(text: string, options: DecabitOptions = {}): string {
  if (options.decode) return decodeDecabit(text);
  const clean = normalizeAccents(text).toUpperCase();
  return clean
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part)) return part.includes('\n') ? '\n' : '   ';
      const tokens: string[] = [];
      for (const ch of part) {
        tokens.push(CHAR_TO_PULSE[ch] ?? ch);
      }
      return tokens.join(' ');
    })
    .join('');
}

export function decodeDecabit(text: string): string {
  const normalized = text.replace(/−/g, '-');
  return normalized
    .split('\n')
    .map((line) =>
      line
        .split(/ {2,}/)
        .map((word) =>
          word
            .trim()
            .split(/\s+/)
            .map((tok) => {
              if (!tok) return '';
              // Handle concatenated 6-pulse groups
              if (/^[+-]{6,}$/.test(tok) && tok.length % 6 === 0) {
                let s = '';
                for (let i = 0; i < tok.length; i += 6) {
                  const sub = tok.slice(i, i + 6);
                  s += PULSE_TO_CHAR[sub] ?? '?';
                }
                return s;
              }
              return PULSE_TO_CHAR[tok] ?? tok;
            })
            .join(''),
        )
        .join(' '),
    )
    .join('\n');
}

export function renderDecabitSVG(text: string, options: DecabitOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const clean = normalizeAccents(text).toUpperCase();

  const bitW = 5;
  const glyphW = bitW * 6;
  const gapX = 6;
  const yHigh = 6;
  const yLow = 22;
  const rowH = showLabels ? 40 : 30;
  const lines = clean.split('\n');
  let maxW = 40;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = rowIdx * rowH;
    let cx = 4;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 10;
        continue;
      }
      const pulse = CHAR_TO_PULSE[ch];
      if (!pulse) {
        parts.push(
          `<text x="${(cx + 5).toFixed(1)}" y="${(oy + 18).toFixed(1)}" font-size="12" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(ch)}</text>`,
        );
        cx += 12;
        continue;
      }

      // Baseline reference
      parts.push(
        `<line x1="${cx}" y1="${oy + (yHigh + yLow) / 2}" x2="${cx + glyphW}" y2="${oy + (yHigh + yLow) / 2}" stroke="${stroke}" stroke-width="0.7" stroke-dasharray="2,2" opacity="0.28"/>`,
      );

      let d = '';
      let prevY = oy + (pulse[0] === '+' ? yHigh : yLow);
      d += `M ${cx} ${prevY}`;
      for (let b = 0; b < 6; b++) {
        const y = oy + (pulse[b] === '+' ? yHigh : yLow);
        if (y !== prevY) d += ` L ${(cx + b * bitW).toFixed(1)} ${y}`;
        d += ` L ${(cx + (b + 1) * bitW).toFixed(1)} ${y}`;
        prevY = y;
      }
      parts.push(
        `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"/>`,
      );

      if (showLabels) {
        parts.push(
          `<text x="${(cx + glyphW / 2).toFixed(1)}" y="${(oy + 34).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.76">${escapeXml(ch)}</text>`,
        );
      }
      cx += glyphW + gapX;
    }
    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(30, lines.length * rowH + 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(totalW(maxW))}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Code Decabit">${parts.join('')}</svg>`;
}

function totalW(w: number): number {
  return w;
}

export default {
  id: 'code_decabit',
  name: "Decabit (+ / −)",
  capability: 'alphanumeric',
  settings: DECABIT_SETTINGS,
  encode: encodeDecabit,
  decode: decodeDecabit,
  renderSvg: renderDecabitSVG,
};
