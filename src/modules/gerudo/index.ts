/**
 * Gerudo (The Legend of Zelda) Cipher Module
 * Source font & vector outlines: GerudoTypography.ttf (Sarinilli 2012)
 * - Supports A-Z (case-insensitive), digits 1 & 5, and punctuation (! ? ' , - .)
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import { GERUDO_GLYPHS } from './gerudoGlyphs';

export type GerudoMode = 'svg' | 'font';

export const GERUDO_SETTINGS: ModuleSettingField[] = [
  {
    key: 'gerudoMode',
    label: 'Rendu Gerudo',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (glyphes Gerudo)' },
      { value: 'font', label: 'Police TTF (GerudoTypography.ttf)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface GerudoOptions {
  gerudoMode?: GerudoMode;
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

export function normalizeGerudoText(text: string): string {
  return normalizeAccents(text)
    .replace(/[’‘]/g, "'")
    .replace(/[–—‐]/g, '-')
    .toUpperCase()
    .replace(/[^A-Z15!?',.\- \n]/g, ' ')
    .replace(/ {2,}/g, ' ');
}

export function encodeGerudo(text: string, options: GerudoOptions = {}): string {
  if (options.decode) return decodeGerudo(text);
  return normalizeGerudoText(text);
}

export function decodeGerudo(cipher: string): string {
  return normalizeGerudoText(cipher).trim();
}

export function renderGerudoSVG(
  text: string,
  options: {
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const stroke = options.strokeColor || 'currentColor';
  const normalized = normalizeGerudoText(text);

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
        cx += 9;
        continue;
      }

      const glyph = GERUDO_GLYPHS[ch];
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Alphabet Gerudo">${parts.join('')}</svg>`;
}

export default {
  id: 'gerudo',
  name: 'Langage Gerudo (Zelda)',
  capability: 'symbolic_visual',
  settings: GERUDO_SETTINGS,
  transform: (text: string, options?: GerudoOptions) => encodeGerudo(text, options),
  encode: encodeGerudo,
  decode: decodeGerudo,
  renderSvg: renderGerudoSVG,
};
