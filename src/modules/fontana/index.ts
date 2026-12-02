/**
 * Giovanni Fontana Cipher Module (~1420, Bellicorum instrumentorum liber)
 * Implements the exact 15th-century geometric glyphs (a, b, c, d, e, f, g, h, i, l, m, n, o, p, q, r, s, t, u/v, x, z)
 * in vector SVG with optional medieval Latin letter equivalences (J→I, V→U, K→C, Y→I, W→UU).
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export type FontanaMode = 'svg' | 'text';

export const FONTANA_CIPHER_SETTINGS: ModuleSettingField[] = [
  {
    key: 'fontanaMode',
    label: 'Rendu Fontana',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (glyphes de 1420)' },
      { value: 'text', label: 'Transcription latine XVe s.' },
    ],
  },
  {
    key: 'fontanaLatinEquiv',
    label: 'Équivalences latines XVe s. (J→I, V→U, K→C, Y→I, W→UU)',
    type: 'toggle',
    defaultValue: true,
    hint: 'Adapte les lettres modernes absentes de l’alphabet latin de Fontana',
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les symboles',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface FontanaOptions {
  fontanaMode?: FontanaMode;
  fontanaLatinEquiv?: boolean;
  showSvgLabels?: boolean;
  decode?: boolean;
}

/**
 * Exact TikZ geometric primitives converted to a 28×28 SVG cell centered at (14, 14) with scale 10
 * (SVG y = 14 - 10 * y_tikz, SVG x = 14 + 10 * x_tikz).
 */
interface FontanaGlyphElements {
  paths?: string[];
  circles?: Array<{ cx: number; cy: number; r: number }>;
  ellipses?: Array<{ cx: number; cy: number; rx: number; ry: number }>;
}

const FONTANA_GLYPH_MAP: Record<string, FontanaGlyphElements> = {
  // a : cercle + trait ouest
  a: {
    circles: [{ cx: 14, cy: 14, r: 6 }],
    paths: ['M8 14L3 14'],
  },
  // b : barre verticale + boucle droite basse
  b: {
    paths: ['M11 22L11 6', 'M11 16L18 16L18 22L11 22'],
  },
  // c : angle ouvert à droite
  c: {
    paths: ['M18 7L11 7L11 21L18 21'],
  },
  // d : barre verticale + boucle gauche basse
  d: {
    paths: ['M17 22L17 6', 'M17 16L10 16L10 22L17 22'],
  },
  // e : cercle + trait nord
  e: {
    circles: [{ cx: 14, cy: 14, r: 6 }],
    paths: ['M14 8L14 3'],
  },
  // f : barre verticale + deux traits haut droite
  f: {
    paths: ['M11 22L11 6L18 6', 'M11 12L17 12'],
  },
  // g : cercle bas + barre droite descendante
  g: {
    circles: [{ cx: 14, cy: 12, r: 4.5 }],
    paths: ['M18.5 12L18.5 22L12 22'],
  },
  // h : barre verticale gauche + arche droite
  h: {
    paths: ['M10 22L10 6', 'M10 13L18 13L18 22'],
  },
  // i : ovale vertical sans trait
  i: {
    ellipses: [{ cx: 14, cy: 14, rx: 3.5, ry: 6.5 }],
  },
  // l : équerre simple
  l: {
    paths: ['M11 6L11 22L18 22'],
  },
  // m : trois barres verticales reliées en haut
  m: {
    paths: ['M9 21L9 9L19 9L19 21', 'M14 9L14 21'],
  },
  // n : deux barres verticales reliées en haut
  n: {
    paths: ['M10 21L10 9L18 9L18 21'],
  },
  // o : cercle + trait sud
  o: {
    circles: [{ cx: 14, cy: 14, r: 6 }],
    paths: ['M14 20L14 25'],
  },
  // p : barre verticale + boucle droite haute
  p: {
    paths: ['M11 22L11 6L18 6L18 12L11 12'],
  },
  // q : barre verticale + boucle gauche haute
  q: {
    paths: ['M17 22L17 6L10 6L10 12L17 12'],
  },
  // r : barre verticale + crochet haut droite
  r: {
    paths: ['M11 22L11 8L18 8'],
  },
  // s : ligne brisée en Z inversé
  s: {
    paths: ['M18 7L10 7L18 21L10 21'],
  },
  // t : croix simple
  t: {
    paths: ['M14 22L14 6', 'M10 11L18 11'],
  },
  // u / v : cercle + trait est
  u: {
    circles: [{ cx: 14, cy: 14, r: 6 }],
    paths: ['M20 14L25 14'],
  },
  v: {
    circles: [{ cx: 14, cy: 14, r: 6 }],
    paths: ['M20 14L25 14'],
  },
  // x : croix de Saint-André
  x: {
    paths: ['M10 20L18 8', 'M10 8L18 20'],
  },
  // z : Z standard
  z: {
    paths: ['M10 7L18 7L10 21L18 21'],
  },
};

export const FONTANA_CANONICAL_LETTERS = [
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'l',
  'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'x', 'z',
] as const;

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function normalizeFontanaText(
  text: string,
  latinEquiv = true,
): string {
  const lower = normalizeAccents(text).toLowerCase();
  if (!latinEquiv) {
    return lower.replace(/[^a-z \n]/g, ' ').replace(/ {2,}/g, ' ');
  }
  let out = '';
  for (const ch of lower) {
    if (ch === 'j' || ch === 'y') out += 'i';
    else if (ch === 'v') out += 'u';
    else if (ch === 'k') out += 'c';
    else if (ch === 'w') out += 'uu';
    else if ((ch >= 'a' && ch <= 'z') || ch === ' ' || ch === '\n') out += ch;
    else out += ' ';
  }
  return out.replace(/ {2,}/g, ' ');
}

export function encodeFontana(
  text: string,
  options: FontanaOptions = {},
): string {
  if (options.decode) return decodeFontana(text);
  const latinEquiv = options.fontanaLatinEquiv ?? true;
  return normalizeFontanaText(text, latinEquiv).toUpperCase();
}

export function decodeFontana(cipher: string): string {
  return normalizeAccents(cipher)
    .toUpperCase()
    .replace(/[^A-Z \n]/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

function renderGlyphGroup(
  ch: string,
  ox: number,
  oy: number,
  stroke: string,
): string {
  const def = FONTANA_GLYPH_MAP[ch];
  if (!def) return '';
  const inner: string[] = [];
  if (def.circles) {
    for (const c of def.circles) {
      inner.push(
        `<circle cx="${c.cx}" cy="${c.cy}" r="${c.r}" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
    }
  }
  if (def.ellipses) {
    for (const e of def.ellipses) {
      inner.push(
        `<ellipse cx="${e.cx}" cy="${e.cy}" rx="${e.rx}" ry="${e.ry}" fill="none" stroke="${stroke}" stroke-width="1.8"/>`,
      );
    }
  }
  if (def.paths) {
    for (const d of def.paths) {
      inner.push(
        `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
    }
  }
  return `<g transform="translate(${ox}, ${oy})">${inner.join('')}</g>`;
}

export function renderFontanaSVG(
  text: string,
  options: {
    fontanaLatinEquiv?: boolean;
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const latinEquiv = options.fontanaLatinEquiv ?? true;
  const stroke = options.strokeColor || 'currentColor';
  const normalized = normalizeFontanaText(text, latinEquiv);

  const cellW = 25;
  const rowH = options.showLabels ? 40 : 30;
  let maxW = 48;
  const parts: string[] = [];
  const lines = normalized.split('\n');

  lines.forEach((line, rowIdx) => {
    const oy = 2 + rowIdx * rowH;
    let cx = 2;

    for (const ch of line) {
      if (ch === ' ') {
        cx += 11;
        continue;
      }
      const lookup = FONTANA_GLYPH_MAP[ch] ? ch : ch === 'v' ? 'u' : '';
      if (!lookup) continue;

      parts.push(renderGlyphGroup(lookup, cx, oy, stroke));

      if (options.showLabels) {
        parts.push(
          `<text x="${cx + 14}" y="${oy + 35}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.72">${escapeXml(ch.toUpperCase())}</text>`,
        );
      }

      cx += cellW;
    }

    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(32, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Chiffre de Giovanni Fontana">${parts.join('')}</svg>`;
}

export default {
  id: 'fontana_cipher',
  name: "Giovanni Fontana",
  capability: 'symbolic_visual',
  settings: FONTANA_CIPHER_SETTINGS,
  transform: (text: string, options?: FontanaOptions) => encodeFontana(text, options),
  encode: encodeFontana,
  decode: decodeFontana,
  renderSvg: renderFontanaSVG,
};
