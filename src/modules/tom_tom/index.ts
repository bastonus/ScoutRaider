import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface TomTomOptions {
  renderMode?: 'svg' | 'text';
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const TOMTOM_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Traits obliques vectoriels SVG' },
      { value: 'text', label: 'Texte brut (/ et \\)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les traits',
    type: 'toggle',
    defaultValue: false,
  },
];

// 26 strictly unique 1-to-4 stroke combinations of '/' and '\'
const TOMTOM_MAP: Record<string, string> = {
  A: '/',
  B: '//',
  C: '///',
  D: '////',
  E: '/\\',
  F: '//\\',
  G: '///\\',
  H: '/\\\\',
  I: '/\\\\\\',
  J: '\\/',
  K: '\\\\/',
  L: '\\\\\\/',
  M: '\\//',
  N: '\\///',
  O: '/\\/',
  P: '\\/\\',
  Q: '\\/\\/',
  R: '/\\/\\',
  S: '\\\\',
  T: '\\\\\\',
  U: '\\\\\\\\',
  V: '//\\\\',
  W: '\\\\//',
  X: '/\\\\/',
  Y: '\\//\\',
  Z: '\\',
};

const REVERSE_TOMTOM: Record<string, string> = Object.fromEntries(
  Object.entries(TOMTOM_MAP).map(([k, v]) => [v, k]),
);

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeTomTom(text: string, options: TomTomOptions = {}): string {
  if (options.decode) return decodeTomTom(text);
  const clean = normalizeAccents(text).toUpperCase();
  return clean
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part)) return part.includes('\n') ? '\n' : '   ';
      return Array.from(part)
        .map((ch) => TOMTOM_MAP[ch] ?? ch)
        .join(' ');
    })
    .join('');
}

export function decodeTomTom(text: string): string {
  return text
    .split('\n')
    .map((line) =>
      line
        .split(/ {2,}/)
        .map((word) =>
          word
            .trim()
            .split(/\s+/)
            .map((tok) => REVERSE_TOMTOM[tok] ?? tok)
            .join(''),
        )
        .join(' '),
    )
    .join('\n');
}

export function renderTomTomSVG(text: string, options: TomTomOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const clean = normalizeAccents(text).toUpperCase();

  const barStep = 6.5;
  const gapX = 7;
  const yTop = 4;
  const yBot = 24;
  const rowH = showLabels ? 42 : 30;
  const lines = clean.split('\n');
  let maxW = 34;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = rowIdx * rowH;
    let cx = 5;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 10;
        continue;
      }
      const code = TOMTOM_MAP[ch];
      if (!code) {
        parts.push(
          `<text x="${(cx + 4).toFixed(1)}" y="${(oy + 19).toFixed(1)}" font-size="13" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(ch)}</text>`,
        );
        cx += 12;
        continue;
      }

      const glyphW = Math.max(8, code.length * barStep + 2);
      for (let i = 0; i < code.length; i++) {
        const bx = cx + i * barStep + 3;
        if (code[i] === '/') {
          parts.push(
            `<line x1="${(bx - 2.6).toFixed(1)}" y1="${oy + yBot}" x2="${(bx + 2.6).toFixed(1)}" y2="${oy + yTop}" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round"/>`,
          );
        } else {
          parts.push(
            `<line x1="${(bx - 2.6).toFixed(1)}" y1="${oy + yTop}" x2="${(bx + 2.6).toFixed(1)}" y2="${oy + yBot}" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round"/>`,
          );
        }
      }

      if (showLabels) {
        parts.push(
          `<text x="${(cx + glyphW / 2 - 1).toFixed(1)}" y="${(oy + yBot + 11).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.78">${escapeXml(ch)}</text>`,
        );
      }
      cx += glyphW + gapX;
    }
    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(32, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Code Tom-Tom">${parts.join('')}</svg>`;
}

export default {
  id: 'code_tom_tom',
  name: "Tom-Tom (/ et \\)",
  capability: 'alphabetic',
  settings: TOMTOM_SETTINGS,
  encode: encodeTomTom,
  decode: decodeTomTom,
  renderSvg: renderTomTomSVG,
};
