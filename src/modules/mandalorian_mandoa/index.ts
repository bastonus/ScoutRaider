/**
 * Mandalorian (Mando'a — Star Wars) Cipher Module
 * Source font & outlines: mandalor.ttf (Erikstormtrooper's Mandalorian, 2005)
 * - Supports A-Z (case-insensitive glyphs), 0-9, and basic punctuation (.,!?'-)
 * - Dual rendering: crisp SVG vector paths (MANDALORIAN_GLYPHS) or webfont (`mandalor.ttf`)
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import { MANDALORIAN_GLYPHS } from './mandalorianGlyphs';

export type MandalorianMode = 'svg' | 'font';

export const MANDALORIAN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'mandalorianMode',
    label: 'Rendu Mandalorien',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (glyphes Mando’a)' },
      { value: 'font', label: 'Police Mandalor (mandalor.ttf)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface MandalorianOptions {
  mandalorianMode?: MandalorianMode;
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

export function normalizeMandalorianText(text: string): string {
  return normalizeAccents(text)
    .toUpperCase()
    .replace(/[’‘]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/[^A-Z0-9.,!?'\- \n]/g, ' ')
    .replace(/ {2,}/g, ' ');
}

export function encodeMandalorian(
  text: string,
  options: MandalorianOptions = {},
): string {
  if (options.decode) return decodeMandalorian(text);
  return normalizeMandalorianText(text);
}

export function decodeMandalorian(cipher: string): string {
  return normalizeMandalorianText(cipher).trim();
}

export function renderMandalorianSVG(
  text: string,
  options: {
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const stroke = options.strokeColor || 'currentColor';
  const normalized = normalizeMandalorianText(text);

  const scale = 0.27; // 100-unit em-square -> ~24.3px glyph height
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

      const glyph = MANDALORIAN_GLYPHS[ch];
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Alphabet Mandalorien Mando’a">${parts.join('')}</svg>`;
}

export default {
  id: 'mandalorian_mandoa',
  name: 'Mandalorien (Mando’a — Star Wars)',
  capability: 'symbolic_visual',
  settings: MANDALORIAN_SETTINGS,
  transform: (text: string, options?: MandalorianOptions) =>
    encodeMandalorian(text, options),
  encode: encodeMandalorian,
  decode: decodeMandalorian,
  renderSvg: renderMandalorianSVG,
};
