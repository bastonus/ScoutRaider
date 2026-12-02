/**
 * Hylian (ALBW / Breath of the Wild / Tears of the Kingdom) Cipher Module
 * Source font & vector outlines: AlbwBotwHylian-Regular.ttf (Plaguelily 2020)
 * - Supports A-Z (case-insensitive)
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import { HYLIAN_BOTW_GLYPHS } from './hylianBotwGlyphs';

export type HylianBotwMode = 'svg' | 'font';

export const HYLIAN_BOTW_SETTINGS: ModuleSettingField[] = [
  {
    key: 'hylianBotwMode',
    label: 'Rendu Hylian (ALBW / BotW)',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (glyphes Hyliens)' },
      { value: 'font', label: 'Police TTF (AlbwBotwHylian-Regular)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface HylianBotwOptions {
  hylianBotwMode?: HylianBotwMode;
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

export function normalizeHylianBotwText(text: string): string {
  return normalizeAccents(text)
    .toUpperCase()
    .replace(/[^A-Z \n]/g, ' ')
    .replace(/ {2,}/g, ' ');
}

export function encodeHylianBotw(text: string, options: HylianBotwOptions = {}): string {
  if (options.decode) return decodeHylianBotw(text);
  return normalizeHylianBotwText(text);
}

export function decodeHylianBotw(cipher: string): string {
  return normalizeHylianBotwText(cipher).trim();
}

export function renderHylianBotwSVG(
  text: string,
  options: {
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const stroke = options.strokeColor || 'currentColor';
  const normalized = normalizeHylianBotwText(text);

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
        cx += 10;
        continue;
      }

      const glyph = HYLIAN_BOTW_GLYPHS[ch];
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Alphabet Hylian ALBW Breath of the Wild">${parts.join('')}</svg>`;
}

export default {
  id: 'hylian_botw',
  name: 'Hylian (ALBW / Breath of the Wild)',
  capability: 'alphabetic',
  settings: HYLIAN_BOTW_SETTINGS,
  transform: (text: string, options?: HylianBotwOptions) => encodeHylianBotw(text, options),
  encode: encodeHylianBotw,
  decode: decodeHylianBotw,
  renderSvg: renderHylianBotwSVG,
};
