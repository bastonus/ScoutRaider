import { normalizeAccents, type ModuleSettingField } from '../utils';

export type RgbOutputFormat = 'hex' | 'rgb';

export interface KleurenRgbOptions {
  renderMode?: 'svg' | 'text';
  rgbFormat?: RgbOutputFormat;
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const KLEUREN_RGB_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Pastilles couleur SVG' },
      { value: 'text', label: 'Codes texte (#RRGGBB / RGB)' },
    ],
  },
  {
    key: 'rgbFormat',
    label: 'Format texte',
    type: 'select',
    defaultValue: 'hex',
    options: [
      { value: 'hex', label: 'Hexadécimal (#000080)' },
      { value: 'rgb', label: 'Triplet (0,0,128)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les couleurs',
    type: 'toggle',
    defaultValue: false,
  },
];

const LEVELS = [0, 128, 255] as const;
const RGB_ENTRIES: Array<{ letter: string; r: number; g: number; b: number; hex: string }> = [];
const HEX_TO_LETTER: Record<string, string> = {};

function toHex2(n: number): string {
  return n.toString(16).toUpperCase().padStart(2, '0');
}

// 27 triples excluding (0,0,0) -> indices 1..26 map cleanly to A..Z
for (let i = 1; i <= 26; i++) {
  const r = LEVELS[Math.floor(i / 9)];
  const g = LEVELS[Math.floor((i % 9) / 3)];
  const b = LEVELS[i % 3];
  const hex = `#${toHex2(r)}${toHex2(g)}${toHex2(b)}`;
  const letter = String.fromCharCode(64 + i);
  RGB_ENTRIES.push({ letter, r, g, b, hex });
  HEX_TO_LETTER[hex] = letter;
}

function snapLevel(v: number): number {
  if (v < 64) return 0;
  if (v < 192) return 128;
  return 255;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeKleurenRgb(text: string, options: KleurenRgbOptions = {}): string {
  if (options.decode) return decodeKleurenRgb(text);
  const clean = normalizeAccents(text).toUpperCase();
  const fmt = options.rgbFormat ?? 'hex';
  return clean
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part)) return part.includes('\n') ? '\n' : '  ';
      const tokens: string[] = [];
      for (const ch of part) {
        const idx = ch.charCodeAt(0) - 65;
        if (idx >= 0 && idx < 26) {
          const e = RGB_ENTRIES[idx];
          tokens.push(fmt === 'rgb' ? `(${e.r},${e.g},${e.b})` : e.hex);
        } else {
          tokens.push(ch);
        }
      }
      return tokens.join(' ');
    })
    .join('');
}

export function decodeKleurenRgb(text: string): string {
  // Replace #RRGGBB hex tokens or (r,g,b) triples
  let out = text.replace(/#([0-9a-fA-F]{6})/g, (m, hex6: string) => {
    const r = snapLevel(parseInt(hex6.slice(0, 2), 16));
    const g = snapLevel(parseInt(hex6.slice(2, 4), 16));
    const b = snapLevel(parseInt(hex6.slice(4, 6), 16));
    const norm = `#${toHex2(r)}${toHex2(g)}${toHex2(b)}`;
    return HEX_TO_LETTER[norm] ?? m;
  });
  out = out.replace(/\(?\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)?/g, (m, rs, gs, bs) => {
    const r = snapLevel(Number(rs));
    const g = snapLevel(Number(gs));
    const b = snapLevel(Number(bs));
    const norm = `#${toHex2(r)}${toHex2(g)}${toHex2(b)}`;
    return HEX_TO_LETTER[norm] ?? m;
  });
  // Collapse single separating spaces between decoded single letters while keeping 2+ spaces as word gaps
  return out
    .split('\n')
    .map((line) =>
      line
        .split(/ {2,}/)
        .map((w) => w.replace(/\s+/g, ''))
        .join(' '),
    )
    .join('\n');
}

export function renderKleurenRgbSVG(text: string, options: KleurenRgbOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const clean = normalizeAccents(text).toUpperCase();

  const size = 22;
  const gap = 4;
  const rowH = showLabels ? 36 : 26;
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
      const idx = ch.charCodeAt(0) - 65;
      if (idx < 0 || idx >= 26) {
        parts.push(
          `<text x="${(cx + 6).toFixed(1)}" y="${(oy + 16).toFixed(1)}" text-anchor="middle" font-size="13" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(ch)}</text>`,
        );
        cx += 13;
        continue;
      }
      const e = RGB_ENTRIES[idx];
      parts.push(
        `<rect x="${cx.toFixed(1)}" y="${oy.toFixed(1)}" width="${size}" height="${size}" rx="4" fill="${e.hex}" stroke="#64748b" stroke-width="1.1"><title>${e.letter} (${e.hex})</title></rect>`,
      );
      if (showLabels) {
        parts.push(
          `<text x="${(cx + size / 2).toFixed(1)}" y="${(oy + size + 10).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.75">${escapeXml(ch)}</text>`,
        );
      }
      cx += size + gap;
    }
    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(30, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Couleurs RGB">${parts.join('')}</svg>`;
}

export default {
  id: 'kleuren_rgb',
  name: 'Couleurs RGB (Kleuren RGB)',
  capability: 'alphabetic',
  settings: KLEUREN_RGB_SETTINGS,
  encode: encodeKleurenRgb,
  decode: decodeKleurenRgb,
  renderSvg: renderKleurenRgbSVG,
};
