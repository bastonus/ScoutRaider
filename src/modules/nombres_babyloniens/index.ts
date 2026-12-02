import { type ModuleSettingField } from '../utils';

export interface BabylonianOptions {
  renderMode?: 'svg' | 'text';
  babylonianTextStyle?: 'wedges' | 'sexagesimal';
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const BABYLONIAN_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Cunéiforme vectoriel SVG' },
      { value: 'text', label: 'Notation texte (Unicode / base 60)' },
    ],
  },
  {
    key: 'babylonianTextStyle',
    label: 'Format texte',
    type: 'select',
    defaultValue: 'wedges',
    options: [
      { value: 'wedges', label: 'Chevrons & clous (𒌋 / < ▼)' },
      { value: 'sexagesimal', label: 'Base 60 séparée (33;4)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les valeurs sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

function toBase60Digits(n: number): number[] {
  if (!Number.isFinite(n) || n < 0) return [0];
  let v = Math.floor(n);
  if (v === 0) return [0];
  const digits: number[] = [];
  while (v > 0) {
    digits.unshift(v % 60);
    v = Math.floor(v / 60);
  }
  return digits;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeBabylonian(text: string, options: BabylonianOptions = {}): string {
  if (options.decode) return decodeBabylonian(text);
  const style = options.babylonianTextStyle ?? 'wedges';
  return text.replace(/\d+/g, (numStr) => {
    const digits = toBase60Digits(parseInt(numStr, 10));
    if (style === 'sexagesimal') {
      return `[${digits.join(';')}]`;
    }
    return digits
      .map((d) => {
        if (d === 0) return '⫽';
        const tens = Math.floor(d / 10);
        const ones = d % 10;
        return '<'.repeat(tens) + '▼'.repeat(ones);
      })
      .join('·');
  });
}

export function decodeBabylonian(text: string): string {
  // Decode [a;b;c] sexagesimal blocks
  let out = text.replace(/\[(\d+(?:;\d+)*)\]/g, (_m, inner: string) => {
    const digits = inner.split(';').map((x) => parseInt(x, 10));
    return String(digits.reduce((acc, d) => acc * 60 + d, 0));
  });
  // Decode wedge groups like <<<▼▼▼▼·▼
  out = out.replace(/(?:[<‹𒌋]+[▼|𒐕]*|[▼|𒐕]+|⫽)(?:·(?:[<‹𒌋]+[▼|𒐕]*|[▼|𒐕]+|⫽))*/g, (seq) => {
    const groups = seq.split('·');
    let total = 0;
    for (const g of groups) {
      if (g === '⫽') {
        total = total * 60;
        continue;
      }
      const tens = (g.match(/[<‹𒌋]/g) || []).length;
      const ones = (g.match(/[▼|𒐕]/g) || []).length;
      total = total * 60 + tens * 10 + ones;
    }
    return String(total);
  });
  return out;
}

function drawNailWedge(x: number, y: number, h: number, stroke: string): string {
  // Inverted wedge head + stem
  return `<polygon points="${(x - 2.2).toFixed(1)},${y.toFixed(1)} ${(x + 2.2).toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${(y + 4.8).toFixed(1)}" fill="${stroke}"/><line x1="${x.toFixed(1)}" y1="${(y + 3.8).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y + h).toFixed(1)}" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round"/>`;
}

function drawCornerWedge(x: number, y: number, stroke: string): string {
  // Winkelhaken '<' wedge
  return `<polygon points="${x.toFixed(1)},${(y + 4).toFixed(1)} ${(x + 5.8).toFixed(1)},${y.toFixed(1)} ${(x + 3.4).toFixed(1)},${(y + 4).toFixed(1)} ${(x + 5.8).toFixed(1)},${(y + 8).toFixed(1)}" fill="${stroke}"/>`;
}

export function renderBabylonianSVG(text: string, options: BabylonianOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);

  const tokens = text.split(/(\s+|\d+)/).filter(Boolean);
  const parts: string[] = [];
  let cx = 5;
  const totalH = showLabels ? 44 : 32;

  for (const tok of tokens) {
    if (/^\s+$/.test(tok)) {
      cx += 9;
      continue;
    }
    if (!/^\d+$/.test(tok)) {
      parts.push(
        `<text x="${(cx + 4).toFixed(1)}" y="21" font-size="13" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(tok)}</text>`,
      );
      cx += tok.length * 8 + 4;
      continue;
    }

    const base60 = toBase60Digits(parseInt(tok, 10));
    const numStartX = cx;

    base60.forEach((d, posIdx) => {
      if (posIdx > 0) cx += 6;
      if (d === 0) {
        // Double diagonal zero placeholder
        parts.push(
          `<line x1="${cx + 1}" y1="20" x2="${cx + 5}" y2="10" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>`,
          `<line x1="${cx + 6}" y1="20" x2="${cx + 10}" y2="10" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>`,
        );
        cx += 12;
        return;
      }

      const tens = Math.floor(d / 10);
      const ones = d % 10;

      if (tens > 0) {
        const cols = tens > 3 ? 2 : 1;
        for (let t = 0; t < tens; t++) {
          const tx = cx + (cols === 2 && t >= 3 ? 6.5 : 0);
          const ty = 4 + (t % 3) * 8;
          parts.push(drawCornerWedge(tx, ty, stroke));
        }
        cx += cols * 7.2 + (ones > 0 ? 2 : 0);
      }

      if (ones > 0) {
        const rows = Math.ceil(ones / 3);
        const cols = Math.min(3, ones);
        const h = rows === 1 ? 20 : rows === 2 ? 10.5 : 7;
        for (let o = 0; o < ones; o++) {
          const r = Math.floor(o / 3);
          const c = o % 3;
          const ox = cx + 2.5 + c * 5.2;
          const oy = 4 + r * (h + 1.5);
          parts.push(drawNailWedge(ox, oy, h, stroke));
        }
        cx += cols * 5.2 + 2;
      }
    });

    if (showLabels) {
      parts.push(
        `<text x="${((numStartX + cx) / 2).toFixed(1)}" y="39" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.78">${escapeXml(tok)}</text>`,
      );
    }
    cx += 8;
  }

  const totalW = Math.max(30, cx);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(totalW)} ${totalH}" width="${Math.ceil(totalW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Nombres babyloniens">${parts.join('')}</svg>`;
}

export default {
  id: 'nombres_babyloniens',
  name: 'Nombres babyloniens (Base 60)',
  capability: 'numeric',
  settings: BABYLONIAN_SETTINGS,
  encode: encodeBabylonian,
  decode: decodeBabylonian,
  renderSvg: renderBabylonianSVG,
};
