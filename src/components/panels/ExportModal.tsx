/**
 * ExportModal.tsx — Fenêtre d'exportation du carnet (rendu pixel-par-pixel identique).
 *
 * - Formats : PDF (Chromium), PNG (pages 2×), HTML autonome (polices Base64), CSV, TSV
 * - Aperçu : rendu exact du carnet paginé (plus d'ancien aperçu ExportHTMLRenderer)
 * - Paramètres : format, orientation, dimensions, marges, thème papier/app,
 *   en-tête & pied de page personnalisables, et polices embarquées.
 */
import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  FileText,
  Globe,
  Table2,
  Image as ImageIcon,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Type,
  Download,
  Save,
} from 'lucide-react';
import { ExportService, CSV_COLUMNS } from '../../logic/ExportService';
import type { CsvColumnKey, ExportPipelineOptions } from '../../logic/ExportService';
import { StateManager } from '../../logic/StateManager';
import {
  buildContinuousHtmlPage,
  buildPixelPerfectHtmlPages,
  exportCarnetPixelPerfectFromHtml,
  getPageDimensions,
  inlinePageHtmlAssets,
  PAGE_FORMAT_DIMENSIONS_MM,
  type ComputedPageDimensions,
} from '../../logic/PageExportEngine';
import {
  DEFAULT_CARNET_PAGE_LAYOUT,
  DEFAULT_PAGE_FOOTER,
  DEFAULT_PAGE_HEADER,
  type CarnetPageLayout,
  type PageFormatId,
  type PageHeaderFooterConfig,
} from '../../logic/carnetTypes';
import { IGNClient } from '../../logic/IGNClient';
import { useApp } from '../../AppContext';
import TextualView from '../textual/TextualView';

type ExportFormatId = 'pdf' | 'png' | 'html' | 'csv' | 'tsv' | 'srdoc';

interface FormatDef {
  id: ExportFormatId;
  label: string;
  description: string;
  icon: React.ReactNode;
}

const FORMATS: FormatDef[] = [
  { id: 'pdf', label: 'PDF', description: 'Carnet paginé, prêt à imprimer', icon: <FileText size={14} /> },
  { id: 'png', label: 'PNG', description: 'Images des pages du carnet (2×)', icon: <ImageIcon size={14} /> },
  { id: 'html', label: 'HTML', description: 'Carnet autonome, hors ligne', icon: <Globe size={14} /> },
  { id: 'csv', label: 'CSV', description: 'Tableau des étapes (point-virgule)', icon: <Table2 size={14} /> },
  { id: 'tsv', label: 'TSV', description: 'Tableau des étapes (tabulation)', icon: <Table2 size={14} /> },
  { id: 'srdoc', label: 'SRDOC', description: 'Copie de travail locale (.srdoc)', icon: <Save size={14} /> },
];

/** Parse « 1,3,5 » ou « 4-7 » en numéros de pages (1-based). */
function parsePageSelection(input: string, totalPages: number): number[] {
  if (!input.trim() || totalPages <= 0) return [];
  const pages = new Set<number>();
  for (const part of input.split(/[,\s;]+/)) {
    const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!m) continue;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    const from = Math.max(1, Math.min(a, b));
    const to = Math.min(totalPages, Math.max(a, b));
    for (let page = from; page <= to; page += 1) pages.add(page);
  }
  return Array.from(pages).sort((x, y) => x - y);
}

/** Ne garde que les feuilles de pages demandées dans un HTML paginé. */
function filterHtmlPages(html: string, selectedPages: number[]): string {
  if (!html || selectedPages.length === 0) return html;
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const sheets = Array.from(doc.querySelectorAll('.sr-page-sheet'));
  if (selectedPages.length >= sheets.length) return html;
  const keep = new Set(selectedPages);
  sheets.forEach((sheet, index) => {
    if (!keep.has(index + 1)) sheet.remove();
  });
  return '<!DOCTYPE html>' + doc.documentElement.outerHTML;
}

function parseCSV(text: string, sep: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const n = text[i + 1];
    if (inQ) {
      if (c === '"' && n === '"') { cell += '"'; i++; }
      else if (c === '"') inQ = false;
      else cell += c;
    } else {
      if (c === '"') { inQ = true; }
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\r' && n === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i++; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
  }
  if (cell !== '' || row.length > 0) { row.push(cell); rows.push(row); }
  return rows;
}

function ParamLabel({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        fontSize: '11.5px',
        fontWeight: 600,
        color: 'var(--text-secondary)',
        marginBottom: '7px',
      }}
    >
      {children}
    </div>
  );
}

interface ExportModalProps {
  onClose: () => void;
  /** Rendu intégré dans une autre vue (fenêtre partage) : pas d'overlay. */
  embedded?: boolean;
}

export default function ExportModal({ onClose, embedded = false }: ExportModalProps) {
  const { state, dispatch } = useApp();

  const [isNarrow, setIsNarrow] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 900 : false,
  );
  const [mobileTab, setMobileTab] = useState<'preview' | 'params'>('preview');

  useEffect(() => {
    const handleResize = () => setIsNarrow(window.innerWidth < 900);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [activeFormat, setActiveFormat] = useState<ExportFormatId>('pdf');
  const [docTitle, setDocTitle] = useState(state.document_title || 'Carnet de Route');
  const carnetView = state.carnet_view === 'solution' ? 'solution' : 'participant';
  const viewLabel = carnetView === 'solution' ? 'Solution' : 'Participant';

  useEffect(() => {
    if (state.document_title) setDocTitle(state.document_title);
  }, [state.document_title]);

  const initialLayout: CarnetPageLayout = useMemo(() => {
    if (typeof window !== 'undefined' && (window as any).__srCarnetPageLayout) {
      return {
        ...DEFAULT_CARNET_PAGE_LAYOUT,
        ...((window as any).__srCarnetPageLayout as CarnetPageLayout),
        mode: 'page',
      };
    }
    // Depuis la carte (mobile notamment), aucun éditeur n'est monté : on relit
    // la mise en page du carnet sauvegardé pour ne pas imposer des marges A4.
    try {
      const key = `scoutraider_carnet_doc_v1_${state.cloud_project_id || state.current_filepath || 'default'}`;
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const saved = JSON.parse(raw) as { pageLayout?: CarnetPageLayout };
        if (saved?.pageLayout) {
          return { ...DEFAULT_CARNET_PAGE_LAYOUT, ...saved.pageLayout, mode: 'page' };
        }
      }
    } catch {
      // Document absent ou stockage indisponible : mise en page par défaut.
    }
    return { ...DEFAULT_CARNET_PAGE_LAYOUT, mode: 'page' };
  }, []);

  const [layout, setLayout] = useState<CarnetPageLayout>(initialLayout);
  // 0 = tuiles natives (échelle et étiquettes exactes), 1 = +1 zoom, 2 = +2.
  const [tileBoost, setTileBoost] = useState(0);
  const [hfTab, setHfTab] = useState<'header' | 'footer'>('footer');
  const [hfSlot, setHfSlot] = useState<'left' | 'center' | 'right'>('center');
  const [pageSelectionMode, setPageSelectionMode] = useState<'all' | 'custom'>('all');
  const [pageSelectionInput, setPageSelectionInput] = useState('');

  // Source unique de l'export : une instance paginée hors écran du carnet.
  // Elle est calculée avec la même fonction que le mode page de l'éditeur,
  // même si l'utilisateur n'a jamais ouvert ce mode (mobile, carte, flux…).
  const [measuringRoot, setMeasuringRoot] = useState<HTMLElement | null>(null);
  const handleExportRootReady = useCallback((root: HTMLElement) => {
    setMeasuringRoot((prev) => (prev === root ? prev : root));
  }, []);

  const dims = useMemo(() => getPageDimensions(layout), [layout]);
  const measurementLayout = useMemo<CarnetPageLayout>(
    () => ({ ...layout, mode: 'page' }),
    [layout],
  );

  const [rawPreviewHtml, setRawPreviewHtml] = useState<string>('');
  const [previewPageCount, setPreviewPageCount] = useState<number>(0);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const previewWrapRef = useRef<HTMLDivElement>(null);
  const previewIframeRef = useRef<HTMLIFrameElement>(null);
  const previewPageIndexRef = useRef(0);
  const [previewPageIndex, setPreviewPageIndex] = useState(0);
  const [previewScale, setPreviewScale] = useState<number>(0.75);
  const [previewDims, setPreviewDims] = useState<ComputedPageDimensions>(dims);

  // Version du contenu : invalide les constructions en cours quand la mise en
  // page change pendant que la modale est ouverte. On n'observe pas le DOM de
  // mesure : ses recalculs internes (attributs de pagination, lignes de code)
  // provoquaient des reconstructions d'aperçu en boucle et faisaient clignoter
  // le numéro de page.
  const [contentVersion, setContentVersion] = useState(0);

  // Le titre ne doit relancer la mise en page que s'il est réellement affiché
  // dans l'en-tête ou le pied de page.
  const titleHeader = layout.header ?? DEFAULT_PAGE_HEADER;
  const titleFooter = layout.footer ?? {
    ...DEFAULT_PAGE_FOOTER,
    enabled: layout.showPageNumbers !== false,
  };
  const titleIsDisplayed =
    (titleHeader.enabled && [titleHeader.left, titleHeader.center, titleHeader.right].some((t) => t.includes('{{title}}'))) ||
    (titleFooter.enabled && [titleFooter.left, titleFooter.center, titleFooter.right].some((t) => t.includes('{{title}}')));
  const titleKey = titleIsDisplayed ? docTitle : '';
  const layoutForKey = {
    ...layout,
    header: titleHeader.enabled ? titleHeader : { enabled: false },
    footer: titleFooter.enabled ? titleFooter : { enabled: false },
  };
  const buildKey = `${titleKey}\u0000${contentVersion}\u0000${tileBoost}\u0000${carnetView}\u0000${JSON.stringify(layoutForKey)}`;
  const paginatedRef = useRef<{
    key: string;
    promise: Promise<{
      fullHtml: string;
      pageHtmlList: string[];
      dims: ComputedPageDimensions;
    }>;
  } | null>(null);
  const continuousRef = useRef<{
    key: string;
    promise: Promise<{
      fullHtml: string;
      contentHeightPx: number;
      dims: ComputedPageDimensions;
    }>;
  } | null>(null);

  // Résultat de l'encodage Base64 (polices/images) réutilisé d'un export à
  // l'autre tant que la mise en page n'a pas changé.
  const assetCacheRef = useRef<{
    key: string;
    continuousHtml?: string;
    paginatedFull?: string;
    paginatedPages?: string[];
  } | null>(null);

  const updateLayout = (next: CarnetPageLayout) => {
    const needsDomSync =
      next.orientation !== layout.orientation || next.format !== layout.format;
    // L'éditeur applique la nouvelle pagination au prochain rendu : on vide
    // les caches et on relance une fois son DOM stabilisé.
    paginatedRef.current = null;
    continuousRef.current = null;
    assetCacheRef.current = null;
    setLayout(next);
    window.dispatchEvent(new CustomEvent('scoutraider:update-page-layout', { detail: next }));
    if (needsDomSync) {
      window.setTimeout(() => {
        paginatedRef.current = null;
        continuousRef.current = null;
        assetCacheRef.current = null;
        setContentVersion((v) => v + 1);
      }, 500);
    }
  };

  // La mise en page est calculée une seule fois par configuration : l'aperçu,
  // le redimensionnement et l'export réutilisent le même résultat.
  const ensurePaginated = useCallback(() => {
    const cached = paginatedRef.current;
    if (cached && cached.key === buildKey) return cached.promise;
    if (!measuringRoot) {
      return Promise.reject(new Error('Mise en page du carnet en cours de calcul…'));
    }
    const promise = buildPixelPerfectHtmlPages(
      measuringRoot,
      measurementLayout,
      docTitle,
      undefined,
      // Aucun encodage Base64 : la mise en page seule suffit pour l'écran.
      { inlineAssets: false, tileBoost },
    ).catch((err) => {
      if (paginatedRef.current?.promise === promise) paginatedRef.current = null;
      throw err;
    });
    paginatedRef.current = { key: buildKey, promise };
    return promise;
  }, [buildKey, measuringRoot, measurementLayout, docTitle, tileBoost]);

  const ensureContinuous = useCallback(() => {
    const cached = continuousRef.current;
    if (cached && cached.key === buildKey) return cached.promise;
    if (!measuringRoot) {
      return Promise.reject(new Error('Mise en page du carnet en cours de calcul…'));
    }
    const promise = buildContinuousHtmlPage(
      measuringRoot,
      measurementLayout,
      docTitle,
      undefined,
      { inlineAssets: false, tileBoost },
    ).catch((err) => {
      if (continuousRef.current?.promise === promise) continuousRef.current = null;
      throw err;
    });
    continuousRef.current = { key: buildKey, promise };
    return promise;
  }, [buildKey, measuringRoot, measurementLayout, docTitle, tileBoost]);

  useEffect(() => {
    const el = previewWrapRef.current;
    if (!el) return;
    const recompute = () => {
      const avail = Math.max(260, el.clientWidth - 40);
      const scale = Math.min(1, Math.max(0.35, Number((avail / dims.widthPx).toFixed(3))));
      setPreviewScale(scale);
    };
    recompute();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(recompute) : null;
    ro?.observe(el);
    window.addEventListener('resize', recompute);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', recompute);
    };
  }, [dims.widthPx, isNarrow, mobileTab]);

  // PNG et HTML s'affichent en flux continu (non paginé) ; seul le PDF a
  // besoin de feuilles paginées dans l'aperçu.
  const continuousPreview = activeFormat === 'html' || activeFormat === 'png';

  useEffect(() => {
    if (activeFormat === 'csv' || activeFormat === 'tsv') {
      setRawPreviewHtml('');
      setPreviewPageCount(0);
      setPreviewLoading(false);
      return;
    }
    if (!measuringRoot) {
      // La source paginée est en cours de montage : on affiche l'état de calcul
      // au lieu de retomber sur une mise en page approximative.
      setPreviewLoading(true);
      return;
    }
    let cancelled = false;
    setPreviewLoading(true);
    const run = async () => {
      if (continuousPreview) {
        const res = await ensureContinuous();
        if (cancelled) return;
        setRawPreviewHtml(res.fullHtml);
        setPreviewDims(res.dims);
        setPreviewPageCount(0);
        // Prépare discrètement la pagination nécessaire à l'export PNG.
        if (activeFormat === 'png') {
          const idle = (cb: () => void) => {
            const ric = (window as any).requestIdleCallback;
            if (typeof ric === 'function') ric(cb, { timeout: 1500 });
            else window.setTimeout(cb, 120);
          };
          idle(() => {
            ensurePaginated().catch(() => {});
          });
        }
      } else {
        const res = await ensurePaginated();
        if (cancelled) return;
        setRawPreviewHtml(res.fullHtml);
        setPreviewDims(res.dims);
        setPreviewPageCount(res.pageHtmlList.length);
      }
    };
    run()
      .catch((err) => {
        if (!cancelled) console.warn('[ExportModal] Preview error:', err);
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeFormat, continuousPreview, measuringRoot, buildKey, ensureContinuous, ensurePaginated]);

  // Le zoom de l'aperçu ne relance jamais la mise en page : il ne fait que
  // réécrire la feuille de style de présentation.
  const previewHtml = useMemo(() => {
    if (!rawPreviewHtml) return '';
    const scale = previewScale;
    // Le flux continu utilise `zoom` : la hauteur de défilement suit l'échelle
    // sans laisser de grand blanc, contrairement à `transform`.
    const sheetCss = continuousPreview
      ? `zoom: ${scale};`
      : `transform: scale(${scale}); transform-origin: top center; margin-bottom: -${Math.round(previewDims.heightPx * (1 - scale))}px;`;
    return rawPreviewHtml.replace(
      '</style>',
      `
html, body {
  background: transparent !important;
  padding: 20px 12px !important;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  overflow-x: hidden !important;
  max-width: 100% !important;
}
.sr-page-sheet {
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  border-radius: 3px;
  flex-shrink: 0;
  ${sheetCss}
}
</style>`,
    );
  }, [rawPreviewHtml, previewScale, previewDims, continuousPreview]);

  const goToPage = (delta: number) => {
    const iframe = previewIframeRef.current;
    const doc = iframe?.contentDocument;
    if (!doc) return;
    const pages = Array.from(doc.querySelectorAll<HTMLElement>('.sr-page-sheet'));
    if (pages.length === 0) return;
    const next = Math.max(0, Math.min(pages.length - 1, previewPageIndex + delta));
    previewPageIndexRef.current = next;
    pages[next]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setPreviewPageIndex(next);
  };

  // Changement d'orientation, de format ou de mode d'aperçu : on repart de la
  // première page, comme le fait le bouton de pagination.
  useEffect(() => {
    previewPageIndexRef.current = 0;
    setPreviewPageIndex(0);
    const win = previewIframeRef.current?.contentWindow;
    win?.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [layout.orientation, layout.format, activeFormat, pageSelectionMode, pageSelectionInput, carnetView]);

  // Après un rafraîchissement de contenu, on reste sur la page consultée.
  const handlePreviewLoad = useCallback(() => {
    const iframe = previewIframeRef.current;
    const doc = iframe?.contentDocument;
    if (!doc) return;
    const pages = Array.from(doc.querySelectorAll<HTMLElement>('.sr-page-sheet'));
    if (pages.length === 0) return;
    const current = previewPageIndexRef.current;
    const safe = Math.max(0, Math.min(pages.length - 1, current));
    if (safe !== current) {
      previewPageIndexRef.current = safe;
      setPreviewPageIndex(safe);
    }
    pages[safe]?.scrollIntoView({ block: 'start' });
  }, []);

  // CSV / TSV
  const [csvColumns, setCsvColumns] = useState<CsvColumnKey[]>(CSV_COLUMNS.map((c) => c.key));
  const [csvSeparator, setCsvSeparator] = useState(';');
  const [enrichedAddresses, setEnrichedAddresses] = useState<Record<string, string>>({});
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ percent: number; label: string } | null>(null);

  useEffect(() => {
    if (activeFormat !== 'csv' && activeFormat !== 'tsv') return;
    let active = true;
    const run = async () => {
      const map: Record<string, string> = {};
      for (const st of state.stages) {
        if (!active) return;
        const key = `${st.coords[0].toFixed(5)},${st.coords[1].toFixed(5)}`;
        const addr = await IGNClient.reverseGeocode(st.coords[0], st.coords[1]);
        if (addr) map[key] = addr;
      }
      if (active) setEnrichedAddresses(map);
    };
    run();
    return () => { active = false; };
  }, [activeFormat, state.stages]);

  const csvRawText = useMemo(() => {
    if (activeFormat !== 'csv' && activeFormat !== 'tsv') return '';
    try {
      return ExportService.generateCSVString(state, {
        title: docTitle || 'Carnet de Route',
        version: 'both',
        csvColumns,
        csvSeparator: activeFormat === 'tsv' ? '\t' : csvSeparator,
        csvMaxPois: 5,
        enrichedAddresses,
      });
    } catch (err) {
      console.error('ExportService CSV error in preview:', err);
      return '';
    }
  }, [activeFormat, docTitle, csvColumns, csvSeparator, enrichedAddresses, state]);

  const tableData = useMemo(() => {
    if (!csvRawText) return [];
    const sep = activeFormat === 'tsv' ? '\t' : csvSeparator;
    return parseCSV(csvRawText, sep);
  }, [csvRawText, activeFormat, csvSeparator]);

  const loadedFontsCount = useMemo(() => {
    if (typeof document === 'undefined' || !document.fonts) return 0;
    return document.fonts.size;
  }, [previewHtml]);

  const handleExport = async () => {
    setExporting(true);
    setExportProgress({ percent: 2, label: 'Préparation de l’export…' });
    let progressTimer: ReturnType<typeof setInterval> | null = null;
    try {
      if (activeFormat === 'srdoc') {
        const result = await StateManager.saveProject(state);
        const ok = result === true || (typeof result === 'object' && result !== null && (result as any).success);
        dispatch({
          type: 'ADD_NOTIFICATION',
          message: ok
            ? 'Document .srdoc téléchargé.'
            : 'Téléchargement du document annulé.',
          notifType: ok ? 'success' : 'info',
        });
        return;
      }

      if (activeFormat === 'csv' || activeFormat === 'tsv') {
        const opts: ExportPipelineOptions = {
          title: docTitle,
          version: 'both',
          csvColumns,
          csvSeparator: activeFormat === 'tsv' ? '\t' : csvSeparator,
          csvMaxPois: 5,
          enrichedAddresses,
        };
        await ExportService.performExport(state, 'csv', opts);
        return;
      }

      if (!measuringRoot) {
        alert('La mise en page du carnet est encore en cours de calcul. Réessayez dans un instant.');
        return;
      }

      if (assetCacheRef.current?.key !== buildKey) {
        assetCacheRef.current = { key: buildKey };
      }
      const assetCache = assetCacheRef.current;

      if (activeFormat === 'html') {
        // HTML = document continu, comme l'aperçu. Aucune pagination.
        const cont = await ensureContinuous();
        setExportProgress({ percent: 15, label: 'Assemblage des ressources…' });
        const inlined =
          assetCache.continuousHtml ??
          (assetCache.continuousHtml = await inlinePageHtmlAssets(cont.fullHtml, (ratio) =>
            setExportProgress({
              percent: 15 + Math.round(ratio * 60),
              label: 'Téléchargement des tuiles haute résolution…',
            }),
          ));
        setExportProgress({ percent: 90, label: 'Écriture du fichier HTML…' });
        await exportCarnetPixelPerfectFromHtml(inlined, [], cont.dims, docTitle, 'html');
        setExportProgress({ percent: 100, label: 'Fichier prêt' });
        return;
      }

      // La mise en page a déjà été calculée par l'aperçu : on réutilise
      // directement les pages construites, sans relancer la pagination.
      const built = await ensurePaginated();
      const selectedPagesForExport = pageSelectionActive
        ? parsePageSelection(pageSelectionInput, built.pageHtmlList.length)
        : [];
      if (pageSelectionActive && selectedPagesForExport.length === 0) {
        alert('Indiquez au moins une page valide (par exemple 1,3 ou 4-7).');
        return;
      }
      setExportProgress({ percent: 10, label: 'Pagination du carnet…' });
      const inlinedFull =
        assetCache.paginatedFull ??
        (assetCache.paginatedFull = await inlinePageHtmlAssets(built.fullHtml, (ratio) =>
          setExportProgress({
            percent: 10 + Math.round(ratio * 50),
            label: 'Téléchargement des tuiles haute résolution…',
          }),
        ));

      if (activeFormat === 'png') {
        // L'encodage Base64 des ressources est différé au moment de l'export.
        setExportProgress({ percent: 62, label: 'Préparation des pages PNG…' });
        const inlinedPages =
          assetCache.paginatedPages ??
          (assetCache.paginatedPages = await Promise.all(
            built.pageHtmlList.map((page) => inlinePageHtmlAssets(page)),
          ));
        setExportProgress({ percent: 85, label: 'Préparation des images…' });
        await exportCarnetPixelPerfectFromHtml(
          inlinedFull,
          inlinedPages,
          built.dims,
          docTitle,
          'png',
        );
        setExportProgress({ percent: 100, label: 'Images prêtes' });
      } else {
        const fullForExport = selectedPagesForExport.length > 0
          ? filterHtmlPages(inlinedFull, selectedPagesForExport)
          : inlinedFull;
        setExportProgress({ percent: 62, label: 'Assemblage du PDF sur le serveur…' });
        progressTimer = setInterval(() => {
          setExportProgress((prev) =>
            prev && prev.percent < 95
              ? { ...prev, percent: Math.min(95, prev.percent + 1) }
              : prev,
          );
        }, 900);
        await exportCarnetPixelPerfectFromHtml(
          fullForExport,
          built.pageHtmlList,
          built.dims,
          docTitle,
          'pdf',
        );
        if (progressTimer) clearInterval(progressTimer);
        progressTimer = null;
        setExportProgress({ percent: 100, label: 'PDF prêt' });
      }
    } catch (err: any) {
      console.error('[ExportModal] Export failed:', err);
      alert(`Erreur lors de l'export : ${err?.message || err}`);
    } finally {
      if (progressTimer) clearInterval(progressTimer);
      setExporting(false);
      setTimeout(() => setExportProgress(null), 900);
    }
  };

  const toggleCol = (key: CsvColumnKey) => {
    setCsvColumns((prev) =>
      prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key],
    );
  };

  const isCsvLike = activeFormat === 'csv' || activeFormat === 'tsv';
  const activeFormatDef = FORMATS.find((f) => f.id === activeFormat) ?? FORMATS[0];
  const paginatedFormat = activeFormat === 'pdf';
  const pageSelectionActive = paginatedFormat && pageSelectionMode === 'custom';
  const selectedPages = useMemo(
    () => (pageSelectionActive ? parsePageSelection(pageSelectionInput, previewPageCount) : []),
    [pageSelectionActive, pageSelectionInput, previewPageCount],
  );
  const pageSelectionInvalid = pageSelectionActive && selectedPages.length === 0;
  const layoutPending =
    activeFormat !== 'csv' &&
    activeFormat !== 'tsv' &&
    activeFormat !== 'srdoc' &&
    !measuringRoot;
  const displayPageCount =
    pageSelectionActive && selectedPages.length > 0 ? selectedPages.length : previewPageCount;
  const previewHtmlForDisplay = useMemo(() => {
    if (!pageSelectionActive || selectedPages.length === 0) return previewHtml;
    return filterHtmlPages(previewHtml, selectedPages);
  }, [pageSelectionActive, selectedPages, previewHtml]);
  const headerCfg: PageHeaderFooterConfig = layout.header ?? DEFAULT_PAGE_HEADER;
  const footerCfg: PageHeaderFooterConfig = layout.footer ?? {
    ...DEFAULT_PAGE_FOOTER,
    enabled: layout.showPageNumbers !== false,
  };
  const activeHfCfg = hfTab === 'header' ? headerCfg : footerCfg;

  const updateHf = (patch: Partial<PageHeaderFooterConfig>) => {
    const nextCfg = { ...activeHfCfg, ...patch };
    if (hfTab === 'header') {
      updateLayout({ ...layout, header: nextCfg });
    } else {
      updateLayout({ ...layout, footer: nextCfg, showPageNumbers: nextCfg.enabled });
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    height: '30px',
    padding: '0 10px',
    borderRadius: '8px',
    border: '1px solid var(--border-subtle)',
    background: 'var(--bg-base)',
    color: 'var(--text-primary)',
    fontSize: '12px',
    boxSizing: 'border-box',
    outline: 'none',
  };

  const outputSummary = (() => {
    if (activeFormat === 'srdoc') return 'Sauvegarde locale .srdoc · pas d’envoi en ligne';
    if (activeFormat === 'csv' || activeFormat === 'tsv') {
      return `Tableau ${activeFormat.toUpperCase()} des étapes · sur cet appareil`;
    }
    if (activeFormat === 'pdf') return `PDF du carnet · ${viewLabel} · sur cet appareil`;
    if (activeFormat === 'png') return `Images PNG des pages · ${viewLabel} · sur cet appareil`;
    return `Carnet HTML autonome · ${viewLabel} · sur cet appareil`;
  })();

  const exportActionLabel =
    activeFormat === 'srdoc'
      ? 'Télécharger la copie (.srdoc)'
      : activeFormat === 'pdf'
        ? 'Exporter le PDF'
        : activeFormat === 'png'
          ? 'Exporter les images PNG'
          : activeFormat === 'html'
            ? 'Exporter le carnet HTML'
            : activeFormat === 'csv'
              ? 'Exporter le tableau CSV'
              : 'Exporter le tableau TSV';

  // Action d'export partagée : sur mobile elle doit rester accessible depuis
  // les trois onglets, ancrée en bas de la fenêtre visible.
  const exportAction = (
    <>
      <div style={{ marginBottom: '8px' }}>
        {activeFormat === 'srdoc' && (
          <div style={{ fontSize: '10.5px', lineHeight: 1.4, color: 'var(--text-dim)', marginBottom: '4px' }}>
            Pour partager, utilisez le lien de partage : ce fichier ne publie rien en ligne.
          </div>
        )}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '6px',
            fontSize: '10.5px',
            lineHeight: 1.35,
            color: 'var(--text-secondary)',
            minWidth: 0,
          }}
        >
          <span style={{ color: 'var(--text-dim)', flexShrink: 0, display: 'inline-flex', marginTop: '1px' }} aria-hidden="true">
            {activeFormatDef.icon}
          </span>
          <span style={{ minWidth: 0 }}>{outputSummary}</span>
        </div>
      </div>
      {exporting && exportProgress && (
        <div style={{ marginBottom: '8px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              fontSize: '11px',
              color: 'var(--text-secondary)',
              marginBottom: '4px',
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {exportProgress.label}
            </span>
            <span className="font-mono" style={{ flexShrink: 0, color: 'var(--text-primary)' }}>
              {Math.round(exportProgress.percent)}%
            </span>
          </div>
          <div
            style={{
              height: '6px',
              borderRadius: '9999px',
              background: 'var(--bg-hover)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${Math.max(2, Math.min(100, exportProgress.percent))}%`,
                background: 'var(--accent-default)',
                borderRadius: '9999px',
                transition: 'width 300ms ease',
              }}
            />
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={handleExport}
        disabled={exporting || pageSelectionInvalid || layoutPending}
        style={{
          width: '100%',
          height: '36px',
          padding: '0 14px',
          background: 'var(--accent-default)',
          border: 'none',
          borderRadius: '9px',
          color: 'var(--accent-primary-text)',
          cursor: exporting
            ? 'wait'
            : pageSelectionInvalid || layoutPending
              ? 'not-allowed'
              : 'pointer',
          opacity: pageSelectionInvalid || layoutPending ? 0.5 : 1,
          fontSize: '12.5px',
          fontWeight: 700,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
        }}
      >
        <Download size={14} />
        <span>
          {layoutPending
            ? 'Calcul de la mise en page…'
            : exporting
              ? `Export en cours… ${Math.round(exportProgress?.percent ?? 0)}%`
              : exportActionLabel}
        </span>
      </button>
    </>
  );

  const content = (
      <div
        className="sr-export-root"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: embedded ? '100%' : isNarrow ? '100%' : '1240px',
          maxWidth: embedded ? '100%' : isNarrow ? '100vw' : '96vw',
          height: embedded ? '100%' : isNarrow ? '100%' : '820px',
          maxHeight: embedded ? '100%' : isNarrow ? '100dvh' : '94vh',
          borderRadius: embedded || isNarrow ? 0 : '14px',
          background: embedded ? 'transparent' : 'var(--bg-elevated)',
          border: embedded || isNarrow ? 'none' : '1px solid var(--border-subtle)',
          boxShadow: embedded ? 'none' : 'var(--shadow-xl)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <style>{`.sr-export-root input::placeholder, .sr-export-root textarea::placeholder { color: var(--text-secondary) !important; opacity: 1; }`}</style>
        {/* Source paginée hors écran : même rendu et même calcul que le mode
            page, disponible même si l'utilisateur n'a jamais ouvert le carnet. */}
        {typeof document !== 'undefined' &&
          createPortal(
            <div
              aria-hidden="true"
              style={{
                position: 'fixed',
                left: '-20000px',
                top: 0,
                width: '2000px',
                height: '1200px',
                overflow: 'hidden',
                visibility: 'hidden',
                pointerEvents: 'none',
                zIndex: -1,
              }}
            >
              <TextualView
                headless
                forcePageMode
                layoutOverride={measurementLayout}
                exportRootKey="__srCarnetExportMeasuredRoot"
                onExportRootReady={handleExportRootReady}
                viewMode="text"
              />
            </div>,
            document.body,
          )}
        {/* Header (uniquement en mode fenêtre autonome) */}
        {!embedded && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: isNarrow ? '12px' : '12px 16px',
            borderBottom: '1px solid var(--border-subtle)',
            flexShrink: 0,
            background: 'var(--bg-panel)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
              Exporter le carnet
            </span>
            {!isNarrow && !isCsvLike && activeFormat !== 'srdoc' && (
              <span
                style={{
                  fontSize: '10.5px',
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--text-dim)',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  padding: '2px 8px',
                  borderRadius: 'var(--sr-nested-pill-r, 9999px)',
                }}
              >
                {layout.format} {layout.orientation === 'portrait' ? 'Portrait' : 'Paysage'} &bull;{' '}
                {dims.widthMm} × {dims.heightMm} mm
              </span>
            )}
            {!isNarrow && <kbd style={{ fontSize: '9.5px', padding: '1px 5px' }}>Ctrl E</kbd>}
          </div>
          {!embedded && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-dim)',
                cursor: 'pointer',
                padding: '6px',
                borderRadius: '6px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <X size={18} />
            </button>
          )}
        </div>
        )}

        {/* Mobile : sélecteur de format + onglets Aperçu / Paramètres */}
        {isNarrow && (
          <>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                margin: '8px 12px 0',
                padding: 0,
                flexShrink: 0,
              }}
            >
              <select
                aria-label="Format d’export"
                title="Format d’export"
                value={activeFormat}
                onChange={(e) => setActiveFormat(e.target.value as ExportFormatId)}
                style={{
                  flex: '0 0 104px',
                  width: '104px',
                  minWidth: 0,
                  height: '30px',
                  padding: '0 6px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  colorScheme: 'dark',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  outline: 'none',
                }}
              >
                {FORMATS.map((fmt) => (
                  <option key={fmt.id} value={fmt.id}>
                    {fmt.label}
                  </option>
                ))}
              </select>
              {(['preview', 'params'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setMobileTab(tab)}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: '30px',
                    background: mobileTab === tab ? 'var(--bg-surface)' : 'transparent',
                    border: 'none',
                    borderRadius: '8px',
                    color: mobileTab === tab ? 'var(--text-primary)' : 'var(--text-dim)',
                    fontSize: '11.5px',
                    fontWeight: mobileTab === tab ? 700 : 500,
                    cursor: 'pointer',
                    transition: 'background-color 120ms ease, color 120ms ease',
                  }}
                >
                  {tab === 'preview' ? 'Aperçu' : 'Paramètres'}
                </button>
              ))}
            </div>
            <div
              style={{
                margin: '4px 12px 8px',
                flexShrink: 0,
                fontSize: '10.5px',
                lineHeight: 1.35,
                color: 'var(--text-secondary)',
              }}
            >
              <strong style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{activeFormatDef.label}</strong>
              {' · '}
              {activeFormatDef.description}
            </div>
          </>
        )}

        {/* Body */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            minHeight: 0,
            gap: isNarrow ? 0 : '10px',
            padding: isNarrow ? 0 : '12px',
            background: 'transparent',
          }}
        >
          {/* Left: Format selector (desktop) */}
          {!isNarrow && (
            <div
              style={{
                width: isNarrow ? '100%' : '210px',
                flexShrink: 0,
                display: 'flex',
                flexDirection: 'column',
                padding: isNarrow ? '10px' : '0 10px 10px 0',
                gap: '5px',
                overflow: 'visible',
              }}
            >
              <div
                style={{
                  height: '26px',
                  display: 'flex',
                  alignItems: 'center',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  padding: '0 6px 8px 0',
                  letterSpacing: '-0.01em',
                }}
              >
                Format
              </div>
              {FORMATS.map((fmt) => {
                const active = activeFormat === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => {
                      setActiveFormat(fmt.id);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '8px 10px',
                      borderRadius: '9px',
                      border: 'none',
                      background: active ? 'var(--accent-transparent)' : 'transparent',
                      color: active ? 'var(--accent-hover)' : 'var(--text-secondary)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'background-color 120ms ease, color 120ms ease',
                    }}
                  >
                    <div style={{ color: active ? 'var(--accent-hover)' : 'var(--text-dim)' }}>
                      {fmt.icon}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '12.5px', fontWeight: active ? 700 : 500 }}>
                        {fmt.label}
                      </div>
                      <div
                        style={{
                          marginTop: '2px',
                          fontSize: '10.5px',
                          lineHeight: 1.3,
                          color: active ? 'var(--text-secondary)' : 'var(--text-dim)',
                        }}
                      >
                        {fmt.description}
                      </div>
                    </div>
                  </button>
                );
              })}

              <div style={{ marginTop: 'auto', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {!isCsvLike && activeFormat !== 'srdoc' && (
                  <div
                    title={`${loadedFontsCount} polices actives inlinées en Base64`}
                    style={{
                      fontSize: '10.5px',
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontWeight: 600,
                    }}
                  >
                    <Type size={12} />
                    <span>
                      {activeFormat === 'pdf'
                        ? 'Polices incluses dans le PDF ✓'
                        : 'Polices incluses dans l’export ✓'}
                    </span>
                  </div>
                )}
                <div style={{ fontSize: '10px', lineHeight: 1.45, color: 'var(--text-dim)' }}>
                  <div style={{ fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '2px' }}>
                    Autres résultats
                  </div>
                  <div>Code : SVG/PNG dans Code &amp; transmission.</div>
                  <div>Carte : image exportée depuis la carte.</div>
                </div>
              </div>
            </div>
          )}

          {/* Center: Pixel-Perfect Live Preview */}
          {(!isNarrow || mobileTab === 'preview') && (
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                minWidth: 0,
                borderLeft: isNarrow ? 'none' : '1px solid var(--border-subtle)',
                padding: isNarrow ? '0 12px 12px' : '0 12px 12px 12px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '26px',
                  padding: '0 0 8px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  flexShrink: 0,
                  display: 'flex',
                  justifyContent: isNarrow ? 'flex-end' : 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                {!isNarrow && (
                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {isCsvLike
                      ? `Aperçu tableau (${activeFormat.toUpperCase()})`
                      : 'Aperçu du carnet'}
                  </span>
                )}
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                  {!isCsvLike && activeFormat !== 'srdoc' && (
                    <span
                      style={{
                        fontSize: '10.5px',
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--text-secondary)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {layout.format} · {layout.orientation === 'portrait' ? 'Portrait' : 'Paysage'}
                    </span>
                  )}
                  {!isCsvLike && !continuousPreview && displayPageCount > 0 ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={() => goToPage(-1)}
                        disabled={previewLoading || previewPageIndex <= 0}
                        aria-label="Page précédente"
                        style={{
                          width: '22px',
                          height: '22px',
                          padding: 0,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: 'transparent',
                          border: 'none',
                          borderRadius: '6px',
                          color: 'var(--text-secondary)',
                          cursor: previewLoading || previewPageIndex <= 0 ? 'default' : 'pointer',
                          opacity: previewLoading || previewPageIndex <= 0 ? 0.35 : 1,
                        }}
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <span
                        style={{
                          fontSize: '10.5px',
                          fontFamily: 'var(--font-mono)',
                          color: 'var(--text-secondary)',
                          minWidth: '38px',
                          textAlign: 'center',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {previewLoading && previewPageCount === 0 ? '…' : `${previewPageIndex + 1} / ${displayPageCount}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => goToPage(1)}
                        disabled={previewLoading || previewPageIndex >= displayPageCount - 1}
                        aria-label="Page suivante"
                        style={{
                          width: '22px',
                          height: '22px',
                          padding: 0,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: 'transparent',
                          border: 'none',
                          borderRadius: '6px',
                          color: 'var(--text-secondary)',
                          cursor: previewLoading || previewPageIndex >= displayPageCount - 1 ? 'default' : 'pointer',
                          opacity: previewLoading || previewPageIndex >= displayPageCount - 1 ? 0.35 : 1,
                        }}
                      >
                        <ChevronRight size={14} />
                      </button>
                      <span style={{ fontSize: '10.5px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                        {Math.round(previewScale * 100)}%
                      </span>
                    </span>
                  ) : (
                    <span style={{ fontSize: '10.5px', fontFamily: 'var(--font-mono)', color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>
                      {previewLoading
                        ? 'Mise en page…'
                        : continuousPreview
                          ? `Flux continu • ${Math.round(previewScale * 100)}%`
                          : `${previewPageCount} page${previewPageCount > 1 ? 's' : ''} • ${Math.round(previewScale * 100)}%`}
                    </span>
                  )}
                </span>
              </div>

              <div ref={previewWrapRef} style={{ flex: 1, overflow: isCsvLike ? 'auto' : 'hidden', minHeight: 0, padding: 0, boxSizing: 'border-box', background: 'transparent', WebkitOverflowScrolling: 'touch' }}>
                {isCsvLike ? (
                  tableData.length > 4 ? (
                    <table
                      style={{
                        borderCollapse: 'collapse',
                        width: 'max-content',
                        fontSize: '11px',
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--text-default)',
                      }}
                    >
                      <thead
                        style={{
                          position: 'sticky',
                          top: 0,
                          background: 'var(--bg-surface)',
                          zIndex: 10,
                        }}
                      >
                        <tr style={{ borderBottom: '1px solid var(--border-strong)' }}>
                          {tableData[3]?.map((h, i) => (
                            <th
                              key={i}
                              style={{
                                padding: '6px 10px',
                                textAlign: 'left',
                                fontWeight: 600,
                                borderRight: '1px solid var(--border-subtle)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {tableData.slice(4).map((row, ri) => (
                          <tr
                            key={ri}
                            style={{
                              borderBottom: '1px solid var(--border-subtle)',
                              background: ri % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.02)',
                            }}
                          >
                            {row.map((cell, ci) => (
                              <td
                                key={ci}
                                style={{
                                  padding: '5px 10px',
                                  borderRight: '1px solid var(--border-subtle)',
                                  whiteSpace: 'nowrap',
                                  maxWidth: '280px',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: '100%',
                        color: 'var(--text-dim)',
                        fontSize: '11.5px',
                      }}
                    >
                      Aucune donnée à prévisualiser
                    </div>
                  )
                ) : !measuringRoot || (previewLoading && !rawPreviewHtml) ? (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      height: '100%',
                      padding: '24px',
                      textAlign: 'center',
                      color: 'var(--text-dim)',
                      fontSize: '12px',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: '18px',
                        height: '18px',
                        borderRadius: '50%',
                        border: '2px solid var(--border-strong)',
                        borderTopColor: 'var(--accent-default)',
                        animation: 'sr-share-spin 800ms linear infinite',
                      }}
                    />
                    <span>Calcul de la mise en page du carnet…</span>
                  </div>
                ) : (
                  <iframe
                    ref={previewIframeRef}
                    srcDoc={previewHtmlForDisplay}
                    onLoad={handlePreviewLoad}
                    style={{
                      width: '100%',
                      height: '100%',
                      border: 'none',
                      display: 'block',
                      background: 'transparent',
                    }}
                    title="Aperçu exact du carnet"
                  />
                )}
              </div>
            </div>
          )}

          {/* Right: Page Layout, Margins, Fonts, Header/Footer Parameters */}
          {(!isNarrow || mobileTab === 'params') && (
            <div
              style={{
                width: isNarrow ? '100%' : '300px',
                flexShrink: 0,
                display: 'flex',
                flexDirection: 'column',
                borderLeft: isNarrow ? 'none' : '1px solid var(--border-subtle)',
                padding: isNarrow ? '0 12px 10px' : '0 0 10px 12px',
                overflow: 'visible',
              }}
            >
              <div
                style={{
                  height: '26px',
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 0 8px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  flexShrink: 0,
                  letterSpacing: '-0.01em',
                }}
              >
                {activeFormat === 'srdoc'
                  ? 'Sauvegarde locale'
                  : isCsvLike
                    ? 'Colonnes'
                    : 'Mise en page'}
              </div>

              <div
                style={{
                  padding: '10px 0 0',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  flex: 1,
                  overflowY: 'auto',
                }}
              >
                {activeFormat !== 'srdoc' && (
                  <div>
                    <ParamLabel>Titre du carnet</ParamLabel>
                    <input
                      type="text"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      placeholder="Carnet de Route"
                      style={inputStyle}
                    />
                  </div>
                )}

                {!isCsvLike && activeFormat !== 'srdoc' && (
                  <div>
                    <ParamLabel>Version du carnet</ParamLabel>
                    <div
                      role="group"
                      aria-label="Version du carnet à exporter"
                      style={{
                        display: 'flex',
                        gap: '4px',
                        background: 'var(--bg-surface)',
                        borderRadius: '8px',
                        padding: '2px',
                      }}
                    >
                      {(['participant', 'solution'] as const).map((view) => (
                        <button
                          key={view}
                          type="button"
                          aria-pressed={carnetView === view}
                          onClick={() => dispatch({ type: 'SET_CARNET_VIEW', view })}
                          style={{
                            flex: 1,
                            height: '28px',
                            borderRadius: '6px',
                            border: 'none',
                            background: carnetView === view ? 'var(--bg-base)' : 'transparent',
                            color: carnetView === view ? 'var(--text-primary)' : 'var(--text-secondary)',
                            fontSize: '11px',
                            fontWeight: carnetView === view ? 700 : 500,
                            cursor: 'pointer',
                          }}
                        >
                          {view === 'participant' ? 'Participant' : 'Solution'}
                        </button>
                      ))}
                    </div>
                    <div style={{ marginTop: '4px', fontSize: '10.5px', lineHeight: 1.35, color: 'var(--text-secondary)' }}>
                      {carnetView === 'participant'
                        ? 'Consignes seules, sans corrigés.'
                        : 'Consignes et corrigés inclus.'}
                      {' '}Le fichier reprend cette version.
                    </div>
                  </div>
                )}

                {!isCsvLike && activeFormat !== 'srdoc' && (
                  <>
                    {/* Format & Dimensions */}
                    <div>
                      <ParamLabel>Format & Orientation</ParamLabel>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <select
                          value={layout.format}
                          onChange={(e) =>
                            updateLayout({ ...layout, format: e.target.value as PageFormatId })
                          }
                          style={{ ...inputStyle, flex: 1, cursor: 'pointer' }}
                        >
                          {(Object.keys(PAGE_FORMAT_DIMENSIONS_MM) as PageFormatId[]).map((fmt) => (
                            <option key={fmt} value={fmt}>
                              {PAGE_FORMAT_DIMENSIONS_MM[fmt].label}
                            </option>
                          ))}
                        </select>
                        <div
                          role="group"
                          aria-label="Orientation de la page"
                          style={{
                            display: 'flex',
                            gap: '2px',
                            background: 'var(--bg-surface)',
                            borderRadius: '8px',
                            padding: '2px',
                            flexShrink: 0,
                          }}
                        >
                          {(['portrait', 'landscape'] as const).map((orientation) => (
                            <button
                              key={orientation}
                              type="button"
                              onClick={() => updateLayout({ ...layout, orientation })}
                              aria-pressed={layout.orientation === orientation}
                              style={{
                                height: '28px',
                                padding: '0 9px',
                                borderRadius: '6px',
                                border: 'none',
                                background:
                                  layout.orientation === orientation ? 'var(--bg-base)' : 'transparent',
                                color:
                                  layout.orientation === orientation
                                    ? 'var(--text-primary)'
                                    : 'var(--text-secondary)',
                                fontSize: '11px',
                                fontWeight: layout.orientation === orientation ? 700 : 500,
                                cursor: 'pointer',
                              }}
                            >
                              {orientation === 'portrait' ? 'Portrait' : 'Paysage'}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Pages à exporter */}
                    {paginatedFormat && (
                      <div>
                        <ParamLabel>Pages à exporter</ParamLabel>
                        <div style={{ display: 'flex', gap: '4px', marginBottom: '6px' }}>
                          {([
                            { id: 'all' as const, label: 'Toutes les pages' },
                            { id: 'custom' as const, label: 'Sélection' },
                          ]).map((mode) => (
                            <button
                              key={mode.id}
                              type="button"
                              aria-pressed={pageSelectionMode === mode.id}
                              onClick={() => setPageSelectionMode(mode.id)}
                              style={{
                                flex: 1,
                                height: '30px',
                                borderRadius: '8px',
                                border: 'none',
                                background:
                                  pageSelectionMode === mode.id ? 'var(--bg-surface)' : 'transparent',
                                color:
                                  pageSelectionMode === mode.id
                                    ? 'var(--text-primary)'
                                    : 'var(--text-secondary)',
                                fontSize: '11px',
                                fontWeight: pageSelectionMode === mode.id ? 700 : 500,
                                cursor: 'pointer',
                              }}
                            >
                              {mode.label}
                            </button>
                          ))}
                        </div>
                        {pageSelectionMode === 'custom' && (
                          <>
                            <input
                              type="text"
                              value={pageSelectionInput}
                              onChange={(e) => setPageSelectionInput(e.target.value)}
                              placeholder="1,2,3 ou 4-7"
                              aria-label="Pages à exporter"
                              className="sr-export-input"
                              style={{ ...inputStyle, height: '30px', fontSize: '11.5px' }}
                            />
                            <div
                              style={{
                                marginTop: '4px',
                                fontSize: '10.5px',
                                lineHeight: 1.35,
                                color: pageSelectionInvalid
                                  ? 'var(--semantic-red)'
                                  : 'var(--text-secondary)',
                              }}
                            >
                              {pageSelectionInvalid
                                ? 'Indiquez des pages valides, par ex. 1,3 ou 4-7.'
                                : `${selectedPages.length} page${selectedPages.length > 1 ? 's' : ''} sélectionnée${selectedPages.length > 1 ? 's' : ''} sur ${previewPageCount}.`}
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {/* Thème de page */}
                    <div>
                      <ParamLabel>Apparence de la feuille</ParamLabel>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => updateLayout({ ...layout, paperTheme: 'paper' })}
                          style={{
                            flex: 1,
                            height: '32px',
                            borderRadius: '8px',
                            border: 'none',
                            background:
                              layout.paperTheme === 'paper'
                                ? 'var(--bg-surface)'
                                : 'transparent',
                            color:
                              layout.paperTheme === 'paper'
                                ? 'var(--text-primary)'
                                : 'var(--text-secondary)',
                            fontSize: '11.5px',
                            fontWeight: 500,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '5px',
                            cursor: 'pointer',
                          }}
                        >
                          <Sun size={12} />
                          <span>Papier blanc</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateLayout({ ...layout, paperTheme: 'app' })}
                          style={{
                            flex: 1,
                            height: '32px',
                            borderRadius: '8px',
                            border: 'none',
                            background:
                              layout.paperTheme === 'app'
                                ? 'var(--bg-surface)'
                                : 'transparent',
                            color:
                              layout.paperTheme === 'app'
                                ? 'var(--text-primary)'
                                : 'var(--text-secondary)',
                            fontSize: '11.5px',
                            fontWeight: 500,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '5px',
                            cursor: 'pointer',
                          }}
                        >
                          <Moon size={12} />
                          <span>Thème app</span>
                        </button>
                      </div>
                    </div>

                    {/* Repères d'étapes (A, B, C...) */}
                    <div>
                      <ParamLabel>Repères d'étapes</ParamLabel>
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '11.5px',
                          color: 'var(--text-primary)',
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(layout.showStageBadgesInExport)}
                          onChange={(e) =>
                            updateLayout({
                              ...layout,
                              showStageBadgesInExport: e.target.checked,
                            })
                          }
                          style={{ accentColor: 'var(--accent-default)' }}
                        />
                        <span>Afficher les badges A, B, C… dans la marge</span>
                      </label>
                    </div>

                    {/* Détail des tuiles cartographiques */}
                    <div>
                      <ParamLabel>Détail des cartes</ParamLabel>
                      <div
                        role="group"
                        aria-label="Détail des cartes à l'export"
                        style={{ display: 'flex', gap: '4px', marginBottom: '6px' }}
                      >
                        {([
                          { value: 0 as const, label: 'Normal' },
                          { value: 1 as const, label: 'Élevé' },
                          { value: 2 as const, label: 'Max' },
                        ]).map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            aria-pressed={tileBoost === option.value}
                            onClick={() => setTileBoost(option.value)}
                            style={{
                              flex: 1,
                              height: '30px',
                              borderRadius: '8px',
                              border: 'none',
                              background:
                                tileBoost === option.value ? 'var(--bg-surface)' : 'transparent',
                              color:
                                tileBoost === option.value
                                  ? 'var(--text-primary)'
                                  : 'var(--text-secondary)',
                              fontSize: '11px',
                              fontWeight: tileBoost === option.value ? 700 : 500,
                              cursor: 'pointer',
                            }}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                      <div
                        style={{
                          fontSize: '10.5px',
                          lineHeight: 1.35,
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {tileBoost === 0
                          ? 'Zoom natif : l’échelle et les étiquettes restent lisibles.'
                          : `Zoom +${tileBoost} : plus de détail, étiquettes ${tileBoost === 1 ? '2×' : '4×'} plus petites.`}
                        {' '}L’échelle de la carte ne change pas.
                      </div>
                    </div>

                    {/* Marges */}
                    <div>
                      <ParamLabel>Marges (mm)</ParamLabel>
                      <div style={{ display: 'flex', gap: '4px', marginBottom: '6px' }}>
                        {[
                          { label: '10 mm', mm: 10 },
                          { label: '18 mm', mm: 18 },
                          { label: '25 mm', mm: 25 },
                        ].map((p) => {
                          const activePreset =
                            layout.marginsMm.top === p.mm &&
                            layout.marginsMm.right === p.mm &&
                            layout.marginsMm.bottom === p.mm &&
                            layout.marginsMm.left === p.mm;
                          return (
                            <button
                              key={p.mm}
                              type="button"
                              aria-pressed={activePreset}
                              onClick={() =>
                                updateLayout({
                                  ...layout,
                                  marginsMm: { top: p.mm, right: p.mm, bottom: p.mm, left: p.mm },
                                })
                              }
                              style={{
                                flex: 1,
                                height: '30px',
                                borderRadius: '7px',
                                border: 'none',
                                background: activePreset ? 'var(--bg-surface)' : 'transparent',
                                color: activePreset ? 'var(--text-primary)' : 'var(--text-secondary)',
                                fontSize: '11px',
                                fontWeight: activePreset ? 700 : 500,
                                cursor: 'pointer',
                              }}
                            >
                              {p.label}
                            </button>
                          );
                        })}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                        {(['top', 'bottom', 'left', 'right'] as const).map((side) => {
                          const labels = { top: 'Haut', bottom: 'Bas', left: 'Gauche', right: 'Droite' };
                          return (
                            <label
                              key={side}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '6px',
                                fontSize: '11px',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              <span>{labels[side]}</span>
                              <input
                                type="number"
                                min={4}
                                max={50}
                                value={layout.marginsMm[side]}
                                onChange={(e) => {
                                  const v = Math.max(4, Math.min(50, Number(e.target.value) || 0));
                                  updateLayout({
                                    ...layout,
                                    marginsMm: { ...layout.marginsMm, [side]: v },
                                  });
                                }}
                                style={{ ...inputStyle, width: '62px', height: '28px', textAlign: 'right' }}
                              />
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* En-tête & Pied de page */}
                    <div>
                      <ParamLabel>En-tête & Pied de page</ParamLabel>
                      <div style={{ display: 'flex', gap: '4px', marginBottom: '8px' }}>
                        {(['header', 'footer'] as const).map((tab) => (
                          <button
                            key={tab}
                            type="button"
                            onClick={() => setHfTab(tab)}
                            style={{
                              flex: 1,
                              height: '30px',
                              borderRadius: '8px',
                              border: 'none',
                              background:
                                hfTab === tab ? 'var(--bg-surface)' : 'transparent',
                              color:
                                hfTab === tab ? 'var(--text-primary)' : 'var(--text-secondary)',
                              fontSize: '11px',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            {tab === 'header' ? 'En-tête' : 'Pied de page'}
                          </button>
                        ))}
                      </div>

                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '11.5px',
                          color: 'var(--text-primary)',
                          cursor: 'pointer',
                          marginBottom: '6px',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={activeHfCfg.enabled}
                          onChange={(e) => updateHf({ enabled: e.target.checked })}
                          style={{ accentColor: 'var(--accent-default)' }}
                        />
                        <span>Activer {hfTab === 'header' ? 'l’en-tête' : 'le pied de page'}</span>
                      </label>

                      {activeHfCfg.enabled && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            {(['left', 'center', 'right'] as const).map((slot) => {
                              const labels = { left: 'Gauche', center: 'Centre', right: 'Droite' };
                              return (
                                <button
                                  key={slot}
                                  type="button"
                                  aria-pressed={hfSlot === slot}
                                  onClick={() => setHfSlot(slot)}
                                  style={{
                                    flex: 1,
                                    height: '28px',
                                    borderRadius: '7px',
                                    border: 'none',
                                    background: hfSlot === slot ? 'var(--bg-surface)' : 'transparent',
                                    color: hfSlot === slot ? 'var(--text-primary)' : 'var(--text-secondary)',
                                    fontSize: '11px',
                                    fontWeight: hfSlot === slot ? 700 : 500,
                                    cursor: 'pointer',
                                  }}
                                >
                                  {labels[slot]}
                                </button>
                              );
                            })}
                          </div>
                          <input
                            type="text"
                            value={activeHfCfg[hfSlot]}
                            placeholder="Texte ({{title}}, {{page}}/{{pages}})"
                            onChange={(e) => updateHf({ [hfSlot]: e.target.value })}
                            style={{ ...inputStyle, height: '30px', fontSize: '11.5px' }}
                          />
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '2px' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={Boolean(activeHfCfg.showBorder)}
                                onChange={(e) => updateHf({ showBorder: e.target.checked })}
                                style={{ accentColor: 'var(--accent-default)' }}
                              />
                              <span>Ligne de séparation</span>
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={activeHfCfg.showOnFirstPage !== false}
                                onChange={(e) => updateHf({ showOnFirstPage: e.target.checked })}
                                style={{ accentColor: 'var(--accent-default)' }}
                              />
                              <span>Afficher sur la page 1</span>
                            </label>
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {isCsvLike && activeFormat === 'csv' && (
                  <div>
                    <ParamLabel>Séparateur</ParamLabel>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-default)', cursor: 'pointer' }}>
                        <input type="radio" checked={csvSeparator === ';'} onChange={() => setCsvSeparator(';')} style={{ accentColor: 'var(--accent-default)' }} />
                        Point-virgule (;)
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-default)', cursor: 'pointer' }}>
                        <input type="radio" checked={csvSeparator === ','} onChange={() => setCsvSeparator(',')} style={{ accentColor: 'var(--accent-default)' }} />
                        Virgule (,)
                      </label>
                    </div>
                  </div>
                )}

                {isCsvLike && (
                  <div>
                    <ParamLabel>Colonnes incluses</ParamLabel>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 8px' }}>
                      {CSV_COLUMNS.map((col) => (
                        <label
                          key={col.key}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '11px',
                            color: 'var(--text-dim)',
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={csvColumns.includes(col.key)}
                            onChange={() => toggleCol(col.key)}
                            style={{ accentColor: 'var(--accent-default)' }}
                          />
                          {col.label}
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              {!isNarrow && (
                <div style={{ paddingTop: '10px', flexShrink: 0 }}>
                  {exportAction}
                </div>
              )}
            </div>
          )}
        </div>

        {isNarrow && (
          <div
            style={{
              flexShrink: 0,
              padding: '10px 12px calc(10px + env(safe-area-inset-bottom, 0px))',
              background: 'var(--bg-panel)',
              borderTop: '1px solid var(--border-subtle)',
            }}
          >
            {exportAction}
          </div>
        )}

      </div>
  );

  if (embedded) return content;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(0, 0, 0, 0.78)',
        backdropFilter: 'blur(6px)',
      }}
      onClick={onClose}
    >
      {content}
    </div>
  );
}
