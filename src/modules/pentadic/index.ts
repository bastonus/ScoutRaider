import { type ModuleSettingField } from '../utils';

export type PentadicMode = 'digits' | 'base20';

export interface PentadicOptions {
  renderMode?: 'svg' | 'text';
  pentadicMode?: PentadicMode;
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const PENTADIC_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Bâtons pentadiques SVG' },
      { value: 'text', label: 'Notation texte (V, I, X)' },
    ],
  },
  {
    key: 'pentadicMode',
    label: 'Système numérique',
    type: 'select',
    defaultValue: 'digits',
    options: [
      { value: 'digits', label: 'Chiffre par chiffre (0–9)' },
      { value: 'base20', label: 'Calendrier nordique (base 20 : 0–19)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les valeurs sous les bâtons',
    type: 'toggle',
    defaultValue: false,
  },
];

function toPentadicTokens(n: number, mode: PentadicMode): number[] {
  if (mode === 'base20') {
    let v = Math.max(0, Math.floor(n));
    if (v === 0) return [0];
    const out: number[] = [];
    while (v > 0) {
      out.unshift(v % 20);
      v = Math.floor(v / 20);
    }
    return out;
  }
  return String(Math.max(0, Math.floor(n)))
    .split('')
    .map((d) => Number(d));
}

function staveToText(val: number): string {
  if (val === 0) return 'Φ';
  const tens = Math.floor(val / 10);
  const rem = val % 10;
  const fives = Math.floor(rem / 5);
  const ones = rem % 5;
  return 'X'.repeat(tens) + 'V'.repeat(fives) + '|'.repeat(ones);
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodePentadic(text: string, options: PentadicOptions = {}): string {
  if (options.decode) return decodePentadic(text, options);
  const mode = options.pentadicMode ?? 'digits';
  return text.replace(/\d+/g, (numStr) => {
    const vals = toPentadicTokens(parseInt(numStr, 10), mode);
    const enc = vals.map(staveToText).join('-');
    return `[${enc}]`;
  });
}

export function decodePentadic(text: string, options: PentadicOptions = {}): string {
  const mode = options.pentadicMode ?? 'digits';
  return text.replace(/\[([XV|Φ-]+)\]/g, (_m, inner: string) => {
    const parts = inner.split('-').map((tok) => {
      if (tok === 'Φ') return 0;
      const xCount = (tok.match(/X/g) || []).length;
      const vCount = (tok.match(/V/g) || []).length;
      const iCount = (tok.match(/\|/g) || []).length;
      return xCount * 10 + vCount * 5 + iCount;
    });
    if (mode === 'base20') {
      return String(parts.reduce((acc, v) => acc * 20 + v, 0));
    }
    return parts.map(String).join('');
  });
}

function drawPentadicStave(val: number, cx: number, oy: number, stroke: string): { svg: string; w: number } {
  const stemX = cx + 6;
  const topY = oy + 3;
  const botY = oy + 27;
  const parts: string[] = [
    `<line x1="${stemX}" y1="${topY}" x2="${stemX}" y2="${botY}" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>`,
  ];

  if (val === 0) {
    parts.push(
      `<circle cx="${stemX}" cy="${(topY + botY) / 2}" r="4.2" fill="none" stroke="${stroke}" stroke-width="1.8"/>`,
    );
    return { svg: parts.join(''), w: 14 };
  }

  let y = topY + 2;
  const tens = Math.floor(val / 10);
  const rem = val % 10;
  const fives = Math.floor(rem / 5);
  const ones = rem % 5;

  for (let t = 0; t < tens; t++) {
    // Full double-sided cross / chevron bar for 10
    parts.push(
      `<path d="M ${stemX - 4.5} ${y} L ${stemX + 4.5} ${y + 4} M ${stemX - 4.5} ${y + 4} L ${stemX + 4.5} ${y}" fill="none" stroke="${stroke}" stroke-width="1.9" stroke-linecap="round"/>`,
    );
    y += 6.5;
  }
  for (let f = 0; f < fives; f++) {
    // Hooked quinary stave wing on right side for 5
    parts.push(
      `<path d="M ${stemX} ${y} L ${stemX + 6.5} ${y + 3} L ${stemX} ${y + 6}" fill="none" stroke="${stroke}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
    );
    y += 7.5;
  }
  for (let i = 0; i < ones; i++) {
    parts.push(
      `<line x1="${stemX}" y1="${y}" x2="${stemX + 6}" y2="${y}" stroke="${stroke}" stroke-width="1.9" stroke-linecap="round"/>`,
    );
    y += 3.6;
  }

  return { svg: parts.join(''), w: 15 };
}

export function renderPentadicSVG(text: string, options: PentadicOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const mode = options.pentadicMode ?? 'digits';
  const tokens = text.split(/(\s+|\d+)/).filter(Boolean);
  const parts: string[] = [];
  let cx = 4;
  const totalH = showLabels ? 42 : 32;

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

    const vals = toPentadicTokens(parseInt(tok, 10), mode);
    const numStart = cx;
    for (const v of vals) {
      const g = drawPentadicStave(v, cx, 1, stroke);
      parts.push(g.svg);
      cx += g.w + 2;
    }
    if (showLabels) {
      parts.push(
        `<text x="${((numStart + cx - 2) / 2).toFixed(1)}" y="39" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.78">${escapeXml(tok)}</text>`,
      );
    }
    cx += 6;
  }

  const totalW = Math.max(30, cx);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(totalW)} ${totalH}" width="${Math.ceil(totalW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Chiffres pentadiques">${parts.join('')}</svg>`;
}

export default {
  id: 'pentadic',
  name: 'Chiffres pentadiques (Pentadic)',
  capability: 'numeric',
  settings: PENTADIC_SETTINGS,
  encode: encodePentadic,
  decode: decodePentadic,
  renderSvg: renderPentadicSVG,
};
