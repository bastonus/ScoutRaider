/**
 * Morse Module — Standard v2.2
 * Native Unicode Morse (· / −) by default, ASCII (. / -) option, legacy font option,
 * customizable dot/dash symbols & letter/word separators with lossless bidirectional decoding.
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';

export type MorseMode = 'unicode' | 'ascii' | 'custom' | 'font' | 'symbols';
export type MorseSeparatorMode = 'slash_double' | 'space_slash';

export interface MorseEncodeOptions {
  mode?: MorseMode;
  separatorMode?: MorseSeparatorMode;
  dotSymbol?: string;
  dashSymbol?: string;
  letterSep?: string;
  wordSep?: string;
}

const MORSE_DOT_CHARS = [
  { label: 'Points', chars: ['·', '.', '•', '●', '◦', '○', '▪', '▫', '*', '▲'] },
];

const MORSE_DASH_CHARS = [
  { label: 'Traits & barres', chars: ['−', '-', '—', '–', '▬', '═', '_', '~', '='] },
];

const MORSE_SEP_CHARS = [
  {
    label: 'Séparateurs courants',
    chars: [
      { label: 'Espace', value: ' ' },
      { label: '/', value: '/' },
      { label: ' / ', value: ' / ' },
      { label: ' // ', value: ' // ' },
      '|',
      ' | ',
      ' || ',
      '¦',
      '·',
      ' · ',
      '•',
      '—',
      '→',
    ],
  },
];

export const MORSE_SETTINGS: ModuleSettingField[] = [
  {
    key: 'morseMode',
    label: 'Rendu Morse',
    type: 'select',
    defaultValue: 'custom',
    options: [
      { value: 'unicode', label: 'Unicode (· −)' },
      { value: 'ascii', label: 'ASCII (. -)' },
      { value: 'custom', label: 'Symboles libres' },
      { value: 'font', label: 'Police Morse (morse.ttf)' },
    ],
  },
  {
    key: 'morseDot',
    label: 'Symbole point',
    type: 'text',
    defaultValue: '·',
    placeholder: '·',
    allowSpecialChars: true,
    charClickMode: 'replace',
    presets: [
      { label: 'Unicode (·)', value: '·', applyValues: { morseMode: 'unicode', morseDot: '·', morseDash: '−' } },
      { label: 'ASCII (.)', value: '.', applyValues: { morseMode: 'ascii', morseDot: '.', morseDash: '-' } },
      { label: 'Puce (•)', value: '•', applyValues: { morseMode: 'custom', morseDot: '•' } },
      { label: 'Disque (●)', value: '●', applyValues: { morseMode: 'custom', morseDot: '●' } },
    ],
    specialChars: MORSE_DOT_CHARS,
  },
  {
    key: 'morseDash',
    label: 'Symbole trait',
    type: 'text',
    defaultValue: '−',
    placeholder: '−',
    allowSpecialChars: true,
    charClickMode: 'replace',
    presets: [
      { label: 'Unicode (−)', value: '−', applyValues: { morseMode: 'unicode', morseDot: '·', morseDash: '−' } },
      { label: 'ASCII (-)', value: '-', applyValues: { morseMode: 'ascii', morseDot: '.', morseDash: '-' } },
      { label: 'Cadratin (—)', value: '—', applyValues: { morseMode: 'custom', morseDash: '—' } },
      { label: 'Barre (▬)', value: '▬', applyValues: { morseMode: 'custom', morseDash: '▬' } },
    ],
    specialChars: MORSE_DASH_CHARS,
  },
  {
    key: 'morseLetterSep',
    label: 'Séparateur de lettre',
    type: 'text',
    defaultValue: ' / ',
    placeholder: ' / ',
    allowSpecialChars: true,
    charClickMode: 'insert',
    presets: [
      { label: '/ (défaut)', value: ' / ', applyValues: { morseLetterSep: ' / ', morseWordSep: ' // ' } },
      { label: 'Espace', value: ' ', applyValues: { morseLetterSep: ' ', morseWordSep: ' / ' } },
      { label: '|', value: ' | ', applyValues: { morseLetterSep: ' | ', morseWordSep: ' || ' } },
      { label: '·', value: ' · ' },
    ],
    specialChars: MORSE_SEP_CHARS,
  },
  {
    key: 'morseWordSep',
    label: 'Séparateur de mot',
    type: 'text',
    defaultValue: ' // ',
    placeholder: ' // ',
    allowSpecialChars: true,
    charClickMode: 'insert',
    presets: [
      { label: '// (défaut)', value: ' // ', applyValues: { morseLetterSep: ' / ', morseWordSep: ' // ' } },
      { label: '/', value: ' / ', applyValues: { morseLetterSep: ' ', morseWordSep: ' / ' } },
      { label: '||', value: ' || ' },
      { label: '3 espaces', value: '   ' },
    ],
    specialChars: MORSE_SEP_CHARS,
  },
];

export const MORSE_TABLE: Record<string, string> = {
  a: '.-',
  b: '-...',
  c: '-.-.',
  d: '-..',
  e: '.',
  f: '..-.',
  g: '--.',
  h: '....',
  i: '..',
  j: '.---',
  k: '-.-',
  l: '.-..',
  m: '--',
  n: '-.',
  o: '---',
  p: '.--.',
  q: '--.-',
  r: '.-.',
  s: '...',
  t: '-',
  u: '..-',
  v: '...-',
  w: '.--',
  x: '-..-',
  y: '-.--',
  z: '--..',
  '0': '-----',
  '1': '.----',
  '2': '..---',
  '3': '...--',
  '4': '....-',
  '5': '.....',
  '6': '-....',
  '7': '--...',
  '8': '---..',
  '9': '----.',
  '.': '.-.-.-',
  ',': '--..--',
  '?': '..--..',
  "'": '.----.',
  '!': '-.-.--',
  '/': '-..-.',
  '(': '-.--.',
  ')': '-.--.-',
  '&': '.-...',
  ':': '---...',
  ';': '-.-.-.',
  '=': '-...-',
  '+': '.-.-.',
  '-': '-....-',
  _: '..--.-',
  '"': '.-..-.',
  $: '...-..-',
  '@': '.--.-.',
};

const REVERSE_MORSE_TABLE: Record<string, string> = Object.fromEntries(
  Object.entries(MORSE_TABLE).map(([char, code]) => [code, char.toUpperCase()]),
);

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toCustomMorseToken(asciiToken: string, dot: string, dash: string): string {
  let out = '';
  for (const ch of asciiToken) {
    out += ch === '.' ? dot : ch === '-' ? dash : ch;
  }
  return out;
}

function normalizeMorseTokenToAscii(
  token: string,
  dotSymbol?: string,
  dashSymbol?: string,
): string {
  let s = token;
  if (dotSymbol && dotSymbol !== '.') {
    s = s.split(dotSymbol).join('.');
  }
  if (dashSymbol && dashSymbol !== '-') {
    s = s.split(dashSymbol).join('-');
  }
  return s.replace(/[·•∙⋅●◦○▪▫]/g, '.').replace(/[−—–_▬═]/g, '-');
}

export function encodeMorse(
  text: string,
  modeOrOptions: MorseMode | MorseEncodeOptions = 'custom',
  separatorModeArg: MorseSeparatorMode = 'slash_double',
): {
  encoded_text: string;
  unicode_text: string;
  ascii_text: string;
  font_text: string;
  tokens: string[];
} {
  const opts: MorseEncodeOptions =
    typeof modeOrOptions === 'string'
      ? { mode: modeOrOptions, separatorMode: separatorModeArg }
      : modeOrOptions;

  const rawMode = opts.mode ?? 'custom';
  const resolvedMode = rawMode === 'symbols' ? 'custom' : rawMode;

  const defaultDot = resolvedMode === 'ascii' ? '.' : '·';
  const defaultDash = resolvedMode === 'ascii' ? '-' : '−';
  const customDot =
    opts.dotSymbol !== undefined && opts.dotSymbol !== '' ? opts.dotSymbol : defaultDot;
  const customDash =
    opts.dashSymbol !== undefined && opts.dashSymbol !== '' ? opts.dashSymbol : defaultDash;

  const sepMode = opts.separatorMode ?? 'slash_double';
  const letterSep =
    opts.letterSep !== undefined ? opts.letterSep : sepMode === 'space_slash' ? ' ' : ' / ';
  const wordSep =
    opts.wordSep !== undefined ? opts.wordSep : sepMode === 'space_slash' ? ' / ' : ' // ';

  const normalized = normalizeAccents(text).toLowerCase();
  const lines = normalized.split(/\r?\n/);

  const allTokens: string[] = [];
  const asciiLines: string[] = [];
  const unicodeLines: string[] = [];
  const customLines: string[] = [];

  for (const line of lines) {
    const words = line.trim().split(/\s+/).filter(Boolean);
    const asciiWords: string[] = [];
    const unicodeWords: string[] = [];
    const customWords: string[] = [];

    for (const word of words) {
      const charAsciiTokens: string[] = [];
      const charUnicodeTokens: string[] = [];
      const charCustomTokens: string[] = [];
      for (const ch of word) {
        const code = MORSE_TABLE[ch];
        if (code) {
          charAsciiTokens.push(code);
          charUnicodeTokens.push(toCustomMorseToken(code, '·', '−'));
          charCustomTokens.push(toCustomMorseToken(code, customDot, customDash));
          allTokens.push(code);
        } else {
          charAsciiTokens.push(ch);
          charUnicodeTokens.push(ch);
          charCustomTokens.push(ch);
          allTokens.push(ch);
        }
      }
      asciiWords.push(charAsciiTokens.join(letterSep));
      unicodeWords.push(charUnicodeTokens.join(letterSep));
      customWords.push(charCustomTokens.join(letterSep));
    }

    asciiLines.push(asciiWords.join(wordSep));
    unicodeLines.push(unicodeWords.join(wordSep));
    customLines.push(customWords.join(wordSep));
  }

  const ascii_text = asciiLines.join('\n');
  const unicode_text = unicodeLines.join('\n');
  const custom_text = customLines.join('\n');

  // Legacy morse.ttf glyph convention
  const font_text = normalized
    .replace(/\./g, '`')
    .replace(/(\d)/g, '`$1')
    .replace(/[^a-z0-9 `\n]/g, '');

  const hasCustomGlyphs =
    (opts.dotSymbol !== undefined && opts.dotSymbol !== '' && opts.dotSymbol !== defaultDot) ||
    (opts.dashSymbol !== undefined && opts.dashSymbol !== '' && opts.dashSymbol !== defaultDash);

  const encoded_text =
    resolvedMode === 'font'
      ? font_text
      : resolvedMode === 'custom' || hasCustomGlyphs
        ? custom_text
        : resolvedMode === 'ascii'
          ? ascii_text
          : unicode_text;

  return {
    encoded_text,
    unicode_text,
    ascii_text,
    font_text,
    tokens: allTokens,
  };
}

export function decodeMorse(
  text: string,
  sepOrOptions?:
    | MorseSeparatorMode
    | {
        separatorMode?: MorseSeparatorMode;
        dotSymbol?: string;
        dashSymbol?: string;
        letterSep?: string;
        wordSep?: string;
      },
): string {
  const opts =
    typeof sepOrOptions === 'string'
      ? { separatorMode: sepOrOptions }
      : sepOrOptions || {};

  const lines = text.split(/\r?\n/);
  return lines
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return '';

      let wordChunks: string[];
      if (opts.wordSep && opts.wordSep.length > 0) {
        const wRe = new RegExp(`\\s*${escapeRegExp(opts.wordSep.trim() || opts.wordSep)}\\s*`);
        wordChunks = opts.wordSep.trim() === ''
          ? trimmed.split(new RegExp(escapeRegExp(opts.wordSep)))
          : trimmed.split(wRe);
      } else {
        const hasDoubleSlash = /\/\s*\//.test(trimmed);
        const useSlashDouble =
          hasDoubleSlash ||
          opts.separatorMode === 'slash_double' ||
          (!opts.separatorMode &&
            trimmed.includes('/') &&
            !/\s+[·•∙⋅−—–_.-]{1,6}\s+[·•∙⋅−—–_.-]{1,6}/.test(trimmed));

        wordChunks = useSlashDouble
          ? trimmed.split(/\s*\/\s*\/\s*|\s*\|\s*|\s{3,}/)
          : trimmed.split(/\s*[/|]\s*|\s{3,}/);
      }

      return wordChunks
        .map((chunk) => {
          let letters: string[];
          if (opts.letterSep !== undefined && opts.letterSep.length > 0) {
            const core = opts.letterSep.trim();
            if (!core) {
              letters = chunk.trim().split(/\s+/);
            } else {
              letters = chunk.trim().split(new RegExp(`\\s*${escapeRegExp(core)}\\s*|\\s+`));
            }
          } else {
            const hasDoubleSlash = /\/\s*\//.test(trimmed);
            const useSlashDouble =
              hasDoubleSlash ||
              opts.separatorMode === 'slash_double' ||
              (!opts.separatorMode && trimmed.includes('/'));
            letters = useSlashDouble
              ? chunk.trim().split(/\s*\/\s*|\s+/)
              : chunk.trim().split(/\s+/);
          }

          return letters
            .filter(Boolean)
            .map((tok) => {
              const ascii = normalizeMorseTokenToAscii(tok, opts.dotSymbol, opts.dashSymbol);
              return REVERSE_MORSE_TABLE[ascii] ?? tok;
            })
            .join('');
        })
        .join(' ');
    })
    .join('\n');
}

export function toMorseFontText(text: string): string {
  return encodeMorse(text, 'font').font_text;
}

export function toMorseSymbols(
  text: string,
  separatorMode: MorseSeparatorMode = 'slash_double',
): string {
  return encodeMorse(text, 'unicode', separatorMode).unicode_text;
}

export interface MorseTreeDiagramOptions {
  strokeColor?: string;
  accentColor?: string;
  dotRadius?: number;
  strokeWidth?: number;
  customLabels?: Record<string, string>;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Arbre binaire de décodage Morse (d'après Dave Nathanson KG6ZJO),
 * paramétrable comme Pigpen (accentColor, dotRadius, strokeWidth, customLabels, thème clair/sombre).
 */
export function renderMorseTreeDiagramSVG(options: MorseTreeDiagramOptions = {}): string {
  const stroke = options.strokeColor || 'currentColor';
  const accent = options.accentColor || '#c8102e';
  const dotBase = options.dotRadius ?? 6.2;
  const sw = options.strokeWidth ?? 3.0;
  const dotR = Number((dotBase * 1.45).toFixed(2));
  const dashThick = Number(Math.max(6, dotBase * 2.25).toFixed(2));
  const halfT = Number((dashThick / 2).toFixed(2));
  const dashRx = Number(Math.min(4.5, dashThick * 0.25).toFixed(2));
  const labels = options.customLabels || {};
  const lbl = (key: string, fallback: string) => escapeXml(labels[key] ?? fallback);
  const uiFont = "var(--font-ui), 'Adwaita Sans', Cantarell, system-ui, sans-serif";

  const branchPaths = [
    'M127,165 L462,165',
    'M508,165 L795,165',
    'M190,165 L190,263',
    'M260,165 L260,285 L260,330 L315,330',
    'M405,165 L405,605',
    'M405,410 L315,410',
    'M405,545 L313,545',
    'M612,165 L612,632',
    'M612,460 L833,460',
    'M755,460 L755,555',
    'M612,555 L688,555',
    'M718,165 L718,335',
    'M718,263 L795,263',
  ];

  const dotCoords: Array<[number, number]> = [
    [127, 165],
    [190, 165],
    [260, 165],
    [405, 165],
    [315, 330],
    [377, 410],
    [315, 410],
    [313, 545],
    [612, 460],
    [612, 555],
    [612, 632],
    [755, 555],
    [718, 263],
    [718, 335],
  ];

  const horizDashes: Array<[number, number]> = [
    [533, 165],
    [641, 165],
    [751, 165],
    [645, 460],
    [788, 460],
    [643, 555],
    [751, 263],
  ];

  const vertDashes: Array<[number, number]> = [
    [190, 241],
    [260, 241],
    [405, 243],
    [405, 461],
    [405, 583],
  ];

  const letterNodes: Array<[string, number, number]> = [
    ['H', 127, 138],
    ['S', 190, 138],
    ['I', 260, 138],
    ['E', 405, 138],
    ['T', 555, 138],
    ['M', 663, 138],
    ['O', 773, 138],
    ['V', 215, 275],
    ['U', 287, 275],
    ['F', 315, 308],
    ['A', 432, 275],
    ['L', 315, 388],
    ['R', 377, 388],
    ['W', 432, 493],
    ['P', 315, 522],
    ['J', 430, 617],
    ['G', 692, 273],
    ['Q', 773, 243],
    ['Z', 742, 343],
    ['N', 583, 470],
    ['K', 667, 443],
    ['Y', 810, 443],
    ['C', 780, 567],
    ['D', 583, 565],
    ['X', 665, 538],
    ['B', 583, 642],
  ];

  const parts: string[] = [];

  for (const d of branchPaths) {
    parts.push(
      `<path data-annexe-role="accent" d="${d}" fill="none" stroke="${accent}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" style="cursor:pointer"/>`,
    );
  }

  for (const [cx, cy] of dotCoords) {
    parts.push(
      `<circle data-annexe-role="dot" cx="${cx}" cy="${cy}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
    );
  }

  for (const [x, cy] of horizDashes) {
    parts.push(
      `<rect data-annexe-role="accent" x="${x}" y="${(cy - halfT).toFixed(2)}" width="44" height="${dashThick}" rx="${dashRx}" fill="${accent}" style="cursor:pointer"/>`,
    );
  }

  for (const [cx, y] of vertDashes) {
    parts.push(
      `<rect data-annexe-role="accent" x="${(cx - halfT).toFixed(2)}" y="${y}" width="${dashThick}" height="44" rx="${dashRx}" fill="${accent}" style="cursor:pointer"/>`,
    );
  }

  // Compass rose at DÉPART (485, 165): rays outside r=22 so center rings stay transparent in both Light & Dark themes
  const compassX = 485;
  const compassY = 165;
  for (let i = 0; i < 8; i++) {
    const rad = (i * Math.PI) / 4;
    const x1 = (compassX + Math.cos(rad) * 22).toFixed(1);
    const y1 = (compassY + Math.sin(rad) * 22).toFixed(1);
    const x2 = (compassX + Math.cos(rad) * 31).toFixed(1);
    const y2 = (compassY + Math.sin(rad) * 31).toFixed(1);
    parts.push(
      `<line data-annexe-role="accent" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${accent}" stroke-width="${sw}" stroke-linecap="round" style="cursor:pointer"/>`,
    );
  }
  parts.push(
    `<circle data-annexe-role="accent" cx="${compassX}" cy="${compassY}" r="22" fill="none" stroke="${accent}" stroke-width="${sw}" style="cursor:pointer"/>`,
    `<circle data-annexe-role="accent" cx="${compassX}" cy="${compassY}" r="5" fill="none" stroke="${accent}" stroke-width="${sw}" style="cursor:pointer"/>`,
  );

  parts.push(
    `<text data-annexe-role="text" data-annexe-key="morse_start" x="485" y="122" text-anchor="middle" font-family="${uiFont}" font-size="16" font-weight="600" letter-spacing="0.8" fill="${stroke}" opacity="0.85" style="cursor:text">${lbl('morse_start', 'DÉPART')}</text>`,
  );

  for (const [ch, x, y] of letterNodes) {
    parts.push(
      `<text data-annexe-role="text" data-annexe-key="${ch}" x="${x}" y="${y}" text-anchor="middle" font-family="${uiFont}" font-size="27" font-weight="700" fill="${stroke}" style="cursor:text">${lbl(ch, ch)}</text>`,
    );
  }

  parts.push(
    `<text data-annexe-role="text" data-annexe-key="morse_credit" x="40" y="715" text-anchor="start" font-family="${uiFont}" font-size="13.5" font-weight="400" fill="${stroke}" opacity="0.58" style="cursor:text">${lbl('morse_credit', 'Schéma d’après Dave Nathanson KG6ZJO (copyleft 2010)')}</text>`,
    `<circle data-annexe-role="dot" cx="658" cy="710" r="${Math.min(6.5, dotR * 0.72).toFixed(2)}" fill="${accent}" style="cursor:pointer"/>`,
    `<text data-annexe-role="text" data-annexe-key="morse_legend_dot" x="671" y="715" text-anchor="start" font-family="${uiFont}" font-size="13.5" font-weight="600" fill="${stroke}" opacity="0.72" style="cursor:text">${lbl('morse_legend_dot', 'Point (court)')}</text>`,
    `<rect data-annexe-role="accent" x="772" y="705.5" width="24" height="9" rx="2.5" fill="${accent}" style="cursor:pointer"/>`,
    `<text data-annexe-role="text" data-annexe-key="morse_legend_dash" x="804" y="715" text-anchor="start" font-family="${uiFont}" font-size="13.5" font-weight="600" fill="${stroke}" opacity="0.72" style="cursor:text">${lbl('morse_legend_dash', 'Trait (long)')}</text>`,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 92 960 648" width="960" height="648">${parts.join('')}</svg>`;
}

export const renderTreeDiagramSVG = renderMorseTreeDiagramSVG;

export default {
  id: 'morse',
  name: "Morse International",
  capability: 'alphanumeric',
  settings: MORSE_SETTINGS,
  transform: (text: string, options?: MorseEncodeOptions & { forFont?: boolean }) => {
    const mode: MorseMode = options?.forFont ? 'font' : options?.mode ?? 'custom';
    return encodeMorse(text, { ...options, mode }).encoded_text;
  },
  encode: encodeMorse,
  decode: decodeMorse,
  toFontText: toMorseFontText,
  toSymbols: toMorseSymbols,
  renderTreeDiagramSVG: renderMorseTreeDiagramSVG,
  renderMorseTreeDiagramSVG,
  table: MORSE_TABLE,
};
