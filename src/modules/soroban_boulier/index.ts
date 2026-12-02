/**
 * Soroban (Japanese Abacus) Cipher & Visualization Module
 * Design & geometry faithfully adapted from `pgf-soroban` (Alain Delmotte, 2013):
 * - Upper deck ("Ciel" / quinary bead = 5): pushed down toward central bar when active (digit >= 5)
 * - Lower deck ("Terre" / 4 unary beads = 1 each): pushed up toward central bar when active (digit % 5)
 * - Central horizontal separation bar with unit dot markers (every 3rd integer rank: units, thousands, millions…)
 * - Supports integers, decimals (e.g. `321.45` or `12,5`), multiple numbers separated by spaces/newlines,
 *   plus bidirectional text notation (`▼`/`△` sky, `|`/`•` bar, `▲`/`○` earth) and LaTeX `\tige{nu}{val}{un}` decoding.
 */
import type { ModuleSettingField, ModuleSettingsValues } from '../utils';

export type SorobanStyle = 'classic' | 'active_highlight' | 'bw';
export type SorobanFrame = 'cadre' | 'barres';
export type SorobanUnitDots = 'auto' | 'units_only' | 'none';
export type SorobanMinRods = 'auto' | '4' | '6' | '8';

export const SOROBAN_BOULIER_SETTINGS: ModuleSettingField[] = [
  {
    key: 'sorobanStyle',
    label: 'Style visuel',
    type: 'select',
    defaultValue: 'classic',
    options: [
      { value: 'classic', label: 'Classique pgf-soroban (billes or & tiges brun)' },
      { value: 'active_highlight', label: 'Pédagogique (billes actives mises en valeur)' },
      { value: 'bw', label: 'Noir & blanc (impression / carnet)' },
    ],
  },
  {
    key: 'sorobanFrame',
    label: 'Cadre du boulier',
    type: 'select',
    defaultValue: 'cadre',
    options: [
      { value: 'cadre', label: 'Cadre fermé complet (\\cadre)' },
      { value: 'barres', label: 'Barres haut & bas uniquement (\\barres)' },
    ],
  },
  {
    key: 'sorobanUnitDots',
    label: 'Points repères sur la barre centrale',
    type: 'select',
    defaultValue: 'auto',
    options: [
      { value: 'auto', label: 'Unités, milliers, millions… (tous les 3 rangs)' },
      { value: 'units_only', label: 'Uniquement sur le rang des unités' },
      { value: 'none', label: 'Aucun point repère' },
    ],
  },
  {
    key: 'sorobanMinRods',
    label: 'Nombre minimal de tiges',
    type: 'select',
    defaultValue: 'auto',
    options: [
      { value: 'auto', label: 'Automatique (exact selon le nombre)' },
      { value: '4', label: 'Minimum 4 tiges' },
      { value: '6', label: 'Minimum 6 tiges' },
      { value: '8', label: 'Minimum 8 tiges' },
    ],
  },
  {
    key: 'showSvgLabels',
    label: 'Afficher les chiffres sous les tiges',
    type: 'toggle',
    defaultValue: false,
  },
];

export interface SorobanOptions {
  sorobanStyle?: SorobanStyle;
  sorobanFrame?: SorobanFrame;
  sorobanUnitDots?: SorobanUnitDots;
  sorobanMinRods?: SorobanMinRods;
  showSvgLabels?: boolean;
  showLabels?: boolean;
  strokeColor?: string;
  decode?: boolean;
}

interface ParsedNumberEntry {
  raw: string;
  negative: boolean;
  intDigits: number[];
  fracDigits: number[];
  hasDecimal: boolean;
}

interface SorobanRod {
  digit: number;
  hasDot: boolean;
  isDecimalPart: boolean;
}

function parseNumericTokens(text: string): ParsedNumberEntry[] {
  const cleaned = text.replace(/(\d),(\d)/g, '$1.$2');
  const matches = cleaned.match(/-?\d+(?:\.\d+)?/g);
  if (!matches) return [];

  return matches.map((raw) => {
    const negative = raw.startsWith('-');
    const unsigned = negative ? raw.slice(1) : raw;
    const dotIdx = unsigned.indexOf('.');
    const hasDecimal = dotIdx >= 0;
    const intPart = hasDecimal ? unsigned.slice(0, dotIdx) || '0' : unsigned;
    const fracPart = hasDecimal ? unsigned.slice(dotIdx + 1) : '';
    return {
      raw,
      negative,
      intDigits: intPart.split('').map((c) => Number(c)),
      fracDigits: fracPart.split('').map((c) => Number(c)),
      hasDecimal,
    };
  });
}

function buildRodsForEntry(
  entry: ParsedNumberEntry,
  unitDotsMode: SorobanUnitDots,
  minRodsMode: SorobanMinRods,
): SorobanRod[] {
  const minRods = minRodsMode === 'auto' ? 0 : Math.max(0, parseInt(minRodsMode, 10) || 0);
  const totalCurrent = entry.intDigits.length + entry.fracDigits.length;
  const padLeftCount = Math.max(0, minRods - totalCurrent);
  const paddedInt = [...Array<number>(padLeftCount).fill(0), ...entry.intDigits];
  const intLen = paddedInt.length;

  const rods: SorobanRod[] = [];
  paddedInt.forEach((digit, idx) => {
    const powerFromRight = intLen - 1 - idx;
    const hasDot =
      unitDotsMode === 'auto'
        ? powerFromRight % 3 === 0
        : unitDotsMode === 'units_only'
          ? powerFromRight === 0
          : false;
    rods.push({ digit, hasDot, isDecimalPart: false });
  });

  entry.fracDigits.forEach((digit) => {
    rods.push({ digit, hasDot: false, isDecimalPart: true });
  });

  return rods;
}

function encodeRodText(rod: SorobanRod): string {
  const sky = rod.digit >= 5 ? '▼' : '△';
  const bar = rod.hasDot ? '•' : '|';
  const earthCount = rod.digit % 5;
  const earth = '▲'.repeat(earthCount) + '○'.repeat(4 - earthCount);
  return `${sky}${bar}${earth}`;
}

export function encodeSoroban(
  text: string,
  options: SorobanOptions = {},
): string {
  if (options.decode) return decodeSoroban(text);
  const unitDotsMode = options.sorobanUnitDots ?? 'auto';
  const minRodsMode = options.sorobanMinRods ?? 'auto';
  const entries = parseNumericTokens(text);
  if (entries.length === 0) return '';

  return entries
    .map((entry) => {
      const rods = buildRodsForEntry(entry, unitDotsMode, minRodsMode);
      const intCount = rods.filter((r) => !r.isDecimalPart).length;
      const intTokens = rods.slice(0, intCount).map(encodeRodText);
      const fracTokens = rods.slice(intCount).map(encodeRodText);
      const body =
        fracTokens.length > 0
          ? `${intTokens.join(' ')} . ${fracTokens.join(' ')}`
          : intTokens.join(' ');
      return entry.negative ? `-${body}` : body;
    })
    .join(' / ');
}

export function decodeSoroban(cipher: string): string {
  const trimmed = cipher.trim();
  if (!trimmed) return '';

  // 1. Support LaTeX `pgf-soroban` commands: \tige[<st>]{<nu>}{<val>}{<un>}
  if (/\\tige\b/.test(trimmed)) {
    const rods: Array<{ nu: number; val: number }> = [];
    const tigeRe = /\\tige(?:\[[^\]]*\])?\{(\d+)\}\{(\d)\}\{(\d)\}/g;
    let m: RegExpExecArray | null;
    while ((m = tigeRe.exec(trimmed)) !== null) {
      rods.push({ nu: Number(m[1]), val: Number(m[2]) });
    }
    if (rods.length > 0) {
      rods.sort((a, b) => a.nu - b.nu);
      return rods.map((r) => String(r.val)).join('');
    }
  }

  // 2. Support visual Soroban rod tokens (`▼|▲▲○○` / `△•▲○○○`)
  if (/[▼△]/.test(trimmed) && /[▲○]/.test(trimmed)) {
    const groups = trimmed.split(/\s*\/\s*|\n+/).filter(Boolean);
    const decodedGroups = groups.map((grp) => {
      let g = grp.trim();
      const neg = g.startsWith('-');
      if (neg) g = g.slice(1).trim();

      const parts = g.split(/\s+\.\s+/);
      const decodePart = (part: string) => {
        const rodRe = /([▼△])[|•]([▲○]{4})/g;
        let out = '';
        let rm: RegExpExecArray | null;
        while ((rm = rodRe.exec(part)) !== null) {
          const sky = rm[1] === '▼' ? 5 : 0;
          const earth = (rm[2].match(/▲/g) || []).length;
          out += String(sky + earth);
        }
        return out;
      };

      const intStr = decodePart(parts[0] || '');
      const fracStr = parts[1] ? decodePart(parts[1]) : '';
      const rawNum = fracStr ? `${intStr || '0'}.${fracStr}` : intStr;
      // Strip leading padding zeros if multiple digits unless all zeros
      const normalizedInt = (intStr || '').replace(/^0+(?=\d)/, '');
      const cleanNum = fracStr ? `${normalizedInt || '0'}.${fracStr}` : normalizedInt || rawNum;
      return neg ? `-${cleanNum}` : cleanNum;
    });
    return decodedGroups.filter(Boolean).join(' ');
  }

  // 3. Support `u+e` pairs (e.g. "5+2 0+4")
  if (/\b[05]\+[0-4]\b/.test(trimmed)) {
    return trimmed
      .split(/\s*\/\s*|\n+/)
      .map((grp) =>
        grp
          .trim()
          .split(/\s+/)
          .map((tok) => {
            if (tok === '.') return '.';
            const pm = tok.match(/^([05])\+([0-4])$/);
            return pm ? String(Number(pm[1]) + Number(pm[2])) : tok;
          })
          .join(''),
      )
      .join(' ');
  }

  // 4. Plain decimal numbers passthrough
  const nums = trimmed.match(/-?\d+(?:[.,]\d+)?/g);
  return nums ? nums.map((n) => n.replace(',', '.')).join(' ') : trimmed;
}

interface Palette {
  frameStroke: string;
  rodFill: string;
  beamFill: string;
  beamStroke: string;
  dotFill: string;
  beadActiveFill: string;
  beadInactiveFill: string;
  beadActiveStroke: string;
  beadInactiveStroke: string;
  beadRidgeStroke: string;
  textFill: string;
}

function resolvePalette(style: SorobanStyle, customTextColor?: string): Palette {
  if (style === 'bw') {
    return {
      frameStroke: '#18181B',
      rodFill: '#18181B',
      beamFill: '#FFFFFF',
      beamStroke: '#18181B',
      dotFill: '#18181B',
      beadActiveFill: '#FFFFFF',
      beadInactiveFill: '#FFFFFF',
      beadActiveStroke: '#18181B',
      beadInactiveStroke: '#18181B',
      beadRidgeStroke: '#52525B',
      textFill: customTextColor || '#18181B',
    };
  }
  if (style === 'active_highlight') {
    return {
      frameStroke: '#18181B',
      rodFill: '#78350F',
      beamFill: '#FFFFFF',
      beamStroke: '#18181B',
      dotFill: '#18181B',
      beadActiveFill: '#F59E0B',
      beadInactiveFill: '#F1F5F9',
      beadActiveStroke: '#78350F',
      beadInactiveStroke: '#64748B',
      beadRidgeStroke: '#78350F',
      textFill: customTextColor || 'currentColor',
    };
  }
  // Classic pgf-soroban colors: yellow beads (#FACC15), brown rod & outline (#78350F), black frame, white beam
  return {
    frameStroke: '#18181B',
    rodFill: '#78350F',
    beamFill: '#FFFFFF',
    beamStroke: '#18181B',
    dotFill: '#18181B',
    beadActiveFill: '#FACC15',
    beadInactiveFill: '#FACC15',
    beadActiveStroke: '#78350F',
    beadInactiveStroke: '#78350F',
    beadRidgeStroke: '#92400E',
    textFill: customTextColor || 'currentColor',
  };
}

function renderBeadSvg(
  cx: number,
  cy: number,
  fill: string,
  stroke: string,
  ridgeStroke: string,
): string {
  // Biconical hexagon matching pgf-soroban geometry (width ~18, height ~11.2)
  const rx = 9.2;
  const rxInner = 3.8;
  const ry = 5.5;
  const d = [
    `M${(cx - rx).toFixed(1)} ${cy.toFixed(1)}`,
    `L${(cx - rxInner).toFixed(1)} ${(cy - ry).toFixed(1)}`,
    `L${(cx + rxInner).toFixed(1)} ${(cy - ry).toFixed(1)}`,
    `L${(cx + rx).toFixed(1)} ${cy.toFixed(1)}`,
    `L${(cx + rxInner).toFixed(1)} ${(cy + ry).toFixed(1)}`,
    `L${(cx - rxInner).toFixed(1)} ${(cy + ry).toFixed(1)}`,
    'Z',
  ].join(' ');
  return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="1.3" stroke-linejoin="round"/>`;
}

function renderSingleAbacusSvg(
  rods: SorobanRod[],
  ox: number,
  oy: number,
  style: SorobanStyle,
  frame: SorobanFrame,
  showLabels: boolean,
  isNegative: boolean,
  palette: Palette,
): { svg: string; width: number; height: number } {
  const rodW = 22;
  const padX = 5;
  const frameStrokeW = 3;
  const abacusW = rods.length * rodW + padX * 2;

  // Vertical layout matching pgf-soroban (1 sky slot + 1 gap above beam; 4 earth slots + 1 gap below beam)
  const beadPitch = 11.4;
  const innerTop = oy + 4;
  const skyZoneH = beadPitch * 2 + 2; // 1 bead + 1 travel slot
  const beamY = innerTop + skyZoneH;
  const beamH = 6.5;
  const earthZoneTop = beamY + beamH;
  const earthZoneH = beadPitch * 5 + 2; // 4 beads + 1 travel slot
  const innerBottom = earthZoneTop + earthZoneH;
  const abacusH = innerBottom - oy + 4;

  const parts: string[] = [];

  const leftOffset = isNegative ? 12 : 0;
  const x0 = ox + leftOffset;

  if (isNegative) {
    parts.push(
      `<text x="${(x0 - 7).toFixed(1)}" y="${(beamY + beamH / 2 + 4).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" font-family="ui-monospace,monospace" fill="${palette.textFill}">−</text>`,
    );
  }

  // Light inner paper backing so beads remain crisp on dark or colored UI surfaces
  parts.push(
    `<rect x="${x0}" y="${oy}" width="${abacusW}" height="${abacusH}" rx="${frame === 'cadre' ? 4 : 0}" fill="#FFFFFF"/>`,
  );

  // Draw vertical rods first (behind beads and central beam)
  rods.forEach((_, idx) => {
    const rx = x0 + padX + idx * rodW + rodW / 2;
    parts.push(
      `<rect x="${(rx - 1.6).toFixed(1)}" y="${(oy + 2).toFixed(1)}" width="3.2" height="${(abacusH - 4).toFixed(1)}" fill="${palette.rodFill}"/>`,
    );
  });

  // Draw central separation beam (white bar with black top/bottom borders)
  parts.push(
    `<rect x="${x0}" y="${beamY.toFixed(1)}" width="${abacusW}" height="${beamH}" fill="${palette.beamFill}"/>`,
    `<line x1="${x0}" y1="${beamY.toFixed(1)}" x2="${x0 + abacusW}" y2="${beamY.toFixed(1)}" stroke="${palette.beamStroke}" stroke-width="1.8"/>`,
    `<line x1="${x0}" y1="${(beamY + beamH).toFixed(1)}" x2="${x0 + abacusW}" y2="${(beamY + beamH).toFixed(1)}" stroke="${palette.beamStroke}" stroke-width="1.8"/>`,
  );

  // Draw decimal marker tick if fractional digits exist
  const firstFracIdx = rods.findIndex((r) => r.isDecimalPart);
  if (firstFracIdx > 0) {
    const sepX = x0 + padX + firstFracIdx * rodW;
    parts.push(
      `<line x1="${sepX.toFixed(1)}" y1="${beamY.toFixed(1)}" x2="${sepX.toFixed(1)}" y2="${(beamY + beamH).toFixed(1)}" stroke="${palette.dotFill}" stroke-width="1.8"/>`,
    );
  }

  // Draw beads & unit dots per rod
  rods.forEach((rod, idx) => {
    const cx = x0 + padX + idx * rodW + rodW / 2;
    const skyActive = rod.digit >= 5;
    const earthActiveCount = rod.digit % 5;

    // Unit dot on central beam
    if (rod.hasDot) {
      parts.push(
        `<circle cx="${cx.toFixed(1)}" cy="${(beamY + beamH / 2).toFixed(1)}" r="2.1" fill="${palette.dotFill}"/>`,
      );
    }

    // Upper heaven bead (5)
    const skyCy = skyActive
      ? beamY - beadPitch / 2 - 0.8
      : innerTop + beadPitch / 2 + 0.8;
    parts.push(
      renderBeadSvg(
        cx,
        skyCy,
        skyActive ? palette.beadActiveFill : palette.beadInactiveFill,
        skyActive ? palette.beadActiveStroke : palette.beadInactiveStroke,
        palette.beadRidgeStroke,
      ),
    );

    // Lower 4 earth beads (1 each)
    for (let b = 0; b < 4; b++) {
      const isBeadActive = b < earthActiveCount;
      const slotIndex = isBeadActive ? b : b + 1;
      const earthCy = earthZoneTop + 1 + slotIndex * beadPitch + beadPitch / 2;
      parts.push(
        renderBeadSvg(
          cx,
          earthCy,
          isBeadActive ? palette.beadActiveFill : palette.beadInactiveFill,
          isBeadActive ? palette.beadActiveStroke : palette.beadInactiveStroke,
          palette.beadRidgeStroke,
        ),
      );
    }

    if (showLabels) {
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${(oy + abacusH + 13).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="ui-monospace,monospace" fill="${palette.textFill}">${rod.digit}</text>`,
      );
    }
  });

  // Outer frame or top/bottom bars
  if (frame === 'cadre') {
    parts.push(
      `<rect x="${(x0 + frameStrokeW / 2).toFixed(1)}" y="${(oy + frameStrokeW / 2).toFixed(1)}" width="${(abacusW - frameStrokeW).toFixed(1)}" height="${(abacusH - frameStrokeW).toFixed(1)}" rx="3.5" fill="none" stroke="${palette.frameStroke}" stroke-width="${frameStrokeW}"/>`,
    );
  } else {
    parts.push(
      `<line x1="${x0}" y1="${(oy + 1.5).toFixed(1)}" x2="${x0 + abacusW}" y2="${(oy + 1.5).toFixed(1)}" stroke="${palette.frameStroke}" stroke-width="${frameStrokeW}" stroke-linecap="square"/>`,
      `<line x1="${x0}" y1="${(oy + abacusH - 1.5).toFixed(1)}" x2="${x0 + abacusW}" y2="${(oy + abacusH - 1.5).toFixed(1)}" stroke="${palette.frameStroke}" stroke-width="${frameStrokeW}" stroke-linecap="square"/>`,
    );
  }

  return {
    svg: parts.join(''),
    width: leftOffset + abacusW,
    height: abacusH + (showLabels ? 17 : 0),
  };
}

export function renderSorobanSVG(
  text: string,
  options: SorobanOptions = {},
): string {
  const style: SorobanStyle = options.sorobanStyle ?? 'classic';
  const frame: SorobanFrame = options.sorobanFrame ?? 'cadre';
  const unitDots: SorobanUnitDots = options.sorobanUnitDots ?? 'auto';
  const minRods: SorobanMinRods = options.sorobanMinRods ?? 'auto';
  const showLabels = Boolean(options.showLabels ?? options.showSvgLabels);
  const palette = resolvePalette(style, options.strokeColor);

  // If input is encoded visual tokens (`▼|▲▲○○`), decode first to extract numbers
  const effectiveSource =
    /[▼△]/.test(text) && /[▲○]/.test(text) ? decodeSoroban(text) : text;

  const entries = parseNumericTokens(effectiveSource);
  if (entries.length === 0) {
    // Empty/zero fallback single-rod soroban showing 0
    const single = renderSingleAbacusSvg(
      [{ digit: 0, hasDot: unitDots !== 'none', isDecimalPart: false }],
      4,
      4,
      style,
      frame,
      showLabels,
      false,
      palette,
    );
    const w = Math.ceil(single.width + 8);
    const h = Math.ceil(single.height + 8);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="inline-block overflow-visible" role="img" aria-label="Boulier Soroban">${single.svg}</svg>`;
  }

  const gapX = 14;
  const gapY = 12;
  const maxPerRow = 4;
  const parts: string[] = [];
  let cursorX = 4;
  let cursorY = 4;
  let rowMaxH = 0;
  let totalW = 0;
  let totalH = 0;

  entries.forEach((entry, idx) => {
    if (idx > 0 && idx % maxPerRow === 0) {
      cursorX = 4;
      cursorY += rowMaxH + gapY;
      rowMaxH = 0;
    }
    const rods = buildRodsForEntry(entry, unitDots, minRods);
    const rendered = renderSingleAbacusSvg(
      rods,
      cursorX,
      cursorY,
      style,
      frame,
      showLabels,
      entry.negative,
      palette,
    );
    parts.push(rendered.svg);
    cursorX += rendered.width + gapX;
    rowMaxH = Math.max(rowMaxH, rendered.height);
    totalW = Math.max(totalW, cursorX - gapX + 4);
    totalH = Math.max(totalH, cursorY + rowMaxH + 4);
  });

  const finalW = Math.ceil(Math.max(40, totalW));
  const finalH = Math.ceil(Math.max(96, totalH));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${finalW} ${finalH}" width="${finalW}" height="${finalH}" class="inline-block overflow-visible" role="img" aria-label="Boulier japonais Soroban">${parts.join('')}</svg>`;
}

export function getAnnexeData(opts?: SorobanOptions & { helpLevel?: 'all' | 'schemas' | 'half' }) {
  const style = opts?.sorobanStyle ?? 'classic';
  const digits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const examples = ['10', '25', '42', '321.45'];

  return {
    title: 'Soroban (Boulier japonais 1:4)',
    subtitle: 'Numération quinaire-unaire par colonne · géométrie pgf-soroban',
    explanation:
      'Chaque colonne porte 1 bille supérieure (Ciel = 5) et 4 billes inférieures (Terre = 1 chacune). Une bille est active lorsqu’elle touche la barre centrale blanche. Le point noir sur la barre indique le rang des unités (et des milliers, millions… tous les 3 rangs).',
    digitsSvgItems: digits.map((d) => ({
      key: d,
      svg: renderSorobanSVG(d, {
        sorobanStyle: style,
        sorobanFrame: 'barres',
        sorobanUnitDots: 'units_only',
        sorobanMinRods: 'auto',
        showLabels: false,
      }),
    })),
    svgItems: examples.map((ex) => ({
      key: ex,
      svg: renderSorobanSVG(ex, {
        sorobanStyle: style,
        sorobanFrame: 'cadre',
        sorobanUnitDots: 'auto',
        sorobanMinRods: 'auto',
        showLabels: true,
      }),
    })),
    extraGroups: [
      {
        label: 'Lecture rapide d’une tige',
        pairs: [
          { key: '0 à 4', value: 'Bille du haut relevée (0) + 0 à 4 billes du bas montées', valueClass: 'font-ui-clean' },
          { key: '5 à 9', value: 'Bille du haut abaissée (5) + 0 à 4 billes du bas montées', valueClass: 'font-ui-clean' },
          { key: 'Notation texte', value: '▼ = ciel actif (+5), △ = ciel repos, ▲ = terre active (+1), ○ = terre repos, • = point unité', valueClass: 'font-mono' },
          { key: 'Syntaxe pgf-soroban', value: 'Décodage direct compatible avec \\tige{nu}{val}{un}', valueClass: 'font-mono' },
        ],
      },
    ],
  };
}

export default {
  id: 'soroban_boulier',
  name: 'Soroban (Boulier japonais)',
  capability: 'numeric' as const,
  settings: SOROBAN_BOULIER_SETTINGS,
  transform: (text: string, opts?: ModuleSettingsValues & { decode?: boolean }) =>
    opts?.decode
      ? decodeSoroban(text)
      : encodeSoroban(text, opts as SorobanOptions),
  encode: (text: string, opts?: ModuleSettingsValues) =>
    encodeSoroban(text, opts as SorobanOptions),
  decode: (text: string) => decodeSoroban(text),
  renderSvg: (text: string, opts?: ModuleSettingsValues) =>
    renderSorobanSVG(text, opts as SorobanOptions),
  getAnnexeData,
};
