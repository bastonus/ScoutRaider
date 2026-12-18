import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookMarked, FolderOpen, LogOut, Settings, User } from 'lucide-react';
import { useAuth } from '../../AuthContext';
import { useApp } from '../../AppContext';
import { useViewport } from '../../hooks';

interface AccountButtonProps {
  /** Mode compact (icône avatar seule, ex. barre de menu de l'éditeur). */
  compact?: boolean;
  /** Ouvre les préférences de l'application si disponibles dans la vue courante. */
  onPreferencesOpen?: () => void;
}

/** Bouton de compte + menu déroulant, identique sur toutes les pages. */
export default function AccountButton({ compact = false, onPreferencesOpen }: AccountButtonProps = {}) {
  const { user, isGuest, logout } = useAuth();
  const { dispatch } = useApp();
  const { isMobile } = useViewport();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleLogout = () => {
    setOpen(false);
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div ref={rootRef} style={{ position: 'relative', flexShrink: 0 }}>
      {!isGuest && user ? (
        <button
          type="button"
          className={(isMobile || compact) ? 'sr-header-action is-avatar' : 'sr-btn-secondary'}
          onClick={() => setOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Menu du compte : ${user.username}`}
          title={`Connecté en tant que ${user.username}`}
          style={isMobile ? { width: '44px', height: '44px', padding: 0 } : compact ? { position: 'relative' } : { padding: '0 10px 0 6px', height: '30px' }}
        >
          <span
            aria-hidden="true"
            style={{
              width: isMobile ? '18px' : '20px',
              height: isMobile ? '18px' : '20px',
              borderRadius: '50%',
              background: compact ? 'transparent' : 'var(--bg-hover)',
              border: compact ? 'none' : '1px solid var(--border-subtle)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-primary)',
              fontSize: isMobile ? '10.5px' : '11px',
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {user.username.charAt(0).toUpperCase()}
          </span>
          {!isMobile && !compact && <span>{user.username}</span>}
          {compact && (
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: '4px',
                right: '4px',
                width: '5px',
                height: '5px',
                borderRadius: '50%',
                background: 'var(--accent-default)',
                border: '1.5px solid var(--bg-dark)',
              }}
            />
          )}
        </button>
      ) : (
        <button
          type="button"
          className={(isMobile || compact) ? 'sr-header-action is-avatar' : 'sr-btn-neutral sr-account-connect-btn'}
          onClick={() => navigate('/login')}
          title="Se connecter"
          aria-label="Se connecter"
          style={isMobile ? { width: '44px', height: '44px', padding: 0 } : compact ? { position: 'relative' } : { height: '30px', padding: '0 12px' }}
        >
          <User size={isMobile ? 17 : compact ? 15 : 14} aria-hidden="true" />
          {!isMobile && !compact && <span>Se connecter</span>}
        </button>
      )}

      {open && !isGuest && user && (
        <div
          role="menu"
          aria-label="Menu du compte"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            background: 'var(--bg-surface)',
            border: 'none',
            borderRadius: '10px',
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.42)',
            minWidth: '204px',
            padding: '4px',
            zIndex: 3500,
            overscrollBehavior: 'contain',
          }}
        >
          <div
            style={{
              padding: '6px 10px 7px',
              fontSize: '11px',
              color: 'var(--text-dim)',
              borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
              marginBottom: '4px',
            }}
          >
            Connecté : <strong style={{ color: 'var(--text-primary)' }}>{user.username}</strong>
          </div>
          <button
            type="button"
            role="menuitem"
            className="sr-menu-item"
            style={{ borderRadius: '6px', ...(isMobile ? { minHeight: '44px' } : {}) }}
            onClick={() => {
              setOpen(false);
              navigate('/account');
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <User size={13} color="var(--text-dim)" aria-hidden="true" />
              Mon compte
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="sr-menu-item"
            style={{ borderRadius: '6px', ...(isMobile ? { minHeight: '44px' } : {}) }}
            onClick={() => {
              setOpen(false);
              navigate('/projects');
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <FolderOpen size={13} color="var(--text-dim)" aria-hidden="true" />
              Mes carnets
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="sr-menu-item"
            style={{ borderRadius: '6px', ...(isMobile ? { minHeight: '44px' } : {}) }}
            onClick={() => {
              setOpen(false);
              dispatch({
                type: 'SET_MARKETPLACE_NAV',
                patch: {
                  activeCategory: 'code',
                  savedOnly: true,
                  selectedCodeId: null,
                  selectedResourceKey: null,
                },
              });
              navigate('/marketplace');
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <BookMarked size={13} color="var(--text-dim)" aria-hidden="true" />
              Ma bibliothèque
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="sr-menu-item"
            style={{ borderRadius: '6px', ...(isMobile ? { minHeight: '44px' } : {}) }}
            onClick={() => {
              setOpen(false);
              if (onPreferencesOpen) {
                onPreferencesOpen();
              } else {
                navigate('/account');
              }
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <Settings size={13} color="var(--text-dim)" aria-hidden="true" />
              Paramètres
            </span>
          </button>
          <div role="separator" style={{ height: '1px', background: 'rgba(255, 255, 255, 0.06)', margin: '4px 6px' }} />
          <button
            type="button"
            role="menuitem"
            className="sr-menu-item"
            onClick={handleLogout}
            style={{ borderRadius: '6px', color: 'var(--semantic-danger)', ...(isMobile ? { minHeight: '44px' } : {}) }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <LogOut size={13} aria-hidden="true" />
              Se déconnecter
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
