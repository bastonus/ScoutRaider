import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface Code39Options {
  renderMode?: 'svg' | 'text';
  code39Delimiters?: boolean;
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const CODE39_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Code-barres Code 39 SVG' },
      { value: 'text', label: 'Motifs barres/espaces (n/w)' },
    ],
  },
  {
    key: 'code39Delimiters',
    label: 'Ajouter délimiteurs Start/Stop (*)',
    type: 'toggle',
    defaultValue: false,
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher le texte sous les barres',
    type: 'toggle',
    defaultValue: false,
  },
];

// Official ISO/IEC 16388 Code 39 9-element patterns (alternating bar/space starting with bar: n=narrow, w=wide)
const CODE39_TABLE: Record<string, string> = {
  '0': 'nnnwwnwnn',
  '1': 'wnnwnnnnw',
  '2': 'nnwwnnnnw',
  '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw',
  '5': 'wnnwwnnnn',
  '6': 'nnwwwnnnn',
  '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn',
  '9': 'nnwwnnwnn',
  A: 'wnnnnwnnw',
  B: 'nnwnnwnnw',
  C: 'wnwnnwnnn',
  D: 'nnnnwwnnw',
  E: 'wnnnwwnnn',
  F: 'nnwnwwnnn',
  G: 'nnnnnwwnw',
  H: 'wnnnnwwnn',
  I: 'nnwnnwwnn',
  J: 'nnnnwwwnn',
  K: 'wnnnnnnww',
  L: 'nnwnnnnww',
  M: 'wnwnnnnwn',
  N: 'nnnnwnnww',
  O: 'wnnnwnnwn',
  P: 'nnwnwnnwn',
  Q: 'nnnnnnwww',
  R: 'wnnnnnwwn',
  S: 'nnwnnnwwn',
  T: 'nnnnwnwwn',
  U: 'wwnnnnnnw',
  V: 'nwwnnnnnw',
  W: 'wwwnnnnnn',
  X: 'nwnnwnnnw',
  Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw',
  '.': 'wwnnnnwnn',
  ' ': 'nwwnnnwnn',
  '$': 'nwnwnwnnn',
  '/': 'nwnwnnnwn',
  '+': 'nwnnnwnwn',
  '%': 'nnnwnwnwn',
  '*': 'nwnnwnwnn',
};

const REVERSE_CODE39: Record<string, string> = Object.fromEntries(
  Object.entries(CODE39_TABLE).map(([ch, pat]) => [pat, ch]),
);

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeCode39(text: string, options: Code39Options = {}): string {
  if (options.decode) return decodeCode39(text);
  const clean = normalizeAccents(text).toUpperCase().replace(/\*/g, '');
  const seq = options.code39Delimiters && clean ? `*${clean}*` : clean;
  return Array.from(seq)
    .map((ch) => CODE39_TABLE[ch] ?? ch)
    .join(' ');
}

export function decodeCode39(text: string): string {
  const decoded = text
    .trim()
    .split(/\s+/)
    .map((tok) => {
      const norm = tok.toLowerCase().replace(/0/g, 'n').replace(/1/g, 'w');
      return REVERSE_CODE39[norm] ?? tok;
    })
    .join('');
  return decoded.replace(/^\*+|\*+$/g, '');
}

export function renderCode39SVG(text: string, options: Code39Options = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const clean = normalizeAccents(text).toUpperCase().replace(/\*/g, '');
  if (!clean) return '';

  const chars = options.code39Delimiters ? Array.from(`*${clean}*`) : Array.from(clean);
  const narrowW = 1.6;
  const wideW = 4.0;
  const interGap = 1.6;
  const barH = 34;
  const totalH = showLabels ? barH + 16 : barH + 6;
  const parts: string[] = [];
  let cx = 5;

  chars.forEach((ch, idx) => {
    const pat = CODE39_TABLE[ch];
    if (!pat) {
      parts.push(
        `<text x="${(cx + 4).toFixed(1)}" y="${(barH / 2 + 6).toFixed(1)}" font-size="13" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(ch)}</text>`,
      );
      cx += 12;
      return;
    }

    const startX = cx;
    for (let i = 0; i < 9; i++) {
      const w = pat[i] === 'w' ? wideW : narrowW;
      if (i % 2 === 0) {
        parts.push(
          `<rect x="${cx.toFixed(2)}" y="3" width="${w.toFixed(2)}" height="${barH}" fill="${stroke}"/>`,
        );
      }
      cx += w;
    }
    const charW = cx - startX;
    if (showLabels) {
      parts.push(
        `<text x="${(startX + charW / 2).toFixed(1)}" y="${(barH + 13).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.82">${escapeXml(ch === ' ' ? '␣' : ch)}</text>`,
      );
    }
    if (idx < chars.length - 1) cx += interGap;
  });

  const totalW = Math.max(30, cx + 5);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(totalW)} ${totalH}" width="${Math.ceil(totalW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Code-barres Code 39">${parts.join('')}</svg>`;
}

export default {
  id: 'code_barres_code_39',
  name: 'Code-barres Code 39',
  capability: 'alphanumeric',
  settings: CODE39_SETTINGS,
  encode: encodeCode39,
  decode: decodeCode39,
  renderSvg: renderCode39SVG,
};
