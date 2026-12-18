import React, { useState, useRef, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom';
import MenuBar from './components/layout/MenuBar';
import ProjectWorkspace from './components/layout/ProjectWorkspace';
import RightSidebar from './components/layout/RightSidebar';
import NotificationOverlay from './components/map/NotificationOverlay';
import PreferencesModal from './components/panels/PreferencesModal';
import MarketplaceModal from './components/panels/MarketplaceModal';
import CodeCatalogModal from './components/panels/CodeCatalogModal';
import UnifiedResourceHub from './components/panels/UnifiedResourceHub';
import AuthModal from './components/panels/AuthModal';
import ProjectsDashboardModal from './components/panels/ProjectsDashboardModal';
import ShareModal from './components/panels/ShareModal';
import GuestSaveReminder from './components/panels/GuestSaveReminder';
import CommandPalette from './components/layout/CommandPalette';
import { useApp } from './AppContext';
import { useAuth } from './AuthContext';
import { useViewport, usePersistentState, useBottomSheetDrag } from './hooks';
import { useCollabSync } from './collab/useCollabSync';

export type ViewMode = 'map' | 'text' | 'split';

export type SectionId = 'layers' | 'orchestration' | 'themes' | 'modules' | 'maps' | 'export';

function App() {
  const navigate = useNavigate();
  const { isMobile, isTablet: isMobileOrTablet } = useViewport();

  const [rightSidebarOpen, setRightSidebarOpen] = usePersistentState<boolean>('sr-right-sidebar-open-v1', false);
  const resourcesSheetDrag = useBottomSheetDrag(() => setRightSidebarOpen(false));
  const [, setActiveRightSection] = useState<SectionId>('layers');
  // L'éditeur d'énigmes est l'entrée principale : un nouveau document s'ouvre
  // sur le texte, la carte restant disponible à la demande (et toujours à
  // gauche du texte en vue scindée).
  const [viewMode, setViewMode] = usePersistentState<ViewMode>('sr-view-mode-v1', 'text');
  const [mobilePane, setMobilePane] = usePersistentState<'map' | 'text' | 'market'>('sr-mobile-pane-v1', 'text');
  const [lastSingleView, setLastSingleView] = usePersistentState<'map' | 'text'>('sr-last-single-view-v1', 'text');
  const [shareInitialTab, setShareInitialTab] = useState<'share' | 'export'>('share');
  const [preferencesModalOpen, setPreferencesModalOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [marketplaceModalOpen, setMarketplaceModalOpen] = useState(false);
  const [catalogModalState, setCatalogModalState] = useState<{
    open: boolean;
    entryId: string | null;
    tab: 'catalog' | 'workbench';
  }>({ open: false, entryId: null, tab: 'catalog' });
  const { 
    authModalOpen, 
    setAuthModalOpen, 
    projectsModalOpen, 
    setProjectsModalOpen,
    shareModalOpen,
    setShareModalOpen,
    currentProjectRole,
    user,
  } = useAuth();
  const isReadOnly = currentProjectRole === 'viewer';

  const [rightWidth, setRightWidth] = usePersistentState<number>('sr-right-width-v1', 460);
  const rightResizing = useRef(false);

  // Toujours un seul écran sur mobile : carte, carnet ou marketplace.
  const mobileMarketActive = isMobile && mobilePane === 'market';
  const effectiveViewMode: ViewMode = isMobile
    ? (mobilePane === 'market' ? 'map' : mobilePane)
    : viewMode;

  const handleViewModeChange = useCallback((mode: ViewMode) => {
    if (isMobile) {
      if (mode === 'split') {
        setMobilePane(lastSingleView);
      } else {
        setMobilePane(mode);
        setLastSingleView(mode);
      }
      return;
    }
    if (mode !== 'split') setLastSingleView(mode);
    setViewMode(mode);
  }, [isMobile, lastSingleView, setLastSingleView, setMobilePane, setViewMode]);

  // Ouvrir les ressources depuis la carte seule réaffiche aussi le carnet :
  // le texte reste l'ancre centrale de la disposition.
  const openResources = useCallback(() => {
    setRightSidebarOpen(true);
    if (!isMobile && effectiveViewMode === 'map') handleViewModeChange('split');
  }, [isMobile, effectiveViewMode, handleViewModeChange, setRightSidebarOpen]);

  const toggleResources = useCallback(() => {
    if (rightSidebarOpen) {
      setRightSidebarOpen(false);
    } else {
      openResources();
    }
  }, [rightSidebarOpen, openResources, setRightSidebarOpen]);
  const toggleResourcesRef = useRef(toggleResources);
  toggleResourcesRef.current = toggleResources;

  // Permet aux raccourcis « Créer un code » de l'accueil d'ouvrir un document
  // sans carte, sans dépendre de l'état local de la page d'accueil.
  useEffect(() => {
    const handleSetViewMode = (e: Event) => {
      const mode = (e as CustomEvent)?.detail?.mode;
      if (mode === 'map' || mode === 'text' || mode === 'split') {
        handleViewModeChange(mode);
      }
    };
    window.addEventListener('scoutraider:set-view-mode', handleSetViewMode);
    return () => window.removeEventListener('scoutraider:set-view-mode', handleSetViewMode);
  }, [handleViewModeChange]);

  // Ferme automatiquement le panneau Marketplace desktop quand la zone
  // principale devient trop étroite. Sur mobile/tablette, le panneau est une
  // bottom-sheet : il reste piloté par l'utilisateur.
  useEffect(() => {
    if (!rightSidebarOpen || isMobileOrTablet) return;
    const closeIfTooNarrow = () => {
      if (window.innerWidth - rightWidth < 600) {
        setRightSidebarOpen(false);
      }
    };
    closeIfTooNarrow();
    window.addEventListener('resize', closeIfTooNarrow);
    return () => window.removeEventListener('resize', closeIfTooNarrow);
  }, [rightSidebarOpen, isMobileOrTablet, rightWidth, setRightSidebarOpen]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (rightResizing.current) {
        setRightWidth(Math.max(200, Math.min(600, window.innerWidth - e.clientX)));
      }
    };
    const handleMouseUp = () => {
      rightResizing.current = false;
      document.body.style.cursor = 'default';
    };
    
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const { state, dispatch } = useApp();

  // Ouverture de la marketplace depuis n'importe quel panneau (ex. fonds de carte).
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent).detail as
        | { category?: 'all' | 'maps' | 'routing' | 'code' | 'orchestration' | 'theme' }
        | undefined;
      dispatch({ type: 'SET_MARKETPLACE_NAV', patch: { activeCategory: detail?.category || 'maps' } });
      setMarketplaceModalOpen(true);
      if (isMobileOrTablet) setMobilePane('market');
    };
    window.addEventListener('scoutraider:open-marketplace', handler as EventListener);
    return () => window.removeEventListener('scoutraider:open-marketplace', handler as EventListener);
  }, [dispatch, isMobileOrTablet, setMobilePane]);

  useCollabSync({
    documentId: state.cloud_project_id,
    state,
    dispatch,
    user,
    role: currentProjectRole,
  });

  // Keep document title synchronized with package version
  useEffect(() => {
    const version = typeof __APP_VERSION__ !== 'undefined' ? `v${__APP_VERSION__}` : 'v0.3.14';
    const title = state.document_title || 'Carnet sans titre';
    document.title = `${title} — ScoutRaider ${version}`;
  }, [state.document_title]);

  // Keyboard shortcuts for panel toggling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
        if (e.ctrlKey) {
            if (e.key === '[') {
                e.preventDefault();
                window.dispatchEvent(new CustomEvent('scoutraider:toggle-route-panel'));
            } else if (e.key === ']') {
                e.preventDefault();
                toggleResourcesRef.current();
            }
        }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const toggleSidebar = (side: 'left' | 'right') => {
    if (side === 'left') {
      window.dispatchEvent(new CustomEvent('scoutraider:toggle-route-panel'));
    } else if (side === 'right') {
      toggleResources();
    }
  };

  // Global listener for Documentation & Code Catalog pop-up + insert-into-carnet visibility
  useEffect(() => {
    const handleOpenCatalog = (e: Event) => {
      const detail = (e as CustomEvent)?.detail || {};
      setCatalogModalState({
        open: true,
        entryId: detail.catalogId || null,
        tab: detail.tab === 'workbench' ? 'workbench' : 'catalog',
      });
    };
    const handleInsertCarnet = () => {
      if (isMobile) handleViewModeChange('text');
      else setViewMode((curr) => (curr === 'map' ? 'split' : curr));
    };
    window.addEventListener('scoutraider:open-catalog', handleOpenCatalog);
    window.addEventListener('scoutraider:insert-carnet-block', handleInsertCarnet);
    return () => {
      window.removeEventListener('scoutraider:open-catalog', handleOpenCatalog);
      window.removeEventListener('scoutraider:insert-carnet-block', handleInsertCarnet);
    };
  }, [isMobile, handleViewModeChange]);

  const openSharePanel = useCallback((tab: 'share' | 'export') => {
    setShareInitialTab(tab);
    setShareModalOpen(true);
  }, [setShareModalOpen]);

  useEffect(() => {
    if (!shareModalOpen) setShareInitialTab('share');
  }, [shareModalOpen]);

  const handleExportRequest = useCallback(() => {
    openSharePanel('export');
  }, [openSharePanel]);

  useEffect(() => {
    const h = () => openSharePanel('export');
    window.addEventListener('scoutraider:open-export', h);
    return () => window.removeEventListener('scoutraider:open-export', h);
  }, [openSharePanel]);

  // Global Ctrl+E
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        openSharePanel('export');
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [openSharePanel]);

  // Global Ctrl+, (Preferences)
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        setPreferencesModalOpen(true);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  // Global Ctrl+M (Marketplace)
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        if (isMobile) setMobilePane('market');
        else navigate('/marketplace');
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [navigate, isMobile, setMobilePane]);

  // Global Ctrl+K (Command Palette)
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  // Global Quick Shortcuts for views, route inversion, and tools
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      // View switching: Ctrl+1 (or Digit1), Ctrl+2 (or Digit2), Ctrl+3 (or Digit3)
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
        if (e.key === '1' || e.code === 'Digit1') {
          e.preventDefault();
          handleViewModeChange('map');
          return;
        }
        if (e.key === '2' || e.code === 'Digit2') {
          e.preventDefault();
          handleViewModeChange('text');
          return;
        }
        if (e.key === '3' || e.code === 'Digit3') {
          e.preventDefault();
          handleViewModeChange('split');
          return;
        }
      }

      // Quick actions (only when not typing in text fields)
      if (!isInput) {
        // Ctrl+I: Invert route
        if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'i') {
          e.preventDefault();
          dispatch({ type: 'INVERT_ROUTE' });
          return;
        }
        // Ctrl+Shift+A: Toggle Elevation profile
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
          e.preventDefault();
          dispatch({ type: 'TOGGLE_ELEVATION_PROFILE' });
          return;
        }
        // Ctrl+Shift+M: Toggle General Map in carnet
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'm') {
          e.preventDefault();
          dispatch({ type: 'TOGGLE_GENERAL_MAP' });
          return;
        }
        // Ctrl+Shift+P: Toggle POIs
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
          e.preventDefault();
          dispatch({ type: 'TOGGLE_POIS_ON_MAP' });
          return;
        }
        // Ctrl+Shift+D: Toggle Dangers
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
          e.preventDefault();
          dispatch({ type: 'TOGGLE_DANGERS_ON_MAP' });
          return;
        }
        // Alt+S: Toggle Carnet Participant / Solution view
        if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 's') {
          e.preventDefault();
          dispatch({ type: 'SET_CARNET_VIEW', view: state.carnet_view === 'participant' ? 'solution' : 'participant' });
          return;
        }
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [dispatch, state.carnet_view, handleViewModeChange]);

  // En lecture seule, on neutralise les raccourcis d'édition et les champs
  // éditables du carnet (les outils visibles sont déjà masqués par CSS).
  useEffect(() => {
    if (!isReadOnly) return;
    const isEditable = (el: HTMLElement | null) =>
      Boolean(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable));
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (isEditable(target) && target?.closest('[data-textual-pane="true"]')) {
        target.blur();
        e.preventDefault();
        return;
      }
      if (isEditable(target)) return;
      const key = e.key.toLowerCase();
      const modified = e.ctrlKey || e.metaKey || e.altKey;
      if ((modified && key === 'i') || (!modified && ['p', 'h', 'n', 'a', 'r', 'z', 'x', 'b', 't'].includes(key))) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (isEditable(target) && target?.closest('[data-textual-pane="true"]')) {
        target.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('focusin', onFocusIn, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('focusin', onFocusIn, true);
    };
  }, [isReadOnly]);

  return (
    <div className={`app-shell${isReadOnly ? ' sr-read-only' : ''}`} style={{ 
      height: 'var(--sr-vvh, 100dvh)', 
      minHeight: 0,
      display: 'flex', 
      flexDirection: 'column', 
      overflow: 'hidden',
      background: 'var(--bg-base)'
    }}>
      <MenuBar 
        onToggleSidebar={toggleSidebar} 
        rightSidebarOpen={rightSidebarOpen}
        viewMode={effectiveViewMode} 
        onViewModeChange={handleViewModeChange} 
        onExport={handleExportRequest} 
        onPreferencesOpen={() => setPreferencesModalOpen(true)}
        onSetRightSection={setActiveRightSection}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        marketplaceActive={mobileMarketActive}
        onOpenMarketplace={() => {
          if (isMobile) {
            setRightSidebarOpen(false);
            setMobilePane('market');
          } else {
            navigate('/marketplace');
          }
        }}
      />
      
      <div style={{ flex: 1, display: 'flex', minHeight: 0, overflow: 'hidden' }}>

        {/* MAIN WORKSPACE */}
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden', position: 'relative' }}>
          {mobileMarketActive ? (
            <div className="sr-mkt-mobile-page">
              <UnifiedResourceHub
                disposition="embedded"
                isCompact={false}
                onPreferencesOpen={() => setPreferencesModalOpen(true)}
              />
            </div>
          ) : (
            <ProjectWorkspace 
              onExport={handleExportRequest} 
              viewMode={effectiveViewMode} 
              onViewModeChange={handleViewModeChange}
              onToggleSidebar={toggleSidebar} 
              rightSidebarOpen={rightSidebarOpen} 
            />
          )}
        </main>

        {/* DESKTOP RIGHT SIDEBAR: Ressources */}
        {!isMobileOrTablet && rightSidebarOpen && (
          <>
            {/* Right Resizer */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Redimensionner le panneau Ressources"
              aria-valuenow={rightWidth}
              aria-valuemin={200}
              aria-valuemax={600}
              tabIndex={0}
              onMouseDown={(e) => { e.preventDefault(); rightResizing.current = true; document.body.style.cursor = 'col-resize'; }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') { e.preventDefault(); setRightWidth(w => Math.min(600, w + 24)); }
                if (e.key === 'ArrowRight') { e.preventDefault(); setRightWidth(w => Math.max(200, w - 24)); }
              }}
              className="sr-split-resizer"
              style={{ width: '4px', cursor: 'col-resize', zIndex: 10, marginLeft: '-2px', marginRight: '-2px' }}
            />
            <RightSidebar
              width={rightWidth}
              onClose={() => setRightSidebarOpen(false)}
              onMarketplaceOpen={() => setMarketplaceModalOpen(true)}
              onPreferencesOpen={() => setPreferencesModalOpen(true)}
            />
          </>
        )}

      </div>

      {/* MOBILE / TABLET BOTTOM SHEET (CALQUES PURE: NO TITLES, NO BUTTONS, NO DIVIDERS ABOVE) */}
      {isMobileOrTablet && rightSidebarOpen && !mobileMarketActive && (
        <>
          <div className="bottom-sheet-backdrop" onClick={() => setRightSidebarOpen(false)} aria-hidden="true" />
          <div className="bottom-sheet-panel" role="dialog" aria-modal="true" aria-label="Marketplace et Ressources" style={resourcesSheetDrag.sheetStyle}>
            <button
              type="button"
              className="bottom-sheet-handle-zone"
              onClick={() => setRightSidebarOpen(false)}
              aria-label="Fermer le volet"
              style={{ width: '100%', background: 'transparent', border: 'none' }}
              {...resourcesSheetDrag.handleProps}
            >
              <div className="bottom-sheet-handle-bar" />
            </button>
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}>
              <RightSidebar width="100%" />
            </div>
          </div>
        </>
      )}

      {/* Global Notifications */}
      <NotificationOverlay />

      {/* Marketplace Modal (Desktop) */}
      {marketplaceModalOpen && <MarketplaceModal onClose={() => setMarketplaceModalOpen(false)} />}

      {/* Documentation & Code Catalog Modal */}
      {catalogModalState.open && (
        <CodeCatalogModal
          initialEntryId={catalogModalState.entryId}
          initialTab={catalogModalState.tab}
          onClose={() => setCatalogModalState((prev) => ({ ...prev, open: false }))}
        />
      )}

      {/* Export Modal */}
      {/* Export accessible via la fenêtre Partage/Export draggable */}
      {shareModalOpen && (
        <ShareModal
          initialTab={shareInitialTab}
          onClose={() => setShareModalOpen(false)}
        />
      )}

      {/* Preferences Modal */}
      {preferencesModalOpen && <PreferencesModal onClose={() => setPreferencesModalOpen(false)} />}

      {/* Command Palette (Ctrl+K) */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onViewModeChange={handleViewModeChange}
        onExport={handleExportRequest}
        onPreferencesOpen={() => setPreferencesModalOpen(true)}
      />

      {/* Cloud Auth, Workspace, Access Control & Share Modals */}
      {authModalOpen && <AuthModal onClose={() => setAuthModalOpen(false)} />}
      {projectsModalOpen && <ProjectsDashboardModal onClose={() => setProjectsModalOpen(false)} />}

      {/* Rappel de sauvegarde pour les documents créés sans compte */}
      <GuestSaveReminder />
    </div>
  );
}

export default App;
