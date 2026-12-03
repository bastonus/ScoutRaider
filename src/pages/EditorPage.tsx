/**
 * EditorPage.tsx — Wrapper de l'éditeur ScoutRaider pour une URL de document unique.
 * Route: /d/:identifier  (identifier = 'new' | share_token | project_id)
 *
 * - /d/new          → éditeur vierge, URL mise à jour vers /d/<id> après le premier save
 * - /d/<project_id>  → lien canonique unique : fichier de base ET lien de partage
 * - /d/<share_token> → anciens liens (token commençant par doc_), conservés pour compatibilité
 */

import React, { useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { useApp } from '../AppContext';
import { cloudSync } from '../services/cloudSync';
import App from '../App';

export default function EditorPage() {
    const { identifier } = useParams<{ identifier: string }>();
    const navigate = useNavigate();
    const { state, dispatch } = useApp();
    const {
        isLoading,
        isAuthenticated,
        isGuest,
        cloudProjectId,
        currentProjectRole,
        accessDenied,
        loadSharedDoc,
        loadFromCloud,
        newProject,
    } = useAuth();

    // Track which identifier has already been loaded to avoid double-loads
    const loadedIdentifier = useRef<string | null>(null);
    const syncInitialized = useRef<string | null>(null);
    const accessDeniedAtMount = useRef(accessDenied);
    const stateRef = useRef(state);
    stateRef.current = state;

    // ── Load document when identifier changes ────────────────────────────────
    useEffect(() => {
        if (isLoading) return;
        if (!identifier) return;

        if (identifier === 'new') {
            if (loadedIdentifier.current !== 'new') {
                loadedIdentifier.current = 'new';
                // Un nouveau document doit repartir vierge : l'éditeur conserve
                // sinon le brouillon local de la dernière création.
                try {
                    window.localStorage.removeItem('scoutraider_carnet_doc_v1_default');
                } catch {
                    /* storage indisponible */
                }
                newProject();
            }
            return;
        }

        if (loadedIdentifier.current === identifier) return;

        loadedIdentifier.current = identifier;

        const isToken = identifier.startsWith('doc_');

        if (isToken) {
            loadSharedDoc(identifier);
        } else if (isAuthenticated || !isGuest) {
            loadFromCloud(identifier);
        } else {
            loadSharedDoc(identifier);
        }
    }, [isLoading, identifier, isAuthenticated, isGuest, loadSharedDoc, loadFromCloud, newProject]);

    // ── Accès refusé : redirection vers la page de demande d'accès ──────────
    useEffect(() => {
        if (!accessDenied) return;
        // Ignore un refus hérité d'une navigation précédente : seul un refus
        // survenu après l'ouverture de cette page déclenche la redirection.
        if (accessDenied === accessDeniedAtMount.current) return;
        const params = new URLSearchParams({
            title: accessDenied.projectTitle || 'Document protégé',
            owner: accessDenied.ownerUsername || '',
            auth: accessDenied.requiresAuth ? '1' : '0',
        });
        navigate(`/access/${encodeURIComponent(accessDenied.projectId)}?${params.toString()}`, {
            replace: true,
            state: accessDenied,
        });
    }, [accessDenied, navigate]);

    // ── Initialize Cloud Sync when document loads ───────────────────────────
    useEffect(() => {
        // Ne jamais synchroniser un document partagé en lecture seule : cela
        // pouvait réécrire le document cloud avec l'état local.
        if (currentProjectRole !== 'owner' && currentProjectRole !== 'editor') return;

        // Sur une route /d/<projectId>, l'URL est la source de vérité. On attend
        // que l'état chargé concerne bien ce projet avant d'initialiser l'autosave.
        const routeDocId = identifier && identifier !== 'new' && !identifier.startsWith('doc_')
            ? identifier
            : null;
        if (routeDocId && state.cloud_project_id !== routeDocId) return;

        const docId = routeDocId || state.cloud_project_id || state.current_filepath || identifier;
        if (docId && docId !== 'new' && syncInitialized.current !== docId) {
            // Un changement de document ne doit jamais réutiliser la config
            // d'autosave du projet précédent.
            cloudSync.destroy();
            syncInitialized.current = docId;
            cloudSync.initialize({
                documentId: docId,
                getState: () => stateRef.current,
                dispatch,
                autosaveInterval: 5000
            });
            console.log('[EditorPage] CloudSync initialisé pour:', docId);
        }
    }, [state.cloud_project_id, state.current_filepath, identifier, dispatch, currentProjectRole]);

    // Arrête l'autosave quand on quitte l'éditeur.
    useEffect(() => {
        return () => {
            cloudSync.destroy();
            syncInitialized.current = null;
        };
    }, []);

    // ── After first save on /d/new: redirect to /d/<projectId> ───────────────
    useEffect(() => {
        if (!cloudProjectId) return;
        if (identifier === 'new') {
            // Le lien canonique est l'identifiant du projet, jamais le token de
            // partage : fichier de base et lien de partage restent identiques.
            loadedIdentifier.current = cloudProjectId;
            navigate(`/d/${cloudProjectId}`, { replace: true });
        }
    }, [cloudProjectId, identifier, navigate]);

    return <App />;
}
