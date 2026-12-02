import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface WindBarbOptions {
  renderMode?: 'svg' | 'text';
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const WIND_BARB_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Barbules météo SVG (OMM)' },
      { value: 'text', label: 'Code texte (N-5, NE-10…)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les caractères sous les barbules',
    type: 'toggle',
    defaultValue: false,
  },
];

// 8 compass directions × 5 speeds (5, 10, 15, 20, 25 kt) = 40 distinct wind barbs
const DIRS = [
  { code: 'N', deg: 0 },
  { code: 'NE', deg: 45 },
  { code: 'E', deg: 90 },
  { code: 'SE', deg: 135 },
  { code: 'S', deg: 180 },
  { code: 'SW', deg: 225 },
  { code: 'W', deg: 270 },
  { code: 'NW', deg: 315 },
] as const;

const SPEEDS = [5, 10, 15, 20, 25] as const;
const CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

const CHAR_TO_BARB: Record<string, { dir: (typeof DIRS)[number]; speed: number }> = {};
const BARB_TO_CHAR: Record<string, string> = {};

for (let i = 0; i < CHARSET.length; i++) {
  const dir = DIRS[Math.floor(i / SPEEDS.length)];
  const speed = SPEEDS[i % SPEEDS.length];
  CHAR_TO_BARB[CHARSET[i]] = { dir, speed };
  BARB_TO_CHAR[`${dir.code}-${speed}`] = CHARSET[i];
}

const DIR_ALIASES: Record<string, string> = {
  N: 'N', NE: 'NE', E: 'E', SE: 'SE', S: 'S',
  SW: 'SW', SO: 'SW', W: 'W', O: 'W', NW: 'NW', NO: 'NW',
};

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeWindBarb(text: string, options: WindBarbOptions = {}): string {
  if (options.decode) return decodeWindBarb(text);
  const clean = normalizeAccents(text).toUpperCase();
  return clean
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part)) return part.includes('\n') ? '\n' : '   ';
      return Array.from(part)
        .map((ch) => {
          const b = CHAR_TO_BARB[ch];
          return b ? `${b.dir.code}-${b.speed}` : ch;
        })
        .join(' ');
    })
    .join('');
}

export function decodeWindBarb(text: string): string {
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
              const m = tok.match(/^([A-Z]{1,2})-(5|10|15|20|25)$/i);
              if (!m) return tok;
              const d = DIR_ALIASES[m[1].toUpperCase()];
              return d ? (BARB_TO_CHAR[`${d}-${m[2]}`] ?? tok) : tok;
            })
            .join(''),
        )
        .join(' '),
    )
    .join('\n');
}

export function renderWindBarbSVG(text: string, options: WindBarbOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const clean = normalizeAccents(text).toUpperCase();

  const cellW = 30;
  const gapX = 4;
  const rowH = showLabels ? 44 : 34;
  const lines = clean.split('\n');
  let maxW = 36;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = rowIdx * rowH;
    let cx = 4;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 9;
        continue;
      }
      const barb = CHAR_TO_BARB[ch];
      if (!barb) {
        parts.push(
          `<text x="${(cx + 5).toFixed(1)}" y="${(oy + 22).toFixed(1)}" font-size="13" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(ch)}</text>`,
        );
        cx += 13;
        continue;
      }

      const midX = cx + cellW / 2;
      const midY = oy + 17;
      const fullFeathers = Math.floor(barb.speed / 10);
      const hasHalf = barb.speed % 10 === 5;

      // Rotate around center so 0° points straight North (up)
      const inner: string[] = [
        `<circle cx="0" cy="0" r="2.6" fill="none" stroke="${stroke}" stroke-width="1.4"/>`,
        `<line x1="0" y1="-2.6" x2="0" y2="-14" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`,
      ];

      let posY = -14;
      for (let f = 0; f < fullFeathers; f++) {
        inner.push(
          `<line x1="0" y1="${posY}" x2="6" y2="${posY - 2.4}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`,
        );
        posY += 3.2;
      }
      if (hasHalf) {
        // WMO rule: isolated 5-kt half-barb sits slightly inward from tip so it isn't mistaken for 10 kt
        const hy = fullFeathers === 0 ? -11 : posY;
        inner.push(
          `<line x1="0" y1="${hy}" x2="3.5" y2="${hy - 1.4}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`,
        );
      }

      parts.push(
        `<g transform="translate(${midX.toFixed(1)}, ${midY.toFixed(1)}) rotate(${barb.dir.deg})">${inner.join('')}</g>`,
      );

      if (showLabels) {
        parts.push(
          `<text x="${midX.toFixed(1)}" y="${(oy + 39).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.78">${escapeXml(ch)}</text>`,
        );
      }
      cx += cellW + gapX;
    }
    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(36, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Barbules de vent">${parts.join('')}</svg>`;
}

export default {
  id: 'beaufort_vent',
  name: 'Barbules de vent météo',
  capability: 'alphanumeric',
  settings: WIND_BARB_SETTINGS,
  encode: encodeWindBarb,
  decode: decodeWindBarb,
  renderSvg: renderWindBarbSVG,
};
