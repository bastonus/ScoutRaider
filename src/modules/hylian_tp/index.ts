/**
 * Hylian (Twilight Princess — The Legend of Zelda) Cipher Module
 * Source fonts & vector outlines: TPHylian-{GCN,Wii}{Regular,Bold}.otf
 * - Authentic GameCube (GCN) & mirrored Wii variants in Regular and Bold
 * - Supports A-Z, a-z, and punctuation (! , . : ;)
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import { HYLIAN_TP_GLYPHS, type HylianTpStyle } from './hylianTpGlyphs';

export type { HylianTpStyle };
export type HylianTpMode = 'svg' | 'font';

export const HYLIAN_TP_SETTINGS: ModuleSettingField[] = [
  {
    key: 'hylianTpMode',
    label: 'Rendu Hylian (Twilight Princess)',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (glyphes Twilight Princess)' },
      { value: 'font', label: 'Police OTF (TP Hylian GCN / Wii)' },
    ],
  },
  {
    key: 'hylianTpStyle',
    label: 'Édition & graisse',
    type: 'select',
    defaultValue: 'gcn_regular',
    renderAsFontPicker: true,
    options: [
      { value: 'gcn_regular', label: 'GameCube (GCN) — Regular', fontClass: 'font-hylian-tp-gcn', previewText: 'SCOUT RAIDER', previewNote: 'GCN Regular' },
      { value: 'gcn_bold', label: 'GameCube (GCN) — Bold', fontClass: 'font-hylian-tp-gcn-bold', previewText: 'SCOUT RAIDER', previewNote: 'GCN Bold' },
      { value: 'wii_regular', label: 'Wii Miroir — Regular', fontClass: 'font-hylian-tp-wii', previewText: 'SCOUT RAIDER', previewNote: 'Wii Regular' },
      { value: 'wii_bold', label: 'Wii Miroir — Bold', fontClass: 'font-hylian-tp-wii-bold', previewText: 'SCOUT RAIDER', previewNote: 'Wii Bold' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface HylianTpOptions {
  hylianTpMode?: HylianTpMode;
  hylianTpStyle?: HylianTpStyle;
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

export function normalizeHylianTpText(text: string): string {
  return normalizeAccents(text)
    .replace(/[^A-Za-z!,.:; \n]/g, ' ')
    .replace(/ {2,}/g, ' ');
}

export function encodeHylianTp(text: string, options: HylianTpOptions = {}): string {
  if (options.decode) return decodeHylianTp(text);
  return normalizeHylianTpText(text);
}

export function decodeHylianTp(cipher: string): string {
  return normalizeHylianTpText(cipher).trim();
}

export function getHylianTpFontClass(style: HylianTpStyle = 'gcn_regular'): string {
  if (style === 'gcn_bold') return 'font-hylian-tp-gcn-bold';
  if (style === 'wii_regular') return 'font-hylian-tp-wii';
  if (style === 'wii_bold') return 'font-hylian-tp-wii-bold';
  return 'font-hylian-tp-gcn';
}

export function renderHylianTpSVG(
  text: string,
  options: {
    hylianTpStyle?: HylianTpStyle;
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const style: HylianTpStyle = options.hylianTpStyle ?? 'gcn_regular';
  const stroke = options.strokeColor || 'currentColor';
  const glyphSet = HYLIAN_TP_GLYPHS[style] || HYLIAN_TP_GLYPHS.gcn_regular;
  const normalized = normalizeHylianTpText(text);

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

      const glyph = glyphSet[ch];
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Alphabet Hylian Twilight Princess">${parts.join('')}</svg>`;
}

export default {
  id: 'hylian_tp',
  name: 'Hylian (Twilight Princess)',
  capability: 'alphabetic',
  settings: HYLIAN_TP_SETTINGS,
  transform: (text: string, options?: HylianTpOptions) => encodeHylianTp(text, options),
  encode: encodeHylianTp,
  decode: decodeHylianTp,
  renderSvg: renderHylianTpSVG,
};
