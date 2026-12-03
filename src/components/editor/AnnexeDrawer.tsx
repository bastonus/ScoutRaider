import { useMemo, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { Plus, RotateCcw, Search, Sparkles, X } from 'lucide-react';
import { DEFAULT_BEALE_TEXT } from '../../modules/beale';
import {
  ANNEXE_ELIGIBLE_MODULES,
  DEFAULT_DOCUMENT_ACCENT_COLOR,
  getModuleAnnexeDefinition,
  getModuleAnnexePolicy,
  type AnnexeConfigInput,
  type DocumentAnnexeColorPrefs,
} from '../../logic/annexeRegistry';
import type { CarnetBlock } from '../../logic/carnetTypes';
import type { EncodeOptions, ImplementedModuleId } from '../../logic/ModuleEngine';
import {
  ANNEXE_ACCENT_SWATCHES,
  AnnexeSettingsPanel,
  BealeBookTextControl,
  SrMenuDivider,
  SrMenuShell,
  SrToggleSwitch,
} from '../ui/ContextMenuLibrary';

type InlineTextEditState = {
  key: string;
  value: string;
  rect: { left: number; top: number; width: number; height: number };
};

type SvgElementPopoverState = {
  kind: 'accent' | 'skeleton' | 'dot' | 'color' | 'beale_text';
  colorKey?: string;
  x: number;
  y: number;
};

export function ModuleAnnexeBody({
  moduleId,
  moduleOptions,
  isUsedInCarnet = true,
  annexeConfig,
  docColorPrefs,
  onChangeConfig,
  onApplyColorToAll,
  onCloseAnnexe,
  insideBlock = false,
  readOnly = false,
}: {
  moduleId: string;
  moduleOptions?: EncodeOptions;
  isUsedInCarnet?: boolean;
  annexeConfig?: AnnexeConfigInput;
  docColorPrefs?: DocumentAnnexeColorPrefs;
  onChangeConfig?: (patch: AnnexeConfigInput) => void;
  onApplyColorToAll?: (color: string) => void;
  onCloseAnnexe?: () => void;
  insideBlock?: boolean;
  readOnly?: boolean;
}) {
  const [localConfig, setLocalConfig] = useState<AnnexeConfigInput>({});
  const [inlineHeaderEdit, setInlineHeaderEdit] = useState<'title' | 'subtitle' | 'explanation' | null>(null);
  const [headerDraft, setHeaderDraft] = useState('');
  const [svgTextEdit, setSvgTextEdit] = useState<InlineTextEditState | null>(null);
  const [elementPopover, setElementPopover] = useState<SvgElementPopoverState | null>(null);
  const [standaloneMenuPos, setStandaloneMenuPos] = useState<{ x: number; y: number } | null>(null);

  const effectiveConfig: AnnexeConfigInput = useMemo(
    () => ({
      ...localConfig,
      ...(annexeConfig || {}),
      customLabels: {
        ...(localConfig.customLabels || {}),
        ...(annexeConfig?.customLabels || {}),
      },
      customColors: {
        ...(localConfig.customColors || {}),
        ...(annexeConfig?.customColors || {}),
      },
    }),
    [localConfig, annexeConfig],
  );

  const updateConfig = (patch: AnnexeConfigInput) => {
    if (onChangeConfig) {
      onChangeConfig(patch);
    } else {
      setLocalConfig((prev) => ({
        ...prev,
        ...patch,
        customLabels:
          patch.customLabels !== undefined
            ? patch.customLabels
            : prev.customLabels,
        customColors:
          patch.customColors !== undefined
            ? patch.customColors
            : prev.customColors,
      }));
    }
  };

  const def = useMemo(
    () => getModuleAnnexeDefinition(moduleId, moduleOptions, effectiveConfig, docColorPrefs),
    [moduleId, moduleOptions, effectiveConfig, docColorPrefs],
  );
  if (!def) return null;

  const activeAccentColor =
    effectiveConfig.accentColor ?? def.defaultAccentColor ?? '#c8102e';
  const activeDotRadius = effectiveConfig.dotRadius ?? def.defaultDotRadius ?? 3.4;
  const activeStrokeWidth = effectiveConfig.strokeWidth ?? def.defaultStrokeWidth ?? 2.6;
  const activeSkeletonWidth = effectiveConfig.skeletonWidth ?? def.defaultSkeletonWidth ?? 1.85;
  const activeSkeletonOpacity = effectiveConfig.skeletonOpacity ?? def.defaultSkeletonOpacity ?? 0.58;
  const customLabels = effectiveConfig.customLabels || {};
  const customColors = effectiveConfig.customColors || {};

  const setCustomColor = (key: string, val?: string) => {
    const next = { ...customColors };
    if (!val) {
      delete next[key];
    } else {
      next[key] = val;
    }
    updateConfig({ customColors: next });
  };

  const setCustomLabel = (key: string, val: string) => {
    const trimmed = val.trim();
    const next = { ...customLabels };
    if (trimmed === '') {
      delete next[key];
    } else {
      next[key] = trimmed;
    }
    updateConfig({ customLabels: next });
  };

  const commitHeaderEdit = () => {
    if (!inlineHeaderEdit) return;
    setCustomLabel(inlineHeaderEdit, headerDraft);
    setInlineHeaderEdit(null);
  };

  const commitSvgTextEdit = () => {
    if (!svgTextEdit) return;
    setCustomLabel(svgTextEdit.key, svgTextEdit.value);
    setSvgTextEdit(null);
  };

  const handleDiagramClick = (e: MouseEvent<HTMLDivElement>) => {
    const target = e.target as Element | null;
    if (!target) return;
    const roleEl = target.closest('[data-annexe-role]');
    if (!roleEl) return;

    const role = roleEl.getAttribute('data-annexe-role');
    if (role === 'text') {
      const key = roleEl.getAttribute('data-annexe-key');
      if (!key) return;
      e.stopPropagation();
      setElementPopover(null);
      const rect = roleEl.getBoundingClientRect();
      const fieldMeta = def.editableFields?.find((f) => f.key === key);
      const currentVal =
        customLabels[key] ??
        fieldMeta?.defaultValue ??
        roleEl.textContent?.trim() ??
        key;
      setSvgTextEdit({
        key,
        value: currentVal,
        rect: {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        },
      });
      return;
    }

    if (role === 'color') {
      const colorKey = roleEl.getAttribute('data-annexe-color-key');
      if (!colorKey) return;
      e.stopPropagation();
      setSvgTextEdit(null);
      setStandaloneMenuPos(null);
      setElementPopover({
        kind: 'color',
        colorKey,
        x: e.clientX,
        y: e.clientY,
      });
      return;
    }

    if (role === 'accent' || role === 'skeleton' || role === 'dot') {
      e.stopPropagation();
      setSvgTextEdit(null);
      setStandaloneMenuPos(null);
      setElementPopover({
        kind: role,
        x: e.clientX,
        y: e.clientY,
      });
    }
  };

  return (
    <div
      className="sr-annexe-body"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        padding: insideBlock ? '12px 0' : '8px 0',
        background: 'transparent',
      }}
      onContextMenu={
        insideBlock || readOnly
          ? undefined
          : (e) => {
              e.preventDefault();
              e.stopPropagation();
              setElementPopover(null);
              setStandaloneMenuPos({ x: e.clientX, y: e.clientY });
            }
      }
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '12px',
          paddingBottom: '2px',
        }}
      >
        <div style={{ minWidth: 0, flex: '1 1 220px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '10px' }}>
            {!readOnly && inlineHeaderEdit === 'title' ? (
              <input
                type="text"
                autoFocus
                className="sr-input"
                style={{
                  height: '30px',
                  fontSize: '17px',
                  fontWeight: 700,
                  padding: '0 8px',
                  minWidth: '240px',
                }}
                value={headerDraft}
                onChange={(e) => setHeaderDraft(e.target.value)}
                onBlur={commitHeaderEdit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitHeaderEdit();
                  if (e.key === 'Escape') setInlineHeaderEdit(null);
                }}
              />
            ) : (
              <h3
                title={readOnly ? undefined : 'Cliquer pour modifier le titre'}
                onClick={
                  readOnly
                    ? undefined
                    : (e) => {
                        e.stopPropagation();
                        setHeaderDraft(customLabels.title ?? def.title);
                        setInlineHeaderEdit('title');
                      }
                }
                style={{
                  margin: 0,
                  fontSize: '17px',
                  fontWeight: 700,
                  letterSpacing: '-0.015em',
                  color: 'var(--text-primary)',
                  lineHeight: 1.3,
                  cursor: readOnly ? 'default' : 'text',
                }}
              >
                {def.title}
              </h3>
            )}
            {!isUsedInCarnet && (
              <span
                style={{
                  fontSize: '11.5px',
                  fontWeight: 500,
                  color: 'var(--semantic-orange)',
                }}
              >
                (Non utilisé dans ce carnet)
              </span>
            )}
          </div>

          {!readOnly && inlineHeaderEdit === 'subtitle' ? (
            <input
              type="text"
              autoFocus
              className="sr-input"
              style={{
                marginTop: '6px',
                height: '26px',
                fontSize: '12px',
                padding: '0 8px',
                width: '100%',
              }}
              value={headerDraft}
              onChange={(e) => setHeaderDraft(e.target.value)}
              onBlur={commitHeaderEdit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitHeaderEdit();
                if (e.key === 'Escape') setInlineHeaderEdit(null);
              }}
            />
          ) : (
            <p
              title={readOnly ? undefined : 'Cliquer pour modifier le sous-titre'}
              onClick={
                readOnly
                  ? undefined
                  : (e) => {
                      e.stopPropagation();
                      setHeaderDraft(customLabels.subtitle ?? def.subtitle);
                      setInlineHeaderEdit('subtitle');
                    }
              }
              style={{
                margin: '4px 0 0',
                fontSize: '12.5px',
                lineHeight: 1.45,
                color: 'var(--text-secondary)',
                cursor: readOnly ? 'default' : 'text',
              }}
            >
              {def.subtitle}
            </p>
          )}
        </div>

        {onCloseAnnexe && (
          <div data-no-export="true" style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCloseAnnexe();
              }}
              className="btn-icon"
              style={{ width: '26px', height: '26px', color: 'var(--text-dim)' }}
              title="Fermer cette annexe"
              aria-label={`Fermer l’annexe ${def.title}`}
            >
              <X size={14} strokeWidth={1.65} />
            </button>
          </div>
        )}
      </div>

      {def.explanation &&
        (!readOnly && inlineHeaderEdit === 'explanation' ? (
          <textarea
            rows={2}
            autoFocus
            className="sr-input"
            style={{ fontSize: '12px', padding: '6px 10px', width: '100%', lineHeight: 1.5 }}
            value={headerDraft}
            onChange={(e) => setHeaderDraft(e.target.value)}
            onBlur={commitHeaderEdit}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                commitHeaderEdit();
              }
              if (e.key === 'Escape') setInlineHeaderEdit(null);
            }}
          />
        ) : (
          <p
            title={readOnly ? undefined : 'Cliquer pour modifier ce texte'}
            onClick={
              readOnly
                ? undefined
                : (e) => {
                    e.stopPropagation();
                    setHeaderDraft(customLabels.explanation ?? def.explanation ?? '');
                    setInlineHeaderEdit('explanation');
                  }
            }
            style={{
              margin: 0,
              fontSize: '12.5px',
              lineHeight: 1.55,
              color: 'var(--text-secondary)',
              cursor: readOnly ? 'default' : 'text',
            }}
          >
            <strong style={{ color: 'var(--text-primary)', fontWeight: 600 }}>Comment ça marche :</strong>{' '}
            {def.explanation}
          </p>
        ))}

      {def.diagramSvgs && def.diagramSvgs.length > 0 && (
        <div
          className="sr-annexe-diagram-grid"
          style={{ color: 'var(--text-primary)' }}
          onClick={readOnly ? undefined : handleDiagramClick}
        >
          {def.diagramSvgs.map((fig) => (
            <div
              key={fig.id}
              className="sr-annexe-diagram-card"
              style={{ color: 'var(--text-primary)' }}
              dangerouslySetInnerHTML={{ __html: fig.svg }}
            />
          ))}
        </div>
      )}

      {def.diagramSvg && (
        <div
          className="sr-annexe-diagram"
          style={{ color: 'var(--text-primary)' }}
          onClick={readOnly ? undefined : handleDiagramClick}
          dangerouslySetInnerHTML={{ __html: def.diagramSvg }}
        />
      )}

      {def.svgItems && def.svgItems.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '14px 16px',
            alignItems: 'flex-end',
          }}
        >
          {def.svgItems.map((item) => (
            <div
              key={item.key}
              style={{
                display: 'inline-flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '5px',
                minWidth: '38px',
              }}
            >
              <div
                className="sr-annexe-svg-tile"
                style={{ color: 'var(--text-primary)' }}
                dangerouslySetInnerHTML={{ __html: item.svg }}
              />
              <span
                className="font-mono"
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  lineHeight: 1.2,
                }}
              >
                {item.key}
              </span>
            </div>
          ))}
        </div>
      )}

      {def.svgHtml && (
        <div
          className="sr-annexe-diagram"
          style={{ color: 'var(--text-primary)' }}
          dangerouslySetInnerHTML={{ __html: def.svgHtml }}
        />
      )}

      {def.gridRows && def.gridRows.length > 0 && (() => {
        const colCount = def.gridRows[0].length;
        const isWideCross = colCount > 10;
        const isCross = Boolean(def.crossTable);

        return (
          <div
            className={`${def.valueClass || 'font-mono'} tabular-nums`}
            style={{
              width: isWideCross ? '100%' : 'fit-content',
              maxWidth: '100%',
              display: isWideCross ? 'grid' : 'inline-grid',
              gridTemplateColumns: isWideCross
                ? `minmax(32px, 1.8fr) repeat(${colCount - 1}, minmax(0, 1fr))`
                : `repeat(${colCount}, minmax(26px, 34px))`,
              gap: '1px 0',
              fontSize: isWideCross ? 'clamp(8.5px, 1.3vw, 11px)' : '11.5px',
              lineHeight: 1.5,
            }}
          >
            {def.gridRows.map((row, rIdx) =>
              row.map((cell, cIdx) => {
                const isCorner = rIdx === 0 && cIdx === 0;
                const isTopHeader = rIdx === 0 && cIdx > 0;
                const isLeftHeader = cIdx === 0 && rIdx > 0;
                const isOddBody = rIdx % 2 === 1;

                let background = 'transparent';
                let color = 'var(--text-primary)';
                let fontWeight = 400;

                if (isCross) {
                  const hasAccent = activeAccentColor !== 'currentColor';
                  if (isCorner) {
                    background = 'var(--surface-tint)';
                    color = 'var(--text-dim)';
                    fontWeight = 600;
                  } else if (isTopHeader) {
                    background = hasAccent
                      ? `color-mix(in srgb, ${activeAccentColor} 18%, transparent)`
                      : 'var(--surface-tint)';
                    color = hasAccent ? activeAccentColor : 'var(--text-primary)';
                    fontWeight = 700;
                  } else if (isLeftHeader) {
                    background = hasAccent
                      ? `color-mix(in srgb, ${activeAccentColor} 10%, transparent)`
                      : 'var(--bg-hover)';
                    color = hasAccent ? activeAccentColor : 'var(--text-secondary)';
                    fontWeight = 700;
                  } else {
                    background = isOddBody
                      ? hasAccent
                        ? `color-mix(in srgb, ${activeAccentColor} 5%, transparent)`
                        : 'var(--surface-tint)'
                      : 'rgba(148, 163, 184, 0.08)';
                  }
                } else if (isCorner || isTopHeader || isLeftHeader) {
                  color = 'var(--text-dim)';
                  fontWeight = 600;
                }

                return (
                  <span
                    key={`${rIdx}-${cIdx}`}
                    style={{
                      minWidth: 0,
                      textAlign: 'center',
                      padding: isWideCross ? '1px 0' : '2px 4px',
                      fontWeight,
                      color,
                      background,
                      whiteSpace: isWideCross ? 'normal' : 'nowrap',
                    }}
                  >
                    {cell}
                  </span>
                );
              }),
            )}
          </div>
        );
      })()}

      {def.moduleId === 'beale_cipher' ? (
        <div
          onClick={
            readOnly
              ? undefined
              : (e) => {
                  e.stopPropagation();
                  setSvgTextEdit(null);
                  setStandaloneMenuPos(null);
                  setElementPopover({
                    kind: 'beale_text',
                    x: e.clientX,
                    y: e.clientY,
                  });
                }
          }
          title={readOnly ? undefined : 'Cliquer pour modifier le texte de base et ses paramètres'}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            columnGap: '12px',
            rowGap: '6px',
            alignItems: 'baseline',
            padding: 0,
            margin: 0,
            border: 'none',
            background: 'transparent',
            cursor: readOnly ? 'default' : 'pointer',
          }}
        >
          {(def.pairs || []).map((p, idx) => (
            <span
              key={`${p.key}-${idx}`}
              style={{
                display: 'inline-flex',
                alignItems: 'baseline',
                gap: '4px',
                fontSize: '13.5px',
                lineHeight: 1.5,
              }}
            >
              <span
                className="font-mono"
                style={{
                  fontWeight: 600,
                  fontSize: '11px',
                  color:
                    activeAccentColor !== 'currentColor'
                      ? activeAccentColor
                      : 'var(--text-dim)',
                }}
              >
                {p.key}
              </span>
              <span style={{ color: 'var(--text-primary)' }}>
                <strong style={{ fontWeight: 700 }}>{p.value.slice(0, 1)}</strong>
                {p.value.slice(1)}
              </span>
            </span>
          ))}
        </div>
      ) : (
        def.pairs && def.pairs.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            columnGap: '18px',
            rowGap: '10px',
            alignItems: 'baseline',
          }}
        >
          {def.pairs.map((p, idx) => (
            <span
              key={`${p.key}-${idx}`}
              style={{
                display: 'inline-flex',
                alignItems: 'baseline',
                gap: '6px',
                fontSize: '12.5px',
              }}
            >
              <span
                className="font-mono"
                style={{
                  fontWeight: 600,
                  fontSize: '11.5px',
                  color:
                    activeAccentColor !== 'currentColor'
                      ? activeAccentColor
                      : 'var(--text-dim)',
                }}
              >
                {p.key}
              </span>
              <span
                className={
                  p.valueClass
                    ? `sr-annexe-glyph ${p.valueClass}`
                    : def.valueClass || 'font-mono'
                }
                style={{ color: 'var(--text-primary)' }}
              >
                {p.value}
              </span>
            </span>
          ))}
        </div>
        )
      )}

      {def.extraGroups &&
        def.extraGroups.map((grp) => (
          <div
            key={grp.label}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              paddingTop: '4px',
            }}
          >
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
              {grp.label}
            </span>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                columnGap: '18px',
                rowGap: '8px',
                alignItems: 'baseline',
              }}
            >
              {grp.pairs.map((p) => (
                <span
                  key={p.key}
                  style={{ display: 'inline-flex', alignItems: 'baseline', gap: '6px' }}
                >
                  <span
                    className="font-mono"
                    style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-dim)' }}
                  >
                    {p.key}
                  </span>
                  <span
                    className={
                      p.valueClass
                        ? `sr-annexe-glyph ${p.valueClass}`
                        : def.valueClass || 'font-mono'
                    }
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {p.value}
                  </span>
                </span>
              ))}
            </div>
          </div>
        ))}

      {((def.digitsSvgItems && def.digitsSvgItems.length > 0) ||
        (def.digitsPairs && def.digitsPairs.length > 0)) && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '12px 14px',
            paddingTop: '4px',
          }}
        >
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-dim)' }}>
            Chiffres compatibles (0–9) :
          </span>
          {def.digitsSvgItems &&
            def.digitsSvgItems.map((item) => (
              <div
                key={item.key}
                style={{
                  display: 'inline-flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '2px',
                }}
              >
                <div
                  className="sr-annexe-svg-tile"
                  style={{ color: 'var(--text-primary)' }}
                  dangerouslySetInnerHTML={{ __html: item.svg }}
                />
                <span
                  className="font-mono"
                  style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-dim)' }}
                >
                  {item.key}
                </span>
              </div>
            ))}
          {def.digitsPairs &&
            def.digitsPairs.map((d) => (
              <span
                key={d.key}
                style={{
                  display: 'inline-flex',
                  alignItems: 'baseline',
                  gap: '4px',
                  fontSize: '12px',
                }}
              >
                {d.value !== d.key || d.valueClass ? (
                  <>
                    <span
                      className="font-mono"
                      style={{ fontSize: '10.5px', fontWeight: 600, color: 'var(--text-dim)' }}
                    >
                      {d.key}
                    </span>
                    <span
                      className={
                        d.valueClass
                          ? `sr-annexe-glyph ${d.valueClass}`
                          : def.valueClass || 'font-mono'
                      }
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {d.value}
                    </span>
                  </>
                ) : (
                  <span className={def.valueClass || 'font-mono'} style={{ color: 'var(--text-primary)' }}>
                    {d.value}
                  </span>
                )}
              </span>
            ))}
        </div>
      )}

      {def.notes &&
        def.notes.map((note, idx) => (
          <p key={idx} style={{ margin: 0, fontSize: '11.5px', color: 'var(--text-secondary)' }}>
            {note}
          </p>
        ))}

      {/* Édition directe d'un texte cliqué dans le SVG */}
      {svgTextEdit && typeof document !== 'undefined' && createPortal(
        <input
          type="text"
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          value={svgTextEdit.value}
          onChange={(e) => setSvgTextEdit((prev) => (prev ? { ...prev, value: e.target.value } : null))}
          onBlur={commitSvgTextEdit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitSvgTextEdit();
            if (e.key === 'Escape') setSvgTextEdit(null);
          }}
          className="sr-input"
          style={{
            position: 'fixed',
            left: `${Math.max(8, svgTextEdit.rect.left - 12)}px`,
            top: `${Math.max(8, svgTextEdit.rect.top - 4)}px`,
            width: `${Math.min(220, Math.max(58, svgTextEdit.rect.width + 28))}px`,
            height: `${Math.max(24, svgTextEdit.rect.height + 6)}px`,
            fontSize: '12px',
            fontWeight: 600,
            textAlign: 'center',
            padding: '0 6px',
            zIndex: 100001,
            boxShadow: 'var(--shadow-md)',
          }}
        />,
        document.body,
      )}

      {/* Popover direct au clic sur un élément coloré, point, trait de construction ou texte de référence */}
      {elementPopover && (
        <SrMenuShell
          ariaLabel={
            elementPopover.kind === 'beale_text'
              ? 'Paramètres du texte de référence Beale'
              : elementPopover.kind === 'accent'
                ? 'Couleur et trait'
                : 'Taille des points et construction'
          }
          position={{ x: elementPopover.x, y: elementPopover.y }}
          width={elementPopover.kind === 'beale_text' ? 440 : 236}
          estimatedHeight={elementPopover.kind === 'beale_text' ? 360 : 170}
          onClose={() => setElementPopover(null)}
        >
          {() => (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                padding: elementPopover.kind === 'beale_text' ? '8px 10px' : '6px 8px',
                fontSize: '11.5px',
              }}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
            >
              {elementPopover.kind === 'beale_text' ? (
                <BealeBookTextControl
                  value={effectiveConfig.bookText ?? def.bookText ?? DEFAULT_BEALE_TEXT}
                  onChange={(nextText) => updateConfig({ bookText: nextText })}
                  rows={7}
                  label="Texte de référence (mots numérotés)"
                  autoFocus
                />
              ) : (
                <>
              <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-dim)' }}>
                {elementPopover.kind === 'color'
                  ? def.colorFields?.find((f) => f.key === elementPopover.colorKey)?.label || 'Couleur personnalisée'
                  : elementPopover.kind === 'accent'
                    ? 'Couleur & épaisseur'
                    : elementPopover.kind === 'dot'
                      ? 'Taille & couleur des points'
                      : 'Traits de construction & tailles'}
              </div>

              {elementPopover.kind === 'color' && elementPopover.colorKey && (() => {
                const cKey = elementPopover.colorKey;
                const meta = def.colorFields?.find((f) => f.key === cKey);
                const curVal = customColors[cKey] ?? meta?.defaultValue ?? '#2563EB';
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Couleur</span>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        {ANNEXE_ACCENT_SWATCHES.map((sw) => {
                          const isCur = curVal.toLowerCase() === sw.value.toLowerCase();
                          return (
                            <button
                              key={sw.value}
                              type="button"
                              title={sw.label}
                              onClick={() => setCustomColor(cKey, sw.value)}
                              style={{
                                width: '14px',
                                height: '14px',
                                borderRadius: '50%',
                                background: sw.value === 'currentColor' ? 'var(--text-primary)' : sw.value,
                                border: isCur
                                  ? '2px solid var(--accent-primary)'
                                  : '1px solid var(--border-strong)',
                                cursor: 'pointer',
                                padding: 0,
                              }}
                            />
                          );
                        })}
                        <input
                          type="color"
                          aria-label="Couleur personnalisée"
                          value={curVal.startsWith('#') ? curVal : '#2563EB'}
                          onChange={(e) => setCustomColor(cKey, e.target.value)}
                          style={{
                            width: '18px',
                            height: '16px',
                            padding: 0,
                            border: '1px solid var(--border-subtle)',
                            borderRadius: '4px',
                            background: 'transparent',
                            cursor: 'pointer',
                          }}
                        />
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                      {cKey.startsWith('tr_zebra') && (
                        <button
                          type="button"
                          className="sr-btn-ghost"
                          style={{ height: '20px', padding: '0 6px', fontSize: '10.5px', color: 'var(--text-dim)' }}
                          onClick={() => setCustomColor(cKey, 'transparent')}
                        >
                          Aucune
                        </button>
                      )}
                      {customColors[cKey] !== undefined && (
                        <button
                          type="button"
                          className="sr-btn-ghost"
                          style={{ height: '20px', padding: '0 6px', fontSize: '10.5px', color: 'var(--text-dim)' }}
                          onClick={() => setCustomColor(cKey, undefined)}
                        >
                          Par défaut
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}

              {(elementPopover.kind === 'accent' || elementPopover.kind === 'dot') && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Couleur</span>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      {ANNEXE_ACCENT_SWATCHES.map((sw) => {
                        const isCur = activeAccentColor.toLowerCase() === sw.value.toLowerCase();
                        return (
                          <button
                            key={sw.value}
                            type="button"
                            title={sw.label}
                            onClick={() => updateConfig({ accentColor: sw.value })}
                            style={{
                              width: '14px',
                              height: '14px',
                              borderRadius: '50%',
                              background: sw.value === 'currentColor' ? 'var(--text-primary)' : sw.value,
                              border: isCur
                                ? '2px solid var(--accent-primary)'
                                : '1px solid var(--border-strong)',
                              cursor: 'pointer',
                              padding: 0,
                            }}
                          />
                        );
                      })}
                      <input
                        type="color"
                        aria-label="Couleur personnalisée"
                        value={activeAccentColor.startsWith('#') ? activeAccentColor : '#c8102e'}
                        onChange={(e) => updateConfig({ accentColor: e.target.value })}
                        style={{
                          width: '18px',
                          height: '16px',
                          padding: 0,
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '4px',
                          background: 'transparent',
                          cursor: 'pointer',
                        }}
                      />
                    </div>
                  </div>
                  {(effectiveConfig.accentColor !== undefined || onApplyColorToAll) && (
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                      {effectiveConfig.accentColor !== undefined && (
                        <button
                          type="button"
                          className="sr-btn-ghost"
                          style={{ height: '20px', padding: '0 6px', fontSize: '10.5px', color: 'var(--text-dim)' }}
                          onClick={() => updateConfig({ accentColor: undefined })}
                        >
                          Par défaut
                        </button>
                      )}
                      {onApplyColorToAll && (
                        <button
                          type="button"
                          className="sr-btn-ghost"
                          style={{ height: '20px', padding: '0 6px', fontSize: '10.5px', color: 'var(--accent-hover)' }}
                          onClick={() => onApplyColorToAll(activeAccentColor)}
                        >
                          Tout le document
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {(elementPopover.kind === 'dot' || elementPopover.kind === 'skeleton') && (
                <label style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                    <span>Taille des points</span>
                    <span className="font-mono" style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>
                      {activeDotRadius.toFixed(1)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={10}
                    step={0.2}
                    value={activeDotRadius}
                    onChange={(e) => updateConfig({ dotRadius: Number(e.target.value) })}
                    style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
                  />
                </label>
              )}

              {def.supportsSizing && (
                <label style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                    <span>Épaisseur des traits</span>
                    <span className="font-mono" style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>
                      {activeStrokeWidth.toFixed(1)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1.5}
                    max={6}
                    step={0.2}
                    value={activeStrokeWidth}
                    onChange={(e) => updateConfig({ strokeWidth: Number(e.target.value) })}
                    style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
                  />
                </label>
              )}

              {elementPopover.kind === 'skeleton' && def.supportsConstructionLines && (
                <>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                      <span>Traits de construction</span>
                      <span className="font-mono" style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>
                        {activeSkeletonWidth.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.8}
                      max={4.5}
                      step={0.15}
                      value={activeSkeletonWidth}
                      onChange={(e) => updateConfig({ skeletonWidth: Number(e.target.value) })}
                      style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
                    />
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                      <span>Opacité construction</span>
                      <span className="font-mono" style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>
                        {Math.round(activeSkeletonOpacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.15}
                      max={1}
                      step={0.05}
                      value={activeSkeletonOpacity}
                      onChange={(e) => updateConfig({ skeletonOpacity: Number(e.target.value) })}
                      style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
                    />
                  </label>
                </>
              )}

              <SrMenuDivider />
              <button
                type="button"
                className="sr-role-menuitem"
                style={{ minHeight: '24px', fontSize: '11px', color: 'var(--text-secondary)' }}
                onClick={() => {
                  updateConfig({
                    dotRadius: undefined,
                    strokeWidth: undefined,
                    skeletonWidth: undefined,
                    skeletonOpacity: undefined,
                  });
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <RotateCcw size={11.5} />
                  <span>Tailles par défaut</span>
                </span>
              </button>
                </>
              )}
            </div>
          )}
        </SrMenuShell>
      )}

      {/* Menu contextuel (clic droit) lorsque l'annexe est affichée hors bloc carnet */}
      {!insideBlock && standaloneMenuPos && (
        <SrMenuShell
          ariaLabel={`Paramètres de l’annexe ${def.title}`}
          position={standaloneMenuPos}
          width={def.moduleId === 'beale_cipher' ? 420 : 244}
          estimatedHeight={def.moduleId === 'beale_cipher' ? 430 : 220}
          onClose={() => setStandaloneMenuPos(null)}
        >
          {() => (
            <>
              <div
                style={{
                  padding: '3px 6px 5px',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: 'var(--text-dim)',
                }}
              >
                Paramètres · {def.title}
              </div>
              <AnnexeSettingsPanel
                def={def}
                config={effectiveConfig}
                onChange={updateConfig}
                onApplyColorToAll={onApplyColorToAll}
              />
            </>
          )}
        </SrMenuShell>
      )}
    </div>
  );
}

export function AnnexeBlockEditor({
  block,
  moduleOptions,
  isUsedInCarnet = true,
  docColorPrefs,
  onChangeConfig,
  onApplyColorToAll,
  onDismiss,
}: {
  block: Extract<CarnetBlock, { type: 'annexe' }>;
  moduleOptions?: EncodeOptions;
  isUsedInCarnet?: boolean;
  docColorPrefs?: DocumentAnnexeColorPrefs;
  onChangeConfig?: (patch: AnnexeConfigInput) => void;
  onApplyColorToAll?: (color: string) => void;
  onDismiss: () => void;
}) {
  return (
    <div style={{ padding: '4px 0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <ModuleAnnexeBody
        moduleId={block.moduleId}
        moduleOptions={moduleOptions}
        isUsedInCarnet={isUsedInCarnet}
        docColorPrefs={docColorPrefs}
        annexeConfig={{
          accentColor: block.accentColor,
          helpLevel: block.helpLevel,
          showDigits: block.showDigits,
          showLetterTable: block.showLetterTable,
          showExplanation: block.showExplanation,
          dotRadius: block.dotRadius,
          skeletonWidth: block.skeletonWidth,
          skeletonOpacity: block.skeletonOpacity,
          strokeWidth: block.strokeWidth,
          customLabels: block.customLabels,
          customColors: block.customColors,
          bookText: block.bookText,
        }}
        onChangeConfig={onChangeConfig}
        onApplyColorToAll={onApplyColorToAll}
        onCloseAnnexe={onDismiss}
        insideBlock
      />
    </div>
  );
}

export function InactiveAnnexesPills({
  activeModuleIds,
  detectedModuleIds,
  showUnused,
  onToggleShowUnused,
  onAddAnnexe,
  paddingLeft = 0,
}: {
  activeModuleIds: string[];
  detectedModuleIds: ImplementedModuleId[];
  showUnused: boolean;
  onToggleShowUnused: () => void;
  onAddAnnexe: (moduleId: ImplementedModuleId) => void;
  paddingLeft?: number;
}) {
  const activeSet = useMemo(() => new Set(activeModuleIds), [activeModuleIds]);
  const detectedSet = useMemo(() => new Set<string>(detectedModuleIds), [detectedModuleIds]);

  const inactiveUsedModules = useMemo(
    () => ANNEXE_ELIGIBLE_MODULES.filter((m) => !activeSet.has(m.id) && detectedSet.has(m.id)),
    [activeSet, detectedSet],
  );

  const inactiveUnusedModules = useMemo(
    () => ANNEXE_ELIGIBLE_MODULES.filter((m) => !activeSet.has(m.id) && !detectedSet.has(m.id)),
    [activeSet, detectedSet],
  );

  // Sans aucune annexe active ou détectée dans le carnet, on n'affiche pas
  // l'entrée « Autres annexes non utilisées » : elle n'a pas de contexte.
  const hasAnnexeContext = activeSet.size > 0 || detectedSet.size > 0;
  if (!hasAnnexeContext) return null;
  if (inactiveUsedModules.length === 0 && inactiveUnusedModules.length === 0) return null;

  return (
    <section
      data-no-export="true"
      aria-label="Annexes non activées"
      style={{
        paddingLeft: `${paddingLeft}px`,
        marginTop: '12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}
    >
      {inactiveUsedModules.length > 0 && (
        <span style={{ fontSize: '11.5px', fontWeight: 500, color: 'var(--text-dim)' }}>
          Annexes du carnet non activées ({inactiveUsedModules.length}) · cliquer pour ajouter
        </span>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
        {inactiveUsedModules.map((mod) => {
          const isOptional = getModuleAnnexePolicy(mod.id).visibility === 'optional';
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => onAddAnnexe(mod.id)}
              className="sr-annexe-pill"
              data-detected="true"
              title={
                isOptional
                  ? `Utilisé dans le carnet (annexe facultative par défaut) — cliquer pour ajouter ${mod.label}`
                  : `Utilisé dans le carnet — cliquer pour ajouter l’annexe ${mod.label}`
              }
            >
              <Plus size={11} strokeWidth={2} />
              <span>{mod.label}</span>
              {isOptional && (
                <span style={{ fontSize: '10px', opacity: 0.72 }}>· facultative</span>
              )}
            </button>
          );
        })}

        {inactiveUnusedModules.length > 0 && (
          <button
            type="button"
            onClick={onToggleShowUnused}
            className="sr-annexe-pill"
            style={{
              color: showUnused ? 'var(--accent-hover)' : 'var(--text-dim)',
              borderColor: showUnused ? 'var(--accent-hover)' : 'var(--border-subtle)',
            }}
            title={
              showUnused
                ? 'Masquer les autres annexes non utilisées dans ce carnet'
                : 'Afficher les autres annexes non utilisées dans ce carnet'
            }
          >
            <Plus
              size={11}
              strokeWidth={2}
              style={{
                transform: showUnused ? 'rotate(45deg)' : undefined,
                transition: 'transform 120ms ease',
              }}
            />
            <span>
              {showUnused
                ? 'Masquer les autres annexes'
                : `Autres annexes non utilisées (${inactiveUnusedModules.length})`}
            </span>
          </button>
        )}
      </div>

      {showUnused && inactiveUnusedModules.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '6px',
            paddingTop: '4px',
            paddingBottom: '4px',
          }}
        >
          <span
            style={{
              fontSize: '11px',
              fontWeight: 500,
              color: 'var(--text-dim)',
              marginRight: '4px',
            }}
          >
            Non utilisés dans le carnet :
          </span>
          {inactiveUnusedModules.map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => onAddAnnexe(mod.id)}
              className="sr-annexe-pill"
              title={`Ajouter l’annexe ${mod.label} (non utilisée dans le carnet)`}
            >
              <Plus size={11} strokeWidth={2} />
              <span>{mod.label}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export function CarnetAnnexesSection({
  enabledAnnexes,
  detectedModuleOptions,
  show,
  paddingLeft = 0,
}: {
  enabledAnnexes: string[];
  detectedModuleOptions?: Record<string, EncodeOptions>;
  show: boolean;
  paddingLeft?: number;
}) {
  if (!show || enabledAnnexes.length === 0) return null;

  return (
    <section
      aria-label="Annexes du carnet"
      style={{
        paddingLeft: `${paddingLeft}px`,
        marginTop: '28px',
        display: 'flex',
        flexDirection: 'column',
        gap: '26px',
      }}
    >
      {enabledAnnexes.map((id) => (
        <ModuleAnnexeBody
          key={id}
          moduleId={id}
          moduleOptions={detectedModuleOptions?.[id]}
        />
      ))}
    </section>
  );
}

interface AnnexeDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  enabledAnnexes: string[];
  detectedModuleIds: ImplementedModuleId[];
  detectedModuleOptions?: Record<string, EncodeOptions>;
  docColorPrefs?: DocumentAnnexeColorPrefs;
  onChangeDocColorPrefs?: (patch: DocumentAnnexeColorPrefs) => void;
  onApplyColorToAll?: (color: string) => void;
  annexeBlocksMap?: Record<string, Extract<CarnetBlock, { type: 'annexe' }>>;
  onChangeAnnexeConfig?: (moduleId: string, patch: AnnexeConfigInput) => void;
  onToggleAnnexe: (moduleId: string) => void;
  onEnableDetected: () => void;
  onClearAll: () => void;
}

export default function AnnexeDrawer({
  isOpen,
  onClose,
  enabledAnnexes,
  detectedModuleIds,
  detectedModuleOptions,
  docColorPrefs,
  onChangeDocColorPrefs,
  onApplyColorToAll,
  annexeBlocksMap,
  onChangeAnnexeConfig,
  onToggleAnnexe,
  onEnableDetected,
  onClearAll,
}: AnnexeDrawerProps) {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'active' | 'carnet'>('all');

  const enabledSet = useMemo(() => new Set(enabledAnnexes), [enabledAnnexes]);
  const detectedSet = useMemo(() => new Set<string>(detectedModuleIds), [detectedModuleIds]);
  const colorMode = docColorPrefs?.annexeColorMode ?? 'single';
  const activeDocColor = docColorPrefs?.accentColor ?? DEFAULT_DOCUMENT_ACCENT_COLOR;

  const filteredModules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ANNEXE_ELIGIBLE_MODULES.filter((m) => {
      if (filterMode === 'active' && !enabledSet.has(m.id)) return false;
      if (filterMode === 'carnet' && !detectedSet.has(m.id)) return false;
      if (q) {
        return (
          m.label.toLowerCase().includes(q) ||
          m.id.toLowerCase().includes(q) ||
          m.shortDesc.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [search, filterMode, enabledSet, detectedSet]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="sr-popup-backdrop"
      style={{ justifyContent: 'flex-end', padding: 0 }}
      onClick={onClose}
    >
      <aside
        className="sr-dialog-scroll"
        style={{
          width: '100%',
          maxWidth: '620px',
          height: '100%',
          background: 'var(--bg-panel)',
          borderLeft: '1px solid var(--border-strong)',
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: '22px',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '16px',
            borderBottom: '1px solid var(--border-subtle)',
            paddingBottom: '14px',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)' }}>
              Annexes du carnet ({enabledAnnexes.length})
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
              Activez et personnalisez les fiches de déchiffrage pour n’importe quel code utilisé dans votre parcours.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-icon"
            aria-label="Fermer les annexes"
          >
            <X size={16} strokeWidth={1.35} />
          </button>
        </div>

        {/* Couleur de mise en avant (document & annexes) */}
        {onChangeDocColorPrefs && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              padding: '10px 12px',
              borderRadius: '8px',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
                Couleur de mise en avant
              </span>
              <div className="sr-chip-tabs" style={{ padding: '2px' }}>
                <button
                  type="button"
                  data-active={colorMode === 'single'}
                  onClick={() => onChangeDocColorPrefs({ annexeColorMode: 'single' })}
                  className="sr-chip-tab"
                  style={{ fontSize: '11px', padding: '2px 8px' }}
                >
                  Couleur unique
                </button>
                <button
                  type="button"
                  data-active={colorMode === 'by_module'}
                  onClick={() => onChangeDocColorPrefs({ annexeColorMode: 'by_module' })}
                  className="sr-chip-tab"
                  style={{ fontSize: '11px', padding: '2px 8px' }}
                >
                  Par code
                </button>
              </div>
            </div>

            {colorMode === 'single' && (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  {ANNEXE_ACCENT_SWATCHES.map((sw) => {
                    const isCur = activeDocColor.toLowerCase() === sw.value.toLowerCase();
                    return (
                      <button
                        key={sw.value}
                        type="button"
                        title={sw.label}
                        onClick={() => onChangeDocColorPrefs({ accentColor: sw.value })}
                        style={{
                          width: '16px',
                          height: '16px',
                          borderRadius: '50%',
                          background: sw.value === 'currentColor' ? 'var(--text-primary)' : sw.value,
                          border: isCur
                            ? '2px solid var(--accent-primary)'
                            : '1px solid var(--border-strong)',
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      />
                    );
                  })}
                  <input
                    type="color"
                    aria-label="Couleur de mise en avant personnalisée"
                    value={activeDocColor.startsWith('#') ? activeDocColor : '#c8102e'}
                    onChange={(e) => onChangeDocColorPrefs({ accentColor: e.target.value })}
                    style={{
                      width: '22px',
                      height: '18px',
                      padding: 0,
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '4px',
                      background: 'transparent',
                      cursor: 'pointer',
                    }}
                  />
                </div>
                {onApplyColorToAll && (
                  <button
                    type="button"
                    onClick={() => onApplyColorToAll(activeDocColor)}
                    className="sr-btn-ghost"
                    style={{ height: '24px', padding: '0 8px', fontSize: '11px', color: 'var(--accent-hover)' }}
                  >
                    Appliquer partout
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Réglages généraux des annexes */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              onClick={onEnableDetected}
              className="sr-btn-secondary"
              style={{ height: '27px', padding: '0 9px', fontSize: '11.5px' }}
            >
              <Sparkles size={12} />
              <span>Activer les codes du carnet ({detectedModuleIds.length})</span>
            </button>
            {enabledAnnexes.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="sr-btn-ghost"
                style={{ height: '27px', padding: '0 9px', fontSize: '11.5px', color: 'var(--text-dim)' }}
              >
                Tout fermer
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
            <div className="search-bar" style={{ flex: 1, minWidth: '180px' }}>
              <Search size={13} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un code (morse, polybe, pigpen, templiers…)"
              />
            </div>
            <div className="sr-chip-tabs" style={{ padding: '2px' }}>
              {(
                [
                  { id: 'all', label: `Tous (${ANNEXE_ELIGIBLE_MODULES.length})` },
                  { id: 'carnet', label: `Carnet (${detectedModuleIds.length})` },
                  { id: 'active', label: `Actifs (${enabledAnnexes.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-active={filterMode === tab.id}
                  onClick={() => setFilterMode(tab.id)}
                  className="sr-chip-tab"
                  style={{ fontSize: '11px', padding: '3px 8px' }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Liste des codes avec toggle propre */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            borderBottom: '1px solid var(--border-subtle)',
            paddingBottom: '14px',
          }}
        >
          {filteredModules.map((mod) => {
            const checked = enabledSet.has(mod.id);
            const inCarnet = detectedSet.has(mod.id);
            const isOptional = getModuleAnnexePolicy(mod.id).visibility === 'optional';
            return (
              <div
                key={mod.id}
                onClick={() => onToggleAnnexe(mod.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '5px 4px',
                  cursor: 'pointer',
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '12.5px',
                      fontWeight: checked ? 600 : 500,
                      color: checked ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    <span>{mod.label}</span>
                    {inCarnet && (
                      <span
                        style={{
                          fontSize: '10px',
                          color: 'var(--doc-accent, var(--accent-hover))',
                          fontWeight: 600,
                        }}
                      >
                        · utilisé
                      </span>
                    )}
                    {isOptional && (
                      <span
                        style={{
                          fontSize: '10px',
                          color: 'var(--text-dim)',
                          fontWeight: 500,
                        }}
                      >
                        · facultative
                      </span>
                    )}
                  </div>
                </div>
                <SrToggleSwitch
                  checked={checked}
                  ariaLabel={`Annexe ${mod.label}`}
                  onToggle={() => onToggleAnnexe(mod.id)}
                />
              </div>
            );
          })}
          {filteredModules.length === 0 && (
            <div style={{ fontSize: '12px', color: 'var(--text-dim)', padding: '6px 0' }}>
              Aucun code correspondant.
            </div>
          )}
        </div>

        {/* Aperçu brut sans contour ni fond des annexes activées */}
        {enabledAnnexes.length === 0 ? (
          <div style={{ fontSize: '12.5px', color: 'var(--text-dim)', padding: '8px 0' }}>
            Activez un ou plusieurs codes ci-dessus pour afficher leur fiche de déchiffrage.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {enabledAnnexes.map((id) => {
              const blockCfg = annexeBlocksMap?.[id];
              return (
                <ModuleAnnexeBody
                  key={id}
                  moduleId={id}
                  moduleOptions={detectedModuleOptions?.[id]}
                  docColorPrefs={docColorPrefs}
                  annexeConfig={blockCfg}
                  onChangeConfig={
                    onChangeAnnexeConfig ? (patch) => onChangeAnnexeConfig(id, patch) : undefined
                  }
                  onApplyColorToAll={onApplyColorToAll}
                />
              );
            })}
          </div>
        )}
      </aside>
    </div>,
    document.body,
  );
}
