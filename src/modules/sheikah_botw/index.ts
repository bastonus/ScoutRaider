/**
 * Sheikah (Breath of the Wild — The Legend of Zelda) Cipher Module
 * Source fonts & vector outlines: BotW_Sheikah.ttf & BotW_Sheikah_Bold.ttf (Sarinilli & Calico Stonewolf)
 * - Supports A-Z (case-insensitive), 0-9, !, -, ., ?, | (bar), ~ and ` (Sheikah Eye crests)
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import { SHEIKAH_GLYPHS, type SheikahStyle } from './sheikahGlyphs';

export type { SheikahStyle };
export type SheikahMode = 'svg' | 'font';

export const SHEIKAH_SETTINGS: ModuleSettingField[] = [
  {
    key: 'sheikahMode',
    label: 'Rendu Sheikah',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (glyphes Sheikah)' },
      { value: 'font', label: 'Police TTF (BotW Sheikah)' },
    ],
  },
  {
    key: 'sheikahStyle',
    label: 'Graisse calligraphique',
    type: 'select',
    defaultValue: 'regular',
    renderAsFontPicker: true,
    options: [
      { value: 'regular', label: 'Standard (Regular)', fontClass: 'font-sheikah', previewText: 'SCOUT RAIDER', previewNote: 'Regular' },
      { value: 'bold', label: 'Épais (Bold)', fontClass: 'font-sheikah-bold', previewText: 'SCOUT RAIDER', previewNote: 'Bold' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les caractères sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface SheikahOptions {
  sheikahMode?: SheikahMode;
  sheikahStyle?: SheikahStyle;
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

export function normalizeSheikahText(text: string): string {
  return normalizeAccents(text)
    .replace(/[–—‐]/g, '-')
    .toUpperCase()
    .replace(/[^A-Z0-9!.\-?|~` \n]/g, ' ')
    .replace(/ {2,}/g, ' ');
}

export function encodeSheikah(text: string, options: SheikahOptions = {}): string {
  if (options.decode) return decodeSheikah(text);
  return normalizeSheikahText(text);
}

export function decodeSheikah(cipher: string): string {
  return normalizeSheikahText(cipher).trim();
}

export function getSheikahFontClass(style: SheikahStyle = 'regular'): string {
  return style === 'bold' ? 'font-sheikah-bold' : 'font-sheikah';
}

export function renderSheikahSVG(
  text: string,
  options: {
    sheikahStyle?: SheikahStyle;
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const style: SheikahStyle = options.sheikahStyle ?? 'regular';
  const stroke = options.strokeColor || 'currentColor';
  const glyphSet = SHEIKAH_GLYPHS[style] || SHEIKAH_GLYPHS.regular;
  const normalized = normalizeSheikahText(text);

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

      const glyph = glyphSet[ch];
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Alphabet Sheikah Breath of the Wild">${parts.join('')}</svg>`;
}

export default {
  id: 'sheikah_botw',
  name: 'Langage Sheikah (Breath of the Wild)',
  capability: 'symbolic_visual',
  settings: SHEIKAH_SETTINGS,
  transform: (text: string, options?: SheikahOptions) => encodeSheikah(text, options),
  encode: encodeSheikah,
  decode: decodeSheikah,
  renderSvg: renderSheikahSVG,
};
