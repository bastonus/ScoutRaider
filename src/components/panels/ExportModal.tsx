/**
 * ExportModal.tsx — Fenêtre d'exportation du carnet (rendu pixel-par-pixel identique).
 *
 * - Formats : PDF (Chromium), PNG (pages 2×), HTML autonome (polices Base64), CSV, TSV
 * - Aperçu : rendu exact du carnet paginé (plus d'ancien aperçu ExportHTMLRenderer)
 * - Paramètres : format, orientation, dimensions, marges, thème papier/app,
 *   en-tête & pied de page personnalisables, et polices embarquées.
 */
import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  X,
  FileText,
  Globe,
  Table2,
  Image as ImageIcon,
  Sun,
  Moon,
  RotateCw,
  Type,
  Download,
} from 'lucide-react';
import { ExportService, CSV_COLUMNS } from '../../logic/ExportService';
import type { CsvColumnKey, ExportPipelineOptions } from '../../logic/ExportService';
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

type ExportFormatId = 'pdf' | 'png' | 'html' | 'csv' | 'tsv';

interface FormatDef {
  id: ExportFormatId;
  label: string;
  description: string;
  icon: React.ReactNode;
}

const FORMATS: FormatDef[] = [
  { id: 'pdf', label: 'PDF', description: 'Document vectoriel identique', icon: <FileText size={14} /> },
  { id: 'png', label: 'PNG', description: 'Images haute résolution (2×)', icon: <ImageIcon size={14} /> },
  { id: 'html', label: 'HTML', description: 'Page autonome + polices', icon: <Globe size={14} /> },
  { id: 'csv', label: 'CSV', description: 'Tableur (point-virgule)', icon: <Table2 size={14} /> },
  { id: 'tsv', label: 'TSV', description: 'Tableur (tabulation)', icon: <Table2 size={14} /> },
];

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
        fontSize: '10px',
        fontWeight: 700,
        color: 'var(--text-dim)',
        textTransform: 'uppercase',
        letterSpacing: '0.06em',
        marginBottom: '6px',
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
  const { state } = useApp();

  const [isNarrow, setIsNarrow] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 900 : false,
  );
  const [mobileTab, setMobileTab] = useState<'format' | 'preview' | 'params'>('preview');

  useEffect(() => {
    const handleResize = () => setIsNarrow(window.innerWidth < 900);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [activeFormat, setActiveFormat] = useState<ExportFormatId>('pdf');
  const [docTitle, setDocTitle] = useState(state.document_title || 'Carnet de Route');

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
    return { ...DEFAULT_CARNET_PAGE_LAYOUT, mode: 'page' };
  }, []);

  const [layout, setLayout] = useState<CarnetPageLayout>(initialLayout);
  const [hfTab, setHfTab] = useState<'header' | 'footer'>('footer');

  const updateLayout = (next: CarnetPageLayout) => {
    setLayout(next);
    window.dispatchEvent(new CustomEvent('scoutraider:update-page-layout', { detail: next }));
  };

  const liveCarnetRoot =
    typeof window !== 'undefined'
      ? ((window as any).__srCarnetExportRoot as HTMLElement | undefined)
      : undefined;

  const dims = useMemo(() => getPageDimensions(layout), [layout]);

  const [rawPreviewHtml, setRawPreviewHtml] = useState<string>('');
  const [previewPageCount, setPreviewPageCount] = useState<number>(0);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const previewWrapRef = useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState<number>(0.75);
  const [previewDims, setPreviewDims] = useState<ComputedPageDimensions>(dims);

  // Version du contenu : invalide les constructions en cours quand le carnet
  // change pendant que la modale est ouverte.
  const [contentVersion, setContentVersion] = useState(0);
  useEffect(() => {
    if (!liveCarnetRoot || typeof MutationObserver === 'undefined') return;
    let timer: number | undefined;
    const mo = new MutationObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setContentVersion((v) => v + 1), 350);
    });
    mo.observe(liveCarnetRoot, { childList: true, subtree: true, characterData: true });
    return () => {
      mo.disconnect();
      window.clearTimeout(timer);
    };
  }, [liveCarnetRoot]);

  const buildKey = `${docTitle}\u0000${contentVersion}\u0000${JSON.stringify(layout)}`;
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

  // La mise en page est calculée une seule fois par configuration : l'aperçu,
  // le redimensionnement et l'export réutilisent le même résultat.
  const ensurePaginated = useCallback(() => {
    const cached = paginatedRef.current;
    if (cached && cached.key === buildKey) return cached.promise;
    if (!liveCarnetRoot) {
      return Promise.reject(new Error('Carnet introuvable — ouvrez le panneau textuel.'));
    }
    const promise = buildPixelPerfectHtmlPages(
      liveCarnetRoot,
      { ...layout, mode: 'page' },
      docTitle,
      undefined,
      // Aucun encodage Base64 : la mise en page seule suffit pour l'écran.
      { inlineAssets: false },
    ).catch((err) => {
      if (paginatedRef.current?.promise === promise) paginatedRef.current = null;
      throw err;
    });
    paginatedRef.current = { key: buildKey, promise };
    return promise;
  }, [buildKey, liveCarnetRoot, layout, docTitle]);

  const ensureContinuous = useCallback(() => {
    const cached = continuousRef.current;
    if (cached && cached.key === buildKey) return cached.promise;
    if (!liveCarnetRoot) {
      return Promise.reject(new Error('Carnet introuvable — ouvrez le panneau textuel.'));
    }
    const promise = buildContinuousHtmlPage(
      liveCarnetRoot,
      { ...layout, mode: 'page' },
      docTitle,
      undefined,
      { inlineAssets: false },
    ).catch((err) => {
      if (continuousRef.current?.promise === promise) continuousRef.current = null;
      throw err;
    });
    continuousRef.current = { key: buildKey, promise };
    return promise;
  }, [buildKey, liveCarnetRoot, layout, docTitle]);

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
    if (activeFormat === 'csv' || activeFormat === 'tsv' || !liveCarnetRoot) {
      setRawPreviewHtml('');
      setPreviewPageCount(0);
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
  }, [activeFormat, continuousPreview, liveCarnetRoot, buildKey, ensureContinuous, ensurePaginated]);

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
  background: #141418 !important;
  padding: 20px 12px !important;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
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

  // CSV / TSV
  const [csvColumns, setCsvColumns] = useState<CsvColumnKey[]>(CSV_COLUMNS.map((c) => c.key));
  const [csvSeparator, setCsvSeparator] = useState(';');
  const [enrichedAddresses, setEnrichedAddresses] = useState<Record<string, string>>({});
  const [exporting, setExporting] = useState(false);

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
    try {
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

      if (!liveCarnetRoot) {
        alert('Ouvrez le carnet textuel pour exporter son rendu exact.');
        return;
      }

      if (assetCacheRef.current?.key !== buildKey) {
        assetCacheRef.current = { key: buildKey };
      }
      const assetCache = assetCacheRef.current;

      if (activeFormat === 'html') {
        // HTML = document continu, comme l'aperçu. Aucune pagination.
        const cont = await ensureContinuous();
        const inlined =
          assetCache.continuousHtml ??
          (assetCache.continuousHtml = await inlinePageHtmlAssets(cont.fullHtml));
        await exportCarnetPixelPerfectFromHtml(inlined, [], cont.dims, docTitle, 'html');
        return;
      }

      // La mise en page a déjà été calculée par l'aperçu : on réutilise
      // directement les pages construites, sans relancer la pagination.
      const built = await ensurePaginated();
      const inlinedFull =
        assetCache.paginatedFull ??
        (assetCache.paginatedFull = await inlinePageHtmlAssets(built.fullHtml));

      if (activeFormat === 'png') {
        // L'encodage Base64 des ressources est différé au moment de l'export.
        const inlinedPages =
          assetCache.paginatedPages ??
          (assetCache.paginatedPages = await Promise.all(
            built.pageHtmlList.map((page) => inlinePageHtmlAssets(page)),
          ));
        await exportCarnetPixelPerfectFromHtml(
          inlinedFull,
          inlinedPages,
          built.dims,
          docTitle,
          'png',
        );
      } else {
        await exportCarnetPixelPerfectFromHtml(
          inlinedFull,
          built.pageHtmlList,
          built.dims,
          docTitle,
          'pdf',
        );
      }
    } catch (err: any) {
      console.error('[ExportModal] Export failed:', err);
      alert(`Erreur lors de l'export : ${err?.message || err}`);
    } finally {
      setExporting(false);
    }
  };

  const toggleCol = (key: CsvColumnKey) => {
    setCsvColumns((prev) =>
      prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key],
    );
  };

  const isCsvLike = activeFormat === 'csv' || activeFormat === 'tsv';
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
    height: '28px',
    padding: '0 8px',
    borderRadius: '6px',
    border: '1px solid var(--border-subtle)',
    background: 'var(--bg-surface)',
    color: 'var(--text-primary)',
    fontSize: '11.5px',
    boxSizing: 'border-box',
  };

  const content = (
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: embedded ? '100%' : isNarrow ? '100%' : '1240px',
          maxWidth: embedded ? '100%' : isNarrow ? '100vw' : '96vw',
          height: embedded ? '100%' : isNarrow ? '100%' : '820px',
          maxHeight: embedded ? '100%' : isNarrow ? '100dvh' : '94vh',
          borderRadius: embedded || isNarrow ? 0 : '14px',
          background: 'var(--bg-elevated)',
          border: embedded || isNarrow ? 'none' : '1px solid var(--border-subtle)',
          boxShadow: embedded ? 'none' : 'var(--shadow-xl)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: isNarrow ? '10px 14px' : '12px 18px',
            borderBottom: '1px solid var(--border-subtle)',
            flexShrink: 0,
            background: 'var(--bg-panel)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
              Exporter le carnet
            </span>
            {!isNarrow && !isCsvLike && (
              <span
                style={{
                  fontSize: '10.5px',
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--text-dim)',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  padding: '2px 8px',
                  borderRadius: '9999px',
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

        {/* Mobile Tab Switcher */}
        {isNarrow && (
          <div
            style={{
              display: 'flex',
              borderBottom: '1px solid var(--border-subtle)',
              background: 'var(--bg-panel)',
              flexShrink: 0,
            }}
          >
            {(['format', 'preview', 'params'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setMobileTab(tab)}
                style={{
                  flex: 1,
                  padding: '9px 4px',
                  background: mobileTab === tab ? 'var(--bg-hover)' : 'transparent',
                  border: 'none',
                  borderBottom:
                    mobileTab === tab
                      ? '2px solid var(--accent-default)'
                      : '2px solid transparent',
                  color: mobileTab === tab ? 'var(--text-primary)' : 'var(--text-dim)',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {tab === 'format'
                  ? `Format (${activeFormat.toUpperCase()})`
                  : tab === 'preview'
                    ? 'Aperçu'
                    : 'Paramètres'}
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
          {/* Left: Format selector */}
          {(!isNarrow || mobileTab === 'format') && (
            <div
              style={{
                width: isNarrow ? '100%' : '185px',
                flexShrink: 0,
                borderRight: isNarrow ? 'none' : '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                padding: '10px 8px',
                gap: '4px',
                background: 'var(--bg-panel)',
              }}
            >
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  color: 'var(--text-dim)',
                  padding: '2px 8px 6px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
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
                      if (isNarrow) setMobileTab('preview');
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '9px',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: active
                        ? '1px solid rgba(171, 241, 186, 0.35)'
                        : '1px solid transparent',
                      background: active ? 'var(--accent-transparent)' : 'transparent',
                      color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 100ms ease',
                    }}
                  >
                    <div style={{ color: active ? 'var(--accent-hover)' : 'var(--text-dim)' }}>
                      {fmt.icon}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '12px', fontWeight: active ? 600 : 500 }}>
                        {fmt.label}
                      </div>
                      <div
                        style={{
                          fontSize: '10px',
                          color: 'var(--text-dim)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {fmt.description}
                      </div>
                    </div>
                  </button>
                );
              })}

              {!isCsvLike && (
                <div
                  style={{
                    marginTop: 'auto',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '10.5px',
                    color: 'var(--text-dim)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    <Type size={12} />
                    <span>Polices embarquées</span>
                  </div>
                  <span>{loadedFontsCount} polices actives inlinées en Base64</span>
                </div>
              )}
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
                borderRight: isNarrow ? 'none' : '1px solid var(--border-subtle)',
                background: '#141418',
              }}
            >
              <div
                style={{
                  padding: '8px 14px',
                  borderBottom: '1px solid var(--border-subtle)',
                  fontSize: '11px',
                  fontWeight: 500,
                  color: 'var(--text-dim)',
                  flexShrink: 0,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: 'var(--bg-panel)',
                }}
              >
                <span>
                  {isCsvLike
                    ? `Aperçu tableau (${activeFormat.toUpperCase()})`
                    : 'Aperçu exact du carnet'}
                </span>
                {!isCsvLike && (
                  <span style={{ fontSize: '10.5px', fontFamily: 'var(--font-mono)' }}>
                    {previewLoading
                      ? 'Mise en page…'
                      : continuousPreview
                        ? `Flux continu • ${Math.round(previewScale * 100)}% • ${Math.round(dims.widthPx)} px de large`
                        : `${previewPageCount} page${previewPageCount > 1 ? 's' : ''} • ${Math.round(previewScale * 100)}% • ${Math.round(dims.widthPx)} × ${Math.round(dims.heightPx)} px`}
                  </span>
                )}
              </div>

              <div ref={previewWrapRef} style={{ flex: 1, overflow: 'auto', minHeight: 0 }}>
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
                ) : liveCarnetRoot ? (
                  <iframe
                    srcDoc={previewHtml}
                    style={{
                      width: '100%',
                      height: '100%',
                      border: 'none',
                      background: '#141418',
                    }}
                    title="Aperçu exact du carnet"
                  />
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      height: '100%',
                      padding: '24px',
                      textAlign: 'center',
                      color: 'var(--text-dim)',
                      fontSize: '12px',
                    }}
                  >
                    Affichez le panneau du carnet textuel pour prévisualiser et exporter sa mise en page exacte.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Right: Page Layout, Margins, Fonts, Header/Footer Parameters */}
          {(!isNarrow || mobileTab === 'params') && (
            <div
              style={{
                width: isNarrow ? '100%' : '290px',
                flexShrink: 0,
                display: 'flex',
                flexDirection: 'column',
                background: 'var(--bg-panel)',
              }}
            >
              <div
                style={{
                  padding: '8px 14px',
                  borderBottom: '1px solid var(--border-subtle)',
                  fontSize: '10px',
                  fontWeight: 700,
                  color: 'var(--text-dim)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  flexShrink: 0,
                }}
              >
                Mise en page & Paramètres
              </div>

              <div
                style={{
                  padding: '12px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                  flex: 1,
                  overflowY: 'auto',
                }}
              >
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

                {!isCsvLike && (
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
                        <button
                          type="button"
                          onClick={() =>
                            updateLayout({
                              ...layout,
                              orientation:
                                layout.orientation === 'portrait' ? 'landscape' : 'portrait',
                            })
                          }
                          title="Basculer Portrait / Paysage"
                          style={{
                            height: '28px',
                            padding: '0 8px',
                            borderRadius: '6px',
                            border: '1px solid var(--border-subtle)',
                            background: 'var(--bg-surface)',
                            color: 'var(--text-primary)',
                            fontSize: '11px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          <RotateCw size={12} />
                          <span>{layout.orientation === 'portrait' ? 'Portrait' : 'Paysage'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Thème de page */}
                    <div>
                      <ParamLabel>Apparence de la feuille</ParamLabel>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => updateLayout({ ...layout, paperTheme: 'paper' })}
                          style={{
                            flex: 1,
                            height: '28px',
                            borderRadius: '6px',
                            border:
                              layout.paperTheme === 'paper'
                                ? '1px solid var(--accent-default)'
                                : '1px solid var(--border-subtle)',
                            background:
                              layout.paperTheme === 'paper'
                                ? 'var(--accent-transparent)'
                                : 'var(--bg-surface)',
                            color:
                              layout.paperTheme === 'paper'
                                ? 'var(--accent-hover)'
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
                            height: '28px',
                            borderRadius: '6px',
                            border:
                              layout.paperTheme === 'app'
                                ? '1px solid var(--accent-default)'
                                : '1px solid var(--border-subtle)',
                            background:
                              layout.paperTheme === 'app'
                                ? 'var(--accent-transparent)'
                                : 'var(--bg-surface)',
                            color:
                              layout.paperTheme === 'app'
                                ? 'var(--accent-hover)'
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

                    {/* Marges */}
                    <div>
                      <ParamLabel>Marges (mm)</ParamLabel>
                      <div style={{ display: 'flex', gap: '4px', marginBottom: '6px' }}>
                        {[
                          { label: '10 mm', mm: 10 },
                          { label: '18 mm', mm: 18 },
                          { label: '25 mm', mm: 25 },
                        ].map((p) => (
                          <button
                            key={p.mm}
                            type="button"
                            onClick={() =>
                              updateLayout({
                                ...layout,
                                marginsMm: { top: p.mm, right: p.mm, bottom: p.mm, left: p.mm },
                              })
                            }
                            style={{
                              flex: 1,
                              height: '24px',
                              borderRadius: '5px',
                              border: '1px solid var(--border-subtle)',
                              background: 'var(--bg-surface)',
                              color: 'var(--text-secondary)',
                              fontSize: '10.5px',
                              cursor: 'pointer',
                            }}
                          >
                            {p.label}
                          </button>
                        ))}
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
                                style={{ ...inputStyle, width: '62px', height: '24px', textAlign: 'right' }}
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
                              height: '26px',
                              borderRadius: '6px',
                              border: '1px solid var(--border-subtle)',
                              background:
                                hfTab === tab ? 'var(--accent-transparent)' : 'var(--bg-surface)',
                              color:
                                hfTab === tab ? 'var(--accent-hover)' : 'var(--text-secondary)',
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
                          {(['left', 'center', 'right'] as const).map((slot) => {
                            const labels = { left: 'Gauche', center: 'Centre', right: 'Droite' };
                            return (
                              <input
                                key={slot}
                                type="text"
                                value={activeHfCfg[slot]}
                                placeholder={`${labels[slot]} ({{title}}, {{page}}/{{pages}})`}
                                onChange={(e) => updateHf({ [slot]: e.target.value })}
                                style={{ ...inputStyle, height: '25px', fontSize: '11px' }}
                              />
                            );
                          })}
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '2px' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10.5px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={Boolean(activeHfCfg.showBorder)}
                                onChange={(e) => updateHf({ showBorder: e.target.checked })}
                                style={{ accentColor: 'var(--accent-default)' }}
                              />
                              <span>Bordure</span>
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10.5px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={activeHfCfg.showOnFirstPage !== false}
                                onChange={(e) => updateHf({ showOnFirstPage: e.target.checked })}
                                style={{ accentColor: 'var(--accent-default)' }}
                              />
                              <span>Page 1</span>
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
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '220px', overflowY: 'auto' }}>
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
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            padding: '10px 18px',
            borderTop: '1px solid var(--border-subtle)',
            flexShrink: 0,
            background: 'var(--bg-panel)',
          }}
        >
          <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
            {isCsvLike
              ? `${tableData.length > 4 ? tableData.length - 4 : 0} lignes prêtes`
              : 'Rendu identique au carnet (polices, blocs, couleurs et marges)'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '0 14px',
                height: '30px',
                background: 'transparent',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                color: 'var(--text-dim)',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: 500,
              }}
            >
              {embedded ? 'Retour au partage' : 'Annuler'}
            </button>
            <button
              type="button"
              onClick={handleExport}
              disabled={exporting}
              style={{
                padding: '0 16px',
                height: '30px',
                background: 'var(--accent-default)',
                border: 'none',
                borderRadius: '8px',
                color: 'var(--accent-primary-text)',
                cursor: exporting ? 'wait' : 'pointer',
                fontSize: '12px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Download size={13} />
              <span>{exporting ? 'Export en cours…' : `Exporter (${activeFormat.toUpperCase()})`}</span>
            </button>
          </div>
        </div>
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
