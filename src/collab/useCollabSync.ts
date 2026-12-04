import { useEffect, useRef, useState } from 'react';
import { collabClient, type CollabUser } from './collabClient';
import type { DocumentRole } from '../AuthContext';

export interface UseCollabSyncOptions<TState extends Record<string, any>> {
  documentId: string | null | undefined;
  state: TState;
  dispatch: (action: any) => void;
  user: { id?: string; username?: string } | null;
  role: DocumentRole;
}

/** Clé localStorage du carnet (doit rester alignée sur TextualView). */
const carnetDraftKey = (state: Record<string, any> | null | undefined, documentId: string) =>
  `scoutraider_carnet_doc_v1_${state?.cloud_project_id || state?.current_filepath || documentId || 'default'}`;

function readCarnetDraft(key: string): unknown {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(key) : null;
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Branche l'AppState courant sur le document Yjs partagé.
 * Le transport est actif uniquement si VITE_COLLAB_URL est défini.
 */
export function useCollabSync<TState extends Record<string, any>>({
  documentId,
  state,
  dispatch,
  user,
  role,
}: UseCollabSyncOptions<TState>) {
  const stateRef = useRef(state);
  stateRef.current = state;
  const documentIdRef = useRef(documentId);
  documentIdRef.current = documentId;
  const [peerCount, setPeerCount] = useState(0);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected'>('disconnected');
  const readOnly = role === 'viewer' || !user;

  useEffect(() => {
    if (!documentId || documentId === 'new') {
      collabClient.disconnect();
      setStatus('disconnected');
      setPeerCount(0);
      return;
    }

    const collabUser: CollabUser = {
      id: user?.id,
      name: user?.username || 'Invité',
      color: 'var(--accent-default)',
      role,
    };

    const connected = collabClient.connect(documentId, collabUser, {
      onRemoteState: (remote) => {
        const next = { ...stateRef.current, ...remote };
        // Évite de renvoyer immédiatement l'état reçu vers Yjs.
        collabClient.pushState(next);
        if (typeof window !== 'undefined') {
          (window as any).__srRemoteAppliedAt = Date.now();
          window.dispatchEvent(new CustomEvent('scoutraider:remote-state-applied'));
        }
        // Fusion partielle : ne casse pas l'historique/undo ni les notifications.
        dispatch({ type: 'APPLY_REMOTE_STATE', state: remote });
      },
      onRemoteCarnetDoc: (doc) => {
        if (!doc) return;
        const key = carnetDraftKey(stateRef.current, documentIdRef.current || 'default');
        try {
          localStorage.setItem(key, JSON.stringify(doc));
        } catch {
          /* quota — la synchro temps réel reste fonctionnelle */
        }
        if (typeof window !== 'undefined') {
          (window as any).__srRemoteAppliedAt = Date.now();
          window.dispatchEvent(new CustomEvent('scoutraider:remote-carnet-doc', { detail: { doc } }));
        }
      },
      onRemoteBlockText: (blockId, field, text) => {
        if (typeof window !== 'undefined') {
          (window as any).__srRemoteAppliedAt = Date.now();
          window.dispatchEvent(new CustomEvent('scoutraider:remote-carnet-text', {
            detail: { blockId, field, text },
          }));
        }
      },
      onPeers: (peers) => setPeerCount(peers.length),
      onStatus: setStatus,
    }, readOnly);

    if (connected) {
      collabClient.pushState(stateRef.current);
      // Le carnet (blocs libres) n'est pas dans l'AppState : on l'envoie à part.
      collabClient.pushCarnetDoc(
        readCarnetDraft(carnetDraftKey(stateRef.current, documentId)),
      );
    }

    return () => {
      collabClient.disconnect();
      setStatus('disconnected');
      setPeerCount(0);
    };
  }, [documentId, user?.id, user?.username, role, readOnly, dispatch]);

  useEffect(() => {
    if (!documentId || documentId === 'new') return;
    if (readOnly) return;
    collabClient.pushState(state);
  }, [state, documentId, readOnly]);

  // Les blocs libres sont édités hors AppState : on écoute les changements du
  // carnet pour les pousser dans Yjs (avec un léger debounce).
  useEffect(() => {
    if (!documentId || documentId === 'new' || readOnly) return;
    const onDocChanged = (event: Event) => {
      const doc = (event as CustomEvent)?.detail?.doc;
      if (!doc) return;
      if (typeof window !== 'undefined') {
        const appliedAt = Number((window as any).__srRemoteAppliedAt || 0);
        // Un document qui vient d'être reçu ne doit pas être renvoyé en écho.
        if (Date.now() - appliedAt < 600) return;
      }
      collabClient.pushCarnetDoc(doc);
    };
    window.addEventListener('scoutraider:carnet-doc-changed', onDocChanged);
    return () => window.removeEventListener('scoutraider:carnet-doc-changed', onDocChanged);
  }, [documentId, readOnly]);

  // Les éditeurs signalent la frappe locale en synchrone (avant le state
  // React) pour que Y.Text soit toujours à jour face aux deltas distants.
  useEffect(() => {
    const onLocalText = (event: Event) => {
      const detail = (event as CustomEvent<{ blockId?: string; field?: string; text?: string }>)?.detail;
      if (!detail?.blockId || typeof detail.text !== 'string') return;
      collabClient.applyLocalCarnetText(
        detail.blockId,
        detail.field === 'clearText' ? 'clearText' : 'content',
        detail.text,
      );
    };
    window.addEventListener('scoutraider:carnet-block-text-input', onLocalText);
    return () => window.removeEventListener('scoutraider:carnet-block-text-input', onLocalText);
  }, []);

  useEffect(() => {
    collabClient.setReadOnly(readOnly);
  }, [readOnly]);

  return { peerCount, status };
}
