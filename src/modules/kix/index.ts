import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface KixOptions {
  renderMode?: 'svg' | 'text';
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const KIX_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Code-barres KIX SVG (4 états)' },
      { value: 'text', label: 'États des barres (T / A / D / F)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les caractères sous le code-barres',
    type: 'toggle',
    defaultValue: false,
  },
];

// Official RM4SCC / PostNL KIX 6x6 4-state matrix for 0..9, A..Z
const NIBBLES = ['0011', '0101', '0110', '1001', '1010', '1100'] as const;
const CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const CHAR_TO_KIX: Record<string, string> = {};
const KIX_TO_CHAR: Record<string, string> = {};

for (let idx = 0; idx < CHARSET.length; idx++) {
  const ch = CHARSET[idx];
  const top = NIBBLES[Math.floor(idx / 6)];
  const bot = NIBBLES[idx % 6];
  let bars = '';
  for (let b = 0; b < 4; b++) {
    const t = top[b] === '1';
    const d = bot[b] === '1';
    bars += t && d ? 'F' : t ? 'A' : d ? 'D' : 'T';
  }
  CHAR_TO_KIX[ch] = bars;
  KIX_TO_CHAR[bars] = ch;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeKix(text: string, options: KixOptions = {}): string {
  if (options.decode) return decodeKix(text);
  const clean = normalizeAccents(text).toUpperCase();
  return clean
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part)) return part.includes('\n') ? '\n' : '   ';
      return Array.from(part)
        .map((ch) => CHAR_TO_KIX[ch] ?? ch)
        .join(' ');
    })
    .join('');
}

export function decodeKix(text: string): string {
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
              const up = tok.toUpperCase();
              if (/^[TADF]{4,}$/.test(up) && up.length % 4 === 0) {
                let s = '';
                for (let i = 0; i < up.length; i += 4) {
                  s += KIX_TO_CHAR[up.slice(i, i + 4)] ?? '?';
                }
                return s;
              }
              return KIX_TO_CHAR[up] ?? tok;
            })
            .join(''),
        )
        .join(' '),
    )
    .join('\n');
}

export function renderKixSVG(text: string, options: KixOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const clean = normalizeAccents(text).toUpperCase();

  const barW = 2.6;
  const barStep = 4.8;
  const glyphGap = 3.5;
  const rowH = showLabels ? 42 : 32;
  const lines = clean.split('\n');
  let maxW = 34;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 4 + rowIdx * rowH;
    let cx = 4;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 9;
        continue;
      }
      const bars = CHAR_TO_KIX[ch];
      if (!bars) {
        parts.push(
          `<text x="${(cx + 4).toFixed(1)}" y="${(oy + 17).toFixed(1)}" font-size="13" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(ch)}</text>`,
        );
        cx += 11;
        continue;
      }

      for (let b = 0; b < 4; b++) {
        const bx = cx + b * barStep;
        const st = bars[b];
        const y1 = st === 'A' || st === 'F' ? oy : oy + 9;
        const y2 = st === 'D' || st === 'F' ? oy + 24 : oy + 15;
        parts.push(
          `<rect x="${bx.toFixed(1)}" y="${y1.toFixed(1)}" width="${barW}" height="${(y2 - y1).toFixed(1)}" rx="0.8" fill="${stroke}"/>`,
        );
      }

      if (showLabels) {
        parts.push(
          `<text x="${(cx + 3 * barStep / 2 + barW / 2).toFixed(1)}" y="${(oy + 34).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.78">${escapeXml(ch)}</text>`,
        );
      }
      cx += 4 * barStep + glyphGap;
    }
    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(34, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Code-barres KIX">${parts.join('')}</svg>`;
}

export default {
  id: 'kix_code',
  name: "KIX (PostNL 4 états)",
  capability: 'alphanumeric',
  settings: KIX_SETTINGS,
  encode: encodeKix,
  decode: decodeKix,
  renderSvg: renderKixSVG,
};
