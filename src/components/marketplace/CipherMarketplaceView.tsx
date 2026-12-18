import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Filter,
  Info,
  Search,
  X,
} from 'lucide-react';
import {
  IMPLEMENTED_MODULES,
  getModuleSettingsSchema,
  getSennaarLanguages,
  getSennaarLanguageMeta,
  renderElevationPreview,
  renderGilwellSvgPreview,
  translateTextToSennaar,
  type EncodeOptions,
  type ImplementedModuleId,
  type ImplementedModuleInfo,
  type SennaarLanguageId,
} from '../../logic/ModuleEngine';
import { isAnnexeDisabledForModule, getModuleAnnexeDefinition } from '../../logic/annexeRegistry';
import {
  MODULE_HISTORY_CATALOG,
  getMergedLinksForModule,
  getModuleChronologyYear,
} from '../../logic/moduleHistoryCatalog';
import { type MarketplaceSlideKind } from '../../logic/marketplacePreviewPrefs';
import {
  COMPANION_FAMILIES,
  computeModuleAffinity,
  formatKeywordLabel,
  getModuleFamily,
  getModuleKeywords,
  getRelatedModules,
  getRelatedPlannedCatalogEntries,
  type ManifestFamilyId,
} from '../../logic/manifestAffinity';
import { ModuleAnnexeBody } from '../editor/AnnexeDrawer';
import { CipherEncodedOutput } from '../editor/UnifiedCipherEditor';
import { useResolvedTheme } from '../ui/ContextMenuLibrary';
import {
  CardGridSkeleton,
  LazyPreviewSlot,
  useProgressiveBatch,
} from '../common/LazyPreviewSlot';
import FamiliesOverflowBar from './FamiliesOverflowBar';

interface CipherMarketplaceViewProps {
  installedModuleIds: ImplementedModuleId[];
  onToggleInstallModule: (moduleId: ImplementedModuleId) => void;
  onInstallAllModules?: () => void;
  onSendToEditor?: (
    moduleId: ImplementedModuleId,
    sampleText: string,
    vigenereKey: string,
  ) => void;
  onInsertToolIntoEditor: (moduleId: ImplementedModuleId, sampleText?: string) => void;
  onTestModule?: (moduleId: ImplementedModuleId, label: string, sampleText?: string) => void;
  embeddedHeader?: boolean;
  compact?: boolean;
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
  selectedModuleId?: ImplementedModuleId | null;
  onOpenModuleDetail?: (moduleId: ImplementedModuleId) => void;
  onCloseModuleDetail?: () => void;
  externalReferenceModuleId?: ImplementedModuleId | '';
  onExternalReferenceChange?: (refId: ImplementedModuleId | '') => void;
  externalSearchQuery?: string;
  onExternalSearchChange?: (query: string) => void;
  externalFamilyFilter?: ManifestFamilyId | 'all';
  onExternalFamilyChange?: (fam: ManifestFamilyId | 'all') => void;
  externalSortMode?: MarketplaceSortMode;
  onExternalSortModeChange?: (mode: MarketplaceSortMode) => void;
  externalInstalledOnly?: boolean;
  hideEmbeddedControls?: boolean;
  onCloseModal?: () => void;
}

export type MarketplaceSortMode = 'default' | 'alpha' | 'date_asc' | 'date_desc' | 'affinity';

const GRAPHIC_TOOL_IDS = new Set<string>([
  'gilwell',
  'profil_altimetrique',
  'apercu_carte',
  'carte_simple',
]);

const SLIDE_KIND_LABELS: Record<MarketplaceSlideKind, string> = {
  encoded: 'Encodé',
  annexe: 'Annexe',
  image: 'Image',
};

const DEFAULT_SPECIMEN_OPTS: EncodeOptions = {
  maritimeMode: 'svg',
  templierMode: 'svg',
  drapeauxMode: 'svg',
  semaphoreMode: 'svg',
  dancingMenMode: 'svg',
  diceCipherMode: 'origin_single',
  diceRenderStyle: 'svg',
  dorabellaMode: 'svg',
  fontanaMode: 'svg',
  mandalorianMode: 'svg',
  hexahueMode: 'svg',
  hexahueSpaceStyle: 'black',
  klingonMode: 'svg',
  klingonStyle: 'hasta',
  aurebeshMode: 'svg',
  aurebeshStyle: 'standard',
  aurebeshDigraphs: true,
  tradeCodeMode: 'svg',
  gnommishMode: 'svg',
  deadspaceMode: 'svg',
  gerudoMode: 'svg',
  sheikahMode: 'svg',
  sheikahStyle: 'regular',
  hylianBotwMode: 'svg',
  hylianSsMode: 'svg',
  hylianTpMode: 'svg',
  hylianTpStyle: 'gcn_regular',
  hylianWwMode: 'svg',
  hylian64Mode: 'svg',
  chineseVariant: 'classic',
  chineseDigits: false,
  chineseRotate90: false,
  mapCipherMode: 'svg',
  verticalStyle: 'courbes',
  verticalDirection: 'rows_bottom_up',
  verticalRotationMode: 'fixed_90',
  verticalMaxRows: 0,
  verticalRuledLines: false,
  verticalMode: 'svg',
  cirthFont: 'svg',
};

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function renderGraphicToolPreviewSvg(modId: string, isDark: boolean): string | null {
  if (modId === 'gilwell') {
    return renderGilwellSvgPreview(
      [
        { id: 'g1', azimuth: 35, distanceM: 450, label: 'Départ', text: 'Sentier Est' },
        { id: 'g2', azimuth: 120, distanceM: 600, label: 'Col', text: 'Lisière nord' },
      ],
      'ltr',
      {
        showNorth: true,
        columnsPerPage: 1,
        numberingEnabled: true,
      },
    );
  }
  if (modId === 'profil_altimetrique') {
    return renderElevationPreview(
      [
        { distance_m: 0, elevation_m: 500 },
        { distance_m: 500, elevation_m: 650 },
        { distance_m: 1000, elevation_m: 810 },
        { distance_m: 1600, elevation_m: 720 },
      ],
      340,
      104,
    ).svg;
  }
  if (modId === 'apercu_carte' || modId === 'carte_simple') {
    const stroke = isDark ? '#E4E4E7' : '#1E293B';
    const muted = isDark ? '#A1A1AA' : '#475569';
    const border = isDark ? '#3F3F46' : '#CBD5E1';
    const accent = isDark ? '#F4F4F5' : '#0F172A';
    const title = modId === 'apercu_carte' ? 'CARTOUCHE IGN 1:25 000' : 'EXTRAIT SECTEUR A';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 92" width="320" height="92" fill="none">
      <rect x="2" y="2" width="316" height="88" rx="8" stroke="${border}" stroke-width="1.2"/>
      <g transform="translate(36, 46)">
        <circle r="20" stroke="${border}" stroke-width="1"/>
        <path d="M0 -17 L5 4 L0 0 L-5 4 Z" fill="${accent}"/>
        <path d="M0 17 L5 4 L0 0 L-5 4 Z" fill="${muted}" opacity="0.45"/>
        <text x="0" y="-22" text-anchor="middle" fill="${stroke}" font-size="9" font-weight="700" font-family="var(--font-ui, sans-serif)">N</text>
      </g>
      <text x="78" y="28" fill="${stroke}" font-size="11" font-weight="700" font-family="var(--font-ui, sans-serif)">${title}</text>
      <text x="78" y="45" fill="${muted}" font-size="10" font-family="var(--font-mono, monospace)">Urgences : 112 · 15 · PGHM</text>
      <path d="M78 65 H178 M78 60 V70 M128 62 V68 M178 60 V70" stroke="${stroke}" stroke-width="1.4"/>
      <text x="186" y="68" fill="${muted}" font-size="9.5" font-family="var(--font-mono, monospace)">0 — 500 m</text>
    </svg>`;
  }
  return null;
}

function isWideDiagramSvg(svg: string): boolean {
  const wMatch = svg.match(/\bwidth="([0-9.]+)"/);
  if (wMatch && Number(wMatch[1]) > 260) return true;
  const vbMatch = svg.match(/\bviewBox="[0-9.\s-]+ ([0-9.]+) ([0-9.]+)"/);
  if (vbMatch && Number(vbMatch[1]) > 260) return true;
  return false;
}

function PreviewFitBox({
  children,
  allowWrap = false,
  maxScale = 1,
  contentKey,
}: {
  children: React.ReactNode | ((wrapWidthPx: number) => React.ReactNode);
  allowWrap?: boolean;
  maxScale?: number;
  contentKey?: string | number;
}) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [fit, setFit] = useState<{ scale: number; wrapWidth: number }>({
    scale: 1,
    wrapWidth: 320,
  });
  const fitRef = useRef(fit);
  fitRef.current = fit;

  const trackerRef = useRef<{
    contentKey: string | number | undefined;
    ow: number;
    oh: number;
    phase: 'measure' | 'settled' | 'reflowing';
    adjusts: number;
  }>({
    contentKey,
    ow: 0,
    oh: 0,
    phase: 'measure',
    adjusts: 0,
  });

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const quantizeWidth = (w: number) => Math.max(150, Math.floor(w / 4) * 4);
    const quantizeScale = (s: number) => Math.max(0.18, Math.floor(s * 50) / 50);

    const recompute = () => {
      const ow = outer.clientWidth;
      const oh = outer.clientHeight;
      if (ow <= 0 || oh <= 0) return;

      if (!allowWrap) {
        const cw = Math.max(inner.scrollWidth, inner.offsetWidth);
        const ch = Math.max(inner.scrollHeight, inner.offsetHeight);
        if (cw <= 0 || ch <= 0) return;
        const rawScale = Math.min(maxScale, (ow * 0.96) / cw, (oh * 0.94) / ch);
        const nextScale = Math.max(0.18, Math.floor(rawScale * 1000) / 1000);
        setFit((prev) =>
          Math.abs(prev.scale - nextScale) < 0.002 && prev.wrapWidth === ow
            ? prev
            : { scale: nextScale, wrapWidth: ow },
        );
        return;
      }

      const tracker = trackerRef.current;
      const sizeChanged = Math.abs(tracker.ow - ow) > 4 || Math.abs(tracker.oh - oh) > 4;
      const keyChanged = tracker.contentKey !== contentKey;

      if (tracker.ow === 0 || sizeChanged || keyChanged) {
        tracker.contentKey = contentKey;
        tracker.ow = ow;
        tracker.oh = oh;
        tracker.phase = 'measure';
        tracker.adjusts = 0;
        const baseWrap = quantizeWidth(ow);
        if (
          Math.abs(fitRef.current.scale - 1) > 0.015 ||
          Math.abs(fitRef.current.wrapWidth - baseWrap) > 4
        ) {
          setFit({ scale: 1, wrapWidth: baseWrap });
          return;
        }
      }

      if (tracker.adjusts >= 6) return;

      const cur = fitRef.current;
      const cw = Math.max(inner.scrollWidth, inner.offsetWidth);
      const ch = Math.max(inner.scrollHeight, inner.offsetHeight);
      if (cw <= 0 || ch <= 0) return;

      const fitsWidth = cw * cur.scale <= ow + 2;
      const fitsHeight = ch * cur.scale <= oh + 2;

      if (fitsWidth && fitsHeight) {
        if (tracker.phase === 'measure' && maxScale > 1.05) {
          // If it's a single wide horizontal strip with vertical room left, try a soft wrap first
          // while preserving a reasonable minimum line width (never 1-token skinny columns).
          if (
            ch < oh * 0.42 &&
            cw > ow * 0.62 &&
            cur.wrapWidth > Math.max(156, Math.floor(ow * 0.68))
          ) {
            const softWrap = quantizeWidth(Math.max(ow * 0.64, cw * 0.56));
            if (softWrap < cur.wrapWidth - 12) {
              tracker.phase = 'reflowing';
              tracker.adjusts += 1;
              setFit({ scale: 1, wrapWidth: softWrap });
              return;
            }
          }

          // Upscale smoothly up to maxScale without shrinking wrapWidth below 150px
          const targetMax = Math.min(maxScale, (ow * 0.94) / cw, (oh * 0.9) / ch);
          const upScale = quantizeScale(targetMax);
          if (upScale > 1.06) {
            const targetWrap = quantizeWidth(Math.max(cw, Math.min(cur.wrapWidth, ow / upScale)));
            const safeScale = quantizeScale(Math.min(upScale, (ow * 0.96) / Math.max(cw, 1), (oh * 0.94) / Math.max(ch, 1)));
            tracker.phase = 'settled';
            tracker.adjusts += 1;
            setFit({ scale: Math.max(1, safeScale), wrapWidth: targetWrap });
            return;
          }
        }
        tracker.phase = 'settled';
        return;
      }

      // Overflowed container: compute smaller scale and allow wider unscaled line width
      tracker.phase = 'reflowing';
      const vertTarget = fitsHeight ? cur.scale : (oh * 0.94) / ch;
      const horizTarget = fitsWidth ? cur.scale : (ow * 0.96) / cw;
      let quantizedScale = quantizeScale(Math.min(cur.scale, vertTarget, horizTarget));
      if (quantizedScale >= cur.scale - 0.005 && cur.scale > 0.18) {
        quantizedScale = Math.max(0.18, Math.round((cur.scale - 0.05) * 50) / 50);
      }
      const nextWrapWidth = quantizeWidth(ow / quantizedScale);

      if (
        Math.abs(quantizedScale - cur.scale) >= 0.015 ||
        Math.abs(nextWrapWidth - cur.wrapWidth) >= 4
      ) {
        tracker.adjusts += 1;
        setFit({ scale: quantizedScale, wrapWidth: nextWrapWidth });
      }
    };

    recompute();
    const ro = new ResizeObserver(recompute);
    ro.observe(outer);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [allowWrap, maxScale, contentKey, fit.scale, fit.wrapWidth]);

  const renderedChildren =
    typeof children === 'function' ? children(fit.wrapWidth) : children;

  return (
    <div
      ref={outerRef}
      className="sr-marketplace-preview-fit"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <div
        ref={innerRef}
        style={{
          width: allowWrap ? 'fit-content' : 'max-content',
          maxWidth: allowWrap ? `${fit.wrapWidth}px` : undefined,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflowWrap: allowWrap ? 'anywhere' : undefined,
          transform: Math.abs(fit.scale - 1) > 0.002 ? `scale(${fit.scale})` : undefined,
          transformOrigin: 'center center',
          flexShrink: 0,
        }}
      >
        {renderedChildren}
      </div>
    </div>
  );
}

export function EncodedSpecimenPreview({
  mod,
  sampleText,
  encodeOptsOverride,
  isDark,
  maxScale = 1,
}: {
  mod: ImplementedModuleInfo;
  sampleText: string;
  encodeOptsOverride?: EncodeOptions;
  isDark: boolean;
  maxScale?: number;
}) {
  const graphicSvg = useMemo(
    () => (GRAPHIC_TOOL_IDS.has(mod.id) ? renderGraphicToolPreviewSvg(mod.id, isDark) : null),
    [mod.id, isDark],
  );

  if (graphicSvg) {
    return (
      <PreviewFitBox maxScale={maxScale} contentKey={`${mod.id}:graphic:${isDark}:${maxScale}`}>
        <div
          className="sr-marketplace-svg-thumb"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-primary)',
          }}
          dangerouslySetInnerHTML={{ __html: graphicSvg }}
        />
      </PreviewFitBox>
    );
  }

  const baseOpts: EncodeOptions = encodeOptsOverride ?? {
    ...DEFAULT_SPECIMEN_OPTS,
    key: mod.id === 'vigenere' ? 'MOUSTACHE' : undefined,
    tengwarFont: mod.id === 'noir_parler' ? 'svg_ring' : 'svg',
  };

  return (
    <PreviewFitBox
      allowWrap
      maxScale={maxScale}
      contentKey={`${mod.id}:${sampleText}:${maxScale}:${JSON.stringify(baseOpts)}`}
    >
      {(wrapWidthPx) => (
        <CipherEncodedOutput
          moduleId={mod.id}
          clearText={sampleText}
          encodeOpts={{
            ...baseOpts,
            maxSvgWordWidthPx: Math.max(140, wrapWidthPx - 8),
          }}
          effectiveView="participant"
          textAlign="center"
        />
      )}
    </PreviewFitBox>
  );
}

function AnnexeVisualPreview({
  mod,
  compact = false,
  maxScale = 1,
  isDark = true,
}: {
  mod: ImplementedModuleInfo;
  compact?: boolean;
  maxScale?: number;
  isDark?: boolean;
}) {
  const annexeGreen = isDark ? '#ABF1BA' : '#15803D';
  const annexeDef = useMemo(
    () =>
      !isAnnexeDisabledForModule(mod.id)
        ? getModuleAnnexeDefinition(
            mod.id,
            {
              ...DEFAULT_SPECIMEN_OPTS,
              key: mod.id === 'vigenere' ? 'MOUSTACHE' : undefined,
              tengwarFont: mod.id === 'noir_parler' ? 'svg_ring' : 'svg',
            },
            {},
            { annexeColorMode: 'single', accentColor: annexeGreen },
          )
        : null,
    [mod.id, annexeGreen],
  );

  if (!annexeDef) return null;

  if (annexeDef.diagramSvgs && annexeDef.diagramSvgs.length > 0) {
    const firstIsWide = isWideDiagramSvg(annexeDef.diagramSvgs[0].svg);
    const slice = firstIsWide
      ? annexeDef.diagramSvgs.slice(0, 1)
      : annexeDef.diagramSvgs.slice(0, maxScale > 1 ? 8 : compact ? 3 : 4);
    return (
      <PreviewFitBox maxScale={maxScale}>
        <div
          className="sr-annexe-diagram-grid"
          style={{
            flexWrap: maxScale > 1 ? 'wrap' : 'nowrap',
            width: 'max-content',
            maxWidth: maxScale > 1 ? '640px' : undefined,
            justifyContent: 'center',
            alignItems: 'center',
            gap: compact ? '8px' : '12px',
            color: 'var(--text-primary)',
          }}
        >
          {slice.map((fig) => (
            <div
              key={fig.id}
              className="sr-annexe-diagram-card"
              style={{
                color: 'var(--text-primary)',
                flexShrink: 0,
              }}
              dangerouslySetInnerHTML={{ __html: fig.svg }}
            />
          ))}
        </div>
      </PreviewFitBox>
    );
  }

  if (annexeDef.diagramSvg) {
    return (
      <PreviewFitBox maxScale={maxScale}>
        <div
          className="sr-annexe-diagram"
          style={{
            width: '440px',
            maxWidth: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-primary)',
          }}
          dangerouslySetInnerHTML={{ __html: annexeDef.diagramSvg }}
        />
      </PreviewFitBox>
    );
  }

  if (annexeDef.svgItems && annexeDef.svgItems.length > 0) {
    const slice = annexeDef.svgItems.slice(0, maxScale > 1 ? 14 : compact ? 5 : 6);
    return (
      <PreviewFitBox maxScale={maxScale}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            flexWrap: maxScale > 1 ? 'wrap' : 'nowrap',
            maxWidth: maxScale > 1 ? '520px' : undefined,
            gap: compact ? '8px' : '10px',
          }}
        >
          {slice.map((item) => (
            <div
              key={item.key}
              style={{
                display: 'inline-flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '3px',
                flexShrink: 0,
              }}
            >
              <div
                className="sr-annexe-svg-tile"
                style={{ color: 'var(--text-primary)' }}
                dangerouslySetInnerHTML={{ __html: item.svg }}
              />
              <span className="font-mono" style={{ fontSize: '10px', color: 'var(--text-dim)' }}>
                {item.key}
              </span>
            </div>
          ))}
        </div>
      </PreviewFitBox>
    );
  }

  if (annexeDef.gridRows && annexeDef.gridRows.length > 0) {
    const maxRows = maxScale > 1 ? 10 : compact ? 4 : 5;
    const maxCols = maxScale > 1 ? 12 : compact ? 6 : 7;
    const rowSlice = annexeDef.gridRows.slice(0, maxRows);
    return (
      <PreviewFitBox maxScale={maxScale}>
        <table
          className="font-mono tabular-nums"
          style={{
            borderCollapse: 'collapse',
            fontSize: compact ? '9.5px' : '10.5px',
            lineHeight: 1.2,
            color: 'var(--text-primary)',
          }}
        >
          <tbody>
            {rowSlice.map((row, rIdx) => (
              <tr key={rIdx}>
                {row.slice(0, maxCols).map((cell, cIdx) => {
                  const isHeader = annexeDef.crossTable && (rIdx === 0 || cIdx === 0);
                  return (
                    <td
                      key={cIdx}
                      style={{
                        padding: compact ? '2px 5px' : '3px 6px',
                        border: '1px solid var(--border-subtle)',
                        textAlign: 'center',
                        fontWeight: isHeader ? 700 : 400,
                        color:
                          rIdx === 0 && cIdx === 0
                            ? 'var(--text-dim)'
                            : isHeader
                              ? 'var(--text-primary)'
                              : 'var(--text-primary)',
                        background: isHeader ? 'var(--bg-surface)' : 'transparent',
                      }}
                    >
                      {cell}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </PreviewFitBox>
    );
  }

  if (annexeDef.pairs && annexeDef.pairs.length > 0) {
    const slice = annexeDef.pairs.slice(0, maxScale > 1 ? 16 : compact ? 6 : 8);
    return (
      <PreviewFitBox allowWrap maxScale={maxScale}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: compact ? '4px 10px' : '6px 12px',
            padding: '2px',
          }}
        >
          {slice.map((p, idx) => (
            <span
              key={`${p.key}-${idx}`}
              style={{
                display: 'inline-flex',
                alignItems: 'baseline',
                gap: '4px',
                fontSize: compact ? '11.5px' : '12px',
              }}
            >
              <span className="font-mono" style={{ fontSize: '10.5px', color: 'var(--text-dim)', fontWeight: 600 }}>
                {p.key}
              </span>
              <span
                className={
                  p.valueClass || annexeDef.valueClass
                    ? `sr-annexe-glyph ${p.valueClass || annexeDef.valueClass}`
                    : 'font-mono'
                }
                style={{ color: 'var(--text-primary)' }}
              >
                {p.value}
              </span>
            </span>
          ))}
        </div>
      </PreviewFitBox>
    );
  }

  const noteText = annexeDef.notes?.[0] || annexeDef.subtitle;
  return (
    <PreviewFitBox allowWrap maxScale={maxScale}>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: '4px',
          padding: '0 4px',
        }}
      >
        <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
          {annexeDef.title}
        </span>
        {noteText && (
          <span
            style={{
              fontSize: '11px',
              lineHeight: 1.35,
              color: 'var(--text-secondary)',
            }}
          >
            {noteText}
          </span>
        )}
      </div>
    </PreviewFitBox>
  );
}

/**
 * Standardized single-block full-size card shared across all dispositions (Modal, Page, Sidebar, Panels, and Related Codes).
 */
export function CipherModuleCard({
  mod,
  isInstalled,
  isDark,
  highlighted = false,
  isReference = false,
  showEraSubtitle = false,
  badgeText,
  badgeTooltip,
  onOpen,
  onToggleInstall,
  onInsert,
}: {
  mod: ImplementedModuleInfo;
  isInstalled: boolean;
  isDark: boolean;
  compact?: boolean;
  highlighted?: boolean;
  isReference?: boolean;
  showEraSubtitle?: boolean;
  badgeText?: string;
  badgeTooltip?: string;
  onOpen: () => void;
  onToggleInstall?: () => void;
  onInsert: (sample: string) => void;
  onTest?: (sample: string) => void;
}) {
  const profile = MODULE_HISTORY_CATALOG[mod.id];
  const [badgeHoverRect, setBadgeHoverRect] = useState<DOMRect | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const justDraggedRef = useRef(false);

  const tooltipLabel = isReference
    ? 'Code de référence pour le tri par proximité'
    : badgeTooltip;

  return (
    <article
      role="button"
      tabIndex={0}
      draggable
      data-active={highlighted ? 'true' : 'false'}
      data-reference={isReference ? 'true' : 'false'}
      className="sr-marketplace-card"
      onDragStart={(e) => {
        setIsDragging(true);
        justDraggedRef.current = true;
        e.dataTransfer.setData('application/x-scoutraider-module', mod.id);
        e.dataTransfer.setData(
          'application/x-scoutraider-resource',
          JSON.stringify({
            kind: 'code',
            id: mod.id,
            name: mod.label,
            sampleClear: profile?.sampleClear || 'SCOUT',
          }),
        );
        e.dataTransfer.setData('text/plain', mod.label);
        e.dataTransfer.effectAllowed = 'copy';
        try {
          e.dataTransfer.setDragImage(e.currentTarget, 24, 24);
        } catch {}
      }}
      onDragEnd={() => {
        setIsDragging(false);
        requestAnimationFrame(() => {
          justDraggedRef.current = false;
        });
      }}
      onClick={() => {
        if (justDraggedRef.current) return;
        onOpen();
      }}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onOpen();
        }
      }}
      style={{
        cursor: isDragging ? 'grabbing' : 'grab',
        opacity: isDragging ? 0.62 : 1,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Reserved HTML/SVG specimen frame (uniform 136px height across every disposition) */}
      <div
        style={{
          position: 'relative',
          height: '136px',
          width: '100%',
          background: 'var(--bg-dark)',
          borderBottom: '1px solid var(--border-subtle)',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: isReference || badgeText ? '30px 14px 10px' : '22px 14px 12px',
          flexShrink: 0,
        }}
      >
        {isReference ? (
          <span
            tabIndex={0}
            aria-label="Code de référence pour le tri par proximité"
            onMouseEnter={(e) => setBadgeHoverRect(e.currentTarget.getBoundingClientRect())}
            onMouseLeave={() => setBadgeHoverRect(null)}
            onFocus={(e) => setBadgeHoverRect(e.currentTarget.getBoundingClientRect())}
            onBlur={() => setBadgeHoverRect(null)}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              top: '8px',
              left: '8px',
              zIndex: 2,
              height: '24px',
              display: 'inline-flex',
              alignItems: 'center',
              fontSize: '11px',
              fontWeight: 600,
              letterSpacing: '-0.01em',
              lineHeight: 1,
              padding: '0 8px',
              borderRadius: 'var(--sr-card-corner-r, 6px)',
              color: 'var(--neutral-active-text)',
              background: 'var(--neutral-active-bg)',
              border: '1px solid var(--neutral-active-border)',
              cursor: 'help',
            }}
          >
            Référence
          </span>
        ) : badgeText ? (
          <span
            className="font-mono tabular-nums"
            tabIndex={tooltipLabel ? 0 : undefined}
            aria-label={tooltipLabel || badgeText}
            onMouseEnter={(e) =>
              tooltipLabel && setBadgeHoverRect(e.currentTarget.getBoundingClientRect())
            }
            onMouseLeave={() => setBadgeHoverRect(null)}
            onFocus={(e) =>
              tooltipLabel && setBadgeHoverRect(e.currentTarget.getBoundingClientRect())
            }
            onBlur={() => setBadgeHoverRect(null)}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              top: '10px',
              left: '12px',
              fontSize: '14px',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              lineHeight: 1,
              color: 'var(--text-secondary)',
              cursor: tooltipLabel ? 'help' : undefined,
              zIndex: 2,
            }}
          >
            {badgeText}
          </span>
        ) : null}

        {badgeHoverRect &&
          tooltipLabel &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              role="tooltip"
              style={{
                position: 'fixed',
                top: `${Math.min(window.innerHeight - 36, badgeHoverRect.bottom + 6)}px`,
                left: `${Math.max(8, Math.min(badgeHoverRect.left, window.innerWidth - 280))}px`,
                maxWidth: '272px',
                padding: '5px 8px',
                borderRadius: '6px',
                background: 'var(--tooltip-bg)',
                border: '1px solid var(--tooltip-border)',
                color: 'var(--tooltip-text)',
                fontSize: '11.5px',
                fontWeight: 500,
                lineHeight: 1.35,
                boxShadow: 'var(--shadow-md)',
                pointerEvents: 'none',
                zIndex: 10000010,
              }}
            >
              {tooltipLabel}
            </div>,
            document.body,
          )}

        <div
          style={{
            position: 'absolute',
            top: '8px',
            right: '8px',
            zIndex: 3,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sr-card-hover-actions">
            <button
              type="button"
              onClick={() => onInsert(profile.sampleClear)}
              className="sr-btn-primary"
              style={{
                height: '26px',
                fontSize: '11px',
                padding: '0 8px',
                borderRadius: 'var(--sr-card-corner-r, 6px)',
              }}
            >
              <span>Insérer</span>
              <ArrowRight size={12} aria-hidden="true" />
            </button>

            {onToggleInstall && !isInstalled && (
              <button
                type="button"
                onClick={onToggleInstall}
                aria-pressed={false}
                aria-label={`Enregistrer ${mod.label}`}
                title={`Enregistrer ${mod.label}`}
                className="sr-card-bookmark-btn"
                data-saved="false"
              >
                <Bookmark size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          {onToggleInstall && isInstalled && (
            <button
              type="button"
              onClick={onToggleInstall}
              aria-pressed={true}
              aria-label={`Retirer ${mod.label} des enregistrés`}
              title="Enregistré — cliquer pour retirer"
              className="sr-card-bookmark-btn"
              data-saved="true"
            >
              <Bookmark size={13} fill="currentColor" aria-hidden="true" />
            </button>
          )}
        </div>

        <LazyPreviewSlot>
          <EncodedSpecimenPreview
            mod={mod}
            sampleText={profile.sampleClear}
            isDark={isDark}
            maxScale={1.65}
          />
        </LazyPreviewSlot>
      </div>

      <div
        style={{
          padding: '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          flex: 1,
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: '16px',
            fontWeight: 700,
            letterSpacing: '-0.02em',
            lineHeight: 1.25,
            color: 'var(--text-primary)',
          }}
        >
          {mod.label}
        </h3>

        {showEraSubtitle && profile?.era && (
          <div
            className="sr-mkt-clamp-1"
            style={{
              fontSize: '11px',
              lineHeight: 1.35,
              color: 'var(--text-dim)',
              fontWeight: 500,
            }}
          >
            {profile.era}
          </div>
        )}

        <p
          className="sr-mkt-clamp-2"
          style={{
            margin: 0,
            fontSize: '12.5px',
            lineHeight: 1.5,
            color: 'var(--text-secondary)',
          }}
        >
          {profile.shortHistory}
        </p>
      </div>
    </article>
  );
}

/**
 * Detail View:
 * - Fixed window-aligned top bar outside scroll area: discrete icon-only [←] on left (+ title revealed once Hero h2 scrolls out of view), [Installer] [Insérer] [X] on right
 * - Hero: 3:2 Preview box (Encodé / Annexe carousel arrows & dots, floating input docked above carousel dots) on left; Title + (i) specs popover + history + principle & links on right
 * - Below Hero: divider + Index content directly (no "Index" title), divider + Codes proches ("Voir tous" button, full-size cards with top-left affinity percentage)
 */
export function CipherDetailView({
  mod,
  isInstalled,
  installedIds,
  isDark,
  compact = false,
  onClose,
  onToggleInstall,
  onToggleInstallModuleById,
  onInsertIntoEditor,
  onInsertRelatedModule,
  onSelectModule,
  onExploreProximity,
  onCloseModal,
}: {
  mod: ImplementedModuleInfo;
  isInstalled: boolean;
  installedIds?: Set<string>;
  isDark: boolean;
  compact?: boolean;
  onClose: () => void;
  onToggleInstall: () => void;
  onToggleInstallModuleById?: (moduleId: ImplementedModuleId) => void;
  onInsertIntoEditor: (sampleText: string) => void;
  onInsertRelatedModule?: (moduleId: ImplementedModuleId, sampleText: string) => void;
  onSelectModule: (moduleId: ImplementedModuleId) => void;
  onExploreProximity: (moduleId: ImplementedModuleId) => void;
  onCloseModal?: () => void;
}) {
  const hasAnnexe = !isAnnexeDisabledForModule(mod.id);
  const availableSlides = useMemo<MarketplaceSlideKind[]>(
    () => (hasAnnexe ? ['encoded', 'annexe'] : ['encoded']),
    [hasAnnexe],
  );

  const profile = MODULE_HISTORY_CATALOG[mod.id];
  const links = useMemo(() => getMergedLinksForModule(mod.id), [mod.id]);
  const manifestKeywords = useMemo(() => getModuleKeywords(mod.id), [mod.id]);
  const moduleFamily = useMemo(() => getModuleFamily(mod.id), [mod.id]);
  const relatedModules = useMemo(() => getRelatedModules(mod.id, 6), [mod.id]);
  const relatedPlanned = useMemo(() => getRelatedPlannedCatalogEntries(mod.id, 3), [mod.id]);
  const familyLabel = useMemo(
    () => COMPANION_FAMILIES.find((f) => f.id === moduleFamily)?.label ?? moduleFamily,
    [moduleFamily],
  );

  const defaultOffset =
    mod.id === 'avocat' ? 10 : mod.id === 'cassis' ? 21 : mod.id === 'cesar_rot13' ? 13 : 3;
  const [demoText, setDemoText] = useState(profile.sampleClear);
  const [draftText, setDraftText] = useState(profile.sampleClear);
  const [vigenereKey, setVigenereKey] = useState('MOUSTACHE');
  const [draftKey, setDraftKey] = useState('MOUSTACHE');
  const [caesarOffset, setCaesarOffset] = useState(defaultOffset);
  const [draftOffset, setDraftOffset] = useState(defaultOffset);
  const [sennaarLang, setSennaarLang] = useState<SennaarLanguageId>('devotees');
  const [sennaarGrammar, setSennaarGrammar] = useState<'authentic' | 'literal'>('authentic');
  const [activeSlide, setActiveSlide] = useState<MarketplaceSlideKind>('encoded');
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [infoPos, setInfoPos] = useState<{ top: number; left: number; width: number }>({
    top: 80,
    left: 24,
    width: 320,
  });
  const [heroTitleVisible, setHeroTitleVisible] = useState(true);
  const infoButtonRef = useRef<HTMLButtonElement | null>(null);
  const infoDialogRef = useRef<HTMLDivElement | null>(null);
  const detailScrollRef = useRef<HTMLDivElement | null>(null);
  const heroTitleRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    setDemoText(profile.sampleClear);
    setDraftText(profile.sampleClear);
    setCaesarOffset(defaultOffset);
    setDraftOffset(defaultOffset);
    setActiveSlide('encoded');
    setLightboxOpen(false);
    setInfoOpen(false);
    setHeroTitleVisible(true);
    if (detailScrollRef.current) {
      detailScrollRef.current.scrollTop = 0;
    }
  }, [mod.id, profile.sampleClear, defaultOffset]);

  useEffect(() => {
    const rootEl = detailScrollRef.current;
    const titleEl = heroTitleRef.current;
    if (!rootEl || !titleEl) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setHeroTitleVisible(entry.isIntersecting);
        }
      },
      {
        root: rootEl,
        threshold: 0,
      },
    );
    observer.observe(titleEl);
    return () => observer.disconnect();
  }, [mod.id]);

  const repositionInfoPopover = () => {
    const btn = infoButtonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const popWidth = Math.min(compact ? 280 : 320, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - popWidth - 12));
    const estHeight = 190;
    const top =
      rect.bottom + 8 + estHeight > window.innerHeight && rect.top - estHeight - 8 > 12
        ? rect.top - estHeight - 8
        : rect.bottom + 6;
    setInfoPos({ top, left, width: popWidth });
  };

  useEffect(() => {
    if (!infoOpen) return;
    repositionInfoPopover();
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        infoButtonRef.current &&
        !infoButtonRef.current.contains(target) &&
        infoDialogRef.current &&
        !infoDialogRef.current.contains(target)
      ) {
        setInfoOpen(false);
      }
    };
    const handleReposition = () => repositionInfoPopover();
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [infoOpen, compact]);

  const schema = useMemo(() => getModuleSettingsSchema(mod.id), [mod.id]);
  const hasKeyField = schema.some((f) => f.key === 'key');
  const offsetField = schema.find((f) => f.key === 'offset');
  const hasOffsetField = Boolean(offsetField);
  const offsetMin = typeof offsetField?.min === 'number' ? offsetField.min : 1;
  const offsetMax = typeof offsetField?.max === 'number' ? offsetField.max : 25;
  const isGraphic = GRAPHIC_TOOL_IDS.has(mod.id);
  const isSennaar = mod.id === 'langues_sennaar';

  const sennaarLangs = useMemo(() => (isSennaar ? getSennaarLanguages() : null), [isSennaar]);
  const sennaarActiveMeta = useMemo(
    () => (isSennaar ? getSennaarLanguageMeta(sennaarLang) : null),
    [isSennaar, sennaarLang],
  );
  const sennaarStats = useMemo(() => {
    if (!isSennaar) return null;
    return translateTextToSennaar(demoText, sennaarLang, {
      grammarMode: sennaarGrammar,
      ignoreArticles: true,
    });
  }, [isSennaar, demoText, sennaarLang, sennaarGrammar]);

  const encodeOpts: EncodeOptions = useMemo(
    () => ({
      ...DEFAULT_SPECIMEN_OPTS,
      key: hasKeyField ? vigenereKey : undefined,
      offset: hasOffsetField ? caesarOffset : undefined,
      tengwarFont: mod.id === 'noir_parler' ? 'svg_ring' : 'svg',
      sennaarLanguage: isSennaar ? sennaarLang : undefined,
      sennaarGrammarMode: isSennaar ? sennaarGrammar : undefined,
      sennaarUnknownMode: 'badge',
      sennaarIgnoreArticles: true,
      sennaarShirorekha: true,
    }),
    [hasKeyField, vigenereKey, hasOffsetField, caesarOffset, mod.id, isSennaar, sennaarLang, sennaarGrammar],
  );

  const stepSlide = (delta: -1 | 1) => {
    if (availableSlides.length <= 1) return;
    const idx = availableSlides.indexOf(activeSlide);
    const nextIdx = (idx + delta + availableSlides.length) % availableSlides.length;
    setActiveSlide(availableSlides[nextIdx]);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation?.();
        if (lightboxOpen) {
          setLightboxOpen(false);
        } else if (infoOpen) {
          setInfoOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [lightboxOpen, infoOpen, onClose]);

  const showFloatingInput = !isGraphic && activeSlide === 'encoded';
  const hasMultipleSlides = availableSlides.length > 1;
  const placeholderText = isSennaar ? 'Saisir un énoncé du lexique fermé…' : 'Texte à encoder…';

  const commitFloatingInput = () => {
    setDemoText(draftText);
    if (hasKeyField) setVigenereKey(draftKey);
    if (hasOffsetField) setCaesarOffset(draftOffset);
  };

  const stepDraftOffset = (delta: -1 | 1) => {
    const base = Number.isFinite(Number(draftOffset)) ? Number(draftOffset) : offsetMin;
    const next = Math.max(offsetMin, Math.min(offsetMax, base + delta));
    setDraftOffset(next);
    setCaesarOffset(next);
  };

  const renderFloatingInput = (insideLightbox = false) => {
    if (!showFloatingInput) return null;
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          bottom: hasMultipleSlides ? (insideLightbox ? '28px' : '22px') : insideLightbox ? '14px' : '10px',
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'max-content',
          maxWidth: 'calc(100% - 24px)',
          zIndex: 7,
          background: 'color-mix(in srgb, var(--bg-elevated) 90%, transparent)',
          backdropFilter: 'blur(8px)',
          border: '1px solid var(--border-strong)',
          borderRadius: '8px',
          padding: '4px 6px',
          boxShadow: 'var(--shadow-md)',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            commitFloatingInput();
          }}
          style={{ display: 'flex', alignItems: 'center', gap: '5px', maxWidth: '100%', minWidth: 0 }}
        >
          <div
            style={{
              display: 'inline-grid',
              alignItems: 'center',
              flex: '1 1 auto',
              minWidth: 'min(92px, 100%)',
              maxWidth: '100%',
              overflow: 'hidden',
            }}
          >
            <span
              aria-hidden="true"
              style={{
                gridArea: '1 / 1',
                visibility: 'hidden',
                whiteSpace: 'pre',
                fontSize: '12px',
                fontFamily: 'var(--font-ui)',
                padding: '3px 8px',
                minHeight: '26px',
                textAlign: 'left',
                overflow: 'hidden',
                pointerEvents: 'none',
              }}
            >
              {draftText || placeholderText}
            </span>
            <input
              type="text"
              aria-label="Texte à chiffrer"
              value={draftText}
              onChange={(e) => {
                const val = e.target.value;
                setDraftText(val);
                setDemoText(val);
              }}
              placeholder={placeholderText}
              className="sr-input sr-inner-input"
              style={{
                gridArea: '1 / 1',
                width: '100%',
                minWidth: 0,
                fontSize: '12px',
                padding: '3px 8px',
                height: '26px',
                background: 'transparent',
                border: 'none',
                borderRadius: 0,
                outline: 'none',
                boxShadow: 'none',
                textAlign: 'left',
              }}
            />
          </div>

          {hasKeyField && (
            <input
              type="text"
              aria-label="Clé"
              value={draftKey}
              onChange={(e) => {
                const nextKey = e.target.value.toUpperCase();
                setDraftKey(nextKey);
                setVigenereKey(nextKey);
              }}
              placeholder="CLÉ"
              className="sr-input font-mono uppercase"
              style={{ width: '88px', fontSize: '11.5px', padding: '3px 7px', height: '26px', flexShrink: 0 }}
            />
          )}

          {hasOffsetField && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                height: '26px',
                borderRadius: '6px',
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-surface)',
                overflow: 'hidden',
                flexShrink: 0,
              }}
            >
              <input
                type="number"
                aria-label="Décalage"
                min={offsetMin}
                max={offsetMax}
                value={draftOffset}
                onChange={(e) => {
                  const val = Number(e.target.value) || 0;
                  setDraftOffset(val);
                  setCaesarOffset(val);
                }}
                className="sr-no-spin font-mono tabular-nums"
                style={{
                  width: '28px',
                  height: '100%',
                  fontSize: '11.5px',
                  padding: '0 2px',
                  border: 'none',
                  borderRadius: 0,
                  background: 'transparent',
                  color: 'var(--text-primary)',
                  textAlign: 'center',
                  outline: 'none',
                }}
              />
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  height: '100%',
                  width: '18px',
                  borderLeft: '1px solid var(--border-subtle)',
                  flexShrink: 0,
                }}
              >
                <button
                  type="button"
                  onClick={() => stepDraftOffset(1)}
                  aria-label="Augmenter le décalage"
                  title="Augmenter"
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  <ChevronUp size={9} strokeWidth={2.2} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => stepDraftOffset(-1)}
                  aria-label="Diminuer le décalage"
                  title="Diminuer"
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: 'none',
                    borderTop: '1px solid var(--border-subtle)',
                    background: 'transparent',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  <ChevronDown size={9} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            aria-label="Encodage en temps réel"
            title="Encodage en temps réel"
            className="sr-pressable"
            style={{
              height: '26px',
              minWidth: '26px',
              padding: '0 6px',
              borderRadius: '6px',
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '11.5px',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            Aa
          </button>
        </form>

        {isSennaar && sennaarLangs && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center', justifyContent: 'center', padding: '0 4px 2px' }}>
            <select
              value={sennaarLang}
              onChange={(e) => {
                const nextLang = e.target.value as SennaarLanguageId;
                setSennaarLang(nextLang);
                const ex = sennaarLangs[nextLang]?.examples[0];
                if (ex) {
                  setDraftText(ex.input);
                  setDemoText(ex.input);
                }
              }}
              className="sr-input"
              style={{ fontSize: '11px', padding: '2px 6px', height: '24px' }}
              aria-label="Peuple de Sennaar"
            >
              {Object.values(sennaarLangs).map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.nameFr}
                </option>
              ))}
            </select>
            <select
              value={sennaarGrammar}
              onChange={(e) => setSennaarGrammar(e.target.value as 'authentic' | 'literal')}
              className="sr-input"
              style={{ fontSize: '11px', padding: '2px 6px', height: '24px' }}
              aria-label="Mode grammatical Sennaar"
            >
              <option value="authentic">Grammaire du jeu</option>
              <option value="literal">Mot à mot</option>
            </select>
          </div>
        )}
      </div>
    );
  };

  const infoTrigger = (
    <div style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
      <button
        ref={infoButtonRef}
        type="button"
        onClick={() => {
          if (!infoOpen) repositionInfoPopover();
          setInfoOpen((p) => !p);
        }}
        className="btn-icon"
        aria-expanded={infoOpen}
        aria-label="Informations techniques"
        title="Informations techniques"
        style={{
          width: '24px',
          height: '24px',
          borderRadius: '999px',
          border: '1px solid var(--border-subtle)',
          color: infoOpen ? 'var(--text-primary)' : 'var(--text-dim)',
          background: infoOpen ? 'var(--bg-hover)' : 'transparent',
        }}
      >
        <Info size={13} aria-hidden="true" />
      </button>

      {infoOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={infoDialogRef}
            role="dialog"
            aria-label="Spécifications du module"
            style={{
              position: 'fixed',
              top: `${infoPos.top}px`,
              left: `${infoPos.left}px`,
              width: `${infoPos.width}px`,
              padding: '12px',
              borderRadius: '10px',
              background: 'var(--bg-elevated, var(--bg-panel))',
              border: '1px solid var(--border-strong)',
              boxShadow: 'var(--shadow-lg)',
              zIndex: 10000000,
            }}
          >
            <dl
              style={{
                margin: 0,
                display: 'grid',
                gridTemplateColumns: 'auto 1fr',
                gap: '6px 12px',
                fontSize: '12px',
              }}
            >
              <dt style={{ color: 'var(--text-dim)' }}>Balise</dt>
              <dd className="font-mono" style={{ margin: 0, color: 'var(--text-primary)', overflowWrap: 'anywhere' }}>
                [{mod.id}]…[/{mod.id}]
              </dd>
              <dt style={{ color: 'var(--text-dim)' }}>Famille</dt>
              <dd style={{ margin: 0, color: 'var(--text-primary)' }}>{familyLabel}</dd>
              <dt style={{ color: 'var(--text-dim)' }}>Rendu</dt>
              <dd style={{ margin: 0, color: 'var(--text-primary)' }}>
                {mod.renderType === 'svg'
                  ? 'Vectoriel SVG'
                  : mod.renderType === 'grid'
                    ? 'Grille / Matrice'
                    : mod.renderType === 'map'
                      ? 'Cartographie'
                      : 'Texte / Police dédiée'}
              </dd>
              {manifestKeywords.length > 0 && (
                <>
                  <dt style={{ color: 'var(--text-dim)' }}>Mots-clés</dt>
                  <dd style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                    {manifestKeywords.map(formatKeywordLabel).join(' · ')}
                  </dd>
                </>
              )}
            </dl>
          </div>,
          document.body,
        )}
    </div>
  );

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        animation: 'popIn 150ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* Fixed Window-Aligned Top Bar aligned with centered 1360px grid */}
      <div
        style={{
          padding: compact ? '12px' : '12px clamp(16px, 3vw, 28px)',
          background: 'var(--bg-base)',
          borderBottom: heroTitleVisible ? '1px solid transparent' : '1px solid var(--border-subtle)',
          flexShrink: 0,
          transition: 'border-color 140ms ease',
        }}
      >
        <div
          style={{
            maxWidth: compact ? 'none' : '1360px',
            width: '100%',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
            <button
              type="button"
              onClick={onClose}
              className="btn-icon"
              aria-label="Retour"
              title="Retour"
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '8px',
                flexShrink: 0,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
              }}
            >
              <ArrowLeft size={14} aria-hidden="true" />
            </button>

            {!heroTitleVisible && (
              <span
                className="sr-mkt-clamp-1"
                style={{
                  fontSize: '14px',
                  fontWeight: 650,
                  color: 'var(--text-primary)',
                  minWidth: 0,
                }}
              >
                {mod.label}
              </span>
            )}
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
            <button
              type="button"
              onClick={onToggleInstall}
              aria-pressed={isInstalled}
              aria-label={isInstalled ? `Retirer ${mod.label} des enregistrés` : `Enregistrer ${mod.label}`}
              data-installed={isInstalled ? 'true' : 'false'}
              className={isInstalled ? 'sr-install-btn' : 'sr-btn-secondary'}
              style={{
                height: '30px',
                fontSize: '12px',
                padding: compact ? '0 8px' : '0 10px',
              }}
            >
              {isInstalled ? (
                <>
                  <span className="sr-install-idle">
                    <Bookmark size={14} fill="currentColor" aria-hidden="true" />
                    <span>Enregistré</span>
                  </span>
                  <span className="sr-install-hover" aria-hidden="true">
                    <span>Retirer</span>
                  </span>
                </>
              ) : (
                <>
                  <Bookmark size={14} aria-hidden="true" />
                  <span>Enregistrer</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onInsertIntoEditor(draftText || demoText);
                onClose();
              }}
              className="sr-btn-primary"
              style={{
                height: '30px',
                fontSize: '12px',
                padding: compact ? '0 10px' : '0 12px',
              }}
            >
              <span>Insérer</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>

            {onCloseModal && (
              <button
                type="button"
                className="btn-icon"
                onClick={onCloseModal}
                title="Fermer (Échap)"
                aria-label="Fermer la fenêtre"
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface)',
                }}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Body */}
      <div
        ref={detailScrollRef}
        className="sr-mkt-scroll"
        style={{
          padding: compact ? '14px 12px 24px' : '24px clamp(16px, 3vw, 28px) 44px',
        }}
      >
        <div
          style={{
            maxWidth: compact ? 'none' : '1360px',
            width: '100%',
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            gap: compact ? '20px' : '24px',
          }}
        >
          {/* Hero: Left 3:2 Preview with Carousel Arrows & Floating Input above Dots, Right Title + (i), Centered History & Principle, Bottom-Aligned Links */}
          <section
            style={{
              display: 'grid',
              gridTemplateColumns: compact ? '1fr' : 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
              gap: compact ? '16px' : '28px',
              alignItems: compact ? 'start' : 'stretch',
            }}
          >
            {/* Left: 3:2 Preview Card (click canvas to open Enlarged Carousel Lightbox) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0 }}>
              <div
                role="button"
                tabIndex={0}
                title="Cliquer pour agrandir"
                aria-label={`Agrandir l'aperçu de ${mod.label}`}
                onClick={() => setLightboxOpen(true)}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setLightboxOpen(true);
                  }
                }}
                style={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: '3 / 2',
                  minHeight: compact ? '220px' : '260px',
                  background: 'var(--bg-dark)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: hasMultipleSlides
                    ? showFloatingInput
                      ? '16px 48px 64px'
                      : '16px 48px 28px'
                    : showFloatingInput
                      ? '16px 18px 54px'
                      : '18px',
                  overflow: 'hidden',
                  cursor: 'zoom-in',
                }}
              >
                {activeSlide === 'annexe' ? (
                  <AnnexeVisualPreview mod={mod} isDark={isDark} />
                ) : (
                  <EncodedSpecimenPreview
                    mod={mod}
                    sampleText={demoText}
                    encodeOptsOverride={encodeOpts}
                    isDark={isDark}
                    maxScale={1.65}
                  />
                )}

                {hasMultipleSlides && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        stepSlide(-1);
                      }}
                      aria-label="Aperçu précédent"
                      style={{
                        position: 'absolute',
                        left: '6px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: '26px',
                        height: '26px',
                        borderRadius: '999px',
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-secondary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        zIndex: 6,
                      }}
                    >
                      <ChevronLeft size={13} aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        stepSlide(1);
                      }}
                      aria-label="Aperçu suivant"
                      style={{
                        position: 'absolute',
                        right: '6px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: '26px',
                        height: '26px',
                        borderRadius: '999px',
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-secondary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        zIndex: 6,
                      }}
                    >
                      <ChevronRight size={13} aria-hidden="true" />
                    </button>
                  </>
                )}

                {renderFloatingInput(false)}

                {hasMultipleSlides && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      bottom: '8px',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      zIndex: 6,
                    }}
                  >
                    {availableSlides.map((kind) => {
                      const active = activeSlide === kind;
                      return (
                        <button
                          key={kind}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveSlide(kind);
                          }}
                          aria-label={SLIDE_KIND_LABELS[kind]}
                          style={{
                            width: active ? '14px' : '6px',
                            height: '6px',
                            borderRadius: '999px',
                            border: 'none',
                            padding: 0,
                            cursor: 'pointer',
                            background: active ? 'var(--text-primary)' : 'var(--border-strong)',
                            transition: 'width 140ms ease, background-color 140ms ease',
                          }}
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              {isSennaar && sennaarActiveMeta && sennaarStats && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', alignItems: 'center', fontSize: '11px', color: 'var(--text-dim)' }}>
                  <span>
                    {sennaarStats.recognizedCount}/{sennaarStats.totalInputWords} mots reconnus
                  </span>
                  {sennaarActiveMeta.examples.map((ex) => (
                    <button
                      key={ex.input}
                      type="button"
                      onClick={() => {
                        setDemoText(ex.input);
                        setActiveSlide('encoded');
                      }}
                      className="sr-btn-ghost"
                      style={{ height: '22px', fontSize: '11px', padding: '0 6px' }}
                    >
                      {ex.input}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Top Title + (i) + Era, Centered History & Principle, Bottom Links aligned with carousel */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                minWidth: 0,
                height: compact ? 'auto' : '100%',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  marginBottom: compact ? '12px' : '18px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <h2
                    ref={heroTitleRef}
                    style={{
                      margin: 0,
                      fontSize: compact ? '22px' : '26px',
                      fontWeight: 700,
                      letterSpacing: '-0.025em',
                      color: 'var(--text-primary)',
                      lineHeight: 1.15,
                    }}
                  >
                    {mod.label}
                  </h2>
                  {infoTrigger}
                </div>

                <span style={{ fontSize: '12px', color: 'var(--text-dim)' }}>{profile.era}</span>
              </div>

              <div
                style={{
                  flex: compact ? 'none' : 1,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: compact ? 'flex-start' : 'center',
                  gap: '8px',
                }}
              >
                {profile.detailedHistory.map((para, i) => (
                  <p
                    key={i}
                    style={{
                      margin: 0,
                      fontSize: '13.5px',
                      lineHeight: 1.65,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {para}
                  </p>
                ))}

                <p style={{ margin: '2px 0 0', fontSize: '13.5px', lineHeight: 1.65, color: 'var(--text-secondary)' }}>
                  {profile.howItWorks}
                </p>
              </div>

              {links.length > 0 && (
                <div
                  style={{
                    marginTop: compact ? '12px' : 'auto',
                    paddingTop: compact ? '4px' : '12px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '12px',
                  }}
                >
                  {links.map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:underline"
                      style={{
                        fontSize: '12.5px',
                        fontWeight: 500,
                        color: 'var(--cta-green-bg)',
                        textDecoration: 'none',
                      }}
                    >
                      <span>{link.label}</span>
                      <ExternalLink size={11} aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Index / Annexe directly below Hero with top separator, no "Index" heading */}
          {hasAnnexe && (
            <section
              style={{
                paddingTop: compact ? '16px' : '22px',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <ModuleAnnexeBody
                moduleId={mod.id}
                moduleOptions={encodeOpts}
                docColorPrefs={{ annexeColorMode: 'single', accentColor: isDark ? '#ABF1BA' : '#15803D' }}
                readOnly
              />
            </section>
          )}

          {/* Codes proches (no top divider, enlarged heading matching hero, "Voir tous" aligned right) */}
          {(relatedModules.length > 0 || relatedPlanned.length > 0) && (
            <section
              style={{
                marginTop: compact ? '6px' : '12px',
                paddingTop: compact ? '12px' : '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <h3
                  style={{
                    margin: 0,
                    fontSize: compact ? '19px' : '22px',
                    fontWeight: 700,
                    letterSpacing: '-0.02em',
                    color: 'var(--text-primary)',
                    lineHeight: 1.2,
                  }}
                >
                  Codes proches
                </h3>

                <button
                  type="button"
                  onClick={() => {
                    onExploreProximity(mod.id);
                    onClose();
                  }}
                  className="sr-btn-secondary"
                  style={{ height: '30px', fontSize: '11.5px', padding: '0 10px', flexShrink: 0 }}
                >
                  <span>Voir tous</span>
                  <ArrowRight size={12} aria-hidden="true" />
                </button>
              </div>

              {relatedModules.length > 0 && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))',
                    gap: '14px',
                  }}
                >
                  {relatedModules.map((rel) => (
                    <CipherModuleCard
                      key={rel.module.id}
                      mod={rel.module}
                      isInstalled={installedIds ? installedIds.has(rel.module.id) : isInstalled}
                      isDark={isDark}
                      badgeText={`${rel.affinity.score} %`}
                      badgeTooltip={`Similarité visuelle avec ${mod.label}`}
                      onOpen={() => onSelectModule(rel.module.id)}
                      onToggleInstall={
                        onToggleInstallModuleById
                          ? () => onToggleInstallModuleById(rel.module.id)
                          : undefined
                      }
                      onInsert={(sample) =>
                        onInsertRelatedModule
                          ? onInsertRelatedModule(rel.module.id, sample)
                          : onInsertIntoEditor(sample)
                      }
                    />
                  ))}
                </div>
              )}

              {relatedPlanned.length > 0 && (
                <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-dim)' }}>
                  Cousins au catalogue :{' '}
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {relatedPlanned.map((p) => p.entry.name).join(' · ')}
                  </span>
                </p>
              )}
            </section>
          )}
        </div>
      </div>

      {/* Enlarged Carousel Lightbox Pop-up */}
      {lightboxOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setLightboxOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 10000001,
              background: 'rgba(0, 0, 0, 0.82)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Aperçu agrandi — ${mod.label}`}
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'relative',
                width: 'min(94vw, 1120px)',
                height: 'min(88dvh, 760px)',
                background: 'var(--bg-dark)',
                border: '1px solid var(--border-strong)',
                borderRadius: '14px',
                boxShadow: 'var(--shadow-lg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: hasMultipleSlides
                  ? showFloatingInput
                    ? '32px 68px 80px'
                    : '32px 68px 44px'
                  : showFloatingInput
                    ? '32px 40px 72px'
                    : '32px 40px',
                overflow: 'hidden',
              }}
            >
              <button
                type="button"
                className="btn-icon"
                onClick={() => setLightboxOpen(false)}
                title="Fermer (Échap)"
                aria-label="Fermer l’aperçu agrandi"
                style={{
                  position: 'absolute',
                  top: '12px',
                  right: '12px',
                  width: '30px',
                  height: '30px',
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface)',
                  zIndex: 10,
                }}
              >
                <X size={16} aria-hidden="true" />
              </button>

              {activeSlide === 'annexe' ? (
                <AnnexeVisualPreview mod={mod} isDark={isDark} maxScale={5} />
              ) : (
                <EncodedSpecimenPreview
                  mod={mod}
                  sampleText={demoText}
                  encodeOptsOverride={encodeOpts}
                  isDark={isDark}
                  maxScale={5}
                />
              )}

              {hasMultipleSlides && (
                <>
                  <button
                    type="button"
                    onClick={() => stepSlide(-1)}
                    aria-label="Aperçu précédent"
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '30px',
                      height: '30px',
                      borderRadius: '999px',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      zIndex: 8,
                    }}
                  >
                    <ChevronLeft size={15} aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => stepSlide(1)}
                    aria-label="Aperçu suivant"
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '30px',
                      height: '30px',
                      borderRadius: '999px',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      zIndex: 8,
                    }}
                  >
                    <ChevronRight size={15} aria-hidden="true" />
                  </button>
                </>
              )}

              {renderFloatingInput(true)}

              {hasMultipleSlides && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: '12px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    zIndex: 8,
                  }}
                >
                  {availableSlides.map((kind) => {
                    const active = activeSlide === kind;
                    return (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => setActiveSlide(kind)}
                        aria-label={SLIDE_KIND_LABELS[kind]}
                        style={{
                          width: active ? '18px' : '7px',
                          height: '7px',
                          borderRadius: '999px',
                          border: 'none',
                          padding: 0,
                          cursor: 'pointer',
                          background: active ? 'var(--text-primary)' : 'var(--border-strong)',
                          transition: 'width 140ms ease, background-color 140ms ease',
                        }}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default function CipherMarketplaceView({
  installedModuleIds,
  onToggleInstallModule,
  onInsertToolIntoEditor,
  compact = false,
  scrollContainerRef,
  selectedModuleId: controlledModuleId,
  onOpenModuleDetail,
  onCloseModuleDetail,
  externalReferenceModuleId,
  onExternalReferenceChange,
  externalSearchQuery,
  onExternalSearchChange,
  externalFamilyFilter,
  onExternalFamilyChange,
  externalSortMode,
  onExternalSortModeChange,
  externalInstalledOnly = false,
  hideEmbeddedControls = false,
  onCloseModal,
}: CipherMarketplaceViewProps) {
  const resolvedTheme = useResolvedTheme();
  const isDark = resolvedTheme === 'dark';

  const [localFamilyFilter, setLocalFamilyFilter] = useState<ManifestFamilyId | 'all'>('all');
  const [localSortMode, setLocalSortMode] = useState<MarketplaceSortMode>('default');
  const [localReferenceId, setLocalReferenceId] = useState<ImplementedModuleId | ''>('');
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [localSelectedId, setLocalSelectedId] = useState<ImplementedModuleId | null>(null);
  const savedScrollTopRef = useRef<number>(0);

  const familyFilter = externalFamilyFilter !== undefined ? externalFamilyFilter : localFamilyFilter;
  const setFamilyFilter = onExternalFamilyChange ?? setLocalFamilyFilter;

  const sortMode = externalSortMode !== undefined ? externalSortMode : localSortMode;
  const setSortMode = onExternalSortModeChange ?? setLocalSortMode;

  const usingExternalSearch = externalSearchQuery !== undefined && onExternalSearchChange !== undefined;
  const searchQuery = usingExternalSearch ? externalSearchQuery : localSearchQuery;
  const setSearchQuery = usingExternalSearch ? onExternalSearchChange : setLocalSearchQuery;

  const selectedModuleId =
    controlledModuleId !== undefined ? controlledModuleId : localSelectedId;

  const referenceModuleId =
    externalReferenceModuleId !== undefined ? externalReferenceModuleId : localReferenceId;

  const setReferenceModuleId = (refId: ImplementedModuleId | '') => {
    if (onExternalReferenceChange) {
      onExternalReferenceChange(refId);
    } else {
      setLocalReferenceId(refId);
    }
  };

  useEffect(() => {
    if (referenceModuleId) {
      setSortMode('affinity');
      setFamilyFilter('all');
    }
  }, [referenceModuleId]);

  const openModuleDetail = (moduleId: ImplementedModuleId) => {
    if (scrollContainerRef?.current) {
      savedScrollTopRef.current = scrollContainerRef.current.scrollTop;
    }
    if (onOpenModuleDetail) {
      onOpenModuleDetail(moduleId);
    } else {
      setLocalSelectedId(moduleId);
    }
  };

  const closeModuleDetail = () => {
    if (onCloseModuleDetail) {
      onCloseModuleDetail();
    } else {
      setLocalSelectedId(null);
    }
    const targetTop = savedScrollTopRef.current;
    if (scrollContainerRef?.current) {
      requestAnimationFrame(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = targetTop;
        }
      });
    }
  };

  const activeFilterCount =
    (referenceModuleId ? 1 : 0) +
    (!referenceModuleId && sortMode !== 'default' ? 1 : 0);

  const installedSet = useMemo(
    () => new Set<string>(installedModuleIds),
    [installedModuleIds],
  );

  const referenceModule = useMemo(
    () =>
      referenceModuleId
        ? IMPLEMENTED_MODULES.find((m) => m.id === referenceModuleId) ?? null
        : null,
    [referenceModuleId],
  );

  const filteredModules = useMemo(() => {
    const q = normalizeSearchText(searchQuery.trim());
    const list = IMPLEMENTED_MODULES.filter((mod) => {
      if (externalInstalledOnly && !installedSet.has(mod.id)) return false;
      const profile = MODULE_HISTORY_CATALOG[mod.id];
      const modFamily = getModuleFamily(mod.id);
      if (familyFilter !== 'all' && modFamily !== familyFilter) return false;
      if (q) {
        const keywordsText = normalizeSearchText(
          getModuleKeywords(mod.id)
            .map((k) => `${k} ${formatKeywordLabel(k)}`)
            .join(' '),
        );
        return (
          normalizeSearchText(mod.label).includes(q) ||
          normalizeSearchText(mod.id).includes(q) ||
          normalizeSearchText(mod.shortDesc).includes(q) ||
          keywordsText.includes(q) ||
          (profile ? normalizeSearchText(profile.shortHistory).includes(q) : false)
        );
      }
      return true;
    });

    if (referenceModuleId) {
      return [...list].sort((a, b) => {
        if (a.id === referenceModuleId) return -1;
        if (b.id === referenceModuleId) return 1;
        const affA = computeModuleAffinity(referenceModuleId, a.id);
        const affB = computeModuleAffinity(referenceModuleId, b.id);
        if (affB.score !== affA.score) return affB.score - affA.score;
        return a.label.localeCompare(b.label, 'fr');
      });
    }

    if (sortMode === 'alpha') {
      return [...list].sort((a, b) => a.label.localeCompare(b.label, 'fr'));
    }

    if (sortMode === 'date_asc' || sortMode === 'date_desc') {
      return [...list].sort((a, b) => {
        const yA = getModuleChronologyYear(a.id);
        const yB = getModuleChronologyYear(b.id);
        if (yA !== null && yB === null) return -1;
        if (yA === null && yB !== null) return 1;
        if (yA !== null && yB !== null && yA !== yB) {
          return sortMode === 'date_asc' ? yA - yB : yB - yA;
        }
        return a.label.localeCompare(b.label, 'fr');
      });
    }

    return list;
  }, [familyFilter, searchQuery, referenceModuleId, sortMode, externalInstalledOnly, installedSet]);

  const {
    visibleCount: visibleModulesCount,
    hasMore: hasMoreModules,
    sentinelRef: modulesSentinelRef,
  } = useProgressiveBatch(
    filteredModules.length,
    `${familyFilter}|${searchQuery}|${referenceModuleId}|${sortMode}|${externalInstalledOnly}`,
    24,
  );

  const visibleModules = useMemo(
    () => filteredModules.slice(0, visibleModulesCount),
    [filteredModules, visibleModulesCount],
  );

  const selectedModule = useMemo(
    () =>
      selectedModuleId
        ? IMPLEMENTED_MODULES.find((m) => m.id === selectedModuleId) ?? null
        : null,
    [selectedModuleId],
  );

  if (selectedModule) {
    return (
      <CipherDetailView
        key={selectedModule.id}
        mod={selectedModule}
        isInstalled={installedSet.has(selectedModule.id)}
        installedIds={installedSet}
        isDark={isDark}
        compact={compact}
        onClose={closeModuleDetail}
        onToggleInstall={() => onToggleInstallModule(selectedModule.id)}
        onToggleInstallModuleById={onToggleInstallModule}
        onInsertIntoEditor={(sample) => onInsertToolIntoEditor(selectedModule.id, sample)}
        onInsertRelatedModule={(relId, sample) => onInsertToolIntoEditor(relId, sample)}
        onSelectModule={(nextId) => openModuleDetail(nextId)}
        onExploreProximity={(refId) => {
          setReferenceModuleId(refId);
          setSortMode('affinity');
          setFamilyFilter('all');
          setFiltersOpen(true);
        }}
        onCloseModal={onCloseModal}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '12px' : '16px', paddingBottom: compact ? '20px' : '40px' }}>
      {/* Family Tabs + Filtrer (omitted when UnifiedResourceHub owns header/families placement) */}
      {!hideEmbeddedControls && (
      <section style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <div style={{ flex: '1 1 220px', minWidth: 0 }}>
            <FamiliesOverflowBar
              families={COMPANION_FAMILIES}
              activeFamily={familyFilter}
              onSelectFamily={setFamilyFilter}
              tabClassName="sr-mkt-tab"
              tabHeight={30}
              gap={4}
            />
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              marginLeft: 'auto',
              flex: !usingExternalSearch && compact ? '1 1 100%' : '0 1 auto',
              justifyContent: 'flex-end',
            }}
          >
            {!usingExternalSearch ? (
              <div
                className="sr-mkt-search"
                style={{
                  flex: compact ? '1 1 auto' : '0 1 240px',
                  minWidth: '140px',
                  paddingRight: '5px',
                }}
              >
                <Search size={13} style={{ color: 'var(--text-dim)', flexShrink: 0 }} aria-hidden="true" />
                <input
                  type="text"
                  aria-label="Rechercher un code ou mot-clé"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher…"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Effacer la recherche"
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--text-dim)',
                      cursor: 'pointer',
                      padding: '2px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFiltersOpen((prev) => !prev)}
                  aria-expanded={filtersOpen}
                  aria-label={
                    activeFilterCount > 0
                      ? `Filtres et tri (${activeFilterCount} actif${activeFilterCount > 1 ? 's' : ''})`
                      : 'Filtres et tri'
                  }
                  title={
                    activeFilterCount > 0
                      ? `Filtres et tri (${activeFilterCount} actif${activeFilterCount > 1 ? 's' : ''})`
                      : 'Filtres et tri'
                  }
                  style={{
                    position: 'relative',
                    width: '24px',
                    height: '24px',
                    borderRadius: '6px',
                    border: 'none',
                    background: 'transparent',
                    color: filtersOpen || activeFilterCount > 0 ? 'var(--text-primary)' : 'var(--text-dim)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  <Filter
                    size={13}
                    fill={filtersOpen || activeFilterCount > 0 ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  {activeFilterCount > 0 && (
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        top: '-6px',
                        right: '-7px',
                        minWidth: '15px',
                        height: '15px',
                        padding: '0 4px',
                        borderRadius: '999px',
                        background: 'var(--neutral-active-bg)',
                        color: 'var(--neutral-active-text)',
                        fontSize: '9.5px',
                        fontWeight: 700,
                        lineHeight: 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 0 0 1.5px var(--bg-panel)',
                        pointerEvents: 'none',
                      }}
                    >
                      {activeFilterCount}
                    </span>
                  )}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setFiltersOpen((prev) => !prev)}
                style={{
                  position: 'relative',
                  height: '30px',
                  width: '30px',
                  padding: 0,
                  borderRadius: '8px',
                  border: '1px solid transparent',
                  background: 'transparent',
                  color: filtersOpen || activeFilterCount > 0 ? 'var(--text-primary)' : 'var(--text-dim)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
                aria-expanded={filtersOpen}
                aria-label={
                  activeFilterCount > 0
                    ? `Filtres et tri (${activeFilterCount} actif${activeFilterCount > 1 ? 's' : ''})`
                    : 'Filtres et tri'
                }
                title={
                  activeFilterCount > 0
                    ? `Filtres et tri (${activeFilterCount} actif${activeFilterCount > 1 ? 's' : ''})`
                    : 'Filtres et tri'
                }
              >
                <Filter
                  size={14}
                  fill={filtersOpen || activeFilterCount > 0 ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
                {activeFilterCount > 0 && (
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      top: '-4px',
                      right: '-4px',
                      minWidth: '15px',
                      height: '15px',
                      padding: '0 4px',
                      borderRadius: '999px',
                      background: 'var(--neutral-active-bg)',
                      color: 'var(--neutral-active-text)',
                      fontSize: '9.5px',
                      fontWeight: 700,
                      lineHeight: 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 0 0 1.5px var(--bg-panel)',
                      pointerEvents: 'none',
                    }}
                  >
                    {activeFilterCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {filtersOpen && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '10px',
              padding: '10px',
              borderRadius: '10px',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <label
              title="Classe les codes par affinité avec un code choisi"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '11.5px',
                color: 'var(--text-dim)',
              }}
            >
              <span>Proche de</span>
              <select
                value={referenceModuleId}
                onChange={(e) => {
                  const val = e.target.value as ImplementedModuleId | '';
                  setReferenceModuleId(val);
                  if (val) {
                    setSortMode('affinity');
                    setFamilyFilter('all');
                  } else if (sortMode === 'affinity') {
                    setSortMode('default');
                  }
                }}
                className="sr-input"
                style={{ fontSize: '11.5px', padding: '3px 8px', height: '30px', maxWidth: '175px' }}
              >
                <option value="">Désactivé</option>
                {[...IMPLEMENTED_MODULES]
                  .sort((a, b) => a.label.localeCompare(b.label, 'fr'))
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
              </select>
            </label>

            {!referenceModuleId && (
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '11.5px',
                  color: 'var(--text-dim)',
                }}
              >
                <span>Tri</span>
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as MarketplaceSortMode)}
                  className="sr-input"
                  style={{ fontSize: '11.5px', padding: '3px 8px', height: '30px' }}
                >
                  <option value="default">Par défaut</option>
                  <option value="alpha">Alphabétique A–Z</option>
                  <option value="date_asc">Date (ancien → récent)</option>
                  <option value="date_desc">Date (récent → ancien)</option>
                </select>
              </label>
            )}

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setReferenceModuleId('');
                  setSortMode('default');
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: '0 4px',
                  height: '30px',
                  fontSize: '11.5px',
                  fontWeight: 500,
                  color: 'var(--text-dim)',
                  textDecoration: 'underline',
                  textUnderlineOffset: '3px',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                Tout effacer
              </button>
            )}
          </div>
        )}
      </section>
      )}

      {/* Main Grid (uniform full-size cards in all dispositions, progressively loaded with skeleton previews) */}
      {filteredModules.length === 0 ? (
        <div
          className="sr-card"
          style={{
            padding: '40px 20px',
            textAlign: 'center',
            color: 'var(--text-secondary)',
            fontSize: '13px',
          }}
        >
          Aucun code ne correspond à ces critères.
        </div>
      ) : (
        <>
          <section
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))',
              gap: compact ? '12px' : '16px',
            }}
          >
            {visibleModules.map((mod) => {
              const isRef = referenceModuleId === mod.id;
              const score =
                referenceModuleId && !isRef
                  ? computeModuleAffinity(referenceModuleId, mod.id).score
                  : null;
              const affinityBadge = score !== null ? `${score} %` : undefined;
              const affinityTooltip =
                score !== null && referenceModule
                  ? `Similarité visuelle avec ${referenceModule.label}`
                  : undefined;
              return (
                <CipherModuleCard
                  key={mod.id}
                  mod={mod}
                  isInstalled={installedSet.has(mod.id)}
                  isDark={isDark}
                  isReference={isRef}
                  showEraSubtitle={!referenceModuleId && (sortMode === 'date_asc' || sortMode === 'date_desc')}
                  badgeText={affinityBadge}
                  badgeTooltip={affinityTooltip}
                  onOpen={() => openModuleDetail(mod.id)}
                  onToggleInstall={() => onToggleInstallModule(mod.id)}
                  onInsert={(sample) => onInsertToolIntoEditor(mod.id, sample)}
                />
              );
            })}

            {hasMoreModules &&
              [0, 1, 2].map((idx) => <CardGridSkeleton key={`cipher-skel-${idx}`} />)}
          </section>

          {hasMoreModules && (
            <div
              ref={modulesSentinelRef}
              aria-hidden="true"
              style={{ height: '1px', width: '100%' }}
            />
          )}
        </>
      )}
    </div>
  );
}
