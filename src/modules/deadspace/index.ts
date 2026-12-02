/**
 * Dead Space (Unitology Script) Cipher Module
 * Source font & vector outlines: DeadSpace_Unitology_V2.2.ttf (Kira Polyarush)
 * - Supports A-Z (case-insensitive), 0-9 (0 represents 10), ?, !, and special symbols @ (DBL LTR), $ (SS), % (TH)
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import { DEADSPACE_GLYPHS } from './deadspaceGlyphs';

export type DeadspaceMode = 'svg' | 'font';

export const DEADSPACE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'deadspaceMode',
    label: 'Rendu Unitologie',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (glyphes Unitologie)' },
      { value: 'font', label: 'Police Dead Space (DeadSpace_Unitology_V2.2.ttf)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface DeadspaceOptions {
  deadspaceMode?: DeadspaceMode;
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

export function normalizeDeadspaceText(text: string): string {
  return normalizeAccents(text)
    .toUpperCase()
    .replace(/[^A-Z0-9?!@$% \n]/g, ' ')
    .replace(/ {2,}/g, ' ');
}

export function encodeDeadspace(
  text: string,
  options: DeadspaceOptions = {},
): string {
  if (options.decode) return decodeDeadspace(text);
  return normalizeDeadspaceText(text);
}

export function decodeDeadspace(cipher: string): string {
  return normalizeDeadspaceText(cipher).trim();
}

export function renderDeadspaceSVG(
  text: string,
  options: {
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const stroke = options.strokeColor || 'currentColor';
  const normalized = normalizeDeadspaceText(text);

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

      const glyph = DEADSPACE_GLYPHS[ch];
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Alphabet Unitologue Dead Space">${parts.join('')}</svg>`;
}

export default {
  id: 'deadspace',
  name: 'Dead Space (Unitologie)',
  capability: 'symbolic_visual',
  settings: DEADSPACE_SETTINGS,
  transform: (text: string, options?: DeadspaceOptions) =>
    encodeDeadspace(text, options),
  encode: encodeDeadspace,
  decode: decodeDeadspace,
  renderSvg: renderDeadspaceSVG,
};
