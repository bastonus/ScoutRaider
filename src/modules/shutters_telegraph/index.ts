import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface ShuttersOptions {
  renderMode?: 'svg' | 'text';
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const SHUTTERS_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Grilles 2×3 à volets SVG' },
      { value: 'text', label: 'Masques 6 bits (000001…)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les caractères sous les cadres',
    type: 'toggle',
    defaultValue: false,
  },
];

// 6 shutters in 2 columns × 3 rows -> 6-bit index 1..26 (A..Z), 27..36 (0..9)
const CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function charToCode(ch: string): number {
  const idx = CHARSET.indexOf(ch);
  return idx >= 0 ? idx + 1 : 0;
}

export function encodeShutters(text: string, options: ShuttersOptions = {}): string {
  if (options.decode) return decodeShutters(text);
  const clean = normalizeAccents(text).toUpperCase();
  return clean
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part)) return part.includes('\n') ? '\n' : '   ';
      return Array.from(part)
        .map((ch) => {
          const val = charToCode(ch);
          return val > 0 ? val.toString(2).padStart(6, '0') : ch;
        })
        .join(' ');
    })
    .join('');
}

export function decodeShutters(text: string): string {
  return text
    .split('\n')
    .map((line) =>
      line
        .split(/ {2,}/)
        .map((word) =>
          word
            .trim()
            .split(/\s+/)
            .map((tok) => {
              const bin = tok.replace(/[□·0]/g, '0').replace(/[■●1]/g, '1');
              if (/^[01]{6}$/.test(bin)) {
                const v = parseInt(bin, 2);
                if (v >= 1 && v <= CHARSET.length) return CHARSET[v - 1];
              }
              return tok;
            })
            .join(''),
        )
        .join(' '),
    )
    .join('\n');
}

export function renderShuttersSVG(text: string, options: ShuttersOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const clean = normalizeAccents(text).toUpperCase();

  const sw = 8;
  const sh = 7;
  const pad = 2.5;
  const frameW = sw * 2 + pad * 3;
  const frameH = sh * 3 + pad * 4;
  const gapX = 5;
  const rowH = showLabels ? frameH + 16 : frameH + 8;
  const lines = clean.split('\n');
  let maxW = 34;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 3 + rowIdx * rowH;
    let cx = 4;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 10;
        continue;
      }
      const val = charToCode(ch);
      if (val === 0) {
        parts.push(
          `<text x="${(cx + 4).toFixed(1)}" y="${(oy + 20).toFixed(1)}" font-size="13" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(ch)}</text>`,
        );
        cx += 12;
        continue;
      }

      parts.push(
        `<rect x="${cx}" y="${oy}" width="${frameW}" height="${frameH}" rx="2" fill="none" stroke="${stroke}" stroke-width="1.2" opacity="0.55"/>`,
      );

      // Bits 5..0 placed row-by-row (2 cols × 3 rows)
      for (let i = 0; i < 6; i++) {
        const bit = (val >> (5 - i)) & 1;
        const row = Math.floor(i / 2);
        const col = i % 2;
        const bx = cx + pad + col * (sw + pad);
        const by = oy + pad + row * (sh + pad);
        if (bit === 1) {
          parts.push(
            `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${sw}" height="${sh}" rx="1" fill="${stroke}"/>`,
          );
        } else {
          parts.push(
            `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${sw}" height="${sh}" rx="1" fill="none" stroke="${stroke}" stroke-width="0.9" opacity="0.35"/>`,
          );
        }
      }

      if (showLabels) {
        parts.push(
          `<text x="${(cx + frameW / 2).toFixed(1)}" y="${(oy + frameH + 10).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.78">${escapeXml(ch)}</text>`,
        );
      }
      cx += frameW + gapX;
    }
    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(38, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Télégraphe à volets">${parts.join('')}</svg>`;
}

export default {
  id: 'shutters_telegraph',
  name: 'Télégraphe à volets (Shutters)',
  capability: 'alphanumeric',
  settings: SHUTTERS_SETTINGS,
  encode: encodeShutters,
  decode: decodeShutters,
  renderSvg: renderShuttersSVG,
};
