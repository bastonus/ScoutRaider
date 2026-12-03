import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Download, Layers, Plus, SlidersHorizontal, Trash2, Type, X } from 'lucide-react';
import {
  CIRTH_FONT_CLASS_MAP,
  encodeCipherStack,
  encodeHybridSegments,
  getCipherNature,
  getDefaultOptionsForStackStep,
  getModuleSettingsSchema,
  getSemaphoreFontClass,
  getTengwarFontCssClass,
  MODULE_INFO_MAP,
  normalizeCipherStackOrdering,
  resolvePluginFontClass,
  type CipherStackStepInput,
  type EncodeOptions,
  type ImplementedModuleId,
  type ModuleSettingsValues,
} from '../../logic/ModuleEngine';
import type { CarnetViewMode } from '../../logic/carnetTypes';
import { CipherPickerSubmenu, SrModuleSettingsForm } from '../ui/ContextMenuLibrary';
import { ensureModuleInstalled, isCodeDrag, readDraggedCode } from '../../logic/codeDrag';

export function resolveCipherFontCls(
  modId: string,
  opts: EncodeOptions,
  inline = false,
): string {
  const monoCls = inline ? 'font-mono' : 'font-mono text-[14px]';
  const normalCls = 'font-ui-clean';
  if (modId === 'morse') {
    if (opts.morseMode === 'font') return 'font-morse';
    if (opts.cipherFont === 'sans') return 'font-ui-clean';
    if (opts.cipherFont === 'serif') return 'font-editorial';
    return inline ? 'font-mono' : 'font-mono text-[14.5px]';
  }
  if (modId === 'maritime') {
    return opts.maritimeMode === 'font' ? 'font-maritime' : monoCls;
  }
  if (modId === 'templier') {
    return opts.templierMode === 'font' ? 'font-templier' : monoCls;
  }
  if (modId === 'pigpen') {
    return opts.pigpenMode === 'font_masonic' ? 'font-pigpen-masonic' : monoCls;
  }
  if (modId === 'wizpen') {
    if (opts.wizpenMode === 'font') {
      return opts.wizpenSpacing === 'expanded' ? 'font-wizpen-expanded' : 'font-wizpen';
    }
    return monoCls;
  }
  if (modId === 'drapeaux') {
    if (opts.cipherFont === 'mono') return monoCls;
    if (opts.cipherFont === 'serif') return 'font-editorial';
    return normalCls;
  }
  if (modId === 'semaphore') {
    return (opts.semaphoreMode ?? 'svg') === 'font'
      ? getSemaphoreFontClass(opts.semaphoreBase ?? 'person', opts.semaphoreStyle ?? 'regular')
      : monoCls;
  }
  if (modId === 'dancing_men') {
    return (opts.dancingMenMode ?? 'svg') === 'font' ? 'font-dancing-men' : monoCls;
  }
  if (modId === 'dorabella') {
    return (opts.dorabellaMode ?? 'svg') === 'font' ? 'font-dorabella' : monoCls;
  }
  if (modId === 'dice_cipher') {
    return monoCls;
  }
  if (modId === 'fontana_cipher') {
    return monoCls;
  }
  if (modId === 'mandalorian_mandoa') {
    return (opts.mandalorianMode ?? 'svg') === 'font' ? 'font-mandalorian' : monoCls;
  }
  if (modId === 'hexahue') {
    return (opts.hexahueMode ?? 'svg') === 'font' ? 'font-hexahue' : monoCls;
  }
  if (modId === 'klingon_piqad') {
    if ((opts.klingonMode ?? 'svg') !== 'font') return monoCls;
    if (opts.klingonStyle === 'mandel') return 'font-klingon-mandel';
    if (opts.klingonStyle === 'vahbo') return 'font-klingon-vahbo';
    return 'font-klingon-hasta';
  }
  if (modId === 'aurebesh') {
    if ((opts.aurebeshMode ?? 'svg') !== 'font') return monoCls;
    return opts.aurebeshStyle === 'condensed' ? 'font-aurebesh-condensed' : 'font-aurebesh';
  }
  if (modId === 'star_wars_trade_code') {
    return (opts.tradeCodeMode ?? 'svg') === 'font' ? 'font-trade-code' : monoCls;
  }
  if (modId === 'gnommish') {
    return (opts.gnommishMode ?? 'svg') === 'font' ? 'font-gnommish' : monoCls;
  }
  if (modId === 'deadspace') {
    return (opts.deadspaceMode ?? 'svg') === 'font' ? 'font-deadspace' : monoCls;
  }
  if (modId === 'gerudo') {
    return (opts.gerudoMode ?? 'svg') === 'font' ? 'font-gerudo' : monoCls;
  }
  if (modId === 'sheikah_botw') {
    if ((opts.sheikahMode ?? 'svg') !== 'font') return monoCls;
    return opts.sheikahStyle === 'bold' ? 'font-sheikah-bold' : 'font-sheikah';
  }
  if (modId === 'hylian_botw') {
    return (opts.hylianBotwMode ?? 'svg') === 'font' ? 'font-hylian-botw' : monoCls;
  }
  if (modId === 'hylian_ss') {
    return (opts.hylianSsMode ?? 'svg') === 'font' ? 'font-hylian-ss' : monoCls;
  }
  if (modId === 'hylian_tp') {
    if ((opts.hylianTpMode ?? 'svg') !== 'font') return monoCls;
    if (opts.hylianTpStyle === 'gcn_bold') return 'font-hylian-tp-gcn-bold';
    if (opts.hylianTpStyle === 'wii_regular') return 'font-hylian-tp-wii';
    if (opts.hylianTpStyle === 'wii_bold') return 'font-hylian-tp-wii-bold';
    return 'font-hylian-tp-gcn';
  }
  if (modId === 'hylian_ww') {
    return (opts.hylianWwMode ?? 'svg') === 'font' ? 'font-hylian-ww' : monoCls;
  }
  if (modId === 'hylian_64') {
    return (opts.hylian64Mode ?? 'svg') === 'font' ? 'font-hylian-64' : monoCls;
  }
  if (modId === 'map_cipher') {
    return monoCls;
  }
  if (modId === 'codage_vertical') {
    if ((opts.verticalMode ?? 'svg') !== 'font') return monoCls;
    return opts.verticalStyle === 'droit' ? 'font-codage-vertical-droit' : 'font-codage-vertical';
  }
  if (modId === 'tengwar') {
    return getTengwarFontCssClass(opts.tengwarFont ?? 'svg') || monoCls;
  }
  if (modId === 'noir_parler') {
    return getTengwarFontCssClass(opts.tengwarFont ?? 'svg_ring') || monoCls;
  }
  if (modId === 'cirth') {
    return CIRTH_FONT_CLASS_MAP[opts.cirthFont ?? 'svg'] || monoCls;
  }
  if (modId === 'moon_runes') {
    const f = opts.moonRunesFont ?? 'babelstone_runic';
    return f === 'noto_runic'
      ? 'font-runes-noto'
      : f === 'system_mono'
        ? monoCls
        : 'font-runes-babelstone';
  }
  if (modId === 'runes_futhark') {
    const f = opts.runesFont ?? 'noto_runic';
    return f === 'babelstone_runic'
      ? 'font-runes-babelstone'
      : f === 'runic_alt'
        ? 'font-runes-alt'
        : f === 'system_mono'
          ? monoCls
          : 'font-runes-noto';
  }
  if (modId === 'ogham') {
    return opts.oghamFont === 'system_mono' ? monoCls : 'font-ogham';
  }
  if (modId === 'braille') {
    return opts.brailleFont === 'system_mono' ? monoCls : 'font-braille-symbols2';
  }
  if (modId === 'alphabet_grec') {
    if (opts.greekFont === 'serif') return 'font-editorial';
    if (opts.greekFont === 'mono') return monoCls;
    return 'font-ui-clean';
  }
  const pluginFontCls = resolvePluginFontClass(modId, opts);
  if (pluginFontCls && (!opts.cipherFont || opts.cipherFont === 'default')) {
    return pluginFontCls;
  }
  if (opts.cipherFont && opts.cipherFont !== 'default') {
    if (opts.cipherFont === 'mono') return monoCls;
    if (opts.cipherFont === 'sans') return 'font-ui-clean';
    if (opts.cipherFont === 'serif') return 'font-editorial';
  }
  return MODULE_INFO_MAP[modId]?.fontClass || normalCls;
}

export function RomanDigitText({ text, breakable = false }: { text: string; breakable?: boolean }) {
  if (!text.includes('\u2060')) {
    if (breakable && (text.length > 160 || text.includes('\n'))) {
      const lines = text.split('\n');
      return (
        <>
          {lines.map((line, lIdx) => {
            const tokens = line.split(/(\S+\s*)/g).filter(Boolean);
            return (
              <React.Fragment key={lIdx}>
                {tokens.map((tok, tIdx) => (
                  <span
                    key={`${lIdx}-${tIdx}`}
                    data-sr-page-subitem="true"
                    style={{ display: 'inline-block', whiteSpace: 'pre-wrap' }}
                  >
                    {tok}
                  </span>
                ))}
                {lIdx < lines.length - 1 && <br />}
              </React.Fragment>
            );
          })}
        </>
      );
    }
    return <>{text}</>;
  }
  const parts = text.split(/(\u2060[^\u200B]+\u200B)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('\u2060') && part.endsWith('\u200B')) {
          return (
            <span key={idx} className="sr-roman-digit">
              {part.slice(1, -1)}
            </span>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}

export interface CipherEncodedOutputProps {
  moduleId: string;
  complementModuleId?: string;
  cipherStack?: CipherStackStepInput[];
  clearText: string;
  encodeOpts: EncodeOptions & {
    decodeGuide?: 'none' | 'space' | 'underline' | 'dashed';
    showSvgLabels?: boolean;
  };
  effectiveView: Exclude<CarnetViewMode, 'raw'>;
  textAlign?: 'left' | 'center' | 'right';
  textColor?: string;
  emptyPlaceholder?: string;
  inline?: boolean;
}

export function CipherEncodedOutput({
  moduleId,
  complementModuleId,
  cipherStack,
  clearText,
  encodeOpts,
  effectiveView,
  textAlign = 'left',
  textColor = 'var(--text-primary)',
  emptyPlaceholder = 'Cliquer pour saisir un texte à chiffrer…',
  inline = false,
}: CipherEncodedOutputProps) {
  const effectiveStack = useMemo(
    () => (cipherStack && cipherStack.length > 1 ? normalizeCipherStackOrdering(cipherStack) : null),
    [cipherStack],
  );
  const needsVerticalWidth =
    moduleId === 'codage_vertical' ||
    complementModuleId === 'codage_vertical' ||
    Boolean(effectiveStack?.some((s) => s.moduleId === 'codage_vertical'));
  const wrapperRef = useRef<HTMLElement | null>(null);
  const assignWrapperRef = useCallback((el: HTMLElement | null) => {
    wrapperRef.current = el;
  }, []);
  const [measuredWidth, setMeasuredWidth] = useState<number | undefined>(undefined);

  useLayoutEffect(() => {
    if (!needsVerticalWidth || typeof window === 'undefined') {
      setMeasuredWidth(undefined);
      return;
    }
    const el = wrapperRef.current;
    if (!el) return;
    const host = inline
      ? (el.closest(
          '[data-block-content="true"], .scoutraider-prose, .sr-edit-result-preview',
        ) as HTMLElement | null) || el.parentElement
      : el;
    if (!host) return;

    const measure = () => {
      const cs = window.getComputedStyle(host);
      const pad =
        (parseFloat(cs.paddingLeft || '0') || 0) +
        (parseFloat(cs.paddingRight || '0') || 0);
      const w = Math.floor(host.clientWidth - pad);
      if (w > 40) {
        setMeasuredWidth((prev) => (prev !== undefined && Math.abs(prev - w) < 2 ? prev : w));
      }
    };
    measure();
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(host);
    }
    return () => ro?.disconnect();
  }, [needsVerticalWidth, inline, effectiveView]);

  const effectiveEncodeOpts = useMemo(
    () =>
      needsVerticalWidth && encodeOpts.verticalMaxWidthPx === undefined && measuredWidth
        ? { ...encodeOpts, verticalMaxWidthPx: measuredWidth }
        : encodeOpts,
    [needsVerticalWidth, encodeOpts, measuredWidth],
  );

  const stackResult = useMemo(() => {
    if (!effectiveStack || effectiveStack.length < 2) return null;
    const passThroughOpts: EncodeOptions = {};
    if (effectiveEncodeOpts.decodeGuide !== undefined) {
      passThroughOpts.decodeGuide = effectiveEncodeOpts.decodeGuide;
    }
    if (effectiveEncodeOpts.showSvgLabels !== undefined) {
      passThroughOpts.showSvgLabels = effectiveEncodeOpts.showSvgLabels;
    }
    if (effectiveEncodeOpts.verticalMaxWidthPx !== undefined) {
      passThroughOpts.verticalMaxWidthPx = effectiveEncodeOpts.verticalMaxWidthPx;
    }
    return encodeCipherStack(clearText, effectiveStack, passThroughOpts);
  }, [effectiveStack, clearText, effectiveEncodeOpts]);

  const directHybridResult = useMemo(
    () =>
      stackResult
        ? stackResult.hybrid
        : encodeHybridSegments(
            moduleId,
            complementModuleId || undefined,
            clearText,
            effectiveEncodeOpts,
          ),
    [stackResult, moduleId, complementModuleId, clearText, effectiveEncodeOpts],
  );

  const displayModuleId = stackResult ? stackResult.finalModuleId : moduleId;
  const displayEncodeOpts = stackResult ? stackResult.finalOptions : effectiveEncodeOpts;
  const hybridResult = directHybridResult;

  const decodeGuide = displayEncodeOpts.decodeGuide ?? 'none';
  const textGuideClass = decodeGuide !== 'none' ? ` sr-decode-${decodeGuide}` : '';
  const selfDecodeSvg =
    (displayModuleId === 'codage_vertical' && (displayEncodeOpts.verticalMode ?? 'svg') === 'svg') ||
    (displayModuleId === 'dice_cipher' && (displayEncodeOpts.diceRenderStyle ?? 'svg') === 'svg');
  const activeSvgGuide = decodeGuide !== 'none' && !selfDecodeSvg ? decodeGuide : 'none';
  const svgWrapClass =
    activeSvgGuide !== 'none' ? `sr-decode-svg-wrap-${activeSvgGuide}` : '';
  const svgCellClass =
    activeSvgGuide !== 'none' ? `sr-decode-svg-cell-${activeSvgGuide}` : '';
  const WrapperTag = inline ? 'span' : 'div';

  if (effectiveView === 'solution') {
    return (
      <WrapperTag
        ref={assignWrapperRef}
        className="font-ui-clean"
        style={{
          textAlign: inline ? undefined : textAlign,
          color: textColor,
          fontSize: inline ? 'inherit' : '15px',
          lineHeight: inline ? 'inherit' : 1.65,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
      >
        {clearText || (
          <span style={{ color: 'var(--text-dim)', fontStyle: 'italic' }}>
            {emptyPlaceholder}
          </span>
        )}
      </WrapperTag>
    );
  }

  if (!clearText.trim()) {
    return (
      <WrapperTag ref={assignWrapperRef} style={{ textAlign: inline ? undefined : textAlign, color: textColor }}>
        <span style={{ color: 'var(--text-dim)', fontSize: inline ? 'inherit' : '13px', fontStyle: 'italic' }}>
          {emptyPlaceholder}
        </span>
      </WrapperTag>
    );
  }

  if (hybridResult.hasSvg || hybridResult.isHybrid) {
    return (
      <WrapperTag
        ref={assignWrapperRef}
        className={svgWrapClass}
        style={{
          display: inline ? 'inline-flex' : 'flex',
          flexWrap: 'wrap',
          alignItems: activeSvgGuide !== 'none' ? 'flex-end' : 'center',
          verticalAlign: inline ? 'middle' : undefined,
          justifyContent: inline
            ? undefined
            : textAlign === 'center'
              ? 'center'
              : textAlign === 'right'
                ? 'flex-end'
                : 'flex-start',
          rowGap: activeSvgGuide !== 'none' ? '8px' : '4px',
          columnGap: activeSvgGuide !== 'none' ? '0px' : '4px',
          color: textColor,
        }}
      >
        {hybridResult.segments.map((seg, sIdx) => {
          const renderSpaceBreaks = (sp: string, keyPrefix: string) => {
            if (!sp) return null;
            if (!sp.includes('\n')) {
              return (
                <span
                  className={svgCellClass ? `${svgCellClass} sr-decode-svg-gap` : undefined}
                  style={svgCellClass ? undefined : { whiteSpace: 'pre' }}
                >
                  {sp}
                </span>
              );
            }
            const parts = sp.split('\n');
            return (
              <>
                {parts.map((part, pIdx) => (
                  <React.Fragment key={`${keyPrefix}-${pIdx}`}>
                    {part && (
                      <span
                        className={svgCellClass ? `${svgCellClass} sr-decode-svg-gap` : undefined}
                        style={svgCellClass ? undefined : { whiteSpace: 'pre' }}
                      >
                        {part}
                      </span>
                    )}
                    {pIdx < parts.length - 1 && (
                      <span className="sr-decode-row-break" aria-hidden="true" />
                    )}
                  </React.Fragment>
                ))}
              </>
            );
          };

          if (seg.kind === 'space') {
            return (
              <React.Fragment key={sIdx}>
                {renderSpaceBreaks(seg.leadingSpace, `sp-${sIdx}`)}
              </React.Fragment>
            );
          }
          if (seg.svgItems && seg.svgItems.length > 0) {
            return (
              <React.Fragment key={sIdx}>
                {renderSpaceBreaks(seg.leadingSpace, `lead-${sIdx}`)}
                {seg.svgItems.map((itemSvg, gIdx) => (
                  <span
                    key={`${sIdx}-g-${gIdx}`}
                    className={
                      svgCellClass
                        ? `${svgCellClass} max-w-full`
                        : 'inline-flex items-center align-middle max-w-full'
                    }
                    style={svgCellClass ? undefined : { marginRight: '6px', marginBottom: '4px' }}
                    dangerouslySetInnerHTML={{ __html: itemSvg }}
                  />
                ))}
                {renderSpaceBreaks(seg.trailingSpace, `trail-${sIdx}`)}
              </React.Fragment>
            );
          }
          if (seg.svg) {
            return (
              <React.Fragment key={sIdx}>
                {renderSpaceBreaks(seg.leadingSpace, `lead-${sIdx}`)}
                <span
                  className={
                    svgCellClass
                      ? `${svgCellClass} max-w-full [&>svg]:max-w-full [&>svg]:h-auto`
                      : 'inline-flex items-center align-middle max-w-full [&>svg]:max-w-full [&>svg]:h-auto'
                  }
                  dangerouslySetInnerHTML={{ __html: seg.svg }}
                />
                {renderSpaceBreaks(seg.trailingSpace, `trail-${sIdx}`)}
              </React.Fragment>
            );
          }
          return (
            <React.Fragment key={sIdx}>
              {renderSpaceBreaks(seg.leadingSpace, `lead-${sIdx}`)}
              <span
                data-cipher={seg.moduleId}
                className={`${resolveCipherFontCls(seg.moduleId, displayEncodeOpts, inline)}${svgCellClass ? ` ${svgCellClass}` : textGuideClass}`}
                style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
              >
                <RomanDigitText text={seg.text} />
              </span>
              {renderSpaceBreaks(seg.trailingSpace, `trail-${sIdx}`)}
            </React.Fragment>
          );
        })}
      </WrapperTag>
    );
  }

  return (
    <WrapperTag
      ref={assignWrapperRef}
      data-cipher={displayModuleId}
      className={`${resolveCipherFontCls(displayModuleId, displayEncodeOpts, inline)}${textGuideClass}`}
      style={{
        display: inline ? 'inline-block' : undefined,
        maxWidth: inline ? '100%' : undefined,
        verticalAlign: inline ? 'baseline' : undefined,
        overflowWrap: inline ? 'anywhere' : undefined,
        textAlign: inline ? undefined : textAlign,
        color: textColor,
        fontSize: inline ? undefined : '15px',
        lineHeight: inline || textGuideClass ? undefined : 1.65,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
      }}
    >
      <RomanDigitText text={hybridResult.textOutput} breakable={true} />
    </WrapperTag>
  );
}

function buildStepSettingsValues(
  step: CipherStackStepInput,
  fallbackValues: ModuleSettingsValues,
  isSingleStep: boolean,
): ModuleSettingsValues {
  if (isSingleStep) return fallbackValues;
  const schema = getModuleSettingsSchema(step.moduleId);
  const defaults = getDefaultOptionsForStackStep(step.moduleId);
  const merged: ModuleSettingsValues = {};
  for (const field of schema) {
    const raw = step.options?.[field.key] ?? (defaults as Record<string, unknown>)[field.key];
    if (typeof raw === 'string' || typeof raw === 'number' || typeof raw === 'boolean') {
      merged[field.key] = raw;
    } else {
      merged[field.key] = field.defaultValue;
    }
  }
  return merged;
}

interface UnifiedCipherPanelProps {
  moduleId: ImplementedModuleId;
  complementModuleId?: string;
  cipherStack?: CipherStackStepInput[];
  installedModuleIds?: ImplementedModuleId[];
  clearText: string;
  encodeOpts: EncodeOptions & {
    decodeGuide?: 'none' | 'space' | 'underline' | 'dashed';
    showSvgLabels?: boolean;
  };
  settingsValues: ModuleSettingsValues;
  effectiveView: Exclude<CarnetViewMode, 'raw'>;
  textAlign?: 'left' | 'center' | 'right';
  textColor?: string;
  defaultParamsOpen?: boolean;
  onChangeSetting: (key: string, value: string | number | boolean) => void;
  onChangeSettingBatch?: (patch: Record<string, string | number | boolean>) => void;
  onAddStackStep?: (moduleId: ImplementedModuleId) => void;
  onUpdateStackStep?: (index: number, patch: Record<string, string | number | boolean>) => void;
  onRemoveStackStep?: (index: number) => void;
  onOpenMenu?: (pos: { x: number; y: number }) => void;
  onConvertToPlain?: () => void;
  onDownloadSvg?: () => void;
  onDelete?: () => void;
  onDone?: () => void;
  compact?: boolean;
  hidePreview?: boolean;
}

export function UnifiedCipherPanel({
  moduleId,
  complementModuleId,
  cipherStack,
  installedModuleIds,
  clearText,
  encodeOpts,
  settingsValues,
  effectiveView,
  textAlign = 'left',
  textColor = 'var(--text-primary)',
  defaultParamsOpen = false,
  onChangeSetting,
  onChangeSettingBatch,
  onAddStackStep,
  onUpdateStackStep,
  onRemoveStackStep,
  onOpenMenu,
  onConvertToPlain,
  onDownloadSvg,
  onDelete,
  onDone,
  compact = false,
  hidePreview = false,
}: UnifiedCipherPanelProps) {
  const [paramsOpen, setParamsOpen] = useState(defaultParamsOpen);
  const [traceOpen, setTraceOpen] = useState(true);
  const [stackPickerOpen, setStackPickerOpen] = useState(false);
  const stackPickerWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!stackPickerOpen) return;
    const onDown = (e: MouseEvent) => {
      if (stackPickerWrapRef.current && !stackPickerWrapRef.current.contains(e.target as Node)) {
        setStackPickerOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setStackPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [stackPickerOpen]);

  const normalizedStack = useMemo<CipherStackStepInput[]>(() => {
    if (cipherStack && cipherStack.length > 0) {
      return normalizeCipherStackOrdering(cipherStack);
    }
    return [{ moduleId, options: encodeOpts }];
  }, [cipherStack, moduleId, encodeOpts]);

  const isStacked = normalizedStack.length > 1;
  const [selectedStepIdx, setSelectedStepIdx] = useState(() => Math.max(0, normalizedStack.length - 1));

  useEffect(() => {
    setSelectedStepIdx((prev) =>
      prev >= normalizedStack.length ? Math.max(0, normalizedStack.length - 1) : prev,
    );
  }, [normalizedStack.length]);

  const activeStepIdx = Math.min(selectedStepIdx, normalizedStack.length - 1);
  const inspectedStep = normalizedStack[activeStepIdx] ?? normalizedStack[0];
  const schema = useMemo(
    () => getModuleSettingsSchema(inspectedStep.moduleId),
    [inspectedStep.moduleId],
  );
  const inspectedSettingsValues = useMemo(
    () => buildStepSettingsValues(inspectedStep, settingsValues, !isStacked),
    [inspectedStep, settingsValues, isStacked],
  );

  const stackResult = useMemo(
    () =>
      encodeCipherStack(
        clearText,
        normalizedStack,
        !isStacked
          ? encodeOpts
          : {
              decodeGuide: encodeOpts.decodeGuide,
              showSvgLabels: encodeOpts.showSvgLabels,
            },
      ),
    [clearText, normalizedStack, isStacked, encodeOpts],
  );

  const finalStep = normalizedStack[normalizedStack.length - 1] ?? normalizedStack[0];
  const info = MODULE_INFO_MAP[finalStep.moduleId];
  const shortLabel = (info?.label || finalStep.moduleId).split(' (')[0];
  const inspectedShortLabel = (MODULE_INFO_MAP[inspectedStep.moduleId]?.label || inspectedStep.moduleId).split(' (')[0];

  const handlePanelMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (
      target.tagName === 'INPUT' ||
      target.tagName === 'SELECT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'OPTION' ||
      target.closest('button, a, [role="menu"]')
    ) {
      e.stopPropagation();
      return;
    }
    e.stopPropagation();
    e.currentTarget.focus();
  };

  const handleChainCodeDragOver = (e: React.DragEvent<HTMLElement>) => {
    if (!isCodeDrag(e.dataTransfer) || !onAddStackStep) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleChainCodeDrop = (e: React.DragEvent<HTMLElement>) => {
    if (!isCodeDrag(e.dataTransfer) || !onAddStackStep) return;
    e.preventDefault();
    e.stopPropagation();
    const payload = readDraggedCode(e.dataTransfer);
    if (!payload) return;
    ensureModuleInstalled(payload.moduleId);
    onAddStackStep(payload.moduleId);
  };

  return (
    <div
      tabIndex={-1}
      className="sr-edit-result-preview"
      style={{
        marginTop: compact ? 0 : '6px',
        padding: compact ? '8px 10px' : '8px 12px',
        outline: 'none',
      }}
      onMouseDown={handlePanelMouseDown}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Delete' && onDelete) {
          const target = e.target as HTMLElement | null;
          if (
            target &&
            (target.tagName === 'INPUT' ||
              target.tagName === 'TEXTAREA' ||
              target.tagName === 'SELECT' ||
              target.tagName === 'OPTION')
          ) {
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          onDelete();
        }
      }}
    >
      {/* Live encoded translation output */}
      {!hidePreview && (
        <div style={{ minHeight: '20px' }}>
          <CipherEncodedOutput
            moduleId={moduleId}
            complementModuleId={complementModuleId}
            cipherStack={isStacked ? normalizedStack : undefined}
            clearText={clearText}
            encodeOpts={encodeOpts}
            effectiveView={effectiveView}
            textAlign={textAlign}
            textColor={textColor}
            emptyPlaceholder="Saisir un texte ci-dessus…"
          />
        </div>
      )}

      {/* Pipeline chain bar & + Empiler */}
      {(onAddStackStep || isStacked) && (
        <div
          onDragOver={handleChainCodeDragOver}
          onDrop={handleChainCodeDrop}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '4px',
            marginTop: '8px',
            paddingTop: '6px',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <span
            style={{
              fontSize: '10.5px',
              fontWeight: 600,
              color: 'var(--text-dim)',
              marginRight: '2px',
            }}
          >
            En clair
          </span>
          {normalizedStack.map((st, idx) => {
            const stInfo = MODULE_INFO_MAP[st.moduleId];
            const stName = (stInfo?.label || st.moduleId).split(' (')[0];
            const stNature = getCipherNature(st.moduleId, st.options);
            const isSelected = idx === activeStepIdx;
            return (
              <React.Fragment key={`${st.moduleId}-${idx}`}>
                <span style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>→</span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '2px 6px',
                    borderRadius: '5px',
                    border: isSelected
                      ? '1px solid var(--accent-primary)'
                      : '1px solid var(--border-subtle)',
                    background: isSelected ? 'var(--accent-transparent)' : 'var(--bg-surface)',
                    fontSize: '11px',
                    lineHeight: 1.3,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStepIdx(idx);
                      setParamsOpen(true);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      color: isSelected ? 'var(--accent-hover)' : 'var(--text-primary)',
                      fontWeight: isSelected ? 600 : 500,
                      fontSize: '11px',
                    }}
                    title={`Étape ${idx + 1} (${stNature === 'graphic' ? 'Graphique' : 'Algorithmique'}) — cliquer pour régler`}
                  >
                    <span className="font-mono" style={{ opacity: 0.7 }}>{idx + 1}.</span>
                    <span>{stName}</span>
                    <span style={{ fontSize: '9.5px', color: 'var(--text-dim)', fontWeight: 400 }}>
                      · {stNature === 'graphic' ? 'Graphique' : 'Algo'}
                    </span>
                  </button>
                  {isStacked && onRemoveStackStep && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveStackStep(idx);
                      }}
                      title="Retirer cette étape"
                      aria-label={`Retirer ${stName}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'transparent',
                        border: 'none',
                        padding: 0,
                        marginLeft: '2px',
                        cursor: 'pointer',
                        color: 'var(--text-dim)',
                      }}
                    >
                      <X size={11} />
                    </button>
                  )}
                </span>
              </React.Fragment>
            );
          })}

          {onAddStackStep && (
            <div
              ref={stackPickerWrapRef}
              style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', marginLeft: '2px' }}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setStackPickerOpen((v) => !v);
                }}
                className="sr-btn-ghost"
                style={{
                  height: '22px',
                  padding: '0 6px',
                  fontSize: '11px',
                  color: stackPickerOpen ? 'var(--accent-hover)' : 'var(--text-secondary)',
                  background: stackPickerOpen ? 'var(--accent-transparent)' : undefined,
                  border: '1px dashed var(--border-strong)',
                }}
                title="Empiler un chiffrement supplémentaire (algorithmique avant un code graphique)"
              >
                <Plus size={11} />
                <span>Empiler</span>
              </button>
              {stackPickerOpen && (
                <CipherPickerSubmenu
                  placement="bottom-left"
                  installedModuleIds={installedModuleIds}
                  activeStack={normalizedStack}
                  onSelectCipher={(cId) => {
                    onAddStackStep(cId);
                    setStackPickerOpen(false);
                  }}
                />
              )}
            </div>
          )}

          {isStacked && (
            <button
              type="button"
              onClick={() => setTraceOpen((v) => !v)}
              className="sr-btn-ghost"
              style={{
                height: '22px',
                padding: '0 6px',
                fontSize: '10.5px',
                marginLeft: 'auto',
                color: traceOpen ? 'var(--accent-hover)' : 'var(--text-dim)',
              }}
              title="Afficher ou masquer toutes les étapes intermédiaires"
            >
              <Layers size={11} />
              <span>Étapes ({stackResult.trace.length})</span>
            </button>
          )}
        </div>
      )}

      {/* Detailed step-by-step transformation trace when stacked */}
      {isStacked && traceOpen && stackResult.trace.length > 0 && (
        <div
          style={{
            marginTop: '6px',
            padding: '6px 8px',
            borderRadius: '6px',
            background: 'var(--bg-dark)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: '8px',
              fontSize: '11px',
              color: 'var(--text-dim)',
            }}
          >
            <span style={{ fontWeight: 600, minWidth: '88px' }}>0 · En clair</span>
            <span
              className="font-mono"
              style={{ color: 'var(--text-secondary)', wordBreak: 'break-word' }}
            >
              {clearText || '—'}
            </span>
          </div>
          {stackResult.trace.map((tr) => {
            const isLast = tr.index === stackResult.trace.length - 1;
            const hasGraphicOut = isLast && stackResult.hybrid.hasSvg;
            return (
              <div
                key={`${tr.moduleId}-${tr.index}`}
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: '8px',
                  fontSize: '11px',
                  paddingTop: '3px',
                  borderTop: '1px dashed var(--border-subtle)',
                }}
              >
                <span
                  style={{
                    fontWeight: 600,
                    minWidth: '88px',
                    color: tr.index === activeStepIdx ? 'var(--accent-hover)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                  onClick={() => {
                    setSelectedStepIdx(tr.index);
                    setParamsOpen(true);
                  }}
                >
                  {tr.index + 1} · {tr.label}
                  <span style={{ fontWeight: 400, color: 'var(--text-dim)' }}>
                    {' '}({tr.nature === 'graphic' ? 'Graphique' : 'Algo'})
                  </span>
                </span>
                <span
                  className="font-mono"
                  style={{
                    color: 'var(--text-primary)',
                    wordBreak: 'break-word',
                    flex: 1,
                  }}
                >
                  {hasGraphicOut
                    ? `Rendu graphique final appliqué sur « ${tr.input || '—'} »`
                    : tr.outputText || '—'}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Unified minimal action bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '6px',
          marginTop: '8px',
          paddingTop: '6px',
          borderTop: '1px solid var(--border-subtle)',
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
          {onOpenMenu ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const rect = e.currentTarget.getBoundingClientRect();
                onOpenMenu({ x: rect.left, y: rect.bottom + 4 });
              }}
              className="sr-cipher-tag-label"
              title={`Changer de code ou ouvrir les options · ${shortLabel}`}
            >
              {isStacked ? `${normalizedStack.length} couches · ${shortLabel}` : shortLabel}
            </button>
          ) : (
            <span className="sr-cipher-tag-label" style={{ cursor: 'default' }}>
              {isStacked ? `${normalizedStack.length} couches · ${shortLabel}` : shortLabel}
            </span>
          )}

          {schema.length > 0 && (
            <button
              type="button"
              aria-expanded={paramsOpen}
              onClick={() => setParamsOpen((v) => !v)}
              className="sr-btn-ghost"
              style={{
                height: '22px',
                padding: '0 6px',
                fontSize: '11px',
                color: paramsOpen ? 'var(--accent-hover)' : 'var(--text-secondary)',
                background: paramsOpen ? 'var(--accent-transparent)' : undefined,
              }}
            >
              <SlidersHorizontal size={11.5} />
              <span>{isStacked ? `Paramètres (${inspectedShortLabel})` : 'Paramètres'}</span>
              <ChevronDown
                size={11.5}
                style={{
                  transform: paramsOpen ? 'rotate(0deg)' : 'rotate(-90deg)',
                  transition: 'transform 120ms ease',
                }}
              />
            </button>
          )}
        </div>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          {onConvertToPlain && (
            <button
              type="button"
              onClick={onConvertToPlain}
              className="sr-btn-ghost"
              style={{ height: '22px', padding: '0 6px', fontSize: '11px', color: 'var(--text-secondary)' }}
              title="Revenir en texte normal"
            >
              <Type size={11.5} />
              <span>Texte normal</span>
            </button>
          )}
          {onDownloadSvg && (
            <button
              type="button"
              onClick={onDownloadSvg}
              className="sr-btn-ghost"
              style={{
                height: '22px',
                padding: '0 7px',
                fontSize: '11px',
                fontWeight: 500,
                color: 'var(--text-primary)',
                border: '1px solid var(--border-subtle)',
              }}
              title="Télécharger / Exporter (PNG, SVG, fond, proportions…)"
              aria-label="Télécharger / Exporter"
            >
              <Download size={11.5} strokeWidth={1.7} />
              <span>Télécharger</span>
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="sr-role-iconbtn"
              style={{ width: '22px', height: '22px', color: 'var(--semantic-danger, #dc2626)' }}
              title="Supprimer cette cellule (Suppr)"
              aria-label="Supprimer cette cellule"
            >
              <Trash2 size={12.5} strokeWidth={1.5} />
            </button>
          )}
          {onDone && (
            <button
              type="button"
              onClick={onDone}
              className="sr-btn-ghost"
              style={{ height: '22px', padding: '0 7px', fontSize: '11px', fontWeight: 600 }}
            >
              OK
            </button>
          )}
        </div>
      </div>

      {/* Unified inline parameters */}
      {paramsOpen && schema.length > 0 && (
        <div
          style={{
            marginTop: '8px',
            paddingTop: '8px',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <SrModuleSettingsForm
            schema={schema}
            values={inspectedSettingsValues}
            onChange={(key, val) => {
              if (isStacked && onUpdateStackStep) {
                onUpdateStackStep(activeStepIdx, { [key]: val });
              } else {
                onChangeSetting(key, val);
              }
            }}
            onBatchChange={(patch) => {
              if (isStacked && onUpdateStackStep) {
                onUpdateStackStep(activeStepIdx, patch);
              } else {
                onChangeSettingBatch?.(patch);
              }
            }}
            compact
            layout="inline"
          />
        </div>
      )}
    </div>
  );
}
