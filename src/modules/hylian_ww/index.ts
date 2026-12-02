/**
 * Ancient Hylian — English / The Wind Waker (The Legend of Zelda) Cipher Module
 * Source font & vector outlines: AncientHylian.otf (Nintendo & mdta Design, 2005)
 * - Supports A-Z, a-z (distinct uppercase & lowercase), 0-9, and full ASCII punctuation
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import { HYLIAN_WW_GLYPHS } from './hylianWwGlyphs';

export type HylianWwMode = 'svg' | 'font';

export const HYLIAN_WW_SETTINGS: ModuleSettingField[] = [
  {
    key: 'hylianWwMode',
    label: 'Rendu Hylian (Wind Waker)',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (glyphes Ancien Hylien)' },
      { value: 'font', label: 'Police OTF (AncientHylian.otf)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface HylianWwOptions {
  hylianWwMode?: HylianWwMode;
  showSvgLabels?: boolean;
  decode?: boolean;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function normalizeHylianWwText(text: string): string {
  return normalizeAccents(text)
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[^A-Za-z0-9!"#$%&'()*+,\-./:;=?@[\\\]^_`{|}~ \n]/g, ' ')
    .replace(/ {2,}/g, ' ');
}

export function encodeHylianWw(text: string, options: HylianWwOptions = {}): string {
  if (options.decode) return decodeHylianWw(text);
  return normalizeHylianWwText(text);
}

export function decodeHylianWw(cipher: string): string {
  return normalizeHylianWwText(cipher).trim();
}

export function renderHylianWwSVG(
  text: string,
  options: {
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const stroke = options.strokeColor || 'currentColor';
  const normalized = normalizeHylianWwText(text);

  const scale = 0.27;
  const gapX = 2.6;
  const rowH = options.showLabels ? 40 : 30;
  const lines = normalized.split('\n');
  let maxW = 48;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 3 + rowIdx * rowH;
    let cx = 4;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 9.5;
        continue;
      }

      const glyph = HYLIAN_WW_GLYPHS[ch];
      if (!glyph) continue;

      const gx = cx - glyph.xmin * scale;
      const gw = Math.max(3.5, (glyph.xmax - glyph.xmin) * scale);

      parts.push(
        `<g transform="translate(${gx.toFixed(1)}, ${oy.toFixed(1)}) scale(${scale})"><path d="${glyph.d}" fill="${stroke}"/></g>`,
      );

      if (options.showLabels) {
        parts.push(
          `<text x="${(cx + gw / 2).toFixed(1)}" y="${(oy + 34).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.72">${escapeXml(ch)}</text>`,
        );
      }

      cx += gw + gapX;
    }

    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(32, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Alphabet Ancien Hylien Wind Waker">${parts.join('')}</svg>`;
}

export default {
  id: 'hylian_ww',
  name: 'Hylian Ancien (The Wind Waker)',
  capability: 'symbolic_visual',
  settings: HYLIAN_WW_SETTINGS,
  transform: (text: string, options?: HylianWwOptions) => encodeHylianWw(text, options),
  encode: encodeHylianWw,
  decode: decodeHylianWw,
  renderSvg: renderHylianWwSVG,
};
