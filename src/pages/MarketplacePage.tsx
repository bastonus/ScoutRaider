import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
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
import UnifiedResourceHub from '../components/panels/UnifiedResourceHub';
import MarketplaceLogoIcon from '../components/marketplace/MarketplaceLogoIcon';
import NotificationOverlay from '../components/map/NotificationOverlay';

export default function MarketplacePage() {
  const navigate = useNavigate();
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
          Marketplace
        </span>
      </button>
    </div>
  );

  const headerRightSlot = (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        flexShrink: 0,
        WebkitAppRegion: 'no-drag',
      } as any}
    >
      <div style={{ position: 'relative' }} ref={userMenuRef}>
        {!isGuest && user ? (
          <button
            type="button"
            className="sr-btn-secondary"
            onClick={() => setUserMenuOpen((prev) => !prev)}
            aria-expanded={userMenuOpen}
            aria-haspopup="menu"
            title={`Connecté en tant que ${user.username}`}
            style={{ padding: '0 10px 0 6px', height: '30px' }}
          >
            <span
              style={{
                width: '20px',
                height: '20px',
                borderRadius: '50%',
                background: 'var(--bg-hover)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-primary)',
                fontSize: '11px',
                fontWeight: 700,
              }}
            >
              {user.username.charAt(0).toUpperCase()}
            </span>
            {!isMobile && <span>{user.username}</span>}
          </button>
        ) : (
          <button
            type="button"
            className="sr-btn-neutral"
            onClick={() => setAuthModalOpen(true)}
            style={{
              height: '30px',
              padding: '0 12px',
            }}
          >
            <User size={14} aria-hidden="true" />
            <span>Connexion</span>
          </button>
        )}

        {userMenuOpen && !isGuest && user && (
          <div
            role="menu"
            style={{
              position: 'absolute',
              top: 'calc(100% + 6px)',
              right: 0,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '10px',
              boxShadow: 'var(--shadow-lg)',
              minWidth: '170px',
              padding: '4px 0',
              zIndex: 3500,
            }}
          >
            <button
              type="button"
              role="menuitem"
              className="sr-menu-item"
              onClick={() => {
                navigate('/projects');
                setUserMenuOpen(false);
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <FolderOpen size={13} color="var(--text-dim)" aria-hidden="true" />
                Mes projets
              </span>
            </button>
            <div role="separator" style={{ height: '1px', background: 'var(--border-subtle)', margin: '4px 0' }} />
            <button
              type="button"
              role="menuitem"
              className="sr-menu-item"
              onClick={() => {
                handleLogout();
                setUserMenuOpen(false);
              }}
              style={{ color: 'var(--semantic-danger)' }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <LogOut size={13} aria-hidden="true" />
                Se déconnecter
              </span>
            </button>
          </div>
        )}
      </div>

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
          headerLeftSlot={headerLeftSlot}
          headerRightSlot={headerRightSlot}
        />
      </main>
    </div>
  );
}
