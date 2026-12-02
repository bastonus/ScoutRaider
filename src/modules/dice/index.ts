/**
 * Dice Cipher Module (Chiffre des dés)
 * Official CipherAcademy Origin Matrix (7,776 rows = 6^5, CC0 1.0 Public Domain)
 * + Classic 2d6 6x6 Polybius dice cipher with vector SVG dice-face rendering.
 */
import { normalizeAccents, type ModuleSettingField } from '../utils';
import {
  ORIGIN_COORD_ALPHA,
  ORIGIN_COORDS_PACKED,
  ORIGIN_SYMBOL_ALPHABET,
  ORIGIN_SYMBOLS_PACKED,
  ORIGIN_WORDS_PIPE,
} from './originMatrixData';

export type DiceCipherMode = 'origin_single' | 'origin_stream' | 'classic_2d6';
export type DiceRenderStyle = 'svg' | 'text';

export const DICE_CIPHER_SETTINGS: ModuleSettingField[] = [
  {
    key: 'diceCipherMode',
    label: 'Méthode Chiffre des dés',
    type: 'select',
    defaultValue: 'origin_single',
    options: [
      { value: 'origin_single', label: 'Origin Matrix · Ligne 5 dés (01–40)' },
      { value: 'origin_stream', label: 'Origin Matrix · Dérivation 12 lignes (RRCC)' },
      { value: 'classic_2d6', label: 'Dés classiques 6×6 (paires 2d6 SVG)' },
    ],
    hint: 'Utilise la table officielle Origin Matrix (7 776 combinaisons de 5 dés) ou la grille scout 6×6',
  },
  {
    key: 'diceKey',
    label: 'Clé / Lancer (ex. 1,1,1,1,1 · abacus · 000)',
    type: 'text',
    defaultValue: '1,1,1,1,1',
    placeholder: '1,1,1,1,1 ou abacus ou 000',
    hint: '5 dés (1–6), mot Diceware, code 3 car. (000–5ZZ), ou liste séparée par « ; »',
  },
  {
    key: 'diceRenderStyle',
    label: 'Rendu visuel',
    type: 'select',
    defaultValue: 'svg',
    options: [
      { value: 'svg', label: 'Vectoriel SVG (dés à points & jetons)' },
      { value: 'text', label: 'Texte chiffré (coordonnées)' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les symboles sous le SVG',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface OriginMatrixRow {
  index: number;
  dice: [number, number, number, number, number];
  diceLabel: string;
  word: string;
  code3: string;
  coords: number[]; // length 40, values 1..40
  symbols: string[]; // length 40, chars from ORIGIN_SYMBOL_ALPHABET
}

let cachedWords: string[] | null = null;
let cachedWordMap: Map<string, number> | null = null;

function getOriginWords(): string[] {
  if (!cachedWords) {
    cachedWords = ORIGIN_WORDS_PIPE.split('|');
  }
  return cachedWords;
}

function getWordMap(): Map<string, number> {
  if (!cachedWordMap) {
    const map = new Map<string, number>();
    const words = getOriginWords();
    for (let i = 0; i < words.length; i++) {
      map.set(words[i].toLowerCase(), i);
    }
    cachedWordMap = map;
  }
  return cachedWordMap;
}

export function indexToDiceTuple(index: number): [number, number, number, number, number] {
  const n = ((index % 7776) + 7776) % 7776;
  const d1 = Math.floor(n / 1296) + 1;
  const d2 = (Math.floor(n / 216) % 6) + 1;
  const d3 = (Math.floor(n / 36) % 6) + 1;
  const d4 = (Math.floor(n / 6) % 6) + 1;
  const d5 = (n % 6) + 1;
  return [d1, d2, d3, d4, d5];
}

export function getOriginMatrixRow(index: number): OriginMatrixRow {
  const idx = ((Math.floor(index) % 7776) + 7776) % 7776;
  const dice = indexToDiceTuple(idx);
  const words = getOriginWords();
  const base = idx * 40;
  const coordsSlice = ORIGIN_COORDS_PACKED.slice(base, base + 40);
  const symsSlice = ORIGIN_SYMBOLS_PACKED.slice(base, base + 40);

  const coords: number[] = [];
  const symbols: string[] = [];
  for (let i = 0; i < 40; i++) {
    coords.push(ORIGIN_COORD_ALPHA.indexOf(coordsSlice[i]) + 1);
    symbols.push(symsSlice[i]);
  }

  return {
    index: idx,
    dice,
    diceLabel: dice.join(','),
    word: words[idx] ?? 'abacus',
    code3: idx.toString(36).toUpperCase().padStart(3, '0'),
    coords,
    symbols,
  };
}

function resolveSingleSeedToIndex(token: string): number {
  const trimmed = token.trim();
  if (!trimmed) return 0;

  // 1) Check 5 dice values e.g. "1,1,1,1,1", "1 2 3 4 5", "11111", "1-2-3-4-5"
  const diceDigits = trimmed.match(/^[1-6](?:[\s,.-]*[1-6]){4}$/);
  if (diceDigits) {
    const nums = trimmed.match(/[1-6]/g)!.map(Number);
    return (
      (nums[0] - 1) * 1296 +
      (nums[1] - 1) * 216 +
      (nums[2] - 1) * 36 +
      (nums[3] - 1) * 6 +
      (nums[4] - 1)
    );
  }

  // 2) Check EFF word
  const wordIdx = getWordMap().get(trimmed.toLowerCase());
  if (wordIdx !== undefined) return wordIdx;

  // 3) Check 3-char base36 code (000..5ZZ)
  if (/^[0-5][0-9A-Za-z]{2}$/.test(trimmed)) {
    const parsed = parseInt(trimmed, 36);
    if (parsed >= 0 && parsed < 7776) return parsed;
  }

  // 4) Deterministic fallback hash for arbitrary key string
  let h = 2166136261;
  for (let i = 0; i < trimmed.length; i++) {
    h ^= trimmed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 7776;
}

export function resolveDiceMatrixRows(diceKey = '1,1,1,1,1', streamCount = 12): number[] {
  const raw = (diceKey || '1,1,1,1,1').trim();
  const parts = raw
    .split(/[;|/\n]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length > 1) {
    return parts.map(resolveSingleSeedToIndex);
  }

  const baseIdx = resolveSingleSeedToIndex(parts[0] || '1,1,1,1,1');
  if (streamCount <= 1) return [baseIdx];

  // Deterministic 12-row Cipher Matrix derivation using prime stride across 7,776 rows
  const out: number[] = [];
  for (let i = 0; i < streamCount; i++) {
    out.push((baseIdx + i * 647) % 7776);
  }
  return out;
}

const CLASSIC_BASE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export function buildClassic2d6Grid(diceKey = ''): string[] {
  const trimmed = normalizeAccents(diceKey).toUpperCase();
  // Ignore pure default 5-dice seed "1,1,1,1,1" so classic 6x6 stays standard A–Z 0–9 unless user provides letters
  const lettersOnly = /^[1-6\s,.-]+$/.test(trimmed)
    ? ''
    : trimmed.replace(/[^A-Z0-9]/g, '');

  const seen = new Set<string>();
  const grid: string[] = [];
  for (const ch of lettersOnly + CLASSIC_BASE_ALPHABET) {
    if (!seen.has(ch)) {
      seen.add(ch);
      grid.push(ch);
    }
  }
  return grid;
}

export interface DiceCipherOptions {
  diceCipherMode?: DiceCipherMode;
  diceKey?: string;
  diceRenderStyle?: DiceRenderStyle;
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

export function encodeDiceCipher(
  text: string,
  options: DiceCipherOptions = {},
): string {
  if (options.decode) return decodeDiceCipher(text, options);

  const mode: DiceCipherMode = options.diceCipherMode ?? 'origin_single';
  const key = options.diceKey ?? '1,1,1,1,1';
  const normalized = normalizeAccents(text).toUpperCase();

  if (mode === 'classic_2d6') {
    const grid = buildClassic2d6Grid(key);
    return normalized
      .split('\n')
      .map((line) => {
        const words = line.trim().split(/\s+/).filter(Boolean);
        return words
          .map((w) => {
            const tokens: string[] = [];
            for (const ch of w) {
              const pos = grid.indexOf(ch);
              if (pos >= 0) {
                const r = Math.floor(pos / 6) + 1;
                const c = (pos % 6) + 1;
                tokens.push(`${r}-${c}`);
              }
            }
            return tokens.join(' ');
          })
          .filter(Boolean)
          .join(' | ');
      })
      .join('\n');
  }

  if (mode === 'origin_stream') {
    const rowIndices = resolveDiceMatrixRows(key, 12);
    const rows = rowIndices.map(getOriginMatrixRow);
    let streamIdx = 0;

    return normalized
      .split('\n')
      .map((line) => {
        const words = line.trim().split(/\s+/).filter(Boolean);
        return words
          .map((w) => {
            const tokens: string[] = [];
            for (const ch of w) {
              if (!ORIGIN_SYMBOL_ALPHABET.includes(ch)) continue;
              const slot = streamIdx % rows.length;
              const row = rows[slot];
              const symPos = row.symbols.indexOf(ch);
              if (symPos >= 0) {
                const rowTag = String(slot + 1).padStart(2, '0');
                const coordTag = String(row.coords[symPos]).padStart(2, '0');
                tokens.push(`${rowTag}${coordTag}`);
                streamIdx++;
              }
            }
            return tokens.join(' ');
          })
          .filter(Boolean)
          .join(' | ');
      })
      .join('\n');
  }

  // Default: 'origin_single'
  const primaryIdx = resolveDiceMatrixRows(key, 1)[0];
  const row = getOriginMatrixRow(primaryIdx);
  const symToCoord = new Map<string, string>();
  for (let i = 0; i < 40; i++) {
    symToCoord.set(row.symbols[i], String(row.coords[i]).padStart(2, '0'));
  }

  return normalized
    .split('\n')
    .map((line) => {
      const words = line.trim().split(/\s+/).filter(Boolean);
      return words
        .map((w) => {
          const tokens: string[] = [];
          for (const ch of w) {
            const code = symToCoord.get(ch);
            if (code) tokens.push(code);
          }
          return tokens.join(' ');
        })
        .filter(Boolean)
        .join(' | ');
    })
    .join('\n');
}

export function decodeDiceCipher(
  cipher: string,
  options: DiceCipherOptions = {},
): string {
  const mode: DiceCipherMode = options.diceCipherMode ?? 'origin_single';
  const key = options.diceKey ?? '1,1,1,1,1';

  if (mode === 'classic_2d6') {
    const grid = buildClassic2d6Grid(key);
    return cipher
      .split('\n')
      .map((line) =>
        line
          .split('|')
          .map((wordBlock) => {
            const pairs = wordBlock.match(/[1-6]\s*[-.,:]?\s*[1-6]/g) || [];
            return pairs
              .map((p) => {
                const nums = p.match(/[1-6]/g)!;
                const r = Number(nums[0]) - 1;
                const c = Number(nums[1]) - 1;
                return grid[r * 6 + c] ?? '?';
              })
              .join('');
          })
          .filter(Boolean)
          .join(' '),
      )
      .join('\n');
  }

  if (mode === 'origin_stream') {
    const rowIndices = resolveDiceMatrixRows(key, 12);
    const rows = rowIndices.map(getOriginMatrixRow);
    const coordMaps = rows.map((row) => {
      const m = new Map<number, string>();
      for (let i = 0; i < 40; i++) m.set(row.coords[i], row.symbols[i]);
      return m;
    });

    return cipher
      .split('\n')
      .map((line) =>
        line
          .split('|')
          .map((wordBlock) => {
            const tokens = wordBlock.trim().split(/\s+/).filter(Boolean);
            return tokens
              .map((tok) => {
                const digits = tok.replace(/\D/g, '');
                if (digits.length === 4) {
                  const slot = Math.max(0, Number(digits.slice(0, 2)) - 1) % coordMaps.length;
                  const coord = Number(digits.slice(2, 4));
                  return coordMaps[slot].get(coord) ?? '?';
                }
                if (digits.length === 2) {
                  return coordMaps[0].get(Number(digits)) ?? '?';
                }
                return '';
              })
              .join('');
          })
          .filter(Boolean)
          .join(' '),
      )
      .join('\n');
  }

  // 'origin_single'
  const primaryIdx = resolveDiceMatrixRows(key, 1)[0];
  const row = getOriginMatrixRow(primaryIdx);
  const coordToSym = new Map<number, string>();
  for (let i = 0; i < 40; i++) {
    coordToSym.set(row.coords[i], row.symbols[i]);
  }

  return cipher
    .split('\n')
    .map((line) =>
      line
        .split('|')
        .map((wordBlock) => {
          const nums = wordBlock.match(/\d{1,2}/g) || [];
          return nums.map((n) => coordToSym.get(Number(n)) ?? '?').join('');
        })
        .filter(Boolean)
        .join(' '),
    )
    .join('\n');
}

const DIE_PIPS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [
    [0.28, 0.28],
    [0.72, 0.72],
  ],
  3: [
    [0.28, 0.28],
    [0.5, 0.5],
    [0.72, 0.72],
  ],
  4: [
    [0.28, 0.28],
    [0.72, 0.28],
    [0.28, 0.72],
    [0.72, 0.72],
  ],
  5: [
    [0.28, 0.28],
    [0.72, 0.28],
    [0.5, 0.5],
    [0.28, 0.72],
    [0.72, 0.72],
  ],
  6: [
    [0.28, 0.24],
    [0.72, 0.24],
    [0.28, 0.5],
    [0.72, 0.5],
    [0.28, 0.76],
    [0.72, 0.76],
  ],
};

export function renderSingleDieSvg(
  value: number,
  x: number,
  y: number,
  size: number,
  stroke: string,
): string {
  const pips = DIE_PIPS[value] ?? DIE_PIPS[1];
  const r = Math.max(1.2, size * 0.085);
  const rx = Math.max(2, size * 0.18);
  const pipEls = pips
    .map(
      ([px, py]) =>
        `<circle cx="${(x + px * size).toFixed(2)}" cy="${(y + py * size).toFixed(2)}" r="${r.toFixed(2)}" fill="${stroke}"/>`,
    )
    .join('');

  return `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${size}" height="${size}" rx="${rx.toFixed(2)}" fill="none" stroke="${stroke}" stroke-width="1.3"/>${pipEls}`;
}

export function renderDiceKeyStripSVG(
  rowIndex: number,
  stroke = 'currentColor',
): string {
  const row = getOriginMatrixRow(rowIndex);
  const dieSize = 18;
  const gap = 4;
  const diceSvg = row.dice
    .map((val, idx) => renderSingleDieSvg(val, 4 + idx * (dieSize + gap), 4, dieSize, stroke))
    .join('');
  const labelX = 4 + 5 * (dieSize + gap) + 6;
  const info = `${row.word} · ${row.code3}`;
  const width = labelX + info.length * 6.5 + 8;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(width)} 26" width="${Math.ceil(width)}" height="26" class="inline-block overflow-visible" role="img" aria-label="Lancer ${escapeXml(row.diceLabel)} (${escapeXml(row.word)})">${diceSvg}<text x="${labelX}" y="16.5" font-size="10.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.85">${escapeXml(info)}</text></svg>`;
}

export function renderDiceCipherSVG(
  text: string,
  options: {
    diceCipherMode?: DiceCipherMode;
    diceKey?: string;
    strokeColor?: string;
    showLabels?: boolean;
    decodeGuide?: 'none' | 'space' | 'underline' | 'dashed';
  } = {},
): string {
  const mode: DiceCipherMode = options.diceCipherMode ?? 'origin_single';
  const key = options.diceKey ?? '1,1,1,1,1';
  const stroke = options.strokeColor || 'currentColor';
  const showLabels = Boolean(options.showLabels);
  const decodeGuide = options.decodeGuide ?? 'none';
  const guideExtra = decodeGuide !== 'none' ? 20 : 0;

  const encoded = encodeDiceCipher(text, { diceCipherMode: mode, diceKey: key });
  const clearNormalized = normalizeAccents(text).toUpperCase();

  if (mode === 'classic_2d6') {
    const grid = buildClassic2d6Grid(key);
    const encodedLines = encoded.split('\n');
    const dieSize = 17;
    const cellW = dieSize * 2 + 7;
    const baseRowH = showLabels ? 36 : 24;
    const rowH = baseRowH + guideExtra;
    let maxW = 60;
    const parts: string[] = [];

    encodedLines.forEach((line, rIdx) => {
      const oy = 4 + rIdx * rowH;
      let cx = 4;
      const wordGroups = line.split('|');

      wordGroups.forEach((wg, wIdx) => {
        if (wIdx > 0) cx += 12;
        const pairs = wg.trim().split(/\s+/).filter(Boolean);
        for (const p of pairs) {
          const m = p.match(/^([1-6])-([1-6])$/);
          if (!m) continue;
          const d1 = Number(m[1]);
          const d2 = Number(m[2]);
          parts.push(renderSingleDieSvg(d1, cx, oy, dieSize, stroke));
          parts.push(renderSingleDieSvg(d2, cx + dieSize + 2.5, oy, dieSize, stroke));

          if (showLabels) {
            const ch = grid[(d1 - 1) * 6 + (d2 - 1)] ?? '?';
            parts.push(
              `<text x="${(cx + dieSize + 1.25).toFixed(1)}" y="${(oy + dieSize + 10.5).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.72">${escapeXml(ch)}</text>`,
            );
          }
          cx += cellW;
        }
      });
      if (cx + 4 > maxW) maxW = cx + 4;
    });

    if (decodeGuide === 'underline' || decodeGuide === 'dashed') {
      const dashAttr = decodeGuide === 'dashed' ? ' stroke-dasharray="5 4"' : '';
      encodedLines.forEach((_line, rIdx) => {
        const lineY = 4 + (rIdx + 1) * rowH - 4;
        parts.push(
          `<line x1="4" y1="${lineY.toFixed(1)}" x2="${(maxW - 4).toFixed(1)}" y2="${lineY.toFixed(1)}" stroke="${stroke}" stroke-width="1.2" opacity="0.48"${dashAttr}/>`,
        );
      });
    }

    const totalH = Math.max(28, encodedLines.length * rowH + 4);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Chiffre des dés 2d6">${parts.join('')}</svg>`;
  }

  // Origin Matrix SVG ('origin_single' or 'origin_stream')
  const rowIndices = resolveDiceMatrixRows(key, mode === 'origin_stream' ? 12 : 1);
  const rows = rowIndices.map(getOriginMatrixRow);
  const primaryRow = rows[0];

  const coordMaps = rows.map((row) => {
    const m = new Map<number, string>();
    for (let i = 0; i < 40; i++) m.set(row.coords[i], row.symbols[i]);
    return m;
  });

  const parts: string[] = [];
  // Compact 5-dice key header badge at top
  const dieSize = 14;
  const diceHeader = primaryRow.dice
    .map((val, i) => renderSingleDieSvg(val, 4 + i * (dieSize + 3), 3, dieSize, stroke))
    .join('');
  const headerTag =
    mode === 'origin_stream'
      ? `${primaryRow.word} · OTP 12 lignes`
      : `${primaryRow.word} · ${primaryRow.code3}`;
  const headerTextX = 4 + 5 * (dieSize + 3) + 5;
  parts.push(diceHeader);
  parts.push(
    `<text x="${headerTextX}" y="13.5" font-size="9" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.72">${escapeXml(headerTag)}</text>`,
  );

  let maxW = Math.max(120, headerTextX + headerTag.length * 5.6 + 8);
  const encodedLines = encoded.split('\n');
  const tileW = mode === 'origin_stream' ? 36 : 24;
  const tileH = 22;
  const baseRowH = showLabels ? 36 : 26;
  const rowH = baseRowH + guideExtra;
  const startY = 23;

  encodedLines.forEach((line, rIdx) => {
    const oy = startY + rIdx * rowH;
    let cx = 4;
    const wordGroups = line.split('|');

    wordGroups.forEach((wg, wIdx) => {
      if (wIdx > 0) cx += 11;
      const toks = wg.trim().split(/\s+/).filter(Boolean);
      for (const tok of toks) {
        parts.push(
          `<rect x="${cx}" y="${oy}" width="${tileW}" height="${tileH}" rx="4" fill="none" stroke="${stroke}" stroke-width="1.25"/>`,
        );
        // Subtle corner die pip accent
        parts.push(
          `<circle cx="${cx + 4}" cy="${oy + 4}" r="1.2" fill="${stroke}" opacity="0.55"/>`,
        );
        parts.push(
          `<text x="${(cx + tileW / 2).toFixed(1)}" y="${oy + 14.5}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="ui-monospace,monospace" fill="${stroke}">${escapeXml(tok)}</text>`,
        );

        if (showLabels) {
          let decodedCh = '?';
          if (mode === 'origin_stream' && tok.length === 4) {
            const slot = Math.max(0, Number(tok.slice(0, 2)) - 1) % coordMaps.length;
            decodedCh = coordMaps[slot].get(Number(tok.slice(2, 4))) ?? '?';
          } else {
            decodedCh = coordMaps[0].get(Number(tok)) ?? '?';
          }
          parts.push(
            `<text x="${(cx + tileW / 2).toFixed(1)}" y="${oy + tileH + 10}" text-anchor="middle" font-size="8.5" font-weight="600" font-family="ui-monospace,monospace" fill="${stroke}" opacity="0.72">${escapeXml(decodedCh)}</text>`,
          );
        }
        cx += tileW + 3;
      }
    });
    if (cx + 4 > maxW) maxW = cx + 4;
  });

  if (decodeGuide === 'underline' || decodeGuide === 'dashed') {
    const dashAttr = decodeGuide === 'dashed' ? ' stroke-dasharray="5 4"' : '';
    encodedLines.forEach((_line, rIdx) => {
      const lineY = startY + (rIdx + 1) * rowH - 4;
      parts.push(
        `<line x1="4" y1="${lineY.toFixed(1)}" x2="${(maxW - 4).toFixed(1)}" y2="${lineY.toFixed(1)}" stroke="${stroke}" stroke-width="1.2" opacity="0.48"${dashAttr}/>`,
      );
    });
  }

  if (encodedLines.length === 1 && !encodedLines[0].trim() && clearNormalized.trim() === '') {
    maxW = Math.max(maxW, 180);
  }

  const totalH = startY + Math.max(1, encodedLines.length) * rowH + 4;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(maxW)} ${totalH}" width="${Math.ceil(maxW)}" height="${totalH}" class="inline-block overflow-visible" role="img" aria-label="Chiffre des dés Origin Matrix">${parts.join('')}</svg>`;
}

export default {
  id: 'dice_cipher',
  name: "Dés (Origin Matrix / 2d6)",
  capability: 'symbolic_visual',
  settings: DICE_CIPHER_SETTINGS,
  transform: (text: string, options?: DiceCipherOptions) =>
    encodeDiceCipher(text, options),
  encode: encodeDiceCipher,
  decode: decodeDiceCipher,
  renderSvg: renderDiceCipherSVG,
};
