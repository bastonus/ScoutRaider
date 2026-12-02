/**
 * Maya Module — Standard v2.0 (Noto Sans Mayan Numerals)
 * Implements base-20 positional Mayan numerals using:
 * 1) Unicode Mayan Numerals block (U+1D2E0..U+1D2F3) with Noto Sans Mayan Numerals
 * 2) Vertical stacked SVG renderer (authentic top-to-bottom base-20 layout)
 * 3) Reverse decoder from Mayan Unicode glyphs back to decimal integers
 */

import type { ModuleSettingField } from '../utils';

export const MAYA_SETTINGS: ModuleSettingField[] = [
  {
    key: 'showSvgLabels',
    label: 'Afficher les valeurs sous le SVG',
    type: 'toggle',
    defaultValue: false,
  },
];

export const MAYAN_ZERO_CP = 0x1d2e0; // U+1D2E0 MAYAN NUMERAL ZERO

export interface MayanNumberInfo {
  value: number;
  base20Digits: number[]; // high-order first: [400s, 20s, 1s]
  fontText: string;
  codepointsHex: string[];
}

export function numberToMayanDigits(n: number): MayanNumberInfo {
  const value = Math.max(0, Math.floor(Math.abs(n)));
  if (value === 0) {
    return {
      value: 0,
      base20Digits: [0],
      fontText: String.fromCodePoint(MAYAN_ZERO_CP),
      codepointsHex: [`U+${MAYAN_ZERO_CP.toString(16).toUpperCase()}`],
    };
  }

  const digits: number[] = [];
  let rem = value;
  while (rem > 0) {
    digits.unshift(rem % 20);
    rem = Math.floor(rem / 20);
  }

  const cps = digits.map((d) => MAYAN_ZERO_CP + d);
  return {
    value,
    base20Digits: digits,
    fontText: String.fromCodePoint(...cps),
    codepointsHex: cps.map((cp) => `U+${cp.toString(16).toUpperCase()}`),
  };
}

export function encodeMayan(text: string): {
  encoded_text: string;
  font_text: string;
  numbers: MayanNumberInfo[];
  svg: string;
} {
  const matches = text.match(/\d+/g) || [];
  const rawNums = matches.map((m) => parseInt(m, 10)).filter((n) => Number.isFinite(n));
  const numbers = rawNums.map((n) => numberToMayanDigits(n));
  const fontText = numbers.map((item) => item.fontText).join('   ');
  const svg = renderMayanSequenceSVG(numbers.map((item) => item.value));

  return {
    encoded_text: fontText || String.fromCodePoint(MAYAN_ZERO_CP),
    font_text: fontText || String.fromCodePoint(MAYAN_ZERO_CP),
    numbers,
    svg,
  };
}

/**
 * Decodes space-separated Mayan Unicode groups (e.g. "𝋤𝋳𝋤 𝋢𝋢") back to decimal integers.
 */
export function decodeMayan(fontText: string): string {
  const groups = fontText.trim().split(/\s+/).filter(Boolean);
  const decoded: number[] = [];

  for (const grp of groups) {
    const cps = Array.from(grp)
      .map((ch) => ch.codePointAt(0) ?? 0)
      .filter((cp) => cp >= MAYAN_ZERO_CP && cp <= MAYAN_ZERO_CP + 19);
    if (cps.length === 0) continue;
    let val = 0;
    for (const cp of cps) {
      val = val * 20 + (cp - MAYAN_ZERO_CP);
    }
    decoded.push(val);
  }

  return decoded.join(' ');
}

function renderMayanDigitCell(
  digit: number,
  x: number,
  y: number,
  fill: string,
): string {
  const cx = x + 32;
  if (digit === 0) {
    // Classic Mayan shell glyph
    return `
      <g transform="translate(${x}, ${y})">
        <ellipse cx="32" cy="18" rx="16" ry="9" fill="none" stroke="${fill}" stroke-width="2.5" />
        <path d="M18 18 Q32 10 46 18" fill="none" stroke="${fill}" stroke-width="2" />
        <line x1="25" y1="14" x2="25" y2="24" stroke="${fill}" stroke-width="1.8" />
        <line x1="32" y1="12" x2="32" y2="26" stroke="${fill}" stroke-width="1.8" />
        <line x1="39" y1="14" x2="39" y2="24" stroke="${fill}" stroke-width="1.8" />
      </g>
    `;
  }

  const bars = Math.floor(digit / 5);
  const dots = digit % 5;
  const parts: string[] = [];
  let currentY = y + 28;

  // Bars at bottom of cell
  for (let b = 0; b < bars; b++) {
    parts.push(
      `<rect x="${x + 12}" y="${currentY}" width="40" height="4.5" rx="2" fill="${fill}" />`,
    );
    currentY -= 8;
  }

  // Dots above bars
  if (dots > 0) {
    const spacing = 10;
    const totalW = (dots - 1) * spacing;
    const startX = cx - totalW / 2;
    const dotY = bars > 0 ? currentY + 1 : y + 18;
    for (let d = 0; d < dots; d++) {
      parts.push(`<circle cx="${startX + d * spacing}" cy="${dotY}" r="3.4" fill="${fill}" />`);
    }
  }

  return parts.join('\n');
}

export function renderMayanSequenceSVG(
  values: number[],
  options: { fillColor?: string; labelColor?: string; showLabels?: boolean } = {},
): string {
  const list = values.length > 0 ? values : [0];
  const fill = options.fillColor || 'currentColor';
  const labelColor = options.labelColor || 'currentColor';
  const showLabels = options.showLabels ?? false;
  const infos = list.map((v) => numberToMayanDigits(v));
  const maxLevels = Math.max(1, ...infos.map((i) => i.base20Digits.length));
  const colW = 78;
  const levelH = 40;
  const vbWidth = Math.max(78, infos.length * colW);
  const vbHeight = maxLevels * levelH + (showLabels ? 28 : 10);
  const scale = 0.62;
  const outWidth = Math.round(vbWidth * scale);
  const outHeight = Math.round(vbHeight * scale);

  const columns = infos
    .map((info, colIdx) => {
      const ox = colIdx * colW + 7;
      const startLevelOffset = maxLevels - info.base20Digits.length;
      const cells = info.base20Digits
        .map((digit, lvlIdx) =>
          renderMayanDigitCell(digit, ox, (startLevelOffset + lvlIdx) * levelH + 4, fill),
        )
        .join('\n');

      const label = showLabels
        ? `<text x="${ox + 32}" y="${maxLevels * levelH + 20}" text-anchor="middle" font-size="13" font-family="var(--font-mono)" fill="${labelColor}" opacity="0.78">${info.value}</text>`
        : '';

      return `<g>${cells}${label}</g>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${outWidth}" height="${outHeight}" viewBox="0 0 ${vbWidth} ${vbHeight}">${columns}</svg>`;
}

/**
 * Compact responsive SVG diagram explaining Mayan base-20 symbols (0, 1, 5)
 * and vertical positional stacking (×400 / ×20 / ×1).
 */
export function renderMayanKeySVG(
  options: { fillColor?: string; accentColor?: string } = {},
): string {
  const fill = options.fillColor || 'currentColor';
  const accent = options.accentColor || '#2563EB';
  const parts: string[] = [];

  parts.push(
    `<text x="115" y="15" text-anchor="middle" font-size="10.5" font-weight="600" font-family="var(--font-ui)" fill="${fill}" opacity="0.88">Symboles de base (0, 1, 5)</text>`,
  );

  // 0, 1, 5 compact glyphs
  [0, 1, 5].forEach((val, idx) => {
    const ox = 16 + idx * 68;
    parts.push(renderMayanDigitCell(val, ox, 26, fill));
    const lbl = val === 0 ? '0 (Coquille)' : val === 1 ? '1 (Point)' : '5 (Barre)';
    parts.push(
      `<text x="${ox + 32}" y="82" text-anchor="middle" font-size="9.5" font-family="var(--font-mono)" fill="${fill}" opacity="0.82">${lbl}</text>`,
    );
  });

  // Divider + vertical positional example 42 (= 2×20 + 2)
  parts.push(
    `<line x1="238" y1="18" x2="238" y2="108" stroke="${fill}" stroke-opacity="0.18" stroke-dasharray="3 3"/>`,
    `<text x="342" y="15" text-anchor="middle" font-size="10.5" font-weight="600" font-family="var(--font-ui)" fill="${fill}" opacity="0.88">Empilement base 20 (ex. 42)</text>`,
    renderMayanDigitCell(2, 268, 22, accent),
    `<text x="342" y="45" font-size="9.5" font-family="var(--font-mono)" fill="${accent}">× 20 = 40</text>`,
    `<line x1="274" y1="62" x2="334" y2="62" stroke="${fill}" stroke-opacity="0.22" stroke-dasharray="2 2"/>`,
    renderMayanDigitCell(2, 268, 64, fill),
    `<text x="342" y="87" font-size="9.5" font-family="var(--font-mono)" fill="${fill}" opacity="0.82">× 1  = 2  → 42</text>`,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 430 114" width="430" height="114">${parts.join('')}</svg>`;
}

export default {
  id: 'maya',
  name: 'Numération Maya (Noto Sans Mayan Numerals)',
  capability: 'numeric',
  settings: MAYA_SETTINGS,
  transform: (text: string) => encodeMayan(text).encoded_text,
  encode: encodeMayan,
  decode: decodeMayan,
  renderSVG: renderMayanSequenceSVG,
  renderKeySVG: renderMayanKeySVG,
};

