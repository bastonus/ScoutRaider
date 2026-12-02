import { normalizeAccents, type ModuleSettingField } from '../utils';

export interface DotsiesOptions {
  renderMode?: 'svg' | 'text';
  dotsiesShowGuides?: boolean;
  showSvgLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

export const DOTSIES_SETTINGS: ModuleSettingField[] = [
  {
    key: 'renderMode',
    label: 'Mode d’affichage',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Colonnes de points SVG' },
      { value: 'text', label: 'Notation binaire (····●)' },
    ],
  },
  {
    key: 'dotsiesShowGuides',
    label: 'Repères des positions vides',
    type: 'toggle',
    defaultValue: true,
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les colonnes',
    type: 'toggle',
    defaultValue: false,
  },
];

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function encodeDotsies(text: string, options: DotsiesOptions = {}): string {
  if (options.decode) return decodeDotsies(text);
  const clean = normalizeAccents(text).toUpperCase();
  return clean
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part)) return part.includes('\n') ? '\n' : '   ';
      return Array.from(part)
        .map((ch) => {
          const idx = ch.charCodeAt(0) - 64;
          if (idx >= 1 && idx <= 26) {
            return idx.toString(2).padStart(5, '0').replace(/0/g, '·').replace(/1/g, '●');
          }
          return ch;
        })
        .join(' ');
    })
    .join('');
}

export function decodeDotsies(text: string): string {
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
              const bin = tok.replace(/[·.0]/g, '0').replace(/[●•*1]/g, '1');
              if (/^[01]{5}$/.test(bin)) {
                const v = parseInt(bin, 2);
                if (v >= 1 && v <= 26) return String.fromCharCode(64 + v);
              }
              return tok;
            })
            .join(''),
        )
        .join(' '),
    )
    .join('\n');
}

export function renderDotsiesSVG(text: string, options: DotsiesOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showSvgLabels);
  const showGuides = options.dotsiesShowGuides ?? true;
  const clean = normalizeAccents(text).toUpperCase();

  const colW = 10;
  const gapX = 3;
  const dotR = 2.6;
  const dotStep = 6.2;
  const rowH = showLabels ? 44 : 34;
  const lines = clean.split('\n');
  let maxW = 32;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 4 + rowIdx * rowH;
    let cx = 5;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 9;
        continue;
      }
      const idx = ch.charCodeAt(0) - 64;
      if (idx < 1 || idx > 26) {
        parts.push(
          `<text x="${(cx + 4).toFixed(1)}" y="${(oy + 22).toFixed(1)}" font-size="13" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(ch)}</text>`,
        );
        cx += 11;
        continue;
      }

      const centerX = cx + colW / 2;
      for (let bit = 4; bit >= 0; bit--) {
        const row = 4 - bit;
        const cy = oy + row * dotStep + dotR;
        const on = ((idx >> bit) & 1) === 1;
        if (on) {
          parts.push(
            `<circle cx="${centerX.toFixed(1)}" cy="${cy.toFixed(1)}" r="${dotR}" fill="${stroke}"/>`,
          );
        } else if (showGuides) {
          parts.push(
            `<circle cx="${centerX.toFixed(1)}" cy="${cy.toFixed(1)}" r="1.4" fill="none" stroke="${stroke}" stroke-width="0.9" opacity="0.24"/>`,
          );
        }
      }

      if (showLabels) {
        parts.push(
          `<text x="${centerX.toFixed(1)}" y="${(oy + 5 * dotStep + 8).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.78">${escapeXml(ch)}</text>`,
        );
      }
      cx += colW + gapX;
    }
    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(36, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Écriture Dotsies">${parts.join('')}</svg>`;
}

export default {
  id: 'ecriture_dotsies',
  name: 'Écriture Dotsies (5 points verticaux)',
  capability: 'alphabetic',
  settings: DOTSIES_SETTINGS,
  encode: encodeDotsies,
  decode: decodeDotsies,
  renderSvg: renderDotsiesSVG,
};
