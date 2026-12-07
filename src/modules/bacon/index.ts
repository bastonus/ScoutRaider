/**
 * Code bilitère de Francis Bacon — Standard v2.1
 * 5-bit A/B binary cipher with word separation ( / ) and lossless decode.
 */
import { normalizeAccents } from '../utils';

export function encodeBacon(text: string): { encoded_text: string } {
  const clean = normalizeAccents(text).toUpperCase();
  const words = clean.trim().split(/\s+/).filter(Boolean);
  const encodedWords = words.map((word) => {
    const tokens: string[] = [];
    for (const ch of word) {
      if (ch >= 'A' && ch <= 'Z') {
        const idx = ch.charCodeAt(0) - 65;
        tokens.push(
          idx
            .toString(2)
            .padStart(5, '0')
            .replace(/0/g, 'A')
            .replace(/1/g, 'B'),
        );
      } else {
        tokens.push(ch);
      }
    }
    return tokens.join(' ');
  });
  return { encoded_text: encodedWords.join(' / ') };
}

export function decodeBacon(text: string): string {
  const words = text.split('/').map((w) => w.trim());
  return words
    .map((word) => {
      if (!word) return '';
      return word
        .split(/\s+/)
        .filter(Boolean)
        .map((tok) => {
          const ab = tok.toUpperCase().replace(/[^AB]/g, '');
          if (ab.length >= 5 && ab.length % 5 === 0) {
            let out = '';
            for (let i = 0; i + 5 <= ab.length; i += 5) {
              const bits = ab.slice(i, i + 5).replace(/A/g, '0').replace(/B/g, '1');
              const code = parseInt(bits, 2);
              out += code >= 0 && code < 26 ? String.fromCharCode(65 + code) : '?';
            }
            return out;
          }
          return tok;
        })
        .join('');
    })
    .join(' ');
}

export interface BaconFigureItem {
  id: string;
  label: string;
  svg: string;
}

export interface BaconAnnexeDiagramOptions {
  strokeColor?: string;
  accentColor?: string;
  helpLevel?: 'all' | 'half';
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

function renderStyledCodeTspans(
  code: string,
  prefixLen = 2,
  prefixOpacity = 0.42,
): string {
  let out = '';
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    const isB = ch === 'b';
    const opAttr = i < prefixLen && prefixOpacity < 1 ? ` fill-opacity="${prefixOpacity}"` : '';
    const style = isB ? 'font-style:italic;' : 'font-style:normal;';
    out += `<tspan style="${style}"${opAttr}>${ch}</tspan>`;
  }
  return out;
}

/**
 * Arbre dichotomique a / b de Francis Bacon découpé au niveau 2 en blocs SVG
 * indépendants et responsives (pas de rétrécissement sous 14 px sur petit écran) :
 * - Bloc 0 : Entrée (niveaux 1–2 : aa, ab, ba, bb non utilisé)
 * - Bloc 1 : aa… (A – H)
 * - Bloc 2 : ab… (I/J – Q)
 * - Bloc 3 : ba… (R – Z)
 */
export function renderBaconAnnexeFiguresSVG(
  options: BaconAnnexeDiagramOptions = {},
): BaconFigureItem[] {
  const stroke = options.strokeColor || 'currentColor';
  const accent = options.accentColor || '#c8102e';
  const dotR = options.dotRadius ?? 3.6;
  const sw = options.strokeWidth ?? 2.2;
  const labels = options.customLabels || {};
  const lbl = (key: string, fallback: string) => escapeXml(labels[key] ?? fallback);

  const uiFont = "var(--font-ui), 'Adwaita Sans', Cantarell, system-ui, sans-serif";
  const serifStyle = "font-family:var(--font-serif), 'Adwaita Sans', Cantarell, system-ui, sans-serif;";

  const W = 258;
  const H = 290;

  // ── 1. Mini-arbre d'entrée (niveaux 1–2) ─────────────────────────────────
  const buildEntrySvg = (): string => {
    const parts: string[] = [];
    parts.push(
      `<text data-annexe-role="text" data-annexe-key="bacon_entry" x="10" y="21" text-anchor="start" font-size="14" font-weight="700" fill="${stroke}" style="font-family:${uiFont};cursor:text">${lbl('bacon_entry', 'Entrée · niveaux 1–2')}</text>`,
      `<line pointer-events="none" x1="10" y1="33" x2="${W - 10}" y2="33" stroke="${stroke}" stroke-opacity="0.16" stroke-width="1"/>`,
      `<text pointer-events="none" x="64" y="50" text-anchor="middle" font-size="14" font-weight="600" fill="${stroke}" opacity="0.58" style="font-family:${uiFont}">1</text>`,
      `<text pointer-events="none" x="116" y="50" text-anchor="middle" font-size="14" font-weight="600" fill="${stroke}" opacity="0.58" style="font-family:${uiFont}">2</text>`,
      `<text pointer-events="none" x="130" y="50" text-anchor="start" font-size="14" font-weight="600" fill="${stroke}" opacity="0.58" style="font-family:${uiFont}">bloc</text>`,
    );

    const x0 = 16;
    const yRoot = 162;
    const x1 = 64;
    const mid01 = 40;
    const x2 = 116;
    const mid12 = 90;

    const yTop = 108;
    const yBot = 216;
    const ys = [82, 134, 190, 242]; // aa, ab, ba, bb

    // Branches niveau 1
    parts.push(
      `<path data-annexe-role="accent" d="M${x0},${yRoot} H${mid01} V${yTop} H${x1}" fill="none" stroke="${accent}" stroke-width="${sw}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M${x0},${yRoot} H${mid01} V${yBot} H${x1}" fill="none" stroke="${accent}" stroke-width="${sw}" stroke-linejoin="round" style="cursor:pointer"/>`,
    );

    // Branches niveau 2 (aa, ab, ba actifs ; bb atténué)
    parts.push(
      `<path data-annexe-role="accent" d="M${x1},${yTop} H${mid12} V${ys[0]} H${x2}" fill="none" stroke="${accent}" stroke-width="${sw}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M${x1},${yTop} H${mid12} V${ys[1]} H${x2}" fill="none" stroke="${accent}" stroke-width="${sw}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M${x1},${yBot} H${mid12} V${ys[2]} H${x2}" fill="none" stroke="${accent}" stroke-width="${sw}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M${x1},${yBot} H${mid12} V${ys[3]} H${x2}" fill="none" stroke="${accent}" stroke-opacity="0.32" stroke-dasharray="3 3" stroke-width="${sw}" stroke-linejoin="round" style="cursor:pointer"/>`,
    );

    // Nœuds
    parts.push(
      `<circle data-annexe-role="dot" cx="${x0}" cy="${yRoot}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="${x1}" cy="${yTop}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="${x1}" cy="${yBot}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="${x2}" cy="${ys[0]}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="${x2}" cy="${ys[1]}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="${x2}" cy="${ys[2]}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
      `<circle data-annexe-role="dot" cx="${x2}" cy="${ys[3]}" r="${dotR}" fill="${accent}" fill-opacity="0.32" style="cursor:pointer"/>`,
    );

    // Étiquettes a / b sur les segments horizontaux
    parts.push(
      `<text pointer-events="none" x="${(mid01 + x1) / 2}" y="${yTop - 5}" text-anchor="middle" font-size="14" fill="${stroke}" style="${serifStyle}font-style:normal;">a</text>`,
      `<text pointer-events="none" x="${(mid01 + x1) / 2}" y="${yBot - 5}" text-anchor="middle" font-size="14" fill="${stroke}" style="${serifStyle}font-style:italic;">b</text>`,
      `<text pointer-events="none" x="${(mid12 + x2) / 2}" y="${ys[0] - 5}" text-anchor="middle" font-size="14" fill="${stroke}" style="${serifStyle}font-style:normal;">a</text>`,
      `<text pointer-events="none" x="${(mid12 + x2) / 2}" y="${ys[1] - 5}" text-anchor="middle" font-size="14" fill="${stroke}" style="${serifStyle}font-style:italic;">b</text>`,
      `<text pointer-events="none" x="${(mid12 + x2) / 2}" y="${ys[2] - 5}" text-anchor="middle" font-size="14" fill="${stroke}" style="${serifStyle}font-style:normal;">a</text>`,
      `<text pointer-events="none" x="${(mid12 + x2) / 2}" y="${ys[3] - 5}" text-anchor="middle" font-size="14" fill="${stroke}" fill-opacity="0.45" style="${serifStyle}font-style:italic;">b</text>`,
    );

    // Renvois vers les 3 blocs + mention branche inutilisée
    const targets: Array<{ prefix: string; range: string; y: number; dim?: boolean }> = [
      { prefix: 'aa', range: '→ A–H', y: ys[0] },
      { prefix: 'ab', range: '→ I/J–Q', y: ys[1] },
      { prefix: 'ba', range: '→ R–Z', y: ys[2] },
      { prefix: 'bb', range: 'non utilisé', y: ys[3], dim: true },
    ];
    for (const t of targets) {
      const op = t.dim ? ' opacity="0.52"' : '';
      parts.push(
        `<text pointer-events="none" x="128" y="${t.y + 5}" text-anchor="start" font-size="14" fill="${stroke}"${op} style="${serifStyle}">${renderStyledCodeTspans(t.prefix, 0, 1)}<tspan style="font-style:normal;">… </tspan><tspan style="font-family:${uiFont};font-weight:${t.dim ? '500' : '700'};font-style:normal;">${escapeXml(t.range)}</tspan></text>`,
      );
    }

    parts.push(
      `<text pointer-events="none" x="10" y="278" text-anchor="start" font-size="14" fill="${stroke}" opacity="0.72" style="font-family:${uiFont}">I = J · U = V · <tspan style="${serifStyle}font-style:normal;">a</tspan> romain, <tspan style="${serifStyle}font-style:italic;">b</tspan> italique</text>`,
    );

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${parts.join('')}</svg>`;
  };

  // ── 2. Sous-arbres à 3 niveaux (aa…, ab…, ba…) ───────────────────────────
  const buildSubtreeSvg = (
    prefix: 'aa' | 'ab' | 'ba',
    headerKey: string,
    defaultHeader: string,
    letters: string[],
  ): string => {
    const parts: string[] = [];
    parts.push(
      `<text data-annexe-role="text" data-annexe-key="${headerKey}" x="10" y="21" text-anchor="start" font-size="14" font-weight="700" fill="${stroke}" style="font-family:${uiFont};cursor:text"><tspan style="${serifStyle}">${renderStyledCodeTspans(prefix, 0, 1)}…</tspan> · ${lbl(headerKey, defaultHeader)}</text>`,
      `<line pointer-events="none" x1="10" y1="33" x2="${W - 10}" y2="33" stroke="${stroke}" stroke-opacity="0.16" stroke-width="1"/>`,
    );

    const x0 = 14;
    const x1 = 56;
    const mid01 = 35;
    const x2 = 98;
    const mid12 = 77;
    const x3 = 140;
    const mid23 = 119;

    parts.push(
      `<text pointer-events="none" x="${x1}" y="50" text-anchor="middle" font-size="14" font-weight="600" fill="${stroke}" opacity="0.58" style="font-family:${uiFont}">3</text>`,
      `<text pointer-events="none" x="${x2}" y="50" text-anchor="middle" font-size="14" font-weight="600" fill="${stroke}" opacity="0.58" style="font-family:${uiFont}">4</text>`,
      `<text pointer-events="none" x="${x3}" y="50" text-anchor="middle" font-size="14" font-weight="600" fill="${stroke}" opacity="0.58" style="font-family:${uiFont}">5</text>`,
    );

    const leafY = Array.from({ length: 8 }, (_, i) => 74 + i * 28);
    const l2Y = [0, 2, 4, 6].map((i) => (leafY[i] + leafY[i + 1]) / 2);
    const l1Y = [(l2Y[0] + l2Y[1]) / 2, (l2Y[2] + l2Y[3]) / 2];
    const rootY = (l1Y[0] + l1Y[1]) / 2;

    // Niveau 3 (x0 -> x1)
    parts.push(
      `<path data-annexe-role="accent" d="M${x0},${rootY} H${mid01} V${l1Y[0]} H${x1}" fill="none" stroke="${accent}" stroke-width="${sw}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<path data-annexe-role="accent" d="M${x0},${rootY} H${mid01} V${l1Y[1]} H${x1}" fill="none" stroke="${accent}" stroke-width="${sw}" stroke-linejoin="round" style="cursor:pointer"/>`,
      `<text pointer-events="none" x="${(mid01 + x1) / 2}" y="${l1Y[0] - 5}" text-anchor="middle" font-size="14" fill="${stroke}" style="${serifStyle}font-style:normal;">a</text>`,
      `<text pointer-events="none" x="${(mid01 + x1) / 2}" y="${l1Y[1] - 5}" text-anchor="middle" font-size="14" fill="${stroke}" style="${serifStyle}font-style:italic;">b</text>`,
    );

    // Niveau 4 (x1 -> x2)
    for (let g = 0; g < 2; g++) {
      const py = l1Y[g];
      const topC = l2Y[g * 2];
      const botC = l2Y[g * 2 + 1];
      parts.push(
        `<path data-annexe-role="accent" d="M${x1},${py} H${mid12} V${topC} H${x2}" fill="none" stroke="${accent}" stroke-width="${sw}" stroke-linejoin="round" style="cursor:pointer"/>`,
        `<path data-annexe-role="accent" d="M${x1},${py} H${mid12} V${botC} H${x2}" fill="none" stroke="${accent}" stroke-width="${sw}" stroke-linejoin="round" style="cursor:pointer"/>`,
        `<text pointer-events="none" x="${(mid12 + x2) / 2}" y="${topC - 5}" text-anchor="middle" font-size="14" fill="${stroke}" style="${serifStyle}font-style:normal;">a</text>`,
        `<text pointer-events="none" x="${(mid12 + x2) / 2}" y="${botC - 5}" text-anchor="middle" font-size="14" fill="${stroke}" style="${serifStyle}font-style:italic;">b</text>`,
      );
    }

    // Niveau 5 (x2 -> x3)
    for (let g = 0; g < 4; g++) {
      const py = l2Y[g];
      const topC = leafY[g * 2];
      const botC = leafY[g * 2 + 1];
      parts.push(
        `<path data-annexe-role="accent" d="M${x2},${py} H${mid23} V${topC} H${x3}" fill="none" stroke="${accent}" stroke-width="${sw}" stroke-linejoin="round" style="cursor:pointer"/>`,
        `<path data-annexe-role="accent" d="M${x2},${py} H${mid23} V${botC} H${x3}" fill="none" stroke="${accent}" stroke-width="${sw}" stroke-linejoin="round" style="cursor:pointer"/>`,
        `<text pointer-events="none" x="${(mid23 + x3) / 2}" y="${topC - 4.5}" text-anchor="middle" font-size="14" fill="${stroke}" style="${serifStyle}font-style:normal;">a</text>`,
        `<text pointer-events="none" x="${(mid23 + x3) / 2}" y="${botC - 4.5}" text-anchor="middle" font-size="14" fill="${stroke}" style="${serifStyle}font-style:italic;">b</text>`,
      );
    }

    // Nœuds internes + feuilles
    parts.push(
      `<circle data-annexe-role="dot" cx="${x0}" cy="${rootY}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
    );
    for (const y of l1Y) {
      parts.push(
        `<circle data-annexe-role="dot" cx="${x1}" cy="${y}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
      );
    }
    for (const y of l2Y) {
      parts.push(
        `<circle data-annexe-role="dot" cx="${x2}" cy="${y}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
      );
    }

    for (let i = 0; i < 8; i++) {
      const y = leafY[i];
      const suffix = i.toString(2).padStart(3, '0').replace(/0/g, 'a').replace(/1/g, 'b');
      const fullCode = `${prefix}${suffix}`;
      const letter = letters[i] ?? '';
      const letterKey = letter.replace(/[^A-Z]/g, '_') || `leaf_${fullCode}`;
      parts.push(
        `<circle data-annexe-role="dot" cx="${x3}" cy="${y}" r="${dotR}" fill="${accent}" style="cursor:pointer"/>`,
        `<text pointer-events="none" x="150" y="${y + 5}" text-anchor="start" font-size="14" fill="${stroke}" style="${serifStyle}">${renderStyledCodeTspans(fullCode, 2, 0.42)}</text>`,
        `<text data-annexe-role="text" data-annexe-key="${letterKey}" x="${W - 8}" y="${y + 5.5}" text-anchor="end" font-size="15.5" font-weight="700" fill="${stroke}" style="font-family:${uiFont};cursor:text">${lbl(letterKey, letter)}</text>`,
      );
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${parts.join('')}</svg>`;
  };

  const figEntry: BaconFigureItem = {
    id: 'bacon_entry',
    label: labels.bacon_entry ?? 'Entrée · niveaux 1–2',
    svg: buildEntrySvg(),
  };

  const figAa: BaconFigureItem = {
    id: 'bacon_aa',
    label: labels.bacon_aa ?? 'aa… · A – H',
    svg: buildSubtreeSvg('aa', 'bacon_aa', 'A – H', ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']),
  };

  if (options.helpLevel === 'half') {
    return [figEntry, figAa];
  }

  return [
    figEntry,
    figAa,
    {
      id: 'bacon_ab',
      label: labels.bacon_ab ?? 'ab… · I/J – Q',
      svg: buildSubtreeSvg('ab', 'bacon_ab', 'I/J – Q', ['I/J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q']),
    },
    {
      id: 'bacon_ba',
      label: labels.bacon_ba ?? 'ba… · R – Z',
      svg: buildSubtreeSvg('ba', 'bacon_ba', 'R – Z', ['R', 'S', 'T', 'U/V', 'W', 'X', 'Y', 'Z']),
    },
  ];
}

export default {
  id: 'bacon',
  name: "Bilitère de Francis Bacon",
  capability: 'alphabetic',
  transform: (text: string) => encodeBacon(text).encoded_text,
  encode: encodeBacon,
  decode: decodeBacon,
  renderAnnexeFiguresSVG: renderBaconAnnexeFiguresSVG,
};
