/**
 * Klingon (pIqaD — Star Trek) Cipher Module
 * Source fonts & outlines: https://github.com/ChewKeanHo/visuals-fonts-klingon (v1.0.0)
 * - 3 authentic typefaces: HaSta (standard), Mandel (Klinzhai 1980), vaHbo (organique)
 * - CSUR Unicode encoding (U+F8D0–U+F8FE) with phonemic tokenization (tlh, ch, gh, ng, Q/q, etc.)
 * - Bidirectional CSUR <-> romanized Klingon decode + SVG vector rendering
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import { KLINGON_GLYPHS, type KlingonStyle } from './klingonGlyphs';

export type { KlingonStyle };
export type KlingonMode = 'svg' | 'font';

export const KLINGON_SETTINGS: ModuleSettingField[] = [
  {
    key: 'klingonMode',
    label: 'Rendu Klingon pIqaD',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (glyphes pIqaD)' },
      { value: 'font', label: 'Police TTF (CSUR U+F8D0–F8FF)' },
    ],
  },
  {
    key: 'klingonStyle',
    label: 'Style calligraphique',
    type: 'select',
    defaultValue: 'hasta',
    renderAsFontPicker: true,
    options: [
      { value: 'hasta', label: 'HaSta — Standard', fontClass: 'font-klingon-hasta', previewText: '\uF8E2\uF8DD\uF8E5\uF8E3 \uF8E1\uF8D0\uF8D7\uF8D3', previewNote: 'Standard' },
      { value: 'mandel', label: 'Mandel — Klinzhai (1980)', fontClass: 'font-klingon-mandel', previewText: '\uF8E2\uF8DD\uF8E5\uF8E3 \uF8E1\uF8D0\uF8D7\uF8D3', previewNote: 'Klinzhai' },
      { value: 'vahbo', label: 'vaHbo — Organique', fontClass: 'font-klingon-vahbo', previewText: '\uF8E2\uF8DD\uF8E5\uF8E3 \uF8E1\uF8D0\uF8D7\uF8D3', previewNote: 'Organique' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les phonèmes sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface KlingonOptions {
  klingonMode?: KlingonMode;
  klingonStyle?: KlingonStyle;
  showSvgLabels?: boolean;
  decode?: boolean;
}

export const KLINGON_TOKEN_TO_PUA: Record<string, string> = {
  a: '\uF8D0',
  b: '\uF8D1',
  ch: '\uF8D2',
  D: '\uF8D3',
  e: '\uF8D4',
  gh: '\uF8D5',
  H: '\uF8D6',
  I: '\uF8D7',
  j: '\uF8D8',
  l: '\uF8D9',
  m: '\uF8DA',
  n: '\uF8DB',
  ng: '\uF8DC',
  o: '\uF8DD',
  p: '\uF8DE',
  q: '\uF8DF',
  Q: '\uF8E0',
  r: '\uF8E1',
  S: '\uF8E2',
  t: '\uF8E3',
  tlh: '\uF8E4',
  u: '\uF8E5',
  v: '\uF8E6',
  w: '\uF8E7',
  y: '\uF8E8',
  "'": '\uF8E9',
  '0': '\uF8F0',
  '1': '\uF8F1',
  '2': '\uF8F2',
  '3': '\uF8F3',
  '4': '\uF8F4',
  '5': '\uF8F5',
  '6': '\uF8F6',
  '7': '\uF8F7',
  '8': '\uF8F8',
  '9': '\uF8F9',
  ',': '\uF8FD',
  '.': '\uF8FE',
};

export const KLINGON_PUA_TO_TOKEN: Record<string, string> = Object.fromEntries(
  Object.entries(KLINGON_TOKEN_TO_PUA).map(([tok, pua]) => [pua, tok]),
);

export const KLINGON_CANONICAL_TOKENS = [
  'a', 'b', 'ch', 'D', 'e', 'gh', 'H', 'I', 'j', 'l',
  'm', 'n', 'ng', 'o', 'p', 'q', 'Q', 'r', 'S', 't',
  'tlh', 'u', 'v', 'w', 'y', "'",
] as const;

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Tokenize either Latin/Klingon romanization or CSUR PUA text into canonical pIqaD tokens + ' ' / '\n'.
 */
export function tokenizeKlingon(text: string): string[] {
  const normalized = normalizeAccents(text).replace(/[’‘]/g, "'");
  const tokens: string[] = [];
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i];

    // Already-encoded CSUR PUA character
    if (KLINGON_PUA_TO_TOKEN[ch]) {
      tokens.push(KLINGON_PUA_TO_TOKEN[ch]);
      i++;
      continue;
    }

    if (ch === '\n') {
      tokens.push('\n');
      i++;
      continue;
    }

    if (ch === ' ' || ch === '\t' || ch === '-' || ch === ';') {
      if (tokens.length > 0 && tokens[tokens.length - 1] !== ' ' && tokens[tokens.length - 1] !== '\n') {
        tokens.push(' ');
      }
      i++;
      continue;
    }

    const slice3 = normalized.slice(i, i + 3).toLowerCase();
    if (slice3 === 'tlh') {
      tokens.push('tlh');
      i += 3;
      continue;
    }

    const slice2 = normalized.slice(i, i + 2).toLowerCase();
    if (slice2 === 'ch' || slice2 === 'gh' || slice2 === 'ng') {
      tokens.push(slice2);
      i += 2;
      continue;
    }

    // Exact case-sensitive distinction for Q vs q when present
    if (ch === 'Q') {
      tokens.push('Q');
      i++;
      continue;
    }
    if (ch === 'q') {
      tokens.push('q');
      i++;
      continue;
    }

    const low = ch.toLowerCase();
    if (low === 'd') tokens.push('D');
    else if (low === 'h') tokens.push('H');
    else if (low === 'i') tokens.push('I');
    else if (low === 's') tokens.push('S');
    else if (KLINGON_TOKEN_TO_PUA[low]) tokens.push(low);
    // Phonetic fallbacks for French letters outside native Klingon inventory
    else if (low === 'k') tokens.push('q');
    else if (low === 'f') tokens.push('v');
    else if (low === 'g') tokens.push('gh');
    else if (low === 'z') tokens.push('S');
    else if (low === 'x') {
      tokens.push('q', 'S');
    } else if (low === 'c') {
      const next = (normalized[i + 1] || '').toLowerCase();
      tokens.push(next === 'e' || next === 'i' || next === 'y' ? 'S' : 'q');
    }
    i++;
  }

  return tokens;
}

export function encodeKlingon(
  text: string,
  options: KlingonOptions = {},
): string {
  if (options.decode) return decodeKlingon(text);
  const tokens = tokenizeKlingon(text);
  return tokens
    .map((tok) => {
      if (tok === ' ' || tok === '\n') return tok;
      return KLINGON_TOKEN_TO_PUA[tok] ?? tok;
    })
    .join('')
    .replace(/ {2,}/g, ' ')
    .trim();
}

export function decodeKlingon(cipher: string): string {
  let out = '';
  for (const ch of cipher) {
    if (KLINGON_PUA_TO_TOKEN[ch]) {
      out += KLINGON_PUA_TO_TOKEN[ch];
    } else {
      out += ch;
    }
  }
  return out.replace(/ {2,}/g, ' ').trim();
}

export function getKlingonFontClass(style: KlingonStyle = 'hasta'): string {
  if (style === 'mandel') return 'font-klingon-mandel';
  if (style === 'vahbo') return 'font-klingon-vahbo';
  return 'font-klingon-hasta';
}

export function renderKlingonSVG(
  text: string,
  options: {
    klingonStyle?: KlingonStyle;
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const style: KlingonStyle = options.klingonStyle ?? 'hasta';
  const stroke = options.strokeColor || 'currentColor';
  const glyphSet = KLINGON_GLYPHS[style] || KLINGON_GLYPHS.hasta;
  const tokens = tokenizeKlingon(text);

  const scale = 0.28; // 100-unit em-square -> ~28px glyph height
  const gapX = 3.2;
  const rowH = options.showLabels ? 41 : 31;

  // Split tokens into lines on '\n'
  const lines: string[][] = [[]];
  for (const tok of tokens) {
    if (tok === '\n') {
      lines.push([]);
    } else {
      lines[lines.length - 1].push(tok);
    }
  }

  let maxW = 48;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 3 + rowIdx * rowH;
    let cx = 4;

    for (const tok of line) {
      if (tok === ' ') {
        cx += 10;
        continue;
      }

      const glyph = glyphSet[tok];
      if (!glyph) continue;

      const gx = cx - glyph.xmin * scale;
      const gw = Math.max(6, (glyph.xmax - glyph.xmin) * scale);

      parts.push(
        `<g transform="translate(${gx.toFixed(1)}, ${oy.toFixed(1)}) scale(${scale})"><path d="${glyph.d}" fill="${stroke}"/></g>`,
      );

      if (options.showLabels) {
        parts.push(
          `<text x="${(cx + gw / 2).toFixed(1)}" y="${(oy + 35).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.72">${escapeXml(tok)}</text>`,
        );
      }

      cx += gw + gapX;
    }

    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(32, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Alphabet Klingon pIqaD">${parts.join('')}</svg>`;
}

export default {
  id: 'klingon_piqad',
  name: 'Klingon (pIqaD — Star Trek)',
  capability: 'symbolic_visual',
  settings: KLINGON_SETTINGS,
  transform: (text: string, options?: KlingonOptions) =>
    encodeKlingon(text, options),
  encode: encodeKlingon,
  decode: decodeKlingon,
  renderSvg: renderKlingonSVG,
};
