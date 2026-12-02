import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface ChappeOptions {
  renderMode?: 'svg' | 'text';
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const CHAPPE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Tours Chappe vectorielles SVG' },
      { value: 'text', label: 'Positions texte (H,L,R / V,L,R)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les caractères sous les signaux',
    type: 'toggle',
    defaultValue: false,
  },
];

// Bijective Chappe positions: Regulator H (horizontal) for A..Z (first 26 of 7x7=49),
// Regulator V (vertical) for 0..9 (10 of 7x7=49).
// Indicator angles 1..7 represent 45°, 90°, 135°, 180°, 225°, 270°, 315° relative to beam.
const CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

interface ChappePose {
  reg: 'H' | 'V';
  left: number; // 1..7
  right: number; // 1..7
}

const CHAR_TO_POSE: Record<string, ChappePose> = {};
const POSE_TO_CHAR: Record<string, string> = {};

for (let i = 0; i < 26; i++) {
  const left = Math.floor(i / 7) + 1;
  const right = (i % 7) + 1;
  const pose: ChappePose = { reg: 'H', left, right };
  CHAR_TO_POSE[CHARSET[i]] = pose;
  POSE_TO_CHAR[`H,${left},${right}`] = CHARSET[i];
}
for (let d = 0; d < 10; d++) {
  const left = Math.floor(d / 7) + 1;
  const right = (d % 7) + 1;
  const ch = String(d);
  const pose: ChappePose = { reg: 'V', left, right };
  CHAR_TO_POSE[ch] = pose;
  POSE_TO_CHAR[`V,${left},${right}`] = ch;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeChappe(text: string, options: ChappeOptions = {}): string {
  if (options.decode) return decodeChappe(text);
  const clean = normalizeAccents(text).toUpperCase();
  return clean
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part)) return part.includes('\n') ? '\n' : '   ';
      return Array.from(part)
        .map((ch) => {
          const p = CHAR_TO_POSE[ch];
          return p ? `(${p.reg},${p.left},${p.right})` : ch;
        })
        .join(' ');
    })
    .join('');
}

export function decodeChappe(text: string): string {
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
              const m = tok.match(/^\(([HV]),([1-7]),([1-7])\)$/i);
              if (!m) return tok;
              return POSE_TO_CHAR[`${m[1].toUpperCase()},${m[2]},${m[3]}`] ?? tok;
            })
            .join(''),
        )
        .join(' '),
    )
    .join('\n');
}

export function renderChappeSVG(text: string, options: ChappeOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const clean = normalizeAccents(text).toUpperCase();

  const cellW = 30;
  const gapX = 5;
  const rowH = showLabels ? 46 : 36;
  const lines = clean.split('\n');
  let maxW = 40;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = rowIdx * rowH;
    let cx = 5;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 10;
        continue;
      }
      const pose = CHAR_TO_POSE[ch];
      if (!pose) {
        parts.push(
          `<text x="${(cx + 5).toFixed(1)}" y="${(oy + 22).toFixed(1)}" font-size="13" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(ch)}</text>`,
        );
        cx += 13;
        continue;
      }

      const midX = cx + cellW / 2;
      const midY = oy + 17;

      // Tower mast (faint)
      parts.push(
        `<line x1="${midX}" y1="${oy + 32}" x2="${midX}" y2="${midY}" stroke="${stroke}" stroke-width="1.3" opacity="0.32"/>`,
      );

      const regHalf = 8.5;
      const indLen = 6.2;
      const isHoriz = pose.reg === 'H';

      const x1 = isHoriz ? midX - regHalf : midX;
      const y1 = isHoriz ? midY : midY - regHalf;
      const x2 = isHoriz ? midX + regHalf : midX;
      const y2 = isHoriz ? midY : midY + regHalf;

      // Regulator bar
      parts.push(
        `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round"/>`,
        `<circle cx="${midX}" cy="${midY}" r="1.6" fill="${stroke}"/>`,
      );

      // Left / Top indicator arm
      const baseAngle1 = isHoriz ? Math.PI : -Math.PI / 2;
      const a1 = baseAngle1 + (pose.left * Math.PI) / 4;
      const ix1 = x1 + Math.cos(a1) * indLen;
      const iy1 = y1 + Math.sin(a1) * indLen;
      parts.push(
        `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${ix1.toFixed(1)}" y2="${iy1.toFixed(1)}" stroke="${stroke}" stroke-width="1.9" stroke-linecap="round"/>`,
      );

      // Right / Bottom indicator arm
      const baseAngle2 = isHoriz ? 0 : Math.PI / 2;
      const a2 = baseAngle2 + (pose.right * Math.PI) / 4;
      const ix2 = x2 + Math.cos(a2) * indLen;
      const iy2 = y2 + Math.sin(a2) * indLen;
      parts.push(
        `<line x1="${x2.toFixed(1)}" y1="${y2.toFixed(1)}" x2="${ix2.toFixed(1)}" y2="${iy2.toFixed(1)}" stroke="${stroke}" stroke-width="1.9" stroke-linecap="round"/>`,
      );

      if (showLabels) {
        parts.push(
          `<text x="${midX.toFixed(1)}" y="${(oy + 41).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.78">${escapeXml(ch)}</text>`,
        );
      }
      cx += cellW + gapX;
    }
    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(38, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Télégraphe de Chappe">${parts.join('')}</svg>`;
}

export default {
  id: 'alphabet_chappe',
  name: 'Télégraphe de Chappe',
  capability: 'alphanumeric',
  settings: CHAPPE_SETTINGS,
  encode: encodeChappe,
  decode: decodeChappe,
  renderSvg: renderChappeSVG,
};
