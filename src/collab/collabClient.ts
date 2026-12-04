/**
 * collabClient.ts — Synchronisation temps réel du document via Yjs.
 *
 * Le document est représenté dans une Y.Map : chaque clé de haut niveau de
 * l'AppState (titre, étapes, itinéraires, annotations, blocs de carnet…) est
 * une entrée indépendante. Deux personnes qui modifient des parties différentes
 * fusionnent donc sans écrasement global. Les valeurs sont stockées comme JSON
 * sérialisable ; le serveur Yjs assure la persistance et le transport.
 */
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { CloudAuthService } from '../logic/CloudAuthService';

const LOCAL_ORIGIN = Symbol('scoutraider-local');

/** Clé Yjs dédiée au carnet (blocs libres), qui vit hors de l'AppState. */
const CARNET_DOC_KEY = '__carnet_doc';

const EXCLUDED_KEYS = new Set([
  'notifications',
  'is_loading',
  'loading_text',
  'cloud_sync_status',
  'cloud_last_synced',
  'cloud_project_id',
  'cloud_share_token',
  'current_filepath',
  'active_tool',
  'editor_doc',
  'undo_stack',
  'redo_stack',
]);

const jsonKey = (value: unknown): string => {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

export interface CollabUser {
  id?: string;
  name: string;
  color: string;
  role?: string | null;
}

export interface CollabHandlers {
  onRemoteState: (state: Record<string, unknown>) => void;
  /** Le carnet (blocs libres) est stocké hors AppState : callback dédié. */
  onRemoteCarnetDoc?: (doc: unknown) => void;
  onPeers?: (peers: Array<{ clientId: number; user: CollabUser }>) => void;
  onStatus?: (status: 'connecting' | 'connected' | 'disconnected') => void;
}

export class CollabClient {
  private doc: Y.Doc | null = null;
  private provider: WebsocketProvider | null = null;
  private root: Y.Map<unknown> | null = null;
  private room: string | null = null;
  private handlers: CollabHandlers | null = null;
  private lastPushed = new Map<string, string>();
  private applyingRemote = false;
  private pushTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingState: Record<string, unknown> | null = null;
  private carnetTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingCarnetDoc: unknown = null;
  private synced = false;
  private readOnly = false;
  private user: CollabUser | null = null;

  get active(): boolean {
    return Boolean(this.doc && this.provider && this.room);
  }

  connect(room: string, user: CollabUser, handlers: CollabHandlers, readOnly = false): boolean {
    const url = (import.meta as any).env?.VITE_COLLAB_URL as string | undefined;
    if (!url || !room || room === 'new') return false;
    // Un build de production ne doit jamais tenter de joindre un serveur local.
    const pointsToLocal = /\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(url);
    const pageIsLocal = typeof window !== 'undefined'
      && /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
    if (pointsToLocal && !pageIsLocal) return false;
    if (this.room === room && this.provider) {
      this.readOnly = readOnly;
      this.user = user;
      this.handlers = handlers;
      this.updateAwareness();
      return true;
    }

    this.disconnect();
    this.room = room;
    this.user = user;
    this.handlers = handlers;
    this.readOnly = readOnly;

    const doc = new Y.Doc();
    const root = doc.getMap<unknown>('document');
    const provider = new WebsocketProvider(url, room, doc, {
      connect: true,
      params: { token: CloudAuthService.getToken() || '' },
    });

    this.doc = doc;
    this.root = root;
    this.provider = provider;

    provider.on('status', (event: { status: string }) => {
      const next = event.status === 'connected'
        ? 'connected'
        : event.status === 'connecting'
          ? 'connecting'
          : 'disconnected';
      if (next !== 'connected') {
        this.synced = false;
        if (typeof window !== 'undefined') {
          (window as any).__srCollabActive = false;
        }
      }
      handlers.onStatus?.(next);
    });

    provider.awareness.on('change', () => {
      if (!handlers.onPeers) return;
      const peers: Array<{ clientId: number; user: CollabUser }> = [];
      provider.awareness.getStates().forEach((state: any, clientId: number) => {
        if (clientId === provider.awareness.clientID) return;
        const peer = state?.user as CollabUser | undefined;
        if (peer) peers.push({ clientId, user: peer });
      });
      handlers.onPeers(peers);
    });

    this.updateAwareness();

    root.observe((event, transaction) => {
      if (transaction.origin === LOCAL_ORIGIN) return;
      const incoming: Record<string, unknown> = {};
      let remoteCarnetDoc: unknown;
      root.forEach((value, key) => {
        if (key === CARNET_DOC_KEY) {
          remoteCarnetDoc = value;
          this.lastPushed.set(key, jsonKey(value));
          return;
        }
        if (!EXCLUDED_KEYS.has(key)) {
          incoming[key] = value;
          this.lastPushed.set(key, jsonKey(value));
        }
      });
      this.applyingRemote = true;
      if (remoteCarnetDoc !== undefined) {
        handlers.onRemoteCarnetDoc?.(remoteCarnetDoc);
      }
      if (Object.keys(incoming).length > 0) {
        handlers.onRemoteState(incoming);
      }
    });

    // Si le document Yjs est vide (premier client), on l'initialise avec l'état
    // local dès que le provider est synchronisé.
    const initOnSync = () => {
      if (!this.doc || !this.root) return;
      this.synced = true;
      if (typeof window !== 'undefined') (window as any).__srCollabActive = true;
      if (this.root.size === 0 && this.pendingState) {
        this.writeState(this.pendingState);
      }
      if (this.pendingCarnetDoc !== null && !this.root.has(CARNET_DOC_KEY)) {
        this.writeCarnetDoc(this.pendingCarnetDoc);
      }
      this.pendingCarnetDoc = null;
      provider.off('sync', initOnSync);
    };
    provider.on('sync', initOnSync);

    return true;
  }

  private updateAwareness() {
    if (!this.provider || !this.user) return;
    this.provider.awareness.setLocalStateField('user', this.user);
  }

  setReadOnly(readOnly: boolean) {
    this.readOnly = readOnly;
  }

  /** Envoie l'état local vers Yjs (debounced, uniquement les clés modifiées). */
  pushState(state: Record<string, unknown>) {
    this.pendingState = state;
    if (this.readOnly || !this.active || this.applyingRemote) {
      this.applyingRemote = false;
      return;
    }
    if (this.pushTimer) clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => {
      this.pushTimer = null;
      if (this.pendingState) this.writeState(this.pendingState);
    }, 220);
  }

  private writeState(state: Record<string, unknown>) {
    if (!this.root || !this.doc || this.readOnly) return;
    this.doc.transact(() => {
      for (const [key, value] of Object.entries(state)) {
        if (EXCLUDED_KEYS.has(key)) continue;
        const serialized = jsonKey(value);
        if (this.lastPushed.get(key) === serialized) continue;
        this.lastPushed.set(key, serialized);
        this.root!.set(key, value);
      }
    }, LOCAL_ORIGIN);
  }

  /**
   * Envoie le carnet (blocs libres) vers Yjs. Le carnet vit dans le
   * localStorage de TextualView, pas dans l'AppState : il a donc sa propre clé
   * et son propre debounce (la frappe est plus rapide qu'un changement d'état).
   */
  pushCarnetDoc(doc: unknown) {
    if (doc === null || doc === undefined) return;
    this.pendingCarnetDoc = doc;
    if (this.readOnly || !this.active || !this.synced) return;
    const serialized = jsonKey(doc);
    if (this.lastPushed.get(CARNET_DOC_KEY) === serialized) return;
    if (this.carnetTimer) clearTimeout(this.carnetTimer);
    this.carnetTimer = setTimeout(() => {
      this.carnetTimer = null;
      if (this.pendingCarnetDoc !== null) this.writeCarnetDoc(this.pendingCarnetDoc);
    }, 300);
  }

  private writeCarnetDoc(doc: unknown) {
    if (!this.root || !this.doc || this.readOnly) return;
    const serialized = jsonKey(doc);
    if (this.lastPushed.get(CARNET_DOC_KEY) === serialized) return;
    this.lastPushed.set(CARNET_DOC_KEY, serialized);
    this.doc.transact(() => {
      this.root!.set(CARNET_DOC_KEY, doc);
    }, LOCAL_ORIGIN);
  }

  disconnect() {
    if (this.pushTimer) {
      clearTimeout(this.pushTimer);
      this.pushTimer = null;
    }
    if (this.carnetTimer) {
      clearTimeout(this.carnetTimer);
      this.carnetTimer = null;
    }
    this.provider?.destroy();
    this.doc?.destroy();
    this.provider = null;
    this.doc = null;
    this.root = null;
    this.room = null;
    this.handlers = null;
    this.lastPushed.clear();
    this.applyingRemote = false;
    this.pendingState = null;
    this.pendingCarnetDoc = null;
    this.synced = false;
    if (typeof window !== 'undefined') (window as any).__srCollabActive = false;
  }
}

export const collabClient = new CollabClient();
