import React, { useState, useRef, useEffect } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Globe,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Sun,
  Moon,
  ScrollText,
  SlidersHorizontal,
  PanelTop,
  SplitSquareVertical,
} from 'lucide-react';
import {
  DEFAULT_PAGE_FOOTER,
  DEFAULT_PAGE_HEADER,
  type CarnetPageLayout,
  type PageFormatId,
  type PageHeaderFooterConfig,
} from '../../logic/carnetTypes';
import { PAGE_FORMAT_DIMENSIONS_MM } from '../../logic/PageExportEngine';

interface PageModeToolbarProps {
  layout: CarnetPageLayout;
  effectiveZoom: number;
  pageCount: number;
  onChangeLayout: (next: CarnetPageLayout) => void;
  onExport: (format: 'pdf' | 'png' | 'html') => Promise<void>;
}

const TOKENS = [
  { label: 'Titre', token: '{{title}}' },
  { label: 'Page', token: '{{page}}' },
  { label: 'Total', token: '{{pages}}' },
  { label: 'Date', token: '{{date}}' },
];

export default function PageModeToolbar({
  layout,
  effectiveZoom,
  pageCount,
  onChangeLayout,
  onExport,
}: PageModeToolbarProps) {
  const [busyFormat, setBusyFormat] = useState<'pdf' | 'png' | 'html' | null>(null);
  const [openPopover, setOpenPopover] = useState<'margins' | 'headerFooter' | null>(null);
  const [hfTab, setHfTab] = useState<'header' | 'footer'>('header');
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openPopover) return;
    const onDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [openPopover]);

  const handleExport = async (fmt: 'pdf' | 'png' | 'html') => {
    if (busyFormat) return;
    setBusyFormat(fmt);
    try {
      await onExport(fmt);
    } catch (err: any) {
      console.error(`[PageModeToolbar] Export ${fmt} error:`, err);
      alert(`Erreur export ${fmt.toUpperCase()} : ${err?.message || err}`);
    } finally {
      setBusyFormat(null);
    }
  };

  const separate = layout.separatePages !== false;
  const headerCfg: PageHeaderFooterConfig = layout.header ?? DEFAULT_PAGE_HEADER;
  const footerCfg: PageHeaderFooterConfig = layout.footer ?? {
    ...DEFAULT_PAGE_FOOTER,
    enabled: layout.showPageNumbers !== false,
  };
  const activeHfCfg = hfTab === 'header' ? headerCfg : footerCfg;

  const updateHf = (patch: Partial<PageHeaderFooterConfig>) => {
    const nextCfg = { ...activeHfCfg, ...patch };
    if (hfTab === 'header') {
      onChangeLayout({ ...layout, header: nextCfg });
    } else {
      onChangeLayout({
        ...layout,
        footer: nextCfg,
        showPageNumbers: nextCfg.enabled,
      });
    }
  };

  const setUniformMargin = (mm: number) => {
    onChangeLayout({
      ...layout,
      marginsMm: { top: mm, right: mm, bottom: mm, left: mm },
    });
  };

  const btnBase: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    height: '26px',
    padding: '0 8px',
    borderRadius: '6px',
    border: '1px solid var(--border-subtle)',
    background: 'var(--bg-surface)',
    color: 'var(--text-primary)',
    fontSize: '11.5px',
    cursor: 'pointer',
  };

  return (
    <div
      ref={popoverRef}
      data-no-export="true"
      style={{
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '6px',
        padding: '6px 12px',
        background: 'var(--bg-elevated)',
        borderBottom: '1px solid var(--border-subtle)',
        fontSize: '12px',
        color: 'var(--text-primary)',
        flexShrink: 0,
        position: 'relative',
        zIndex: 60,
      }}
    >
      {/* Format papier */}
      <select
        aria-label="Format de page"
        value={layout.format}
        onChange={(e) =>
          onChangeLayout({ ...layout, format: e.target.value as PageFormatId })
        }
        style={{
          height: '26px',
          padding: '0 8px',
          borderRadius: '6px',
          border: '1px solid var(--border-subtle)',
          background: 'var(--bg-surface)',
          color: 'var(--text-primary)',
          fontSize: '11.5px',
          cursor: 'pointer',
        }}
      >
        {(Object.keys(PAGE_FORMAT_DIMENSIONS_MM) as PageFormatId[]).map((fmt) => (
          <option key={fmt} value={fmt}>
            {PAGE_FORMAT_DIMENSIONS_MM[fmt].label}
          </option>
        ))}
      </select>

      {/* Orientation */}
      <button
        type="button"
        title={layout.orientation === 'portrait' ? 'Passer en paysage' : 'Passer en portrait'}
        onClick={() =>
          onChangeLayout({
            ...layout,
            orientation: layout.orientation === 'portrait' ? 'landscape' : 'portrait',
          })
        }
        style={btnBase}
      >
        <RotateCw size={12} />
        <span>{layout.orientation === 'portrait' ? 'Portrait' : 'Paysage'}</span>
      </button>

      {/* Thème feuille */}
      <button
        type="button"
        title={layout.paperTheme === 'paper' ? 'Thème papier blanc' : 'Thème de l’application'}
        onClick={() =>
          onChangeLayout({
            ...layout,
            paperTheme: layout.paperTheme === 'paper' ? 'app' : 'paper',
          })
        }
        style={btnBase}
      >
        {layout.paperTheme === 'paper' ? <Sun size={12} /> : <Moon size={12} />}
        <span>{layout.paperTheme === 'paper' ? 'Papier' : 'Thème'}</span>
      </button>

      {/* Séparation des pages */}
      <button
        type="button"
        title={separate ? 'Pages séparées (cliquer pour coller)' : 'Pages collées (cliquer pour séparer)'}
        onClick={() => onChangeLayout({ ...layout, separatePages: !separate })}
        style={{
          ...btnBase,
          border: separate ? '1px solid rgba(171, 241, 186, 0.45)' : '1px solid var(--border-subtle)',
          background: separate ? 'rgba(171, 241, 186, 0.14)' : 'var(--bg-surface)',
          color: separate ? 'var(--accent-hover)' : 'var(--text-primary)',
        }}
      >
        <SplitSquareVertical size={12} />
        <span>Séparées</span>
      </button>

      {/* Marges */}
      <button
        type="button"
        title="Configurer les marges (mm)"
        onClick={() => setOpenPopover((p) => (p === 'margins' ? null : 'margins'))}
        style={{
          ...btnBase,
          border: openPopover === 'margins' ? '1px solid var(--accent-default)' : '1px solid var(--border-subtle)',
        }}
      >
        <SlidersHorizontal size={12} />
        <span>Marges</span>
      </button>

      {/* En-tête & Pied de page */}
      <button
        type="button"
        title="Personnaliser en-tête et pied de page"
        onClick={() => setOpenPopover((p) => (p === 'headerFooter' ? null : 'headerFooter'))}
        style={{
          ...btnBase,
          border: openPopover === 'headerFooter' ? '1px solid var(--accent-default)' : '1px solid var(--border-subtle)',
        }}
      >
        <PanelTop size={12} />
        <span>En-tête / Pied</span>
      </button>

      {/* Zoom */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '2px',
          border: '1px solid var(--border-subtle)',
          borderRadius: '6px',
          background: 'var(--bg-surface)',
          padding: '0 3px',
          height: '26px',
        }}
      >
        <button
          type="button"
          title="Zoom arrière"
          onClick={() =>
            onChangeLayout({
              ...layout,
              zoom: Math.max(0.4, Number(((layout.zoom ?? effectiveZoom) - 0.1).toFixed(2))),
            })
          }
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            padding: '2px 4px',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <ZoomOut size={12} />
        </button>
        <button
          type="button"
          title="Réinitialiser le zoom (auto)"
          onClick={() => onChangeLayout({ ...layout, zoom: undefined })}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--text-primary)',
            fontSize: '11px',
            fontFamily: 'var(--font-mono)',
            cursor: 'pointer',
            padding: '0 4px',
          }}
        >
          {Math.round(effectiveZoom * 100)}%
        </button>
        <button
          type="button"
          title="Zoom avant"
          onClick={() =>
            onChangeLayout({
              ...layout,
              zoom: Math.min(1.6, Number(((layout.zoom ?? effectiveZoom) + 0.1).toFixed(2))),
            })
          }
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            padding: '2px 4px',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <ZoomIn size={12} />
        </button>
      </div>

      {/* Compteur de pages */}
      <span
        style={{
          fontSize: '11px',
          color: 'var(--text-dim)',
          fontFamily: 'var(--font-mono)',
          marginLeft: '2px',
        }}
      >
        {pageCount} p.
      </span>

      <div style={{ flex: 1 }} />

      {/* Exports pixel-par-pixel */}
      <button
        type="button"
        disabled={busyFormat !== null}
        onClick={() => handleExport('pdf')}
        title="Exporter en PDF pixel-par-pixel (Chromium)"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          height: '26px',
          padding: '0 9px',
          borderRadius: '6px',
          border: '1px solid rgba(171, 241, 186, 0.45)',
          background: 'rgba(171, 241, 186, 0.18)',
          color: 'var(--accent-hover)',
          fontSize: '11.5px',
          fontWeight: 600,
          cursor: busyFormat ? 'wait' : 'pointer',
        }}
      >
        <FileText size={12} />
        <span>{busyFormat === 'pdf' ? 'PDF…' : 'PDF'}</span>
      </button>

      <button
        type="button"
        disabled={busyFormat !== null}
        onClick={() => handleExport('png')}
        title="Exporter en images PNG pixel-par-pixel"
        style={{
          ...btnBase,
          fontWeight: 500,
          cursor: busyFormat ? 'wait' : 'pointer',
        }}
      >
        <ImageIcon size={12} />
        <span>{busyFormat === 'png' ? 'PNG…' : 'PNG'}</span>
      </button>

      <button
        type="button"
        disabled={busyFormat !== null}
        onClick={() => handleExport('html')}
        title="Exporter en HTML autonome avec polices embarquées"
        style={{
          ...btnBase,
          fontWeight: 500,
          cursor: busyFormat ? 'wait' : 'pointer',
        }}
      >
        <Globe size={12} />
        <span>{busyFormat === 'html' ? 'HTML…' : 'HTML'}</span>
      </button>

      {/* Retour mode flux */}
      <button
        type="button"
        onClick={() => onChangeLayout({ ...layout, mode: 'scroll' })}
        title="Revenir au mode flux continu"
        style={{
          ...btnBase,
          background: 'transparent',
          color: 'var(--text-secondary)',
        }}
      >
        <ScrollText size={12} />
        <span>Flux</span>
      </button>

      {/* Popover Marges */}
      {openPopover === 'margins' && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: '12px',
            width: '280px',
            padding: '12px',
            borderRadius: '10px',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-strong)',
            boxShadow: 'var(--shadow-menu)',
            zIndex: 1200,
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-dim)' }}>
            Marges de page (mm)
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            {[
              { label: 'Étroites (10)', mm: 10 },
              { label: 'Normales (18)', mm: 18 },
              { label: 'Larges (25)', mm: 25 },
            ].map((p) => (
              <button
                key={p.mm}
                type="button"
                onClick={() => setUniformMargin(p.mm)}
                style={{
                  flex: 1,
                  padding: '4px 6px',
                  fontSize: '11px',
                  borderRadius: '6px',
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            {(['top', 'bottom', 'left', 'right'] as const).map((side) => {
              const labels = { top: 'Haut', bottom: 'Bas', left: 'Gauche', right: 'Droite' };
              return (
                <label key={side} style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                  <span>{labels[side]} (mm)</span>
                  <input
                    type="number"
                    min={4}
                    max={50}
                    value={layout.marginsMm[side]}
                    onChange={(e) => {
                      const val = Math.max(4, Math.min(50, Number(e.target.value) || 0));
                      onChangeLayout({
                        ...layout,
                        marginsMm: { ...layout.marginsMm, [side]: val },
                      });
                    }}
                    style={{
                      height: '28px',
                      padding: '0 8px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      fontSize: '12px',
                    }}
                  />
                </label>
              );
            })}
          </div>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '11px', color: 'var(--text-secondary)' }}>
            <span>Écart visuel entre pages (px)</span>
            <input
              type="number"
              min={8}
              max={64}
              value={layout.pageGapPx ?? 24}
              onChange={(e) =>
                onChangeLayout({
                  ...layout,
                  pageGapPx: Math.max(8, Math.min(64, Number(e.target.value) || 24)),
                })
              }
              style={{
                height: '28px',
                padding: '0 8px',
                borderRadius: '6px',
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontSize: '12px',
              }}
            />
          </label>
        </div>
      )}

      {/* Popover En-tête & Pied de page */}
      {openPopover === 'headerFooter' && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: '12px',
            width: '340px',
            maxWidth: 'calc(100vw - 24px)',
            padding: '12px',
            borderRadius: '10px',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-strong)',
            boxShadow: 'var(--shadow-menu)',
            zIndex: 1200,
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', gap: '6px' }}>
            {(['header', 'footer'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setHfTab(tab)}
                style={{
                  flex: 1,
                  height: '28px',
                  borderRadius: '6px',
                  border: '1px solid var(--border-subtle)',
                  background: hfTab === tab ? 'var(--accent-transparent)' : 'var(--bg-surface)',
                  color: hfTab === tab ? 'var(--accent-hover)' : 'var(--text-secondary)',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {tab === 'header' ? 'En-tête (haut)' : 'Pied de page (bas)'}
              </button>
            ))}
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={activeHfCfg.enabled}
              onChange={(e) => updateHf({ enabled: e.target.checked })}
              style={{ accentColor: 'var(--accent-default)' }}
            />
            <span>Afficher {hfTab === 'header' ? 'l’en-tête' : 'le pied de page'}</span>
          </label>

          {activeHfCfg.enabled && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {(['left', 'center', 'right'] as const).map((slot) => {
                  const labels = { left: 'Gauche', center: 'Centre', right: 'Droite' };
                  return (
                    <label key={slot} style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                      <span>{labels[slot]}</span>
                      <input
                        type="text"
                        value={activeHfCfg[slot]}
                        placeholder="Texte ou {{title}}, {{page}}/{{pages}}, {{date}}"
                        onChange={(e) => updateHf({ [slot]: e.target.value })}
                        style={{
                          height: '28px',
                          padding: '0 8px',
                          borderRadius: '6px',
                          border: '1px solid var(--border-subtle)',
                          background: 'var(--bg-surface)',
                          color: 'var(--text-primary)',
                          fontSize: '12px',
                        }}
                      />
                    </label>
                  );
                })}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px' }}>
                <span style={{ fontSize: '10.5px', color: 'var(--text-dim)', marginRight: '4px' }}>Variables :</span>
                {TOKENS.map((t) => (
                  <button
                    key={t.token}
                    type="button"
                    onClick={() => updateHf({ center: activeHfCfg.center ? `${activeHfCfg.center} ${t.token}` : t.token })}
                    style={{
                      padding: '2px 6px',
                      borderRadius: '4px',
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-surface)',
                      color: 'var(--text-secondary)',
                      fontSize: '10.5px',
                      fontFamily: 'var(--font-mono)',
                      cursor: 'pointer',
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', alignItems: 'center' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                  <span>Taille (pt)</span>
                  <input
                    type="number"
                    min={6}
                    max={18}
                    step={0.5}
                    value={activeHfCfg.fontSizePt ?? 8.5}
                    onChange={(e) => updateHf({ fontSizePt: Math.max(6, Math.min(18, Number(e.target.value) || 8.5)) })}
                    style={{
                      height: '26px',
                      padding: '0 6px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      fontSize: '11.5px',
                    }}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                  <span>Couleur</span>
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                    <input
                      type="color"
                      value={activeHfCfg.color || '#52525b'}
                      onChange={(e) => updateHf({ color: e.target.value })}
                      style={{ width: '28px', height: '26px', border: 'none', background: 'transparent', cursor: 'pointer', padding: 0 }}
                    />
                    {activeHfCfg.color && (
                      <button
                        type="button"
                        onClick={() => updateHf({ color: '' })}
                        style={{ fontSize: '10.5px', color: 'var(--text-dim)', background: 'transparent', border: 'none', cursor: 'pointer' }}
                      >
                        Auto
                      </button>
                    )}
                  </div>
                </label>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(activeHfCfg.showBorder)}
                    onChange={(e) => updateHf({ showBorder: e.target.checked })}
                    style={{ accentColor: 'var(--accent-default)' }}
                  />
                  <span>Ligne de séparation</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={activeHfCfg.showOnFirstPage !== false}
                    onChange={(e) => updateHf({ showOnFirstPage: e.target.checked })}
                    style={{ accentColor: 'var(--accent-default)' }}
                  />
                  <span>Afficher sur la page 1</span>
                </label>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
