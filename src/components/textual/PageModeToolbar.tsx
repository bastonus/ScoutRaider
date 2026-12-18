import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import {
  Sun,
  Moon,
  SlidersHorizontal,
  PanelTop,
  PanelLeft,
  PanelRight,
  SplitSquareVertical,
  ChevronDown,
  Check,
  Settings2,
  Eye,
  RectangleVertical,
  RectangleHorizontal,
  BookOpen,
  ScrollText,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
} from 'lucide-react';
import type { ViewMode } from '../../App';
import {
  DEFAULT_PAGE_FOOTER,
  DEFAULT_PAGE_HEADER,
  type CarnetPageLayout,
  type PageFormatId,
  type PageHeaderFooterConfig,
} from '../../logic/carnetTypes';
import { PAGE_FORMAT_DIMENSIONS_MM, resolvePageGapPx } from '../../logic/PageExportEngine';

interface PageModeToolbarProps {
  layout: CarnetPageLayout;
  onChangeLayout: (next: CarnetPageLayout) => void;
  viewMode?: ViewMode;
  onViewModeChange?: (mode: ViewMode) => void;
  showExpand?: boolean;
  onToggleSidebar?: (side: 'left' | 'right') => void;
  rightSidebarOpen?: boolean;
}

const TOKENS = [
  { label: 'Titre', token: '{{title}}' },
  { label: 'Page', token: '{{page}}' },
  { label: 'Total', token: '{{pages}}' },
  { label: 'Date', token: '{{date}}' },
];

type PopoverId = 'margins' | 'headerFooter' | 'display' | 'pageSettings' | null;

const MENU_ITEM: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  width: '100%',
  padding: '7px 8px',
  borderRadius: '7px',
  border: 'none',
  background: 'transparent',
  color: 'var(--text-primary)',
  fontSize: '12px',
  fontWeight: 500,
  cursor: 'pointer',
  textAlign: 'left',
  whiteSpace: 'nowrap',
};

export default function PageModeToolbar({
  layout,
  onChangeLayout,
  viewMode = 'split',
  onViewModeChange,
  showExpand = false,
  onToggleSidebar,
  rightSidebarOpen = false,
}: PageModeToolbarProps) {
  const [openPopover, setOpenPopover] = useState<PopoverId>(null);
  const [hfTab, setHfTab] = useState<'header' | 'footer'>('header');
  const [compact, setCompact] = useState(false);
  const toolbarRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = toolbarRef.current;
    if (!el) return;
    const measure = () => setCompact(el.clientWidth > 0 && el.clientWidth < 720);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!openPopover) return;
    const onDown = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPopover(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [openPopover]);

  const separate = layout.separatePages !== false;
  const paper = layout.paperTheme === 'paper';
  const portrait = layout.orientation === 'portrait';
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

  const toggleOrientation = () => {
    onChangeLayout({ ...layout, orientation: portrait ? 'landscape' : 'portrait' });
  };

  const togglePaper = () => {
    onChangeLayout({ ...layout, paperTheme: paper ? 'app' : 'paper' });
  };

  const toggleSeparate = () => {
    onChangeLayout({ ...layout, separatePages: !separate });
  };

  const formatLabel = (fmt: PageFormatId) => (fmt === 'letter' ? 'Letter' : fmt);

  const applyInlineFormat = (action: 'bold' | 'italic' | 'underline' | 'strikeThrough' | 'code') => {
    window.dispatchEvent(new CustomEvent('scoutraider:inline-format', { detail: { action } }));
  };

  // La carte est ouverte dès qu'on n'est pas seul sur le carnet (elle occupe
  // alors le volet gauche). Le carnet reste toujours l'ancre centrale.
  const mapOpen = viewMode !== 'text';

  return (
    <div
      ref={toolbarRef}
      data-no-export="true"
      className="sr-page-toolbar"
      aria-label="Mise en page du carnet"
    >
      {/* Colonne centrée, alignée sur la colonne de contenu du carnet (760 px,
          mêmes marges). La barre garde son fond et sa bordure pleine largeur. */}
      <div className="sr-page-toolbar-inner">
      {/* ── Groupe gauche : page ─────────────────────────────────────────── */}
      {layout.mode === 'page' && (
      <div className="sr-page-group sr-page-group-page">
        {compact ? (
          <button
            type="button"
            className={`sr-page-btn-labeled sr-page-compact-btn${openPopover === 'pageSettings' ? ' is-open' : ''}`}
            aria-haspopup="menu"
            aria-expanded={openPopover === 'pageSettings'}
            onClick={() => setOpenPopover((p) => (p === 'pageSettings' ? null : 'pageSettings'))}
            title="Réglages de page (format, orientation, marges, en-tête)"
          >
            <Settings2 size={14} aria-hidden="true" />
            <span>Page</span>
            <ChevronDown size={12} aria-hidden="true" />
          </button>
        ) : (
          <>
            <select
              aria-label="Format de page"
              value={layout.format}
              title={PAGE_FORMAT_DIMENSIONS_MM[layout.format]?.label ?? 'Format de page'}
              onChange={(e) =>
                onChangeLayout({ ...layout, format: e.target.value as PageFormatId })
              }
              className="sr-page-select"
            >
              {(Object.keys(PAGE_FORMAT_DIMENSIONS_MM) as PageFormatId[]).map((fmt) => (
                <option key={fmt} value={fmt}>
                  {formatLabel(fmt)}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="sr-page-icon-btn"
              title={`Orientation : ${portrait ? 'Portrait' : 'Paysage'} — cliquer pour basculer`}
              aria-label={`Orientation : ${portrait ? 'Portrait' : 'Paysage'}`}
              onClick={toggleOrientation}
            >
              {portrait ? (
                <RectangleVertical size={14} aria-hidden="true" />
              ) : (
                <RectangleHorizontal size={14} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              className={`sr-page-icon-btn${openPopover === 'margins' ? ' is-open' : ''}`}
              title="Marges de page (mm)"
              aria-label="Marges de page"
              aria-haspopup="dialog"
              aria-expanded={openPopover === 'margins'}
              onClick={() => setOpenPopover((p) => (p === 'margins' ? null : 'margins'))}
            >
              <SlidersHorizontal size={14} aria-hidden="true" />
            </button>

            <button
              type="button"
              className={`sr-page-icon-btn${openPopover === 'headerFooter' ? ' is-open' : ''}`}
              title="En-tête et pied de page"
              aria-label="En-tête et pied de page"
              aria-haspopup="dialog"
              aria-expanded={openPopover === 'headerFooter'}
              onClick={() => setOpenPopover((p) => (p === 'headerFooter' ? null : 'headerFooter'))}
            >
              <PanelTop size={14} aria-hidden="true" />
            </button>

            <button
              type="button"
              className={`sr-page-icon-btn${openPopover === 'display' ? ' is-open' : ''}`}
              title="Options d’affichage : papier, pages séparées"
              aria-label="Options d’affichage"
              aria-haspopup="menu"
              aria-expanded={openPopover === 'display'}
              onClick={() => setOpenPopover((p) => (p === 'display' ? null : 'display'))}
            >
              <Eye size={14} aria-hidden="true" />
            </button>
          </>
        )}
      </div>
      )}

      {/* ── Groupe affichage : avec pages / sans pages, dans son propre groupe
           pour ne pas être confondu avec les volets Carte / Ressources ────── */}
      <div className="sr-page-group sr-page-group-mode">
        <button
          type="button"
          aria-pressed={layout.mode === 'page'}
          onClick={() => onChangeLayout({ ...layout, mode: layout.mode === 'page' ? 'scroll' : 'page' })}
          title={layout.mode === 'page' ? 'Afficher sans pages (flux continu)' : 'Afficher avec des pages (A4)'}
          aria-label={layout.mode === 'page' ? 'Passer en affichage sans pages' : 'Passer en affichage avec pages'}
          className="sr-page-mode-btn"
        >
          {layout.mode === 'page' ? (
            <BookOpen size={15} strokeWidth={2.2} aria-hidden="true" />
          ) : (
            <ScrollText size={15} strokeWidth={2.2} aria-hidden="true" />
          )}
          <span className="sr-page-mode-label">
            {layout.mode === 'page' ? 'Avec pages' : 'Sans pages'}
          </span>
        </button>
      </div>

      {/* ── Groupe mise en forme : visible seulement si la largeur le permet ── */}
      <div className="sr-page-group sr-page-group-format" role="group" aria-label="Mise en forme du texte">
        <button type="button" className="sr-page-icon-btn" title="Gras (Ctrl+B)" aria-label="Gras" onClick={() => applyInlineFormat('bold')}>
          <Bold size={14} aria-hidden="true" />
        </button>
        <button type="button" className="sr-page-icon-btn" title="Italique (Ctrl+I)" aria-label="Italique" onClick={() => applyInlineFormat('italic')}>
          <Italic size={14} aria-hidden="true" />
        </button>
        <button type="button" className="sr-page-icon-btn" title="Souligné (Ctrl+U)" aria-label="Souligné" onClick={() => applyInlineFormat('underline')}>
          <Underline size={14} aria-hidden="true" />
        </button>
        <button type="button" className="sr-page-icon-btn" title="Barré" aria-label="Barré" onClick={() => applyInlineFormat('strikeThrough')}>
          <Strikethrough size={14} aria-hidden="true" />
        </button>
        <button type="button" className="sr-page-icon-btn" title="Code" aria-label="Code" onClick={() => applyInlineFormat('code')}>
          <Code size={14} aria-hidden="true" />
        </button>
      </div>

      {/* ── Groupe volets : carte (gauche) et ressources (droite) ─────────── */}
      {((showExpand && onViewModeChange) || onToggleSidebar) && (
        <div className="sr-page-group sr-page-group-panels" role="group" aria-label="Panneaux latéraux">
          {showExpand && onViewModeChange && (
            <button
              type="button"
              aria-pressed={mapOpen}
              onClick={() => onViewModeChange(mapOpen ? 'text' : 'split')}
              title={mapOpen ? 'Masquer la carte' : 'Afficher la carte à côté du texte'}
              aria-label={mapOpen ? 'Masquer la carte' : 'Afficher la carte'}
              className="sr-page-icon-btn sr-page-panel-btn"
              data-sr-toolbar-action="panel-left"
            >
              <PanelLeft size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
          {onToggleSidebar && (
            <button
              type="button"
              aria-pressed={rightSidebarOpen}
              onClick={() => onToggleSidebar('right')}
              title={rightSidebarOpen ? 'Masquer les ressources' : 'Afficher les ressources'}
              aria-label={rightSidebarOpen ? 'Masquer les ressources' : 'Afficher les ressources'}
              className="sr-page-icon-btn sr-page-panel-btn"
              data-sr-toolbar-action="panel-right"
            >
              <PanelRight size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* ── Menu affichage ───────────────────────────────────────────────── */}
      {openPopover === 'display' && (
        <div className="sr-page-menu" role="menu" aria-label="Options d’affichage">
          <div className="sr-page-menu-title">Affichage</div>
          <button type="button" role="menuitemcheckbox" aria-checked={paper} className="sr-page-menu-item" onClick={togglePaper}>
            {paper ? <Sun size={14} aria-hidden="true" /> : <Moon size={14} aria-hidden="true" />}
            <span className="sr-page-menu-label">Papier blanc</span>
            {paper && <Check size={14} className="sr-page-menu-check" aria-hidden="true" />}
          </button>
          <button type="button" role="menuitemcheckbox" aria-checked={separate} className="sr-page-menu-item" onClick={toggleSeparate}>
            <SplitSquareVertical size={14} aria-hidden="true" />
            <span className="sr-page-menu-label">Pages séparées</span>
            {separate && <Check size={14} className="sr-page-menu-check" aria-hidden="true" />}
          </button>
        </div>
      )}

      {/* ── Popover compact : réglages de page ───────────────────────────── */}
      {openPopover === 'pageSettings' && (
        <div className="sr-page-popover sr-page-popover-left" role="dialog" aria-label="Réglages de page">
          <div className="sr-page-popover-title">Réglages de page</div>

          <label className="sr-page-field">
            <span>Format</span>
            <select
              aria-label="Format de page"
              value={layout.format}
              onChange={(e) => onChangeLayout({ ...layout, format: e.target.value as PageFormatId })}
              className="sr-page-select sr-page-select-wide"
            >
              {(Object.keys(PAGE_FORMAT_DIMENSIONS_MM) as PageFormatId[]).map((fmt) => (
                <option key={fmt} value={fmt}>
                  {PAGE_FORMAT_DIMENSIONS_MM[fmt].label}
                </option>
              ))}
            </select>
          </label>

          <div className="sr-page-field">
            <span>Orientation</span>
            <div className="sr-page-segmented">
              <button type="button" aria-pressed={portrait} onClick={() => onChangeLayout({ ...layout, orientation: 'portrait' })}>
                <RectangleVertical size={13} aria-hidden="true" /> Portrait
              </button>
              <button type="button" aria-pressed={!portrait} onClick={() => onChangeLayout({ ...layout, orientation: 'landscape' })}>
                <RectangleHorizontal size={13} aria-hidden="true" /> Paysage
              </button>
            </div>
          </div>

          <div className="sr-page-popover-row">
            <button type="button" className="sr-page-btn-labeled" onClick={() => setOpenPopover('margins')}>
              <SlidersHorizontal size={14} aria-hidden="true" /> Marges
            </button>
            <button type="button" className="sr-page-btn-labeled" onClick={() => setOpenPopover('headerFooter')}>
              <PanelTop size={14} aria-hidden="true" /> En-tête / Pied
            </button>
          </div>

          <button type="button" role="menuitemcheckbox" aria-checked={paper} className="sr-page-menu-item" onClick={togglePaper}>
            {paper ? <Sun size={14} aria-hidden="true" /> : <Moon size={14} aria-hidden="true" />}
            <span className="sr-page-menu-label">Papier blanc</span>
            {paper && <Check size={14} className="sr-page-menu-check" aria-hidden="true" />}
          </button>
          <button type="button" role="menuitemcheckbox" aria-checked={separate} className="sr-page-menu-item" onClick={toggleSeparate}>
            <SplitSquareVertical size={14} aria-hidden="true" />
            <span className="sr-page-menu-label">Pages séparées</span>
            {separate && <Check size={14} className="sr-page-menu-check" aria-hidden="true" />}
          </button>
        </div>
      )}

      {/* ── Popover Marges ───────────────────────────────────────────────── */}
      {openPopover === 'margins' && (
        <div className="sr-page-popover sr-page-popover-left sr-page-popover-margins" role="dialog" aria-label="Marges de page">
          <div className="sr-page-popover-title">Marges de page (mm)</div>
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
                className="sr-page-chip"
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
                    className="sr-page-input"
                  />
                </label>
              );
            })}
          </div>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '11px', color: 'var(--text-secondary)' }}>
            <span>Écart visuel entre pages (px)</span>
            <input
              type="number"
              min={16}
              max={64}
              value={resolvePageGapPx(layout)}
              onChange={(e) =>
                onChangeLayout({
                  ...layout,
                  pageGapPx: Math.max(16, Math.min(64, Number(e.target.value) || 24)),
                })
              }
              className="sr-page-input"
            />
          </label>
        </div>
      )}

      {/* ── Popover En-tête & Pied de page ───────────────────────────────── */}
      {openPopover === 'headerFooter' && (
        <div className="sr-page-popover sr-page-popover-left sr-page-popover-hf" role="dialog" aria-label="En-tête et pied de page">
          <div className="sr-page-popover-title">En-tête &amp; pied de page</div>
          <div style={{ display: 'flex', gap: '6px' }}>
            {(['header', 'footer'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setHfTab(tab)}
                className={`sr-page-chip${hfTab === tab ? ' is-active' : ''}`}
                style={{ flex: 1 }}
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
                        className="sr-page-input"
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
                    className="sr-page-token"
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
                    className="sr-page-input"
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
    </div>
  );
}
