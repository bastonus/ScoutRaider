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
import { buildModuleFontCss, getAllInlineModuleFontsCss } from './moduleFontLoader';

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

/**
 * Écart visuel entre deux feuilles. Un minimum non nul évite que deux pages
 * paraissent collées lorsqu'une ancienne mise en page contient `pageGapPx: 0`
 * ou une valeur trop faible.
 */
export function resolvePageGapPx(layout: CarnetPageLayout, zoom = 1): number {
  if (layout.separatePages === false) return 0;
  const base = Math.max(16, layout.pageGapPx ?? 24);
  const safeZoom = zoom > 0 ? zoom : 1;
  // Conserver un écart visuel minimal même lorsque la page est dézoomée.
  return Math.max(base, 16 / safeZoom);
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

export interface CollectCssOptions {
  /**
   * Encode les polices et images en Base64 pour un document 100 % autonome.
   * `false` conserve les URLs d'origine : la mise en page est identique mais
   * la collecte est quasi instantanée (aperçu écran).
   */
  inlineAssets?: boolean;
}

/**
 * Collecte l'ensemble des feuilles de style actives du document (CSS app, KaTeX, polices UI / Google Fonts).
 * L'encodage Base64 des polices/images est différé : il n'est effectué qu'au
 * moment de l'export réel (`inlineAssets: true`).
 */
export async function collectActiveDocumentCss(
  options: CollectCssOptions = {},
): Promise<string> {
  const inlineAssets = options.inlineAssets !== false;
  const parts: string[] = [];
  // Les @import doivent précéder toutes les autres règles CSS.
  const imports: string[] = [];

  if (typeof document !== 'undefined') {
    const sheets = Array.from(document.styleSheets);
    for (const sheet of sheets) {
      const ownerEl = sheet.ownerNode as HTMLElement | null;
      // Les polices des modules sont ajoutées plus bas : soit encodées en
      // Base64 (export), soit laissées en URLs (aperçu).
      if (ownerEl?.id === 'sr-module-fonts') continue;
      try {
        const rules = Array.from(sheet.cssRules || []);
        const rawCss = rules.map((r) => r.cssText).join('\n');
        if (rawCss.trim()) {
          parts.push(
            inlineAssets
              ? await inlineCssUrls(rawCss, sheet.href || window.location.href)
              : rawCss,
          );
        }
      } catch {
        // Feuille cross-origin (ex: Google Fonts JetBrains Mono / Plus Jakarta Sans) :
        // on la récupère puis on encode ses .woff2 en Base64 uniquement à l'export.
        if (sheet.href) {
          if (inlineAssets) {
            const extCss = await fetchAndInlineExternalStylesheet(sheet.href);
            if (extCss) parts.push(extCss);
          } else {
            imports.push(`@import url('${sheet.href}');`);
          }
        }
      }
    }
  }

  let moduleFontsCss = '';
  if (inlineAssets) {
    moduleFontsCss = await getAllInlineModuleFontsCss();
  } else if (typeof document !== 'undefined') {
    // Aperçu : réutilise la feuille `#sr-module-fonts` déjà chargée par l'app
    // (URLs directes, aucune lecture/encodage de fichier).
    moduleFontsCss = document.getElementById('sr-module-fonts')?.textContent || '';
  }
  if (!moduleFontsCss && !inlineAssets) {
    moduleFontsCss = buildModuleFontCss();
  }
  if (moduleFontsCss) {
    parts.push(moduleFontsCss);
  }

  return [imports.join('\n'), parts.join('\n\n')].filter(Boolean).join('\n\n');
}

// ─── DOM Cleaning & Pagination ────────────────────────────────────────────────

export function sanitizeClonedNode(root: HTMLElement, liveSource?: HTMLElement): void {
  // Synchroniser et convertir les <textarea> (ex: CarnetDocumentTitle) en <div> statiques
  // car cloneNode(true) ne copie pas la propriété .value des champs contrôlés React
  if (liveSource) {
    const liveTextareas = Array.from(liveSource.querySelectorAll('textarea'));
    const clonedTextareas = Array.from(root.querySelectorAll('textarea'));
    clonedTextareas.forEach((clonedTa, idx) => {
      const liveTa = liveTextareas[idx];
      const val = liveTa ? liveTa.value : clonedTa.value || clonedTa.textContent || '';
      const liveHeight = liveTa ? liveTa.offsetHeight : clonedTa.offsetHeight;
      const div = document.createElement('div');
      div.className = clonedTa.className;
      div.style.cssText = clonedTa.style.cssText;
      // Conserver exactement la hauteur du champ live : le clone doit garder
      // le même flux vertical pour que les marges de page restent correctes.
      div.style.height = `${liveHeight}px`;
      div.style.minHeight = `${liveHeight}px`;
      div.style.boxSizing = 'border-box';
      div.style.whiteSpace = 'pre-wrap';
      div.style.wordBreak = 'break-word';
      div.style.overflow = 'hidden';
      div.textContent = val;
      clonedTa.replaceWith(div);
    });
  }

  // Les décalages de pagination live (`--sr-page-push`) sont conservés :
  // ils font partie du moteur de mise en page partagé entre édition et export.
  // Seuls les états de sélection/survol sont neutralisés plus bas.

  // Les éléments d'interface qui participent au flux (barre d'actions du titre,
  // saut de page, etc.) sont masqués mais conservent leur place. Ainsi le flux
  // de l'export reste identique au flux édité, marges comprises.
  root.querySelectorAll<HTMLElement>('[data-no-export="true"]').forEach((el) => {
    el.style.visibility = 'hidden';
    el.style.pointerEvents = 'none';
  });

  // Les éléments flottants/absolus peuvent être supprimés sans impacter le flux.
  const removableSelector = [
    '.sr-export-hover-anchor',
    '.sr-export-hover-btn',
    '.sr-block-edit-toolbar',
    '.sr-multi-selection-toolbar',
    '.sr-selection-bubble',
    '.sr-popup-backdrop',
    '[role="menu"]',
    '[role="listbox"]',
    '.carnet-stage-block',
    '.leaflet-control-zoom',
    '.leaflet-control-layers',
    '.leaflet-control-fullscreen',
    '.leaflet-control-measure',
    '.leaflet-control-draw',
    '.leaflet-control-edit',
    '.leaflet-control-search',
    '.leaflet-control-geocoder',
    '.leaflet-control-ruler',
    '.leaflet-control-mouseposition',
    '.leaflet-control-coordinates',
    '.leaflet-control-custom',
    '.leaflet-control-minimap',
  ].join(',');
  root.querySelectorAll(removableSelector).forEach((el) => el.remove());

  root.querySelectorAll<HTMLElement>('.block-gutter').forEach((gutter) => {
    gutter.innerHTML = '';
    gutter.style.opacity = '1';
    gutter.style.visibility = 'hidden';
    gutter.style.pointerEvents = 'none';
  });

  // Réinitialiser les états de sélection / survol / drag sur tous les blocs et lignes.
  const resetInteractionStyles = (el: HTMLElement) => {
    el.style.background = 'transparent';
    el.style.outline = 'none';
    el.style.boxShadow = 'none';
    el.style.opacity = '1';
    el.style.cursor = 'default';
    el.style.pointerEvents = 'none';
    el.style.zIndex = 'auto';
    el.removeAttribute('draggable');
    el.removeAttribute('data-sr-selected');
    el.removeAttribute('data-sr-hovered');
  };
  root
    .querySelectorAll<HTMLElement>(
      '[data-block-id], .carnet-step-row, .sr-computed-line-group, .sr-step-band, [data-sr-selected]',
    )
    .forEach(resetInteractionStyles);
  if (root.hasAttribute('data-block-id')) resetInteractionStyles(root);

  // Supprimer contentEditable et attributs d'édition
  root.querySelectorAll('[contenteditable]').forEach((el) => {
    el.removeAttribute('contenteditable');
    el.removeAttribute('spellcheck');
  });

  // Le rendu différé `content-visibility` sert uniquement à l'éditeur : dans
  // un export (PDF/PNG/HTML), il pourrait laisser des pages vides.
  root.querySelectorAll<HTMLElement>('[data-block-content]').forEach((el) => {
    el.style.removeProperty('content-visibility');
    el.style.removeProperty('contain-intrinsic-size');
  });

  // Les tuiles Leaflet apparaissent en fondu : au moment de l'export, leur
  // opacité inline peut encore valoir 0 et la carte devient blanche. On fige
  // les tuiles visibles à opacité 1 dans le clone.
  root
    .querySelectorAll<HTMLElement>(
      'img.leaflet-tile, .leaflet-layer, .leaflet-tile-container, .leaflet-tile-pane',
    )
    .forEach((el) => {
      if (el.classList.contains('leaflet-layer') && el.querySelectorAll('img.leaflet-tile').length === 0) {
        return;
      }
      el.style.opacity = '1';
      el.style.visibility = 'visible';
    });

  // Convertir les <canvas> en <img> PNG (en lisant le canvas live, car cloneNode
  // ne recopie pas le bitmap).
  const liveCanvases = liveSource ? Array.from(liveSource.querySelectorAll('canvas')) : [];
  const canvases = Array.from(root.querySelectorAll('canvas'));
  canvases.forEach((canvas, idx) => {
    try {
      const sourceCanvas = liveCanvases[idx] ?? canvas;
      const dataUrl = sourceCanvas.toDataURL('image/png');
      const img = document.createElement('img');
      img.src = dataUrl;
      img.style.cssText = canvas.style.cssText;
      img.width = canvas.width;
      img.height = canvas.height;
      canvas.replaceWith(img);
    } catch {
      // Ignorer les canvas tainted
    }
  });

  // Neutraliser tout reste d'interaction (liens, boutons, champs).
  root.querySelectorAll<HTMLElement>('a, button, input, select, textarea').forEach((el) => {
    el.style.pointerEvents = 'none';
    el.removeAttribute('tabindex');
  });
}

interface ParsedTileUrl {
  z: number;
  x: number;
  y: number;
  rewrite: (z: number, x: number, y: number) => string;
}

/** Reconnaît les URLs de tuiles WMTS (IGN) et XYZ (OSM/Mapy). */
function parseTileUrl(src: string): ParsedTileUrl | null {
  try {
    const url = new URL(src, window.location.href);
    const params = url.searchParams;
    const findParam = (names: string[]) => {
      for (const [key, value] of params.entries()) {
        if (names.includes(key.toLowerCase())) return { key, value };
      }
      return null;
    };
    const zParam = findParam(['tilematrix', 'z']);
    const yParam = findParam(['tilerow', 'y']);
    const xParam = findParam(['tilecol', 'x']);
    if (
      zParam && yParam && xParam &&
      /^\d+$/.test(zParam.value) && /^\d+$/.test(yParam.value) && /^\d+$/.test(xParam.value)
    ) {
      return {
        z: Number(zParam.value),
        x: Number(xParam.value),
        y: Number(yParam.value),
        rewrite: (z, x, y) => {
          params.set(zParam.key, String(z));
          params.set(yParam.key, String(y));
          params.set(xParam.key, String(x));
          return url.toString();
        },
      };
    }

    const match = url.pathname.match(/\/(\d+)\/(\d+)\/(\d+)(\.[a-z0-9]+)?$/i);
    if (match) {
      const extension = match[4] || '';
      return {
        z: Number(match[1]),
        x: Number(match[2]),
        y: Number(match[3]),
        rewrite: (z, x, y) => {
          url.pathname = url.pathname.replace(
            /\/(\d+)\/(\d+)\/(\d+)(\.[a-z0-9]+)?$/i,
            `/${z}/${x}/${y}${extension}`,
          );
          return url.toString();
        },
      };
    }
  } catch {
    // URL relative ou invalide
  }
  return null;
}

/**
 * Astuce haute résolution : pour chaque tuile affichée au zoom Z, on télécharge
 * les sous-tuiles au zoom Z+2 et on les affiche à leur taille réelle (÷4).
 * Le PDF embarque donc 4× plus de détail sans changer l'échelle de la carte.
 */
function upgradeLeafletTileResolution(root: HTMLElement, boost = 2): void {
  const tiles = Array.from(root.querySelectorAll<HTMLImageElement>('img.leaflet-tile'));
  // Garde-fou mémoire/temps : on réduit le suréchantillonnage si le document
  // contient beaucoup de cartes.
  const effectiveBoost = tiles.length > 150 ? 0 : tiles.length > 40 ? Math.min(boost, 1) : boost;
  for (const tile of tiles) {
    const src = tile.getAttribute('src');
    if (!src || src.startsWith('data:')) continue;
    const parsed = parseTileUrl(src);
    if (!parsed) continue;

    const host = tile.closest<HTMLElement>('[data-map-max-zoom]');
    const maxZoom = host ? Number(host.getAttribute('data-map-max-zoom')) || 19 : 19;
    const targetZ = Math.min(maxZoom, parsed.z + effectiveBoost);
    const factor = Math.pow(2, targetZ - parsed.z);
    if (factor <= 1) continue;

    const wrapper = document.createElement('div');
    wrapper.className = tile.className;
    wrapper.style.cssText = tile.style.cssText;
    wrapper.style.position = 'absolute';
    wrapper.style.width = tile.style.width || '256px';
    wrapper.style.height = tile.style.height || '256px';
    wrapper.style.overflow = 'hidden';
    wrapper.style.pointerEvents = 'none';

    for (let row = 0; row < factor; row++) {
      for (let col = 0; col < factor; col++) {
        const sub = document.createElement('img');
        sub.setAttribute(
          'src',
          parsed.rewrite(targetZ, parsed.x * factor + col, parsed.y * factor + row),
        );
        sub.alt = '';
        sub.style.position = 'absolute';
        sub.style.left = `${(col * 100) / factor}%`;
        sub.style.top = `${(row * 100) / factor}%`;
        sub.style.width = `${100 / factor}%`;
        sub.style.height = `${100 / factor}%`;
        sub.style.maxWidth = 'none';
        sub.style.maxHeight = 'none';
        wrapper.appendChild(sub);
      }
    }
    tile.replaceWith(wrapper);
  }
}

async function inlineImagesInElement(root: HTMLElement): Promise<void> {
  const cache = new Map<string, Promise<string | null>>();
  const imgs = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    imgs.map(async (img) => {
      const src = img.getAttribute('src');
      if (!src || src.startsWith('data:') || src.startsWith('blob:')) return;
      try {
        const absUrl = new URL(src, window.location.href).href;
        let pending = cache.get(absUrl);
        if (!pending) {
          pending = fetchAsDataUri(absUrl);
          cache.set(absUrl, pending);
        }
        const dataUri = await pending;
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

const CODE_LINE_SELECTOR = '[data-sr-code-line="true"], .sr-code-line';
const CIPHER_INLINE_SELECTOR = '.cipher-inline, .sr-cipher-pill-output';
const CIPHER_TOKEN_GROUP_CLASS = 'sr-cipher-token-group';
const CIPHER_LINE_CLASS = 'sr-cipher-line';

/**
 * Découpe un bloc de code en lignes mesurables, avec une numérotation continue.
 * Le bloc reste un seul bloc logique : seules les lignes deviennent des unités
 * de fragmentation.
 */
function ensureCodeLineElements(root: HTMLElement, maxPageH: number, scale: number): void {
  root.querySelectorAll<HTMLElement>('pre').forEach((pre) => {
    if (pre.querySelector(CODE_LINE_SELECTOR)) return;
    const preHeight = pre.getBoundingClientRect().height / scale;
    if (preHeight <= 0) return;
    const code = pre.querySelector('code') ?? pre;
    if (code.children.length > 0) return;
    const text = (code.textContent ?? '').replace(/\r\n?/g, '\n');
    if (!text) return;
    void maxPageH;
    const lines = text.split('\n');
    code.textContent = '';
    lines.forEach((line, index) => {
      const span = document.createElement('span');
      span.className = 'sr-code-line';
      span.setAttribute('data-sr-code-line', 'true');
      span.setAttribute('data-sr-line-index', String(index + 1));
      span.textContent = line.length > 0 ? line : '\u200b';
      code.appendChild(span);
    });
  });
}

/**
 * Regroupe les jetons d'un chiffrement inline long en unités sûres :
 *   - d'abord une lettre / un symbole complet (jamais couper `---` en `--` + `-`) ;
 *   - puis une ligne visuelle complète (jamais couper au milieu d'une ligne).
 *
 * Les groupes sont des blocs, ce qui permet à la pagination de les déplacer
 * avec une marge réelle et de les poser exactement en haut de la page suivante.
 */
function ensureCipherLineElements(root: HTMLElement, maxPageH: number, scale: number): void {
  root.querySelectorAll<HTMLElement>(CIPHER_INLINE_SELECTOR).forEach((cipher) => {
    if (cipher.getAttribute('data-sr-cipher-lines') === 'true') return;

    // `.sr-cipher-pill-output` (pastille active de l'éditeur WYSIWYG) enveloppe
    // le rendu dans un span : descendre jusqu'au conteneur qui porte réellement
    // les jetons et le guide de décodage.
    let container = cipher;
    while (container.children.length === 1 && container.firstElementChild instanceof HTMLElement) {
      const child = container.firstElementChild as HTMLElement;
      if (child.children.length === 0) break;
      if (child.classList.contains(CIPHER_TOKEN_GROUP_CLASS) || child.classList.contains(CIPHER_LINE_CLASS)) break;
      container = child;
    }
    if (container.getAttribute('data-sr-cipher-lines') === 'true') return;

    // Mesurer le plus haut des deux : un wrapper inline peut avoir une hauteur
    // de ligne alors que son enfant inline-block porte tout le code.
    const height =
      Math.max(
        cipher.getBoundingClientRect().height,
        container.getBoundingClientRect().height,
      ) / scale;
    if (height <= maxPageH) return;

    const childNodes = Array.from(container.childNodes);
    // On ne transforme que les rendus composés de spans générés ; tout texte
    // direct non trivial est laissé intact pour ne pas altérer le contenu.
    if (childNodes.some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim())) {
      return;
    }
    let tokenNodes = childNodes.filter(
      (n): n is HTMLElement => n.nodeType === Node.ELEMENT_NODE && (n as HTMLElement).tagName !== 'BR',
    );
    if (tokenNodes.length < 4) return;

    const insertBeforeSafe = (wrap: HTMLElement, reference: HTMLElement) => {
      if (reference.parentNode === container) container.insertBefore(wrap, reference);
      else container.appendChild(wrap);
    };

    // 1. Regrouper les symboles d'une même lettre Morse (séparateur « / »).
    const hasMorseSeparators = tokenNodes.some((n) => (n.textContent ?? '').includes('/'));
    if (hasMorseSeparators) {
      const letterGroups: HTMLElement[][] = [];
      let current: HTMLElement[] = [];
      for (const token of tokenNodes) {
        current.push(token);
        if ((token.textContent ?? '').includes('/')) {
          letterGroups.push(current);
          current = [];
        }
      }
      if (current.length > 0) letterGroups.push(current);
      if (letterGroups.length > 1) {
        for (const group of letterGroups) {
          const wrap = document.createElement('span');
          wrap.className = CIPHER_TOKEN_GROUP_CLASS;
          wrap.style.display = 'inline-block';
          wrap.style.whiteSpace = 'nowrap';
          wrap.style.overflowWrap = 'normal';
          wrap.style.wordBreak = 'normal';
          insertBeforeSafe(wrap, group[0]);
          for (const token of group) wrap.appendChild(token);
        }
        tokenNodes = Array.from(container.children).filter(
          (n): n is HTMLElement => n instanceof HTMLElement && n.tagName !== 'BR',
        );
      }
    }

    // 2. Regrouper les jetons par ligne visuelle.
    type LineGroup = { top: number; nodes: HTMLElement[] };
    const lines: LineGroup[] = [];
    let currentLine: LineGroup | null = null;
    for (const token of tokenNodes) {
      const rect = token.getBoundingClientRect();
      const top = rect.top / scale;
      if (!currentLine || Math.abs(top - currentLine.top) > 4) {
        currentLine = { top, nodes: [token] };
        lines.push(currentLine);
      } else {
        currentLine.nodes.push(token);
      }
    }
    if (lines.length < 2) return;

    for (const line of lines) {
      const wrap = document.createElement('span');
      wrap.className = CIPHER_LINE_CLASS;
      wrap.setAttribute('data-sr-page-subitem', 'true');
      wrap.style.display = 'block';
      wrap.style.whiteSpace = 'nowrap';
      wrap.style.overflowWrap = 'normal';
      wrap.style.wordBreak = 'normal';
      wrap.style.margin = '0';
      wrap.style.padding = '0';
      wrap.style.lineHeight = 'inherit';
      wrap.style.fontSize = 'inherit';
      wrap.style.letterSpacing = 'inherit';
      insertBeforeSafe(wrap, line.nodes[0]);
      for (const node of line.nodes) wrap.appendChild(node);
    }
    container.querySelectorAll<HTMLElement>(':scope > br').forEach((br) => {
      br.style.display = 'none';
      br.setAttribute('data-sr-hidden-br', 'true');
    });
    cipher.setAttribute('data-sr-cipher-lines', 'true');
    container.setAttribute('data-sr-cipher-lines', 'true');
    container.setAttribute('data-sr-cipher-lines', 'true');
  });
}




/**
 * Annule les transformations DOM faites uniquement pour la pagination.
 * Indispensable pour que le mode « sans pages » retrouve le rendu flux normal.
 */
export function clearPageModeDomMutations(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>(`.${CIPHER_LINE_CLASS}`).forEach((wrap) => {
    // Le wrapper peut avoir été détaché par un rendu React entre-temps :
    // replaceWith est sans risque et évite les removeChild hors parent.
    if (!wrap.parentNode) return;
    wrap.replaceWith(...Array.from(wrap.childNodes));
  });
  root.querySelectorAll<HTMLElement>(`.${CIPHER_TOKEN_GROUP_CLASS}`).forEach((wrap) => {
    if (!wrap.parentNode) return;
    wrap.replaceWith(...Array.from(wrap.childNodes));
  });
  root.querySelectorAll<HTMLElement>('[data-sr-cipher-lines]').forEach((el) => {
    el.removeAttribute('data-sr-cipher-lines');
  });
  root.querySelectorAll<HTMLElement>('[data-sr-hidden-br]').forEach((el) => {
    el.style.removeProperty('display');
    el.removeAttribute('data-sr-hidden-br');
  });
  root.querySelectorAll<HTMLElement>('[data-sr-gutter-overflow]').forEach((el) => {
    el.removeAttribute('data-sr-gutter-overflow');
  });

  root.querySelectorAll<HTMLElement>('pre').forEach((pre) => {
    const container = pre.querySelector('code') ?? pre;
    const lines = Array.from(container.querySelectorAll<HTMLElement>(':scope > .sr-code-line'));
    if (lines.length === 0) return;
    container.textContent = lines
      .map((line) => (line.textContent === '\u200b' ? '' : line.textContent ?? ''))
      .join('\n');
  });

  root
    .querySelectorAll<HTMLElement>(
      '[data-sr-page-pushed], [data-sr-sub-pushed], [data-sr-live-page], [data-sr-sub-page], [data-sr-split-pages]',
    )
    .forEach((el) => {
      el.removeAttribute('data-sr-page-pushed');
      el.removeAttribute('data-sr-sub-pushed');
      el.removeAttribute('data-sr-live-page');
      el.removeAttribute('data-sr-sub-page');
      el.removeAttribute('data-sr-split-pages');
      el.style.removeProperty('--sr-page-push');
    });
}

function collectBreakableSubItems(
  root: HTMLElement,
  maxPageH: number,
  scale: number,
): HTMLElement[] {
  const out: HTMLElement[] = [];
  const ATOMIC_TAGS = new Set(['P', 'LI', 'BLOCKQUOTE', 'PRE', 'TR', 'H1', 'H2', 'H3', 'H4', 'HR']);

  const visit = (node: HTMLElement) => {
    if (node.tagName === 'BR' || node.tagName === 'WBR') return;
    if (node.getAttribute('data-no-export') === 'true') return;
    // La gouttière d'édition (+, poignée 6 points) ne fait pas partie du contenu :
    // elle ne doit jamais devenir un fragment ni être incluse dans un contour.
    if (
      node.matches('.block-gutter') ||
      (node !== root &&
        node.children.length > 0 &&
        Array.from(node.children).every(
          (child) =>
            child.matches('.block-gutter') || Boolean(child.querySelector('.block-gutter')),
        ))
    ) {
      return;
    }

    // Lignes de code : toujours des unités atomiques, jamais un fragment
    // sélectionnable/déplaçable indépendamment du bloc logique.
    if (node.matches(CODE_LINE_SELECTOR)) {
      const lineHeight = node.getBoundingClientRect().height / scale;
      if (lineHeight > 0) out.push(node);
      return;
    }

    const h = node.getBoundingClientRect().height / scale;
    const children = Array.from(node.children).filter((c): c is HTMLElement => c instanceof HTMLElement);
    const childMaxH = children.reduce(
      (max, child) => Math.max(max, child.getBoundingClientRect().height / scale),
      0,
    );

    // Un <pre> plus haut qu'une page est fragmenté par ses lignes.
    if (node.tagName === 'PRE' && h > maxPageH) {
      const lineEls = Array.from(node.querySelectorAll<HTMLElement>(CODE_LINE_SELECTOR));
      if (lineEls.length > 1) {
        for (const line of lineEls) {
          const lh = line.getBoundingClientRect().height / scale;
          if (lh > 0) out.push(line);
        }
        return;
      }
    }

    if (
      node !== root &&
      (node.getAttribute('data-sr-page-subitem') === 'true' ||
        (ATOMIC_TAGS.has(node.tagName) && h <= maxPageH) ||
        (children.length === 0 && h <= maxPageH))
    ) {
      if (h > 0) out.push(node);
      return;
    }

    // Ne jamais considérer un conteneur inline comme une unité atomique si un
    // enfant déborde largement de sa boîte (ex. pastille de code active dont le
    // wrapper inline ne mesure qu'une ligne alors que le code fait plusieurs pages).
    if (
      node !== root &&
      h <= maxPageH * 0.45 &&
      childMaxH <= maxPageH * 0.45 &&
      children.length > 0 &&
      !node.classList.contains('scoutraider-prose')
    ) {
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

/**
 * Évite les lignes orphelines (première ligne seule en haut d'une page) et
 * veuves (dernière ligne seule en bas d'une page) lors d'une fragmentation.
 */
export function applyWidowOrphanProtection(
  fragmentSizes: number[],
  minLines = 2,
): number[] {
  if (fragmentSizes.length <= 1) return fragmentSizes.slice();
  const sizes = fragmentSizes.slice();

  // Orphelin : première ligne seule sur une page -> déplacer avec la suivante.
  if (sizes[0] > 0 && sizes[0] < minLines && sizes.length > 1) {
    const moved = sizes[0];
    sizes[0] = 0;
    sizes[1] += moved;
  }

  // Veuve : dernière ligne seule -> la remonter avec la précédente.
  const last = sizes.length - 1;
  if (sizes[last] > 0 && sizes[last] < minLines && last > 0) {
    sizes[last - 1] += sizes[last];
    sizes[last] = 0;
  }

  return sizes.filter((n) => n > 0);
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

/**
 * Signature de la mise en page naturelle. Elle n'inclut ni la hauteur remplie
 * des cartes ni leur page : ainsi, le passage de remplissage ne se relance pas
 * en boucle quand il redimensionne lui-même les cartes. Elle change dès que le
 * contenu, une hauteur naturelle ou le format de page change.
 */
const mapFillSignatures = new WeakMap<HTMLElement, string>();

function computeMapFillSignature(
  items: HTMLElement[],
  dims: ComputedPageDimensions,
  pageStridePx: number,
): string {
  const parts: string[] = [
    String(dims.widthPx),
    String(dims.heightPx),
    String(dims.marginTopPx),
    String(dims.marginBottomPx),
    String(pageStridePx),
  ];
  for (const item of items) {
    if (item.getAttribute('data-sr-split-pages')) {
      parts.push(`split:${item.getAttribute('data-block-id') || ''}`);
      continue;
    }
    const maps = Array.from(item.querySelectorAll<HTMLElement>('[data-map-chunk]'));
    const mapHeights = maps
      .map((map) => map.getAttribute('data-map-natural-height') || '')
      .join(',');
    const textLength = (item.textContent || '').length;
    const id = item.getAttribute('data-block-id') || item.getAttribute('data-sr-page-item') || '';
    // Pour un bloc sans carte, la hauteur naturelle détecte un changement
    // d'image ou de style. Pour un bloc carte, on utilise la hauteur naturelle
    // de la carte (la hauteur courante contient déjà le remplissage).
    const naturalHeightKey = maps.length > 0 ? '' : `:${item.offsetHeight}`;
    parts.push(`${id}:${textLength}:${mapHeights}${naturalHeightKey}`);
  }
  return parts.join('|');
}

/**
 * Dernière condition de pagination : si de la place reste en bas d'une page,
 * on l'absorbe dans les cartes de cette page, à parts égales. Le calcul repart
 * toujours des hauteurs naturelles (`data-map-natural-height`) pour être
 * stable quand la pagination est recalculée.
 *
 * La signature empêche la boucle : le redimensionnement d'une carte provoque
 * un nouveau calcul de pagination, mais la signature est inchangée, donc on
 * ne réapplique rien et le clignotement s'arrête.
 */
function fillMapsOnPages(
  flowRoot: HTMLElement,
  items: HTMLElement[],
  flowRect: DOMRect,
  scale: number,
  dims: ComputedPageDimensions,
  pageStridePx: number,
): void {
  const signature = computeMapFillSignature(items, dims, pageStridePx);
  if (mapFillSignatures.get(flowRoot) === signature) return;
  mapFillSignatures.set(flowRoot, signature);

  const safeScale = Math.max(0.0001, scale);
  const byPage = new Map<number, { naturalBottom: number; maps: HTMLElement[] }>();

  for (const item of items) {
    if (item.getAttribute('data-sr-split-pages')) continue;
    const page = Number(item.getAttribute('data-sr-live-page'));
    if (!Number.isFinite(page)) continue;

    const maps = Array.from(item.querySelectorAll<HTMLElement>('[data-map-chunk]'));
    let appliedExtra = 0;
    for (const map of maps) {
      const natural = Number(map.getAttribute('data-map-natural-height'));
      if (!Number.isFinite(natural)) continue;
      const current = map.getBoundingClientRect().height / safeScale;
      appliedExtra += Math.max(0, current - natural);
    }

    const rect = item.getBoundingClientRect();
    const naturalBottom = (rect.bottom - flowRect.top) / safeScale - appliedExtra;
    const entry = byPage.get(page);
    if (entry) {
      entry.naturalBottom = Math.max(entry.naturalBottom, naturalBottom);
      entry.maps.push(...maps);
    } else {
      byPage.set(page, { naturalBottom, maps });
    }
  }

  for (const [page, entry] of byPage.entries()) {
    const uniqueMaps = Array.from(new Set(entry.maps));
    if (uniqueMaps.length === 0) continue;

    const pageContentEnd = page * pageStridePx + dims.heightPx - dims.marginBottomPx;
    const free = pageContentEnd - entry.naturalBottom;
    const shouldFill = free > 28;
    const extraPerMap = shouldFill ? Math.max(0, (free - 8) / uniqueMaps.length) : 0;

    for (const map of uniqueMaps) {
      const natural = Number(map.getAttribute('data-map-natural-height'));
      if (!Number.isFinite(natural)) continue;
      const target = shouldFill ? natural + extraPerMap : natural;
      const targetKey = target.toFixed(1);
      const currentTarget = map.getAttribute('data-map-fill-target');

      if (shouldFill && currentTarget === targetKey && map.getAttribute('data-map-fill') === 'true') {
        continue;
      }
      if (!shouldFill && currentTarget === null) continue;

      if (target > natural + 4) {
        map.setAttribute('data-map-fill-target', targetKey);
        map.setAttribute('data-map-fill', 'true');
        map.style.setProperty('--sr-map-fill-height', `${target}px`);
      } else {
        map.removeAttribute('data-map-fill-target');
        map.removeAttribute('data-map-fill');
        map.style.removeProperty('--sr-map-fill-height');
      }
    }
  }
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
  const gapPx = resolvePageGapPx(layout);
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

  // Détecte les gouttières qui dépassent réellement de la feuille (marges très
  // faibles). Dans ce cas seulement, on leur donnera un fond pour rester lisibles.
  flowRoot.querySelectorAll<HTMLElement>('[data-sr-gutter-overflow]').forEach((el) => {
    el.removeAttribute('data-sr-gutter-overflow');
  });
  for (const item of items) {
    const gutter = item.querySelector<HTMLElement>('.block-gutter');
    if (!gutter) continue;
    if (gutter.getBoundingClientRect().left < flowRect.left - 0.5) {
      item.setAttribute('data-sr-gutter-overflow', 'true');
    }
  }

  // Un bloc de code plus haut qu'une page est découpé en lignes atomiques afin
  // que la coupure se fasse entre deux lignes et que la numérotation reste continue.
  ensureCodeLineElements(flowRoot, dims.contentHeightPx, scale);
  // Les chiffrements inline longs sont découpés en lettres puis en lignes
  // visuelles complètes : on ne coupe jamais un caractère ou un symbole Morse.
  ensureCipherLineElements(flowRoot, dims.contentHeightPx, scale);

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
            item.getAttribute('data-sr-hovered') === 'true' ||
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

  // Dernière passe : remplir l'espace restant avec les cartes de la page.
  fillMapsOnPages(flowRoot, items, flowRect, scale, dims, pageStridePx);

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
      --accent-hover: #2F7D4F;
      --accent-transparent: rgba(47, 125, 79, 0.10);
      --semantic-green: #15803d;
      --semantic-success: #15803d;
      --semantic-orange: #b45309;
      --semantic-warning: #b45309;
      --semantic-red: #dc2626;
      --semantic-danger: #dc2626;
      --selection-bg: #d7f5df;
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
 * Nombre de pages réellement utilisées par la pagination live.
 * On s'appuie sur les attributs `data-sr-live-page` / `data-sr-split-pages`
 * lorsqu'ils existent, sinon on retombe sur la pagination par éléments.
 */
export function getLivePageCount(
  sourceRoot: HTMLElement,
  layout: CarnetPageLayout,
): number {
  const candidates = Array.from(
    sourceRoot.querySelectorAll<HTMLElement>('[data-sr-page-item="true"], [data-block-id]'),
  );
  let maxPage = 0;
  for (const el of candidates) {
    if (el.getAttribute('data-page-break') === 'true') continue;
    const live = Number(el.getAttribute('data-sr-live-page'));
    if (Number.isFinite(live) && live > maxPage) maxPage = live;
    const split = el.getAttribute('data-sr-split-pages');
    if (split) {
      for (const part of split.split(',')) {
        const p = Number(part.trim());
        if (Number.isFinite(p) && p > maxPage) maxPage = p;
      }
    }
  }
  if (maxPage > 0) return maxPage + 1;

  const fallback = Math.max(1, paginateElementsIntoPages(sourceRoot, layout).length);
  const dims = getPageDimensions(layout);
  const contentHeight = Math.max(
    0,
    sourceRoot.scrollHeight - dims.marginTopPx - dims.marginBottomPx,
  );
  const estimated = Math.max(1, Math.ceil(contentHeight / Math.max(1, dims.contentHeightPx)));
  return Math.max(fallback, estimated);
}

/** Feuille de style commune aux exports paginés et continus. */
function buildExportDocumentStyles(
  allCss: string,
  layout: CarnetPageLayout,
  dims: ComputedPageDimensions,
): string {
  return `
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
  pointer-events: auto !important;
  overflow-y: auto;
}

/* Les feuilles sont inertes (aucun clic, survol ou zoom), mais le document
   lui-même reste défilable pour consulter l'aperçu. */
.sr-export-clean,
.sr-export-clean * {
  pointer-events: none !important;
}

.sr-export-clean [data-no-export="true"] {
  visibility: hidden !important;
  pointer-events: none !important;
}

.sr-export-clean .sr-export-hover-anchor,
.sr-export-clean .sr-export-hover-btn,
.sr-export-clean .sr-block-edit-toolbar,
.sr-export-clean .sr-multi-selection-toolbar,
.sr-export-clean .sr-selection-bubble,
.sr-export-clean .carnet-stage-block,
.sr-export-clean .leaflet-control-zoom,
.sr-export-clean .leaflet-control-layers,
.sr-export-clean .leaflet-control-fullscreen,
.sr-export-clean .leaflet-control-measure,
.sr-export-clean .leaflet-control-draw,
.sr-export-clean .leaflet-control-edit,
.sr-export-clean .leaflet-control-search,
.sr-export-clean .leaflet-control-geocoder,
.sr-export-clean .leaflet-control-ruler,
.sr-export-clean .leaflet-control-mouseposition,
.sr-export-clean .leaflet-control-coordinates,
.sr-export-clean .leaflet-control-custom,
.sr-export-clean .leaflet-control-minimap {
  display: none !important;
}

/* Conserver uniquement l'échelle graphique et l'attribution sur les cartes. */
.sr-export-clean .leaflet-control-attribution,
.sr-export-clean .leaflet-control-scale {
  display: block !important;
}

.sr-export-clean .block-gutter {
  visibility: hidden !important;
  opacity: 1 !important;
  pointer-events: none !important;
}

.sr-export-clean .block-gutter * {
  display: none !important;
}

.sr-page-sheet .carnet-document-title-input {
  font-size: 38px !important;
  line-height: 1.15 !important;
}

.sr-export-clean [data-block-id],
.sr-export-clean .sr-computed-line-body,
.sr-export-clean .carnet-step-row,
.sr-export-clean .sr-computed-line-group {
  background: transparent !important;
  outline: none !important;
  box-shadow: none !important;
  opacity: 1 !important;
  cursor: default !important;
}

.sr-export-clean .sr-step-band {
  background: transparent !important;
}

.sr-export-clean .sr-step-inner {
  max-width: 100% !important;
  padding: 2px 0 !important;
}

.sr-export-clean .carnet-stage-block button {
  display: none !important;
}

/* Numérotation continue des lignes de code fragmentées. */
.sr-page-sheet pre {
  counter-reset: sr-code-line 0;
}

.sr-page-sheet .sr-code-line {
  display: block;
  counter-increment: sr-code-line;
}

.sr-page-sheet .sr-code-line::before {
  content: counter(sr-code-line);
  display: inline-block;
  width: 2.2em;
  margin-right: 1em;
  color: var(--text-dim, #52525b);
  opacity: 0.55;
  text-align: right;
  user-select: none;
  pointer-events: none;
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

/* Aperçu/export continu : une seule feuille qui grandit avec le contenu. */
.sr-continuous-sheet {
  width: ${dims.widthPx}px;
  min-height: ${dims.heightPx}px;
  margin: 0 auto;
  box-sizing: border-box;
  background: ${layout.paperTheme === 'paper' ? '#ffffff' : 'var(--bg-base, #09090B)'};
  overflow: visible;
}
`;
}

function wrapExportHtml(title: string, baseStyles: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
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
}

/**
 * Laisse au navigateur le temps d'appliquer les polices et la mise en page
 * avant de mesurer le flux. Indispensable quand l'export démarre sur un écran
 * qui n'a jamais affiché le carnet.
 */
async function waitForExportMeasurement(): Promise<void> {
  if (typeof document === 'undefined') return;
  try {
    await (document as any).fonts?.ready;
  } catch {
    // Les polices système restent utilisables.
  }
  await new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => requestAnimationFrame(finish));
    } else {
      finish();
    }
    // Un onglet en arrière-plan peut suspendre les animations : l'export ne
    // doit jamais rester bloqué sur cette attente.
    setTimeout(finish, 250);
  });
}

/**
 * Laisse aux cartes Leaflet le temps de créer leurs tuiles. Sans cela, une
 * carte montée juste avant l'export peut être clonée vide (fond blanc).
 */
async function waitForLeafletTiles(root: HTMLElement, timeoutMs = 1200): Promise<void> {
  if (typeof document === 'undefined') return;
  if (!root.querySelector('.leaflet-container')) return;
  const started = performance.now();
  while (performance.now() - started < timeoutMs) {
    const containers = Array.from(root.querySelectorAll<HTMLElement>('.leaflet-container'));
    const ready = containers.every((container) => container.querySelector('img.leaflet-tile[src]'));
    if (ready) return;
    await new Promise<void>((resolve) => setTimeout(resolve, 50));
  }
}

/**
 * Construit un document HTML5 autonome pixel-par-pixel à partir du DOM live du carnet.
 *
 * Le moteur clone la source live telle quelle dans chaque page, puis décale la
 * source de `pageIndex × (hauteur + gap)`. Le rendu exporté est donc exactement
 * le même flux que l'édition (mêmes marges, mêmes gouttières, mêmes sauts),
 * avec la seule couche d'interactivité supprimée.
 */
export interface BuildPageOptions {
  /**
   * Encode les polices/images en Base64. À laisser `false` pour l'aperçu
   * (mise en page seule) et à activer au moment de l'export autonome.
   */
  inlineAssets?: boolean;
  /**
   * Suréchantillonnage des tuiles cartographiques :
   * - 0 : tuiles au zoom natif (échelle et étiquettes exactes, recommandé) ;
   * - 1 : tuiles au zoom +1 (plus de détail, étiquettes 2× plus petites) ;
   * - 2 : tuiles au zoom +2 (détail maximal, étiquettes 4× plus petites).
   *
   * Ce réglage ne modifie JAMAIS l'échelle de la carte : il ne change que
   * la résolution raster utilisée pour l'impression.
   */
  tileBoost?: number;
}

export async function buildPixelPerfectHtmlPages(
  sourceRoot: HTMLElement,
  layout: CarnetPageLayout,
  title: string,
  subtitle?: string,
  options: BuildPageOptions = {},
): Promise<{ fullHtml: string; pageHtmlList: string[]; dims: ComputedPageDimensions }> {
  const inlineAssets = options.inlineAssets !== false;
  const tileBoost = Math.max(0, Math.min(2, options.tileBoost ?? 0));
  const dims = getPageDimensions(layout);
  const allCss = await collectActiveDocumentCss({ inlineAssets });
  // L'export ne dépend jamais d'un passage préalable en mode page : on exécute
  // ici la même pagination que l'éditeur, sur la source paginée fournie.
  await waitForExportMeasurement();
  await waitForLeafletTiles(sourceRoot);
  if (sourceRoot.classList.contains('sr-page-sheet')) {
    computeLivePagePagination(sourceRoot, layout);
  }
  const pageCount = getLivePageCount(sourceRoot, layout);
  const gapPx = resolvePageGapPx(layout);
  const pageStridePx = dims.heightPx + gapPx;

  // La mise en page est déjà calculée en amont (mode page). On prépare donc un
  // seul modèle de contenu nettoyé, puis on le clone pour chaque page. Cela
  // évite de refaire N fois le nettoyage, la conversion des canvas et des
  // images pendant l'export.
  const contentTemplate = sourceRoot.cloneNode(true) as HTMLElement;
  // Le clone est le flux de contenu, pas une feuille : il ne doit surtout pas
  // hériter du fond/ombre/bordure de `.sr-page-sheet`.
  contentTemplate.classList.remove('sr-page-sheet', 'sr-page-sheet-live');
  contentTemplate.classList.add('sr-export-content');
  sanitizeClonedNode(contentTemplate, sourceRoot);
  upgradeLeafletTileResolution(contentTemplate, tileBoost);
  if (inlineAssets) {
    await inlineImagesInElement(contentTemplate);
  }

  const buildSheetElement = (pageIndex: number): string => {
    const sheet = document.createElement('div');
    sheet.className = 'sr-page-sheet sr-export-clean';
    sheet.setAttribute('data-paper-theme', layout.paperTheme || 'paper');
    sheet.setAttribute('data-sr-export-page', String(pageIndex + 1));
    sheet.style.width = `${dims.widthPx}px`;
    sheet.style.height = `${dims.heightPx}px`;
    sheet.style.padding = '0';
    sheet.style.boxSizing = 'border-box';
    sheet.style.position = 'relative';
    sheet.style.overflow = 'hidden';
    sheet.style.pointerEvents = 'none';
    sheet.style.pageBreakAfter = pageIndex < pageCount - 1 ? 'always' : 'auto';
    sheet.style.breakAfter = pageIndex < pageCount - 1 ? 'page' : 'auto';

    const ctx = { title, subtitle, page: pageIndex + 1, pages: pageCount };
    const headerEl = buildHeaderFooterBandElement('header', layout.header, layout, ctx);
    if (headerEl) {
      headerEl.style.zIndex = '10';
      sheet.appendChild(headerEl);
    }

    // Chaque page réutilise le flux déjà nettoyé, décalé de `pageIndex × stride`
    // et rogné par `overflow: hidden`.
    const clone = contentTemplate.cloneNode(true) as HTMLElement;
    clone.style.position = 'absolute';
    clone.style.top = `${-pageIndex * pageStridePx}px`;
    clone.style.left = '0';
    clone.style.width = `${dims.widthPx}px`;
    clone.style.height = 'auto';
    clone.style.minHeight = '0';
    clone.style.maxWidth = 'none';
    clone.style.margin = '0';
    clone.style.padding = `${dims.marginTopPx}px ${dims.marginRightPx}px ${dims.marginBottomPx}px ${dims.marginLeftPx}px`;
    clone.style.boxSizing = 'border-box';
    clone.style.background = 'transparent';
    clone.style.transform = 'none';
    clone.style.pointerEvents = 'none';
    clone.style.zIndex = '1';
    clone.style.overflow = 'visible';
    clone.style.flex = 'none';
    sheet.appendChild(clone);

    const footerEl = buildHeaderFooterBandElement('footer', layout.footer, layout, ctx);
    if (footerEl) {
      footerEl.style.zIndex = '10';
      sheet.appendChild(footerEl);
    }

    return sheet.outerHTML;
  };

  const tempWrap = document.createElement('div');
  tempWrap.innerHTML = Array.from({ length: pageCount }, (_, idx) => buildSheetElement(idx)).join('\n');
  const sheetNodes = Array.from(tempWrap.children) as HTMLElement[];
  const baseStyles = buildExportDocumentStyles(allCss, layout, dims);

  const wrapHtml = (bodyHtml: string) => wrapExportHtml(title, baseStyles, bodyHtml);

  return {
    fullHtml: wrapHtml(sheetNodes.map((n) => n.outerHTML).join('\n')),
    pageHtmlList: sheetNodes.map((n) => wrapHtml(n.outerHTML)),
    dims,
  };
}

/**
 * Retire les décalages et marqueurs de pagination live pour obtenir un flux
 * naturel (les `--sr-page-push` créent sinon des blancs de la taille d'une page).
 */
function clearLivePaginationArtifacts(root: HTMLElement): void {
  root
    .querySelectorAll<HTMLElement>(
      '[data-sr-page-pushed], [data-sr-live-page], [data-sr-split-pages], [data-sr-sub-pushed], [data-sr-sub-page], [data-sr-gutter-overflow]',
    )
    .forEach((el) => {
      el.removeAttribute('data-sr-page-pushed');
      el.removeAttribute('data-sr-live-page');
      el.removeAttribute('data-sr-split-pages');
      el.removeAttribute('data-sr-sub-pushed');
      el.removeAttribute('data-sr-sub-page');
      el.removeAttribute('data-sr-gutter-overflow');
      el.style.removeProperty('--sr-page-push');
    });
  root.querySelectorAll<HTMLElement>('[style*="--sr-page-push"]').forEach((el) => {
    el.style.removeProperty('--sr-page-push');
  });
}

/**
 * Construit un aperçu continu (non paginé) : une seule feuille qui grandit avec
 * le contenu. Utilisé pour les formats PNG / HTML, pour lesquels la pagination
 * n'apporte rien à l'écran.
 */
export async function buildContinuousHtmlPage(
  sourceRoot: HTMLElement,
  layout: CarnetPageLayout,
  title: string,
  subtitle?: string,
  options: BuildPageOptions = {},
): Promise<{ fullHtml: string; contentHeightPx: number; dims: ComputedPageDimensions }> {
  const inlineAssets = options.inlineAssets !== false;
  const tileBoost = Math.max(0, Math.min(2, options.tileBoost ?? 0));
  const dims = getPageDimensions(layout);
  const allCss = await collectActiveDocumentCss({ inlineAssets });
  await waitForExportMeasurement();
  await waitForLeafletTiles(sourceRoot);

  const content = sourceRoot.cloneNode(true) as HTMLElement;
  // On conserve `sr-page-sheet` pour hériter des variables du thème papier,
  // mais on retire l'état « live » propre à l'éditeur.
  content.classList.remove('sr-page-sheet-live');
  content.classList.add('sr-page-sheet', 'sr-export-clean', 'sr-continuous-sheet');
  content.setAttribute('data-paper-theme', layout.paperTheme || 'paper');
  sanitizeClonedNode(content, sourceRoot);
  upgradeLeafletTileResolution(content, tileBoost);
  clearLivePaginationArtifacts(content);
  if (inlineAssets) {
    await inlineImagesInElement(content);
  }

  content.style.width = `${dims.widthPx}px`;
  content.style.minHeight = `${dims.heightPx}px`;
  content.style.height = 'auto';
  content.style.maxWidth = 'none';
  content.style.margin = '0 auto';
  content.style.paddingTop = `${dims.marginTopPx}px`;
  content.style.paddingRight = `${dims.marginRightPx}px`;
  content.style.paddingBottom = `${dims.marginBottomPx}px`;
  content.style.paddingLeft = `${dims.marginLeftPx}px`;
  content.style.boxSizing = 'border-box';
  content.style.position = 'relative';
  // La racine live est transparente (les feuilles sont dessinées derrière).
  // En flux continu elle devient la feuille elle-même : on laisse le thème
  // papier appliquer son fond.
  content.style.removeProperty('background');
  content.style.overflow = 'visible';
  content.style.pointerEvents = 'none';

  const baseStyles = buildExportDocumentStyles(allCss, layout, dims);
  return {
    fullHtml: wrapExportHtml(title, baseStyles, content.outerHTML),
    contentHeightPx: sourceRoot.scrollHeight,
    dims,
  };
}

async function fetchAssetAsDataUri(url: string): Promise<string | null> {
  if (url.startsWith('data:')) return url;
  if (url.startsWith('blob:')) {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      const mime = res.headers.get('content-type')?.split(';')[0] || 'application/octet-stream';
      return `data:${mime};base64,${arrayBufferToBase64(buf)}`;
    } catch {
      return null;
    }
  }
  return fetchAsDataUri(url);
}

async function inlineHtmlImageSources(
  html: string,
  onProgress?: (ratio: number) => void,
): Promise<string> {
  const imgRegex = /(<img\b[^>]*?\bsrc=)(["'])([^"']+)\2/gi;
  const matches = Array.from(html.matchAll(imgRegex));
  if (matches.length === 0) return html;

  const replacements = new Map<string, string>();
  let completed = 0;
  await Promise.all(
    matches.map(async (m) => {
      try {
        const raw = m[3].trim();
        if (!raw || raw.startsWith('data:') || replacements.has(raw)) return;
        let abs = raw;
        try {
          abs = new URL(raw, window.location.href).href;
        } catch {
          // URL relative (fichier local) : on la garde telle quelle.
        }
        const dataUri = await fetchAssetAsDataUri(abs);
        if (dataUri) replacements.set(raw, dataUri);
      } finally {
        completed += 1;
        onProgress?.(completed / matches.length);
      }
    }),
  );
  if (replacements.size === 0) return html;
  return html.replace(imgRegex, (full, prefix, quote, raw) => {
    const data = replacements.get(raw.trim());
    return data ? `${prefix}${quote}${data}${quote}` : full;
  });
}

/**
 * Encode à la demande toutes les ressources externes d'un HTML déjà construit
 * (polices Base64, images, feuilles distantes). La mise en page n'est pas
 * modifiée : seules les URLs sont remplacées.
 */
export async function inlinePageHtmlAssets(
  html: string,
  onProgress?: (ratio: number) => void,
): Promise<string> {
  // 1. Développer les imports de feuilles distantes (aperçu non encodé).
  const importRegex = /@import\s+url\(\s*(['"]?)([^'")]+)\1\s*\)\s*;?/gi;
  const importMatches = Array.from(html.matchAll(importRegex));
  if (importMatches.length > 0) {
    const importMap = new Map<string, string>();
    for (const m of importMatches) {
      if (importMap.has(m[0])) continue;
      let href = m[2];
      try {
        href = new URL(href, window.location.href).href;
      } catch {
        // import relatif : géré par inlineCssUrls ci-dessous
      }
      importMap.set(m[0], await fetchAndInlineExternalStylesheet(href));
    }
    for (const [from, to] of importMap) {
      html = html.split(from).join(to);
    }
  }

  // 2. Encoder les url(...) de chaque bloc <style>.
  const styleRegex = /(<style[^>]*>)([\s\S]*?)(<\/style>)/gi;
  const styleMatches = Array.from(html.matchAll(styleRegex));
  if (styleMatches.length > 0) {
    const styleMap = new Map<string, string>();
    for (const m of styleMatches) {
      if (styleMap.has(m[0])) continue;
      const inlined = await inlineCssUrls(m[2]);
      styleMap.set(m[0], `${m[1]}${inlined}${m[3]}`);
    }
    for (const [from, to] of styleMap) {
      html = html.split(from).join(to);
    }
  }

  // 3. Encoder les images.
  return inlineHtmlImageSources(html, onProgress);
}

// ─── Export Dispatchers ───────────────────────────────────────────────────────

export async function exportCarnetPixelPerfect(
  sourceRoot: HTMLElement,
  format: 'pdf' | 'html' | 'png',
  layout: CarnetPageLayout,
  title: string,
): Promise<boolean> {
  const { fullHtml, pageHtmlList, dims } = await buildPixelPerfectHtmlPages(
    sourceRoot,
    layout,
    title,
  );
  return exportCarnetPixelPerfectFromHtml(fullHtml, pageHtmlList, dims, title, format);
}

/**
 * Exporte des pages déjà construites (aperçu pixel-perfect) sans relancer la
 * pagination ni le clonage du DOM. C'est le chemin utilisé par la modale
 * d'export : la mise en page a déjà été calculée pour l'aperçu.
 */
export async function exportCarnetPixelPerfectFromHtml(
  fullHtml: string,
  pageHtmlList: string[],
  dims: ComputedPageDimensions,
  title: string,
  format: 'pdf' | 'html' | 'png',
): Promise<boolean> {
  const safeName =
    (title || 'Carnet').trim().replace(/[/\\?%*:|"<>]/g, '_').replace(/\s+/g, '_') || 'Carnet';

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
      // Chromium printToPDF : conserve le texte et les SVG vectoriels dans le PDF.
      const res = await api.convertHtmlToPdf(fullHtml, outPath, 'electron');
      if (!res?.success) {
        throw new Error(res?.error || 'Échec export PDF Chromium');
      }
      return true;
    }

    // Fallback Web : rendu PDF côté serveur (WeasyPrint), sans panneau d'impression.
    try {
      console.info('[Export] Taille HTML envoyée au serveur :', Math.round(fullHtml.length / 1024), 'Ko');
      const { exportApi } = await import('../services/api');
      const blob = await exportApi.renderPdfHtml(fullHtml);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeName}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      return true;
    } catch (error) {
      console.error('[Export] Rendu PDF serveur indisponible', error);
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`Export PDF indisponible : ${detail}`);
    }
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
