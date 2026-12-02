/**
 * Semaphore Module — Complete CTAN `semaphor` Implementation
 * Implements all 15 OpenType font variants (3 bases × 5 styles) from Vít Zýka's `semaphor` package:
 * - Bases: pillar (smf*), empty (smfe*), person (smfp*)
 * - Styles: regular (*r10), bold (*b10), slanted (*sl10), bold_slanted (*bsl10), mono (*tt10)
 * - Full glyph set: A–Z / a–z, digits 0–9 (with automatic or optional $ ... # numeral delimiters),
 *   and special control signals (~ mistake, $ start digits, # stop digits, . fullstop, * didactic rose).
 * - Authentic Metatype1-matched vector SVG renderer & educational Annexe diagrams.
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export type SemaphoreMode = 'svg' | 'font';
export type SemaphoreBase = 'person' | 'pillar' | 'empty';
export type SemaphoreStyle = 'regular' | 'bold' | 'slanted' | 'bold_slanted' | 'mono';

export const SEMAPHORE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'semaphoreMode',
    label: 'Rendu Sémaphore',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (postures & pavillons)' },
      { value: 'font', label: 'Police Semafor (15 fontes OTF)' },
    ],
  },
  {
    key: 'semaphoreBase',
    label: 'Silhouette (forme)',
    type: 'select',
    defaultValue: 'person',
    renderAsFontPicker: true,
    options: [
      { value: 'person', label: 'Bonhomme (smfp*)', fontClass: 'font-semaphore-person-regular', previewText: 'SCOUT', previewNote: 'Bonhomme' },
      { value: 'pillar', label: 'Pilier / Mât (smf*)', fontClass: 'font-semaphore-pillar-regular', previewText: 'SCOUT', previewNote: 'Pilier' },
      { value: 'empty', label: 'Point central seul (smfe*)', fontClass: 'font-semaphore-empty-regular', previewText: 'SCOUT', previewNote: 'Point central' },
    ],
  },
  {
    key: 'semaphoreStyle',
    label: 'Style typographique',
    type: 'select',
    defaultValue: 'regular',
    renderAsFontPicker: true,
    options: [
      { value: 'regular', label: 'Régulier (10)', fontClass: 'font-semaphore-person-regular', previewText: 'SCOUT', previewNote: 'Régulier' },
      { value: 'bold', label: 'Gras (b10)', fontClass: 'font-semaphore-person-bold', previewText: 'SCOUT', previewNote: 'Gras' },
      { value: 'slanted', label: 'Penché (sl10)', fontClass: 'font-semaphore-person-slanted', previewText: 'SCOUT', previewNote: 'Penché' },
      { value: 'bold_slanted', label: 'Gras penché (bsl10)', fontClass: 'font-semaphore-person-bold-slanted', previewText: 'SCOUT', previewNote: 'Gras penché' },
      { value: 'mono', label: 'Monospace / Chasse fixe (tt10)', fontClass: 'font-semaphore-person-mono', previewText: 'SCOUT', previewNote: 'Chasse fixe' },
    ],
  },
  {
    key: 'semaphoreNumeralMarkers',
    label: 'Signaux numériques ($ … #)',
    type: 'toggle',
    defaultValue: true,
    hint: 'Encadre les chiffres 0–9 avec début chiffres ($) et fin chiffres / retour lettres (#)',
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les symboles',
    type: 'toggle',
    defaultValue: false,
  },
];

export const SEMAPHORE_FONT_CLASS_MAP: Record<
  SemaphoreBase,
  Record<SemaphoreStyle, string>
> = {
  pillar: {
    regular: 'font-semaphore-pillar-regular',
    bold: 'font-semaphore-pillar-bold',
    slanted: 'font-semaphore-pillar-slanted',
    bold_slanted: 'font-semaphore-pillar-bold-slanted',
    mono: 'font-semaphore-pillar-mono',
  },
  empty: {
    regular: 'font-semaphore-empty-regular',
    bold: 'font-semaphore-empty-bold',
    slanted: 'font-semaphore-empty-slanted',
    bold_slanted: 'font-semaphore-empty-bold-slanted',
    mono: 'font-semaphore-empty-mono',
  },
  person: {
    regular: 'font-semaphore-person-regular',
    bold: 'font-semaphore-person-bold',
    slanted: 'font-semaphore-person-slanted',
    bold_slanted: 'font-semaphore-person-bold-slanted',
    mono: 'font-semaphore-person-mono',
  },
};

export function getSemaphoreFontClass(
  base: SemaphoreBase = 'person',
  style: SemaphoreStyle = 'regular',
): string {
  return SEMAPHORE_FONT_CLASS_MAP[base]?.[style] ?? 'font-semaphore-person-regular';
}

/**
 * 7 active flag positions from `semaf.mp`:
 * A = -135° (down-left)  -> SVG +135°
 * B = 180°  (left)       -> SVG 180°
 * C = 135°  (up-left)    -> SVG -135°
 * D = 90°   (up)         -> SVG -90°
 * E = 45°   (up-right)   -> SVG -45°
 * F = 0°    (right)      -> SVG 0°
 * G = -45°  (down-right) -> SVG +45°
 */
export type SemaphoreArmPos = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

const ARM_DEF: Record<SemaphoreArmPos, { hand: 'L' | 'R'; svgDeg: number }> = {
  A: { hand: 'L', svgDeg: 135 },
  B: { hand: 'L', svgDeg: 180 },
  C: { hand: 'L', svgDeg: -135 },
  D: { hand: 'L', svgDeg: -90 },
  E: { hand: 'R', svgDeg: -45 },
  F: { hand: 'R', svgDeg: 0 },
  G: { hand: 'R', svgDeg: 45 },
};

export const SEMAPHORE_POSTURES: Record<string, SemaphoreArmPos[]> = {
  A: ['A'],
  B: ['B'],
  C: ['C'],
  D: ['D'],
  E: ['E'],
  F: ['F'],
  G: ['G'],
  H: ['A', 'B'],
  I: ['A', 'C'],
  K: ['A', 'D'],
  L: ['A', 'E'],
  M: ['A', 'F'],
  N: ['A', 'G'],
  O: ['B', 'C'],
  P: ['B', 'D'],
  Q: ['B', 'E'],
  R: ['B', 'F'],
  S: ['B', 'G'],
  T: ['C', 'D'],
  U: ['C', 'E'],
  Y: ['C', 'F'],
  J: ['D', 'F'],
  V: ['D', 'G'],
  W: ['E', 'F'],
  X: ['E', 'G'],
  Z: ['F', 'G'],
  // Digits share positions with A..K
  '1': ['A'],
  '2': ['B'],
  '3': ['C'],
  '4': ['D'],
  '5': ['E'],
  '6': ['F'],
  '7': ['G'],
  '8': ['A', 'B'],
  '9': ['A', 'C'],
  '0': ['A', 'D'],
  // Control signals from `semaf.mp`
  '~': ['C', 'G'], // mistake / annulation
  '$': ['D', 'E'], // start digits
  '#': ['D', 'F'], // stop digits / return to letters (same as J)
  '*': ['A', 'B', 'C', 'D', 'E', 'F', 'G'], // didactic rose (all 7 positions)
};

export const SEMAPHORE_SPECIAL_SIGNALS: Array<{
  char: string;
  code: string;
  label: string;
  desc: string;
}> = [
  { char: '$', code: '$', label: 'Début chiffres', desc: 'Annonce une suite numérique (Haut + Haut-Droite)' },
  { char: '#', code: '#', label: 'Fin chiffres', desc: 'Retour aux lettres (Haut + Droite, identique à J)' },
  { char: '~', code: '~', label: 'Erreur / Annulation', desc: 'Annule le dernier caractère ou mot (Haut-Gauche + Bas-Droite)' },
  { char: '.', code: '.', label: 'Séparateur / Point', desc: 'Pavillon en bas avec rotation circulaire' },
  { char: '*', code: '*', label: 'Rose didactique', desc: 'Les 7 directions actives simultanées (A–G)' },
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Normalizes input text for Semaphore (`semaf` character set) and optionally inserts
 * `$` before digit sequences and `#` after digit sequences (matching TeX ligatures in `semaf.mp`).
 */
export function prepareSemaphoreText(
  text: string,
  numeralMarkers = true,
): string {
  const cleaned = normalizeAccents(text)
    .toUpperCase()
    .replace(/[^A-Z0-9~$#.* \n]/g, ' ')
    .replace(/ {2,}/g, (m) => (m.length > 1 ? ' ' : m));

  if (!numeralMarkers) {
    return cleaned;
  }

  let out = '';
  let inDigits = false;
  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    const isDigit = ch >= '0' && ch <= '9';
    if (isDigit) {
      if (!inDigits) {
        if (!out.endsWith('$')) out += '$';
        inDigits = true;
      }
      out += ch;
    } else {
      if (inDigits) {
        if (ch !== '#') out += '#';
        inDigits = false;
      }
      out += ch;
    }
  }
  if (inDigits) {
    out += '#';
  }
  return out;
}

function renderSemaphoreFlagSvg(
  arm: SemaphoreArmPos,
  stroke: string,
  bold: boolean,
  r = 13.5,
  a = 4.8,
  b = 5.4,
): string {
  const def = ARM_DEF[arm];
  const poleW = bold ? 1.85 : 1.3;
  const edgeW = bold ? 1.15 : 0.85;
  const reflect = def.hand === 'L' ? ' scale(1, -1)' : '';
  const x0 = r - a;
  return `<g transform="rotate(${def.svgDeg})${reflect}">
    <line x1="0" y1="0" x2="${r}" y2="0" stroke="${stroke}" stroke-width="${poleW}" stroke-linecap="round"/>
    <polygon points="${x0},0 ${x0},${b} ${r},${b} ${r},0" fill="none" stroke="${stroke}" stroke-width="${edgeW}" stroke-linejoin="round"/>
    <polygon points="${r},0 ${x0},${b} ${r},${b}" fill="${stroke}"/>
  </g>`;
}

function renderSemaphorePeriodGlyph(stroke: string, bold: boolean): string {
  const r = 13.5;
  const a = 4.8;
  const b = 5.4;
  const poleW = bold ? 1.85 : 1.3;
  const edgeW = bold ? 1.15 : 0.85;
  const x0 = r - a;
  const k = 10.2;
  return `
    <g transform="rotate(90)">
      <line x1="0" y1="0" x2="${r}" y2="0" stroke="${stroke}" stroke-width="${poleW}" stroke-linecap="round"/>
      <polygon points="${x0},0 ${x0},${b} ${r},${b} ${r},0" fill="none" stroke="${stroke}" stroke-width="${edgeW}" stroke-linejoin="round"/>
      <polygon points="${r},0 ${x0},${b} ${r},${b}" fill="${stroke}"/>
    </g>
    <path d="M-7.8,6.5 A${k},${k} 0 1,1 7.8,6.5" fill="none" stroke="${stroke}" stroke-width="${bold ? 1.35 : 0.95}" stroke-linecap="round"/>
    <path d="M-9.2,4.6 L-7.8,6.5 L-5.5,5.8" fill="none" stroke="${stroke}" stroke-width="${bold ? 1.35 : 0.95}" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M5.5,5.8 L7.8,6.5 L9.2,4.6" fill="none" stroke="${stroke}" stroke-width="${bold ? 1.35 : 0.95}" stroke-linecap="round" stroke-linejoin="round"/>
  `;
}

function renderSemaphoreBaseSvg(
  base: SemaphoreBase,
  stroke: string,
  bold: boolean,
): { pivotY: number; svg: string } {
  const sw = bold ? 1.75 : 1.15;
  const headR = bold ? 2.6 : 2.1;
  if (base === 'empty') {
    return {
      pivotY: 0,
      svg: `<circle cx="0" cy="0" r="${bold ? 2.4 : 1.85}" fill="${stroke}"/>`,
    };
  }
  if (base === 'pillar') {
    return {
      pivotY: 0,
      svg: `
        <circle cx="0" cy="0" r="${bold ? 2.5 : 1.9}" fill="${stroke}"/>
        <line x1="0" y1="0" x2="0" y2="14" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
        <line x1="-3.4" y1="14" x2="3.4" y2="14" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
      `,
    };
  }
  // person (arms pivot slightly below head, legs down to +14)
  return {
    pivotY: -0.5,
    svg: `
      <circle cx="0" cy="-6.2" r="${headR}" fill="${stroke}"/>
      <line x1="0" y1="-4.0" x2="0" y2="5.4" stroke="${stroke}" stroke-width="${bold ? 2.2 : 1.65}" stroke-linecap="round"/>
      <path d="M-3.0,14 L0,5.2 L3.0,14" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>
    `,
  };
}

function getSemaphoreProportionalBounds(
  ch: string,
  style: SemaphoreStyle,
): { leftPad: number; rightPad: number } {
  if (style === 'mono') {
    return { leftPad: 17, rightPad: 17 };
  }
  if (ch === '.') return { leftPad: 15, rightPad: 15 };
  const arms = SEMAPHORE_POSTURES[ch] || [];
  const hasLeft = arms.some((arm) => arm === 'A' || arm === 'B' || arm === 'C');
  const hasRight = arms.some((arm) => arm === 'E' || arm === 'F' || arm === 'G');
  return {
    leftPad: hasLeft ? 16 : 8,
    rightPad: hasRight ? 16 : 8,
  };
}

export function renderSemaphoreSVG(
  text: string,
  options: {
    base?: SemaphoreBase;
    style?: SemaphoreStyle;
    numeralMarkers?: boolean;
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const base: SemaphoreBase = options.base ?? 'person';
  const style: SemaphoreStyle = options.style ?? 'regular';
  const numeralMarkers = options.numeralMarkers ?? true;
  const stroke = options.strokeColor || 'currentColor';
  const bold = style === 'bold' || style === 'bold_slanted';
  const slanted = style === 'slanted' || style === 'bold_slanted';
  const prepared = prepareSemaphoreText(text, numeralMarkers);

  const lines = prepared.split('\n');
  const rowH = options.showLabels ? 48 : 36;
  const centerOffsetY = 18;
  let maxW = 48;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 4 + rowIdx * rowH;
    let cursorX = 4;

    for (const ch of line) {
      if (ch === ' ') {
        cursorX += style === 'mono' ? 20 : 12;
        continue;
      }

      const { leftPad, rightPad } = getSemaphoreProportionalBounds(ch, style);
      const cx = cursorX + leftPad + (slanted ? 2 : 0);
      const cy = oy + centerOffsetY;
      const cellW = leftPad + rightPad + (slanted ? 4 : 0);

      const baseRendered = renderSemaphoreBaseSvg(base, stroke, bold);
      let armsSvg = '';

      if (ch === '.') {
        armsSvg = renderSemaphorePeriodGlyph(stroke, bold);
      } else {
        const arms = SEMAPHORE_POSTURES[ch] || [];
        armsSvg = arms
          .map((arm) => renderSemaphoreFlagSvg(arm, stroke, bold))
          .join('');
      }

      const skewAttr = slanted ? ' skewX(-11)' : '';
      parts.push(
        `<g transform="translate(${cx}, ${cy})${skewAttr}">
          ${baseRendered.svg}
          <g transform="translate(0, ${baseRendered.pivotY})">${armsSvg}</g>
        </g>`,
      );

      if (options.showLabels) {
        const lbl =
          ch === '$' ? 'CHIFF.' : ch === '#' ? 'LET.' : ch === '~' ? 'ERR.' : ch;
        parts.push(
          `<text x="${cx}" y="${oy + 41}" text-anchor="middle" font-size="${lbl.length > 1 ? 8 : 10}" font-family="var(--font-ui)" fill="${stroke}" opacity="0.72">${escapeXml(lbl)}</text>`,
        );
      }

      cursorX += cellW + (style === 'mono' ? 2 : 1);
    }
    if (cursorX > maxW) maxW = cursorX;
  });

  const height = Math.max(42, lines.length * rowH + 6);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${maxW + 4}" height="${height}" viewBox="0 0 ${maxW + 4} ${height}">${parts.join('')}</svg>`;
}

export function renderSemaphoreAnnexeFiguresSVG(
  options: {
    base?: SemaphoreBase;
    style?: SemaphoreStyle;
    strokeColor?: string;
    accentColor?: string;
    helpLevel?: 'all' | 'half';
  } = {},
): Array<{ id: string; label: string; svg: string }> {
  const stroke = options.strokeColor || 'currentColor';
  const accent = options.accentColor || '#c8102e';
  const base: SemaphoreBase = options.base ?? 'person';
  const style: SemaphoreStyle = options.style ?? 'regular';
  const bold = style === 'bold' || style === 'bold_slanted';

  // Figure I: Didactic 7-angle semaphore rose (*) with angle names A..G + rest
  const roseLabels: Array<{ arm?: SemaphoreArmPos; label: string; x: number; y: number }> = [
    { arm: 'A', label: '1 · A', x: -34, y: 34 },
    { arm: 'B', label: '2 · B', x: -48, y: 0 },
    { arm: 'C', label: '3 · C', x: -34, y: -34 },
    { arm: 'D', label: '4 · D', x: 0, y: -48 },
    { arm: 'E', label: '5 · E', x: 34, y: -34 },
    { arm: 'F', label: '6 · F', x: 48, y: 0 },
    { arm: 'G', label: '7 · G', x: 34, y: 34 },
    { label: 'Repos', x: 0, y: 48 },
  ];
  const baseR = renderSemaphoreBaseSvg(base, stroke, bold);
  const roseArms = (['A', 'B', 'C', 'D', 'E', 'F', 'G'] as SemaphoreArmPos[])
    .map((arm) => renderSemaphoreFlagSvg(arm, accent, bold, 26, 8, 9))
    .join('');
  const roseSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-68 -66 136 132" width="168" height="164">
    <circle cx="0" cy="0" r="32" fill="none" stroke="${stroke}" stroke-opacity="0.22" stroke-width="1.2" stroke-dasharray="3 3"/>
    <g transform="scale(1.5)">${baseR.svg}</g>
    <g transform="translate(0, ${baseR.pivotY})">${roseArms}</g>
    ${roseLabels
      .map(
        (item) =>
          `<text x="${item.x}" y="${item.y}" text-anchor="middle" dominant-baseline="central" font-size="9.5" font-weight="700" font-family="var(--font-ui)" fill="${stroke}">${item.label}</text>`,
      )
      .join('')}
  </svg>`;

  if (options.helpLevel === 'half') {
    return [{ id: 'sem_rose', label: 'Rose des 7 positions (*)', svg: roseSvg }];
  }

  // Figure II: Control signs ($ start digits, # stop digits, ~ mistake, . separator)
  const ctrlItems = [
    { ch: '$', title: '$ Début chiffres' },
    { ch: '#', title: '# Fin chiffres (J)' },
    { ch: '~', title: '~ Erreur' },
    { ch: '.', title: '. Séparateur' },
  ];
  const ctrlCells = ctrlItems
    .map((item, idx) => {
      const cx = 30 + idx * 62;
      const b = renderSemaphoreBaseSvg(base, stroke, bold);
      const inner =
        item.ch === '.'
          ? renderSemaphorePeriodGlyph(accent, bold)
          : (SEMAPHORE_POSTURES[item.ch] || [])
              .map((arm) => renderSemaphoreFlagSvg(arm, accent, bold))
              .join('');
      return `
        <g transform="translate(${cx}, 24)">
          ${b.svg}
          <g transform="translate(0, ${b.pivotY})">${inner}</g>
        </g>
        <text x="${cx}" y="53" text-anchor="middle" font-size="8.5" font-weight="600" font-family="var(--font-ui)" fill="${stroke}">${escapeXml(item.title)}</text>
      `;
    })
    .join('');

  const ctrlSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 64" width="250" height="64">${ctrlCells}</svg>`;

  return [
    { id: 'sem_rose', label: 'Rose didactique (*)', svg: roseSvg },
    { id: 'sem_ctrl', label: 'Signaux de service ($ # ~ .)', svg: ctrlSvg },
  ];
}

export function encodeSemaphore(
  text: string,
  options: {
    base?: SemaphoreBase;
    style?: SemaphoreStyle;
    numeralMarkers?: boolean;
  } = {},
): {
  encoded_text: string;
  font_class: string;
  svg: string;
} {
  const base = options.base ?? 'person';
  const style = options.style ?? 'regular';
  const numeralMarkers = options.numeralMarkers ?? true;
  const encoded_text = prepareSemaphoreText(text, numeralMarkers);
  return {
    encoded_text,
    font_class: getSemaphoreFontClass(base, style),
    svg: renderSemaphoreSVG(text, { base, style, numeralMarkers }),
  };
}

export function decodeSemaphore(text: string): string {
  // Strip explicit numeral-shift control signals ($ and #) while keeping letters, digits and ~ . *
  const normalized = normalizeAccents(text).toUpperCase();
  let out = '';
  let inDigits = false;
  for (const ch of normalized) {
    if (ch === '$') {
      inDigits = true;
      continue;
    }
    if (ch === '#') {
      inDigits = false;
      continue;
    }
    if (inDigits && ch >= '0' && ch <= '9') {
      out += ch;
    } else {
      out += ch;
    }
  }
  return out;
}

export default {
  id: 'semaphore',
  name: 'Sémaphore (pavillons à deux bras)',
  capability: 'symbolic_visual',
  settings: SEMAPHORE_SETTINGS,
  transform: (
    text: string,
    opts?: { base?: SemaphoreBase; style?: SemaphoreStyle; numeralMarkers?: boolean },
  ) => encodeSemaphore(text, opts).encoded_text,
  encode: encodeSemaphore,
  decode: decodeSemaphore,
  renderSVG: renderSemaphoreSVG,
  renderAnnexeFiguresSVG: renderSemaphoreAnnexeFiguresSVG,
};
