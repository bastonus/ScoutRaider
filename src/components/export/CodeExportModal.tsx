import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, RotateCcw } from 'lucide-react';
import { MODULE_INFO_MAP } from '../../logic/ModuleEngine';
import {
  ASPECT_RATIO_VALUES,
  DEFAULT_EXPORT_CONFIG,
  buildExportSvgAsync,
  copyPlainTextToClipboard,
  renderSvgToPngBlob,
  resolveClassicLatinCopyText,
  triggerBlobDownload,
  type CodeExportConfig,
  type CodeExportTarget,
  type ExportAlign,
  type ExportAspectPreset,
  type ExportFitMode,
  type ExportFormat,
} from '../../logic/codeExport';
import { SrPopupModal, useResolvedTheme } from '../ui/ContextMenuLibrary';

interface HoverExportButtonProps {
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  copyText?: string | null;
  label?: string;
  title?: string;
  visible?: boolean;
}

export function HoverExportButton({
  onClick,
  copyText,
  label = 'Télécharger',
  title = 'Télécharger / Exporter (PNG, SVG, fond, proportions…)',
  visible = false,
}: HoverExportButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyText = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!copyText) return;
    const ok = await copyPlainTextToClipboard(copyText);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div
      className="sr-export-hover-anchor"
      data-no-export="true"
      data-visible={visible ? 'true' : undefined}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {copyText ? (
        <button
          type="button"
          className="sr-export-hover-btn"
          title="Copier le texte encodé (alphabet latin classique)"
          aria-label="Copier le texte encodé"
          onClick={handleCopyText}
        >
          {copied ? <Check size={12.5} strokeWidth={1.75} /> : <Copy size={12.5} strokeWidth={1.75} />}
          <span>{copied ? 'Copié' : 'Copier'}</span>
        </button>
      ) : null}
      <button
        type="button"
        className="sr-export-hover-btn"
        title={title}
        aria-label={title}
        onClick={(e) => {
          e.stopPropagation();
          onClick(e);
        }}
      >
        <Download size={12.5} strokeWidth={1.75} />
        <span>{label}</span>
      </button>
    </div>
  );
}

const BG_PRESETS: Array<{ id: string; label: string; color: string; suggestedFg?: string }> = [
  { id: 'transparent', label: 'Transparent', color: 'transparent' },
  { id: 'white', label: 'Blanc', color: '#FFFFFF', suggestedFg: '#09090B' },
  { id: 'parchment', label: 'Parchemin', color: '#F6F3EA', suggestedFg: '#1C1917' },
  { id: 'dark', label: 'Noir', color: '#09090B', suggestedFg: '#FAFAFA' },
  { id: 'slate', label: 'Ardoise', color: '#18181B', suggestedFg: '#F4F4F5' },
];

const FG_PRESETS: Array<{ id: string; label: string; color: string }> = [
  { id: 'ink', label: 'Noir', color: '#09090B' },
  { id: 'white', label: 'Blanc', color: '#FAFAFA' },
  { id: 'blue', label: 'Bleu', color: '#2563EB' },
  { id: 'red', label: 'Rouge', color: '#C8102E' },
  { id: 'green', label: 'Vert', color: '#15803D' },
];

const ASPECT_PRESETS: Array<{ id: ExportAspectPreset; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: '1:1', label: '1:1' },
  { id: '4:3', label: '4:3' },
  { id: '16:9', label: '16:9' },
  { id: '3:4', label: '3:4' },
  { id: '3:1', label: '3:1' },
  { id: 'custom', label: 'Libre' },
];

function SliderRow({
  label,
  valueLabel,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  valueLabel: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (val: number) => void;
}) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '11.5px',
          color: 'var(--text-secondary)',
        }}
      >
        <span>{label}</span>
        <span className="font-mono tabular-nums" style={{ color: 'var(--text-primary)' }}>
          {valueLabel}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ width: '100%', accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
      />
    </label>
  );
}

interface CodeExportModalProps {
  target: CodeExportTarget | null;
  onClose: () => void;
}

export function CodeExportModal({ target, onClose }: CodeExportModalProps) {
  const theme = useResolvedTheme();
  const [config, setConfig] = useState<CodeExportConfig>(() => ({
    ...DEFAULT_EXPORT_CONFIG,
    bgColor: theme === 'dark' ? '#09090B' : '#FFFFFF',
    fgColor: theme === 'dark' ? '#FAFAFA' : '#09090B',
  }));
  const [selectedMultiIndex, setSelectedMultiIndex] = useState<'all' | number>('all');
  const [previewResult, setPreviewResult] = useState<{
    svg: string;
    width: number;
    height: number;
  } | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reset scope and sensible default colors whenever a new target opens
  useEffect(() => {
    if (!target) return;
    setSelectedMultiIndex('all');
    setErrorMsg(null);
    setCopied(false);
    setCopiedText(false);
    setConfig((prev) => ({
      ...prev,
      showLabels:
        target.kind === 'cipher' ? Boolean(target.encodeOpts.showSvgLabels) : false,
    }));
  }, [target]);

  const effectiveTarget = useMemo<CodeExportTarget | null>(() => {
    if (!target) return null;
    if (target.kind === 'multi' && selectedMultiIndex !== 'all') {
      const item = target.items[selectedMultiIndex];
      if (item) {
        const modLabel = MODULE_INFO_MAP[item.moduleId]?.label || item.moduleId;
        return {
          kind: 'cipher',
          title: `${modLabel}`,
          filenameBase: `${item.moduleId}-${selectedMultiIndex + 1}`,
          moduleId: item.moduleId,
          complementModuleId: item.complementModuleId,
          clearText: item.clearText,
          encodeOpts: item.encodeOpts,
        };
      }
    }
    return target;
  }, [target, selectedMultiIndex]);

  const classicLatinText = useMemo(
    () => (target ? resolveClassicLatinCopyText(effectiveTarget) : null),
    [target, effectiveTarget],
  );

  useEffect(() => {
    if (!effectiveTarget) {
      setPreviewResult(null);
      return;
    }
    let cancelled = false;
    buildExportSvgAsync(effectiveTarget, config)
      .then((res) => {
        if (!cancelled) {
          setPreviewResult({ svg: res.svg, width: res.width, height: res.height });
          setErrorMsg(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Erreur lors du rendu');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveTarget, config]);

  useEffect(() => {
    if (!previewResult?.svg) {
      setPreviewUrl(null);
      return;
    }
    const blob = new Blob([previewResult.svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [previewResult?.svg]);

  if (!target || !effectiveTarget) return null;

  const isCipherOrMulti = effectiveTarget.kind === 'cipher' || effectiveTarget.kind === 'multi';
  const isFixedRect = config.aspectPreset !== 'auto';
  const outW = previewResult?.width ?? config.customWidth;
  const outH = previewResult?.height ?? config.customHeight;
  const pngOutW = Math.round(outW * config.pngScale);
  const pngOutH = Math.round(outH * config.pngScale);

  const handleAspectChange = (preset: ExportAspectPreset) => {
    if (preset === 'auto') {
      setConfig((prev) => ({ ...prev, aspectPreset: 'auto' }));
      return;
    }
    if (preset === 'custom') {
      setConfig((prev) => ({
        ...prev,
        aspectPreset: 'custom',
        customWidth: prev.aspectPreset === 'auto' ? Math.max(240, Math.round(outW)) : prev.customWidth,
        customHeight: prev.aspectPreset === 'auto' ? Math.max(140, Math.round(outH)) : prev.customHeight,
      }));
      return;
    }
    const ratio = ASPECT_RATIO_VALUES[preset];
    const baseW = config.aspectPreset === 'auto' ? Math.max(480, Math.round(outW)) : config.customWidth;
    setConfig((prev) => ({
      ...prev,
      aspectPreset: preset,
      customWidth: baseW,
      customHeight: Math.max(80, Math.round(baseW / ratio)),
    }));
  };

  const handleWidthChange = (nextW: number) => {
    const safeW = Math.max(120, Math.min(4000, Math.round(nextW) || 120));
    setConfig((prev) => {
      if (prev.aspectPreset !== 'auto' && prev.aspectPreset !== 'custom') {
        const ratio = ASPECT_RATIO_VALUES[prev.aspectPreset];
        return {
          ...prev,
          customWidth: safeW,
          customHeight: Math.max(80, Math.round(safeW / ratio)),
        };
      }
      return { ...prev, customWidth: safeW };
    });
  };

  const handleHeightChange = (nextH: number) => {
    const safeH = Math.max(80, Math.min(4000, Math.round(nextH) || 80));
    setConfig((prev) => {
      if (prev.aspectPreset !== 'auto' && prev.aspectPreset !== 'custom') {
        const ratio = ASPECT_RATIO_VALUES[prev.aspectPreset];
        return {
          ...prev,
          customWidth: Math.max(120, Math.round(safeH * ratio)),
          customHeight: safeH,
        };
      }
      return { ...prev, customHeight: safeH };
    });
  };

  const handleBgPreset = (preset: (typeof BG_PRESETS)[number]) => {
    setConfig((prev) => {
      let nextFg = prev.fgColor;
      if (preset.suggestedFg) {
        const fgUpper = prev.fgColor.toUpperCase();
        if (
          preset.suggestedFg === '#FAFAFA' &&
          (fgUpper === '#09090B' || fgUpper === '#000000' || fgUpper === '#1C1917')
        ) {
          nextFg = preset.suggestedFg;
        } else if (
          preset.suggestedFg !== '#FAFAFA' &&
          (fgUpper === '#FAFAFA' || fgUpper === '#FFFFFF' || fgUpper === '#F4F4F5')
        ) {
          nextFg = preset.suggestedFg;
        }
      }
      return { ...prev, bgColor: preset.color, fgColor: nextFg };
    });
  };

  const handleDownload = async (formatOverride?: ExportFormat) => {
    if (!effectiveTarget) return;
    const fmt = formatOverride ?? config.format;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await buildExportSvgAsync(effectiveTarget, config);
      const safeName = effectiveTarget.filenameBase.replace(/[^a-zA-Z0-9_-]+/g, '-');
      if (fmt === 'svg') {
        const blob = new Blob([res.svg], { type: 'image/svg+xml;charset=utf-8' });
        triggerBlobDownload(blob, `${safeName}.svg`);
      } else {
        const pngBlob = await renderSvgToPngBlob(res.svg, res.width, res.height, config.pngScale);
        triggerBlobDownload(pngBlob, `${safeName}.png`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de l’export');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!effectiveTarget) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await buildExportSvgAsync(effectiveTarget, config);
      if (config.format === 'png' && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        const pngBlob = await renderSvgToPngBlob(res.svg, res.width, res.height, config.pngScale);
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      } else {
        await navigator.clipboard.writeText(res.svg);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      try {
        const res = await buildExportSvgAsync(effectiveTarget, config);
        await navigator.clipboard.writeText(res.svg);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Copie impossible');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCopyText = async () => {
    if (classicLatinText === null) return;
    setErrorMsg(null);
    const ok = await copyPlainTextToClipboard(classicLatinText);
    if (ok) {
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 1500);
    } else {
      setErrorMsg('Copie du texte impossible');
    }
  };

  const handleReset = () => {
    setConfig({
      ...DEFAULT_EXPORT_CONFIG,
      bgColor: theme === 'dark' ? '#09090B' : '#FFFFFF',
      fgColor: theme === 'dark' ? '#FAFAFA' : '#09090B',
      showLabels:
        effectiveTarget.kind === 'cipher' ? Boolean(effectiveTarget.encodeOpts.showSvgLabels) : false,
    });
  };

  const sectionTitleStyle: React.CSSProperties = {
    fontSize: '11px',
    fontWeight: 600,
    letterSpacing: '0.02em',
    color: 'var(--text-dim)',
    marginBottom: '6px',
  };

  return (
    <SrPopupModal
      isOpen={Boolean(target)}
      onClose={onClose}
      title={`Exporter · ${effectiveTarget.title}`}
      subtitle="SVG vectoriel ou image PNG · Fond, couleurs, proportions et espacements"
      maxWidth={960}
      footer={
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            width: '100%',
          }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="sr-btn-ghost" onClick={handleReset} disabled={busy}>
              <RotateCcw size={13} />
              <span>Réinitialiser</span>
            </button>
            <button type="button" className="sr-btn-secondary" onClick={handleCopy} disabled={busy}>
              {copied ? <Check size={13} /> : <Copy size={13} />}
              <span>{copied ? 'Copié' : config.format === 'png' ? 'Copier PNG' : 'Copier SVG'}</span>
            </button>
            {classicLatinText !== null && (
              <button
                type="button"
                className="sr-btn-secondary"
                onClick={handleCopyText}
                disabled={busy}
                title="Copier le rendu textuel (alphabet latin classique)"
              >
                {copiedText ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedText ? 'Texte copié' : 'Copier le texte'}</span>
              </button>
            )}
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <button type="button" className="sr-btn-ghost" onClick={onClose}>
              Fermer
            </button>
            {effectiveTarget.markdownSource !== undefined && (
              <button
                type="button"
                className="sr-btn-secondary"
                disabled={busy}
                onClick={() => {
                  const safeName = effectiveTarget.filenameBase.replace(/[^a-zA-Z0-9_-]+/g, '-');
                  const blob = new Blob([effectiveTarget.markdownSource ?? ''], {
                    type: 'text/markdown;charset=utf-8',
                  });
                  triggerBlobDownload(blob, `${safeName}.md`);
                }}
              >
                <Download size={13} />
                <span>Exporter en .MD</span>
              </button>
            )}
            <button
              type="button"
              className="sr-btn-secondary"
              disabled={busy}
              onClick={() => handleDownload(config.format === 'png' ? 'svg' : 'png')}
            >
              <Download size={13} />
              <span>{config.format === 'png' ? 'Exporter en .SVG' : 'Exporter en .PNG'}</span>
            </button>
            <button
              type="button"
              className="sr-btn-primary"
              disabled={busy}
              onClick={() => handleDownload()}
            >
              <Download size={13} />
              <span>
                {busy
                  ? 'Préparation…'
                  : config.format === 'png'
                    ? `Télécharger .PNG (${config.pngScale}×)`
                    : 'Télécharger .SVG'}
              </span>
            </button>
          </div>
        </div>
      }
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.35fr) minmax(290px, 1fr)',
          gap: '18px',
          alignItems: 'start',
        }}
      >
        {/* Left: Live Rectangle Preview Stage */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
          {target.kind === 'multi' && target.items.length > 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Élément à exporter
              </span>
              <select
                className="sr-select"
                value={selectedMultiIndex === 'all' ? 'all' : String(selectedMultiIndex)}
                onChange={(e) => {
                  const v = e.target.value;
                  setSelectedMultiIndex(v === 'all' ? 'all' : Number(v));
                }}
              >
                <option value="all">
                  Tous les codes du bloc ({target.items.length})
                </option>
                {target.items.map((it, idx) => {
                  const lbl = MODULE_INFO_MAP[it.moduleId]?.label || it.moduleId;
                  const snippet = it.clearText.trim().slice(0, 32);
                  return (
                    <option key={idx} value={String(idx)}>
                      #{idx + 1} · {lbl} — {snippet}
                      {it.clearText.trim().length > 32 ? '…' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          <div
            className="sr-export-checkerboard"
            style={{
              borderRadius: '12px',
              border: '1px solid var(--border-subtle)',
              minHeight: '320px',
              maxHeight: '460px',
              padding: '20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'auto',
              position: 'relative',
            }}
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={`Aperçu d'export ${effectiveTarget.title}`}
                style={{
                  maxWidth: '100%',
                  maxHeight: '410px',
                  width: 'auto',
                  height: 'auto',
                  display: 'block',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.18)',
                }}
              />
            ) : (
              <span style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
                Préparation de l’aperçu…
              </span>
            )}
          </div>

          <div
            className="font-mono tabular-nums"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
              fontSize: '11.5px',
              color: 'var(--text-secondary)',
            }}
          >
            <span>
              Cadre : {outW} × {outH} px
              {config.format === 'png' ? ` · Sortie PNG ${config.pngScale}× : ${pngOutW} × ${pngOutH} px` : ' · Vectoriel (SVG)'}
            </span>
            <span>
              Fond : {config.bgColor === 'transparent' ? 'Transparent' : config.bgColor.toUpperCase()}
            </span>
          </div>

          {errorMsg && (
            <div
              style={{
                padding: '8px 10px',
                borderRadius: '8px',
                background: 'rgba(220, 38, 38, 0.12)',
                border: '1px solid rgba(220, 38, 38, 0.35)',
                color: 'var(--semantic-red, #ef4444)',
                fontSize: '12px',
              }}
            >
              {errorMsg}
            </div>
          )}
        </div>

        {/* Right: Controls */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
            background: 'var(--bg-dark)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '12px',
            padding: '14px',
          }}
        >
          {/* Format & PNG scale */}
          <div>
            <div style={sectionTitleStyle}>FORMAT DE SORTIE</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div className="sr-chip-tabs" style={{ padding: '2px' }}>
                {(['png', 'svg'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    data-active={config.format === fmt}
                    className="sr-chip-tab"
                    onClick={() => setConfig((prev) => ({ ...prev, format: fmt }))}
                  >
                    {fmt.toUpperCase()}
                  </button>
                ))}
              </div>
              {config.format === 'png' && (
                <div className="sr-chip-tabs" style={{ padding: '2px' }}>
                  {([1, 2, 3, 4] as const).map((mult) => (
                    <button
                      key={mult}
                      type="button"
                      data-active={config.pngScale === mult}
                      className="sr-chip-tab"
                      onClick={() => setConfig((prev) => ({ ...prev, pngScale: mult }))}
                    >
                      {mult}×
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Colors: Background & Ink */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div>
              <div style={sectionTitleStyle}>COULEUR DU FOND</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                {BG_PRESETS.map((p) => {
                  const active = config.bgColor.toLowerCase() === p.color.toLowerCase();
                  return (
                    <button
                      key={p.id}
                      type="button"
                      title={p.label}
                      onClick={() => handleBgPreset(p)}
                      className={p.color === 'transparent' ? 'sr-export-checkerboard' : undefined}
                      style={{
                        width: '26px',
                        height: '26px',
                        borderRadius: '6px',
                        background: p.color === 'transparent' ? undefined : p.color,
                        border: active
                          ? '2px solid var(--accent-primary)'
                          : '1px solid var(--border-strong)',
                        cursor: 'pointer',
                      }}
                    />
                  );
                })}
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    marginLeft: '4px',
                  }}
                >
                  <input
                    type="color"
                    title="Couleur de fond personnalisée"
                    value={config.bgColor === 'transparent' ? '#FFFFFF' : config.bgColor}
                    onChange={(e) => setConfig((prev) => ({ ...prev, bgColor: e.target.value }))}
                    style={{
                      width: '26px',
                      height: '26px',
                      padding: 0,
                      border: '1px solid var(--border-strong)',
                      borderRadius: '6px',
                      background: 'transparent',
                      cursor: 'pointer',
                    }}
                  />
                  <span>Perso</span>
                </label>
              </div>
            </div>

            <div>
              <div style={sectionTitleStyle}>COULEUR DU TRACÉ / ENCRE</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                {FG_PRESETS.map((p) => {
                  const active = config.fgColor.toLowerCase() === p.color.toLowerCase();
                  return (
                    <button
                      key={p.id}
                      type="button"
                      title={p.label}
                      onClick={() => setConfig((prev) => ({ ...prev, fgColor: p.color }))}
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        background: p.color,
                        border: active
                          ? '2px solid var(--accent-primary)'
                          : '1px solid var(--border-strong)',
                        cursor: 'pointer',
                      }}
                    />
                  );
                })}
                <input
                  type="color"
                  title="Couleur du tracé personnalisée"
                  value={config.fgColor}
                  onChange={(e) => setConfig((prev) => ({ ...prev, fgColor: e.target.value }))}
                  style={{
                    width: '26px',
                    height: '26px',
                    padding: 0,
                    border: '1px solid var(--border-strong)',
                    borderRadius: '6px',
                    background: 'transparent',
                    cursor: 'pointer',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Rectangle Proportions & Fit */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={sectionTitleStyle}>PROPORTIONS DU RECTANGLE</div>
            <div className="sr-chip-tabs" style={{ padding: '2px', flexWrap: 'wrap' }}>
              {ASPECT_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-active={config.aspectPreset === p.id}
                  className="sr-chip-tab"
                  style={{ fontSize: '11px', padding: '3px 7px' }}
                  onClick={() => handleAspectChange(p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {isFixedRect && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Largeur (px)</span>
                    <input
                      type="number"
                      min={120}
                      max={4000}
                      step={10}
                      value={config.customWidth}
                      onChange={(e) => handleWidthChange(Number(e.target.value))}
                      className="sr-input font-mono tabular-nums"
                      style={{ fontSize: '12px', padding: '5px 8px' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Hauteur (px)</span>
                    <input
                      type="number"
                      min={80}
                      max={4000}
                      step={10}
                      value={config.customHeight}
                      onChange={(e) => handleHeightChange(Number(e.target.value))}
                      className="sr-input font-mono tabular-nums"
                      style={{ fontSize: '12px', padding: '5px 8px' }}
                    />
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Ajustement</span>
                    <select
                      className="sr-select"
                      style={{ fontSize: '11.5px', padding: '5px 8px' }}
                      value={config.fitMode}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          fitMode: e.target.value as ExportFitMode,
                        }))
                      }
                    >
                      <option value="contain">Contenir</option>
                      <option value="stretch">Étirer au cadre</option>
                      <option value="natural">Taille réelle</option>
                    </select>
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Alignement</span>
                    <select
                      className="sr-select"
                      style={{ fontSize: '11.5px', padding: '5px 8px' }}
                      value={config.align}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          align: e.target.value as ExportAlign,
                        }))
                      }
                    >
                      <option value="left">Gauche</option>
                      <option value="center">Centré</option>
                      <option value="right">Droite</option>
                    </select>
                  </label>
                </div>
              </>
            )}

            {!isFixedRect && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Alignement :</span>
                <div className="sr-chip-tabs" style={{ padding: '2px' }}>
                  {(
                    [
                      { id: 'left', label: 'Gauche' },
                      { id: 'center', label: 'Centré' },
                      { id: 'right', label: 'Droite' },
                    ] as const
                  ).map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      data-active={config.align === a.id}
                      className="sr-chip-tab"
                      style={{ fontSize: '11px', padding: '2px 7px' }}
                      onClick={() => setConfig((prev) => ({ ...prev, align: a.id }))}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Spacings & Scale */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={sectionTitleStyle}>ESPACEMENTS &amp; ÉCHELLE</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' }}>
              {(
                [
                  { id: 'compact', label: 'Compact', paddingX: 16, paddingY: 14, itemGap: 6, lineGap: 8 },
                  { id: 'normal', label: 'Normal', paddingX: 32, paddingY: 28, itemGap: 10, lineGap: 14 },
                  { id: 'aere', label: 'Aéré', paddingX: 48, paddingY: 42, itemGap: 16, lineGap: 22 },
                  { id: 'large', label: 'Large', paddingX: 72, paddingY: 60, itemGap: 24, lineGap: 30 },
                ] as const
              ).map((preset) => {
                const isActive =
                  config.paddingX === preset.paddingX &&
                  config.paddingY === preset.paddingY &&
                  (!isCipherOrMulti ||
                    (config.itemGap === preset.itemGap && config.lineGap === preset.lineGap));
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-active={isActive || undefined}
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        paddingX: preset.paddingX,
                        paddingY: preset.paddingY,
                        itemGap: preset.itemGap,
                        lineGap: preset.lineGap,
                      }))
                    }
                    className="sr-chip-tab"
                    style={{
                      fontSize: '11px',
                      padding: '3px 9px',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '6px',
                      background: isActive ? 'var(--accent-primary)' : 'var(--bg-surface)',
                      color: isActive ? 'var(--accent-primary-text)' : 'var(--text-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <SliderRow
              label="Échelle du code"
              valueLabel={`${config.scale.toFixed(2)}×`}
              value={config.scale}
              min={0.5}
              max={3}
              step={0.05}
              onChange={(val) => setConfig((prev) => ({ ...prev, scale: val }))}
            />
            {isCipherOrMulti && (
              <>
                <SliderRow
                  label="Largeur de ligne"
                  valueLabel={`${Math.round(config.wrapWidthRatio * 100)}%`}
                  value={config.wrapWidthRatio}
                  min={0.35}
                  max={1}
                  step={0.05}
                  onChange={(val) => setConfig((prev) => ({ ...prev, wrapWidthRatio: val }))}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <SliderRow
                    label="Espace glyphes"
                    valueLabel={`${config.itemGap} px`}
                    value={config.itemGap}
                    min={0}
                    max={48}
                    onChange={(val) => setConfig((prev) => ({ ...prev, itemGap: val }))}
                  />
                  <SliderRow
                    label="Interligne"
                    valueLabel={`${config.lineGap} px`}
                    value={config.lineGap}
                    min={0}
                    max={48}
                    onChange={(val) => setConfig((prev) => ({ ...prev, lineGap: val }))}
                  />
                </div>
              </>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <SliderRow
                label="Marge H (X)"
                valueLabel={`${config.paddingX} px`}
                value={config.paddingX}
                min={0}
                max={120}
                onChange={(val) => setConfig((prev) => ({ ...prev, paddingX: val }))}
              />
              <SliderRow
                label="Marge V (Y)"
                valueLabel={`${config.paddingY} px`}
                value={config.paddingY}
                min={0}
                max={120}
                onChange={(val) => setConfig((prev) => ({ ...prev, paddingY: val }))}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <SliderRow
                label="Arrondi"
                valueLabel={`${config.borderRadius} px`}
                value={config.borderRadius}
                min={0}
                max={48}
                onChange={(val) => setConfig((prev) => ({ ...prev, borderRadius: val }))}
              />
              <SliderRow
                label="Bordure"
                valueLabel={`${config.borderWidth} px`}
                value={config.borderWidth}
                min={0}
                max={8}
                onChange={(val) => setConfig((prev) => ({ ...prev, borderWidth: val }))}
              />
            </div>

            {config.borderWidth > 0 && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '11.5px',
                  color: 'var(--text-secondary)',
                }}
              >
                <span>Couleur de bordure</span>
                <input
                  type="color"
                  value={config.borderColor}
                  onChange={(e) => setConfig((prev) => ({ ...prev, borderColor: e.target.value }))}
                  style={{
                    width: '24px',
                    height: '24px',
                    padding: 0,
                    border: '1px solid var(--border-strong)',
                    borderRadius: '5px',
                    background: 'transparent',
                    cursor: 'pointer',
                  }}
                />
              </label>
            )}

            {isCipherOrMulti && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '12px',
                  color: 'var(--text-default)',
                  cursor: 'pointer',
                  paddingTop: '2px',
                }}
              >
                <input
                  type="checkbox"
                  checked={config.showLabels}
                  onChange={(e) => setConfig((prev) => ({ ...prev, showLabels: e.target.checked }))}
                  style={{ accentColor: 'var(--accent-primary)' }}
                />
                <span>Afficher les lettres sous les symboles (si supporté)</span>
              </label>
            )}
          </div>
        </div>
      </div>
    </SrPopupModal>
  );
}
