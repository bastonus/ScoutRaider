import { type ModuleSettingField } from '../utils';

export interface KartrakOptions {
  renderMode?: 'svg' | 'text';
  kartrakGuards?: boolean;
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const KARTRAK_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Plaques KarTrak SVG' },
      { value: 'text', label: 'Paires de couleurs (RR BB WW…)' },
    ],
  },
  {
    key: 'kartrakGuards',
    label: 'Inclure barres Start / Stop',
    type: 'toggle',
    defaultValue: false,
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les chiffres sous les bandes',
    type: 'toggle',
    defaultValue: false,
  },
];

type BandColor = 'R' | 'B' | 'W' | 'K';

const COLOR_HEX: Record<BandColor, string> = {
  R: '#EF4444',
  B: '#3B82F6',
  W: '#F8FAFC',
  K: '#27272A',
};

const DIGIT_BANDS: Record<string, [BandColor, BandColor]> = {
  '0': ['W', 'K'],
  '1': ['R', 'R'],
  '2': ['B', 'B'],
  '3': ['W', 'W'],
  '4': ['R', 'B'],
  '5': ['B', 'R'],
  '6': ['R', 'W'],
  '7': ['W', 'R'],
  '8': ['B', 'W'],
  '9': ['W', 'B'],
};

const BANDS_TO_DIGIT: Record<string, string> = Object.fromEntries(
  Object.entries(DIGIT_BANDS).map(([d, [a, b]]) => [`${a}${b}`, d]),
);

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeKartrak(text: string, options: KartrakOptions = {}): string {
  if (options.decode) return decodeKartrak(text);
  return text.replace(/\d+/g, (numStr) => {
    const inner = numStr
      .split('')
      .map((d) => DIGIT_BANDS[d].join(''))
      .join('-');
    return options.kartrakGuards ? `START-${inner}-STOP` : inner;
  });
}

export function decodeKartrak(text: string): string {
  return text.replace(
    /(?:START-)?([RBWK]{2}(?:-[RBWK]{2})*)(?:-STOP)?/g,
    (match, body: string) => {
      const tokens = body.split('-');
      if (tokens.every((t) => BANDS_TO_DIGIT[t] !== undefined)) {
        return tokens.map((t) => BANDS_TO_DIGIT[t]).join('');
      }
      return match;
    },
  );
}

export function renderKartrakSVG(text: string, options: KartrakOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const guards = Boolean(options.kartrakGuards);

  const tokens = text.split(/(\s+|\d+)/).filter(Boolean);
  const parts: string[] = [];
  let cx = 4;
  const colW = 10;
  const colGap = 3;
  const stripeH = 12;
  const platePad = 4;
  const plateH = stripeH * 2 + 2 + platePad * 2;
  const totalH = showLabels ? plateH + 16 : plateH + 6;

  for (const tok of tokens) {
    if (/^\s+$/.test(tok)) {
      cx += 8;
      continue;
    }
    if (!/^\d+$/.test(tok)) {
      parts.push(
        `<text x="${(cx + 4).toFixed(1)}" y="${(plateH / 2 + 6).toFixed(1)}" font-size="13" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(tok)}</text>`,
      );
      cx += tok.length * 8 + 4;
      continue;
    }

    const items: Array<{ label: string; top: BandColor; bot: BandColor }> = [];
    if (guards) items.push({ label: 'S', top: 'K', bot: 'R' });
    for (const d of tok) {
      const [t, b] = DIGIT_BANDS[d];
      items.push({ label: d, top: t, bot: b });
    }
    if (guards) items.push({ label: 'E', top: 'B', bot: 'K' });

    const plateW = items.length * (colW + colGap) - colGap + platePad * 2;
    parts.push(
      `<rect x="${cx}" y="2" width="${plateW}" height="${plateH}" rx="3" fill="#09090B" stroke="#52525B" stroke-width="1"/>`,
    );

    items.forEach((it, idx) => {
      const sx = cx + platePad + idx * (colW + colGap);
      parts.push(
        `<rect x="${sx}" y="${2 + platePad}" width="${colW}" height="${stripeH}" rx="1" fill="${COLOR_HEX[it.top]}"/>`,
        `<rect x="${sx}" y="${2 + platePad + stripeH + 2}" width="${colW}" height="${stripeH}" rx="1" fill="${COLOR_HEX[it.bot]}"/>`,
      );
      if (showLabels) {
        parts.push(
          `<text x="${(sx + colW / 2).toFixed(1)}" y="${(plateH + 12).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.8">${escapeXml(it.label)}</text>`,
        );
      }
    });

    cx += plateW + 6;
  }

  const totalW = Math.max(30, cx);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(totalW)} ${totalH}" width="${Math.ceil(totalW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="KarTrak">${parts.join('')}</svg>`;
}

export default {
  id: 'kartrak',
  name: "KarTrak (Bandes ferroviaires)",
  capability: 'numeric',
  settings: KARTRAK_SETTINGS,
  encode: encodeKartrak,
  decode: decodeKartrak,
  renderSvg: renderKartrakSVG,
};
