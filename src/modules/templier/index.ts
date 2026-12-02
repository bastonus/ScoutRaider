/**
 * Templier Module — Standard v2.3
 * Croix des Templiers (Maltese cross grid cipher) with authentic vector SVG,
 * TemplarsCipherPlus font support, inline digit compatibility (0–9),
 * and independent theme-sensitive Annexe figures (I–VIII).
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export type TemplierMode = 'font' | 'svg';

export const TEMPLIER_SETTINGS: ModuleSettingField[] = [
  {
    key: 'templierMode',
    label: 'Rendu Templiers',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Croix des Templiers (SVG vectoriel)' },
      { value: 'font', label: 'Police TemplarsCipherPlus' },
    ],
  },
  {
    key: 'romanDigits',
    label: 'Chiffres romains collés (0–9 → O, I, II… IX)',
    type: 'toggle',
    defaultValue: false,
    hint: 'Remplace chaque chiffre 0–9 par son symbole romain Templier collé (SVG) ; inactif par défaut',
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les symboles',
    type: 'toggle',
    defaultValue: false,
  },
];

type TemplarGlyphDef = { path: string; dot?: [number, number] };

const TEMPLAR_SVG_MAP: Record<string, TemplarGlyphDef> = {
  // Croix des Templiers authentique (conforme à TemplarsCipherPlus.ttf) :
  // A-D : chevrons ouverts (v, <, ^, >)
  A: { path: 'M5,5 L14,23 L23,5' },
  B: { path: 'M23,5 L5,14 L23,23' },
  C: { path: 'M5,23 L14,5 L23,23' },
  D: { path: 'M5,5 L23,14 L5,23' },
  // E-H : triangles fermés (▷, ◁, △, ▽)
  E: { path: 'M5,5 L23,14 L5,23 Z' },
  F: { path: 'M23,5 L5,14 L23,23 Z' },
  G: { path: 'M14,5 L23,23 L5,23 Z' },
  H: { path: 'M5,5 L23,5 L14,23 Z' },
  // I-M : cerfs-volants / pointes de la croix pattée (I/J haut, K droite, L bas, M gauche)
  I: { path: 'M12,4 L19,10 L12,24 L5,10 Z' },
  J: { path: 'M12,4 L19,10 L12,24 L5,10 Z' },
  K: { path: 'M4,14 L18,6 L24,14 L18,22 Z' },
  L: { path: 'M12,4 L19,18 L12,24 L5,18 Z' },
  M: { path: 'M4,14 L10,6 L24,14 L10,22 Z' },
  // N : grand X traversant toute la croix
  N: { path: 'M4,4 L24,24 M24,4 L4,24' },
  // O-R : chevrons ouverts A-D avec un point
  O: { path: 'M5,5 L14,23 L23,5', dot: [14, 10] },
  P: { path: 'M23,5 L5,14 L23,23', dot: [18, 14] },
  Q: { path: 'M5,23 L14,5 L23,23', dot: [14, 18] },
  R: { path: 'M5,5 L23,14 L5,23', dot: [10, 14] },
  // S-V : triangles fermés (H, F, E, G) avec un point intérieur
  S: { path: 'M5,5 L23,5 L14,23 Z', dot: [14, 11] },
  T: { path: 'M23,5 L5,14 L23,23 Z', dot: [17, 14] },
  U: { path: 'M5,5 L23,14 L5,23 Z', dot: [11, 14] },
  V: { path: 'M14,5 L23,23 L5,23 Z', dot: [14, 17] },
  // W-Z : pointes (L, I, K, M) avec un point intérieur
  W: { path: 'M12,4 L19,18 L12,24 L5,18 Z', dot: [12, 16] },
  X: { path: 'M12,4 L19,10 L12,24 L5,10 Z', dot: [12, 12] },
  Y: { path: 'M4,14 L18,6 L24,14 L18,22 Z', dot: [16, 14] },
  Z: { path: 'M4,14 L10,6 L24,14 L10,22 Z', dot: [12, 14] },
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

type TemplarRomanPart = { char: 'O' | 'I' | 'V' | 'X'; dx: number };

const TEMPLAR_ROMAN_DIGIT_COMPOSITES: Record<
  string,
  { width: number; parts: TemplarRomanPart[] }
> = {
  '0': { width: 28, parts: [{ char: 'O', dx: 0 }] },
  '1': { width: 24, parts: [{ char: 'I', dx: 0 }] },
  '2': { width: 38, parts: [{ char: 'I', dx: 0 }, { char: 'I', dx: 14 }] },
  '3': { width: 52, parts: [{ char: 'I', dx: 0 }, { char: 'I', dx: 14 }, { char: 'I', dx: 28 }] },
  '4': { width: 40, parts: [{ char: 'I', dx: 0 }, { char: 'V', dx: 12 }] },
  '5': { width: 28, parts: [{ char: 'V', dx: 0 }] },
  '6': { width: 39, parts: [{ char: 'V', dx: 0 }, { char: 'I', dx: 12 }] },
  '7': { width: 53, parts: [{ char: 'V', dx: 0 }, { char: 'I', dx: 12 }, { char: 'I', dx: 26 }] },
  '8': { width: 67, parts: [{ char: 'V', dx: 0 }, { char: 'I', dx: 12 }, { char: 'I', dx: 26 }, { char: 'I', dx: 40 }] },
  '9': { width: 38, parts: [{ char: 'I', dx: 0 }, { char: 'X', dx: 14 }] },
};

function renderTemplarGlyphElements(def: TemplarGlyphDef, stroke: string): string {
  const dotSvg = def.dot
    ? `<circle cx="${def.dot[0]}" cy="${def.dot[1]}" r="2.2" fill="${stroke}"/>`
    : '';
  return `<path d="${def.path}" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>${dotSvg}`;
}

export function renderTemplierSVG(
  text: string,
  options: { strokeColor?: string; showLabels?: boolean; romanDigits?: boolean } = {},
): string {
  const clean = normalizeAccents(text).toUpperCase().replace(/[^A-Z0-9 \n]/g, '');
  const stroke = options.strokeColor || 'currentColor';
  const useRomanDigits = Boolean(options.romanDigits);
  const lines = clean.split('\n');
  const cellW = 30;
  const rowH = options.showLabels ? 42 : 30;
  let maxW = 60;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 4 + rowIdx * rowH;
    let cursorX = 4;
    const words = line.trim().split(/\s+/).filter(Boolean);
    words.forEach((word, wIdx) => {
      if (wIdx > 0) cursorX += 14;
      for (const ch of word) {
        const def = TEMPLAR_SVG_MAP[ch];
        const romanComposite = useRomanDigits ? TEMPLAR_ROMAN_DIGIT_COMPOSITES[ch] : undefined;
        let advanceW = cellW;

        if (def) {
          parts.push(`<g transform="translate(${cursorX}, ${oy})">${renderTemplarGlyphElements(def, stroke)}</g>`);
        } else if (romanComposite) {
          advanceW = romanComposite.width + 4;
          parts.push(`<g transform="translate(${cursorX}, ${oy})">`);
          for (const part of romanComposite.parts) {
            const partDef = TEMPLAR_SVG_MAP[part.char];
            if (partDef) {
              parts.push(`<g transform="translate(${part.dx}, 0)">${renderTemplarGlyphElements(partDef, stroke)}</g>`);
            }
          }
          parts.push(`</g>`);
        } else {
          parts.push(
            `<text x="${cursorX + 12}" y="${oy + 19}" text-anchor="middle" font-size="14" font-weight="600" font-family="var(--font-ui)" fill="${stroke}">${escapeXml(ch)}</text>`,
          );
        }
        if (options.showLabels) {
          parts.push(
            `<text x="${cursorX + advanceW / 2 - 1}" y="${oy + 35}" text-anchor="middle" font-size="10" font-family="var(--font-ui)" fill="${stroke}" opacity="0.72">${escapeXml(ch)}</text>`,
          );
        }
        cursorX += advanceW;
      }
    });
    if (cursorX > maxW) maxW = cursorX;
  });

  const height = Math.max(36, lines.length * rowH + 6);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${maxW + 4}" height="${height}" viewBox="0 0 ${maxW + 4} ${height}">${parts.join('')}</svg>`;
}

export interface TemplierFigureItem {
  id: string;
  label: string;
  svg: string;
}

/**
 * Generates the 8 independent Maltese-cross SVG figures (I–VIII):
 * - Fig I: clean Maltese cross arms without outer octagon/hexagon perimeter border
 * - Fig V (N): large X spanning full height from top to bottom
 * - Larger default construction dashes & dots with customizable size options
 * - Interactive data-annexe-role attributes for direct-manipulation click popovers
 */
export function renderTemplierCrossFiguresSVG(
  options: {
    strokeColor?: string;
    accentColor?: string;
    helpLevel?: 'all' | 'half';
    dotRadius?: number;
    skeletonWidth?: number;
    skeletonOpacity?: number;
    strokeWidth?: number;
    customLabels?: Record<string, string>;
  } = {},
): TemplierFigureItem[] {
  const stroke = options.strokeColor || 'currentColor';
  const accent = options.accentColor || '#c8102e';
  const dotR = options.dotRadius ?? 6.2;
  const skelW = options.skeletonWidth ?? 1.85;
  const skelOp = options.skeletonOpacity ?? 0.58;
  const mainW = options.strokeWidth ?? 3.4;
  const dashPattern = `${(skelW * 2.6).toFixed(1)} ${(skelW * 2.0).toFixed(1)}`;
  const labels = options.customLabels || {};
  const lbl = (key: string, fallback: string) => escapeXml(labels[key] ?? fallback);

  // Clean Maltese cross arm construction lines (diagonal arm sides + inner crossbars)
  const crossArmSkeleton = (rot: number) => `
    <g transform="rotate(${rot})">
      <path data-annexe-role="skeleton" d="M0,0 L-41.4,-100.0 M0,0 L41.4,-100.0 M-24.9,-60.0 H24.9 M-24.9,-60.0 L0,-75.0 L24.9,-60.0 M-41.4,-100.0 L0,-75.0 L41.4,-100.0" fill="none" stroke="${stroke}" stroke-opacity="${skelOp}" stroke-width="${skelW}" stroke-dasharray="${dashPattern}" stroke-linejoin="round" style="cursor:pointer"/>
    </g>
  `;

  const fullSkeleton = [0, 90, 180, 270].map(crossArmSkeleton).join('');

  const wrapSvg = (romanKey: string, defaultRoman: string, inner: string, includeSkeleton = true) => `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="-124 -128 248 250" width="160" height="162" style="overflow:visible">
      <text data-annexe-role="text" data-annexe-key="${romanKey}" x="-112" y="-104" font-size="15" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" opacity="0.86" style="cursor:text">${lbl(romanKey, defaultRoman)}</text>
      ${includeSkeleton ? fullSkeleton : ''}
      ${inner}
    </svg>
  `.trim();

  const textNode = (x: number, y: number, key: string, fallback: string, size = 16) =>
    `<text data-annexe-role="text" data-annexe-key="${key}" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="700" font-family="var(--font-ui)" fill="${stroke}" style="cursor:text">${lbl(key, fallback)}</text>`;

  // I. Sceau complet : traits de la couleur du thème (currentColor), croix remplie avec la couleur de mise en avant uniquement, petits triangles intérieurs en pointillés
  const figI = wrapSvg(
    'fig_1',
    'I.',
    [
      ...[0, 90, 180, 270].map(
        (rot) => `
        <g transform="rotate(${rot})">
          <path data-annexe-role="accent" d="M0,0 L-41.4,-100.0 L0,-75.0 L41.4,-100.0 Z" fill="${accent}" stroke="${stroke}" stroke-width="${Math.max(2.2, mainW * 0.78)}" stroke-linejoin="round" style="cursor:pointer"/>
        </g>`,
      ),
      `<polygon points="-41.4,-100.0 41.4,-100.0 100.0,-41.4 100.0,41.4 41.4,100.0 -41.4,100.0 -100.0,41.4 -100.0,-41.4" fill="none" stroke="${stroke}" stroke-width="${Math.max(2.2, mainW * 0.78)}" stroke-linejoin="round"/>`,
      ...[0, 90, 180, 270].map(
        (rot) => `
        <g transform="rotate(${rot})">
          <path data-annexe-role="skeleton" d="M-24.9,-60.0 H24.9 M-24.9,-60.0 L0,-75.0 L24.9,-60.0" fill="none" stroke="${stroke}" stroke-opacity="${Math.min(1, skelOp + 0.2)}" stroke-width="${skelW}" stroke-dasharray="${dashPattern}" stroke-linecap="round" stroke-linejoin="round" style="cursor:pointer"/>
        </g>`,
      ),
    ].join(''),
    false,
  );

  // II. Chevrons ouverts (A, B, C, D) — prolongés jusqu'au bout des arêtes
  const figII = wrapSvg(
    'fig_2',
    'II.',
    [
      `<path data-annexe-role="accent" d="M-41.4,-100.0 L0,0 L41.4,-100.0" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M100.0,-41.4 L0,0 L100.0,41.4" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M-41.4,100.0 L0,0 L41.4,100.0" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M-100.0,-41.4 L0,0 L-100.0,41.4" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" stroke-linejoin="round" style="cursor:pointer"/>`,
      textNode(0, -56, 'A', 'A'),
      textNode(58, 0, 'B', 'B'),
      textNode(0, 58, 'C', 'C'),
      textNode(-58, 0, 'D', 'D'),
    ].join(''),
  );

  // III. Triangles fermés (H haut, F droite, G bas, E gauche)
  const figIII = wrapSvg(
    'fig_3',
    'III.',
    [
      `<path data-annexe-role="accent" d="M-24.9,-60.0 L0,0 L24.9,-60.0 Z" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M60.0,-24.9 L0,0 L60.0,24.9 Z" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M-24.9,60.0 L0,0 L24.9,60.0 Z" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M-60.0,-24.9 L0,0 L-60.0,24.9 Z" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="round" style="cursor:pointer"/>`,
      textNode(0, -41, 'H', 'H', 15),
      textNode(42, 0, 'F', 'F', 15),
      textNode(0, 42, 'G', 'G', 15),
      textNode(-42, 0, 'E', 'E', 15),
    ].join(''),
  );

  // IV. Pointes de la croix de Malte (I/J, K, L, M)
  const figIV = wrapSvg(
    'fig_4',
    'IV.',
    [
      `<path data-annexe-role="accent" d="M0,0 L-24.9,-60.0 L0,-75.0 L24.9,-60.0 Z" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M0,0 L60.0,-24.9 L75.0,0 L60.0,24.9 Z" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M0,0 L-24.9,60.0 L0,75.0 L24.9,60.0 Z" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M0,0 L-60.0,-24.9 L-75.0,0 L-60.0,24.9 Z" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="round" style="cursor:pointer"/>`,
      textNode(0, -95, 'IJ', 'I/J', 14),
      textNode(95, 0, 'K', 'K', 15),
      textNode(0, 95, 'L', 'L', 15),
      textNode(-95, 0, 'M', 'M', 15),
    ].join(''),
  );

  // V. Grand X de haut en bas (N)
  const figV = wrapSvg(
    'fig_5',
    'V.',
    [
      `<path data-annexe-role="accent" d="M-41.4,-100.0 L41.4,100.0 M41.4,-100.0 L-41.4,100.0" fill="none" stroke="${accent}" stroke-width="${mainW + 0.3}" stroke-linecap="round" style="cursor:pointer"/>`,
      textNode(0, -68, 'N', 'N', 16),
    ].join(''),
  );

  const halfList: TemplierFigureItem[] = [
    { id: 'fig_1', label: labels.fig_1 ?? 'I. Construction', svg: figI },
    { id: 'fig_2', label: labels.fig_2 ?? 'II. A–D', svg: figII },
    { id: 'fig_3', label: labels.fig_3 ?? 'III. E–H', svg: figIII },
    { id: 'fig_4', label: labels.fig_4 ?? 'IV. I/J–M', svg: figIV },
    { id: 'fig_5', label: labels.fig_5 ?? 'V. N', svg: figV },
  ];

  if (options.helpLevel === 'half') {
    return halfList;
  }

  // VI. Chevrons ouverts avec point (O, P, Q, R) — prolongés jusqu'au bout des arêtes
  const figVI = wrapSvg(
    'fig_6',
    'VI.',
    [
      `<path data-annexe-role="accent" d="M-41.4,-100.0 L0,0 L41.4,-100.0" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M100.0,-41.4 L0,0 L100.0,41.4" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M-41.4,100.0 L0,0 L41.4,100.0" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M-100.0,-41.4 L0,0 L-100.0,41.4" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linecap="round" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="0" cy="-70" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="70" cy="0" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="0" cy="70" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="-70" cy="0" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
      textNode(0, -45, 'O', 'O', 15),
      textNode(45, 0, 'P', 'P', 15),
      textNode(0, 45, 'Q', 'Q', 15),
      textNode(-45, 0, 'R', 'R', 15),
    ].join(''),
  );

  // VII. Triangles fermés avec point (S, T, U, V)
  const figVII = wrapSvg(
    'fig_7',
    'VII.',
    [
      `<path data-annexe-role="accent" d="M-24.9,-60.0 L0,0 L24.9,-60.0 Z" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M60.0,-24.9 L0,0 L60.0,24.9 Z" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M-24.9,60.0 L0,0 L24.9,60.0 Z" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M-60.0,-24.9 L0,0 L-60.0,24.9 Z" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="0" cy="-41" r="${Math.max(4, dotR * 0.94)}" fill="${accent}" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="41" cy="0" r="${Math.max(4, dotR * 0.94)}" fill="${accent}" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="0" cy="41" r="${Math.max(4, dotR * 0.94)}" fill="${accent}" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="-41" cy="0" r="${Math.max(4, dotR * 0.94)}" fill="${accent}" style="cursor:pointer"/>`,
      textNode(0, -82, 'S', 'S', 15),
      textNode(82, 0, 'T', 'T', 15),
      textNode(0, 82, 'V', 'V', 15),
      textNode(-82, 0, 'U', 'U', 15),
    ].join(''),
  );

  // VIII. Pointes de croix avec point (X haut, Y droite, W bas, Z gauche)
  const figVIII = wrapSvg(
    'fig_8',
    'VIII.',
    [
      `<path data-annexe-role="accent" d="M0,0 L-24.9,-60.0 L0,-75.0 L24.9,-60.0 Z" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M0,0 L60.0,-24.9 L75.0,0 L60.0,24.9 Z" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M0,0 L-24.9,60.0 L0,75.0 L24.9,60.0 Z" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M0,0 L-60.0,-24.9 L-75.0,0 L-60.0,24.9 Z" fill="none" stroke="${accent}" stroke-width="${mainW}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="0" cy="-54" r="${Math.max(3.8, dotR * 0.9)}" fill="${accent}" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="54" cy="0" r="${Math.max(3.8, dotR * 0.9)}" fill="${accent}" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="0" cy="54" r="${Math.max(3.8, dotR * 0.9)}" fill="${accent}" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="-54" cy="0" r="${Math.max(3.8, dotR * 0.9)}" fill="${accent}" style="cursor:pointer"/>`,
      textNode(0, -95, 'X', 'X', 15),
      textNode(95, 0, 'Y', 'Y', 15),
      textNode(0, 95, 'W', 'W', 15),
      textNode(-95, 0, 'Z', 'Z', 15),
    ].join(''),
  );

  return [
    ...halfList,
    { id: 'fig_6', label: labels.fig_6 ?? 'VI. O–R', svg: figVI },
    { id: 'fig_7', label: labels.fig_7 ?? 'VII. S–V', svg: figVII },
    { id: 'fig_8', label: labels.fig_8 ?? 'VIII. W–Z', svg: figVIII },
  ];
}

export function renderTemplierKeySVG(
  options: { strokeColor?: string; accentColor?: string } = {},
): string {
  const figs = renderTemplierCrossFiguresSVG({
    strokeColor: options.strokeColor,
    accentColor: options.accentColor,
    helpLevel: 'all',
  });
  return figs[1]?.svg || figs[0]?.svg || '';
}

export function encodeTemplier(text: string): {
  encoded_text: string;
  font_family: string;
  svg: string;
} {
  const normalized = normalizeAccents(text).toLowerCase().replace(/[^a-z0-9 \n]/g, '');
  return {
    encoded_text: normalized,
    font_family: 'TemplarsCipherPlus',
    svg: renderTemplierSVG(normalized),
  };
}

export function decodeTemplier(text: string): string {
  return text.toUpperCase();
}

export default {
  id: 'templier',
  name: 'Chiffre des Templiers (croix de Malte)',
  capability: 'symbolic_visual',
  settings: TEMPLIER_SETTINGS,
  transform: (text: string) => encodeTemplier(text).encoded_text,
  encode: encodeTemplier,
  decode: decodeTemplier,
  renderSVG: renderTemplierSVG,
  renderKeySVG: renderTemplierKeySVG,
  renderCrossFiguresSVG: renderTemplierCrossFiguresSVG,
};
