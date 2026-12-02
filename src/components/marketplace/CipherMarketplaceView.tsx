import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  ImagePlus,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import {
  IMPLEMENTED_MODULES,
  getCipherNature,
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
} from '../../logic/moduleHistoryCatalog';
import {
  buildOrderedSlides,
  getAvailableSlidesForModule,
  getEffectivePrimarySlide,
  loadMarketplacePreviewPrefs,
  saveMarketplacePreviewPrefs,
  type MarketplacePreviewPrefsMap,
  type MarketplaceSlideKind,
  type ModuleMarketplacePreviewPref,
} from '../../logic/marketplacePreviewPrefs';
import {
  CAPABILITY_FILTERS,
  COMPANION_FAMILIES,
  NATURE_FILTERS,
  computeModuleAffinity,
  formatKeywordLabel,
  formatNatureLabel,
  getModuleFamily,
  getModuleKeywords,
  getRelatedModules,
  getRelatedPlannedCatalogEntries,
  matchesCapabilityFilter,
  type CapabilityFilterId,
  type ManifestFamilyId,
  type NatureFilterId,
} from '../../logic/manifestAffinity';
import { ALL_IMPLEMENTED_MODULE_IDS } from '../../logic/installedModules';
import { RESOURCE_NEEDED_CATALOG_ENTRIES } from '../../modules/plannedCatalog';
import { getMissingGraphicAnnexeSpec, hasMissingGraphicAnnexe } from '../../logic/annexeRegistry';
import { ModuleAnnexeBody } from '../editor/AnnexeDrawer';
import { CipherEncodedOutput } from '../editor/UnifiedCipherEditor';
import { useResolvedTheme } from '../ui/ContextMenuLibrary';
import {
  copyPlainTextToClipboard,
  resolveClassicLatinCopyText,
  type CodeExportTarget,
} from '../../logic/codeExport';
import { CodeExportModal, HoverExportButton } from '../export/CodeExportModal';

interface CipherMarketplaceViewProps {
  installedModuleIds: ImplementedModuleId[];
  onToggleInstallModule: (moduleId: ImplementedModuleId) => void;
  onInstallAllModules: () => void;
  onSendToEditor: (
    moduleId: ImplementedModuleId,
    sampleText: string,
    vigenereKey: string,
  ) => void;
  onInsertToolIntoEditor: (moduleId: ImplementedModuleId, sampleText?: string) => void;
}

type MarketplaceSortMode = 'default' | 'capability' | 'alpha' | 'affinity';

const CAPABILITY_LABELS: Record<ImplementedModuleInfo['dataCapability'], string> = {
  alphabetic: 'Alphabétique',
  numeric: 'Numérique',
  alphanumeric: 'Alphanumérique',
  symbolic_visual: 'Visuel & SVG',
  map_path: 'Itinéraire',
  elevation_profile: 'Altimétrie',
  map_overview: 'Cartographie',
};

const CAROUSEL_FEATURED_IDS: ImplementedModuleId[] = [
  'tengwar',
  'noir_parler',
  'cirth',
  'moon_runes',
  'templier',
  'sceau_templiers',
  'pigpen',
  'rosicrucien',
  'wizpen',
  'cistercien',
  'maritime',
  'maya',
  'morse',
  'runes_futhark',
  'ogham',
  'braille',
  'drapeaux',
  'semaphore',
  'dancing_men',
  'dice_cipher',
  'dorabella',
  'fontana_cipher',
  'mandalorian_mandoa',
  'hexahue',
  'klingon_piqad',
  'aurebesh',
  'star_wars_trade_code',
  'gnommish',
  'sheikah_botw',
  'hylian_botw',
  'gerudo',
  'hylian_tp',
  'hylian_ww',
  'map_cipher',
  'codage_vertical',
  'vigenere',
  'gilwell',
];

const GRAPHIC_TOOL_IDS = new Set<string>([
  'gilwell',
  'profil_altimetrique',
  'apercu_carte',
  'carte_simple',
]);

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
    const accent = '#3B82F6';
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

function ImageWithFallback({
  src,
  alt,
  height,
  className = '',
  style,
}: {
  src: string;
  alt: string;
  height?: number | string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={className}
        style={{
          height: height ?? '100%',
          width: '100%',
          background:
            'radial-gradient(circle at 25% 30%, rgba(37, 99, 235, 0.22), transparent 60%), linear-gradient(135deg, var(--bg-dark), var(--bg-surface))',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-dim)',
          fontSize: '12px',
          ...style,
        }}
        aria-label={alt}
      >
        ScoutRaider Archive
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      style={{
        width: '100%',
        height: height ?? '100%',
        objectFit: 'cover',
        display: 'block',
        ...style,
      }}
    />
  );
}

const SLIDE_KIND_LABELS: Record<MarketplaceSlideKind, string> = {
  encoded: 'Encodé',
  annexe: 'Annexe',
  image: 'Image',
};

function PreviewFitBox({
  children,
  allowWrap = false,
}: {
  children: React.ReactNode;
  allowWrap?: boolean;
}) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [fit, setFit] = useState<{ scale: number; outerWidth: number }>({
    scale: 1,
    outerWidth: 0,
  });

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const recompute = () => {
      const ow = outer.clientWidth;
      const oh = outer.clientHeight;
      if (ow <= 0 || oh <= 0) return;
      const cw = Math.max(inner.scrollWidth, inner.offsetWidth);
      const ch = Math.max(inner.scrollHeight, inner.offsetHeight);
      if (cw <= 0 || ch <= 0) return;
      const rawScale = Math.min(1, ow / cw, oh / ch);
      const nextScale = Math.max(0.18, Math.floor(rawScale * 1000) / 1000);
      setFit((prev) =>
        Math.abs(prev.scale - nextScale) < 0.002 && Math.abs(prev.outerWidth - ow) < 1
          ? prev
          : { scale: nextScale, outerWidth: ow },
      );
    };

    recompute();
    const ro = new ResizeObserver(recompute);
    ro.observe(outer);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [children, allowWrap]);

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
          width: allowWrap ? (fit.outerWidth > 0 ? `${fit.outerWidth}px` : '100%') : 'max-content',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflowWrap: allowWrap ? 'anywhere' : undefined,
          transform: fit.scale < 0.999 ? `scale(${fit.scale})` : undefined,
          transformOrigin: 'center center',
          flexShrink: 0,
        }}
      >
        {children}
      </div>
    </div>
  );
}

function isWideDiagramSvg(svg: string): boolean {
  const wMatch = svg.match(/\bwidth="([0-9.]+)"/);
  if (wMatch && Number(wMatch[1]) > 260) return true;
  const vbMatch = svg.match(/\bviewBox="[0-9.\s-]+ ([0-9.]+) ([0-9.]+)"/);
  if (vbMatch && Number(vbMatch[1]) > 260) return true;
  return false;
}

function EncodedSpecimenPreview({
  mod,
  sampleText,
  isDark,
}: {
  mod: ImplementedModuleInfo;
  sampleText: string;
  isDark: boolean;
}) {
  const graphicSvg = useMemo(
    () => (GRAPHIC_TOOL_IDS.has(mod.id) ? renderGraphicToolPreviewSvg(mod.id, isDark) : null),
    [mod.id, isDark],
  );

  if (graphicSvg) {
    return (
      <PreviewFitBox>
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

  return (
    <PreviewFitBox allowWrap={mod.renderType === 'text'}>
      <CipherEncodedOutput
        moduleId={mod.id}
        clearText={sampleText}
        encodeOpts={{
          key: mod.id === 'vigenere' ? 'MOUSTACHE' : undefined,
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
          tengwarFont: mod.id === 'noir_parler' ? 'svg_ring' : 'svg',
          cirthFont: 'svg',
        }}
        effectiveView="participant"
        textAlign="center"
      />
    </PreviewFitBox>
  );
}

function AnnexeVisualPreview({
  mod,
  compact = false,
}: {
  mod: ImplementedModuleInfo;
  compact?: boolean;
}) {
  const annexeDef = useMemo(
    () =>
      !isAnnexeDisabledForModule(mod.id)
        ? getModuleAnnexeDefinition(
            mod.id,
            {
              key: mod.id === 'vigenere' ? 'MOUSTACHE' : undefined,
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
              verticalRuledLines: false,
              verticalMode: 'svg',
              tengwarFont: mod.id === 'noir_parler' ? 'svg_ring' : 'svg',
              cirthFont: 'svg',
            },
            {},
            { annexeColorMode: 'by_module' },
          )
        : null,
    [mod.id],
  );

  if (!annexeDef) return null;

  if (annexeDef.diagramSvgs && annexeDef.diagramSvgs.length > 0) {
    const firstIsWide = isWideDiagramSvg(annexeDef.diagramSvgs[0].svg);
    const slice = firstIsWide
      ? annexeDef.diagramSvgs.slice(0, 1)
      : annexeDef.diagramSvgs.slice(0, compact ? 3 : 4);
    return (
      <PreviewFitBox>
        <div
          className="sr-annexe-diagram-grid"
          style={{
            flexWrap: 'nowrap',
            width: 'max-content',
            justifyContent: 'center',
            alignItems: 'center',
            gap: compact ? '8px' : '10px',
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
      <PreviewFitBox>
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
    const slice = annexeDef.svgItems.slice(0, compact ? 5 : 6);
    return (
      <PreviewFitBox>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            flexWrap: 'nowrap',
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
    const maxRows = compact ? 4 : 5;
    const maxCols = compact ? 6 : 7;
    const rowSlice = annexeDef.gridRows.slice(0, maxRows);
    return (
      <PreviewFitBox>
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
                              ? 'var(--accent-hover)'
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
    const slice = annexeDef.pairs.slice(0, compact ? 6 : 8);
    return (
      <PreviewFitBox allowWrap>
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
    <PreviewFitBox allowWrap>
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

function CardPreviewCarousel({
  mod,
  sampleText,
  imageAlt,
  isDark,
  pref,
  height = 148,
  compact = false,
}: {
  mod: ImplementedModuleInfo;
  sampleText: string;
  imageAlt: string;
  isDark: boolean;
  pref?: ModuleMarketplacePreviewPref;
  height?: number;
  compact?: boolean;
}) {
  const slides = useMemo(() => buildOrderedSlides(mod.id, pref), [mod.id, pref]);
  const [slideIdx, setSlideIdx] = useState(0);
  const primarySlide = slides[0];

  useEffect(() => {
    setSlideIdx(0);
  }, [primarySlide, slides.length]);

  const safeIdx = slideIdx < slides.length ? slideIdx : 0;
  const activeSlide = slides[safeIdx];
  const hasMultiple = slides.length > 1;

  const stepSlide = (dir: -1 | 1, e: React.MouseEvent) => {
    e.stopPropagation();
    setSlideIdx((prev) => (prev + dir + slides.length) % slides.length);
  };

  return (
    <div
      style={{
        position: 'relative',
        height: `${height}px`,
        background: 'var(--bg-dark)',
        borderBottom: compact ? 'none' : '1px solid var(--border-subtle)',
        border: compact ? '1px solid var(--border-subtle)' : undefined,
        borderRadius: compact ? '8px' : undefined,
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding:
          activeSlide === 'image'
            ? 0
            : compact
              ? `10px 34px ${hasMultiple ? 22 : 10}px`
              : `12px 38px ${hasMultiple ? 24 : 12}px`,
      }}
    >
      {activeSlide === 'image' && pref?.customImage ? (
        <ImageWithFallback
          src={pref.customImage}
          alt={imageAlt}
          height={`${height}px`}
        />
      ) : activeSlide === 'annexe' ? (
        <AnnexeVisualPreview mod={mod} compact={compact} />
      ) : (
        <EncodedSpecimenPreview
          mod={mod}
          sampleText={sampleText}
          isDark={isDark}
        />
      )}

      {hasMultiple && (
        <>
          <button
            type="button"
            onClick={(e) => stepSlide(-1, e)}
            aria-label={`Aperçu précédent pour ${mod.label}`}
            style={{
              position: 'absolute',
              left: '6px',
              top: '50%',
              transform: 'translateY(-50%)',
              width: '24px',
              height: '24px',
              borderRadius: '9999px',
              border: '1px solid var(--border-subtle)',
              background:
                activeSlide === 'image' ? 'rgba(9, 9, 11, 0.65)' : 'var(--bg-surface)',
              color: activeSlide === 'image' ? '#FAFAFA' : 'var(--text-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <ChevronLeft size={13} />
          </button>
          <button
            type="button"
            onClick={(e) => stepSlide(1, e)}
            aria-label={`Aperçu suivant pour ${mod.label}`}
            style={{
              position: 'absolute',
              right: '6px',
              top: '50%',
              transform: 'translateY(-50%)',
              width: '24px',
              height: '24px',
              borderRadius: '9999px',
              border: '1px solid var(--border-subtle)',
              background:
                activeSlide === 'image' ? 'rgba(9, 9, 11, 0.65)' : 'var(--bg-surface)',
              color: activeSlide === 'image' ? '#FAFAFA' : 'var(--text-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <ChevronRight size={13} />
          </button>

          <div
            style={{
              position: 'absolute',
              bottom: '6px',
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: activeSlide === 'image' ? '3px 6px' : '2px 4px',
              borderRadius: '9999px',
              background: activeSlide === 'image' ? 'rgba(9, 9, 11, 0.55)' : 'transparent',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {slides.map((kind, idx) => (
              <button
                key={kind}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSlideIdx(idx);
                }}
                aria-label={`Afficher ${SLIDE_KIND_LABELS[kind]}`}
                title={SLIDE_KIND_LABELS[kind]}
                style={{
                  width: idx === safeIdx ? '14px' : '6px',
                  height: '6px',
                  borderRadius: '9999px',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  background:
                    idx === safeIdx
                      ? 'var(--accent-hover)'
                      : activeSlide === 'image'
                        ? 'rgba(255,255,255,0.45)'
                        : 'var(--border-strong)',
                  transition: 'width 140ms ease, background-color 140ms ease',
                }}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ToolDetailModal({
  mod,
  isInstalled,
  isDark,
  previewPref,
  onUpdatePreviewPref,
  onClose,
  onToggleInstall,
  onInsertIntoEditor,
  onSelectModule,
  onExploreProximity,
}: {
  mod: ImplementedModuleInfo;
  isInstalled: boolean;
  isDark: boolean;
  previewPref?: ModuleMarketplacePreviewPref;
  onUpdatePreviewPref: (next: ModuleMarketplacePreviewPref) => void;
  onClose: () => void;
  onToggleInstall: () => void;
  onInsertIntoEditor: (sampleText: string) => void;
  onSelectModule: (moduleId: ImplementedModuleId) => void;
  onExploreProximity: (moduleId: ImplementedModuleId) => void;
}) {
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const availableSlides = useMemo(
    () => getAvailableSlidesForModule(mod.id, previewPref),
    [mod.id, previewPref],
  );
  const effectivePrimarySlide = useMemo(
    () => getEffectivePrimarySlide(mod.id, previewPref),
    [mod.id, previewPref],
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

  const [demoText, setDemoText] = useState(profile.sampleClear);
  const [vigenereKey, setVigenereKey] = useState('MOUSTACHE');
  const [caesarOffset, setCaesarOffset] = useState(
    mod.id === 'avocat' ? 10 : mod.id === 'cassis' ? 21 : mod.id === 'cesar_rot13' ? 13 : 3,
  );
  const [sennaarLang, setSennaarLang] = useState<SennaarLanguageId>('devotees');
  const [sennaarGrammar, setSennaarGrammar] = useState<'authentic' | 'literal'>('authentic');
  const [activeSlide, setActiveSlide] = useState<MarketplaceSlideKind>(effectivePrimarySlide);
  const [copied, setCopied] = useState(false);
  const [exportTarget, setExportTarget] = useState<CodeExportTarget | null>(null);

  useEffect(() => {
    setDemoText(profile.sampleClear);
    setActiveSlide(effectivePrimarySlide);
  }, [mod.id, profile.sampleClear, effectivePrimarySlide]);

  useEffect(() => {
    if (!availableSlides.includes(activeSlide)) {
      setActiveSlide(availableSlides[0] ?? 'encoded');
    }
  }, [availableSlides, activeSlide]);

  const schema = useMemo(() => getModuleSettingsSchema(mod.id), [mod.id]);
  const hasKeyField = schema.some((f) => f.key === 'key');
  const hasOffsetField = schema.some((f) => f.key === 'offset');
  const isGraphic = GRAPHIC_TOOL_IDS.has(mod.id);
  const isSennaar = mod.id === 'langues_sennaar';
  const hasAnnexe = !isAnnexeDisabledForModule(mod.id);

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
      key: hasKeyField ? vigenereKey : undefined,
      offset: hasOffsetField ? caesarOffset : undefined,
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
      sennaarLanguage: isSennaar ? sennaarLang : undefined,
      sennaarGrammarMode: isSennaar ? sennaarGrammar : undefined,
      sennaarUnknownMode: 'badge',
      sennaarIgnoreArticles: true,
      sennaarShirorekha: true,
    }),
    [hasKeyField, vigenereKey, hasOffsetField, caesarOffset, isSennaar, sennaarLang, sennaarGrammar],
  );

  const graphicSvg = useMemo(
    () => (isGraphic ? renderGraphicToolPreviewSvg(mod.id, isDark) : null),
    [isGraphic, mod.id, isDark],
  );

  const previewExportTarget = useMemo<CodeExportTarget | null>(() => {
    if (isGraphic && graphicSvg) {
      return {
        kind: 'svg',
        title: mod.label,
        filenameBase: `${mod.id}-apercu`,
        svg: graphicSvg,
      };
    }
    if (!isGraphic && demoText.trim()) {
      return {
        kind: 'cipher',
        title: mod.label,
        filenameBase: `${mod.id}-apercu`,
        moduleId: mod.id,
        clearText: demoText,
        encodeOpts,
      };
    }
    return null;
  }, [isGraphic, graphicSvg, mod.id, mod.label, demoText, encodeOpts]);

  const classicLatinCopyText = useMemo(
    () => resolveClassicLatinCopyText(previewExportTarget),
    [previewExportTarget],
  );

  const handleCopy = async () => {
    if (classicLatinCopyText === null) return;
    const ok = await copyPlainTextToClipboard(classicLatinCopyText);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    }
  };

  const handleUploadCustomImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdatePreviewPref({
          ...previewPref,
          customImage: reader.result,
          primarySlide: 'image',
        });
        setActiveSlide('image');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const stepCarousel = (dir: -1 | 1) => {
    if (availableSlides.length <= 1) return;
    const curIdx = Math.max(0, availableSlides.indexOf(activeSlide));
    const nextIdx = (curIdx + dir + availableSlides.length) % availableSlides.length;
    setActiveSlide(availableSlides[nextIdx]);
  };

  const detailWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = detailWrapRef.current;
    if (el) {
      el.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior });
    }
  }, [mod.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !exportTarget) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [exportTarget, onClose]);

  return (
    <div
      ref={detailWrapRef}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        paddingBottom: '36px',
        animation: 'popIn 120ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* Top In-Place Navigation Bar (transforms the single Marketplace modal instead of nesting popups) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          className="sr-btn-secondary"
          style={{ height: '32px', fontSize: '12px', padding: '0 12px' }}
        >
          <ArrowLeft size={14} />
          <span>Retour à la Marketplace</span>
        </button>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={onToggleInstall}
            className={isInstalled ? 'sr-btn-secondary' : 'sr-btn-primary'}
            style={{ height: '32px', fontSize: '12px', padding: '0 12px' }}
          >
            {isInstalled ? <Check size={13} /> : <Plus size={13} />}
            <span>{isInstalled ? 'Installé' : 'Installer'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onInsertIntoEditor(demoText);
              onClose();
            }}
            className="sr-btn-primary"
            style={{ height: '32px', fontSize: '12px', padding: '0 12px' }}
          >
            <span>Insérer dans le carnet</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </div>

      <div
        style={{
          width: '100%',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: '14px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Flat Clean Header (No Gradient): Codes, Keywords, Clickable Links, Title */}
        <div
          style={{
            position: 'relative',
            flexShrink: 0,
            background: 'var(--bg-dark)',
            borderBottom: '1px solid var(--border-subtle)',
            padding: '18px 24px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >

          {/* 1. Codes & statut */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '8px',
              fontSize: '12px',
              color: 'var(--text-secondary)',
            }}
          >
            <code
              className="font-mono"
              style={{
                fontSize: '12px',
                fontWeight: 600,
                color: 'var(--accent-hover)',
              }}
            >
              [{mod.id}]…[/{mod.id}]
            </code>
            <span aria-hidden="true" style={{ color: 'var(--text-dim)' }}>·</span>
            <span>{CAPABILITY_LABELS[mod.dataCapability]}</span>
            <span aria-hidden="true" style={{ color: 'var(--text-dim)' }}>·</span>
            <span>{profile.era}</span>
            <span aria-hidden="true" style={{ color: 'var(--text-dim)' }}>·</span>
            <span
              style={{
                fontWeight: 600,
                color: isInstalled ? 'var(--semantic-green)' : 'var(--text-dim)',
              }}
            >
              {isInstalled ? '● Installé dans l’éditeur' : '○ Non installé'}
            </span>
          </div>

          {/* 2. Mots-clés */}
          {manifestKeywords.length > 0 && (
            <div style={{ fontSize: '12px', color: 'var(--text-dim)', lineHeight: 1.45 }}>
              {manifestKeywords.map(formatKeywordLabel).join(' · ')}
            </div>
          )}

          {/* 3. Liens cliquables */}
          {links.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
              {links.map((link) => (
                <a
                  key={link.url}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:underline"
                  style={{
                    fontSize: '12px',
                    fontWeight: 500,
                    color: 'var(--accent-hover)',
                    textDecoration: 'none',
                  }}
                >
                  <span>{link.label}</span>
                  <ExternalLink size={11} />
                </a>
              ))}
            </div>
          )}

          {/* 4. Titre */}
          <h2
            style={{
              margin: '4px 0 0',
              fontSize: '24px',
              fontWeight: 700,
              letterSpacing: '-0.025em',
              color: 'var(--text-primary)',
              lineHeight: 1.15,
            }}
          >
            {mod.label}
          </h2>
        </div>

        {/* Scrollable Content */}
        <div
          className="sr-dialog-scroll"
          style={{
            padding: '20px 24px',
            overflowY: 'auto',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: '22px',
          }}
        >
          {/* Carousel Preview */}
          <section
            style={{
              background: 'var(--bg-dark)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '10px',
              padding: '14px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            {/* Carousel Header Controls */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div className="sr-chip-tabs" style={{ padding: '2px' }}>
                  {availableSlides.map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      data-active={activeSlide === kind}
                      onClick={() => setActiveSlide(kind)}
                      className="sr-chip-tab"
                      style={{ fontSize: '11.5px', padding: '4px 9px' }}
                    >
                      {SLIDE_KIND_LABELS[kind]}
                    </button>
                  ))}
                </div>

                {availableSlides.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePreviewPref({ ...previewPref, primarySlide: activeSlide })
                    }
                    className="sr-btn-ghost"
                    style={{
                      height: '26px',
                      fontSize: '11px',
                      padding: '0 8px',
                      color:
                        effectivePrimarySlide === activeSlide
                          ? 'var(--accent-hover)'
                          : 'var(--text-dim)',
                    }}
                    title="Afficher cette vue en premier sur la carte du marketplace"
                  >
                    {effectivePrimarySlide === activeSlide && <Check size={11} />}
                    <span>
                      {effectivePrimarySlide === activeSlide
                        ? 'Aperçu principal carte'
                        : 'Définir comme aperçu carte'}
                    </span>
                  </button>
                )}
              </div>

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadCustomImage}
                  style={{ display: 'none' }}
                />
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="sr-btn-ghost"
                  style={{ height: '26px', fontSize: '11.5px', padding: '0 8px' }}
                >
                  <ImagePlus size={12} />
                  <span>{previewPref?.customImage ? 'Changer l’image' : 'Image'}</span>
                </button>
                {previewPref?.customImage && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePreviewPref({
                        ...previewPref,
                        customImage: undefined,
                        primarySlide:
                          previewPref.primarySlide === 'image'
                            ? undefined
                            : previewPref.primarySlide,
                      })
                    }
                    className="sr-btn-ghost"
                    style={{ height: '26px', fontSize: '11.5px', padding: '0 8px' }}
                  >
                    <X size={12} />
                    <span>Retirer</span>
                  </button>
                )}
                {activeSlide === 'encoded' && classicLatinCopyText !== null && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="sr-btn-ghost"
                    style={{ height: '26px', fontSize: '11.5px', padding: '0 8px' }}
                    title="Copier le rendu encodé (alphabet latin classique)"
                  >
                    {copied ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copied ? 'Copié' : 'Copier'}</span>
                  </button>
                )}
                {activeSlide === 'encoded' && previewExportTarget && (
                  <button
                    type="button"
                    onClick={() => setExportTarget(previewExportTarget)}
                    className="sr-btn-secondary"
                    style={{ height: '26px', padding: '0 9px', fontSize: '11.5px' }}
                    title="Exporter (PNG, SVG, fond, proportions…)"
                  >
                    <Download size={12} />
                    <span>Exporter</span>
                  </button>
                )}
              </div>
            </div>

            {/* Slide-specific Interactive Inputs */}
            {activeSlide === 'encoded' && !isGraphic && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="text"
                    value={demoText}
                    onChange={(e) => setDemoText(e.target.value)}
                    placeholder={
                      isSennaar
                        ? 'Tester un énoncé du lexique fermé (ex. Nous aimer musique)…'
                        : 'Tester une phrase ou des chiffres…'
                    }
                    className="sr-input"
                    style={{ flex: '1 1 220px', fontSize: '13px', padding: '7px 10px' }}
                  />
                  {isSennaar && sennaarLangs && (
                    <>
                      <select
                        value={sennaarLang}
                        onChange={(e) => {
                          const nextLang = e.target.value as SennaarLanguageId;
                          setSennaarLang(nextLang);
                          const ex = sennaarLangs[nextLang]?.examples[0];
                          if (ex) setDemoText(ex.input);
                        }}
                        className="sr-input"
                        style={{ fontSize: '12px', padding: '6px 8px' }}
                        aria-label="Peuple de Sennaar"
                      >
                        {Object.values(sennaarLangs).map((lang) => (
                          <option key={lang.id} value={lang.id}>
                            {lang.nameFr} ({lang.words.length} mots)
                          </option>
                        ))}
                      </select>
                      <select
                        value={sennaarGrammar}
                        onChange={(e) => setSennaarGrammar(e.target.value as 'authentic' | 'literal')}
                        className="sr-input"
                        style={{ fontSize: '12px', padding: '6px 8px' }}
                        aria-label="Mode grammatical Sennaar"
                      >
                        <option value="authentic">Grammaire du jeu</option>
                        <option value="literal">Mot à mot</option>
                      </select>
                    </>
                  )}
                  {hasKeyField && (
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '12px',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <span>Clé</span>
                      <input
                        type="text"
                        value={vigenereKey}
                        onChange={(e) => setVigenereKey(e.target.value.toUpperCase())}
                        className="sr-input font-mono uppercase"
                        style={{ width: '120px', fontSize: '12px', padding: '6px 8px' }}
                      />
                    </label>
                  )}
                  {hasOffsetField && (
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '12px',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <span>Décalage</span>
                      <input
                        type="number"
                        min={1}
                        max={25}
                        value={caesarOffset}
                        onChange={(e) => setCaesarOffset(Number(e.target.value) || 0)}
                        className="sr-input font-mono tabular-nums"
                        style={{ width: '64px', fontSize: '12px', padding: '6px 8px' }}
                      />
                    </label>
                  )}
                </div>

                {isSennaar && sennaarActiveMeta && sennaarStats && (
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      fontSize: '11.5px',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span>
                      Lexique fermé ({sennaarActiveMeta.words.length} concepts, pas un alphabet A–Z) ·{' '}
                      <strong style={{ color: 'var(--text-primary)' }}>
                        {sennaarStats.recognizedCount}/{sennaarStats.totalInputWords}
                      </strong>{' '}
                      mots reconnus
                      {sennaarStats.unknownWords.length > 0 && (
                        <> · hors lexique : {sennaarStats.unknownWords.join(', ')}</>
                      )}
                    </span>
                    <div style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '6px' }}>
                      {sennaarActiveMeta.examples.map((ex) => (
                        <button
                          key={ex.input}
                          type="button"
                          onClick={() => setDemoText(ex.input)}
                          className="sr-btn-ghost"
                          style={{
                            height: '22px',
                            fontSize: '11px',
                            padding: '0 7px',
                            border: '1px solid var(--border-subtle)',
                          }}
                          title={`${ex.fr} (${ex.gloss})`}
                        >
                          {ex.input}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Carousel Stage */}
            <div
              className={
                activeSlide === 'encoded' && previewExportTarget
                  ? 'sr-marketplace-modal-preview sr-export-hover-wrap'
                  : 'sr-marketplace-modal-preview'
              }
              style={{
                position: 'relative',
                padding: activeSlide === 'image' ? '0' : '16px 46px',
                borderRadius: '8px',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                minHeight: activeSlide === 'encoded' ? '110px' : '180px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'visible',
              }}
            >
              {activeSlide === 'image' && previewPref?.customImage ? (
                <div style={{ width: '100%', height: '220px', borderRadius: '7px', overflow: 'hidden' }}>
                  <ImageWithFallback
                    src={previewPref.customImage}
                    alt={profile.imageAlt}
                    height="220px"
                  />
                </div>
              ) : activeSlide === 'annexe' ? (
                <div style={{ width: '100%', height: '190px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <AnnexeVisualPreview mod={mod} />
                </div>
              ) : isGraphic && graphicSvg ? (
                <div
                  className="[&>svg]:max-w-full [&>svg]:h-auto"
                  style={{ maxWidth: '100%', overflow: 'visible' }}
                  dangerouslySetInnerHTML={{ __html: graphicSvg }}
                />
              ) : (
                <div style={{ maxWidth: '100%', overflow: 'visible' }}>
                  <CipherEncodedOutput
                    moduleId={mod.id}
                    clearText={demoText}
                    encodeOpts={encodeOpts}
                    effectiveView="participant"
                    textAlign="center"
                  />
                </div>
              )}

              {availableSlides.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepCarousel(-1)}
                    aria-label="Vue précédente du carrousel"
                    style={{
                      position: 'absolute',
                      left: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '28px',
                      height: '28px',
                      borderRadius: '9999px',
                      border: '1px solid var(--border-subtle)',
                      background: activeSlide === 'image' ? 'rgba(9, 9, 11, 0.72)' : 'var(--bg-dark)',
                      color: activeSlide === 'image' ? '#FAFAFA' : 'var(--text-primary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      zIndex: 4,
                    }}
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepCarousel(1)}
                    aria-label="Vue suivante du carrousel"
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '28px',
                      height: '28px',
                      borderRadius: '9999px',
                      border: '1px solid var(--border-subtle)',
                      background: activeSlide === 'image' ? 'rgba(9, 9, 11, 0.72)' : 'var(--bg-dark)',
                      color: activeSlide === 'image' ? '#FAFAFA' : 'var(--text-primary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      zIndex: 4,
                    }}
                  >
                    <ChevronRight size={15} />
                  </button>
                </>
              )}

              {activeSlide === 'encoded' && previewExportTarget && (
                <HoverExportButton
                  copyText={classicLatinCopyText}
                  onClick={() => setExportTarget(previewExportTarget)}
                />
              )}
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary)' }}>
                {activeSlide === 'annexe'
                  ? 'Aperçu rapide de la table de correspondance intégrée.'
                  : activeSlide === 'image'
                    ? 'Image personnalisée associée à cet outil.'
                    : profile.previewCaption}
              </p>

              {availableSlides.length > 1 && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  {availableSlides.map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setActiveSlide(kind)}
                      aria-label={`Aller à la vue ${SLIDE_KIND_LABELS[kind]}`}
                      style={{
                        width: activeSlide === kind ? '16px' : '7px',
                        height: '7px',
                        borderRadius: '9999px',
                        border: 'none',
                        padding: 0,
                        cursor: 'pointer',
                        background:
                          activeSlide === kind ? 'var(--accent-hover)' : 'var(--border-strong)',
                        transition: 'width 140ms ease, background-color 140ms ease',
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 1. Contexte historique */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <h3
              style={{
                margin: 0,
                fontSize: '14.5px',
                fontWeight: 650,
                color: 'var(--text-primary)',
              }}
            >
              Contexte historique
            </h3>
            {profile.detailedHistory.map((para, i) => (
              <p
                key={i}
                style={{
                  margin: 0,
                  fontSize: '13px',
                  lineHeight: 1.65,
                  color: 'var(--text-secondary)',
                }}
              >
                {para}
              </p>
            ))}
          </section>

          {/* 2. Index de chiffrage intégré */}
          {hasAnnexe && (
            <section
              style={{
                borderTop: '1px solid var(--border-subtle)',
                paddingTop: '18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: 'var(--text-dim)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                <BookOpen size={13} />
                <span>Index de chiffrage intégré</span>
              </div>
              <ModuleAnnexeBody
                moduleId={mod.id}
                moduleOptions={encodeOpts}
                docColorPrefs={{ annexeColorMode: 'by_module' }}
              />
            </section>
          )}

          {/* 3. Principe d'utilisation */}
          <section
            style={{
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: '18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <h3
              style={{
                margin: 0,
                fontSize: '14.5px',
                fontWeight: 650,
                color: 'var(--text-primary)',
              }}
            >
              Principe d’utilisation
            </h3>
            <p
              style={{
                margin: 0,
                fontSize: '13px',
                lineHeight: 1.65,
                color: 'var(--text-secondary)',
              }}
            >
              {profile.howItWorks}
            </p>

            <dl
              style={{
                margin: 0,
                paddingTop: '10px',
                borderTop: '1px solid var(--border-subtle)',
                display: 'grid',
                gridTemplateColumns: 'auto 1fr',
                gap: '6px 14px',
                fontSize: '12px',
              }}
            >
              <dt style={{ color: 'var(--text-dim)' }}>Balise Markdown</dt>
              <dd className="font-mono" style={{ margin: 0, color: 'var(--text-primary)' }}>
                [{mod.id}]…[/{mod.id}]
              </dd>
              <dt style={{ color: 'var(--text-dim)' }}>Famille</dt>
              <dd style={{ margin: 0, color: 'var(--text-primary)' }}>{familyLabel}</dd>
              <dt style={{ color: 'var(--text-dim)' }}>Nature</dt>
              <dd style={{ margin: 0, color: 'var(--text-primary)' }}>
                {formatNatureLabel(getCipherNature(mod.id))}
              </dd>
              <dt style={{ color: 'var(--text-dim)' }}>Décodage inverse</dt>
              <dd style={{ margin: 0, color: 'var(--text-primary)' }}>
                {mod.supportsDecode ? 'Supporté' : 'Encodage visuel direct'}
              </dd>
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
                  <dd style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    {manifestKeywords.map(formatKeywordLabel).join(' · ')}
                  </dd>
                </>
              )}
              {(() => {
                const missingSpec = getMissingGraphicAnnexeSpec(mod.id);
                if (!missingSpec) return null;
                return (
                  <>
                    <dt style={{ color: 'var(--semantic-orange)', fontWeight: 700 }}>Annexe dessin</dt>
                    <dd style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      <strong style={{ color: 'var(--semantic-orange)' }}>Manquante</strong> ·{' '}
                      {missingSpec.expectedDrawing} — {missingSpec.hint}
                    </dd>
                  </>
                );
              })()}
            </dl>
          </section>

          {/* Related Codes & Manifest Affinity (bottom of popup) */}
          {(relatedModules.length > 0 || relatedPlanned.length > 0) && (
            <section
              style={{
                borderTop: '1px solid var(--border-subtle)',
                paddingTop: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  Codes proches &amp; affinités calculées
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onExploreProximity(mod.id);
                    onClose();
                  }}
                  className="sr-btn-ghost"
                  style={{ height: '26px', fontSize: '11.5px', padding: '0 8px' }}
                >
                  <span>Trier le marketplace par proximité</span>
                  <ArrowRight size={12} />
                </button>
              </div>

              {relatedModules.length > 0 && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
                    gap: '10px',
                  }}
                >
                  {relatedModules.map((rel) => {
                    const relProfile = MODULE_HISTORY_CATALOG[rel.module.id];
                    return (
                      <button
                        key={rel.module.id}
                        type="button"
                        onClick={() => onSelectModule(rel.module.id)}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: '10px',
                          background: 'var(--bg-dark)',
                          border: '1px solid var(--border-subtle)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'baseline',
                            justifyContent: 'space-between',
                            gap: '8px',
                          }}
                        >
                          <span
                            style={{
                              fontSize: '13px',
                              fontWeight: 600,
                              color: 'var(--text-primary)',
                            }}
                          >
                            {rel.module.label}
                          </span>
                          <span
                            className="font-mono tabular-nums"
                            style={{
                              fontSize: '11.5px',
                              fontWeight: 700,
                              color: 'var(--accent-hover)',
                              flexShrink: 0,
                            }}
                          >
                            {rel.affinity.score} %
                          </span>
                        </div>
                        <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                          {rel.affinity.label} · {relProfile?.era.split('·')[0].trim()}
                        </span>
                        {rel.affinity.sharedKeywords.length > 0 && (
                          <span
                            style={{
                              fontSize: '11px',
                              color: 'var(--text-secondary)',
                              lineHeight: 1.35,
                            }}
                          >
                            En commun : {rel.affinity.sharedKeywords.map(formatKeywordLabel).join(' · ')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {relatedPlanned.length > 0 && (
                <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: 'var(--text-dim)' }}>
                  Cousins au catalogue (à venir) :{' '}
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {relatedPlanned.map((p) => p.entry.name).join(' · ')}
                  </span>
                </p>
              )}
            </section>
          )}
        </div>

        {/* Footer Actions */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            padding: '12px 24px 18px',
            borderTop: '1px solid var(--border-subtle)',
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            onClick={onToggleInstall}
            className={isInstalled ? 'sr-btn-danger' : 'sr-btn-secondary'}
          >
            {isInstalled ? <Trash2 size={13} /> : <Plus size={13} />}
            <span>{isInstalled ? 'Désinstaller de l’éditeur' : 'Installer dans l’éditeur'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onInsertIntoEditor(demoText);
              onClose();
            }}
            className="sr-btn-primary"
          >
            <span>Ajouter à la bibliothèque</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </div>

      <CodeExportModal
        target={exportTarget}
        onClose={() => setExportTarget(null)}
      />
    </div>
  );
}

export default function CipherMarketplaceView({
  installedModuleIds,
  onToggleInstallModule,
  onInstallAllModules,
  onInsertToolIntoEditor,
}: CipherMarketplaceViewProps) {
  const resolvedTheme = useResolvedTheme();
  const isDark = resolvedTheme === 'dark';

  const [familyFilter, setFamilyFilter] = useState<
    ManifestFamilyId | 'all' | 'resources' | 'missing_graphic'
  >('all');
  const [natureFilter, setNatureFilter] = useState<NatureFilterId>('all');
  const [capabilityFilter, setCapabilityFilter] = useState<CapabilityFilterId>('all');
  const [sortMode, setSortMode] = useState<MarketplaceSortMode>('default');
  const [referenceModuleId, setReferenceModuleId] = useState<ImplementedModuleId | ''>('');
  const [installFilter, setInstallFilter] = useState<'all' | 'installed' | 'available'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewSample, setPreviewSample] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedModuleId, setSelectedModuleId] = useState<ImplementedModuleId | null>(null);
  const [previewPrefs, setPreviewPrefs] = useState<MarketplacePreviewPrefsMap>(() =>
    loadMarketplacePreviewPrefs(),
  );
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const activeFilterCount =
    (installFilter !== 'all' ? 1 : 0) +
    (natureFilter !== 'all' ? 1 : 0) +
    (capabilityFilter !== 'all' ? 1 : 0) +
    (sortMode !== 'default' ? 1 : 0) +
    (referenceModuleId ? 1 : 0);

  const isSearchingOrFiltering = Boolean(
    searchQuery.trim() ||
      familyFilter !== 'all' ||
      natureFilter !== 'all' ||
      capabilityFilter !== 'all' ||
      installFilter !== 'all' ||
      referenceModuleId,
  );

  const updateModulePreviewPref = (
    moduleId: ImplementedModuleId,
    next: ModuleMarketplacePreviewPref,
  ) => {
    setPreviewPrefs((prev) => {
      const updated = { ...prev, [moduleId]: next };
      saveMarketplacePreviewPrefs(updated);
      return updated;
    });
  };

  const installedSet = useMemo(
    () => new Set<string>(installedModuleIds),
    [installedModuleIds],
  );

  const familyCounts = useMemo(() => {
    const counts: Record<string, number> = { all: IMPLEMENTED_MODULES.length };
    for (const mod of IMPLEMENTED_MODULES) {
      const fam = getModuleFamily(mod.id);
      counts[fam] = (counts[fam] ?? 0) + 1;
    }
    return counts;
  }, []);

  const referenceModule = useMemo(
    () =>
      referenceModuleId
        ? IMPLEMENTED_MODULES.find((m) => m.id === referenceModuleId) ?? null
        : null,
    [referenceModuleId],
  );

  const missingGraphicCount = useMemo(
    () => IMPLEMENTED_MODULES.filter((m) => hasMissingGraphicAnnexe(m.id)).length,
    [],
  );

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = IMPLEMENTED_MODULES.filter((mod) => {
      const profile = MODULE_HISTORY_CATALOG[mod.id];
      const modFamily = getModuleFamily(mod.id);
      if (familyFilter === 'missing_graphic') {
        if (!hasMissingGraphicAnnexe(mod.id)) return false;
      } else if (familyFilter !== 'all' && familyFilter !== 'resources' && modFamily !== familyFilter) {
        return false;
      }
      if (natureFilter !== 'all' && getCipherNature(mod.id) !== natureFilter) return false;
      if (!matchesCapabilityFilter(mod.dataCapability, capabilityFilter)) return false;
      const isInst = installedSet.has(mod.id);
      if (installFilter === 'installed' && !isInst) return false;
      if (installFilter === 'available' && isInst) return false;
      if (q) {
        const keywordsText = getModuleKeywords(mod.id)
          .map((k) => `${k} ${formatKeywordLabel(k)}`)
          .join(' ')
          .toLowerCase();
        return (
          mod.label.toLowerCase().includes(q) ||
          mod.id.toLowerCase().includes(q) ||
          mod.shortDesc.toLowerCase().includes(q) ||
          keywordsText.includes(q) ||
          profile?.shortHistory.toLowerCase().includes(q) ||
          profile?.era.toLowerCase().includes(q)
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

    if (sortMode === 'capability') {
      return [...list].sort((a, b) => {
        const capCmp = CAPABILITY_LABELS[a.dataCapability].localeCompare(
          CAPABILITY_LABELS[b.dataCapability],
          'fr',
        );
        return capCmp !== 0 ? capCmp : a.label.localeCompare(b.label, 'fr');
      });
    }

    return list;
  }, [
    familyFilter,
    natureFilter,
    capabilityFilter,
    installFilter,
    installedSet,
    searchQuery,
    referenceModuleId,
    sortMode,
  ]);

  const filteredResourceEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return RESOURCE_NEEDED_CATALOG_ENTRIES;
    return RESOURCE_NEEDED_CATALOG_ENTRIES.filter((entry) => {
      const hay = [
        entry.name,
        entry.id,
        entry.subsection,
        entry.implementationNote,
        entry.requestedResource?.label || '',
        entry.requestedResource?.hint || '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [searchQuery]);

  const carouselModules = useMemo(() => {
    const featured = CAROUSEL_FEATURED_IDS.map((id) =>
      IMPLEMENTED_MODULES.find((m) => m.id === id),
    ).filter((m): m is ImplementedModuleInfo => Boolean(m));
    return featured;
  }, []);

  const selectedModule = useMemo(
    () =>
      selectedModuleId
        ? IMPLEMENTED_MODULES.find((m) => m.id === selectedModuleId) ?? null
        : null,
    [selectedModuleId],
  );

  const scrollCarousel = (dir: -1 | 1) => {
    const el = carouselRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  const resolveCardSample = (mod: ImplementedModuleInfo, fallback: string): string => {
    const trimmed = previewSample.trim();
    if (!trimmed) return fallback;
    if (mod.dataCapability === 'numeric' && !/\d/.test(trimmed)) {
      return fallback;
    }
    return trimmed;
  };

  if (selectedModule) {
    return (
      <ToolDetailModal
        key={selectedModule.id}
        mod={selectedModule}
        isInstalled={installedSet.has(selectedModule.id)}
        isDark={isDark}
        previewPref={previewPrefs[selectedModule.id]}
        onUpdatePreviewPref={(next) => updateModulePreviewPref(selectedModule.id, next)}
        onClose={() => setSelectedModuleId(null)}
        onToggleInstall={() => onToggleInstallModule(selectedModule.id)}
        onInsertIntoEditor={(sample) => onInsertToolIntoEditor(selectedModule.id, sample)}
        onSelectModule={(nextId) => setSelectedModuleId(nextId)}
        onExploreProximity={(refId) => {
          setReferenceModuleId(refId);
          setSortMode('affinity');
          setFamilyFilter('all');
          setCapabilityFilter('all');
          setSelectedModuleId(null);
        }}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', paddingBottom: '48px' }}>
      {/* Title Only + Installed Counter */}
      <header
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          paddingBottom: '10px',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: 'clamp(22px, 2.4vw, 28px)',
            fontWeight: 700,
            letterSpacing: '-0.025em',
            lineHeight: 1.15,
            color: 'var(--text-primary)',
          }}
        >
          Marketplace des codes &amp; outils
        </h1>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '12px',
            color: 'var(--text-secondary)',
          }}
        >
          <span>
            <strong style={{ color: 'var(--text-primary)' }}>{installedModuleIds.length}</strong> /{' '}
            {ALL_IMPLEMENTED_MODULE_IDS.length} installés
          </span>
          {installedModuleIds.length < ALL_IMPLEMENTED_MODULE_IDS.length && (
            <button
              type="button"
              onClick={onInstallAllModules}
              className="sr-btn-secondary"
              style={{ height: '28px', fontSize: '11.5px', padding: '0 10px' }}
            >
              <RotateCcw size={12} />
              <span>Tout installer</span>
            </button>
          )}
        </div>
      </header>

      {/* Compact Search + Inline Preview Text + Collapsible Filters + Families */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <div className="search-bar" style={{ flex: '1 1 240px', minWidth: '200px', height: '34px' }}>
            <Search size={14} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un code ou un mot-clé…"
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
                }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div
            className="search-bar"
            style={{ flex: '0 1 250px', minWidth: '185px', height: '34px' }}
            title="Texte utilisé pour prévisualiser les codes"
          >
            <Type size={13} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
            <input
              type="text"
              value={previewSample}
              onChange={(e) => setPreviewSample(e.target.value)}
              placeholder="Texte d’aperçu…"
              className="font-mono"
              style={{ fontSize: '12px' }}
            />
            {previewSample && (
              <button
                type="button"
                onClick={() => setPreviewSample('')}
                aria-label="Réinitialiser le texte d’aperçu"
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--text-dim)',
                  cursor: 'pointer',
                  padding: '2px',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="sr-chip-tabs" style={{ padding: '2px', height: '34px' }}>
            {NATURE_FILTERS.map((nf) => (
              <button
                key={nf.id}
                type="button"
                data-active={natureFilter === nf.id}
                onClick={() => setNatureFilter(nf.id)}
                className="sr-chip-tab"
                style={{ fontSize: '11.5px', padding: '4px 10px' }}
              >
                {nf.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            className={filtersOpen || activeFilterCount > 0 ? 'sr-btn-primary' : 'sr-btn-secondary'}
            style={{ height: '34px', fontSize: '12px', padding: '0 12px' }}
            aria-expanded={filtersOpen}
          >
            <SlidersHorizontal size={13} />
            <span>Filtres</span>
            {activeFilterCount > 0 && (
              <span
                className="font-mono tabular-nums"
                style={{
                  fontSize: '11px',
                  padding: '0 5px',
                  borderRadius: '999px',
                  background: 'rgba(255,255,255,0.2)',
                }}
              >
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {filtersOpen && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              padding: '8px 10px',
              borderRadius: '10px',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
              <div className="sr-chip-tabs" style={{ padding: '2px' }}>
                {(
                  [
                    { id: 'all', label: 'Tous' },
                    { id: 'installed', label: 'Installés' },
                    { id: 'available', label: 'Non installés' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    data-active={installFilter === f.id}
                    onClick={() => setInstallFilter(f.id)}
                    className="sr-chip-tab"
                    style={{ fontSize: '11px', padding: '3px 8px' }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '11.5px',
                  color: 'var(--text-dim)',
                }}
              >
                <span>Capacité</span>
                <select
                  value={capabilityFilter}
                  onChange={(e) => setCapabilityFilter(e.target.value as CapabilityFilterId)}
                  className="sr-input"
                  style={{ fontSize: '11.5px', padding: '3px 7px', height: '28px' }}
                >
                  {CAPABILITY_FILTERS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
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
                      setCapabilityFilter('all');
                    } else if (sortMode === 'affinity') {
                      setSortMode('default');
                    }
                  }}
                  className="sr-input"
                  style={{
                    fontSize: '11.5px',
                    padding: '3px 7px',
                    height: '28px',
                    maxWidth: '190px',
                  }}
                >
                  <option value="">Aucun</option>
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
                    gap: '5px',
                    fontSize: '11.5px',
                    color: 'var(--text-dim)',
                  }}
                >
                  <span>Tri</span>
                  <select
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as MarketplaceSortMode)}
                    className="sr-input"
                    style={{ fontSize: '11.5px', padding: '3px 7px', height: '28px' }}
                  >
                    <option value="default">Par défaut</option>
                    <option value="capability">Par capacité</option>
                    <option value="alpha">Alphabétique A–Z</option>
                  </select>
                </label>
              )}
            </div>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setInstallFilter('all');
                  setNatureFilter('all');
                  setCapabilityFilter('all');
                  setReferenceModuleId('');
                  setSortMode('default');
                }}
                className="sr-btn-ghost"
                style={{ height: '26px', fontSize: '11.5px', padding: '0 8px' }}
              >
                <X size={12} />
                <span>Réinitialiser</span>
              </button>
            )}
          </div>
        )}

        {/* Families row (all types, without helper sentence underneath) */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {COMPANION_FAMILIES.map((fam) => {
            const active = familyFilter === fam.id;
            const count = familyCounts[fam.id] ?? 0;
            return (
              <button
                key={fam.id}
                type="button"
                onClick={() => setFamilyFilter(fam.id)}
                className={active ? 'sr-btn-primary' : 'sr-btn-secondary'}
                style={{ height: '29px', fontSize: '12px', padding: '0 10px' }}
              >
                <span>{fam.label}</span>
                <span
                  className="font-mono tabular-nums"
                  style={{ opacity: active ? 0.85 : 0.65, fontSize: '11px' }}
                >
                  {count}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setFamilyFilter('resources')}
            className={familyFilter === 'resources' ? 'sr-btn-primary' : 'sr-btn-secondary'}
            style={{
              height: '29px',
              fontSize: '12px',
              padding: '0 10px',
              borderColor: familyFilter === 'resources' ? undefined : 'var(--semantic-orange)',
            }}
            title="Codes en attente de ressource à fournir (police, dépôt GitHub ou fichier en ligne)"
          >
            <span>À fournir (police / repo)</span>
            <span
              className="font-mono tabular-nums"
              style={{ opacity: familyFilter === 'resources' ? 0.85 : 0.8, fontSize: '11px' }}
            >
              {RESOURCE_NEEDED_CATALOG_ENTRIES.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setFamilyFilter('missing_graphic')}
            className={familyFilter === 'missing_graphic' ? 'sr-btn-primary' : 'sr-btn-secondary'}
            style={{
              height: '29px',
              fontSize: '12px',
              padding: '0 10px',
              borderColor: familyFilter === 'missing_graphic' ? undefined : 'var(--semantic-orange)',
            }}
            title="Algorithmes dont l’annexe gagnerait à disposer d’un schéma ou dessin explicatif"
          >
            <span>Annexe dessin manquante</span>
            <span
              className="font-mono tabular-nums"
              style={{ opacity: familyFilter === 'missing_graphic' ? 0.85 : 0.8, fontSize: '11px' }}
            >
              {missingGraphicCount}
            </span>
          </button>
        </div>

        {referenceModule && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              padding: '8px 12px',
              borderRadius: '10px',
              background: 'var(--bg-dark)',
              border: '1px solid var(--border-subtle)',
              fontSize: '12px',
            }}
          >
            <div style={{ color: 'var(--text-secondary)' }}>
              Tri par proximité calculée avec{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{referenceModule.label}</strong>
              {' · '}
              <span style={{ color: 'var(--text-dim)' }}>
                Mots-clés : {getModuleKeywords(referenceModule.id).map(formatKeywordLabel).join(' · ')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setReferenceModuleId('');
                setSortMode('default');
              }}
              className="sr-btn-ghost"
              style={{ height: '24px', fontSize: '11.5px', padding: '0 8px' }}
            >
              <X size={12} />
              <span>Réinitialiser</span>
            </button>
          </div>
        )}
      </section>

      {/* Featured Carousel (hidden when searching or filtering) */}
      {!isSearchingOrFiltering && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <h2
              style={{
                margin: 0,
                fontSize: '15px',
                fontWeight: 600,
                color: 'var(--text-primary)',
              }}
            >
              Codes mis en avant
            </h2>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                onClick={() => scrollCarousel(-1)}
                className="btn-icon"
                aria-label="Défiler vers la gauche"
                style={{ border: '1px solid var(--border-subtle)', background: 'var(--bg-surface)' }}
              >
                <ArrowLeft size={14} />
              </button>
              <button
                type="button"
                onClick={() => scrollCarousel(1)}
                className="btn-icon"
                aria-label="Défiler vers la droite"
                style={{ border: '1px solid var(--border-subtle)', background: 'var(--bg-surface)' }}
              >
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          <div
            ref={carouselRef}
            style={{
              display: 'flex',
              gap: '16px',
              overflowX: 'auto',
              scrollSnapType: 'x mandatory',
              paddingBottom: '4px',
            }}
          >
            {carouselModules.map((mod) => {
              const profile = MODULE_HISTORY_CATALOG[mod.id];
              const fallback = mod.dataCapability === 'numeric' ? '42 365 1420' : 'CAP AU NORD';
              const sampleForMod = resolveCardSample(mod, fallback);

              return (
                <article
                  key={mod.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedModuleId(mod.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedModuleId(mod.id);
                    }
                  }}
                  className="sr-marketplace-carousel-card"
                  style={{
                    flex: '0 0 304px',
                    scrollSnapAlign: 'start',
                    textAlign: 'left',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '12px',
                    padding: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '10px',
                    cursor: 'pointer',
                    transition: 'transform 140ms ease, border-color 140ms ease',
                  }}
                >
                  <CardPreviewCarousel
                    mod={mod}
                    sampleText={sampleForMod}
                    imageAlt={profile.imageAlt}
                    isDark={isDark}
                    pref={previewPrefs[mod.id]}
                    height={116}
                    compact
                  />
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginBottom: '2px' }}>
                      {profile.era}
                    </div>
                    <div
                      style={{
                        fontSize: '15px',
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        letterSpacing: '-0.015em',
                      }}
                    >
                      {mod.label}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Grid (awaiting-resource entries when "À fournir" selected, or implemented modules) */}
      {familyFilter === 'resources' ? (
        filteredResourceEntries.length === 0 ? (
          <div
            className="sr-card"
            style={{
              padding: '48px 24px',
              textAlign: 'center',
              color: 'var(--text-secondary)',
              fontSize: '14px',
            }}
          >
            Aucun code à fournir ne correspond à cette recherche.
          </div>
        ) : (
          <section
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
              gap: '20px',
            }}
          >
            {filteredResourceEntries.map((entry) => (
              <article
                key={entry.id}
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '14px',
                  padding: '18px 20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    fontSize: '11.5px',
                    color: 'var(--text-dim)',
                  }}
                >
                  <span>{entry.subsection}</span>
                  <span
                    style={{
                      fontWeight: 700,
                      color: 'var(--semantic-orange)',
                    }}
                  >
                    {entry.requestedResource?.label ?? 'Ressource requise'}
                  </span>
                </div>

                <h3
                  style={{
                    margin: 0,
                    fontSize: '18px',
                    fontWeight: 700,
                    letterSpacing: '-0.02em',
                    color: 'var(--text-primary)',
                  }}
                >
                  {entry.name}
                </h3>

                {entry.requestedResource && (
                  <div
                    style={{
                      padding: '9px 11px',
                      borderRadius: '8px',
                      background: 'var(--bg-dark)',
                      border: '1px solid var(--border-subtle)',
                      fontSize: '12px',
                      lineHeight: 1.45,
                      color: 'var(--text-primary)',
                    }}
                  >
                    {entry.requestedResource.hint}
                  </div>
                )}

                <p
                  style={{
                    margin: 0,
                    fontSize: '12.5px',
                    lineHeight: 1.5,
                    color: 'var(--text-secondary)',
                    flex: 1,
                  }}
                >
                  {entry.implementationNote}
                </p>

                {entry.links.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '10px',
                      paddingTop: '10px',
                      borderTop: '1px solid var(--border-subtle)',
                      fontSize: '12px',
                    }}
                  >
                    {entry.links.map((lnk) => (
                      <a
                        key={lnk.url + lnk.label}
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:underline"
                        style={{ color: 'var(--accent-hover)' }}
                      >
                        <span>{lnk.label}</span>
                        <ExternalLink size={11} />
                      </a>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </section>
        )
      ) : filteredModules.length === 0 ? (
        <div
          className="sr-card"
          style={{
            padding: '48px 24px',
            textAlign: 'center',
            color: 'var(--text-secondary)',
            fontSize: '14px',
          }}
        >
          Aucun code implémenté ne correspond à ces critères.
        </div>
      ) : (
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
            gap: '24px',
          }}
        >
          {filteredModules.map((mod) => {
            const profile = MODULE_HISTORY_CATALOG[mod.id];
            const isInstalled = installedSet.has(mod.id);
            const keywords = getModuleKeywords(mod.id);
            const sampleForGrid = resolveCardSample(mod, profile.sampleClear);
            const affinity =
              referenceModuleId && referenceModuleId !== mod.id
                ? computeModuleAffinity(referenceModuleId, mod.id)
                : null;
            const isReference = referenceModuleId === mod.id;

            return (
              <article
                key={mod.id}
                className="sr-marketplace-card"
                onClick={() => setSelectedModuleId(mod.id)}
                style={{
                  background: 'var(--bg-surface)',
                  border: isReference
                    ? '1px solid var(--accent-hover)'
                    : '1px solid var(--border-subtle)',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  cursor: 'pointer',
                  transition: 'transform 140ms ease, border-color 140ms ease',
                }}
              >
                <CardPreviewCarousel
                  mod={mod}
                  sampleText={sampleForGrid}
                  imageAlt={profile.imageAlt}
                  isDark={isDark}
                  pref={previewPrefs[mod.id]}
                  height={148}
                />

                <div
                  style={{
                    padding: '18px 20px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    flex: 1,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      justifyContent: 'space-between',
                      gap: '8px',
                      fontSize: '11.5px',
                      fontWeight: 500,
                      color: 'var(--text-dim)',
                    }}
                  >
                    <span>
                      {profile.era} · {formatNatureLabel(getCipherNature(mod.id))} ·{' '}
                      {CAPABILITY_LABELS[mod.dataCapability]}
                      {isInstalled ? ' · Installé' : ''}
                    </span>
                    {isReference && (
                      <span style={{ color: 'var(--accent-hover)', fontWeight: 600 }}>
                        Référence
                      </span>
                    )}
                    {affinity && (
                      <span
                        className="font-mono tabular-nums"
                        style={{
                          color:
                            affinity.score >= 55
                              ? 'var(--accent-hover)'
                              : 'var(--text-secondary)',
                          fontWeight: 700,
                          flexShrink: 0,
                        }}
                      >
                        {affinity.score} % · {affinity.label}
                      </span>
                    )}
                  </div>

                  <h3
                    style={{
                      margin: 0,
                      fontSize: '21px',
                      fontWeight: 700,
                      letterSpacing: '-0.02em',
                      lineHeight: 1.2,
                      color: 'var(--text-primary)',
                    }}
                  >
                    {mod.label}
                  </h3>

                  <p
                    style={{
                      margin: '2px 0 0',
                      fontSize: '13px',
                      lineHeight: 1.55,
                      color: 'var(--text-secondary)',
                      flex: 1,
                    }}
                  >
                    {profile.shortHistory}
                  </p>

                  {affinity && affinity.sharedKeywords.length > 0 && (
                    <div
                      style={{
                        fontSize: '11px',
                        lineHeight: 1.4,
                        color: 'var(--accent-hover)',
                      }}
                    >
                      Mots-clés communs :{' '}
                      {affinity.sharedKeywords.map(formatKeywordLabel).join(' · ')}
                    </div>
                  )}

                  {keywords.length > 0 && (
                    <div
                      style={{
                        fontSize: '11px',
                        lineHeight: 1.45,
                        color: 'var(--text-dim)',
                        paddingTop: '2px',
                      }}
                    >
                      {keywords.slice(0, 5).map(formatKeywordLabel).join(' · ')}
                    </div>
                  )}

                  {(() => {
                    const missingSpec = getMissingGraphicAnnexeSpec(mod.id);
                    if (!missingSpec) return null;
                    return (
                      <div
                        style={{
                          fontSize: '11px',
                          lineHeight: 1.4,
                          color: 'var(--semantic-orange)',
                          padding: '5px 8px',
                          borderRadius: '6px',
                          border: '1px dashed var(--semantic-orange)',
                          background: 'var(--bg-dark)',
                        }}
                        title={missingSpec.hint}
                      >
                        Annexe dessin manquante · {missingSpec.expectedDrawing}
                      </div>
                    );
                  })()}

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      paddingTop: '12px',
                      marginTop: '6px',
                      borderTop: '1px solid var(--border-subtle)',
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleInstallModule(mod.id)}
                      className={isInstalled ? 'sr-btn-secondary' : 'sr-btn-primary'}
                      style={{ height: '30px', fontSize: '12px', padding: '0 12px' }}
                      title={
                        isInstalled
                          ? 'Cliquer pour désinstaller de l’éditeur'
                          : 'Installer cet outil dans l’éditeur'
                      }
                    >
                      {isInstalled ? <Check size={13} /> : <Plus size={13} />}
                      <span>{isInstalled ? 'Installé' : 'Installer'}</span>
                    </button>

                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => setSelectedModuleId(mod.id)}
                        className="sr-btn-ghost"
                        style={{ height: '30px', fontSize: '12px' }}
                      >
                        Détails
                      </button>
                      <button
                        type="button"
                        onClick={() => onInsertToolIntoEditor(mod.id, sampleForGrid)}
                        className="sr-btn-secondary"
                        style={{ height: '30px', fontSize: '12px', padding: '0 10px' }}
                      >
                        <span>Insérer</span>
                        <ArrowRight size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
