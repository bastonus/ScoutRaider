/**
 * PageExportEngine.ts — Moteur de pagination et d'export pixel-par-pixel du carnet.
 *
 * Principe :
 *   1. Le carnet en Mode Page rend les blocs dans une feuille calibrée à 96 DPI
 *      (ex. A4 portrait = 210mm × 297mm = 793.7px × 1122.5px).
 *   2. À l'export (PDF, HTML autonome, PNG), ce moteur :
 *      - Collecte toutes les feuilles CSS actives (variables thème, KaTeX, éditeur, etc.)
 *      - Inline toutes les polices dynamiques des 370+ modules (`getAllInlineModuleFontsCss`)
 *        ainsi que les polices référencées dans les CSS (`.woff2`, `.ttf`, `.otf`) en Base64
 *      - Clone les blocs réels du DOM et les répartit dans des pages `.sr-page-sheet`
 *        aux dimensions exactes, en supprimant les contrôles d'édition (`[data-no-export="true"]`)
 *      - Compile via Chromium `printToPDF` (PDF vectoriel identique), `capturePage` (PNG pixel-par-pixel),
 *        ou sauvegarde un HTML5 autonome auto-suffisant.
 */

import type { CarnetPageLayout, PageFormatId, PageHeaderFooterConfig } from './carnetTypes';
import {
  DEFAULT_CARNET_PAGE_LAYOUT,
  DEFAULT_PAGE_FOOTER,
  DEFAULT_PAGE_HEADER,
} from './carnetTypes';
import { getAllInlineModuleFontsCss } from './moduleFontLoader';

export function resolveHeaderFooterTokens(
  template: string,
  ctx: { title: string; subtitle?: string; page: number; pages: number; date?: string },
): string {
  if (!template) return '';
  const dateStr =
    ctx.date ||
    new Date().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  return template
    .replace(/\{\{\s*title\s*\}\}/gi, ctx.title || '')
    .replace(/\{\{\s*subtitle\s*\}\}/gi, ctx.subtitle || '')
    .replace(/\{\{\s*page\s*\}\}/gi, String(ctx.page))
    .replace(/\{\{\s*pages\s*\}\}/gi, String(ctx.pages))
    .replace(/\{\{\s*date\s*\}\}/gi, dateStr);
}

export const MM_TO_PX = 96 / 25.4;

export const PAGE_FORMAT_DIMENSIONS_MM: Record<
  PageFormatId,
  { widthMm: number; heightMm: number; label: string }
> = {
  A4: { widthMm: 210, heightMm: 297, label: 'A4 (210 × 297 mm)' },
  A5: { widthMm: 148, heightMm: 210, label: 'A5 (148 × 210 mm)' },
  A3: { widthMm: 297, heightMm: 420, label: 'A3 (297 × 420 mm)' },
  letter: { widthMm: 215.9, heightMm: 279.4, label: 'Letter (216 × 279 mm)' },
};

export interface ComputedPageDimensions {
  widthMm: number;
  heightMm: number;
  widthPx: number;
  heightPx: number;
  marginTopPx: number;
  marginRightPx: number;
  marginBottomPx: number;
  marginLeftPx: number;
  contentWidthPx: number;
  contentHeightPx: number;
}

export function getPageDimensions(
  layout: CarnetPageLayout = DEFAULT_CARNET_PAGE_LAYOUT,
): ComputedPageDimensions {
  const base = PAGE_FORMAT_DIMENSIONS_MM[layout.format] ?? PAGE_FORMAT_DIMENSIONS_MM.A4;
  const isLandscape = layout.orientation === 'landscape';
  const widthMm = isLandscape ? base.heightMm : base.widthMm;
  const heightMm = isLandscape ? base.widthMm : base.heightMm;

  const widthPx = widthMm * MM_TO_PX;
  const heightPx = heightMm * MM_TO_PX;

  const marginTopPx = (layout.marginsMm?.top ?? 16) * MM_TO_PX;
  const marginRightPx = (layout.marginsMm?.right ?? 16) * MM_TO_PX;
  const marginBottomPx = (layout.marginsMm?.bottom ?? 16) * MM_TO_PX;
  const marginLeftPx = (layout.marginsMm?.left ?? 16) * MM_TO_PX;

  return {
    widthMm,
    heightMm,
    widthPx,
    heightPx,
    marginTopPx,
    marginRightPx,
    marginBottomPx,
    marginLeftPx,
    contentWidthPx: Math.max(100, widthPx - marginLeftPx - marginRightPx),
    contentHeightPx: Math.max(100, heightPx - marginTopPx - marginBottomPx),
  };
}

// ─── Font & CSS Inlining ──────────────────────────────────────────────────────

const assetDataUriCache = new Map<string, Promise<string | null>>();

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function guessMimeFromUrl(url: string): string {
  const clean = url.split('?')[0].toLowerCase();
  if (clean.endsWith('.woff2')) return 'font/woff2';
  if (clean.endsWith('.woff')) return 'font/woff';
  if (clean.endsWith('.otf')) return 'font/otf';
  if (clean.endsWith('.ttf')) return 'font/ttf';
  if (clean.endsWith('.svg')) return 'image/svg+xml';
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  if (clean.endsWith('.webp')) return 'image/webp';
  return 'application/octet-stream';
}

async function fetchAsDataUri(url: string): Promise<string | null> {
  if (typeof fetch === 'undefined') return null;
  if (url.startsWith('data:') || url.startsWith('blob:')) return url;
  let cached = assetDataUriCache.get(url);
  if (!cached) {
    cached = (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const buf = await res.arrayBuffer();
        const mime = res.headers.get('content-type')?.split(';')[0] || guessMimeFromUrl(url);
        return `data:${mime};base64,${arrayBufferToBase64(buf)}`;
      } catch {
        return null;
      }
    })();
    assetDataUriCache.set(url, cached);
  }
  return cached;
}

async function inlineCssUrls(cssText: string, baseHref?: string): Promise<string> {
  const urlRegex = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;
  const matches = Array.from(cssText.matchAll(urlRegex));
  if (matches.length === 0) return cssText;

  const replacements = new Map<string, string>();
  await Promise.all(
    matches.map(async (m) => {
      const rawUrl = m[2].trim();
      if (!rawUrl || rawUrl.startsWith('data:') || rawUrl.startsWith('#')) return;
      let absUrl = rawUrl;
      try {
        absUrl = new URL(rawUrl, baseHref || window.location.href).href;
      } catch {
        return;
      }
      if (replacements.has(rawUrl)) return;
      const dataUri = await fetchAsDataUri(absUrl);
      if (dataUri) {
        replacements.set(rawUrl, dataUri);
      }
    }),
  );

  if (replacements.size === 0) return cssText;
  return cssText.replace(urlRegex, (full, _q, rawUrl) => {
    const trimmed = rawUrl.trim();
    const dataUri = replacements.get(trimmed);
    return dataUri ? `url('${dataUri}')` : full;
  });
}

const externalCssCache = new Map<string, Promise<string>>();

async function fetchAndInlineExternalStylesheet(href: string): Promise<string> {
  let cached = externalCssCache.get(href);
  if (!cached) {
    cached = (async () => {
      try {
        const res = await fetch(href);
        if (!res.ok) return `@import url('${href}');`;
        const rawCss = await res.text();
        return await inlineCssUrls(rawCss, href);
      } catch {
        return `@import url('${href}');`;
      }
    })();
    externalCssCache.set(href, cached);
  }
  return cached;
}

/**
 * Collecte l'ensemble des feuilles de style actives du document (CSS app, KaTeX, polices UI / Google Fonts)
 * et inline toutes les polices des modules en Base64.
 */
export async function collectActiveDocumentCss(): Promise<string> {
  const parts: string[] = [];

  if (typeof document !== 'undefined') {
    const sheets = Array.from(document.styleSheets);
    for (const sheet of sheets) {
      const ownerEl = sheet.ownerNode as HTMLElement | null;
      if (ownerEl?.id === 'sr-module-fonts') continue;
      try {
        const rules = Array.from(sheet.cssRules || []);
        const rawCss = rules.map((r) => r.cssText).join('\n');
        if (rawCss.trim()) {
          const inlined = await inlineCssUrls(rawCss, sheet.href || window.location.href);
          parts.push(inlined);
        }
      } catch {
        // Feuille cross-origin (ex: Google Fonts JetBrains Mono / Plus Jakarta Sans) :
        // on la récupère et on inline ses .woff2 en Base64
        if (sheet.href) {
          const extCss = await fetchAndInlineExternalStylesheet(sheet.href);
          if (extCss) parts.push(extCss);
        }
      }
    }
  }

  const moduleFontsCss = await getAllInlineModuleFontsCss();
  if (moduleFontsCss) {
    parts.push(moduleFontsCss);
  }

  return parts.join('\n\n');
}

// ─── DOM Cleaning & Pagination ────────────────────────────────────────────────

function sanitizeClonedNode(root: HTMLElement, liveSource?: HTMLElement): void {
  // Synchroniser et convertir les <textarea> (ex: CarnetDocumentTitle) en <div> statiques
  // car cloneNode(true) ne copie pas la propriété .value des champs contrôlés React
  if (liveSource) {
    const liveTextareas = Array.from(liveSource.querySelectorAll('textarea'));
    const clonedTextareas = Array.from(root.querySelectorAll('textarea'));
    clonedTextareas.forEach((clonedTa, idx) => {
      const liveTa = liveTextareas[idx];
      const val = liveTa ? liveTa.value : clonedTa.value || clonedTa.textContent || '';
      const div = document.createElement('div');
      div.className = clonedTa.className;
      div.style.cssText = clonedTa.style.cssText;
      div.style.height = 'auto';
      div.style.minHeight = '0';
      div.style.whiteSpace = 'pre-wrap';
      div.style.wordBreak = 'break-word';
      div.textContent = val;
      if (!val.trim()) {
        div.style.display = 'none';
      }
      clonedTa.replaceWith(div);
    });
  }

  // Réinitialiser les décalages de pagination live (car chaque page exportée est un conteneur distinct)
  root.removeAttribute('data-sr-page-pushed');
  root.removeAttribute('data-sr-live-page');
  root.removeAttribute('data-sr-sub-pushed');
  root.removeAttribute('data-sr-sub-page');
  root.removeAttribute('data-sr-split-pages');
  root.style.removeProperty('--sr-page-push');
  root
    .querySelectorAll<HTMLElement>(
      '[data-sr-page-pushed], [data-sr-live-page], [data-sr-sub-pushed], [data-sr-sub-page], [data-sr-split-pages]',
    )
    .forEach((el) => {
      el.removeAttribute('data-sr-page-pushed');
      el.removeAttribute('data-sr-live-page');
      el.removeAttribute('data-sr-sub-pushed');
      el.removeAttribute('data-sr-sub-page');
      el.removeAttribute('data-sr-split-pages');
      el.style.removeProperty('--sr-page-push');
    });

  // Supprimer les états de sélection / survol / drag sur les blocs ([data-block-id])
  const resetSelectionStyles = (el: HTMLElement) => {
    el.style.background = 'transparent';
    el.style.outline = 'none';
    el.style.boxShadow = 'none';
    el.style.opacity = '1';
    el.removeAttribute('draggable');
    // Masquer visuellement les boutons de gouttière (+, drag) sans casser l'alignement de colonne
    const firstChild = el.firstElementChild as HTMLElement | null;
    if (firstChild) {
      firstChild.querySelectorAll('button').forEach((btn) => {
        (btn as HTMLElement).style.visibility = 'hidden';
        (btn as HTMLElement).style.opacity = '0';
      });
    }
  };
  if (root.hasAttribute('data-block-id')) {
    resetSelectionStyles(root);
  }
  root.querySelectorAll<HTMLElement>('[data-block-id]').forEach(resetSelectionStyles);

  // Supprimer les éléments marqués non-exportables (barres d'outils, menus, guides, boutons hover/suppression)
  root
    .querySelectorAll('[data-no-export="true"], .sr-export-hover-anchor, .sr-export-hover-btn')
    .forEach((el) => el.remove());

  // Supprimer contentEditable et attributs d'édition
  root.querySelectorAll('[contenteditable]').forEach((el) => {
    el.removeAttribute('contenteditable');
    el.removeAttribute('spellcheck');
  });

  // Convertir les <canvas> en <img> PNG
  const canvases = Array.from(root.querySelectorAll('canvas'));
  for (const canvas of canvases) {
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const img = document.createElement('img');
      img.src = dataUrl;
      img.style.cssText = canvas.style.cssText;
      img.width = canvas.width;
      img.height = canvas.height;
      canvas.replaceWith(img);
    } catch {
      // Ignorer les canvas tainted
    }
  }
}

async function inlineImagesInElement(root: HTMLElement): Promise<void> {
  const imgs = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    imgs.map(async (img) => {
      const src = img.getAttribute('src');
      if (!src || src.startsWith('data:') || src.startsWith('blob:')) return;
      try {
        const absUrl = new URL(src, window.location.href).href;
        const dataUri = await fetchAsDataUri(absUrl);
        if (dataUri) {
          img.setAttribute('src', dataUri);
        }
      } catch {
        // ignore
      }
    }),
  );
}

function isKeepWithNextElement(el: HTMLElement): boolean {
  if (el.getAttribute('data-keep-with-next') === 'true') return true;
  if (el.classList.contains('carnet-document-title-wrapper')) return true;
  if (el.classList.contains('carnet-stage-block')) return true;
  const headingOrStage = el.querySelector(
    '.carnet-document-title-input, .carnet-stage-block, h1, h2, h3, h4, .sr-wysiwyg-h1, .sr-wysiwyg-h2, .sr-wysiwyg-h3',
  );
  if (headingOrStage && el.getBoundingClientRect().height < 160) {
    return true;
  }
  return false;
}

function collectBreakableSubItems(
  root: HTMLElement,
  maxPageH: number,
  scale: number,
): HTMLElement[] {
  const out: HTMLElement[] = [];
  const ATOMIC_TAGS = new Set(['P', 'LI', 'BLOCKQUOTE', 'PRE', 'TR', 'H1', 'H2', 'H3', 'H4', 'HR']);

  const visit = (node: HTMLElement) => {
    if (node.getAttribute('data-no-export') === 'true') return;
    const h = node.getBoundingClientRect().height / scale;
    const children = Array.from(node.children).filter((c): c is HTMLElement => c instanceof HTMLElement);

    if (
      node !== root &&
      (node.getAttribute('data-sr-page-subitem') === 'true' ||
        (ATOMIC_TAGS.has(node.tagName) && h <= maxPageH) ||
        (children.length === 0 && h <= maxPageH))
    ) {
      if (h > 0) out.push(node);
      return;
    }

    if (node !== root && h <= maxPageH * 0.45 && children.length > 0 && !node.classList.contains('scoutraider-prose')) {
      out.push(node);
      return;
    }

    if (children.length > 0) {
      for (const child of children) {
        visit(child);
      }
    } else if (node !== root && h > 0) {
      out.push(node);
    }
  };

  visit(root);
  return out;
}

function pushElementToPageStart(
  el: HTMLElement,
  attrName: 'data-sr-page-pushed' | 'data-sr-sub-pushed',
  flowRoot: HTMLElement,
  flowRect: DOMRect,
  scale: number,
  nextPageContentStart: number,
  currentTop: number,
): number {
  const rawDelta = Math.max(0, Math.round(nextPageContentStart - currentTop));
  if (rawDelta <= 0) return 0;
  el.setAttribute(attrName, 'true');
  el.style.setProperty('--sr-page-push', `${rawDelta}px`);
  const afterRect = el.getBoundingClientRect();
  const actualTop = (afterRect.top - flowRect.top) / scale;
  const drift = nextPageContentStart - actualTop;
  const finalDelta = Math.abs(drift) > 1.5 ? Math.max(0, Math.round(rawDelta + drift)) : rawDelta;
  if (finalDelta !== rawDelta) {
    el.style.setProperty('--sr-page-push', `${finalDelta}px`);
  }
  return finalDelta;
}

export interface LiveSplitHighlightBox {
  key: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

export function computeLivePagePagination(
  flowRoot: HTMLElement,
  layout: CarnetPageLayout,
): {
  pageCount: number;
  pushedItems: Array<{ el: HTMLElement; pushPx: number }>;
  splitHighlightBoxes: LiveSplitHighlightBox[];
} {
  const dims = getPageDimensions(layout);
  const separate = layout.separatePages !== false;
  const gapPx = separate ? (layout.pageGapPx ?? 24) : 0;
  const pageStridePx = dims.heightPx + gapPx;

  const candidates = Array.from(
    flowRoot.querySelectorAll<HTMLElement>('[data-sr-page-item="true"], [data-block-id]'),
  );
  const items = candidates.filter(
    (el) => !candidates.some((other) => other !== el && other.contains(el)),
  );

  // Réinitialiser les décalages précédents avant de mesurer les positions réelles
  for (const el of items) {
    el.removeAttribute('data-sr-page-pushed');
    el.removeAttribute('data-sr-live-page');
    el.removeAttribute('data-sr-split-pages');
    el.style.removeProperty('--sr-page-push');
  }
  flowRoot
    .querySelectorAll<HTMLElement>('[data-sr-sub-pushed], [data-sr-sub-page]')
    .forEach((sub) => {
      sub.removeAttribute('data-sr-sub-pushed');
      sub.removeAttribute('data-sr-sub-page');
      sub.style.removeProperty('--sr-page-push');
    });

  if (items.length === 0) {
    return { pageCount: 1, pushedItems: [], splitHighlightBoxes: [] };
  }

  const flowRect = flowRoot.getBoundingClientRect();
  const scale = flowRoot.offsetWidth > 0 ? flowRect.width / flowRoot.offsetWidth : 1;
  let currentPage = 0;
  let forceBreakBeforeNext = false;
  const pushedItems: Array<{ el: HTMLElement; pushPx: number }> = [];
  const splitHighlightBoxes: LiveSplitHighlightBox[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const isExplicitBreak = item.getAttribute('data-page-break') === 'true';

    // Mesure réelle de la position courante
    const rect = item.getBoundingClientRect();
    const currentTop = (rect.top - flowRect.top) / scale;
    const itemHeight = rect.height / scale;

    const pageContentStart = currentPage * pageStridePx + dims.marginTopPx;
    const pageContentEnd = currentPage * pageStridePx + dims.heightPx - dims.marginBottomPx;

    // Si un bloc unique (paragraphe, code ou annexe) dépasse la hauteur d'une page,
    // le découper visuellement par sous-éléments sur plusieurs pages tout en gardant un seul bloc logique
    if (!isExplicitBreak && itemHeight > dims.contentHeightPx) {
      if (forceBreakBeforeNext) {
        currentPage += 1;
        forceBreakBeforeNext = false;
        const nextStart = currentPage * pageStridePx + dims.marginTopPx;
        const delta = pushElementToPageStart(
          item,
          'data-sr-page-pushed',
          flowRoot,
          flowRect,
          scale,
          nextStart,
          currentTop,
        );
        if (delta > 0) pushedItems.push({ el: item, pushPx: delta });
      }

      const subItems = collectBreakableSubItems(item, dims.contentHeightPx, scale);
      if (subItems.length > 1) {
        const spannedPages = new Set<number>();
        for (let sIdx = 0; sIdx < subItems.length; sIdx++) {
          const sub = subItems[sIdx];
          const sRect = sub.getBoundingClientRect();
          const sTop = (sRect.top - flowRect.top) / scale;
          const sH = sRect.height / scale;
          const pStart = currentPage * pageStridePx + dims.marginTopPx;
          const pEnd = currentPage * pageStridePx + dims.heightPx - dims.marginBottomPx;
          if (sTop > pStart + 4 && sTop + sH > pEnd) {
            // Collecter tous les éléments situés sur la même ligne visuelle (ex: grille flex de glyphes)
            const rowItems: HTMLElement[] = [sub];
            for (let j = sIdx + 1; j < subItems.length; j++) {
              const nextSub = subItems[j];
              const nTop = (nextSub.getBoundingClientRect().top - flowRect.top) / scale;
              if (Math.abs(nTop - sTop) <= 6) {
                rowItems.push(nextSub);
              } else {
                break;
              }
            }

            currentPage += 1;
            const nextStart = currentPage * pageStridePx + dims.marginTopPx;
            const delta = pushElementToPageStart(
              sub,
              'data-sr-sub-pushed',
              flowRoot,
              flowRect,
              scale,
              nextStart,
              sTop,
            );
            for (let r = 1; r < rowItems.length; r++) {
              const mate = rowItems[r];
              if (delta > 0) {
                mate.setAttribute('data-sr-sub-pushed', 'true');
                mate.style.setProperty('--sr-page-push', `${delta}px`);
              }
              mate.setAttribute('data-sr-sub-page', String(currentPage));
            }
            if (delta > 0) pushedItems.push({ el: sub, pushPx: delta });
            sub.setAttribute('data-sr-sub-page', String(currentPage));
            spannedPages.add(currentPage);
            sIdx += rowItems.length - 1;
            continue;
          }
          sub.setAttribute('data-sr-sub-page', String(currentPage));
          spannedPages.add(currentPage);
        }
        const sortedPages = Array.from(spannedPages).sort((a, b) => a - b);
        if (sortedPages.length > 1) {
          item.setAttribute('data-sr-split-pages', sortedPages.join(','));
          item.setAttribute('data-sr-live-page', String(sortedPages[0]));

          // Calculer un cadre bleu distinct par page si le bloc ou une pastille active est sélectionné
          const isBlockHighlighted =
            item.getAttribute('data-sr-selected') === 'true' ||
            Boolean(item.querySelector('.sr-wysiwyg-cipher-pill.is-active, [data-sr-selected="true"]'));
          if (isBlockHighlighted) {
            for (const pIdx of sortedPages) {
              const pageSubs = subItems.filter(
                (el) => Number(el.getAttribute('data-sr-sub-page')) === pIdx,
              );
              if (pageSubs.length === 0) continue;
              let minL = Infinity;
              let minT = Infinity;
              let maxR = -Infinity;
              let maxB = -Infinity;
              for (const sub of pageSubs) {
                const sr = sub.getBoundingClientRect();
                const l = (sr.left - flowRect.left) / scale;
                const t = (sr.top - flowRect.top) / scale;
                const r = (sr.right - flowRect.left) / scale;
                const b = (sr.bottom - flowRect.top) / scale;
                if (l < minL) minL = l;
                if (t < minT) minT = t;
                if (r > maxR) maxR = r;
                if (b > maxB) maxB = b;
              }
              if (Number.isFinite(minL) && maxR > minL && maxB > minT) {
                splitHighlightBoxes.push({
                  key: `${i}-${pIdx}`,
                  left: Math.max(0, minL - 3),
                  top: Math.max(0, minT - 2),
                  width: Math.max(20, maxR - minL + 6),
                  height: Math.max(18, maxB - minT + 4),
                });
              }
            }
          }
          continue;
        }
      }
    }

    // Protection veuves/orphelines : garder les titres / étapes avec le bloc suivant
    const nextEl = items[i + 1];
    const keepWithNextReserve =
      !isExplicitBreak && nextEl && isKeepWithNextElement(item)
        ? Math.min(nextEl.getBoundingClientRect().height / scale, 72)
        : 0;

    const overflowsPage =
      !isExplicitBreak &&
      currentTop > pageContentStart + 4 &&
      currentTop + itemHeight + keepWithNextReserve > pageContentEnd;

    if (forceBreakBeforeNext || overflowsPage) {
      currentPage += 1;
      forceBreakBeforeNext = false;
      const nextPageContentStart = currentPage * pageStridePx + dims.marginTopPx;
      const delta = pushElementToPageStart(
        item,
        'data-sr-page-pushed',
        flowRoot,
        flowRect,
        scale,
        nextPageContentStart,
        currentTop,
      );
      if (delta > 0) pushedItems.push({ el: item, pushPx: delta });
    }

    item.setAttribute('data-sr-live-page', String(currentPage));

    if (isExplicitBreak) {
      forceBreakBeforeNext = true;
    }
  }

  return {
    pageCount: Math.max(1, currentPage + 1),
    pushedItems,
    splitHighlightBoxes,
  };
}

/**
 * Découpe les éléments mesurés du carnet (`[data-sr-page-item="true"]` ou `[data-block-id]`)
 * en feuilles `.sr-page-sheet` de dimensions exactes (à 96 DPI).
 * Réutilise la pagination temps réel (`data-sr-live-page`) lorsqu'elle est disponible.
 */
export function paginateElementsIntoPages(
  sourceRoot: HTMLElement,
  layout: CarnetPageLayout,
): HTMLElement[][] {
  const dims = getPageDimensions(layout);
  const candidates = Array.from(
    sourceRoot.querySelectorAll<HTMLElement>('[data-sr-page-item="true"], [data-block-id]'),
  );

  // Éviter les doublons imbriqués (ne garder que les nœuds les plus externes)
  const items = candidates.filter(
    (el) => !candidates.some((other) => other !== el && other.contains(el)),
  );

  if (items.length === 0) {
    return [[sourceRoot]];
  }

  // Fast-path : si la pagination temps réel a déjà assigné chaque bloc à sa page, la réutiliser directement
  const allHaveLivePage = items.every(
    (el) => el.getAttribute('data-page-break') === 'true' || el.hasAttribute('data-sr-live-page'),
  );
  if (allHaveLivePage) {
    const pagesMap = new Map<number, HTMLElement[]>();
    for (const item of items) {
      if (item.getAttribute('data-page-break') === 'true') continue;
      const splitAttr = item.getAttribute('data-sr-split-pages');
      if (splitAttr) {
        const splitPages = splitAttr
          .split(',')
          .map((n) => Number(n.trim()))
          .filter((n) => Number.isFinite(n));
        for (const pIdx of splitPages) {
          const clone = item.cloneNode(true) as HTMLElement;
          const blockId = item.getAttribute('data-block-id');
          if (blockId) clone.setAttribute('data-logical-block-id', blockId);
          clone.querySelectorAll<HTMLElement>('[data-sr-sub-page]').forEach((sub) => {
            if (Number(sub.getAttribute('data-sr-sub-page')) !== pIdx) {
              sub.remove();
            } else {
              sub.removeAttribute('data-sr-sub-pushed');
              sub.removeAttribute('data-sr-sub-page');
              sub.style.removeProperty('--sr-page-push');
            }
          });
          const list = pagesMap.get(pIdx) ?? [];
          list.push(clone);
          pagesMap.set(pIdx, list);
        }
        continue;
      }
      const pIdx = Number(item.getAttribute('data-sr-live-page') || '0');
      const list = pagesMap.get(pIdx) ?? [];
      list.push(item);
      pagesMap.set(pIdx, list);
    }
    const sorted = Array.from(pagesMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, list]) => list)
      .filter((list) => list.length > 0);
    if (sorted.length > 0) {
      return sorted;
    }
  }

  const sourceRect = sourceRoot.getBoundingClientRect();
  const scale = sourceRoot.offsetWidth > 0 ? sourceRect.width / sourceRoot.offsetWidth : 1;
  const pages: HTMLElement[][] = [[]];
  let currentHeight = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.getAttribute('data-page-break') === 'true') {
      if (pages[pages.length - 1].length > 0) {
        pages.push([]);
        currentHeight = 0;
      }
      continue;
    }

    const rect = item.getBoundingClientRect();
    const style = window.getComputedStyle(item);
    // Ignorer la marge artificielle de séparation live (--sr-page-push)
    const isPushed = item.getAttribute('data-sr-page-pushed') === 'true';
    const marginTop = isPushed ? 0 : (parseFloat(style.marginTop) || 0);
    const marginBottom = parseFloat(style.marginBottom) || 0;
    const itemHeight = rect.height / scale + marginTop + marginBottom;

    const nextEl = items[i + 1];
    const keepWithNextReserve =
      nextEl && isKeepWithNextElement(item)
        ? Math.min(nextEl.getBoundingClientRect().height / scale, 72)
        : 0;

    if (
      pages[pages.length - 1].length > 0 &&
      currentHeight + itemHeight + keepWithNextReserve > dims.contentHeightPx
    ) {
      pages.push([]);
      currentHeight = 0;
    }

    pages[pages.length - 1].push(item);
    currentHeight += itemHeight;
  }

  return pages.filter((p) => p.length > 0);
}

export function buildPaperThemeVarsCss(paperTheme: 'paper' | 'app'): string {
  if (paperTheme !== 'paper') return '';
  return `
    .sr-page-sheet[data-paper-theme="paper"] {
      --bg: #ffffff;
      --bg-base: #ffffff;
      --bg-dark: #f4f4f5;
      --bg-panel: #f4f4f5;
      --bg-surface: #f8fafc;
      --bg-elevated: #ffffff;
      --bg-hover: #f1f5f9;
      --bg-active: #e2e8f0;
      --bg-app: #ffffff;
      --bg-border: #e2e8f0;
      --border-subtle: #e2e8f0;
      --border-default: #cbd5e1;
      --border-strong: #94a3b8;
      --text-primary: #09090b;
      --text-bright: #09090b;
      --text-main: #09090b;
      --text-default: #18181b;
      --text-secondary: #3f3f46;
      --text-dim: #52525b;
      --text-muted: #52525b;
      --accent-hover: #1d4ed8;
      --accent-transparent: rgba(37, 99, 235, 0.10);
      --semantic-green: #15803d;
      --semantic-success: #15803d;
      --semantic-orange: #b45309;
      --semantic-warning: #b45309;
      --semantic-red: #dc2626;
      --semantic-danger: #dc2626;
      --selection-bg: #dbeafe;
      --selection-text: #09090b;
      --code-bg: rgba(15, 23, 42, 0.06);
      --surface-tint: rgba(15, 23, 42, 0.03);
      --glass-bg: #ffffff;
      --glass-border: #e2e8f0;
      background: #ffffff;
      color: #09090b;
    }
    .sr-page-sheet[data-paper-theme="paper"] .carnet-document-title-input::placeholder {
      color: rgba(9, 9, 11, 0.25) !important;
    }
    .sr-page-sheet[data-paper-theme="paper"] .font-mono-tag,
    .sr-page-sheet[data-paper-theme="paper"] [data-cipher="code"] {
      background: rgba(15, 23, 42, 0.06);
      color: #09090b;
    }
  `;
}

function buildHeaderFooterBandElement(
  kind: 'header' | 'footer',
  cfg: PageHeaderFooterConfig | undefined,
  layout: CarnetPageLayout,
  ctx: { title: string; subtitle?: string; page: number; pages: number },
): HTMLElement | null {
  const effectiveCfg: PageHeaderFooterConfig = cfg ?? (kind === 'header' ? DEFAULT_PAGE_HEADER : DEFAULT_PAGE_FOOTER);
  const isEnabled =
    kind === 'footer'
      ? (cfg ? cfg.enabled : layout.showPageNumbers !== false)
      : effectiveCfg.enabled;
  if (!isEnabled) return null;
  if (ctx.page === 1 && effectiveCfg.showOnFirstPage === false) return null;

  const leftTxt = resolveHeaderFooterTokens(effectiveCfg.left, ctx);
  const centerTxt = resolveHeaderFooterTokens(effectiveCfg.center, ctx);
  const rightTxt = resolveHeaderFooterTokens(effectiveCfg.right, ctx);
  if (!leftTxt && !centerTxt && !rightTxt) return null;

  const band = document.createElement('div');
  band.className = kind === 'header' ? 'sr-page-header' : 'sr-page-footer';
  band.style.position = 'absolute';
  band.style.left = `${layout.marginsMm.left}mm`;
  band.style.right = `${layout.marginsMm.right}mm`;
  if (kind === 'header') {
    band.style.top = `${Math.max(4, Math.min(layout.marginsMm.top - 7, layout.marginsMm.top * 0.45))}mm`;
    if (effectiveCfg.showBorder) {
      band.style.borderBottom = '1px solid var(--border-subtle, #e2e8f0)';
      band.style.paddingBottom = '2mm';
    }
  } else {
    band.style.bottom = `${Math.max(4, Math.min(layout.marginsMm.bottom - 7, layout.marginsMm.bottom * 0.45))}mm`;
    if (effectiveCfg.showBorder) {
      band.style.borderTop = '1px solid var(--border-subtle, #e2e8f0)';
      band.style.paddingTop = '2mm';
    }
  }
  band.style.display = 'grid';
  band.style.gridTemplateColumns = '1fr auto 1fr';
  band.style.alignItems = 'center';
  band.style.gap = '8px';
  band.style.fontSize = `${effectiveCfg.fontSizePt ?? 8.5}pt`;
  band.style.fontFamily = 'var(--font-ui, sans-serif)';
  band.style.color = effectiveCfg.color || 'var(--text-dim, #52525b)';
  band.style.pointerEvents = 'none';

  const makeSlot = (text: string, align: 'left' | 'center' | 'right') => {
    const s = document.createElement('span');
    s.textContent = text;
    s.style.textAlign = align;
    s.style.whiteSpace = 'nowrap';
    s.style.overflow = 'hidden';
    s.style.textOverflow = 'ellipsis';
    return s;
  };
  band.appendChild(makeSlot(leftTxt, 'left'));
  band.appendChild(makeSlot(centerTxt, 'center'));
  band.appendChild(makeSlot(rightTxt, 'right'));
  return band;
}

/**
 * Construit un document HTML5 autonome pixel-par-pixel à partir du DOM live du carnet.
 */
export async function buildPixelPerfectHtmlPages(
  sourceRoot: HTMLElement,
  layout: CarnetPageLayout,
  title: string,
  subtitle?: string,
): Promise<{ fullHtml: string; pageHtmlList: string[]; dims: ComputedPageDimensions }> {
  const dims = getPageDimensions(layout);
  const allCss = await collectActiveDocumentCss();
  const paginatedGroups = paginateElementsIntoPages(sourceRoot, layout);
  const totalPages = paginatedGroups.length;
  const gutterShift = sourceRoot.getAttribute('data-gutter-shift') || '0px';

  const buildSheetElement = (items: HTMLElement[], pageIndex: number): string => {
    const sheet = document.createElement('div');
    sheet.className = 'sr-page-sheet sr-export-clean';
    sheet.setAttribute('data-paper-theme', layout.paperTheme || 'paper');
    sheet.style.width = `${dims.widthMm}mm`;
    sheet.style.height = `${dims.heightMm}mm`;
    sheet.style.padding = `${layout.marginsMm.top}mm ${layout.marginsMm.right}mm ${layout.marginsMm.bottom}mm ${layout.marginsMm.left}mm`;
    sheet.style.boxSizing = 'border-box';
    sheet.style.position = 'relative';
    sheet.style.overflow = 'hidden';
    sheet.style.pageBreakAfter = pageIndex < totalPages - 1 ? 'always' : 'auto';
    sheet.style.breakAfter = pageIndex < totalPages - 1 ? 'page' : 'auto';

    const ctx = { title, subtitle, page: pageIndex + 1, pages: totalPages };
    const headerEl = buildHeaderFooterBandElement('header', layout.header, layout, ctx);
    if (headerEl) sheet.appendChild(headerEl);

    const contentWrap = document.createElement('div');
    if (gutterShift !== '0px') {
      contentWrap.style.marginLeft = `-${gutterShift}`;
      contentWrap.style.width = `calc(100% + ${gutterShift})`;
    }

    for (const item of items) {
      const clone = item.cloneNode(true) as HTMLElement;
      sanitizeClonedNode(clone, item);
      if (!layout.showStageBadgesInExport) {
        clone.querySelectorAll('.carnet-stage-block').forEach((el) => el.remove());
        if (clone.classList.contains('carnet-stage-block')) continue;
      }
      contentWrap.appendChild(clone);
    }
    sheet.appendChild(contentWrap);

    const footerEl = buildHeaderFooterBandElement('footer', layout.footer, layout, ctx);
    if (footerEl) sheet.appendChild(footerEl);

    return sheet.outerHTML;
  };

  // Inline images in cloned sheets
  const tempWrap = document.createElement('div');
  const rawSheetsHtml = paginatedGroups.map((group, idx) => buildSheetElement(group, idx));
  tempWrap.innerHTML = rawSheetsHtml.join('\n');
  await inlineImagesInElement(tempWrap);

  const sheetNodes = Array.from(tempWrap.children) as HTMLElement[];
  const baseStyles = `
${allCss}

${buildPaperThemeVarsCss(layout.paperTheme || 'paper')}

@page {
  size: ${dims.widthMm}mm ${dims.heightMm}mm;
  margin: 0;
}

html, body {
  margin: 0;
  padding: 0;
  background: ${layout.paperTheme === 'paper' ? '#ffffff' : 'var(--bg-base, #09090B)'};
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}

.sr-export-clean [data-no-export="true"] {
  display: none !important;
}

.sr-page-sheet .carnet-document-title-input {
  font-size: 38px !important;
  line-height: 1.15 !important;
}

.sr-export-clean [data-block-id],
.sr-export-clean .sr-computed-line-body {
  background: transparent !important;
  outline: none !important;
  box-shadow: none !important;
  opacity: 1 !important;
}

.sr-page-sheet.sr-export-clean .carnet-step-row > .block-gutter {
  width: 52px !important;
  min-width: 52px !important;
}

.sr-page-sheet.sr-export-clean [data-block-id] {
  padding-right: 0 !important;
}

.sr-export-clean .sr-step-band {
  background: transparent !important;
}

.sr-export-clean .sr-step-inner {
  max-width: 100% !important;
  padding: 2px 0 !important;
}

.sr-export-clean .carnet-stage-block button {
  left: 10px !important;
  box-shadow: none !important;
  opacity: 1 !important;
}

.sr-page-footer {
  position: absolute;
  bottom: 6mm;
  left: 0;
  right: 0;
  text-align: center;
  font-size: 9pt;
  font-family: var(--font-ui, sans-serif);
  color: var(--text-dim, #71717a);
  pointer-events: none;
}
`;

  const wrapHtml = (bodyHtml: string) => `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8" />
<title>${title.replace(/</g, '&lt;')}</title>
<style>${baseStyles}</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;

  return {
    fullHtml: wrapHtml(sheetNodes.map((n) => n.outerHTML).join('\n')),
    pageHtmlList: sheetNodes.map((n) => wrapHtml(n.outerHTML)),
    dims,
  };
}

// ─── Export Dispatchers ───────────────────────────────────────────────────────

export async function exportCarnetPixelPerfect(
  sourceRoot: HTMLElement,
  format: 'pdf' | 'html' | 'png',
  layout: CarnetPageLayout,
  title: string,
): Promise<boolean> {
  const safeName =
    (title || 'Carnet').trim().replace(/[/\\?%*:|"<>]/g, '_').replace(/\s+/g, '_') || 'Carnet';

  const { fullHtml, pageHtmlList, dims } = await buildPixelPerfectHtmlPages(
    sourceRoot,
    layout,
    title,
  );

  const api = typeof window !== 'undefined' ? (window as any).electronAPI : null;

  if (format === 'html') {
    if (api?.showSaveDialog && api?.writeFile) {
      const outPath = await api.showSaveDialog(`${safeName}.html`, 'html');
      if (!outPath) return false;
      await api.writeFile(outPath, fullHtml);
      return true;
    }
    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${safeName}.html`;
    a.click();
    URL.revokeObjectURL(a.href);
    return true;
  }

  if (format === 'pdf') {
    if (api?.showSaveDialog && api?.convertHtmlToPdf) {
      const outPath = await api.showSaveDialog(`${safeName}.pdf`, 'pdf');
      if (!outPath) return false;
      // Toujours utiliser le moteur Chromium (`electron`) pour le rendu pixel-par-pixel identique
      const res = await api.convertHtmlToPdf(fullHtml, outPath, 'electron');
      if (!res?.success) {
        throw new Error(res?.error || 'Échec export PDF Chromium');
      }
      return true;
    }

    // Fallback Web : impression native navigateur dans une fenêtre/iframe isolée
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(fullHtml);
      doc.close();
      await new Promise((r) => setTimeout(r, 350));
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => iframe.remove(), 1500);
    }
    return true;
  }

  if (format === 'png') {
    if (api?.showSaveDialog && api?.captureHtmlToPng) {
      const basePath = await api.showSaveDialog(`${safeName}.png`, 'png');
      if (!basePath) return false;
      for (let i = 0; i < pageHtmlList.length; i++) {
        const outPath =
          pageHtmlList.length === 1
            ? basePath
            : basePath.replace(/\.png$/i, `_page_${i + 1}.png`);
        const res = await api.captureHtmlToPng(
          pageHtmlList[i],
          outPath,
          Math.round(dims.widthPx),
          Math.round(dims.heightPx),
          2,
        );
        if (!res?.success) {
          throw new Error(res?.error || `Échec export PNG page ${i + 1}`);
        }
      }
      return true;
    }

    // Fallback Web : téléchargement HTML si capturePage indisponible
    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${safeName}_pages.html`;
    a.click();
    URL.revokeObjectURL(a.href);
    return true;
  }

  return false;
}
