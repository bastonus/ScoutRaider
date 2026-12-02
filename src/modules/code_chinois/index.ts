/**
 * Code Chinois / Variante Samouraï (Scouts du Canada)
 * Référence : https://www.dcode.fr/code-chinois
 *
 * Règles :
 * - 6 voyelles : 1=A, 2=E, 3=I, 4=O, 5=U, 6=Y (0 barre dans l'autre sens pour une voyelle seule).
 * - 20 consonnes : B C D F G H J K L M N P Q R S T V W X Z (0 à 5 barres après la voyelle).
 * - Version classique : Horizontales = voyelle (1–6), Verticales = consonnes (0–5).
 * - Variante samouraï : Verticales = voyelle (1–6), Horizontales = consonnes (0–5). (ex. 3V + 2H = K).
 * - Chiffres optionnels (0–9, désactivés par défaut) : cerclés d'un rond distinctif ;
 *   0 = 0+0, 1–5 = n barres de consonne seules, 6–9 = 1 barre de voyelle + (n−5) barres de consonne.
 * - Rotation globale optionnelle de -90° (désactivée par défaut : écriture en ligne horizontale).
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export type ChineseVariant = 'classic' | 'samourai';

export interface CodeChinoisOptions {
  chineseVariant?: ChineseVariant;
  chineseDigits?: boolean;
  chineseRotate90?: boolean;
  showSvgLabels?: boolean;
  decode?: boolean;
}

export const CODE_CHINOIS_SETTINGS: ModuleSettingField[] = [
  {
    key: 'chineseVariant',
    label: 'Sens du code',
    type: 'select',
    defaultValue: 'classic',
    options: [
      { value: 'classic', label: 'Code Chinois classique (H = voyelles, V = consonnes)' },
      { value: 'samourai', label: 'Variante Samouraï (V = voyelles, H = consonnes)' },
    ],
  },
  {
    key: 'chineseDigits',
    label: 'Chiffres optionnels (0–9 cerclés)',
    type: 'toggle',
    defaultValue: false,
    hint: 'Active le codage maison des chiffres 0–9 entourés d’un cercle distinctif',
  },
  {
    key: 'chineseRotate90',
    label: 'Rotation verticale (−90° à la fin)',
    type: 'toggle',
    defaultValue: false,
    hint: 'Désactivée par défaut (écriture en ligne) ; activer pour pivoter tout le bloc de −90°',
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres de repère',
    type: 'toggle',
    defaultValue: false,
  },
];

export const CODE_CHINOIS_VOWELS = ['A', 'E', 'I', 'O', 'U', 'Y'] as const;
export const CODE_CHINOIS_CONSONANTS = [
  'B', 'C', 'D',
  'F', 'G', 'H',
  'J', 'K', 'L', 'M', 'N',
  'P', 'Q', 'R', 'S', 'T',
  'V', 'W', 'X',
  'Z',
] as const;

export interface CodeChinoisCellSpec {
  char: string;
  isDigit: boolean;
  vowelBars: number; // 1..6 for letters, 0 or 1 for digits
  consBars: number;  // 0..5 for letters, 0..5 for digits
  hBars: number;
  vBars: number;
}

// Lookup table: letter -> [vowelIndex (1..6), consonantOffset (0..5)]
const LETTER_TO_COUNTS: Record<string, [number, number]> = {
  A: [1, 0], B: [1, 1], C: [1, 2], D: [1, 3],
  E: [2, 0], F: [2, 1], G: [2, 2], H: [2, 3],
  I: [3, 0], J: [3, 1], K: [3, 2], L: [3, 3], M: [3, 4], N: [3, 5],
  O: [4, 0], P: [4, 1], Q: [4, 2], R: [4, 3], S: [4, 4], T: [4, 5],
  U: [5, 0], V: [5, 1], W: [5, 2], X: [5, 3],
  Y: [6, 0], Z: [6, 1],
};

const COUNTS_TO_LETTER: Record<string, string> = {};
for (const [ch, [v, c]] of Object.entries(LETTER_TO_COUNTS)) {
  COUNTS_TO_LETTER[`${v},${c}`] = ch;
}

const DIGIT_TO_COUNTS: Record<string, [number, number]> = {
  '0': [0, 0],
  '1': [0, 1],
  '2': [0, 2],
  '3': [0, 3],
  '4': [0, 4],
  '5': [0, 5],
  '6': [1, 1],
  '7': [1, 2],
  '8': [1, 3],
  '9': [1, 4],
};

const COUNTS_TO_DIGIT: Record<string, string> = {};
for (const [d, [v, c]] of Object.entries(DIGIT_TO_COUNTS)) {
  COUNTS_TO_DIGIT[`${v},${c}`] = d;
}

export function getCodeChinoisSpec(
  ch: string,
  variant: ChineseVariant = 'classic',
  includeDigits = false,
): CodeChinoisCellSpec | null {
  const upper = ch.toUpperCase();
  const letterPair = LETTER_TO_COUNTS[upper];
  if (letterPair) {
    const [vowelBars, consBars] = letterPair;
    return {
      char: upper,
      isDigit: false,
      vowelBars,
      consBars,
      hBars: variant === 'classic' ? vowelBars : consBars,
      vBars: variant === 'classic' ? consBars : vowelBars,
    };
  }
  if (includeDigits && DIGIT_TO_COUNTS[upper]) {
    const [vowelBars, consBars] = DIGIT_TO_COUNTS[upper];
    return {
      char: upper,
      isDigit: true,
      vowelBars,
      consBars,
      hBars: variant === 'classic' ? vowelBars : consBars,
      vBars: variant === 'classic' ? consBars : vowelBars,
    };
  }
  return null;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function hash01(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return x / 4294967295;
}

function signedJitter(seed: number, amplitude: number): number {
  return (hash01(seed) * 2 - 1) * amplitude;
}

// Cell geometry constants (44x44 cell, all bars fixed length 26, identical stroke width)
const CELL = 44;
const CENTER = CELL / 2; // 22
const BAR_START = 9;
const BAR_END = 35; // length = 26
const BAR_MID = (BAR_START + BAR_END) / 2; // 22
const BAR_PITCH = 4.05; // 6 bars span 5 * 4.05 = 20.25 -> max offset +-10.125 (stays well inside [9..35])
const STROKE_W = 2.05;
const DIGIT_CIRCLE_R = 19.6;

function buildHandDrawnBarPath(
  axis: 'h' | 'v',
  fixedCoord: number,
  seedBase: number,
): string {
  const j1 = signedJitter(seedBase + 11, 0.34);
  const j2 = signedJitter(seedBase + 23, 0.34);
  const bow = signedJitter(seedBase + 37, 0.52);

  if (axis === 'h') {
    const y1 = fixedCoord + j1;
    const y2 = fixedCoord + j2;
    const my = fixedCoord + bow;
    return `M${BAR_START.toFixed(2)},${y1.toFixed(2)} Q${BAR_MID.toFixed(2)},${my.toFixed(2)} ${BAR_END.toFixed(2)},${y2.toFixed(2)}`;
  }
  const x1 = fixedCoord + j1;
  const x2 = fixedCoord + j2;
  const mx = fixedCoord + bow;
  return `M${x1.toFixed(2)},${BAR_START.toFixed(2)} Q${mx.toFixed(2)},${BAR_MID.toFixed(2)} ${x2.toFixed(2)},${BAR_END.toFixed(2)}`;
}

function computeBarCoords(count: number): number[] {
  if (count <= 0) return [];
  const out: number[] = [];
  const halfSpan = ((count - 1) * BAR_PITCH) / 2;
  for (let i = 0; i < count; i++) {
    out.push(CENTER - halfSpan + i * BAR_PITCH);
  }
  return out;
}

export function renderCodeChinoisGlyphInner(
  spec: CodeChinoisCellSpec,
  stroke: string,
  cellSeedOffset = 0,
): string {
  const parts: string[] = [];
  const baseSeed = spec.char.charCodeAt(0) * 131 + cellSeedOffset * 17;

  if (spec.isDigit) {
    // Hand-drawn subtle circular ring distinguishing digits from letters
    const r = DIGIT_CIRCLE_R;
    const d1 = signedJitter(baseSeed + 5, 0.35);
    const d2 = signedJitter(baseSeed + 9, 0.35);
    parts.push(
      `<circle cx="${(CENTER + d1 * 0.4).toFixed(2)}" cy="${(CENTER + d2 * 0.4).toFixed(2)}" r="${r.toFixed(2)}" fill="none" stroke="${stroke}" stroke-width="1.55" stroke-linecap="round"/>`,
    );
  }

  const hCoords = computeBarCoords(spec.hBars);
  const vCoords = computeBarCoords(spec.vBars);

  hCoords.forEach((y, i) => {
    const d = buildHandDrawnBarPath('h', y, baseSeed + i * 41 + 100);
    parts.push(
      `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${STROKE_W}" stroke-linecap="round" stroke-linejoin="round"/>`,
    );
  });

  vCoords.forEach((x, i) => {
    const d = buildHandDrawnBarPath('v', x, baseSeed + i * 53 + 500);
    parts.push(
      `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${STROKE_W}" stroke-linecap="round" stroke-linejoin="round"/>`,
    );
  });

  return parts.join('');
}

export function normalizeCodeChinoisText(text: string): string {
  return normalizeAccents(text)
    .toUpperCase()
    .replace(/[^A-Z0-9 \n]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ');
}

export function encodeCodeChinois(
  text: string,
  options: CodeChinoisOptions = {},
): string {
  if (options.decode) return decodeCodeChinois(text, options);
  const variant: ChineseVariant = options.chineseVariant ?? 'classic';
  const includeDigits = Boolean(options.chineseDigits);
  const clean = normalizeCodeChinoisText(text).trim();
  if (!clean) return '';

  const lines = clean.split('\n');
  return lines
    .map((line) => {
      const words = line.trim().split(/\s+/).filter(Boolean);
      return words
        .map((word) => {
          const tokens: string[] = [];
          for (const ch of word) {
            const spec = getCodeChinoisSpec(ch, variant, includeDigits);
            if (spec) {
              const pair =
                variant === 'classic'
                  ? `${spec.hBars}H${spec.vBars}V`
                  : `${spec.vBars}V${spec.hBars}H`;
              tokens.push(spec.isDigit ? `[${pair}]` : pair);
            } else if (ch >= '0' && ch <= '9') {
              tokens.push(ch);
            }
          }
          return tokens.join(' ');
        })
        .join(' / ');
    })
    .join('\n');
}

export function decodeCodeChinois(
  cipher: string,
  options: CodeChinoisOptions = {},
): string {
  const variant: ChineseVariant = options.chineseVariant ?? 'classic';
  const lines = cipher.trim().split(/\r?\n/);

  return lines
    .map((line) => {
      const words = line.split('/').map((w) => w.trim());
      return words
        .map((word) => {
          if (!word) return '';
          const tokens = word.split(/\s+/).filter(Boolean);
          return tokens
            .map((tok) => {
              const digitMatch = tok.match(/^\[(\d+)([HV])(\d+)([HV])\]$/i);
              if (digitMatch) {
                const n1 = parseInt(digitMatch[1], 10);
                const a1 = digitMatch[2].toUpperCase();
                const n2 = parseInt(digitMatch[3], 10);
                const a2 = digitMatch[4].toUpperCase();
                const h = a1 === 'H' ? n1 : a2 === 'H' ? n2 : 0;
                const v = a1 === 'V' ? n1 : a2 === 'V' ? n2 : 0;
                const vowel = variant === 'classic' ? h : v;
                const cons = variant === 'classic' ? v : h;
                return COUNTS_TO_DIGIT[`${vowel},${cons}`] ?? tok;
              }
              const letterMatch = tok.match(/^(\d+)([HV])(\d+)([HV])$/i);
              if (letterMatch) {
                const n1 = parseInt(letterMatch[1], 10);
                const a1 = letterMatch[2].toUpperCase();
                const n2 = parseInt(letterMatch[3], 10);
                const a2 = letterMatch[4].toUpperCase();
                const h = a1 === 'H' ? n1 : a2 === 'H' ? n2 : 0;
                const v = a1 === 'V' ? n1 : a2 === 'V' ? n2 : 0;
                const vowel = variant === 'classic' ? h : v;
                const cons = variant === 'classic' ? v : h;
                return COUNTS_TO_LETTER[`${vowel},${cons}`] ?? tok;
              }
              return tok;
            })
            .join('');
        })
        .filter(Boolean)
        .join(' ');
    })
    .join('\n');
}

function wrapLinesCleanly(text: string, maxCharsPerLine = 14): string[] {
  const rawLines = text.split('\n');
  const out: string[] = [];

  for (const rawLine of rawLines) {
    const words = rawLine.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      out.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxCharsPerLine) {
        current += ' ' + word;
      } else {
        out.push(current);
        current = word;
      }
    }
    if (current) out.push(current);
  }
  return out.length > 0 ? out : [''];
}

export function renderCodeChinoisSingleGlyphSVG(
  ch: string,
  options: {
    chineseVariant?: ChineseVariant;
    chineseDigits?: boolean;
    strokeColor?: string;
    size?: number;
  } = {},
): string {
  const variant = options.chineseVariant ?? 'classic';
  const stroke = options.strokeColor || 'currentColor';
  const size = options.size ?? 32;
  const spec = getCodeChinoisSpec(ch, variant, options.chineseDigits ?? true);
  if (!spec) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CELL} ${CELL}" width="${size}" height="${size}"><text x="${CENTER}" y="${CENTER + 5}" text-anchor="middle" font-size="18" font-weight="600" fill="${stroke}">${escapeXml(ch)}</text></svg>`;
  }
  const inner = renderCodeChinoisGlyphInner(spec, stroke, 0);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CELL} ${CELL}" width="${size}" height="${size}" class="inline-block overflow-visible" role="img" aria-label="${escapeXml(spec.char)}">${inner}</svg>`;
}

export function renderCodeChinoisSVG(
  text: string,
  options: {
    chineseVariant?: ChineseVariant;
    chineseDigits?: boolean;
    chineseRotate90?: boolean;
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const variant: ChineseVariant = options.chineseVariant ?? 'classic';
  const includeDigits = Boolean(options.chineseDigits);
  const rotate90 = Boolean(options.chineseRotate90);
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showLabels);

  const clean = normalizeCodeChinoisText(text);
  const lines = rotate90 ? wrapLinesCleanly(clean, 14) : clean.split('\n');

  const cellGap = 8;
  const wordGap = 30;
  const padX = 6;
  const padY = 6;
  const rowStep = showLabels ? CELL + 18 : CELL + 10;

  let maxRowW = CELL + padX * 2;
  const bodyParts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = padY + rowIdx * rowStep;
    let cx = padX;
    const words = line.trim().split(/\s+/).filter(Boolean);

    words.forEach((word, wIdx) => {
      if (wIdx > 0) {
        cx += wordGap;
      }
      for (let i = 0; i < word.length; i++) {
        const ch = word[i];
        const spec = getCodeChinoisSpec(ch, variant, includeDigits);

        if (spec) {
          const inner = renderCodeChinoisGlyphInner(spec, stroke, rowIdx * 97 + wIdx * 31 + i);
          bodyParts.push(`<g transform="translate(${cx}, ${oy})">${inner}</g>`);
        } else {
          // Plain unencoded digit when optional digits are disabled
          bodyParts.push(
            `<text x="${cx + CENTER}" y="${oy + CENTER + 5}" text-anchor="middle" font-size="16" font-weight="700" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(ch)}</text>`,
          );
        }

        if (showLabels) {
          const lx = cx + CENTER;
          const ly = oy + CELL + 10;
          const labelTransform = rotate90 ? ` transform="rotate(90 ${lx} ${ly})"` : '';
          bodyParts.push(
            `<text x="${lx}" y="${ly}"${labelTransform} text-anchor="middle" dominant-baseline="central" font-size="9.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.72">${escapeXml(ch)}</text>`,
          );
        }

        cx += CELL + cellGap;
      }
    });

    const rowW = words.length > 0 ? cx - cellGap + padX : CELL + padX * 2;
    if (rowW > maxRowW) maxRowW = rowW;
  });

  const unrotW = Math.ceil(Math.max(CELL + padX * 2, maxRowW));
  const unrotH = Math.ceil(Math.max(CELL + padY * 2, padY * 2 + lines.length * rowStep - (showLabels ? 4 : 8)));

  if (rotate90) {
    // Rotate the entire rendered composition -90° at the end
    const finalW = unrotH;
    const finalH = unrotW;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${finalW} ${finalH}" width="${finalW}" height="${finalH}" class="inline-block overflow-visible" role="img" aria-label="Code ${variant === 'samourai' ? 'Samouraï' : 'Chinois'}"><g transform="translate(0, ${unrotW}) rotate(-90)">${bodyParts.join('')}</g></svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${unrotW} ${unrotH}" width="${unrotW}" height="${unrotH}" class="inline-block overflow-visible" role="img" aria-label="Code ${variant === 'samourai' ? 'Samouraï' : 'Chinois'}">${bodyParts.join('')}</svg>`;
}

export interface CodeChinoisDiagramFigure {
  id: string;
  label: string;
  svg: string;
}

export function renderCodeChinoisAnnexeFiguresSVG(options: {
  chineseVariant?: ChineseVariant;
  chineseDigits?: boolean;
  chineseRotate90?: boolean;
  accentColor?: string;
} = {}): CodeChinoisDiagramFigure[] {
  const variant: ChineseVariant = options.chineseVariant ?? 'classic';
  const accent = options.accentColor || '#c8102e';
  const ink = 'currentColor';
  const rotate90 = Boolean(options.chineseRotate90);
  const includeDigits = Boolean(options.chineseDigits);

  // Diagram 1: Reading axes & vowel counts (1..6) + consonant example (K = vowel I(3) + cons 2)
  const sampleSpec = getCodeChinoisSpec('K', variant, false)!;
  const exHCoords = computeBarCoords(sampleSpec.hBars);
  const exVCoords = computeBarCoords(sampleSpec.vBars);

  const vowelAxisLabel =
    variant === 'classic' ? 'Horizontales = Voyelle (1–6)' : 'Verticales = Voyelle (1–6)';
  const consAxisLabel =
    variant === 'classic' ? 'Verticales = Consonnes (0–5)' : 'Horizontales = Consonnes (0–5)';

  // Draw example K centered in [12..68] x [18..74]
  const exSize = 48;
  const exScale = exSize / CELL;
  const exSvg = `<g transform="translate(16, 22) scale(${exScale.toFixed(3)})">
    ${exHCoords
      .map(
        (y, i) =>
          `<path d="${buildHandDrawnBarPath('h', y, 700 + i * 19)}" fill="none" stroke="${variant === 'classic' ? accent : ink}" stroke-width="2.2" stroke-linecap="round"/>`,
      )
      .join('')}
    ${exVCoords
      .map(
        (x, i) =>
          `<path d="${buildHandDrawnBarPath('v', x, 900 + i * 23)}" fill="none" stroke="${variant === 'samourai' ? accent : ink}" stroke-width="2.2" stroke-linecap="round"/>`,
      )
      .join('')}
  </g>`;

  const vowelRows = [
    ['1', 'A', 'B C D'],
    ['2', 'E', 'F G H'],
    ['3', 'I', 'J K L M N'],
    ['4', 'O', 'P Q R S T'],
    ['5', 'U', 'V W X'],
    ['6', 'Y', 'Z'],
  ];

  const rulesSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 112" width="360" height="112" class="max-w-full h-auto">
    <rect x="2" y="2" width="356" height="108" rx="8" fill="none" stroke="rgba(128,128,128,0.28)" stroke-width="1"/>
    ${exSvg}
    <text x="40" y="84" text-anchor="middle" font-size="10" font-weight="700" font-family="ui-monospace,monospace" fill="${accent}">K = ${variant === 'classic' ? '3H + 2V' : '3V + 2H'}</text>
    <text x="40" y="97" text-anchor="middle" font-size="8.5" font-family="system-ui,sans-serif" fill="${ink}" opacity="0.72">(I + 2 cons.)</text>

    <line x1="86" y1="12" x2="86" y2="100" stroke="rgba(128,128,128,0.22)" stroke-width="1"/>
    <text x="98" y="20" font-size="9.5" font-weight="700" font-family="system-ui,sans-serif" fill="${accent}">${escapeXml(vowelAxisLabel)}</text>
    <text x="98" y="33" font-size="9.5" font-weight="600" font-family="system-ui,sans-serif" fill="${ink}" opacity="0.82">${escapeXml(consAxisLabel)}</text>

    ${vowelRows
      .map(([num, vow, cons], idx) => {
        const y = 49 + idx * 10.5;
        return `<text x="98" y="${y}" font-size="8.8" font-weight="700" font-family="ui-monospace,monospace" fill="${accent}">${num}→${vow}</text>
                <text x="132" y="${y}" font-size="8.6" font-family="ui-monospace,monospace" fill="${ink}" opacity="0.82">${cons}</text>`;
      })
      .join('')}

    ${
      rotate90
        ? `<g transform="translate(248, 44)">
            <rect x="0" y="0" width="100" height="54" rx="6" fill="none" stroke="${accent}" stroke-opacity="0.45" stroke-dasharray="3 2" stroke-width="1"/>
            <text x="50" y="16" text-anchor="middle" font-size="8.5" font-weight="700" font-family="system-ui,sans-serif" fill="${accent}">Pivot final −90°</text>
            <text x="50" y="30" text-anchor="middle" font-size="8" font-family="system-ui,sans-serif" fill="${ink}" opacity="0.82">Tourner la feuille</text>
            <text x="50" y="42" text-anchor="middle" font-size="8" font-family="system-ui,sans-serif" fill="${ink}" opacity="0.82">+90° (sens horaire)</text>
          </g>`
        : ''
    }
  </svg>`;

  const figures: CodeChinoisDiagramFigure[] = [
    {
      id: 'code_chinois_rules',
      label:
        variant === 'samourai'
          ? 'Règle Samouraï (V = voyelle · H = consonne)'
          : 'Règle classique (H = voyelle · V = consonne)',
      svg: rulesSvg,
    },
  ];

  if (includeDigits) {
    const d0 = getCodeChinoisSpec('0', variant, true)!;
    const d3 = getCodeChinoisSpec('3', variant, true)!;
    const d7 = getCodeChinoisSpec('7', variant, true)!;
    const digitRuleLabel =
      variant === 'classic'
        ? '0 = cercle vide · 1–5 = n V · 6–9 = 1 H + (n−5) V'
        : '0 = cercle vide · 1–5 = n H · 6–9 = 1 V + (n−5) H';

    const digitsDiagramSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 78" width="280" height="78" class="max-w-full h-auto">
      <rect x="2" y="2" width="276" height="74" rx="8" fill="none" stroke="rgba(128,128,128,0.28)" stroke-width="1"/>
      <text x="140" y="16" text-anchor="middle" font-size="8.8" font-weight="700" font-family="system-ui,sans-serif" fill="${accent}">${escapeXml(digitRuleLabel)}</text>
      <g transform="translate(22, 22) scale(0.85)">${renderCodeChinoisGlyphInner(d0, ink, 1)}</g>
      <text x="41" y="69" text-anchor="middle" font-size="9" font-weight="700" font-family="ui-monospace,monospace" fill="${ink}">0</text>
      <g transform="translate(121, 22) scale(0.85)">${renderCodeChinoisGlyphInner(d3, ink, 2)}</g>
      <text x="140" y="69" text-anchor="middle" font-size="9" font-weight="700" font-family="ui-monospace,monospace" fill="${ink}">3</text>
      <g transform="translate(220, 22) scale(0.85)">${renderCodeChinoisGlyphInner(d7, ink, 3)}</g>
      <text x="239" y="69" text-anchor="middle" font-size="9" font-weight="700" font-family="ui-monospace,monospace" fill="${ink}">7</text>
    </svg>`;

    figures.push({
      id: 'code_chinois_digits_rule',
      label: 'Chiffres optionnels cerclés (0–9)',
      svg: digitsDiagramSvg,
    });
  }

  return figures;
}

export default {
  id: 'code_chinois',
  name: 'Code Chinois / Samouraï',
  capability: 'alphanumeric',
  settings: CODE_CHINOIS_SETTINGS,
  transform: (text: string, options?: CodeChinoisOptions) =>
    encodeCodeChinois(text, options),
  encode: encodeCodeChinois,
  decode: decodeCodeChinois,
  renderSvg: renderCodeChinoisSVG,
};
