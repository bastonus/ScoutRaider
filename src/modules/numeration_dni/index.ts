import { type ModuleSettingField } from '../utils';

export interface DniOptions {
  renderMode?: 'svg' | 'text';
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const DNI_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Glyphes D’ni vectoriels SVG' },
      { value: 'text', label: 'Base 25 texte ([1|17])' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les valeurs sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

function toBase25(n: number): number[] {
  let v = Math.max(0, Math.floor(n));
  if (v === 0) return [0];
  const digits: number[] = [];
  while (v > 0) {
    digits.unshift(v % 25);
    v = Math.floor(v / 25);
  }
  return digits;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeDni(text: string, options: DniOptions = {}): string {
  if (options.decode) return decodeDni(text);
  return text.replace(/\d+/g, (numStr) => {
    const digits = toBase25(parseInt(numStr, 10));
    return `[${digits.join('|')}]`;
  });
}

export function decodeDni(text: string): string {
  return text.replace(/\[(\d+(?:\|\d+)*)\]/g, (_m, inner: string) => {
    const digits = inner.split('|').map((x) => parseInt(x, 10));
    return String(digits.reduce((acc, d) => acc * 25 + d, 0));
  });
}

function drawUnitStroke(u: number, x: number, y: number, s: number, stroke: string): string {
  const cx = x + s / 2;
  const cy = y + s / 2;
  if (u === 1) {
    return `<line x1="${cx}" y1="${y + 2}" x2="${cx}" y2="${y + s - 2}" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>`;
  }
  if (u === 2) {
    return `<path d="M ${x + 3} ${y + 3} Q ${x + s * 0.72} ${cy} ${x + 3} ${y + s - 3}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>`;
  }
  if (u === 3) {
    return `<path d="M ${cx} ${y + 2} L ${cx} ${cy} M ${x + 3} ${cy} L ${x + s - 3} ${cy}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>`;
  }
  if (u === 4) {
    return `<path d="M ${x + 3} ${y + 3} Q ${cx} ${y + s * 0.6} ${x + s - 3} ${y + 3} M ${cx} ${y + s * 0.45} L ${cx} ${y + s - 2}" fill="none" stroke="${stroke}" stroke-width="1.9" stroke-linecap="round"/>`;
  }
  return '';
}

function drawFiveStroke(f: number, x: number, y: number, s: number, stroke: string): string {
  // Exact 90-degree rotated equivalents of 1..4 inside the square frame
  const cx = x + s / 2;
  const cy = y + s / 2;
  if (f === 1) {
    // 5 = horizontal midline
    return `<line x1="${x + 2}" y1="${cy}" x2="${x + s - 2}" y2="${cy}" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>`;
  }
  if (f === 2) {
    // 10 = downward curve from top corners
    return `<path d="M ${x + 3} ${y + s - 3} Q ${cx} ${y + s * 0.28} ${x + s - 3} ${y + s - 3}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>`;
  }
  if (f === 3) {
    // 15 = T rotated 90°
    return `<path d="M ${x + 2} ${cy} L ${cx} ${cy} M ${cx} ${y + 3} L ${cx} ${y + s - 3}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>`;
  }
  if (f === 4) {
    // 20 = rotated 4
    return `<path d="M ${x + s - 3} ${y + 3} Q ${x + s * 0.4} ${cy} ${x + s - 3} ${y + s - 3} M ${x + 2} ${cy} L ${x + s * 0.55} ${cy}" fill="none" stroke="${stroke}" stroke-width="1.9" stroke-linecap="round"/>`;
  }
  return '';
}

export function renderDniSVG(text: string, options: DniOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const tokens = text.split(/(\s+|\d+)/).filter(Boolean);
  const parts: string[] = [];
  let cx = 4;
  const size = 22;
  const gap = 3;
  const totalH = showLabels ? 40 : 28;

  for (const tok of tokens) {
    if (/^\s+$/.test(tok)) {
      cx += 8;
      continue;
    }
    if (!/^\d+$/.test(tok)) {
      parts.push(
        `<text x="${(cx + 4).toFixed(1)}" y="19" font-size="13" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(tok)}</text>`,
      );
      cx += tok.length * 8 + 4;
      continue;
    }

    const digits = toBase25(parseInt(tok, 10));
    const startX = cx;

    for (const d of digits) {
      parts.push(
        `<rect x="${cx}" y="3" width="${size}" height="${size}" rx="2" fill="none" stroke="${stroke}" stroke-width="1.35" opacity="0.65"/>`,
      );
      if (d === 0) {
        parts.push(`<circle cx="${cx + size / 2}" cy="${3 + size / 2}" r="2.1" fill="${stroke}"/>`);
      } else {
        const fives = Math.floor(d / 5);
        const units = d % 5;
        if (fives > 0) parts.push(drawFiveStroke(fives, cx, 3, size, stroke));
        if (units > 0) parts.push(drawUnitStroke(units, cx, 3, size, stroke));
      }
      cx += size + gap;
    }

    if (showLabels) {
      parts.push(
        `<text x="${((startX + cx - gap) / 2).toFixed(1)}" y="35" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.78">${escapeXml(tok)}</text>`,
      );
    }
    cx += 5;
  }

  const totalW = Math.max(30, cx);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(totalW)} ${totalH}" width="${Math.ceil(totalW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Numération D'ni">${parts.join('')}</svg>`;
}

export default {
  id: 'numeration_dni',
  name: "Numération D'ni (Myst Base 25)",
  capability: 'numeric',
  settings: DNI_SETTINGS,
  encode: encodeDni,
  decode: decodeDni,
  renderSvg: renderDniSVG,
};
