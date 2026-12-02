/**
 * Cirth (Certar) Vector SVG Glyph Renderer — Appendix E (Certar #1–#60)
 * Renders authentic angular carved dwarf runes with vertical stems & sharp twigs.
 */
function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface CirthGlyphToken {
  kind: 'rune' | 'space' | 'newline' | 'punct';
  /** Tolkien Appendix E Cirth index (1..60) or punct code */
  cirthId: number;
  latin: string;
  csur: string;
  danSmith: string;
}

/**
 * Vector SVG paths in a 16×26 viewBox per Cirth rune #1..#60.
 * Vertical stem is centered at x=8 (y=2..24) or symmetric (x=3..13).
 */
export function getCirthRuneSvgPaths(cirthId: number): { width: number; paths: string[]; dot?: [number, number] } {
  const S = 'M8,2 V24'; // full stem
  switch (cirthId) {
    // 1–4: Single/Double upper twig on stem (p, b, f, v)
    case 1: return { width: 15, paths: [S, 'M8,3 L14,9'] };                      // p
    case 2: return { width: 15, paths: [S, 'M8,3 L14,8', 'M8,9 L14,14'] };       // b
    case 3: return { width: 15, paths: [S, 'M8,3 L2,9'] };                       // f
    case 4: return { width: 15, paths: [S, 'M8,3 L2,8', 'M8,9 L2,14'] };        // v
    // 5: hw (twig upper right + mid left)
    case 5: return { width: 16, paths: [S, 'M8,3 L14,8', 'M8,10 L2,16'] };       // hw
    // 6–7: m, mh/mb (diamond / double branch)
    case 6: return { width: 16, paths: [S, 'M8,5 L14,10 L8,15 L2,10 Z'] };      // m
    case 7: return { width: 16, paths: [S, 'M8,5 L14,10 L8,15', 'M8,9 L2,14'] }; // mb
    // 8–11: mid twig t, d, th, dh
    case 8: return { width: 15, paths: [S, 'M8,8 L14,14'] };                     // t
    case 9: return { width: 15, paths: [S, 'M8,6 L14,11', 'M8,12 L14,17'] };     // d
    case 10: return { width: 15, paths: [S, 'M8,8 L2,14'] };                     // th
    case 11: return { width: 15, paths: [S, 'M8,6 L2,11', 'M8,12 L2,17'] };     // dh
    // 12: n / r (chevron across stem)
    case 12: return { width: 16, paths: [S, 'M2,9 L8,14 L14,9'] };               // r (Erebor) / n (Daeron)
    // 13–17: palatal/sibilant/reversed
    case 13: return { width: 16, paths: [S, 'M8,4 L14,9 L8,14'] };              // ch
    case 14: return { width: 16, paths: [S, 'M8,4 L2,9 L8,14'] };               // j
    case 15: return { width: 16, paths: [S, 'M8,4 L14,9 L8,14 L2,19'] };        // sh
    case 16: return { width: 16, paths: [S, 'M8,4 L2,9 L8,14 L14,19'] };        // zh
    case 17: return { width: 16, paths: [S, 'M2,7 L8,12 L14,7', 'M8,16 L14,21'] }; // nj/z
    // 18–22: velars k, g, kh, gh, ng
    case 18: return { width: 15, paths: [S, 'M8,24 L14,18'] };                   // c/k
    case 19: return { width: 15, paths: [S, 'M8,24 L14,18', 'M8,18 L14,12'] };   // g
    case 20: return { width: 15, paths: [S, 'M8,24 L2,18'] };                    // kh
    case 21: return { width: 15, paths: [S, 'M8,24 L2,18', 'M8,18 L2,12'] };    // gh
    case 22: return { width: 16, paths: ['M8,2 V15', 'M8,15 L3,23', 'M8,15 L13,23', 'M3,9 L8,13'] }; // ng
    // 23–28: labiovelars kw, gw, khw, ghw, ngw, nw
    case 23: return { width: 16, paths: [S, 'M8,3 L14,8 L8,13 L14,18'] };        // kw
    case 24: return { width: 16, paths: [S, 'M8,5 L14,10 L8,15 L2,20'] };        // gw
    case 25: return { width: 16, paths: [S, 'M8,3 L2,8 L8,13 L2,18'] };          // khw
    case 26: return { width: 16, paths: [S, 'M8,2 L14,8', 'M8,24 L2,18'] };       // ghw
    case 27: return { width: 16, paths: [S, 'M3,6 L13,16', 'M13,6 L3,16'] };      // ngw
    case 28: return { width: 16, paths: [S, 'M8,10 L14,4 L14,18'] };             // nw
    // 29–33: liquids r, rh, l, lh, nd/ng2
    case 29: return { width: 16, paths: [S, 'M8,3 L14,8 L8,13', 'M8,13 L14,22'] }; // j/r
    case 30: return { width: 16, paths: [S, 'M8,3 L2,8 L8,13', 'M8,13 L2,22'] };   // rh/zh
    case 31: return { width: 15, paths: [S, 'M8,4 L14,11'] };                      // l
    case 32: return { width: 15, paths: [S, 'M8,4 L2,11'] };                       // lh
    case 33: return { width: 16, paths: ['M8,9 V24', 'M8,9 L3,3', 'M8,9 L13,3', 'M8,16 L14,22'] }; // nd/ng
    // 34–38: s, z, ng3, nd, n
    case 34: return { width: 15, paths: ['M3,3 L13,12 L3,23'] };                  // s
    case 35: return { width: 15, paths: ['M3,3 L13,9 L3,16 L13,23'] };           // s / z
    case 36: return { width: 16, paths: ['M3,2 V24', 'M13,2 V24', 'M3,9 L13,17'] }; // nd / ng
    case 37: return { width: 16, paths: ['M4,2 V24', 'M12,2 V24', 'M4,12 L12,7'] }; // nd (Daeron)
    case 38: return { width: 15, paths: ['M4,3 V23', 'M4,7 L13,17'] };             // n (Erebor/Moria)
    // 39–47: Vowels i, y, u, w, ü, o, ö, e, a
    case 39: return { width: 12, paths: ['M8,2 V24'] };                            // i
    case 40: return { width: 15, paths: ['M8,10 V24', 'M8,10 L3,3', 'M8,10 L13,3'] }; // y
    case 41: return { width: 16, paths: ['M4,3 V23', 'M4,3 L13,9 L13,23'] };       // u
    case 42: return { width: 16, paths: ['M4,2 V24', 'M4,5 L13,11 L4,16'] };       // w
    case 43: return { width: 16, paths: ['M4,3 V23', 'M4,3 L13,11', 'M13,3 V23'] }; // ü
    case 44: return { width: 16, paths: ['M3,10 L8,3 L13,10 L8,17 Z', 'M8,17 V24'] }; // o
    case 45: return { width: 16, paths: ['M3,8 L8,3 L13,8 L8,13 Z', 'M8,13 V24', 'M4,18 L12,18'] }; // ö
    case 46: return { width: 15, paths: ['M4,2 V24', 'M4,4 L12,9', 'M4,11 L12,16'] }; // e
    case 47: return { width: 15, paths: ['M4,2 V24', 'M4,5 L13,11', 'M4,13 L13,19'] }; // a
    // 48–60: Extended / Erebor / Nûrlâm vowels & clusters
    case 48: return { width: 16, paths: ['M3,23 L8,3 L13,23', 'M5,16 L11,16'] };   // a (alt / long)
    case 49: return { width: 16, paths: ['M3,2 L13,24', 'M13,2 L3,24'] };          // ae / oe / ea
    case 50: return { width: 16, paths: [S, 'M3,7 L13,7', 'M3,17 L13,17'] };       // oo / ee
    case 51: return { width: 15, paths: ['M8,2 V14', 'M2,23 L8,14 L14,23'] };      // ai / ei
    case 52: return { width: 15, paths: ['M8,12 V24', 'M3,4 L8,12 L13,4'] };       // au / ou
    case 53: return { width: 15, paths: [S, 'M4,7 L8,2 L12,7'] };                  // h / aspiration
    case 54: return { width: 16, paths: ['M3,2 V24', 'M13,2 V24', 'M3,13 L13,13'] }; // H (Angerthas)
    case 55: return { width: 16, paths: ['M3,3 L13,12 L3,21', 'M13,3 L3,12 L13,21'] }; // + (ps/ts)
    case 56: return { width: 16, paths: [S, 'M3,13 L13,13', 'M8,5 L13,10'] };      // n-alt
    case 57: return { width: 15, paths: ['M4,3 L12,3 L8,13 L12,23 L4,23'] };       // z-erebor
    case 58: return { width: 16, paths: ['M8,2 V24', 'M2,6 L14,6', 'M8,15 L14,21'] }; // schwa / e-weak
    case 59: return { width: 16, paths: ['M4,2 L12,8 L4,14 L12,20 L4,24'] };       // z/s-long
    case 60: return { width: 15, paths: ['M4,3 V23', 'M12,3 V23', 'M4,20 L12,20'] }; // & / nd
    // Punctuation
    case -1: return { width: 8, paths: [], dot: [4, 13] };                          // · word dot
    case -2: return { width: 9, paths: ['M3,9 A1,1 0 1,1 5,9', 'M3,17 A1,1 0 1,1 5,17'] }; // : sentence
    default: return { width: 14, paths: ['M7,3 V23'] };
  }
}

export function renderSingleCirthSvgBody(
  cirthId: number,
  color = 'currentColor',
): { width: number; body: string } {
  const geo = getCirthRuneSvgPaths(cirthId);
  if (cirthId === -1) {
    return {
      width: geo.width,
      body: `<circle cx="4" cy="13" r="1.7" fill="${color}"/>`,
    };
  }
  if (cirthId === -2) {
    return {
      width: geo.width,
      body: `<circle cx="4.5" cy="9" r="1.5" fill="${color}"/><circle cx="4.5" cy="17" r="1.5" fill="${color}"/>`,
    };
  }
  const body = geo.paths
    .map(
      (d) =>
        `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.95" stroke-linecap="square" stroke-linejoin="miter"/>`,
    )
    .join('');
  return { width: geo.width, body };
}

export function renderCirthTokensSVG(
  tokens: CirthGlyphToken[],
  options: { showLabels?: boolean; scale?: number } = {},
): string {
  const showLabels = Boolean(options.showLabels);
  const scale = options.scale ?? 1.1;

  if (tokens.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="32" viewBox="0 0 40 32"></svg>`;
  }

  const labelPad = showLabels ? 11 : 0;
  const lineH = 30 + labelPad;
  const maxLineWidth = 540;

  interface LaidOut {
    x: number;
    y: number;
    width: number;
    token: CirthGlyphToken;
    body: string;
  }

  const lines: Array<{ items: LaidOut[]; width: number }> = [];
  let cur: LaidOut[] = [];
  let cursorX = 5;
  let lineIdx = 0;

  // Group into word runs
  const runs: CirthGlyphToken[][] = [];
  let buf: CirthGlyphToken[] = [];
  for (const t of tokens) {
    if (t.kind === 'space' || t.kind === 'newline') {
      if (buf.length > 0) {
        runs.push(buf);
        buf = [];
      }
      runs.push([t]);
    } else {
      buf.push(t);
    }
  }
  if (buf.length > 0) runs.push(buf);

  for (const run of runs) {
    if (run.length === 1 && run[0].kind === 'newline') {
      lines.push({ items: cur, width: cursorX + 5 });
      cur = [];
      cursorX = 5;
      lineIdx++;
      continue;
    }
    if (run.length === 1 && run[0].kind === 'space') {
      if (cursorX > 5) cursorX += 10;
      continue;
    }
    const items = run.map((tok) => ({
      tok,
      ...renderSingleCirthSvgBody(tok.cirthId, 'currentColor'),
    }));
    const w = items.reduce((a, b, i) => a + b.width + (i < items.length - 1 ? 2 : 0), 0);
    if (cursorX > 5 && cursorX + w > maxLineWidth) {
      lines.push({ items: cur, width: cursorX + 5 });
      cur = [];
      cursorX = 5;
      lineIdx++;
    }
    for (const item of items) {
      cur.push({
        x: cursorX,
        y: lineIdx * lineH + 2,
        width: item.width,
        token: item.tok,
        body: item.body,
      });
      cursorX += item.width + 2;
    }
  }
  if (cur.length > 0 || lines.length === 0) {
    lines.push({ items: cur, width: cursorX + 5 });
  }

  const totalW = Math.max(40, Math.ceil(Math.max(...lines.map((l) => l.width))));
  const totalH = Math.max(32, lines.length * lineH + 4);
  const svgW = Math.round(totalW * scale);
  const svgH = Math.round(totalH * scale);

  const elements: string[] = [];
  for (const line of lines) {
    for (const item of line.items) {
      elements.push(`<g transform="translate(${item.x.toFixed(1)}, ${item.y.toFixed(1)})">${item.body}</g>`);
      if (showLabels && item.token.kind === 'rune' && item.token.latin) {
        elements.push(
          `<text x="${(item.x + item.width / 2).toFixed(1)}" y="${(item.y + 33).toFixed(1)}" text-anchor="middle" font-size="7.5" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.7">${escapeXml(item.token.latin)}</text>`,
        );
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${totalW} ${totalH}" class="inline-block align-middle" aria-label="Runes naines Cirth">${elements.join('')}</svg>`;
}
