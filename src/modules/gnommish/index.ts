/**
 * Gnommish (Artemis Fowl) Cipher Module
 * Source font & vector outlines: Gnommish.ttf (2001)
 * - Supports A–Z (case-insensitive) and '.' (period glyph)
 * - Note: in Gnommish, 'E' is rendered as a low horizontal underbar; digits 0–9 can use a complement cipher
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import { GNOMMISH_GLYPHS } from './gnommishGlyphs';

export type GnommishMode = 'svg' | 'font';

export const GNOMMISH_SETTINGS: ModuleSettingField[] = [
  {
    key: 'gnommishMode',
    label: 'Rendu Gnommish',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (glyphes Gnommish)' },
      { value: 'font', label: 'Police Gnommish (Gnommish.ttf)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface GnommishOptions {
  gnommishMode?: GnommishMode;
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

export function normalizeGnommishText(text: string): string {
  return normalizeAccents(text)
    .toUpperCase()
    .replace(/[^A-Z. \n]/g, ' ')
    .replace(/ {2,}/g, ' ');
}

export function encodeGnommish(
  text: string,
  options: GnommishOptions = {},
): string {
  if (options.decode) return decodeGnommish(text);
  return normalizeGnommishText(text);
}

export function decodeGnommish(cipher: string): string {
  return normalizeGnommishText(cipher).trim();
}

export function renderGnommishSVG(
  text: string,
  options: {
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const stroke = options.strokeColor || 'currentColor';
  const normalized = normalizeGnommishText(text);

  const scale = 0.27;
  const gapX = 3.2;
  const rowH = options.showLabels ? 40 : 30;
  const lines = normalized.split('\n');
  let maxW = 48;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 3 + rowIdx * rowH;
    let cx = 4;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 10;
        continue;
      }

      const glyph = GNOMMISH_GLYPHS[ch];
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Alphabet Gnommish Artemis Fowl">${parts.join('')}</svg>`;
}

export default {
  id: 'gnommish',
  name: 'Gnommish (Artemis Fowl)',
  capability: 'symbolic_visual',
  settings: GNOMMISH_SETTINGS,
  transform: (text: string, options?: GnommishOptions) =>
    encodeGnommish(text, options),
  encode: encodeGnommish,
  decode: decodeGnommish,
  renderSvg: renderGnommishSVG,
};
