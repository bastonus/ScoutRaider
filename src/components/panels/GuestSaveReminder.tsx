import React, { useEffect, useRef, useState } from 'react';
import { Download, KeyRound, LogIn, X } from 'lucide-react';
import { useAuth } from '../../AuthContext';
import { useApp } from '../../AppContext';
import { StateManager } from '../../logic/StateManager';

const STORAGE_KEY = 'sr-guest-save-reminder-disabled';
const PENDING_SYNC_KEY = 'sr:pending-guest-sync';
const PENDING_DOC_KEY = 'sr:pending-guest-doc';
const EDIT_REMINDER_DELAY_MS = 60_000;
const EDIT_REMINDER_MIN_EDITS = 5;

/**
 * Rappel de sauvegarde pour les documents créés sans compte.
 * S'affiche à l'ouverture de l'éditeur puis régulièrement, avec une option
 * « Ne plus me rappeler » persistée localement. Entièrement responsive.
 */
export default function GuestSaveReminder() {
  const { isGuest, isAuthenticated, setAuthModalOpen, saveToCloudNow } = useAuth();
  const { state, dispatch } = useApp();
  const [open, setOpen] = useState(false);
  const syncingRef = useRef(false);
  const editCountRef = useRef(0);
  const [disabled, setDisabled] = useState(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!isGuest || disabled) {
      setOpen(false);
      return;
    }
    editCountRef.current = 0;
    let editTimer: number | undefined;
    const canShow = () =>
      !document.querySelector('[role="dialog"]:not(#sr-guest-reminder)');
    const showReminder = () => {
      if (editTimer !== undefined) {
        window.clearTimeout(editTimer);
        editTimer = undefined;
      }
      editCountRef.current = 0;
      setOpen(true);
    };
    const onEdit = () => {
      if (!isGuest || disabled) return;
      editCountRef.current += 1;
      // Pas de popup à l'ouverture : on attend un vrai temps d'édition.
      if (editTimer !== undefined) return;
      editTimer = window.setTimeout(() => {
        editTimer = undefined;
        if (editCountRef.current < EDIT_REMINDER_MIN_EDITS) {
          editCountRef.current = 0;
          return;
        }
        if (canShow()) showReminder();
      }, EDIT_REMINDER_DELAY_MS);
    };
    window.addEventListener('scoutraider:document-edited', onEdit);
    return () => {
      if (editTimer !== undefined) window.clearTimeout(editTimer);
      window.removeEventListener('scoutraider:document-edited', onEdit);
    };
  }, [isGuest, disabled]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Ne jamais rester au-dessus d'une popup / modale ouverte.
  useEffect(() => {
    if (!open) return;
    const observer = new MutationObserver(() => {
      if (document.querySelector('[role="dialog"]:not(#sr-guest-reminder)')) {
        setOpen(false);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [open]);

  // Après connexion, synchronise le document invité et redirige vers le doc
  // cloud créé (EditorPage le fait dès que cloudProjectId change).
  useEffect(() => {
    if (!isAuthenticated || isGuest || typeof window === 'undefined') return;
    if (window.localStorage.getItem(PENDING_SYNC_KEY) !== '1') return;
    if (syncingRef.current) return;
    syncingRef.current = true;
    (async () => {
      const saved = await saveToCloudNow();
      if (saved) {
        try {
          window.localStorage.removeItem(PENDING_SYNC_KEY);
          window.localStorage.removeItem(PENDING_DOC_KEY);
        } catch {
          /* stockage indisponible */
        }
      } else {
        dispatch({
          type: 'ADD_NOTIFICATION',
          message: 'Synchronisation impossible — brouillon local conservé.',
          notifType: 'error',
        });
      }
      syncingRef.current = false;
    })();
  }, [isAuthenticated, isGuest, saveToCloudNow, dispatch]);

  if (!isGuest || disabled || !open) return null;

  const download = () => {
    setOpen(false);
    window.dispatchEvent(new CustomEvent('scoutraider:open-export'));
  };

  const connect = () => {
    try {
      const draftKey = `scoutraider_carnet_doc_v1_${state.cloud_project_id || state.current_filepath || 'default'}`;
      const draft = window.localStorage.getItem(draftKey);
      window.localStorage.setItem(PENDING_DOC_KEY, JSON.stringify({
        savedAt: new Date().toISOString(),
        srdoc: StateManager.serializeForSave(state),
        editorDoc: draft ? JSON.parse(draft) : null,
      }));
      window.localStorage.setItem(PENDING_SYNC_KEY, '1');
    } catch {
      /* le brouillon local existant reste la sauvegarde de secours */
    }
    setOpen(false);
    setAuthModalOpen(true);
  };

  const neverRemind = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      /* stockage indisponible */
    }
    setDisabled(true);
    setOpen(false);
  };

  return (
    <div
      className="sr-guest-reminder-overlay"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div
        className="sr-guest-reminder"
        id="sr-guest-reminder"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sr-guest-reminder-title"
        aria-describedby="sr-guest-reminder-desc"
      >
        <button
          type="button"
          className="sr-guest-reminder-close"
          aria-label="Fermer le rappel"
          onClick={() => setOpen(false)}
        >
          <X size={15} aria-hidden="true" />
        </button>

        <div className="sr-guest-reminder-icon" aria-hidden="true">
          <KeyRound size={18} />
        </div>
        <h2 id="sr-guest-reminder-title">
          Votre trésor n'est pas{' '}
          <span
            style={{
              textDecorationLine: 'underline',
              textDecorationColor: 'var(--accent-default)',
              textDecorationThickness: '2px',
              textUnderlineOffset: '3px',
            }}
          >
            encore
          </span>{' '}
          à l'abri
        </h2>
        <p id="sr-guest-reminder-desc">
          Sans compte, il ne vit que dans cet onglet.
          <br />
          Téléchargez-le pour ne rien perdre.
        </p>

        <div className="sr-guest-reminder-actions">
          <button type="button" className="sr-btn-primary" onClick={download}>
            <Download size={14} aria-hidden="true" />
            Télécharger
          </button>
          <button
            type="button"
            className="sr-guest-reminder-connect"
            onClick={connect}
            title="Créer un compte ou se connecter pour synchroniser ce document"
          >
            <LogIn size={14} aria-hidden="true" />
            Se connecter
          </button>
        </div>
        <button type="button" className="sr-guest-reminder-never" onClick={neverRemind}>
          Ne plus me rappeler
        </button>
      </div>
    </div>
  );
}
