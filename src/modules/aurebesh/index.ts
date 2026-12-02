/**
 * Aurebesh (Star Wars) Cipher Module
 * Source fonts & vector outlines: Aurebesh*.otf & AurebeshCondensed*.otf (Neale Davidson)
 * - Supports A–Z, 0–9, punctuation, and the 8 official Aurebesh digraphs (AE, CH, EO, KH, NG, OO, SH, TH)
 * - Dual rendering: crisp SVG vector paths (standard or condensed) or multi-weight OTF fonts
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import {
  AUREBESH_DIGRAPH_CHAR,
  AUREBESH_GLYPHS_CONDENSED,
  AUREBESH_GLYPHS_STANDARD,
} from './aurebeshGlyphs';

export type AurebeshMode = 'svg' | 'font';
export type AurebeshStyle = 'standard' | 'condensed';

export const AUREBESH_DIGRAPHS = ['AE', 'CH', 'EO', 'KH', 'NG', 'OO', 'SH', 'TH'] as const;

const DIGRAPH_CHAR_TO_PAIR: Record<string, string> = Object.fromEntries(
  Object.entries(AUREBESH_DIGRAPH_CHAR).map(([pair, ch]) => [ch, pair]),
);

// Also support lowercase digraph codepoints present in Aurebesh.otf
const LOWER_DIGRAPH_CHAR_TO_PAIR: Record<string, string> = {
  'æ': 'AE',
  'ç': 'CH',
  'ë': 'EO',
  'ð': 'KH',
  'ñ': 'NG',
  'ø': 'OO',
  'þ': 'TH',
  'å': 'AE',
  'Å': 'AE',
};

export const AUREBESH_SETTINGS: ModuleSettingField[] = [
  {
    key: 'aurebeshMode',
    label: 'Rendu Aurebesh',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (glyphes Aurebesh)' },
      { value: 'font', label: 'Police OTF (Aurebesh / Condensed)' },
    ],
  },
  {
    key: 'aurebeshStyle',
    label: 'Style typographique',
    type: 'select',
    defaultValue: 'standard',
    renderAsFontPicker: true,
    options: [
      { value: 'standard', label: 'Standard (Aurebesh)', fontClass: 'font-aurebesh', previewText: 'SCOUT RAIDER', previewNote: 'Standard' },
      { value: 'condensed', label: 'Condensé (Aurebesh Condensed)', fontClass: 'font-aurebesh-condensed', previewText: 'SCOUT RAIDER', previewNote: 'Condensé' },
    ],
  },
  {
    key: 'aurebeshDigraphs',
    label: 'Digrammes Aurebesh (CH, AE, EO, KH, NG, OO, SH, TH)',
    type: 'toggle',
    defaultValue: true,
    hint: 'Remplace les 8 digrammes canoniques par leurs caractères Aurebesh uniques',
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les lettres sous les glyphes',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface AurebeshOptions {
  aurebeshMode?: AurebeshMode;
  aurebeshStyle?: AurebeshStyle;
  aurebeshDigraphs?: boolean;
  showSvgLabels?: boolean;
  decode?: boolean;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function tokenizeAurebesh(text: string, useDigraphs = true): string[] {
  // Preserve explicit digraph codepoints if already present in input
  let pre = '';
  for (const ch of text) {
    if (DIGRAPH_CHAR_TO_PAIR[ch]) {
      pre += AUREBESH_DIGRAPH_CHAR[DIGRAPH_CHAR_TO_PAIR[ch]];
    } else if (LOWER_DIGRAPH_CHAR_TO_PAIR[ch]) {
      pre += AUREBESH_DIGRAPH_CHAR[LOWER_DIGRAPH_CHAR_TO_PAIR[ch]];
    } else {
      pre += ch;
    }
  }

  // Normalize accents ONLY on standard Latin letters, keeping digraph codepoints intact
  const protectedChars = new Set(Object.values(AUREBESH_DIGRAPH_CHAR));
  let normalized = '';
  for (const ch of pre) {
    if (protectedChars.has(ch)) {
      normalized += ch;
    } else {
      normalized += normalizeAccents(ch)
        .toUpperCase()
        .replace(/[’‘]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/[–—]/g, '-');
    }
  }

  const tokens: string[] = [];
  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (DIGRAPH_CHAR_TO_PAIR[ch]) {
      tokens.push(DIGRAPH_CHAR_TO_PAIR[ch]);
      i++;
      continue;
    }
    if (ch === '\n') {
      tokens.push('\n');
      i++;
      continue;
    }
    if (ch === ' ' || ch === '\t') {
      if (tokens.length > 0 && tokens[tokens.length - 1] !== ' ' && tokens[tokens.length - 1] !== '\n') {
        tokens.push(' ');
      }
      i++;
      continue;
    }
    if (useDigraphs && i + 1 < normalized.length) {
      const pair = normalized.slice(i, i + 2);
      if (AUREBESH_DIGRAPH_CHAR[pair]) {
        tokens.push(pair);
        i += 2;
        continue;
      }
    }
    if (AUREBESH_GLYPHS_STANDARD[ch]) {
      tokens.push(ch);
    }
    i++;
  }
  return tokens;
}

export function encodeAurebesh(
  text: string,
  options: AurebeshOptions = {},
): string {
  if (options.decode) return decodeAurebesh(text);
  const useDigraphs = options.aurebeshDigraphs ?? true;
  const tokens = tokenizeAurebesh(text, useDigraphs);
  return tokens
    .map((tok) => {
      if (tok === ' ' || tok === '\n') return tok;
      if (useDigraphs && AUREBESH_DIGRAPH_CHAR[tok]) {
        return AUREBESH_DIGRAPH_CHAR[tok];
      }
      return tok;
    })
    .join('')
    .replace(/ {2,}/g, ' ');
}

export function decodeAurebesh(cipher: string): string {
  let out = '';
  for (const ch of cipher) {
    if (DIGRAPH_CHAR_TO_PAIR[ch]) {
      out += DIGRAPH_CHAR_TO_PAIR[ch];
    } else if (LOWER_DIGRAPH_CHAR_TO_PAIR[ch]) {
      out += LOWER_DIGRAPH_CHAR_TO_PAIR[ch];
    } else {
      out += normalizeAccents(ch).toUpperCase();
    }
  }
  return out
    .replace(/[’‘]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/[^A-Z0-9.,!?'\-:;()/\"$&+*=\\{} \n]/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

export function getAurebeshFontClass(style: AurebeshStyle = 'standard'): string {
  return style === 'condensed' ? 'font-aurebesh-condensed' : 'font-aurebesh';
}

export function renderAurebeshSVG(
  text: string,
  options: {
    aurebeshStyle?: AurebeshStyle;
    aurebeshDigraphs?: boolean;
    strokeColor?: string;
    showLabels?: boolean;
  } = {},
): string {
  const style: AurebeshStyle = options.aurebeshStyle ?? 'standard';
  const useDigraphs = options.aurebeshDigraphs ?? true;
  const stroke = options.strokeColor || 'currentColor';
  const glyphSet =
    style === 'condensed' ? AUREBESH_GLYPHS_CONDENSED : AUREBESH_GLYPHS_STANDARD;
  const tokens = tokenizeAurebesh(text, useDigraphs);

  const scale = 0.27; // 100-unit em-square -> ~24.3px glyph height
  const gapX = style === 'condensed' ? 2.4 : 3.2;
  const rowH = options.showLabels ? 40 : 30;

  const lines: string[][] = [[]];
  for (const tok of tokens) {
    if (tok === '\n') lines.push([]);
    else lines[lines.length - 1].push(tok);
  }

  let maxW = 48;
  const parts: string[] = [];

  lines.forEach((line, rowIdx) => {
    const oy = 3 + rowIdx * rowH;
    let cx = 4;

    for (const tok of line) {
      if (tok === ' ') {
        cx += style === 'condensed' ? 8.5 : 10;
        continue;
      }
      const glyph = glyphSet[tok];
      if (!glyph) continue;

      const gx = cx - glyph.xmin * scale;
      const gw = Math.max(4, (glyph.xmax - glyph.xmin) * scale);

      parts.push(
        `<g transform="translate(${gx.toFixed(1)}, ${oy.toFixed(1)}) scale(${scale})"><path d="${glyph.d}" fill="${stroke}"/></g>`,
      );

      if (options.showLabels) {
        parts.push(
          `<text x="${(cx + gw / 2).toFixed(1)}" y="${(oy + 34).toFixed(1)}" text-anchor="middle" font-size="${tok.length > 1 ? '7.5' : '8.5'}" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.72">${escapeXml(tok)}</text>`,
        );
      }

      cx += gw + gapX;
    }

    if (cx + 4 > maxW) maxW = cx + 4;
  });

  const totalH = Math.max(32, lines.length * rowH + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Alphabet Aurebesh Star Wars">${parts.join('')}</svg>`;
}

export default {
  id: 'aurebesh',
  name: 'Aurebesh (Star Wars)',
  capability: 'symbolic_visual',
  settings: AUREBESH_SETTINGS,
  transform: (text: string, options?: AurebeshOptions) =>
    encodeAurebesh(text, options),
  encode: encodeAurebesh,
  decode: decodeAurebesh,
  renderSvg: renderAurebeshSVG,
};
