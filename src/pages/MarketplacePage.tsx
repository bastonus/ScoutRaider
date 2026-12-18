import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  User,
  LogOut,
  FolderOpen,
  Minus,
  Maximize2,
  X,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { useApp } from '../AppContext';
import { useViewport } from '../hooks';
import UnifiedResourceHub, { type UnifiedCategory } from '../components/panels/UnifiedResourceHub';
import MarketplaceLogoIcon from '../components/marketplace/MarketplaceLogoIcon';
import NotificationOverlay from '../components/map/NotificationOverlay';
import AppFooter from '../components/layout/AppFooter';
import AccountButton from '../components/layout/AccountButton';

export default function MarketplacePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const requestedCategory = (location.state as { initialCategory?: UnifiedCategory } | null)?.initialCategory;
  const isDedicatedMapsView = requestedCategory === 'maps';
  const resourcePageTitleByCategory: Record<UnifiedCategory, string> = {
    all: 'Ressources',
    maps: 'Cartographie',
    code: 'Codes & transmission',
    orchestration: 'Trames & étapes',
    theme: 'Thèmes & récits',
    routing: 'Ressources',
  };
  const resourcePageTitle = resourcePageTitleByCategory[requestedCategory ?? 'all'] ?? 'Ressources';
  const { user, isGuest, logout, setAuthModalOpen } = useAuth();
  const { dispatch } = useApp();
  const { isMobile } = useViewport();

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // No carnet is mounted on the standalone marketplace route: when a code is
  // inserted here, copy the encoded sample so it can be pasted in a document.
  useEffect(() => {
    const handleInsert = (event: Event) => {
      const detail = (event as CustomEvent)?.detail;
      const sample = typeof detail?.sampleText === 'string' ? detail.sampleText : '';
      if (sample && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(sample).catch(() => undefined);
      }
      dispatch({
        type: 'ADD_NOTIFICATION',
        message: sample
          ? 'Code copié — ouvrez un carnet pour l’insérer.'
          : 'Ouvrez un carnet pour insérer ce code.',
        notifType: 'success',
      });
    };
    window.addEventListener('scoutraider:insert-carnet-block', handleInsert);
    return () => window.removeEventListener('scoutraider:insert-carnet-block', handleInsert);
  }, [dispatch]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    if (userMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [userMenuOpen]);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/projects');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const handleWindowControl = (action: string) => {
    (window as any).electronAPI?.windowControl(action);
  };

  const headerLeftSlot = (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        paddingRight: '10px',
        borderRight: '1px solid var(--border-subtle)',
        flexShrink: 0,
        WebkitAppRegion: 'no-drag',
      } as any}
    >
      <button
        type="button"
        onClick={handleBack}
        className="sr-btn-ghost"
        title="Retour"
        aria-label="Retour"
        style={{
          height: '30px',
          padding: '0 8px',
          gap: '5px',
          color: 'var(--text-primary)',
          flexShrink: 0,
        }}
      >
        <ArrowLeft size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} aria-hidden="true" />
        <MarketplaceLogoIcon size={20} />
        <span
          className="sr-mkt-header-title"
          style={{
            fontSize: '13.5px',
            fontWeight: 650,
            lineHeight: 1,
            color: 'var(--text-primary)',
            letterSpacing: '-0.02em',
            whiteSpace: 'nowrap',
            display: 'inline-flex',
            alignItems: 'center',
          }}
        >
          {resourcePageTitle}
        </span>
      </button>
    </div>
  );

  const headerRightSlot = (
    <div
      className="sr-mkt-header-actions"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        flexShrink: 0,
        WebkitAppRegion: 'no-drag',
      } as any}
    >
      <AccountButton />

      {/* Electron window controls if desktop app */}
      {(window as any).electronAPI && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '2px', marginLeft: '4px' }}>
          <button
            type="button"
            className="btn-icon"
            aria-label="Réduire la fenêtre"
            onClick={() => handleWindowControl('minimize')}
          >
            <Minus size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="btn-icon"
            aria-label="Agrandir la fenêtre"
            onClick={() => handleWindowControl('maximize')}
          >
            <Maximize2 size={12} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="btn-icon"
            aria-label="Fermer la fenêtre"
            onClick={() => handleWindowControl('close')}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div
      style={{
        height: '100dvh',
        background: 'var(--bg-base)',
        color: 'var(--text-default)',
        fontFamily: 'var(--font-ui)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <NotificationOverlay />
      <main style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <UnifiedResourceHub
          disposition="page"
          isCompact={false}
          initialCategory={requestedCategory}
          lockedCategory={isDedicatedMapsView ? 'maps' : undefined}
          headerLeftSlot={headerLeftSlot}
          headerRightSlot={headerRightSlot}
        />
      </main>
      <AppFooter />
    </div>
  );
}
