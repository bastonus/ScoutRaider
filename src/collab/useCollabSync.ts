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
      onPeers: (peers) => setPeerCount(peers.length),
      onStatus: setStatus,
    }, readOnly);

    if (connected) {
      collabClient.pushState(stateRef.current);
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

  useEffect(() => {
    collabClient.setReadOnly(readOnly);
  }, [readOnly]);

  return { peerCount, status };
}
