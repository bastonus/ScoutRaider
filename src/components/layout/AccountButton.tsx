import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookMarked, FolderOpen, LogOut, User } from 'lucide-react';
import { useAuth } from '../../AuthContext';
import { useApp } from '../../AppContext';
import { useViewport } from '../../hooks';

/** Bouton de compte + menu déroulant, identique sur toutes les pages hors éditeur. */
export default function AccountButton() {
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
          className={isMobile ? 'sr-header-action is-avatar' : 'sr-btn-secondary'}
          onClick={() => setOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={open}
          title={`Connecté en tant que ${user.username}`}
          style={isMobile ? { width: '32px', height: '32px', padding: 0 } : { padding: '0 10px 0 6px', height: '30px' }}
        >
          <span
            aria-hidden="true"
            style={{
              width: isMobile ? '18px' : '20px',
              height: isMobile ? '18px' : '20px',
              borderRadius: '50%',
              background: 'var(--bg-hover)',
              border: '1px solid var(--border-subtle)',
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
          {!isMobile && <span>{user.username}</span>}
        </button>
      ) : (
        <button
          type="button"
          className={isMobile ? 'sr-header-action is-avatar' : 'sr-btn-neutral sr-account-connect-btn'}
          onClick={() => navigate('/login')}
          title="Se connecter"
          aria-label="Se connecter"
          style={isMobile ? { width: '32px', height: '32px', padding: 0 } : { height: '30px', padding: '0 12px' }}
        >
          <User size={isMobile ? 15 : 14} aria-hidden="true" />
          {!isMobile && <span>Connexion</span>}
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
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '10px',
            boxShadow: 'var(--shadow-lg)',
            minWidth: '180px',
            padding: '4px 0',
            zIndex: 3500,
            overscrollBehavior: 'contain',
          }}
        >
          <button
            type="button"
            role="menuitem"
            className="sr-menu-item"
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
            onClick={() => {
              setOpen(false);
              navigate('/projects');
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <FolderOpen size={13} color="var(--text-dim)" aria-hidden="true" />
              Mes projets
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="sr-menu-item"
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
          <div role="separator" style={{ height: '1px', background: 'var(--border-subtle)', margin: '4px 0' }} />
          <button
            type="button"
            role="menuitem"
            className="sr-menu-item"
            onClick={handleLogout}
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
  );
}
