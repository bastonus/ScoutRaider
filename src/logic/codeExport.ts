import {
  CIRTH_FONT_CLASS_MAP,
  encodeCipherStack,
  encodeHybridSegments,
  getDiscoveredManifest,
  getSemaphoreFontClass,
  getTengwarFontCssClass,
  MODULE_INFO_MAP,
  renderCartouchePreview,
  renderModuleSvg,
  resolvePluginFontClass,
  splitOversizedWordSvgChunks,
  type CipherStackStepInput,
  type EncodeOptions,
} from './ModuleEngine';
import {
  getInlineFontCssForFamilies,
  getRegisteredFontClassCss,
} from './moduleFontLoader';
import type { CarnetBlock } from './carnetTypes';
import type { AnnexeDefinition } from './annexeRegistry';

export type ExportFormat = 'svg' | 'png';
export type ExportAspectPreset = 'auto' | '1:1' | '4:3' | '16:9' | '3:4' | '3:1' | 'custom';
export type ExportAlign = 'left' | 'center' | 'right';
export type ExportFitMode = 'contain' | 'stretch' | 'natural';

export interface CipherExportItem {
  moduleId: string;
  complementModuleId?: string;
  clearText: string;
  encodeOpts: EncodeOptions;
}

export type CodeExportTarget =
  | {
      kind: 'cipher';
      title: string;
      filenameBase: string;
      moduleId: string;
      complementModuleId?: string;
      clearText: string;
      encodeOpts: EncodeOptions;
      markdownSource?: string;
    }
  | {
      kind: 'svg';
      title: string;
      filenameBase: string;
      svg: string;
      markdownSource?: string;
    }
  | {
      kind: 'image';
      title: string;
      filenameBase: string;
      imageDataUrl: string;
      width: number;
      height: number;
      markdownSource?: string;
    }
  | {
      kind: 'multi';
      title: string;
      filenameBase: string;
      items: CipherExportItem[];
      markdownSource?: string;
    };

export interface CodeExportConfig {
  format: ExportFormat;
  bgColor: string;
  fgColor: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  aspectPreset: ExportAspectPreset;
  customWidth: number;
  customHeight: number;
  fitMode: ExportFitMode;
  align: ExportAlign;
  paddingX: number;
  paddingY: number;
  itemGap: number;
  lineGap: number;
  scale: number;
  wrapWidthRatio: number;
  pngScale: 1 | 2 | 3 | 4;
  showLabels: boolean;
}

export const DEFAULT_EXPORT_CONFIG: CodeExportConfig = {
  format: 'png',
  bgColor: '#FFFFFF',
  fgColor: '#09090B',
  borderColor: '#E2E8F0',
  borderWidth: 0,
  borderRadius: 12,
  aspectPreset: 'auto',
  customWidth: 800,
  customHeight: 500,
  fitMode: 'contain',
  align: 'center',
  paddingX: 32,
  paddingY: 28,
  itemGap: 10,
  lineGap: 14,
  scale: 1.4,
  wrapWidthRatio: 1,
  pngScale: 2,
  showLabels: false,
};

export const ASPECT_RATIO_VALUES: Record<Exclude<ExportAspectPreset, 'auto' | 'custom'>, number> = {
  '1:1': 1,
  '4:3': 4 / 3,
  '16:9': 16 / 9,
  '3:4': 3 / 4,
  '3:1': 3,
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderCartoucheExportSvg(
  block: Extract<CarnetBlock, { type: 'map_overview' }>,
): string {
  const cartouche = renderCartouchePreview(block.title, {
    show_north_arrow: block.showNorthArrow,
    show_scale: block.showScale,
    emergency_contacts: block.emergencyContacts,
  });
  const width = 680;
  const height = 112;
  const contacts = `Urgences : ${cartouche.emergency_box.join(' · ')}`;
  const northSvg = cartouche.has_north_arrow
    ? `<g transform="translate(532, 24)">
        <text x="14" y="14" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="currentColor">N</text>
        <line x1="14" y1="22" x2="14" y2="54" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        <polyline points="8,30 14,21 20,30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </g>`
    : '';
  const scaleSvg = cartouche.has_scale
    ? `<g transform="translate(572, 40)">
        <rect x="0" y="0" width="84" height="6" fill="none" stroke="currentColor" stroke-width="1.2"/>
        <rect x="0" y="0" width="42" height="6" fill="currentColor"/>
        <text x="42" y="22" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="currentColor" opacity="0.82">0 — 500 m</text>
      </g>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="10" fill="none" stroke="currentColor" stroke-opacity="0.24" stroke-width="1.4"/>
    <text x="20" y="34" font-size="15" font-weight="700" font-family="var(--font-ui)" fill="currentColor">${escapeXml(cartouche.title)}</text>
    <text x="20" y="56" font-size="12.5" font-family="var(--font-ui)" fill="currentColor" opacity="0.78">${escapeXml(block.zoneNote || '')}</text>
    <text x="20" y="84" font-size="12" font-family="var(--font-mono)" fill="currentColor" opacity="0.92">${escapeXml(contacts)}</text>
    ${northSvg}
    ${scaleSvg}
  </svg>`;
}

function wrapPlainWords(text: string, maxChars: number): string[] {
  const out: string[] = [];
  for (const rawLine of text.split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      out.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let cur = '';
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (cur && next.length > maxChars) {
        out.push(cur);
        cur = w;
      } else {
        cur = next;
      }
    }
    if (cur) out.push(cur);
  }
  return out.length > 0 ? out : ['(Bloc vide)'];
}

// Le rendu SVG d'un bloc texte est pur : on le mémorise pour éviter de le
// reconstruire à chaque survol/sélection d'un long pavé.
const markdownSvgCache = new Map<string, string>();
const MARKDOWN_SVG_CACHE_LIMIT = 12;

export function renderMarkdownExportSvg(content: string, title?: string): string {
  const cacheKey = `${title ?? ''}\u0000${content}`;
  const cached = markdownSvgCache.get(cacheKey);
  if (cached !== undefined) {
    markdownSvgCache.delete(cacheKey);
    markdownSvgCache.set(cacheKey, cached);
    return cached;
  }

  const cleaned = content
    .replace(/```[^\n`]*\n([\s\S]*?)```/g, '$1')
    .replace(/\[([a-z0-9_]+)(?:\s+[^\]]*)?\]([\s\S]*?)\[\/\1\]/gi, '$2')
    .replace(/<([a-z0-9_]+)(?:\s+[^>]*)?>([\s\S]*?)<\/\1>/gi, '$2')
    .replace(/[*_`~]/g, '')
    .trim();

  const rawLines = cleaned ? cleaned.split('\n') : [title || '(Bloc texte vide)'];
  const parsedLines: Array<{ text: string; isHeading: boolean; isQuote: boolean }> = [];

  for (const raw of rawLines) {
    const hMatch = raw.match(/^#{1,3}\s+(.*)$/);
    const qMatch = raw.match(/^>\s*(.*)$/);
    const bMatch = raw.match(/^[-*+]\s+(.*)$/);
    const isHeading = Boolean(hMatch);
    const isQuote = Boolean(qMatch);
    const body = hMatch ? hMatch[1] : qMatch ? qMatch[1] : bMatch ? `• ${bMatch[1]}` : raw;
    const wrapped = wrapPlainWords(body, isHeading ? 46 : 64);
    for (const w of wrapped) {
      parsedLines.push({ text: w, isHeading, isQuote });
    }
  }

  const width = 620;
  let y = 26;
  const nodes: string[] = [];

  if (title && !parsedLines[0]?.isHeading) {
    nodes.push(
      `<text x="16" y="${y}" font-size="14" font-weight="700" font-family="var(--font-ui), sans-serif" fill="currentColor" opacity="0.82">${escapeXml(title)}</text>`,
    );
    y += 24;
  }

  for (const ln of parsedLines) {
    if (!ln.text) {
      y += 10;
      continue;
    }
    const fontSize = ln.isHeading ? 18 : 14;
    const weight = ln.isHeading ? 700 : 400;
    const x = ln.isQuote ? 28 : 16;
    if (ln.isQuote) {
      nodes.push(
        `<line x1="16" y1="${y - 11}" x2="16" y2="${y + 3}" stroke="currentColor" stroke-opacity="0.35" stroke-width="2.5" stroke-linecap="round"/>`,
      );
    }
    nodes.push(
      `<text x="${x}" y="${y}" font-size="${fontSize}" font-weight="${weight}" font-family="var(--font-ui), sans-serif" fill="currentColor">${escapeXml(ln.text)}</text>`,
    );
    y += ln.isHeading ? 26 : 22;
  }

  const height = Math.max(64, y + 10);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${nodes.join('')}</svg>`;
  markdownSvgCache.set(cacheKey, svg);
  if (markdownSvgCache.size > MARKDOWN_SVG_CACHE_LIMIT) {
    const oldest = markdownSvgCache.keys().next().value;
    if (oldest !== undefined) markdownSvgCache.delete(oldest);
  }
  return svg;
}

export function renderPlannedStubExportSvg(
  block: Extract<CarnetBlock, { type: 'planned_stub' }>,
): string {
  const width = 560;
  const lines = wrapPlainWords(block.notes || block.sampleInput || 'Gabarit préparatoire', 56);
  const height = Math.max(96, 68 + lines.length * 20);
  const lineNodes = lines.map(
    (ln, i) =>
      `<text x="18" y="${64 + i * 20}" font-size="12.5" font-family="var(--font-mono), monospace" fill="currentColor" opacity="0.82">${escapeXml(ln)}</text>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="10" fill="none" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.2" stroke-dasharray="5 4"/>
    <text x="18" y="32" font-size="15" font-weight="700" font-family="var(--font-ui), sans-serif" fill="currentColor">${escapeXml(block.title)}</text>
    ${lineNodes.join('')}
  </svg>`;
}

export function renderAnnexeExportSvg(
  def: AnnexeDefinition,
  accentColor?: string,
): string {
  const width = 680;
  const padX = 20;
  let y = 26;
  const nodes: string[] = [];
  const accent = accentColor && accentColor !== 'currentColor' ? accentColor : 'currentColor';

  nodes.push(
    `<text x="${padX}" y="${y}" font-size="17" font-weight="700" font-family="var(--font-ui), sans-serif" fill="currentColor">${escapeXml(def.title)}</text>`,
  );
  y += 20;

  if (def.subtitle) {
    nodes.push(
      `<text x="${padX}" y="${y}" font-size="11.5" font-family="var(--font-ui), sans-serif" fill="currentColor" opacity="0.72">${escapeXml(def.subtitle)}</text>`,
    );
    y += 18;
  }

  y += 8;

  if (def.explanation) {
    const expLines = wrapPlainWords(def.explanation, 82);
    for (const ln of expLines) {
      nodes.push(
        `<text x="${padX}" y="${y}" font-size="11.5" font-family="var(--font-ui), sans-serif" fill="currentColor" opacity="0.82">${escapeXml(ln)}</text>`,
      );
      y += 16;
    }
    y += 10;
  }

  if (def.svgItems && def.svgItems.length > 0) {
    const cols = 8;
    const cellW = Math.floor((width - padX * 2) / cols);
    const cellH = 62;
    def.svgItems.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = padX + col * cellW;
      const cy = y + row * cellH;
      const chunk = parseSvgChunk(item.svg);
      const targetSize = 32;
      const scale = Math.min(targetSize / chunk.width, targetSize / chunk.height);
      const drawW = chunk.width * scale;
      const drawH = chunk.height * scale;
      const gx = cx + (cellW - drawW) / 2;
      const gy = cy + (36 - drawH) / 2;
      nodes.push(
        `<svg x="${gx.toFixed(1)}" y="${gy.toFixed(1)}" width="${drawW.toFixed(1)}" height="${drawH.toFixed(1)}" viewBox="${chunk.viewBoxX} ${chunk.viewBoxY} ${chunk.viewBoxW} ${chunk.viewBoxH}">${chunk.inner}</svg>`,
      );
      nodes.push(
        `<text x="${(cx + cellW / 2).toFixed(1)}" y="${cy + 50}" text-anchor="middle" font-size="10.5" font-weight="600" font-family="var(--font-mono), monospace" fill="currentColor" opacity="0.78">${escapeXml(item.key.slice(0, 11))}</text>`,
      );
    });
    const rows = Math.ceil(def.svgItems.length / cols);
    y += rows * cellH + 10;
  } else if (def.diagramSvg) {
    const chunk = parseSvgChunk(def.diagramSvg);
    const scale = Math.min((width - padX * 2) / chunk.width, 540 / chunk.height, 1.35);
    const drawW = chunk.width * scale;
    const drawH = chunk.height * scale;
    nodes.push(
      `<svg x="${padX}" y="${y}" width="${drawW.toFixed(1)}" height="${drawH.toFixed(1)}" viewBox="${chunk.viewBoxX} ${chunk.viewBoxY} ${chunk.viewBoxW} ${chunk.viewBoxH}">${chunk.inner}</svg>`,
    );
    y += drawH + 16;
  } else if (def.diagramSvgs && def.diagramSvgs.length > 0) {
    let curX = padX;
    let rowMaxH = 0;
    for (const fig of def.diagramSvgs) {
      const chunk = parseSvgChunk(fig.svg);
      const scale = Math.min(200 / chunk.width, 230 / chunk.height, 1.15);
      const drawW = chunk.width * scale;
      const drawH = chunk.height * scale;
      if (curX > padX && curX + drawW > width - padX) {
        curX = padX;
        y += rowMaxH + 14;
        rowMaxH = 0;
      }
      nodes.push(
        `<svg x="${curX.toFixed(1)}" y="${y}" width="${drawW.toFixed(1)}" height="${drawH.toFixed(1)}" viewBox="${chunk.viewBoxX} ${chunk.viewBoxY} ${chunk.viewBoxW} ${chunk.viewBoxH}">${chunk.inner}</svg>`,
      );
      curX += drawW + 16;
      if (drawH > rowMaxH) rowMaxH = drawH;
    }
    y += rowMaxH + 16;
  } else if (def.pairs && def.pairs.length > 0) {
    const cols = 4;
    const cellW = Math.floor((width - padX * 2) / cols);
    const rowH = 22;
    def.pairs.forEach((p, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const px = padX + col * cellW;
      const py = y + row * rowH + 14;
      nodes.push(
        `<text x="${px}" y="${py}" font-size="11.5" font-weight="700" font-family="var(--font-mono), monospace" fill="${escapeXml(accent)}">${escapeXml(p.key)}</text>`,
      );
      nodes.push(
        `<text x="${px + 36}" y="${py}" font-size="11.5" font-family="var(--font-mono), monospace" fill="currentColor">${escapeXml(p.value.slice(0, 18))}</text>`,
      );
    });
    y += Math.ceil(def.pairs.length / cols) * rowH + 12;
  }

  if (def.notes && def.notes.length > 0) {
    for (const note of def.notes) {
      for (const ln of wrapPlainWords(note, 82)) {
        nodes.push(
          `<text x="${padX}" y="${y}" font-size="11" font-family="var(--font-ui), sans-serif" fill="currentColor" opacity="0.72">${escapeXml(ln)}</text>`,
        );
        y += 15;
      }
    }
  }

  const height = Math.max(120, y + 14);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${nodes.join('')}</svg>`;
}

interface ParsedSvgChunk {
  width: number;
  height: number;
  viewBoxX: number;
  viewBoxY: number;
  viewBoxW: number;
  viewBoxH: number;
  inner: string;
}

function parseSvgChunk(svg: string): ParsedSvgChunk {
  const openTagMatch = svg.match(/^<svg\b([^>]*)>/i);
  const attrs = openTagMatch?.[1] ?? '';
  const wMatch = attrs.match(/\bwidth="([0-9.]+)"/i);
  const hMatch = attrs.match(/\bheight="([0-9.]+)"/i);
  const vbMatch = attrs.match(
    /\bviewBox="([0-9.-]+)[,\s]+([0-9.-]+)[,\s]+([0-9.]+)[,\s]+([0-9.]+)"/i,
  );
  const vbX = vbMatch ? Number(vbMatch[1]) : 0;
  const vbY = vbMatch ? Number(vbMatch[2]) : 0;
  const vbW = vbMatch ? Number(vbMatch[3]) : wMatch ? Number(wMatch[1]) : 120;
  const vbH = vbMatch ? Number(vbMatch[4]) : hMatch ? Number(hMatch[1]) : 40;
  const width = wMatch ? Number(wMatch[1]) : vbW;
  const height = hMatch ? Number(hMatch[1]) : vbH;
  const inner = svg.replace(/^<svg[^>]*>/i, '').replace(/<\/svg>\s*$/i, '');

  return {
    width: Number.isFinite(width) && width > 0 ? width : 120,
    height: Number.isFinite(height) && height > 0 ? height : 40,
    viewBoxX: Number.isFinite(vbX) ? vbX : 0,
    viewBoxY: Number.isFinite(vbY) ? vbY : 0,
    viewBoxW: Number.isFinite(vbW) && vbW > 0 ? vbW : 120,
    viewBoxH: Number.isFinite(vbH) && vbH > 0 ? vbH : 40,
    inner,
  };
}

function resolveCssColorsAndFonts(svgFragment: string, fgColor: string, bgColor: string): string {
  const safeBg = bgColor === 'transparent' ? '#FFFFFF' : bgColor;
  return svgFragment
    .replace(/\bcurrentColor\b/gi, fgColor)
    .replace(/var\(--text-primary(?:\s*,\s*[^)]+)?\)/gi, fgColor)
    .replace(/var\(--text-main(?:\s*,\s*[^)]+)?\)/gi, fgColor)
    .replace(/var\(--text-bright(?:\s*,\s*[^)]+)?\)/gi, fgColor)
    .replace(/var\(--text-default(?:\s*,\s*[^)]+)?\)/gi, fgColor)
    .replace(/var\(--text-secondary(?:\s*,\s*[^)]+)?\)/gi, fgColor)
    .replace(/var\(--text-dim(?:\s*,\s*[^)]+)?\)/gi, fgColor)
    .replace(/var\(--bg-surface(?:\s*,\s*[^)]+)?\)/gi, safeBg)
    .replace(/var\(--bg-panel(?:\s*,\s*[^)]+)?\)/gi, safeBg)
    .replace(/var\(--bg-dark(?:\s*,\s*[^)]+)?\)/gi, safeBg)
    .replace(/var\(--border-subtle(?:\s*,\s*[^)]+)?\)/gi, fgColor)
    .replace(/var\(--border-strong(?:\s*,\s*[^)]+)?\)/gi, fgColor)
    .replace(/var\(--accent-hover(?:\s*,\s*([^)]+))?\)/gi, (_m, fb) => fb?.trim() || '#2F7D4F')
    .replace(/var\(--accent-primary(?:\s*,\s*([^)]+))?\)/gi, (_m, fb) => fb?.trim() || '#2F7D4F')
    .replace(/var\(--font-mono(?:\s*,\s*[^)]+)?\)/gi, "'JetBrains Mono', ui-monospace, monospace")
    .replace(/var\(--font-ui(?:\s*,\s*[^)]+)?\)/gi, "'Adwaita Sans', Cantarell, system-ui, sans-serif")
    .replace(/var\(--font-serif(?:\s*,\s*[^)]+)?\)/gi, "'Adwaita Sans', Cantarell, system-ui, sans-serif");
}

interface FontStyleSpec {
  fontFamily: string;
  primaryFamily?: string;
  fontSizePx: number;
  letterSpacingEm: number;
  lineHeight: number;
  fontWeight: string | number;
  fontStyle: string;
}

const STATIC_FONT_SPECS: Record<string, Partial<FontStyleSpec>> = {
  'font-mono': { fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSizePx: 16, letterSpacingEm: 0.02, lineHeight: 1.45 },
  'font-ui-clean': { fontFamily: "'Adwaita Sans', Cantarell, system-ui, sans-serif", fontSizePx: 16, letterSpacingEm: 0.01, lineHeight: 1.45 },
  'font-editorial': { fontFamily: "'Adwaita Sans', Cantarell, system-ui, sans-serif", fontSizePx: 17, letterSpacingEm: 0.01, lineHeight: 1.5 },
  'font-morse': { fontFamily: "'Morse', 'JetBrains Mono', monospace", primaryFamily: 'Morse', fontSizePx: 22, letterSpacingEm: 0.1, lineHeight: 1.35 },
  'font-templier': { fontFamily: "'TemplarsCipherPlus', 'Adwaita Sans', Cantarell, system-ui, sans-serif", primaryFamily: 'TemplarsCipherPlus', fontSizePx: 24, letterSpacingEm: 0.08, lineHeight: 1.35 },
  'font-maritime': { fontFamily: "'Maritime', 'JetBrains Mono', monospace", primaryFamily: 'Maritime', fontSizePx: 24, letterSpacingEm: 0.08, lineHeight: 1.35 },
  'font-cistercien': { fontFamily: "'FRBCistercian', monospace", primaryFamily: 'FRBCistercian', fontSizePx: 24, letterSpacingEm: 0.14, lineHeight: 1.25 },
  'font-maya': { fontFamily: "'Noto Sans Mayan Numerals', sans-serif", primaryFamily: 'Noto Sans Mayan Numerals', fontSizePx: 24, letterSpacingEm: 0.1, lineHeight: 1.25 },
  'font-wizpen': { fontFamily: "'Wizpen', 'TemplarsCipherPlus', serif", primaryFamily: 'Wizpen', fontSizePx: 25, letterSpacingEm: 0, lineHeight: 1.15 },
  'font-wizpen-expanded': { fontFamily: "'Wizpen', 'TemplarsCipherPlus', serif", primaryFamily: 'Wizpen', fontSizePx: 25, letterSpacingEm: 0.16, lineHeight: 1.45 },
  'font-pigpen': { fontFamily: "'Wizpen', 'TemplarsCipherPlus', serif", primaryFamily: 'Wizpen', fontSizePx: 25, letterSpacingEm: 0.12, lineHeight: 1.45 },
  'font-pigpen-masonic': { fontFamily: "'MasonicCipher', monospace", primaryFamily: 'MasonicCipher', fontSizePx: 25, letterSpacingEm: 0.08, lineHeight: 1.45 },
  'font-runes': { fontFamily: "'Noto Sans Runic', 'BabelStone Runic', sans-serif", primaryFamily: 'Noto Sans Runic', fontSizePx: 23, letterSpacingEm: 0.08, lineHeight: 1.45 },
  'font-runes-noto': { fontFamily: "'Noto Sans Runic', 'BabelStone Runic', sans-serif", primaryFamily: 'Noto Sans Runic', fontSizePx: 23, letterSpacingEm: 0.08, lineHeight: 1.45 },
  'font-runes-babelstone': { fontFamily: "'BabelStone Runic', 'Noto Sans Runic', serif", primaryFamily: 'BabelStone Runic', fontSizePx: 24, letterSpacingEm: 0.08, lineHeight: 1.45 },
  'font-runes-alt': { fontFamily: "'RunicAlt', sans-serif", primaryFamily: 'RunicAlt', fontSizePx: 24, letterSpacingEm: 0.05, lineHeight: 1.45 },
  'font-ogham': { fontFamily: "'Noto Sans Ogham', sans-serif", primaryFamily: 'Noto Sans Ogham', fontSizePx: 23, letterSpacingEm: 0.06, lineHeight: 1.45 },
  'font-braille-symbols2': { fontFamily: "'Noto Sans Symbols 2', monospace", primaryFamily: 'Noto Sans Symbols 2', fontSizePx: 24, letterSpacingEm: 0.08, lineHeight: 1.4 },
  'font-tengwar-artano': { fontFamily: "'Tengwar Artano', serif", primaryFamily: 'Tengwar Artano', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.9 },
  'font-tengwar-alcarin': { fontFamily: "'Alcarin Tengwar', serif", primaryFamily: 'Alcarin Tengwar', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.8 },
  'font-tengwar-annatar-csur': { fontFamily: "'Tengwar Annatar CSUR', serif", primaryFamily: 'Tengwar Annatar CSUR', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.85 },
  'font-tengwar-annatar': { fontFamily: "'Tengwar Annatar', serif", primaryFamily: 'Tengwar Annatar', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.85 },
  'font-tengwar-annatar-italic': { fontFamily: "'Tengwar Annatar Italic', serif", primaryFamily: 'Tengwar Annatar Italic', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.9 },
  'font-tengwar-eldamar': { fontFamily: "'Tengwar Eldamar CSUR', serif", primaryFamily: 'Tengwar Eldamar CSUR', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.8 },
  'font-tengwar-formal': { fontFamily: "'Tengwar Formal CSUR', serif", primaryFamily: 'Tengwar Formal CSUR', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.8 },
  'font-tengwar-freemono': { fontFamily: "'Tengwar Free Mono', monospace", primaryFamily: 'Tengwar Free Mono', fontSizePx: 25, letterSpacingEm: 0.02, lineHeight: 1.75 },
  'font-tengwar-miriel': { fontFamily: "'Tengwar Miriel', serif", primaryFamily: 'Tengwar Miriel', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.8 },
  'font-tengwar-hanno': { fontFamily: "'Tengwar Hanno', serif", primaryFamily: 'Tengwar Hanno', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.8 },
  'font-tengwar-racina': { fontFamily: "'Tengwar Racina', serif", primaryFamily: 'Tengwar Racina', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.8 },
  'font-tengwar-telcontar': { fontFamily: "'Tengwar Telcontar', serif", primaryFamily: 'Tengwar Telcontar', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.8 },
  'font-tengwar-parmaite': { fontFamily: "'Tengwar Parmaite', serif", primaryFamily: 'Tengwar Parmaite', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.8 },
  'font-tengwar-noldor': { fontFamily: "'Tengwar Noldor', serif", primaryFamily: 'Tengwar Noldor', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.8 },
  'font-tengwar-quenya': { fontFamily: "'Tengwar Quenya', serif", primaryFamily: 'Tengwar Quenya', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.8 },
  'font-tengwar-sindarin': { fontFamily: "'Tengwar Sindarin', serif", primaryFamily: 'Tengwar Sindarin', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.85 },
  'font-tengwar-gothika': { fontFamily: "'Tengwar Gothika', serif", primaryFamily: 'Tengwar Gothika', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.8 },
  'font-tengwar-caslin': { fontFamily: "'Tengwar Elfic Caslin', serif", primaryFamily: 'Tengwar Elfic Caslin', fontSizePx: 26, letterSpacingEm: 0.02, lineHeight: 1.8 },
  'font-tengwar-constructium': { fontFamily: "'Constructium', monospace", primaryFamily: 'Constructium', fontSizePx: 25, letterSpacingEm: 0.03, lineHeight: 1.75 },
  'font-cirth-erebor': { fontFamily: "'Cirth Erebor', serif", primaryFamily: 'Cirth Erebor', fontSizePx: 25, letterSpacingEm: 0.04, lineHeight: 1.5 },
  'font-cirth-erebor-1': { fontFamily: "'Cirth Erebor-1', serif", primaryFamily: 'Cirth Erebor-1', fontSizePx: 25, letterSpacingEm: 0.04, lineHeight: 1.5 },
  'font-cirth-erebor-2': { fontFamily: "'Cirth Erebor-2', serif", primaryFamily: 'Cirth Erebor-2', fontSizePx: 25, letterSpacingEm: 0.04, lineHeight: 1.5 },
  'font-cirth-angerthas': { fontFamily: "'Angerthas', serif", primaryFamily: 'Angerthas', fontSizePx: 25, letterSpacingEm: 0.04, lineHeight: 1.5 },
  'font-cirth-constructium': { fontFamily: "'Constructium', monospace", primaryFamily: 'Constructium', fontSizePx: 24, letterSpacingEm: 0.05, lineHeight: 1.5 },
  'font-dancing-men': { fontFamily: "'GlDancingmen', sans-serif", primaryFamily: 'GlDancingmen', fontSizePx: 30, letterSpacingEm: 0.06, lineHeight: 1.5 },
  'font-dorabella': { fontFamily: "'ElgarDorabella', sans-serif", primaryFamily: 'ElgarDorabella', fontSizePx: 28, letterSpacingEm: 0.06, lineHeight: 1.45 },
  'font-mandalorian': { fontFamily: "'Mandalorian', sans-serif", primaryFamily: 'Mandalorian', fontSizePx: 26, letterSpacingEm: 0.08, lineHeight: 1.45 },
  'font-hexahue': { fontFamily: "'HexahueColor', monospace", primaryFamily: 'HexahueColor', fontSizePx: 26, letterSpacingEm: 0.14, lineHeight: 1.4 },
  'font-klingon-hasta': { fontFamily: "'Klingon pIqaD HaSta', sans-serif", primaryFamily: 'Klingon pIqaD HaSta', fontSizePx: 26, letterSpacingEm: 0.06, lineHeight: 1.45 },
  'font-klingon-mandel': { fontFamily: "'Klingon pIqaD Mandel', sans-serif", primaryFamily: 'Klingon pIqaD Mandel', fontSizePx: 26, letterSpacingEm: 0.06, lineHeight: 1.45 },
  'font-klingon-vahbo': { fontFamily: "'Klingon pIqaD vaHbo', sans-serif", primaryFamily: 'Klingon pIqaD vaHbo', fontSizePx: 26, letterSpacingEm: 0.06, lineHeight: 1.45 },
  'font-aurebesh': { fontFamily: "'Aurebesh', sans-serif", primaryFamily: 'Aurebesh', fontSizePx: 25, letterSpacingEm: 0.06, lineHeight: 1.45 },
  'font-aurebesh-condensed': { fontFamily: "'Aurebesh Condensed', sans-serif", primaryFamily: 'Aurebesh Condensed', fontSizePx: 26, letterSpacingEm: 0.05, lineHeight: 1.45 },
  'font-trade-code': { fontFamily: "'TFGunray', sans-serif", primaryFamily: 'TFGunray', fontWeight: 700, fontSizePx: 26, letterSpacingEm: 0.06, lineHeight: 1.45 },
  'font-gnommish': { fontFamily: "'Gnommish', sans-serif", primaryFamily: 'Gnommish', fontSizePx: 28, letterSpacingEm: 0.08, lineHeight: 1.55 },
  'font-deadspace': { fontFamily: "'Dead Space Unitology V2.2', sans-serif", primaryFamily: 'Dead Space Unitology V2.2', fontSizePx: 26, letterSpacingEm: 0.08, lineHeight: 1.45 },
  'font-gerudo': { fontFamily: "'GerudoTypography', serif", primaryFamily: 'GerudoTypography', fontSizePx: 26, letterSpacingEm: 0.05, lineHeight: 1.45 },
  'font-sheikah': { fontFamily: "'BotW Sheikah', monospace", primaryFamily: 'BotW Sheikah', fontSizePx: 25, letterSpacingEm: 0.08, lineHeight: 1.45 },
  'font-sheikah-bold': { fontFamily: "'BotW Sheikah Bold', monospace", primaryFamily: 'BotW Sheikah Bold', fontWeight: 700, fontSizePx: 25, letterSpacingEm: 0.08, lineHeight: 1.45 },
  'font-hylian-botw': { fontFamily: "'AlbwBotwHylian', sans-serif", primaryFamily: 'AlbwBotwHylian', fontSizePx: 26, letterSpacingEm: 0.06, lineHeight: 1.45 },
  'font-hylian-ss': { fontFamily: "'SSAncientHylian', serif", primaryFamily: 'SSAncientHylian', fontSizePx: 26, letterSpacingEm: 0.06, lineHeight: 1.45 },
  'font-hylian-tp-gcn': { fontFamily: "'TPHylianGCN', serif", primaryFamily: 'TPHylianGCN', fontSizePx: 26, letterSpacingEm: 0.05, lineHeight: 1.45 },
  'font-hylian-tp-gcn-bold': { fontFamily: "'TPHylianGCNBold', serif", primaryFamily: 'TPHylianGCNBold', fontWeight: 700, fontSizePx: 26, letterSpacingEm: 0.05, lineHeight: 1.45 },
  'font-hylian-tp-wii': { fontFamily: "'TPHylianWii', serif", primaryFamily: 'TPHylianWii', fontSizePx: 26, letterSpacingEm: 0.05, lineHeight: 1.45 },
  'font-hylian-tp-wii-bold': { fontFamily: "'TPHylianWiiBold', serif", primaryFamily: 'TPHylianWiiBold', fontWeight: 700, fontSizePx: 26, letterSpacingEm: 0.05, lineHeight: 1.45 },
  'font-hylian-ww': { fontFamily: "'AncientHylianEnglish', serif", primaryFamily: 'AncientHylianEnglish', fontSizePx: 26, letterSpacingEm: 0.05, lineHeight: 1.45 },
  'font-hylian-64': { fontFamily: "'Hylian64', sans-serif", primaryFamily: 'Hylian64', fontSizePx: 25, letterSpacingEm: 0.08, lineHeight: 1.45 },
  'font-codage-vertical': { fontFamily: "'CodageVerticalCourbes', sans-serif", primaryFamily: 'CodageVerticalCourbes', fontSizePx: 24, letterSpacingEm: 0.06, lineHeight: 1.35 },
  'font-codage-vertical-droit': { fontFamily: "'CodageVerticalDroit', sans-serif", primaryFamily: 'CodageVerticalDroit', fontSizePx: 24, letterSpacingEm: 0.06, lineHeight: 1.35 },
  'font-kana-gojuon': { fontFamily: "'Noto Sans JP', 'Hiragino Kaku Gothic ProN', 'Yu Gothic', 'Meiryo', sans-serif", fontSizePx: 22, letterSpacingEm: 0.04, lineHeight: 1.5 },
};

function parseCssStringToFontSpec(css: string): Partial<FontStyleSpec> {
  const out: Partial<FontStyleSpec> = {};
  const ff = css.match(/font-family:\s*([^;]+)/i);
  if (ff) {
    out.fontFamily = ff[1].trim();
    const first = ff[1].split(',')[0]?.replace(/^['"]+|['"]+$/g, '').trim();
    if (first) out.primaryFamily = first;
  }
  const fs = css.match(/font-size:\s*([0-9.]+)\s*(em|px)/i);
  if (fs) {
    const val = Number(fs[1]);
    out.fontSizePx = fs[2].toLowerCase() === 'em' ? Math.round(val * 16) : val;
  }
  const ls = css.match(/letter-spacing:\s*([0-9.-]+)\s*em/i);
  if (ls) out.letterSpacingEm = Number(ls[1]);
  const lh = css.match(/line-height:\s*([0-9.]+)/i);
  if (lh) out.lineHeight = Number(lh[1]);
  const fw = css.match(/font-weight:\s*([^;]+)/i);
  if (fw) out.fontWeight = fw[1].trim();
  return out;
}

export function resolveFontClassNameForExport(modId: string, opts: EncodeOptions): string {
  if (modId === 'morse') {
    if ((opts.morseMode ?? 'unicode') === 'font') return 'font-morse';
    if (opts.cipherFont === 'sans') return 'font-ui-clean';
    if (opts.cipherFont === 'serif') return 'font-editorial';
    return 'font-mono';
  }
  if (modId === 'maritime') return opts.maritimeMode === 'font' ? 'font-maritime' : 'font-mono';
  if (modId === 'templier') return opts.templierMode === 'font' ? 'font-templier' : 'font-mono';
  if (modId === 'pigpen') return opts.pigpenMode === 'font_masonic' ? 'font-pigpen-masonic' : 'font-mono';
  if (modId === 'wizpen') {
    if (opts.wizpenMode === 'font') {
      return opts.wizpenSpacing === 'expanded' ? 'font-wizpen-expanded' : 'font-wizpen';
    }
    return 'font-mono';
  }
  if (modId === 'drapeaux') {
    if (opts.cipherFont === 'sans') return 'font-ui-clean';
    if (opts.cipherFont === 'serif') return 'font-editorial';
    return 'font-mono';
  }
  if (modId === 'semaphore') {
    return (opts.semaphoreMode ?? 'svg') === 'font'
      ? getSemaphoreFontClass(opts.semaphoreBase ?? 'person', opts.semaphoreStyle ?? 'regular')
      : 'font-mono';
  }
  if (modId === 'dancing_men') return (opts.dancingMenMode ?? 'svg') === 'font' ? 'font-dancing-men' : 'font-mono';
  if (modId === 'dorabella') return (opts.dorabellaMode ?? 'svg') === 'font' ? 'font-dorabella' : 'font-mono';
  if (modId === 'mandalorian_mandoa') return (opts.mandalorianMode ?? 'svg') === 'font' ? 'font-mandalorian' : 'font-mono';
  if (modId === 'hexahue') return (opts.hexahueMode ?? 'svg') === 'font' ? 'font-hexahue' : 'font-mono';
  if (modId === 'klingon_piqad') {
    if ((opts.klingonMode ?? 'svg') !== 'font') return 'font-mono';
    if (opts.klingonStyle === 'mandel') return 'font-klingon-mandel';
    if (opts.klingonStyle === 'vahbo') return 'font-klingon-vahbo';
    return 'font-klingon-hasta';
  }
  if (modId === 'aurebesh') {
    if ((opts.aurebeshMode ?? 'svg') !== 'font') return 'font-mono';
    return opts.aurebeshStyle === 'condensed' ? 'font-aurebesh-condensed' : 'font-aurebesh';
  }
  if (modId === 'star_wars_trade_code') return (opts.tradeCodeMode ?? 'svg') === 'font' ? 'font-trade-code' : 'font-mono';
  if (modId === 'gnommish') return (opts.gnommishMode ?? 'svg') === 'font' ? 'font-gnommish' : 'font-mono';
  if (modId === 'deadspace') return (opts.deadspaceMode ?? 'svg') === 'font' ? 'font-deadspace' : 'font-mono';
  if (modId === 'gerudo') return (opts.gerudoMode ?? 'svg') === 'font' ? 'font-gerudo' : 'font-mono';
  if (modId === 'sheikah_botw') {
    if ((opts.sheikahMode ?? 'svg') !== 'font') return 'font-mono';
    return opts.sheikahStyle === 'bold' ? 'font-sheikah-bold' : 'font-sheikah';
  }
  if (modId === 'hylian_botw') return (opts.hylianBotwMode ?? 'svg') === 'font' ? 'font-hylian-botw' : 'font-mono';
  if (modId === 'hylian_ss') return (opts.hylianSsMode ?? 'svg') === 'font' ? 'font-hylian-ss' : 'font-mono';
  if (modId === 'hylian_tp') {
    if ((opts.hylianTpMode ?? 'svg') !== 'font') return 'font-mono';
    if (opts.hylianTpStyle === 'gcn_bold') return 'font-hylian-tp-gcn-bold';
    if (opts.hylianTpStyle === 'wii_regular') return 'font-hylian-tp-wii';
    if (opts.hylianTpStyle === 'wii_bold') return 'font-hylian-tp-wii-bold';
    return 'font-hylian-tp-gcn';
  }
  if (modId === 'hylian_ww') return (opts.hylianWwMode ?? 'svg') === 'font' ? 'font-hylian-ww' : 'font-mono';
  if (modId === 'hylian_64') return (opts.hylian64Mode ?? 'svg') === 'font' ? 'font-hylian-64' : 'font-mono';
  if (modId === 'codage_vertical') {
    if ((opts.verticalMode ?? 'svg') !== 'font') return 'font-mono';
    return opts.verticalStyle === 'droit' ? 'font-codage-vertical-droit' : 'font-codage-vertical';
  }
  if (modId === 'tengwar') return getTengwarFontCssClass(opts.tengwarFont ?? 'svg') || 'font-mono';
  if (modId === 'noir_parler') return getTengwarFontCssClass(opts.tengwarFont ?? 'svg_ring') || 'font-mono';
  if (modId === 'cirth') return CIRTH_FONT_CLASS_MAP[opts.cirthFont ?? 'svg'] || 'font-mono';
  if (modId === 'moon_runes') {
    const f = opts.moonRunesFont ?? 'babelstone_runic';
    return f === 'noto_runic' ? 'font-runes-noto' : f === 'system_mono' ? 'font-mono' : 'font-runes-babelstone';
  }
  if (modId === 'runes_futhark') {
    const f = opts.runesFont ?? 'noto_runic';
    return f === 'babelstone_runic'
      ? 'font-runes-babelstone'
      : f === 'runic_alt'
        ? 'font-runes-alt'
        : f === 'system_mono'
          ? 'font-mono'
          : 'font-runes-noto';
  }
  if (modId === 'ogham') return opts.oghamFont === 'system_mono' ? 'font-mono' : 'font-ogham';
  if (modId === 'braille') return opts.brailleFont === 'system_mono' ? 'font-mono' : 'font-braille-symbols2';
  if (modId === 'alphabet_grec') {
    if (opts.greekFont === 'serif') return 'font-editorial';
    if (opts.greekFont === 'mono') return 'font-mono';
    return 'font-ui-clean';
  }
  const pluginFontCls = resolvePluginFontClass(modId, opts);
  if (
    pluginFontCls &&
    (MODULE_INFO_MAP[modId]?.hasCustomFont || !opts.cipherFont || opts.cipherFont === 'default')
  ) {
    return pluginFontCls;
  }
  if (opts.cipherFont && opts.cipherFont !== 'default') {
    if (opts.cipherFont === 'mono') return 'font-mono';
    if (opts.cipherFont === 'sans') return 'font-ui-clean';
    if (opts.cipherFont === 'serif') return 'font-editorial';
  }
  return MODULE_INFO_MAP[modId]?.fontClass || 'font-ui-clean';
}

function resolveFontSpec(modId: string, opts: EncodeOptions): FontStyleSpec {
  const cls = resolveFontClassNameForExport(modId, opts);
  const dynamicCss = getRegisteredFontClassCss(cls);
  const dynamicParsed = dynamicCss ? parseCssStringToFontSpec(dynamicCss) : {};
  const staticSpec = STATIC_FONT_SPECS[cls] ?? {};

  // Handle Semaphore classes which are regular in CSS
  let semPrimary: string | undefined;
  if (cls.startsWith('font-semaphore-')) {
    const parts = cls.replace('font-semaphore-', '').split('-');
    const titleCase = parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
    semPrimary = `Semaphor ${titleCase}`;
  }

  return {
    fontFamily:
      dynamicParsed.fontFamily ??
      staticSpec.fontFamily ??
      (semPrimary ? `'${semPrimary}', monospace` : "'JetBrains Mono', ui-monospace, monospace"),
    primaryFamily: dynamicParsed.primaryFamily ?? staticSpec.primaryFamily ?? semPrimary,
    fontSizePx: dynamicParsed.fontSizePx ?? staticSpec.fontSizePx ?? (cls === 'font-mono' ? 16 : 22),
    letterSpacingEm: dynamicParsed.letterSpacingEm ?? staticSpec.letterSpacingEm ?? 0.04,
    lineHeight: dynamicParsed.lineHeight ?? staticSpec.lineHeight ?? 1.45,
    fontWeight: dynamicParsed.fontWeight ?? staticSpec.fontWeight ?? 'normal',
    fontStyle: 'normal',
  };
}

let measureCanvasCtx: CanvasRenderingContext2D | null = null;
function measureTextWidth(
  text: string,
  spec: FontStyleSpec,
  letterSpacingPx: number,
  wordSpacingPx: number,
): number {
  if (!text) return 0;
  if (typeof document !== 'undefined') {
    if (!measureCanvasCtx) {
      const c = document.createElement('canvas');
      measureCanvasCtx = c.getContext('2d');
    }
    if (measureCanvasCtx) {
      measureCanvasCtx.font = `${spec.fontStyle} ${spec.fontWeight} ${spec.fontSizePx}px ${spec.fontFamily}`;
      const base = measureCanvasCtx.measureText(text).width;
      const chars = Array.from(text).length;
      const spaces = (text.match(/ /g) || []).length;
      return base + Math.max(0, chars - 1) * letterSpacingPx + spaces * wordSpacingPx;
    }
  }
  return Array.from(text).length * spec.fontSizePx * 0.62;
}

interface SvgFlowAtom {
  kind: 'svg' | 'space';
  width: number;
  height: number;
  chunk?: ParsedSvgChunk;
}

function buildCipherVisualAtoms(
  item: CipherExportItem,
  showLabels: boolean,
  maxWidthPx?: number,
): {
  mode: 'svg-flow' | 'svg-single' | 'text-lines';
  lines?: Array<{ atoms: SvgFlowAtom[] }>;
  singleSvg?: ParsedSvgChunk;
  textData?: {
    text: string;
    spec: FontStyleSpec;
  };
  usedFamilies: string[];
} {
  const baseOpts: EncodeOptions & { stack?: CipherStackStepInput[] } = {
    ...item.encodeOpts,
    showSvgLabels: showLabels,
    ...(maxWidthPx !== undefined && item.encodeOpts.verticalMaxWidthPx === undefined
      ? { verticalMaxWidthPx: maxWidthPx }
      : {}),
  };
  const stackResult =
    baseOpts.stack && baseOpts.stack.length > 1
      ? encodeCipherStack(item.clearText, baseOpts.stack, baseOpts)
      : null;
  const effectiveModuleId = stackResult ? stackResult.finalModuleId : item.moduleId;
  const opts = stackResult ? stackResult.finalOptions : baseOpts;
  const effectiveInputText = stackResult ? stackResult.finalInputText : item.clearText;
  const hybrid = stackResult
    ? stackResult.hybrid
    : encodeHybridSegments(
        item.moduleId,
        item.complementModuleId,
        item.clearText,
        opts,
      );

  if (!hybrid.hasSvg && !hybrid.isHybrid) {
    const spec = resolveFontSpec(effectiveModuleId, opts);
    const cleanText = hybrid.textOutput.replace(/\u2060|\u200B/g, '');
    return {
      mode: 'text-lines',
      textData: { text: cleanText, spec },
      usedFamilies: spec.primaryFamily ? [spec.primaryFamily] : [],
    };
  }

  // Case 1: svgItems (Cistercian, Maya) -> each glyph is an atom
  if (
    !hybrid.isHybrid &&
    hybrid.segments.length === 1 &&
    hybrid.segments[0].svgItems &&
    hybrid.segments[0].svgItems.length > 0
  ) {
    const atoms: SvgFlowAtom[] = hybrid.segments[0].svgItems.map((svgStr) => {
      const chunk = parseSvgChunk(svgStr);
      return { kind: 'svg', width: chunk.width, height: chunk.height, chunk };
    });
    return {
      mode: 'svg-flow',
      lines: [{ atoms }],
      usedFamilies: [],
    };
  }

  // Case 2: Non-hybrid SVG module that supports per-word splitting
  const nonSplittableSvgModules = new Set([
    'codage_vertical',
    'dice_cipher',
    'code_chinois',
    'dorabella',
    'langues_sennaar',
  ]);
  const manifestSvgSplittable = getDiscoveredManifest(effectiveModuleId)?.svgWordSplittable;
  if (
    !hybrid.isHybrid &&
    !nonSplittableSvgModules.has(effectiveModuleId) &&
    manifestSvgSplittable !== false
  ) {
    const rawLines = effectiveInputText.split('\n');
    const lines: Array<{ atoms: SvgFlowAtom[] }> = [];
    let anySvg = false;
    for (const rawLine of rawLines) {
      const words = rawLine.trim().split(/\s+/).filter(Boolean);
      let atoms: SvgFlowAtom[] = [];
      words.forEach((word, wIdx) => {
        if (wIdx > 0) {
          if (effectiveModuleId === 'hexahue' && (opts.hexahueSpaceStyle ?? 'black') === 'black') {
            const spaceSvg = renderModuleSvg('hexahue', '_', opts);
            if (spaceSvg) {
              const ch = parseSvgChunk(spaceSvg);
              atoms.push({ kind: 'svg', width: ch.width, height: ch.height, chunk: ch });
            }
          } else {
            atoms.push({ kind: 'space', width: 14, height: 10 });
          }
        }
        const chunks = splitOversizedWordSvgChunks(effectiveModuleId, word, opts, 460);
        if (chunks.length > 0) {
          anySvg = true;
          chunks.forEach((part, pIdx) => {
            if (pIdx > 0) {
              lines.push({ atoms });
              atoms = [];
            }
            const chunk = parseSvgChunk(part.svg);
            atoms.push({ kind: 'svg', width: chunk.width, height: chunk.height, chunk });
          });
        }
      });
      lines.push({ atoms });
    }
    if (anySvg) {
      return { mode: 'svg-flow', lines, usedFamilies: [] };
    }
  }

  // Case 3: Hybrid or multi-segment SVG
  const usedFamilies: string[] = [];
  const lines: Array<{ atoms: SvgFlowAtom[] }> = [];
  let atoms: SvgFlowAtom[] = [];
  for (const seg of hybrid.segments) {
    if (seg.kind === 'space') {
      if (seg.text.includes('\n')) {
        lines.push({ atoms });
        atoms = [];
      } else {
        atoms.push({ kind: 'space', width: 14, height: 10 });
      }
      continue;
    }
    if (seg.leadingSpace) {
      if (seg.leadingSpace.includes('\n')) {
        lines.push({ atoms });
        atoms = [];
      } else {
        atoms.push({ kind: 'space', width: 12, height: 10 });
      }
    }
    if (seg.svgItems && seg.svgItems.length > 0) {
      for (const s of seg.svgItems) {
        const ch = parseSvgChunk(s);
        atoms.push({ kind: 'svg', width: ch.width, height: ch.height, chunk: ch });
      }
    } else if (seg.svg) {
      const ch = parseSvgChunk(seg.svg);
      atoms.push({ kind: 'svg', width: ch.width, height: ch.height, chunk: ch });
    } else if (seg.text) {
      const spec = resolveFontSpec(seg.moduleId, opts);
      if (spec.primaryFamily) usedFamilies.push(spec.primaryFamily);
      const clean = seg.text.replace(/\u2060|\u200B/g, '');
      const w = Math.max(10, measureTextWidth(clean, spec, spec.letterSpacingEm * spec.fontSizePx, 0));
      const h = Math.round(spec.fontSizePx * 1.25);
      const textSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(w)}" height="${h}" viewBox="0 0 ${Math.ceil(w)} ${h}"><text x="0" y="${Math.round(spec.fontSizePx * 0.95)}" font-family="${escapeXml(spec.fontFamily)}" font-size="${spec.fontSizePx}" font-weight="${spec.fontWeight}" letter-spacing="${(spec.letterSpacingEm * spec.fontSizePx).toFixed(2)}px" fill="currentColor">${escapeXml(clean)}</text></svg>`;
      const ch = parseSvgChunk(textSvg);
      atoms.push({ kind: 'svg', width: ch.width, height: ch.height, chunk: ch });
    }
    if (seg.trailingSpace) {
      if (seg.trailingSpace.includes('\n')) {
        lines.push({ atoms });
        atoms = [];
      } else {
        atoms.push({ kind: 'space', width: 12, height: 10 });
      }
    }
  }
  if (atoms.length > 0 || lines.length === 0) {
    lines.push({ atoms });
  }

  if (lines.length === 1 && lines[0].atoms.length === 1 && lines[0].atoms[0].chunk) {
    return { mode: 'svg-single', singleSvg: lines[0].atoms[0].chunk, usedFamilies };
  }
  return { mode: 'svg-flow', lines, usedFamilies };
}

function wrapSvgAtoms(
  inputLines: Array<{ atoms: SvgFlowAtom[] }>,
  maxRowW: number,
  itemGap: number,
): Array<{ atoms: SvgFlowAtom[]; width: number; height: number }> {
  const outRows: Array<{ atoms: SvgFlowAtom[]; width: number; height: number }> = [];

  for (const srcLine of inputLines) {
    let curAtoms: SvgFlowAtom[] = [];
    let curW = 0;
    let curH = 0;

    for (const atom of srcLine.atoms) {
      if (atom.kind === 'space' && curAtoms.length === 0) continue;
      const gap = curAtoms.length > 0 ? itemGap : 0;
      const adv = atom.kind === 'space' ? Math.max(8, atom.width + itemGap * 0.6) : atom.width;

      if (curAtoms.length > 0 && curW + gap + adv > maxRowW) {
        // Trim trailing space
        while (curAtoms.length > 0 && curAtoms[curAtoms.length - 1].kind === 'space') {
          curAtoms.pop();
        }
        if (curAtoms.length > 0) {
          const rowW = curAtoms.reduce((acc, a, i) => {
            const g = i > 0 ? itemGap : 0;
            const aw = a.kind === 'space' ? Math.max(8, a.width + itemGap * 0.6) : a.width;
            return acc + g + aw;
          }, 0);
          const rowH = Math.max(20, ...curAtoms.map((a) => a.height));
          outRows.push({ atoms: curAtoms, width: rowW, height: rowH });
        }
        curAtoms = [];
        curW = 0;
        curH = 0;
        if (atom.kind === 'space') continue;
      }

      curAtoms.push(atom);
      curW += (curAtoms.length > 1 ? itemGap : 0) + adv;
      if (atom.height > curH) curH = atom.height;
    }

    while (curAtoms.length > 0 && curAtoms[curAtoms.length - 1].kind === 'space') {
      curAtoms.pop();
    }
    if (curAtoms.length > 0) {
      const rowW = curAtoms.reduce((acc, a, i) => {
        const g = i > 0 ? itemGap : 0;
        const aw = a.kind === 'space' ? Math.max(8, a.width + itemGap * 0.6) : a.width;
        return acc + g + aw;
      }, 0);
      const rowH = Math.max(20, ...curAtoms.map((a) => a.height));
      outRows.push({ atoms: curAtoms, width: rowW, height: rowH });
    }
  }

  return outRows;
}

function wrapTextLines(
  rawText: string,
  spec: FontStyleSpec,
  maxLineW: number,
  letterSpacingPx: number,
  wordSpacingPx: number,
): Array<{ text: string; width: number }> {
  const paragraphs = rawText.split('\n');
  const wrapped: Array<{ text: string; width: number }> = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      wrapped.push({ text: '', width: 0 });
      continue;
    }
    const tokens = para.split(/(\s+)/).filter(Boolean);
    let current = '';

    for (const tok of tokens) {
      if (/^\s+$/.test(tok)) {
        if (current) current += ' ';
        continue;
      }
      const candidate = current ? `${current}${tok}` : tok;
      const candW = measureTextWidth(candidate.trimEnd(), spec, letterSpacingPx, wordSpacingPx);
      if (current.trim() && candW > maxLineW) {
        const finalized = current.trimEnd();
        wrapped.push({
          text: finalized,
          width: measureTextWidth(finalized, spec, letterSpacingPx, wordSpacingPx),
        });
        current = tok;
      } else {
        current = candidate;
      }

      // If single token itself is wider than maxLineW, split by character
      if (
        !current.includes(' ') &&
        measureTextWidth(current, spec, letterSpacingPx, wordSpacingPx) > maxLineW &&
        Array.from(current).length > 1
      ) {
        const chars = Array.from(current);
        let chunk = '';
        for (const ch of chars) {
          const nextChunk = chunk + ch;
          if (
            chunk &&
            measureTextWidth(nextChunk, spec, letterSpacingPx, wordSpacingPx) > maxLineW
          ) {
            wrapped.push({
              text: chunk,
              width: measureTextWidth(chunk, spec, letterSpacingPx, wordSpacingPx),
            });
            chunk = ch;
          } else {
            chunk = nextChunk;
          }
        }
        current = chunk;
      }
    }

    if (current.trim()) {
      const finalized = current.trimEnd();
      wrapped.push({
        text: finalized,
        width: measureTextWidth(finalized, spec, letterSpacingPx, wordSpacingPx),
      });
    }
  }

  return wrapped.length > 0 ? wrapped : [{ text: '', width: 0 }];
}

export interface ComposedExportResult {
  svg: string;
  width: number;
  height: number;
  usedFamilies: string[];
}

export function composeExportSvg(
  target: CodeExportTarget,
  config: CodeExportConfig,
  embeddedFontCss = '',
): ComposedExportResult {
  const usedFamiliesSet = new Set<string>();

  // Determine target outer box if aspect preset !== 'auto'
  const hasFixedRect = config.aspectPreset !== 'auto';
  const targetOuterW = Math.max(120, Math.round(config.customWidth || 800));
  const targetOuterH =
    config.aspectPreset === 'custom'
      ? Math.max(80, Math.round(config.customHeight || 500))
      : config.aspectPreset !== 'auto'
        ? Math.max(80, Math.round(targetOuterW / ASPECT_RATIO_VALUES[config.aspectPreset]))
        : 0;

  const padX = Math.max(0, config.paddingX);
  const padY = Math.max(0, config.paddingY);
  const availInnerW = hasFixedRect
    ? Math.max(40, (targetOuterW - padX * 2) * config.wrapWidthRatio)
    : Math.max(140, 760 * config.wrapWidthRatio);

  let contentW = 120;
  let contentH = 40;
  let contentBodySvg = '';

  const renderSingleCipherGroup = (
    item: CipherExportItem,
    localAvailW: number,
  ): { svg: string; width: number; height: number } => {
    const maxUnscaledForGroup = Math.max(60, localAvailW / Math.max(0.25, config.scale));
    const built = buildCipherVisualAtoms(item, config.showLabels, maxUnscaledForGroup);
    built.usedFamilies.forEach((f) => usedFamiliesSet.add(f));

    if (built.mode === 'svg-single' && built.singleSvg) {
      const c = built.singleSvg;
      const inner = resolveCssColorsAndFonts(c.inner, config.fgColor, config.bgColor);
      return {
        svg: `<svg x="0" y="0" width="${c.width}" height="${c.height}" viewBox="${c.viewBoxX} ${c.viewBoxY} ${c.viewBoxW} ${c.viewBoxH}">${inner}</svg>`,
        width: c.width,
        height: c.height,
      };
    }

    if (built.mode === 'svg-flow' && built.lines) {
      const maxUnscaledW = Math.max(60, localAvailW / Math.max(0.25, config.scale));
      const rows = wrapSvgAtoms(built.lines, maxUnscaledW, config.itemGap);
      if (rows.length === 0) {
        return { svg: '', width: 80, height: 32 };
      }
      const maxRowW = Math.max(...rows.map((r) => r.width));
      let curY = 0;
      const rowNodes: string[] = [];

      rows.forEach((row, rIdx) => {
        if (rIdx > 0) curY += config.lineGap;
        const startX =
          config.align === 'center'
            ? (maxRowW - row.width) / 2
            : config.align === 'right'
              ? maxRowW - row.width
              : 0;
        let curX = startX;
        row.atoms.forEach((atom, aIdx) => {
          if (aIdx > 0) curX += config.itemGap;
          if (atom.kind === 'space') {
            curX += Math.max(8, atom.width + config.itemGap * 0.6);
            return;
          }
          if (atom.chunk) {
            const c = atom.chunk;
            const ay = curY + (row.height - c.height) / 2;
            const resolved = resolveCssColorsAndFonts(c.inner, config.fgColor, config.bgColor);
            rowNodes.push(
              `<svg x="${curX.toFixed(2)}" y="${ay.toFixed(2)}" width="${c.width}" height="${c.height}" viewBox="${c.viewBoxX} ${c.viewBoxY} ${c.viewBoxW} ${c.viewBoxH}">${resolved}</svg>`,
            );
            curX += c.width;
          }
        });
        curY += row.height;
      });

      return {
        svg: rowNodes.join(''),
        width: Math.max(20, maxRowW),
        height: Math.max(20, curY),
      };
    }

    // Text / custom-font cipher
    const td = built.textData!;
    const letterSpPx = td.spec.letterSpacingEm * td.spec.fontSizePx + Math.max(0, config.itemGap - 10) * 0.35;
    const wordSpPx = Math.max(0, config.itemGap - 6);
    const maxUnscaledW = Math.max(60, localAvailW / Math.max(0.25, config.scale));
    const lines = wrapTextLines(td.text, td.spec, maxUnscaledW, letterSpPx, wordSpPx);
    const maxLineW = Math.max(40, ...lines.map((l) => l.width));
    const lineStep = td.spec.fontSizePx * td.spec.lineHeight + config.lineGap;
    const baselineOffset = td.spec.fontSizePx * 0.96;

    const textNodes = lines.map((ln, idx) => {
      const y = baselineOffset + idx * lineStep;
      const x =
        config.align === 'center'
          ? maxLineW / 2
          : config.align === 'right'
            ? maxLineW
            : 0;
      const anchor =
        config.align === 'center' ? 'middle' : config.align === 'right' ? 'end' : 'start';
      return `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="${anchor}" font-family="${escapeXml(td.spec.fontFamily)}" font-size="${td.spec.fontSizePx}" font-weight="${td.spec.fontWeight}" letter-spacing="${letterSpPx.toFixed(2)}px" word-spacing="${wordSpPx.toFixed(2)}px" fill="${config.fgColor}">${escapeXml(ln.text)}</text>`;
    });

    const totalH = Math.max(
      td.spec.fontSizePx * 1.3,
      (lines.length - 1) * lineStep + td.spec.fontSizePx * 1.3,
    );

    return {
      svg: textNodes.join(''),
      width: maxLineW,
      height: totalH,
    };
  };

  if (target.kind === 'svg') {
    const chunk = parseSvgChunk(target.svg);
    const resolved = resolveCssColorsAndFonts(chunk.inner, config.fgColor, config.bgColor);
    contentW = chunk.width;
    contentH = chunk.height;
    contentBodySvg = `<svg x="0" y="0" width="${chunk.width}" height="${chunk.height}" viewBox="${chunk.viewBoxX} ${chunk.viewBoxY} ${chunk.viewBoxW} ${chunk.viewBoxH}">${resolved}</svg>`;
  } else if (target.kind === 'image') {
    contentW = Math.max(1, target.width);
    contentH = Math.max(1, target.height);
    contentBodySvg = `<image href="${target.imageDataUrl}" x="0" y="0" width="${contentW}" height="${contentH}" preserveAspectRatio="none" />`;
  } else if (target.kind === 'cipher') {
    const res = renderSingleCipherGroup(
      {
        moduleId: target.moduleId,
        complementModuleId: target.complementModuleId,
        clearText: target.clearText,
        encodeOpts: target.encodeOpts,
      },
      availInnerW,
    );
    contentW = res.width;
    contentH = res.height;
    contentBodySvg = res.svg;
  } else {
    // multi
    const groups = target.items.map((it) => renderSingleCipherGroup(it, availInnerW));
    const maxW = Math.max(60, ...groups.map((g) => g.width));
    let curY = 0;
    const parts: string[] = [];
    groups.forEach((g, idx) => {
      if (idx > 0) curY += config.lineGap + 8;
      const gx =
        config.align === 'center'
          ? (maxW - g.width) / 2
          : config.align === 'right'
            ? maxW - g.width
            : 0;
      parts.push(`<g transform="translate(${gx.toFixed(2)}, ${curY.toFixed(2)})">${g.svg}</g>`);
      curY += g.height;
    });
    contentW = maxW;
    contentH = Math.max(32, curY);
    contentBodySvg = parts.join('');
  }

  let finalW: number;
  let finalH: number;
  let scaleX = config.scale;
  let scaleY = config.scale;
  let offsetX = padX;
  let offsetY = padY;

  if (!hasFixedRect) {
    const scaledW = contentW * config.scale;
    const scaledH = contentH * config.scale;
    finalW = Math.max(80, Math.round(scaledW + padX * 2));
    finalH = Math.max(48, Math.round(scaledH + padY * 2));
    offsetX = padX;
    offsetY = padY;
  } else {
    finalW = targetOuterW;
    finalH = targetOuterH;
    const boxW = Math.max(20, finalW - padX * 2);
    const boxH = Math.max(20, finalH - padY * 2);

    if (config.fitMode === 'stretch') {
      scaleX = boxW / Math.max(1, contentW);
      scaleY = boxH / Math.max(1, contentH);
      offsetX = padX;
      offsetY = padY;
    } else if (config.fitMode === 'contain') {
      const fitScale = Math.min(boxW / Math.max(1, contentW), boxH / Math.max(1, contentH));
      const eff = Math.min(config.scale, fitScale) === config.scale && config.scale * contentW <= boxW && config.scale * contentH <= boxH
        ? config.scale
        : fitScale;
      scaleX = eff;
      scaleY = eff;
      const drawnW = contentW * scaleX;
      const drawnH = contentH * scaleY;
      offsetX =
        config.align === 'center'
          ? padX + (boxW - drawnW) / 2
          : config.align === 'right'
            ? padX + (boxW - drawnW)
            : padX;
      offsetY = padY + (boxH - drawnH) / 2;
    } else {
      // natural
      const drawnW = contentW * scaleX;
      const drawnH = contentH * scaleY;
      offsetX =
        config.align === 'center'
          ? padX + (boxW - drawnW) / 2
          : config.align === 'right'
            ? padX + (boxW - drawnW)
            : padX;
      offsetY = padY + (boxH - drawnH) / 2;
    }
  }

  const bw = Math.max(0, config.borderWidth);
  const br = Math.max(0, Math.min(config.borderRadius, Math.min(finalW, finalH) / 2));

  const bgRect =
    config.bgColor !== 'transparent'
      ? `<rect x="${bw / 2}" y="${bw / 2}" width="${Math.max(1, finalW - bw)}" height="${Math.max(1, finalH - bw)}" rx="${br}" ry="${br}" fill="${config.bgColor}"${bw > 0 ? ` stroke="${config.borderColor}" stroke-width="${bw}"` : ''}/>`
      : bw > 0
        ? `<rect x="${bw / 2}" y="${bw / 2}" width="${Math.max(1, finalW - bw)}" height="${Math.max(1, finalH - bw)}" rx="${br}" ry="${br}" fill="none" stroke="${config.borderColor}" stroke-width="${bw}"/>`
        : '';

  const styleNode = embeddedFontCss
    ? `<defs><style type="text/css"><![CDATA[${embeddedFontCss}]]></style></defs>`
    : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${finalW}" height="${finalH}" viewBox="0 0 ${finalW} ${finalH}" color="${config.fgColor}">${styleNode}${bgRect}<g transform="translate(${offsetX.toFixed(2)}, ${offsetY.toFixed(2)}) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})">${contentBodySvg}</g></svg>`;

  return {
    svg,
    width: finalW,
    height: finalH,
    usedFamilies: Array.from(usedFamiliesSet),
  };
}

export async function buildExportSvgAsync(
  target: CodeExportTarget,
  config: CodeExportConfig,
): Promise<ComposedExportResult> {
  const preliminary = composeExportSvg(target, config, '');
  if (preliminary.usedFamilies.length === 0) {
    return preliminary;
  }
  const fontCss = await getInlineFontCssForFamilies(preliminary.usedFamilies);
  if (!fontCss) return preliminary;
  return composeExportSvg(target, config, fontCss);
}

export async function renderSvgToPngBlob(
  svgString: string,
  width: number,
  height: number,
  scale = 2,
): Promise<Blob> {
  const pxW = Math.max(1, Math.round(width * scale));
  const pxH = Math.max(1, Math.round(height * scale));
  const sizedSvg = svgString.replace(
    /^<svg\b([^>]*)>/i,
    (_m, attrs) => {
      const cleaned = attrs
        .replace(/\bwidth="[^"]*"/gi, '')
        .replace(/\bheight="[^"]*"/gi, '');
      return `<svg${cleaned} width="${pxW}" height="${pxH}">`;
    },
  );

  const svgBlob = new Blob([sizedSvg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Impossible de convertir le SVG en image PNG'));
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = pxW;
    canvas.height = pxH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Contexte Canvas 2D indisponible');
    ctx.drawImage(img, 0, 0, pxW, pxH);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Échec de génération du fichier PNG'));
      }, 'image/png');
    });
    return pngBlob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const CLASSIC_LATIN_FONT_CLASSES = new Set([
  'font-mono',
  'font-ui-clean',
  'font-editorial',
]);

const NON_LATIN_UNICODE_MODULES = new Set([
  'braille',
  'ogham',
  'runes_futhark',
  'moon_runes',
  'alphabet_grec',
]);

function isClassicLatinText(text: string): boolean {
  if (!text.trim()) return false;
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === undefined) return false;
    if (
      cp === 0x09 ||
      cp === 0x0a ||
      cp === 0x0d ||
      cp === 0x20 ||
      cp === 0xa0 ||
      (cp >= 0x20 && cp <= 0x7e) ||
      (cp >= 0x00a1 && cp <= 0x024f) ||
      (cp >= 0x1e00 && cp <= 0x1eff) ||
      (cp >= 0x2000 && cp <= 0x206f) ||
      cp === 0x20ac ||
      cp === 0x2212
    ) {
      continue;
    }
    return false;
  }
  return true;
}

export function getClassicLatinCopyTextForItem(item: CipherExportItem): string | null {
  if (!item.clearText.trim()) return null;
  const baseOpts: EncodeOptions & { stack?: CipherStackStepInput[] } = item.encodeOpts;
  const stackResult =
    baseOpts.stack && baseOpts.stack.length > 1
      ? encodeCipherStack(item.clearText, baseOpts.stack, baseOpts)
      : null;
  const effectiveModuleId = stackResult ? stackResult.finalModuleId : item.moduleId;
  const opts = stackResult ? stackResult.finalOptions : baseOpts;
  const hybrid = stackResult
    ? stackResult.hybrid
    : encodeHybridSegments(
        item.moduleId,
        item.complementModuleId,
        item.clearText,
        opts,
      );

  if (hybrid.hasSvg) return null;

  if (!hybrid.isHybrid) {
    if (NON_LATIN_UNICODE_MODULES.has(effectiveModuleId)) return null;
    const fontCls = resolveFontClassNameForExport(effectiveModuleId, opts);
    if (!CLASSIC_LATIN_FONT_CLASSES.has(fontCls)) return null;
    const cleanText = hybrid.textOutput.replace(/\u2060|\u200B/g, '');
    return isClassicLatinText(cleanText) ? cleanText : null;
  }

  for (const seg of hybrid.segments) {
    if (seg.kind === 'space' || !seg.text) continue;
    if (NON_LATIN_UNICODE_MODULES.has(seg.moduleId)) return null;
    const fontCls = resolveFontClassNameForExport(seg.moduleId, opts);
    if (!CLASSIC_LATIN_FONT_CLASSES.has(fontCls)) return null;
  }
  const cleanText = hybrid.textOutput.replace(/\u2060|\u200B/g, '');
  return isClassicLatinText(cleanText) ? cleanText : null;
}

export function resolveClassicLatinCopyText(
  target: CodeExportTarget | null | undefined,
): string | null {
  if (!target) return null;
  if (target.kind === 'cipher') {
    return getClassicLatinCopyTextForItem(target);
  }
  if (target.kind === 'multi') {
    if (target.items.length === 0) return null;
    const parts: string[] = [];
    for (const item of target.items) {
      const txt = getClassicLatinCopyTextForItem(item);
      if (txt === null) return null;
      parts.push(txt);
    }
    return parts.join('\n');
  }
  return null;
}

export async function copyPlainTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below when clipboard API is blocked in an embedded iframe
    }
  }
  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(textarea);
  return ok;
}

