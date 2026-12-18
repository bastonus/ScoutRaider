/**
 * AuthContext.tsx — React Context for User Accounts, Guest Sessions, and PostgreSQL Cloud Sync.
 */

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { CloudAuthService, AccessDeniedError, normalizeProjectRole, type UserProfile, type CloudProjectSummary } from './logic/CloudAuthService';
import { useApp } from './AppContext';
import { StateManager } from './logic/StateManager';
import { collabClient } from './collab/collabClient';

export type CloudSyncStatus = 'idle' | 'saving' | 'saved' | 'error' | 'guest';

export type DocumentRole = 'owner' | 'editor' | 'viewer' | null;

export interface AccessDeniedInfo {
    projectId: string;
    projectTitle: string;
    ownerUsername: string;
    requiresAuth: boolean;
}

interface AuthContextType {
    user: UserProfile | null;
    isGuest: boolean;
    isAuthenticated: boolean;
    isLoading: boolean;
    cloudSyncStatus: CloudSyncStatus;
    lastSavedTime: Date | null;
    cloudProjectId: string | null;
    currentProjectRole: DocumentRole;
    shareToken: string | null;
    accessDenied: AccessDeniedInfo | null;
    clearAccessDenied: () => void;
    authModalOpen: boolean;
    projectsModalOpen: boolean;
    shareModalOpen: boolean;
    setAuthModalOpen: (open: boolean) => void;
    setProjectsModalOpen: (open: boolean) => void;
    setShareModalOpen: (open: boolean) => void;
    login: (username: string, password: string) => Promise<void>;
    register: (username: string, password: string, email?: string) => Promise<void>;
    refreshUser: () => Promise<UserProfile | null>;
    continueAsGuest: () => void;
    logout: () => void;
    saveToCloudNow: () => Promise<CloudProjectSummary | null>;
    loadFromCloud: (projectId: string) => Promise<void>;
    loadSharedDoc: (identifier: string) => Promise<void>;
    makeEditableCopy: () => Promise<void>;
    newProject: (presetId?: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Helper to determine if a document state is empty / unmodified from initial state.
 * Prevents auto-saving empty ghost projects on the cloud.
 */
export function isDocumentEmpty(state: any): boolean {
    if (!state) return true;

    // Check routes
    if (Array.isArray(state.routes) && state.routes.length > 0) return false;

    // Check stages
    if (Array.isArray(state.stages) && state.stages.length > 0) return false;

    // Check polygonal steps
    if (Array.isArray(state.polygonal_steps) && state.polygonal_steps.length > 0) return false;

    // Check annotations
    if (Array.isArray(state.point_annotations) && state.point_annotations.length > 0) return false;
    if (Array.isArray(state.area_annotations) && state.area_annotations.length > 0) return false;
    if (Array.isArray(state.draw_annotations) && state.draw_annotations.length > 0) return false;
    if (Array.isArray(state.text_annotations) && state.text_annotations.length > 0) return false;

    // Check carnet
    if (state.carnet_steps && typeof state.carnet_steps === 'object' && Object.keys(state.carnet_steps).length > 0) return false;

    // Check itineraries
    if (Array.isArray(state.itineraries)) {
        for (const it of state.itineraries) {
            if (!it) continue;
            if (Array.isArray(it.stages) && it.stages.length > 0) return false;
            if (Array.isArray(it.routes) && it.routes.length > 0) return false;
            if (Array.isArray(it.polygonal_steps) && it.polygonal_steps.length > 0) return false;
        }
    }

    // Check title: if user explicitly typed a non-default title, it's not empty
    const title = typeof state.document_title === 'string' ? state.document_title.trim() : '';
    if (title && title !== 'Document sans titre') return false;

    return true;
}

// La version dans la clé invalide les anciens caches susceptibles de contenir
// un document local à la place d'un document partagé.
const DOC_CACHE_PREFIX = 'scoutraider_doc_cache_v2_';
const docCacheKey = (id: string) => `${DOC_CACHE_PREFIX}${id}`;
const editorDraftKey = (id?: string | null, filepath?: string | null) =>
    `scoutraider_carnet_doc_v1_${id || filepath || 'default'}`;

function restoreEditorDraft(id: string, state: any) {
    const editorDoc = state?.editor_doc;
    if (!editorDoc) return;
    try {
        localStorage.setItem(editorDraftKey(id), JSON.stringify(editorDoc));
    } catch {
        /* quota — ignore */
    }
}

/** Précharge les permissions en arrière-plan pour une popup de partage instantanée. */
function scheduleSharingPrefetch(projectId: string) {
    if (!projectId || typeof window === 'undefined') return;
    const run = () => CloudAuthService.prefetchSharingDetails(projectId);
    const idle = (window as any).requestIdleCallback;
    if (typeof idle === 'function') {
        idle(run, { timeout: 2000 });
    } else {
        setTimeout(run, 400);
    }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const { state, dispatch } = useApp();

    const [user, setUser] = useState<UserProfile | null>(null);
    const [isGuest, setIsGuest] = useState<boolean>(() => CloudAuthService.isGuest());
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('idle');
    const [lastSavedTime, setLastSavedTime] = useState<Date | null>(null);
    const [cloudProjectId, setCloudProjectId] = useState<string | null>(null);
    const [currentProjectRole, setCurrentProjectRole] = useState<DocumentRole>(null);
    const [shareToken, setShareToken] = useState<string | null>(null);
    const [accessDenied, setAccessDenied] = useState<AccessDeniedInfo | null>(null);

    // Suivi de la parité serveur pour la synchro multi-comptes.
    const stateRef = useRef(state);
    stateRef.current = state;
    const syncStatusRef = useRef(cloudSyncStatus);
    syncStatusRef.current = cloudSyncStatus;
    const remoteVersionRef = useRef<number | null>(null);
    const remoteUpdatedAtRef = useRef<string | null>(null);
    const pollBusyRef = useRef(false);
    const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
    const lastSavedStateHashRef = useRef<string | null>(null);

    const markRemoteApplied = useCallback(() => {
        if (autoSaveTimerRef.current) {
            clearTimeout(autoSaveTimerRef.current);
            autoSaveTimerRef.current = null;
        }
        if (typeof window !== 'undefined') {
            (window as any).__srRemoteAppliedAt = Date.now();
        }
    }, []);

    useEffect(() => {
        const onRemoteApplied = () => markRemoteApplied();
        window.addEventListener('scoutraider:remote-state-applied', onRemoteApplied);
        return () => window.removeEventListener('scoutraider:remote-state-applied', onRemoteApplied);
    }, [markRemoteApplied]);

    const clearAccessDenied = useCallback(() => setAccessDenied(null), []);

    const [authModalOpen, setAuthModalOpen] = useState(false);
    const [projectsModalOpen, setProjectsModalOpen] = useState(false);
    const [shareModalOpen, setShareModalOpen] = useState(false);

    // Load shared document via permalink (?doc=... or ?share=...)
    const loadSharedDoc = useCallback(async (identifier: string) => {
        // Un document partagé est en lecture seule tant que le serveur n'a pas
        // confirmé un rôle supérieur : évite tout autosave écrasant le document.
        setCurrentProjectRole('viewer');
        setCloudProjectId(null);
        dispatch({ type: 'SET_CLOUD_PROJECT_ID', projectId: null });
        setShareToken(null);
        setAccessDenied(null);

        // ── A. Try localStorage cache first (instant, no spinner) ──────────
        const cacheKey = docCacheKey(identifier);
        try {
            const cached = localStorage.getItem(cacheKey);
            if (cached) {
                const parsed = JSON.parse(cached);
                const cachedState = StateManager.deserializeFromLoad(JSON.stringify({
                    _scoutproj: true,
                    _version: '5.0.0',
                    state: parsed.state ?? parsed
                }));
                if (parsed.title) cachedState.document_title = parsed.title;
                restoreEditorDraft(parsed.id || identifier, parsed.state ?? parsed);
                markRemoteApplied();
                dispatch({ type: 'LOAD_PROJECT', state: cachedState });
                dispatch({ type: 'SET_CLOUD_PROJECT_ID', projectId: parsed.id || null });
                remoteVersionRef.current = null;
                remoteUpdatedAtRef.current = parsed.updated_at || null;
                if (parsed.id) setCloudProjectId(parsed.id);
            }
        } catch (_) { /* ignore corrupt cache */ }

        // ── B. Network fetch (silent if cache hit, full spinner if not) ────
        const hasCacheHit = !!localStorage.getItem(cacheKey);
        if (!hasCacheHit) {
            // Ne jamais laisser le document local précédent visible pendant qu'un
            // lien partagé se charge : sinon un échec réseau affiche le mauvais doc.
            dispatch({ type: 'NEW_PROJECT' });
            dispatch({ type: 'SET_LOADING', isLoading: true, text: 'Ouverture du document partagé...' });
        }
        try {
            const data = await CloudAuthService.getSharedProject(identifier);
            const loaded = StateManager.deserializeFromLoad(JSON.stringify({
                _scoutproj: true,
                _version: '5.0.0',
                state: data.state
            }));
            loaded.document_title = data.title;
            restoreEditorDraft(data.id, data.state);

            // Update cache
            try {
                localStorage.setItem(cacheKey, JSON.stringify({
                    id: data.id,
                    title: data.title,
                    state: data.state,
                    updated_at: (data as any).updated_at || new Date().toISOString()
                }));
            } catch (_) { /* quota exceeded — skip cache */ }

            const role = normalizeProjectRole(data.role);
            markRemoteApplied();
            dispatch({ type: 'LOAD_PROJECT', state: loaded });
            dispatch({ type: 'SET_CLOUD_PROJECT_ID', projectId: data.id });
            setCloudProjectId(data.id);
            setCurrentProjectRole(role);
            setShareToken(data.share_token);
            setCloudSyncStatus(role === 'viewer' ? 'idle' : 'saved');
            if (role !== 'viewer') scheduleSharingPrefetch(data.id);
            setLastSavedTime(new Date());
            remoteVersionRef.current = typeof (data as any).version === 'number' ? (data as any).version : null;
            remoteUpdatedAtRef.current = (data as any).updated_at || null;
            setAccessDenied(null);

            if (role === 'viewer') {
                dispatch({ 
                    type: 'ADD_NOTIFICATION', 
                    message: `Document "${data.title}" ouvert en lecture seule (Lecteur).`, 
                    notifType: 'info' 
                });
            } else {
                dispatch({ 
                    type: 'ADD_NOTIFICATION', 
                    message: `Document "${data.title}" ouvert (accès ${role === 'owner' ? 'Propriétaire' : 'Éditeur'}).`, 
                    notifType: 'info' 
                });
            }
        } catch (err: any) {
            if (err instanceof AccessDeniedError) {
                setAccessDenied({
                    projectId: err.projectId,
                    projectTitle: err.projectTitle,
                    ownerUsername: err.ownerUsername,
                    requiresAuth: err.requiresAuth
                });
            } else {
                dispatch({ type: 'ADD_NOTIFICATION', message: `Erreur d'accès : ${err.message}`, notifType: 'error' });
            }
        } finally {
            dispatch({ type: 'SET_LOADING', isLoading: false });
        }
    }, [dispatch]);

    // Initial session & permalink query check
    useEffect(() => {
        let active = true;
        const checkSession = async () => {
            setIsLoading(true);
            const token = CloudAuthService.getToken();
            if (token) {
                const profile = await CloudAuthService.getMe();
                if (active) {
                    if (profile) {
                        setUser(profile);
                        setIsGuest(false);
                        setCloudSyncStatus('saved');
                    } else {
                        // profile is null — check if token was cleared (auth failure)
                        // or just a network/server error (keep session using local decode)
                        const stillHasToken = !!CloudAuthService.getToken();
                        if (stillHasToken) {
                            // Server unreachable but token still valid — stay logged in
                            const local = CloudAuthService.decodeTokenLocally();
                            if (local) {
                                setUser(local);
                                setIsGuest(false);
                                setCloudSyncStatus('idle');
                            } else {
                                // Token expired or corrupt
                                setUser(null);
                                setIsGuest(true);
                                setCloudSyncStatus('guest');
                            }
                        } else {
                            // Token was cleared by logout() inside getMe() — auth failure
                            setUser(null);
                            setIsGuest(true);
                            setCloudSyncStatus('guest');
                        }
                    }
                }
            } else {
                setIsGuest(true);
                setCloudSyncStatus('guest');
            }
            if (active) setIsLoading(false);
        };
        checkSession();
        return () => { active = false; };
    }, [loadSharedDoc]);

    const makeEditableCopy = async () => {
        const newTitle = `Copie de ${state.document_title || 'Document sans titre'}`;
        const copyState = { ...state, document_title: newTitle };
        dispatch({ type: 'SET_DOCUMENT_TITLE', title: newTitle });
        setCloudProjectId(null);
        setCurrentProjectRole('owner');
        setShareToken(null);
        if (!isGuest && user) {
            dispatch({ type: 'SET_LOADING', isLoading: true, text: 'Préparation de votre copie...' });
            try {
                const saved = await CloudAuthService.saveProject(newTitle, copyState, null);
                setCloudProjectId(saved.id);
                setCloudSyncStatus('saved');
                dispatch({ type: 'ADD_NOTIFICATION', message: `Copie modifiable créée : "${newTitle}"`, notifType: 'info' });
            } catch (e: any) {
                dispatch({ type: 'ADD_NOTIFICATION', message: e.message, notifType: 'error' });
            } finally {
                dispatch({ type: 'SET_LOADING', isLoading: false });
            }
        } else {
            dispatch({ type: 'ADD_NOTIFICATION', message: 'Copie locale créée. Connectez-vous pour la sauvegarder sur le cloud.', notifType: 'info' });
        }
    };

    // ─── Actions ──────────────────────────────────────────────────────────────

    const newProject = (presetId?: string) => {
        // L'éditeur conserve un brouillon local keyé sur « default » : sans ce
        // nettoyage, un nouveau document réouvre le contenu précédent.
        try {
            window.localStorage.removeItem('scoutraider_carnet_doc_v1_default');
        } catch {
            /* stockage indisponible */
        }
        dispatch({ type: 'NEW_PROJECT' });
        dispatch({ type: 'SET_CLOUD_PROJECT_ID', projectId: null });
        dispatch({ type: 'SET_CLOUD_SHARE_TOKEN', token: null });
        setCloudProjectId(presetId || null);
        lastSavedStateHashRef.current = null;
        setCurrentProjectRole('owner');
        setShareToken(null);
        setCloudSyncStatus('idle');
        setLastSavedTime(null);
        setAccessDenied(null);
    };

    const login = async (username: string, password: string) => {
        try {
            const data = await CloudAuthService.login(username, password);
            CloudAuthService.invalidateAllSharingDetails();
            setUser(data.user);
            setIsGuest(false);
            setCloudSyncStatus('saved');
            setAuthModalOpen(false);
            dispatch({ type: 'ADD_NOTIFICATION', message: `Connecté en tant que ${data.user.username}`, notifType: 'info' });
        } catch (err: any) {
            throw err;
        }
    };

    const register = async (username: string, password: string, email?: string) => {
        try {
            const data = await CloudAuthService.register(username, password, email || '');
            CloudAuthService.invalidateAllSharingDetails();
            setUser(data.user);
            setIsGuest(false);
            setCloudSyncStatus('saved');
            setAuthModalOpen(false);
            dispatch({ type: 'ADD_NOTIFICATION', message: `Bienvenue, ${data.user.username} ! Vérifiez votre adresse email pour sécuriser votre compte.`, notifType: 'info' });
        } catch (err: any) {
            throw err;
        }
    };

    const refreshUser = async (): Promise<UserProfile | null> => {
        const profile = await CloudAuthService.getMe();
        if (profile) setUser(profile);
        return profile;
    };

    const continueAsGuest = () => {
        CloudAuthService.setGuest(true);
        CloudAuthService.invalidateAllSharingDetails();
        setUser(null);
        setIsGuest(true);
        setCloudProjectId(null);
        dispatch({ type: 'SET_CLOUD_PROJECT_ID', projectId: null });
        setCloudSyncStatus('guest');
        setAuthModalOpen(false);
        dispatch({ type: 'ADD_NOTIFICATION', message: 'Mode Invité activé. Sauvegarde cloud désactivée.', notifType: 'info' });
    };

    const logout = () => {
        CloudAuthService.logout();
        CloudAuthService.invalidateAllSharingDetails();
        setUser(null);
        setIsGuest(true);
        setCloudProjectId(null);
        dispatch({ type: 'SET_CLOUD_PROJECT_ID', projectId: null });
        dispatch({ type: 'SET_CLOUD_SHARE_TOKEN', token: null });
        setCloudSyncStatus('guest');
        dispatch({ type: 'ADD_NOTIFICATION', message: 'Déconnexion effectuée.', notifType: 'info' });
    };

    // Applique un projet reçu du serveur (chargement initial, conflit ou polling).
    const applyRemoteProject = useCallback((data: any) => {
        const loaded = StateManager.deserializeFromLoad(JSON.stringify({
            _scoutproj: true,
            _version: '5.0.0',
            state: data.state,
        }));
        loaded.document_title = data.title;
        restoreEditorDraft(data.id, data.state);
        markRemoteApplied();
        // Le carnet (blocs libres) n'est pas dans l'AppState : on prévient
        // l'éditeur pour qu'il recharge le document reçu du serveur.
        if (data.state?.editor_doc && typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('scoutraider:remote-carnet-doc', {
                detail: { doc: data.state.editor_doc },
            }));
        }
        dispatch({ type: 'LOAD_PROJECT', state: loaded });
        dispatch({ type: 'SET_CLOUD_PROJECT_ID', projectId: data.id });
        setCloudProjectId(data.id);
        const role = normalizeProjectRole(data.role);
        setCurrentProjectRole(role);
        setShareToken(data.share_token || null);
        setCloudSyncStatus(role === 'viewer' ? 'idle' : 'saved');
        setLastSavedTime(new Date());
        setAccessDenied(null);
        remoteVersionRef.current = typeof data.version === 'number' ? data.version : null;
        remoteUpdatedAtRef.current = data.updated_at || null;
        lastSavedStateHashRef.current = JSON.stringify({ title: data.title, state: data.state });
    }, [dispatch]);

    const saveToCloudNow = useCallback(async (): Promise<CloudProjectSummary | null> => {
        if (isGuest || !user) {
            return null;
        }

        if (currentProjectRole === 'viewer') {
            return null;
        }

        // Never auto-save an empty document that hasn't been saved to cloud yet
        if (!cloudProjectId && isDocumentEmpty(state)) {
            setCloudSyncStatus('idle');
            return null;
        }

        setCloudSyncStatus('saving');
        try {
            const docTitle = state.document_title || 'Document sans titre';

            // Inclut le document de l'éditeur (blocs Notion) dans la sauvegarde
            // cloud : il vit dans localStorage, hors de l'AppState.
            let editorDoc: any = null;
            try {
                const draftKey = editorDraftKey(cloudProjectId, state.current_filepath);
                const raw = localStorage.getItem(draftKey);
                if (raw) editorDoc = JSON.parse(raw);
            } catch {
                editorDoc = null;
            }

            const stateForSave = editorDoc ? { ...state, editor_doc: editorDoc } : state;
            const fingerprint = JSON.stringify({ title: docTitle, state: stateForSave });
            if (cloudProjectId && lastSavedStateHashRef.current === fingerprint) {
                setCloudSyncStatus('saved');
                return null;
            }
            // La fusion temps réel est assurée par Yjs. La sauvegarde cloud
            // n'est qu'un instantané de persistance : pas de verrou optimiste
            // ici, sinon deux onglets/comptes se renvoient des conflits 409 en boucle.
            const saved = await CloudAuthService.saveProject(
                docTitle,
                stateForSave,
                cloudProjectId,
                null,
                collabClient.encodeSnapshot(),
            );
            setCloudProjectId(saved.id);
            dispatch({ type: 'SET_CLOUD_PROJECT_ID', projectId: saved.id });
            remoteVersionRef.current = typeof saved.version === 'number' ? saved.version : remoteVersionRef.current;
            remoteUpdatedAtRef.current = saved.updated_at || remoteUpdatedAtRef.current;
            lastSavedStateHashRef.current = fingerprint;
            if (saved.share_token) {
                setShareToken(saved.share_token);
                dispatch({ type: 'SET_CLOUD_SHARE_TOKEN', token: saved.share_token });
            }
            if (!currentProjectRole) {
                setCurrentProjectRole('owner');
            }
            setCloudSyncStatus('saved');
            setLastSavedTime(new Date());

            if (editorDoc) {
                try {
                    localStorage.setItem(editorDraftKey(saved.id), JSON.stringify(editorDoc));
                } catch {
                    /* quota — le brouillon local existant reste disponible */
                }
            }

            // ── C. Update localStorage cache after successful save ──────────
            try {
                localStorage.setItem(docCacheKey(saved.id), JSON.stringify({
                    id: saved.id,
                    title: docTitle,
                    state: stateForSave,
                    updated_at: new Date().toISOString()
                }));
            } catch (_) { /* quota exceeded — skip cache */ }

            return saved;
        } catch (e) {
            if ((e as any)?.code === 'version_conflict' && cloudProjectId) {
                // Un autre compte a sauvegardé entre-temps : on récupère la
                // version serveur et on met l'affichage à jour immédiatement.
                try {
                    const latest = await CloudAuthService.getProject(cloudProjectId);
                    applyRemoteProject(latest);
                    dispatch({
                        type: 'ADD_NOTIFICATION',
                        message: 'Document mis à jour depuis un autre compte. Affichage synchronisé.',
                        notifType: 'warning',
                    });
                    return null;
                } catch (refreshError) {
                    console.error('Cloud sync conflict refresh error:', refreshError);
                }
            }
            console.error('Cloud auto-save error:', e);
            setCloudSyncStatus('error');
            return null;
        }
    }, [isGuest, user, state, cloudProjectId, currentProjectRole, applyRemoteProject]);

    const loadFromCloud = async (projectId: string) => {
        // Évite qu'un autosave parte vers le document précédent pendant le
        // chargement : lecture seule jusqu'à confirmation du rôle serveur.
        setCurrentProjectRole('viewer');
        setCloudProjectId(null);
        dispatch({ type: 'SET_CLOUD_PROJECT_ID', projectId: null });
        setShareToken(null);
        setAccessDenied(null);

        // ── A. Try localStorage cache first (instant, no spinner) ──────────
        const cacheKey = docCacheKey(projectId);
        try {
            const cached = localStorage.getItem(cacheKey);
            if (cached) {
                const parsed = JSON.parse(cached);
                const cachedState = StateManager.deserializeFromLoad(JSON.stringify({
                    _scoutproj: true,
                    _version: '5.0.0',
                    state: parsed.state ?? parsed
                }));
                if (parsed.title) cachedState.document_title = parsed.title;
                restoreEditorDraft(parsed.id || projectId, parsed.state ?? parsed);
                markRemoteApplied();
                dispatch({ type: 'LOAD_PROJECT', state: cachedState });
                dispatch({ type: 'SET_CLOUD_PROJECT_ID', projectId: parsed.id || projectId });
                remoteVersionRef.current = null;
                remoteUpdatedAtRef.current = parsed.updated_at || null;
                if (parsed.id) setCloudProjectId(parsed.id);
            }
        } catch (_) { /* ignore corrupt cache */ }

        // ── B. Network fetch (silent if cache hit, full spinner if not) ────
        const hasCacheHit = !!localStorage.getItem(cacheKey);
        if (!hasCacheHit) {
            dispatch({ type: 'NEW_PROJECT' });
            dispatch({ type: 'SET_LOADING', isLoading: true, text: 'Chargement depuis le cloud...' });
        }
        try {
            const data: any = await CloudAuthService.getProject(projectId);
            const loaded = StateManager.deserializeFromLoad(JSON.stringify({
                _scoutproj: true,
                _version: '5.0.0',
                state: data.state
            }));
            loaded.document_title = data.title;
            restoreEditorDraft(data.id, data.state);

            // Update cache with fresh network data
            try {
                localStorage.setItem(cacheKey, JSON.stringify({
                    id: data.id,
                    title: data.title,
                    state: data.state,
                    updated_at: data.updated_at || new Date().toISOString()
                }));
            } catch (_) { /* quota exceeded — skip cache */ }

            const role = normalizeProjectRole(data.role || (data.owner_id === user?.id ? 'owner' : 'viewer'));
            markRemoteApplied();
            dispatch({ type: 'LOAD_PROJECT', state: loaded });
            dispatch({ type: 'SET_CLOUD_PROJECT_ID', projectId: data.id });
            setCloudProjectId(data.id);
            setCurrentProjectRole(role);
            setShareToken(data.share_token || null);
            setCloudSyncStatus(role === 'viewer' ? 'idle' : 'saved');
            if (role !== 'viewer') scheduleSharingPrefetch(data.id);
            setLastSavedTime(new Date());
            remoteVersionRef.current = typeof (data as any).version === 'number' ? (data as any).version : null;
            remoteUpdatedAtRef.current = (data as any).updated_at || null;
            setProjectsModalOpen(false);
        } catch (e: any) {
            if (e instanceof AccessDeniedError) {
                setAccessDenied({
                    projectId: e.projectId,
                    projectTitle: e.projectTitle,
                    ownerUsername: e.ownerUsername,
                    requiresAuth: e.requiresAuth,
                });
            } else {
                dispatch({ type: 'ADD_NOTIFICATION', message: `Erreur: ${e.message}`, notifType: 'error' });
            }
        } finally {
            dispatch({ type: 'SET_LOADING', isLoading: false });
        }
    };

    // ─── Debounced Auto-Save (when authenticated) ──────────────────────────────

    const initialLoadRef = useRef(true);

    useEffect(() => {
        // Skip auto-save on initial mount
        if (initialLoadRef.current) {
            initialLoadRef.current = false;
            return;
        }

        if (isGuest || !user) {
            setCloudSyncStatus('guest');
            return;
        }

        if (currentProjectRole === 'viewer') {
            return;
        }

        // N'auto-sauvegarde que depuis un document ouvert. Sans ce garde-fou,
        // revenir sur /projects peut créer un document fantôme si l'état local
        // contient encore les données du dernier carnet.
        const isDocumentRoute = typeof window !== 'undefined'
            && /^#\/d(\/|$)/.test(window.location.hash || '');
        if (!isDocumentRoute) {
            setCloudSyncStatus('idle');
            return;
        }

        // Do not auto-save if project hasn't been saved to cloud yet and document is empty
        if (!cloudProjectId && isDocumentEmpty(state)) {
            setCloudSyncStatus('idle');
            return;
        }

        // Ignore les changements reçus d'un autre client Yjs : ils sont déjà
        // persistés par le serveur de collaboration et ne doivent pas relancer
        // une sauvegarde cloud à chaque frappe distante.
        const lastRemoteAppliedAt = Number((window as any).__srRemoteAppliedAt || 0);
        if (Date.now() - lastRemoteAppliedAt < 500) {
            return;
        }

        // Debounce auto-save by 1.8 seconds after state mutation.
        // Le statut « saving » n'est posé qu'au début de la vraie requête,
        // sinon l'indicateur tourne pendant toute la saisie.
        if (autoSaveTimerRef.current) {
            clearTimeout(autoSaveTimerRef.current);
        }

        autoSaveTimerRef.current = setTimeout(() => {
            const lastRemoteAppliedAt = Number((window as any).__srRemoteAppliedAt || 0);
            if (Date.now() - lastRemoteAppliedAt < 600) return;
            saveToCloudNow();
        }, 1800);

        return () => {
            if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
        };
    }, [
        state.document_title,
        state.stages,
        state.routes,
        state.polygonal_steps,
        state.itineraries,
        state.point_annotations,
        state.area_annotations,
        state.draw_annotations,
        state.theme_id,
        state.active_preset_id,
        isGuest,
        user,
        currentProjectRole,
        cloudProjectId,
        saveToCloudNow
    ]);

    // ─── Autosave du carnet (blocs libres) ───────────────────────────────────
    // Le carnet vit hors AppState : ses modifications n'ont pas d'effet sur
    // l'autosave ci-dessus. On écoute donc son événement dédié.
    useEffect(() => {
        if (isGuest || !user) return;
        const onDocumentEdited = () => {
            if (currentProjectRole === 'viewer') return;
            const isDocumentRoute = typeof window !== 'undefined'
                && /^#\/d(\/|$)/.test(window.location.hash || '');
            if (!isDocumentRoute) return;
            if (!cloudProjectId && isDocumentEmpty(state)) return;

            const appliedAt = Number((window as any).__srRemoteAppliedAt || 0);
            if (Date.now() - appliedAt < 600) return;

            if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
            autoSaveTimerRef.current = setTimeout(() => {
                const lastRemoteAppliedAt = Number((window as any).__srRemoteAppliedAt || 0);
                if (Date.now() - lastRemoteAppliedAt < 600) return;
                saveToCloudNow();
            }, 1800);
        };
        window.addEventListener('scoutraider:document-edited', onDocumentEdited);
        return () => window.removeEventListener('scoutraider:document-edited', onDocumentEdited);
    }, [isGuest, user, currentProjectRole, cloudProjectId, state, saveToCloudNow]);

    // ─── Synchronisation multi-comptes (polling de version) ───────────────────
    useEffect(() => {
        if (isGuest || !user || !cloudProjectId) return;
        const isDocumentRoute = typeof window !== 'undefined'
            && /^#\/d(\/|$)/.test(window.location.hash || '');
        if (!isDocumentRoute) return;

        let cancelled = false;

        const poll = async () => {
            if (cancelled || pollBusyRef.current) return;
            if ((window as any).__srCollabActive) return;
            if (typeof document !== 'undefined' && document.hidden) return;
            pollBusyRef.current = true;
            try {
                const data = await CloudAuthService.getProject(cloudProjectId);
                if (cancelled) return;

                const incomingVersion = typeof (data as any).version === 'number'
                    ? (data as any).version
                    : null;
                const incomingUpdatedAt = (data as any).updated_at || null;
                const knownVersion = remoteVersionRef.current;
                const knownUpdatedAt = remoteUpdatedAtRef.current;
                const remoteChanged =
                    (incomingVersion !== null && knownVersion !== null && incomingVersion !== knownVersion) ||
                    (incomingVersion === null && incomingUpdatedAt && knownUpdatedAt && incomingUpdatedAt !== knownUpdatedAt);

                if (!remoteChanged) {
                    remoteVersionRef.current = incomingVersion ?? remoteVersionRef.current;
                    remoteUpdatedAtRef.current = incomingUpdatedAt ?? remoteUpdatedAtRef.current;
                    return;
                }

                const localDirty =
                    syncStatusRef.current === 'saving' ||
                    syncStatusRef.current === 'error';

                if (localDirty) {
                    // On attend que la sauvegarde locale se termine ; pas de
                    // notification répétitive à chaque polling.
                    return;
                }

                // Aucun changement local en attente : on adopte la version serveur.
                applyRemoteProject(data);
            } catch {
                /* réseau indisponible / accès révoqué : on réessaiera */
            } finally {
                pollBusyRef.current = false;
            }
        };

        const interval = window.setInterval(poll, 4000);
        const onVisible = () => { if (typeof document !== 'undefined' && !document.hidden) void poll(); };
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('focus', onVisible);
        void poll();

        return () => {
            cancelled = true;
            window.clearInterval(interval);
            document.removeEventListener('visibilitychange', onVisible);
            window.removeEventListener('focus', onVisible);
        };
    }, [isGuest, user, cloudProjectId, applyRemoteProject, dispatch]);

    return (
        <AuthContext.Provider value={{
            user,
            isGuest,
            isAuthenticated: !isGuest && !!user,
            isLoading,
            cloudSyncStatus,
            lastSavedTime,
            cloudProjectId,
            currentProjectRole,
            shareToken,
            accessDenied,
            clearAccessDenied,
            authModalOpen,
            projectsModalOpen,
            shareModalOpen,
            setAuthModalOpen,
            setProjectsModalOpen,
            setShareModalOpen,
            login,
            register,
            refreshUser,
            continueAsGuest,
            logout,
            saveToCloudNow,
            loadFromCloud,
            loadSharedDoc,
            makeEditableCopy,
            newProject,
        }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth(): AuthContextType {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
