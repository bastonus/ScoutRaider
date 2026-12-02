import { normalizeAccents, type ModuleSettingField } from '../utils';

export type BackslashMode = 'svg' | 'text';

export interface BackslashOptions {
  renderMode?: BackslashMode;
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const BACKSLASH_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (traits nets)' },
      { value: 'text', label: 'Texte brut (| / \\)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

const SYMBOLS = ['|', '/', '\\'] as const;
const ENCODE_MAP: Record<string, string> = {};
const DECODE_MAP: Record<string, string> = {};

for (let i = 0; i < 26; i++) {
  const ch = String.fromCharCode(65 + i);
  const d0 = Math.floor(i / 9);
  const d1 = Math.floor((i % 9) / 3);
  const d2 = i % 3;
  const code = `${SYMBOLS[d0]}${SYMBOLS[d1]}${SYMBOLS[d2]}`;
  ENCODE_MAP[ch] = code;
  DECODE_MAP[code] = ch;
}

function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeBackslash(text: string, options: BackslashOptions = {}): string {
  if (options.decode) return decodeBackslash(text);
  const clean = normalizeAccents(text).toUpperCase();
  const words = clean.split(/(\s+)/);
  return words
    .map((part) => {
      if (/^\s+$/.test(part)) return part.includes('\n') ? '\n' : '   ';
      const tokens: string[] = [];
      for (const ch of part) {
        tokens.push(ENCODE_MAP[ch] ?? ch);
      }
      return tokens.join(' ');
    })
    .join('');
}

export function decodeBackslash(text: string): string {
  // Split into words separated by 2+ spaces or newlines, or parse triples cleanly
  const normalized = text.trim();
  if (!normalized) return '';
  const wordChunks = normalized.split(/\n/);
  return wordChunks
    .map((line) => {
      // Words separated by 2+ spaces (from '   ' in encode) if present
      const groups = line.split(/ {2,}/);
      return groups
        .map((grp) => {
          const compact = grp.replace(/\s+/g, '');
          let out = '';
          for (let i = 0; i < compact.length; ) {
            const tri = compact.slice(i, i + 3);
            if (tri.length === 3 && DECODE_MAP[tri]) {
              out += DECODE_MAP[tri];
              i += 3;
            } else {
              out += compact[i];
              i += 1;
            }
          }
          return out;
        })
        .join(' ');
    })
    .join('\n');
}

export function renderBackslashSVG(
  text: string,
  options: BackslashOptions = {},
): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const clean = normalizeAccents(text).toUpperCase();

  const barSpacing = 7.5;
  const glyphW = 24;
  const glyphH = 26;
  const gapX = 7;
  const rowH = showLabels ? 42 : 32;
  const lines = clean.split('\n');
  let maxW = 36;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 3 + rowIdx * rowH;
    let cx = 4;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 11;
        continue;
      }
      const triple = ENCODE_MAP[ch];
      if (!triple) {
        parts.push(
          `<text x="${(cx + 6).toFixed(1)}" y="${(oy + 19).toFixed(1)}" text-anchor="middle" font-size="14" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(ch)}</text>`,
        );
        cx += 14;
        continue;
      }

      for (let b = 0; b < 3; b++) {
        const bx = cx + 4.5 + b * barSpacing;
        const sym = triple[b];
        if (sym === '|') {
          parts.push(
            `<line x1="${bx.toFixed(1)}" y1="${(oy + 3).toFixed(1)}" x2="${bx.toFixed(1)}" y2="${(oy + glyphH - 3).toFixed(1)}" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round"/>`,
          );
        } else if (sym === '/') {
          parts.push(
            `<line x1="${(bx - 3.2).toFixed(1)}" y1="${(oy + glyphH - 3).toFixed(1)}" x2="${(bx + 3.2).toFixed(1)}" y2="${(oy + 3).toFixed(1)}" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round"/>`,
          );
        } else {
          parts.push(
            `<line x1="${(bx - 3.2).toFixed(1)}" y1="${(oy + 3).toFixed(1)}" x2="${(bx + 3.2).toFixed(1)}" y2="${(oy + glyphH - 3).toFixed(1)}" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round"/>`,
          );
        }
      }

      if (showLabels) {
        parts.push(
          `<text x="${(cx + glyphW / 2).toFixed(1)}" y="${(oy + 35).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.72">${escapeXml(ch)}</text>`,
        );
      }
      cx += glyphW + gapX;
    }
    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(34, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Code Backslash">${parts.join('')}</svg>`;
}

export default {
  id: 'backslash_cipher',
  name: "Backslash (| / \\)",
  capability: 'alphabetic',
  settings: BACKSLASH_SETTINGS,
  encode: encodeBackslash,
  decode: decodeBackslash,
  renderSvg: renderBackslashSVG,
};
