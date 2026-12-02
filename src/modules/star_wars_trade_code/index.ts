/**
 * Star Wars Trade Code (Neimoidian / Trade Federation Gunray) Cipher Module
 * Source font & vector outlines: TFGunray-Bold.otf (Ender Smith, CC-0 Public Domain)
 * - Supports A–Z, 0–9, and parentheses ()
 * - Dual rendering: crisp cubic Bézier SVG paths or TFGunray-Bold.otf webfont
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import { TRADE_CODE_GLYPHS } from './tradeCodeGlyphs';

export type TradeCodeMode = 'svg' | 'font';

export const TRADE_CODE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'tradeCodeMode',
    label: 'Rendu Trade Code',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (glyphes Neimoidiens)' },
      { value: 'font', label: 'Police TFGunray (TFGunray-Bold.otf)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les caractères sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface TradeCodeOptions {
  tradeCodeMode?: TradeCodeMode;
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

export function normalizeTradeCodeText(text: string): string {
  return normalizeAccents(text)
    .toUpperCase()
    .replace(/[^A-Z0-9() \n]/g, ' ')
    .replace(/ {2,}/g, ' ');
}

export function encodeTradeCode(
  text: string,
  options: TradeCodeOptions = {},
): string {
  if (options.decode) return decodeTradeCode(text);
  return normalizeTradeCodeText(text);
}

export function decodeTradeCode(cipher: string): string {
  return normalizeTradeCodeText(cipher).trim();
}

export function renderTradeCodeSVG(
  text: string,
  options: {
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const stroke = options.strokeColor || 'currentColor';
  const normalized = normalizeTradeCodeText(text);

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

      const glyph = TRADE_CODE_GLYPHS[ch];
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Star Wars Trade Code (TFGunray)">${parts.join('')}</svg>`;
}

export default {
  id: 'star_wars_trade_code',
  name: 'Star Wars Trade Code (Neimoidien)',
  capability: 'symbolic_visual',
  settings: TRADE_CODE_SETTINGS,
  transform: (text: string, options?: TradeCodeOptions) =>
    encodeTradeCode(text, options),
  encode: encodeTradeCode,
  decode: decodeTradeCode,
  renderSvg: renderTradeCodeSVG,
};
