import { type ModuleSettingField } from '../utils';

export interface EgyptianOptions {
  renderMode?: 'svg' | 'text';
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const EGYPTIAN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Hiéroglyphes vectoriels SVG' },
      { value: 'text', label: 'Hiéroglyphes Unicode (𓏺𓎆𓍢𓆼)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les valeurs sous les hiéroglyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

const POWERS: ReadonlyArray<{ value: number; glyph: string }> = [
  { value: 1000000, glyph: '𓁨' },
  { value: 100000, glyph: '𓆐' },
  { value: 10000, glyph: '𓂭' },
  { value: 1000, glyph: '𓆼' },
  { value: 100, glyph: '𓍢' },
  { value: 10, glyph: '𓎆' },
  { value: 1, glyph: '𓏺' },
];

const GLYPH_TO_VAL: Record<string, number> = {
  '𓁨': 1000000,
  '𓆐': 100000,
  '𓂭': 10000,
  '𓆼': 1000,
  '𓍢': 100,
  '𓎆': 10,
  '𓏺': 1,
  '𓄤': 0,
};

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeEgyptian(text: string, options: EgyptianOptions = {}): string {
  if (options.decode) return decodeEgyptian(text);
  return text.replace(/\d+/g, (numStr) => {
    let val = parseInt(numStr, 10);
    if (val === 0) return '𓄤';
    if (val >= 10000000) {
      return numStr
        .split('')
        .map((d) => (d === '0' ? '𓄤' : '𓏺'.repeat(Number(d))))
        .join('·');
    }
    let out = '';
    for (const { value, glyph } of POWERS) {
      const count = Math.floor(val / value);
      if (count > 0) {
        out += glyph.repeat(count);
        val %= value;
      }
    }
    return out;
  });
}

export function decodeEgyptian(text: string): string {
  return text.replace(/[𓁨𓆐𓂭𓆼𓍢𓎆𓏺𓄤]+/g, (seq) => {
    if (seq === '𓄤') return '0';
    let sum = 0;
    for (const ch of Array.from(seq)) {
      sum += GLYPH_TO_VAL[ch] ?? 0;
    }
    return String(sum);
  });
}

function drawEgyptianUnit(value: number, x: number, y: number, stroke: string): { svg: string; w: number } {
  switch (value) {
    case 0: // Nefer (zero)
      return {
        w: 14,
        svg: `<circle cx="${x + 7}" cy="${y + 18}" r="4.5" fill="none" stroke="${stroke}" stroke-width="1.6"/><line x1="${x + 7}" y1="${y + 3}" x2="${x + 7}" y2="${y + 13.5}" stroke="${stroke}" stroke-width="1.6"/><line x1="${x + 3.5}" y1="${y + 7}" x2="${x + 10.5}" y2="${y + 7}" stroke="${stroke}" stroke-width="1.6"/>`,
      };
    case 1: // Stroke
      return {
        w: 5,
        svg: `<line x1="${x + 2.5}" y1="${y + 3}" x2="${x + 2.5}" y2="${y + 23}" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round"/>`,
      };
    case 10: // Heel bone arch
      return {
        w: 12,
        svg: `<path d="M ${x + 2} ${y + 23} L ${x + 2} ${y + 11} A 4 6 0 0 1 ${x + 10} ${y + 11} L ${x + 10} ${y + 23}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>`,
      };
    case 100: // Coiled rope
      return {
        w: 14,
        svg: `<path d="M ${x + 5} ${y + 15} C ${x + 5} ${y + 10}, ${x + 10} ${y + 10}, ${x + 10} ${y + 14} C ${x + 10} ${y + 19}, ${x + 2} ${y + 19}, ${x + 2} ${y + 12} C ${x + 2} ${y + 4}, ${x + 12} ${y + 4}, ${x + 12} ${y + 13} L ${x + 12} ${y + 23}" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>`,
      };
    case 1000: // Lotus flower
      return {
        w: 15,
        svg: `<path d="M ${x + 7.5} ${y + 23} L ${x + 7.5} ${y + 12} M ${x + 3} ${y + 12} Q ${x + 7.5} ${y + 2} ${x + 12} ${y + 12} Z M ${x + 2} ${y + 8} L ${x + 7.5} ${y + 12} L ${x + 13} ${y + 8}" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>`,
      };
    case 10000: // Bent finger
      return {
        w: 12,
        svg: `<path d="M ${x + 4} ${y + 23} L ${x + 4} ${y + 8} Q ${x + 4} ${y + 3} ${x + 9} ${y + 5} Q ${x + 10} ${y + 9} ${x + 6.5} ${y + 11}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>`,
      };
    case 100000: // Tadpole
      return {
        w: 15,
        svg: `<ellipse cx="${x + 10}" cy="${y + 9}" rx="4" ry="3.2" fill="${stroke}"/><path d="M ${x + 7} ${y + 11} Q ${x + 2} ${y + 16} ${x + 4} ${y + 23}" fill="none" stroke="${stroke}" stroke-width="1.7" stroke-linecap="round"/>`,
      };
    default: // 1,000,000 Heh raised arms
      return {
        w: 16,
        svg: `<circle cx="${x + 8}" cy="${y + 6}" r="2.3" fill="${stroke}"/><path d="M ${x + 8} ${y + 8.5} L ${x + 8} ${y + 18} L ${x + 4} ${y + 23} M ${x + 8} ${y + 18} L ${x + 12} ${y + 23} M ${x + 2} ${y + 4} L ${x + 2} ${y + 12} L ${x + 14} ${y + 12} L ${x + 14} ${y + 4}" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
      };
  }
}

export function renderEgyptianSVG(text: string, options: EgyptianOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const tokens = text.split(/(\s+|\d+)/).filter(Boolean);
  const parts: string[] = [];
  let cx = 4;
  const totalH = showLabels ? 42 : 30;

  for (const tok of tokens) {
    if (/^\s+$/.test(tok)) {
      cx += 8;
      continue;
    }
    if (!/^\d+$/.test(tok)) {
      parts.push(
        `<text x="${(cx + 4).toFixed(1)}" y="20" font-size="13" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(tok)}</text>`,
      );
      cx += tok.length * 8 + 4;
      continue;
    }

    let val = parseInt(tok, 10);
    const numStart = cx;
    if (val === 0) {
      const g = drawEgyptianUnit(0, cx, 2, stroke);
      parts.push(g.svg);
      cx += g.w + 2;
    } else {
      for (const { value } of POWERS) {
        const count = Math.floor(val / value);
        if (count > 0) {
          for (let k = 0; k < count; k++) {
            const g = drawEgyptianUnit(value, cx, 2, stroke);
            parts.push(g.svg);
            cx += g.w + 1.5;
          }
          val %= value;
          cx += 2;
        }
      }
    }

    if (showLabels) {
      parts.push(
        `<text x="${((numStart + cx) / 2).toFixed(1)}" y="38" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.78">${escapeXml(tok)}</text>`,
      );
    }
    cx += 6;
  }

  const totalW = Math.max(30, cx);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(totalW)} ${totalH}" width="${Math.ceil(totalW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Numération égyptienne">${parts.join('')}</svg>`;
}

export default {
  id: 'numeration_egyptienne',
  name: 'Numération égyptienne',
  capability: 'numeric',
  settings: EGYPTIAN_SETTINGS,
  encode: encodeEgyptian,
  decode: decodeEgyptian,
  renderSvg: renderEgyptianSVG,
};
