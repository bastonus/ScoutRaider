/**
 * Hylian 64 (Ocarina of Time / Majora's Mask — The Legend of Zelda) Cipher Module
 * Source font & vector outlines: Hylian64.ttf (2003)
 * - Normalizes letters to lowercase (a-z) since Hylian64.ttf maps glyphs exclusively to lowercase a-z, 0-9, and ' , - . / ; = [ \ ]
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import { HYLIAN_64_GLYPHS } from './hylian64Glyphs';

export type Hylian64Mode = 'svg' | 'font';

export const HYLIAN_64_SETTINGS: ModuleSettingField[] = [
  {
    key: 'hylian64Mode',
    label: 'Rendu Hylien (Ocarina of Time)',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (glyphes Hylian 64)' },
      { value: 'font', label: 'Police TTF (Hylian64.ttf)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface Hylian64Options {
  hylian64Mode?: Hylian64Mode;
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

export function normalizeHylian64Text(text: string): string {
  return normalizeAccents(text)
    .replace(/[’‘]/g, "'")
    .replace(/[–—‐]/g, '-')
    .toLowerCase()
    .replace(/[^a-z0-9',\-./;=[\]\\ \n]/g, ' ')
    .replace(/ {2,}/g, ' ');
}

export function encodeHylian64(text: string, options: Hylian64Options = {}): string {
  if (options.decode) return decodeHylian64(text);
  return normalizeHylian64Text(text);
}

export function decodeHylian64(cipher: string): string {
  return normalizeHylian64Text(cipher).toUpperCase().trim();
}

export function renderHylian64SVG(
  text: string,
  options: {
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const stroke = options.strokeColor || 'currentColor';
  const normalized = normalizeHylian64Text(text);

  const scale = 0.27;
  const gapX = 3.0;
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

      const glyph = HYLIAN_64_GLYPHS[ch];
      if (!glyph) continue;

      const gx = cx - glyph.xmin * scale;
      const gw = Math.max(4, (glyph.xmax - glyph.xmin) * scale);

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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Alphabet Hylien Ocarina of Time">${parts.join('')}</svg>`;
}

export default {
  id: 'hylian_64',
  name: 'Hylien (Ocarina of Time / Hylian 64)',
  capability: 'symbolic_visual',
  settings: HYLIAN_64_SETTINGS,
  transform: (text: string, options?: Hylian64Options) => encodeHylian64(text, options),
  encode: encodeHylian64,
  decode: decodeHylian64,
  renderSvg: renderHylian64SVG,
};
