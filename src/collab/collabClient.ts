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

/** Clés Yjs dédiées au carnet (blocs libres), qui vit hors de l'AppState.
 *  Métadonnées, ordre et blocs sont synchronisés séparément : deux personnes
 *  qui éditent deux blocs différents fusionnent sans écraser tout le carnet. */
const CARNET_META_KEY = '__carnet_meta';
const CARNET_ORDER_KEY = '__carnet_order';
const CARNET_BLOCK_PREFIX = '__carnet_block:';
/**
 * Texte éditable d'un bloc, stocké dans un `Y.Text` pour que deux personnes
 * puissent saisir dans le MÊME bloc et fusionner caractère par caractère.
 * Le suffixe permet de gérer plusieurs champs texte par bloc.
 */
const CARNET_TEXT_PREFIX = '__carnet_text:';
/** Ancienne clé (document complet) utilisée par la version précédente. */
const LEGACY_CARNET_KEY = '__carnet_doc';
const isCarnetKey = (key: string) =>
  key === CARNET_META_KEY
  || key === CARNET_ORDER_KEY
  || key.startsWith(CARNET_BLOCK_PREFIX)
  || key.startsWith(CARNET_TEXT_PREFIX);
const blockKey = (id: string) => `${CARNET_BLOCK_PREFIX}${id}`;
const textKey = (id: string, field = 'content') => `${CARNET_TEXT_PREFIX}${id}:${field}`;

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
  LEGACY_CARNET_KEY,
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

interface CarnetDocLike {
  blocks?: Array<{ id?: unknown } & Record<string, unknown>>;
  [key: string]: unknown;
}

/**
 * Champs textuels d'un bloc qui doivent fusionner caractère par caractère.
 * Les autres champs (couleurs, options…) restent stockés en JSON dans la
 * `Y.Map` et se synchronisent bloc par bloc.
 */
function blockTextFieldNames(block: Record<string, unknown>): string[] {
  if (block.type === 'markdown') return ['content'];
  if (block.type === 'cipher') return ['clearText'];
  return [];
}

function editableTextFields(block: Record<string, unknown>): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const field of blockTextFieldNames(block)) {
    const value = block[field];
    if (typeof value === 'string') out.push([field, value]);
  }
  return out;
}

/** Retire du JSON les champs gérés par Y.Text (sinon dernier écrivain gagne). */
function stripEditableTextFields(block: Record<string, unknown>): Record<string, unknown> {
  if (block.type === 'markdown') {
    const { content: _content, ...rest } = block;
    return rest;
  }
  if (block.type === 'cipher') {
    const { clearText: _clearText, ...rest } = block;
    return rest;
  }
  return block;
}

/** Sépare les blocs des métadonnées du carnet (titre, annexes, mise en page…). */
function splitCarnetDoc(doc: CarnetDocLike) {
  const { blocks, ...meta } = doc;
  const list = Array.isArray(blocks) ? blocks : [];
  const order: string[] = [];
  const byId = new Map<string, Record<string, unknown>>();
  for (const block of list) {
    if (!block || typeof block.id !== 'string') continue;
    order.push(block.id);
    byId.set(block.id, block);
  }
  return { meta, order, byId };
}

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
  /** Fusion caractère par caractère d'un champ texte d'un bloc. */
  onRemoteBlockText?: (blockId: string, field: string, text: string) => void;
  onPeers?: (peers: Array<{ clientId: number; user: CollabUser }>) => void;
  onStatus?: (status: 'connecting' | 'connected' | 'disconnected') => void;
}

export interface YjsSnapshot {
  yjs_update: string;
  state_vector: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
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
  private pendingCarnetDoc: CarnetDocLike | null = null;
  private lastCarnetBlockIds = new Set<string>();
  /** Champs Y.Text déjà observés (clé `${blockId}:${field}`). */
  private observedTextFields = new Set<string>();
  private synced = false;
  private readOnly = false;
  private user: CollabUser | null = null;

  get active(): boolean {
    return Boolean(this.doc && this.provider && this.room);
  }

  /** Extrait l'état CRDT complet pour le versioning serveur (base64). */
  encodeSnapshot(): YjsSnapshot | null {
    if (!this.doc) return null;
    try {
      return {
        yjs_update: bytesToBase64(Y.encodeStateAsUpdate(this.doc)),
        state_vector: bytesToBase64(Y.encodeStateVector(this.doc)),
      };
    } catch {
      return null;
    }
  }

  connect(room: string, user: CollabUser, handlers: CollabHandlers, readOnly = false): boolean {
    const configuredUrl = (import.meta as any).env?.VITE_COLLAB_URL as string | undefined;
    // En production web, on vise directement le serveur Yjs déployé sur
    // Coolify. Plus aucune URL localhost n'est embarquée dans le build.
    const isRemoteWeb = typeof window !== 'undefined'
      && /^https?:$/.test(window.location.protocol)
      && !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
    const url = configuredUrl?.trim()
      || (isRemoteWeb ? 'wss://collab-scoutraider.silverhorse.fr' : undefined);
    if (!url || !room || room === 'new') return false;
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
      root.forEach((value, key) => {
        if (isCarnetKey(key)) {
          this.lastPushed.set(key, jsonKey(value));
          return;
        }
        if (!EXCLUDED_KEYS.has(key)) {
          incoming[key] = value;
          this.lastPushed.set(key, jsonKey(value));
        }
      });
      this.applyingRemote = true;

      let carnetChanged = false;
      event.keysChanged.forEach((key) => {
        if (isCarnetKey(key)) carnetChanged = true;
      });
      if (carnetChanged) {
        const carnetDoc = this.readCarnetDoc();
        if (carnetDoc) handlers.onRemoteCarnetDoc?.(carnetDoc);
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
      const hasRemoteCarnet = this.root.get(CARNET_META_KEY) !== undefined
        || this.root.get(CARNET_ORDER_KEY) !== undefined;
      const legacyCarnet = this.root.get(LEGACY_CARNET_KEY);
      if (!hasRemoteCarnet) {
        if (legacyCarnet && typeof legacyCarnet === 'object') {
          // Migration depuis l'ancienne synchro « document complet ».
          this.writeCarnetDoc(legacyCarnet as CarnetDocLike);
        } else if (this.pendingCarnetDoc !== null) {
          this.writeCarnetDoc(this.pendingCarnetDoc);
        }
      }
      if (legacyCarnet !== undefined) {
        this.doc.transact(() => {
          this.root!.delete(LEGACY_CARNET_KEY);
        }, LOCAL_ORIGIN);
        this.lastPushed.delete(LEGACY_CARNET_KEY);
      }
      // Après (re)connexion, on réapplique le carnet fusionné : cela hydrate
      // aussi les Y.Text et évite de rester sur un brouillon local obsolète.
      const syncedCarnet = this.readCarnetDoc();
      if (syncedCarnet) handlers.onRemoteCarnetDoc?.(syncedCarnet);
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

  // ── Champs texte collaboratifs (Y.Text) ──────────────────────────────────
  /**
   * Récupère (ou crée) le `Y.Text` d'un champ de bloc. Le champ est adressé
   * par `blockId` + `field` (ex. `content` pour un bloc markdown, `clearText`
   * pour un chiffrement).
   */
  private getCarnetText(blockId: string, field: string, create = false): Y.Text | null {
    if (!this.root) return null;
    const key = textKey(blockId, field);
    const existing = this.root.get(key);
    if (existing instanceof Y.Text) {
      this.observeCarnetText(blockId, field, existing);
      return existing;
    }
    if (!create || this.readOnly || !this.doc) return null;
    const text = new Y.Text();
    // Origine locale : sans cela, la création du Y.Text déclencherait
    // l'observer racine comme une modification distante (boucle d'écho).
    this.doc.transact(() => {
      this.root!.set(key, text);
    }, LOCAL_ORIGIN);
    this.observeCarnetText(blockId, field, text);
    return text;
  }

  private observeCarnetText(blockId: string, field: string, text: Y.Text) {
    const fieldKey = `${blockId}:${field}`;
    if (this.observedTextFields.has(fieldKey)) return;
    this.observedTextFields.add(fieldKey);
    text.observe((_event, transaction) => {
      if (transaction.origin === LOCAL_ORIGIN) return;
      this.handlers?.onRemoteBlockText?.(blockId, field, text.toString());
    });
  }

  /**
   * Applique une modification locale à un `Y.Text` en ne remplaçant que la
   * plage réellement changée (préfixe/suffixe communs). C'est ce qui permet
   * à deux personnes de taper dans le même bloc sans que l'une écrase l'autre.
   */
  applyLocalCarnetText(blockId: string, field: string, next: string): void {
    // Avant le premier sync, on ne crée pas de Y.Text : le document distant
    // peut déjà en contenir un et la résolution de conflit écraserait le texte.
    if (!this.doc || !this.root || this.readOnly || !this.synced) return;
    const text = this.getCarnetText(blockId, field, true);
    if (!text) return;
    const prev = text.toString();
    if (prev === next) return;

    let start = 0;
    const maxStart = Math.min(prev.length, next.length);
    while (start < maxStart && prev[start] === next[start]) start += 1;

    let endPrev = prev.length;
    let endNext = next.length;
    while (endPrev > start && endNext > start && prev[endPrev - 1] === next[endNext - 1]) {
      endPrev -= 1;
      endNext -= 1;
    }

    this.doc.transact(() => {
      if (endPrev > start) text.delete(start, endPrev - start);
      if (endNext > start) text.insert(start, next.slice(start, endNext));
    }, LOCAL_ORIGIN);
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
   * localStorage de TextualView, pas dans l'AppState : il a donc son propre
   * debounce (la frappe est plus rapide qu'un changement d'état). Chaque bloc,
   * l'ordre et les métadonnées sont écrits sous des clés distinctes, ce qui
   * permet à deux personnes d'éditer deux blocs différents sans écrasement.
   */
  pushCarnetDoc(doc: unknown) {
    if (!doc || typeof doc !== 'object') return;
    const carnet = doc as CarnetDocLike;
    this.pendingCarnetDoc = carnet;
    if (this.readOnly || !this.active || !this.synced) return;

    // Les champs texte partent immédiatement dans Y.Text : la fusion
    // caractère par caractère ne doit pas attendre le debounce des métadonnées.
    if (Array.isArray(carnet.blocks)) {
      for (const block of carnet.blocks) {
        if (!block || typeof block.id !== 'string') continue;
        for (const [field, value] of editableTextFields(block)) {
          this.applyLocalCarnetText(block.id, field, value);
        }
      }
    }

    if (this.carnetTimer) clearTimeout(this.carnetTimer);
    this.carnetTimer = setTimeout(() => {
      this.carnetTimer = null;
      if (this.pendingCarnetDoc !== null) this.writeCarnetDoc(this.pendingCarnetDoc);
    }, 300);
  }

  private writeCarnetDoc(doc: CarnetDocLike) {
    if (!this.root || !this.doc || this.readOnly) return;
    const { meta, order, byId } = splitCarnetDoc(doc);
    const deletions: string[] = [];
    for (const id of this.lastCarnetBlockIds) {
      if (!byId.has(id)) deletions.push(id);
    }

    this.doc.transact(() => {
      const write = (key: string, value: unknown) => {
        const serialized = jsonKey(value);
        if (this.lastPushed.get(key) === serialized) return;
        this.lastPushed.set(key, serialized);
        this.root!.set(key, value);
      };
      write(CARNET_META_KEY, meta);
      write(CARNET_ORDER_KEY, order);
      for (const [id, block] of byId) {
        for (const [field, value] of editableTextFields(block)) {
          this.applyLocalCarnetText(id, field, value);
        }
        // Le texte vit dans Y.Text : on ne réécrit pas `content`/`clearText`
        // dans le JSON, sinon le dernier écrivain écraserait la fusion.
        write(blockKey(id), stripEditableTextFields(block));
      }
      for (const id of deletions) {
        this.root!.delete(blockKey(id));
        this.root!.delete(textKey(id, 'content'));
        this.root!.delete(textKey(id, 'clearText'));
        this.lastPushed.delete(blockKey(id));
        this.observedTextFields.delete(`${id}:content`);
        this.observedTextFields.delete(`${id}:clearText`);
      }
    }, LOCAL_ORIGIN);

    this.lastCarnetBlockIds = new Set(byId.keys());
  }

  /** Reconstruit le carnet complet à partir des clés Yjs (ordre + blocs + méta). */
  private readCarnetDoc(): CarnetDocLike | null {
    if (!this.root) return null;
    const metaValue = this.root.get(CARNET_META_KEY);
    const orderValue = this.root.get(CARNET_ORDER_KEY);
    if (metaValue === undefined && orderValue === undefined) return null;

    const meta = metaValue && typeof metaValue === 'object'
      ? (metaValue as Record<string, unknown>)
      : {};
    const blocks: Array<Record<string, unknown>> = [];
    const seen = new Set<string>();

    const hydrate = (block: Record<string, unknown>): Record<string, unknown> => {
      const id = block.id;
      if (typeof id !== 'string') return block;
      const out = { ...block };
      for (const field of blockTextFieldNames(block)) {
        const text = this.getCarnetText(id, field, false);
        if (text) out[field] = text.toString();
        else if (typeof out[field] !== 'string') out[field] = '';
      }
      return out;
    };

    if (Array.isArray(orderValue)) {
      for (const rawId of orderValue) {
        if (typeof rawId !== 'string' || seen.has(rawId)) continue;
        const block = this.root.get(blockKey(rawId));
        if (block && typeof block === 'object') {
          blocks.push(hydrate(block as Record<string, unknown>));
          seen.add(rawId);
        }
      }
    }

    // Blocs orphelins (absents de l'ordre) : on les ajoute à la fin pour ne
    // jamais perdre de contenu en cas de désynchronisation de l'ordre.
    this.root.forEach((value, key) => {
      if (!key.startsWith(CARNET_BLOCK_PREFIX)) return;
      const id = key.slice(CARNET_BLOCK_PREFIX.length);
      if (seen.has(id) || !value || typeof value !== 'object') return;
      blocks.push(hydrate(value as Record<string, unknown>));
      seen.add(id);
    });

    this.lastCarnetBlockIds = seen;
    return { ...meta, blocks };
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
    this.lastCarnetBlockIds.clear();
    this.observedTextFields.clear();
    this.synced = false;
    if (typeof window !== 'undefined') (window as any).__srCollabActive = false;
  }
}

export const collabClient = new CollabClient();
