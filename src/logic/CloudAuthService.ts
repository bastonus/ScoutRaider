/**
 * CloudAuthService.ts — Client service for ScoutRaider account authentication and PostgreSQL cloud sync.
 * Supports Web (same-origin relative paths) and Electron (remote server fallback).
 */

import type { AppState } from './types';

export interface UserProfile {
    id: string;
    username: string;
    email?: string | null;
    email_verified?: boolean;
    created_at?: string;
    last_login?: string | null;
}

export interface CloudProjectSummary {
    id: string;
    title: string;
    share_token?: string;
    is_public?: boolean;
    public_role?: 'viewer' | 'editor';
    owner_id?: string;
    owner_username?: string;
    role?: 'owner' | 'editor' | 'viewer';
    is_owner?: boolean;
    preview_text?: string;
    created_at: string;
    updated_at: string;
    version?: number;
}

export interface Collaborator {
    share_id: string;
    user_id: string;
    username: string;
    email?: string | null;
    role: 'viewer' | 'editor';
    created_at: string;
}

export interface ProjectAccessRequest {
    id: string;
    project_id: string;
    requester_user_id?: string | null;
    requester_name: string;
    requester_email?: string | null;
    message?: string | null;
    status: 'pending' | 'approved' | 'rejected';
    created_at: string;
}

export function generateDocId(): string {
    const chars = '0123456789abcdef';
    let rand = '';
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        const array = new Uint8Array(14);
        crypto.getRandomValues(array);
        for (let i = 0; i < 14; i++) {
            rand += chars[array[i] % 16];
        }
    } else {
        for (let i = 0; i < 14; i++) {
            rand += chars[Math.floor(Math.random() * 16)];
        }
    }
    return `doc_${rand}`;
}

export interface ProjectSharingDetails {
    project_id: string;
    title: string;
    share_token: string;
    is_public: boolean;
    public_role: 'viewer' | 'editor';
    is_owner: boolean;
    owner: {
        id: string;
        username: string;
    };
    collaborators: Collaborator[];
    access_requests?: ProjectAccessRequest[];
}

export type ProjectRole = 'owner' | 'editor' | 'viewer';

/** Normalise les rôles renvoyés par les anciennes versions de l'API (`read`/`edit`). */
export function normalizeProjectRole(role: unknown): ProjectRole {
    const value = String(role || '').toLowerCase();
    if (value === 'owner') return 'owner';
    if (value === 'editor' || value === 'edit' || value === 'write') return 'editor';
    return 'viewer';
}

interface SharingCacheEntry {
    data: ProjectSharingDetails;
    timestamp: number;
}

export class AccessDeniedError extends Error {
    projectId: string;
    projectTitle: string;
    ownerUsername: string;
    requiresAuth: boolean;

    constructor(data: { project_id: string; project_title: string; owner_username: string; requires_auth: boolean; message?: string }) {
        super(data.message || "Accès restreint au document.");
        this.name = "AccessDeniedError";
        this.projectId = data.project_id;
        this.projectTitle = data.project_title;
        this.ownerUsername = data.owner_username;
        this.requiresAuth = data.requires_auth;
    }
}

export interface MarketplaceModule {
    id: string;
    name: string;
    category: 'code' | 'orchestration' | 'theme' | string;
    description: string;
    author_id?: string;
    author_username?: string;
    version: string;
    is_public: boolean;
    code?: string;
    config?: Record<string, any>;
    preview_image?: string;
    likes_count?: number;
    forked_from_id?: string;
    created_at?: string;
    updated_at?: string;
}

export interface UserLibraryItem {
    id: string;
    user_id: string;
    module_id: string;
    custom_name?: string;
    category: string;
    synced_at: string;
    local_overrides?: Record<string, any>;
    module_name?: string;
    module_desc?: string;
    version?: string;
    author_username?: string;
    preview_image?: string;
    is_public?: boolean;
}

const DEFAULT_REMOTE_API = 'https://scoutraider.silverhorse.fr';

export class CloudAuthService {
    private static TOKEN_KEY = 'scoutraider_token';
    private static LEGACY_TOKEN_KEY = 'scoutraider_auth_token';
    private static REFRESH_KEY = 'scoutraider_refresh';
    private static GUEST_KEY = 'scoutraider_is_guest';

    // Cache mémoire des permissions : ouverture instantanée de la popup de partage
    // et rafraîchissement silencieux en arrière-plan (stale-while-revalidate).
    private static sharingCache = new Map<string, SharingCacheEntry>();
    private static sharingRequests = new Map<string, Promise<ProjectSharingDetails>>();
    private static SHARING_CACHE_TTL = 30_000;

    static getBaseUrl(): string {
        // If running in browser hosted on scoutraider.silverhorse.fr → relative URLs (nginx handles /api)
        if (typeof window !== 'undefined') {
            const origin = window.location.origin;
            if (!origin.startsWith('file:')) {
                // On localhost in dev, check if VITE_API_URL is set to override
                const viteApi = (import.meta as any).env?.VITE_API_URL;
                if (viteApi) return viteApi;
                // On localhost without local backend, fall back to prod
                if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
                    return DEFAULT_REMOTE_API;
                }
                return ''; // On prod server: relative URLs hit nginx /api
            }
        }
        return DEFAULT_REMOTE_API;
    }

    static getToken(): string | null {
        if (typeof localStorage === 'undefined') return null;
        const token = localStorage.getItem(this.TOKEN_KEY) || localStorage.getItem(this.LEGACY_TOKEN_KEY);
        if (!token || token === 'undefined' || token === 'null') return null;
        return token;
    }

    static setToken(token: string | undefined | null, refreshToken?: string | null) {
        if (typeof localStorage !== 'undefined') {
            if (!token || token === 'undefined' || token === 'null') {
                this.logout();
                return;
            }
            localStorage.setItem(this.TOKEN_KEY, token);
            localStorage.setItem(this.LEGACY_TOKEN_KEY, token);
            if (refreshToken) {
                localStorage.setItem(this.REFRESH_KEY, refreshToken);
            }
            localStorage.removeItem(this.GUEST_KEY);
        }
    }

    static isGuest(): boolean {
        if (typeof localStorage === 'undefined') return true;
        const guestFlag = localStorage.getItem(this.GUEST_KEY);
        const token = this.getToken();
        return guestFlag === 'true' || !token;
    }

    static setGuest(isGuest: boolean) {
        if (typeof localStorage !== 'undefined') {
            if (isGuest) {
                localStorage.setItem(this.GUEST_KEY, 'true');
                localStorage.removeItem(this.TOKEN_KEY);
                localStorage.removeItem(this.LEGACY_TOKEN_KEY);
                localStorage.removeItem(this.REFRESH_KEY);
            } else {
                localStorage.removeItem(this.GUEST_KEY);
            }
        }
    }

    static logout() {
        if (typeof localStorage !== 'undefined') {
            localStorage.removeItem(this.TOKEN_KEY);
            localStorage.removeItem(this.LEGACY_TOKEN_KEY);
            localStorage.removeItem(this.REFRESH_KEY);
            localStorage.setItem(this.GUEST_KEY, 'true');
        }
    }

    private static getHeaders(): Record<string, string> {
        const headers: Record<string, string> = {
            'Content-Type': 'application/json'
        };
        const token = this.getToken();
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
        return headers;
    }

    // ─── Authentication ───────────────────────────────────────────────────────

    static async checkAvailability(params: { username?: string; email?: string }): Promise<{
        username_available?: boolean;
        username_valid?: boolean;
        email_available?: boolean;
    }> {
        const query = new URLSearchParams();
        if (params.username) query.set('username', params.username);
        if (params.email) query.set('email', params.email);
        const res = await fetch(`${this.getBaseUrl()}/api/auth/availability?${query.toString()}`);
        if (!res.ok) throw new Error('Vérification indisponible');
        return await res.json();
    }

    static async register(username: string, password: string, email?: string): Promise<{ user: UserProfile; token: string }> {
        const res = await fetch(`${this.getBaseUrl()}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, email: email || `${username}@scoutraider.local` })
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({ detail: 'Échec de l\'inscription' }));
            const detail = Array.isArray(err.detail) ? (err.detail[0]?.msg || 'Échec de l\'inscription') : err.detail;
            throw new Error(detail || 'Échec de l\'inscription');
        }

        // Connexion automatique après inscription réussie
        return await this.login(username, password);
    }

    static async login(username: string, password: string): Promise<{ user: UserProfile; token: string }> {
        const res = await fetch(`${this.getBaseUrl()}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({ detail: 'Identifiants incorrects' }));
            throw new Error(err.detail || 'Identifiants incorrects');
        }

        const data = await res.json();
        const token = data.access_token || data.token;
        if (!token) {
            throw new Error('Réponse d\'authentification invalide (aucun jeton reçu).');
        }
        this.setToken(token, data.refresh_token);

        // Récupérer le profil utilisateur
        let user: UserProfile | null = data.user || null;
        if (!user) {
            user = await this.getMe();
        }
        if (!user) {
            user = this.decodeTokenLocally();
        }
        if (!user) {
            user = { id: '', username, email: null };
        }

        return { user, token };
    }

    static async verifyEmail(token: string): Promise<{ message: string; email_verified: boolean }> {
        const res = await fetch(`${this.getBaseUrl()}/api/auth/verify-email`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Lien de vérification invalide.');
        return data;
    }

    static async resendVerification(): Promise<{ message: string; sent: boolean; email_verified: boolean; debug_verification_url?: string }> {
        const res = await fetch(`${this.getBaseUrl()}/api/auth/resend-verification`, {
            method: 'POST',
            headers: this.getHeaders(),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(typeof data.detail === 'string' ? data.detail : "Impossible d'envoyer l'email.");
        return data;
    }

    static async forgotPassword(email: string): Promise<{ message: string; debug_reset_url?: string }> {
        const res = await fetch(`${this.getBaseUrl()}/api/auth/forgot-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email }),
        });
        const data = await res.json().catch(() => ({}));
        const detail = Array.isArray(data.detail) ? data.detail[0]?.msg : data.detail;
        if (!res.ok) throw new Error(typeof detail === 'string' ? detail : "Impossible d'envoyer l'email de réinitialisation.");
        return data;
    }

    static async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
        const res = await fetch(`${this.getBaseUrl()}/api/auth/reset-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, new_password: newPassword }),
        });
        const data = await res.json().catch(() => ({}));
        const detail = Array.isArray(data.detail) ? data.detail[0]?.msg : data.detail;
        if (!res.ok) throw new Error(typeof detail === 'string' ? detail : 'Impossible de réinitialiser le mot de passe.');
        return data;
    }

    static async updateProfile(payload: { username?: string; email?: string; current_password?: string }): Promise<UserProfile> {
        const res = await fetch(`${this.getBaseUrl()}/api/auth/me`, {
            method: 'PATCH',
            headers: this.getHeaders(),
            body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        const detail = Array.isArray(data.detail) ? data.detail[0]?.msg : data.detail;
        if (!res.ok) throw new Error(typeof detail === 'string' ? detail : 'Impossible de modifier le profil.');
        return data;
    }

    static async changePassword(currentPassword: string, newPassword: string): Promise<{ message: string }> {
        const res = await fetch(`${this.getBaseUrl()}/api/auth/change-password`, {
            method: 'POST',
            headers: this.getHeaders(),
            body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
        });
        const data = await res.json().catch(() => ({}));
        const detail = Array.isArray(data.detail) ? data.detail[0]?.msg : data.detail;
        if (!res.ok) throw new Error(typeof detail === 'string' ? detail : 'Impossible de modifier le mot de passe.');
        return data;
    }

    static async getMe(): Promise<UserProfile | null> {
        const token = this.getToken();
        if (!token) return null;

        try {
            const res = await fetch(`${this.getBaseUrl()}/api/auth/me`, {
                headers: this.getHeaders()
            });
            if (!res.ok) {
                if (res.status === 401 || res.status === 404) {
                    // Token explicitly rejected by server — clear session
                    this.logout();
                    return null;
                }
                // 5xx or other error — network/server issue, keep token, fall through to local decode
                return this.decodeTokenLocally();
            }
            const data = await res.json();
            return data.user || data;
        } catch {
            // Network error (offline, timeout, etc.) — don't log out, use local JWT decode
            return this.decodeTokenLocally();
        }
    }

    /** Decode JWT payload locally (no signature verification) — for offline fallback only. */
    static decodeTokenLocally(): UserProfile | null {
        const token = this.getToken();
        if (!token) return null;
        try {
            const parts = token.split('.');
            if (parts.length !== 3) return null;
            const payload = JSON.parse(atob(parts[1]));
            // Check expiry
            if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
                this.logout();
                return null;
            }
            return {
                id: payload.sub,
                username: payload.username,
                email: payload.email || null,
            };
        } catch {
            return null;
        }
    }

    // ─── Cloud Projects ───────────────────────────────────────────────────────

    static async listProjects(): Promise<CloudProjectSummary[]> {
        const res = await fetch(`${this.getBaseUrl()}/api/projects`, {
            headers: this.getHeaders()
        });
        if (!res.ok) {
            throw new Error('Impossible de charger les projets distants');
        }
        return await res.json();
    }

    static async getProject(projectId: string): Promise<{ id: string; title: string; state: AppState; role?: ProjectRole; is_owner?: boolean; share_token?: string | null; updated_at?: string; version?: number }> {
        const res = await fetch(`${this.getBaseUrl()}/api/projects/${projectId}`, {
            headers: this.getHeaders(),
            signal: AbortSignal.timeout(20000),
        });
        if (!res.ok) {
            if (res.status === 403) {
                throw this.createAccessDeniedError(projectId, false, await res.json().catch(() => null));
            }
            throw new Error('Impossible de charger le projet distant');
        }
        const data = await res.json();
        return { ...data, role: normalizeProjectRole(data.role) };
    }

    static async saveProject(title: string, state: AppState, projectId?: string | null, expectedVersion?: number | null, yjsSnapshot?: { yjs_update: string; state_vector?: string } | null): Promise<CloudProjectSummary> {
        // Strip transient/local fields
        const cleanState: any = { ...state };
        delete cleanState.is_loading;
        delete cleanState.loading_text;
        delete cleanState.notifications;
        delete cleanState.current_filepath;

        const res = await fetch(`${this.getBaseUrl()}/api/projects`, {
            method: 'POST',
            headers: this.getHeaders(),
            signal: AbortSignal.timeout(20000),
            body: JSON.stringify({
                id: projectId || undefined,
                title: title.trim() || 'Document sans titre',
                state: cleanState,
                ...(expectedVersion !== undefined && expectedVersion !== null
                    ? { expected_version: expectedVersion }
                    : {}),
                ...(yjsSnapshot?.yjs_update
                    ? { yjs_update: yjsSnapshot.yjs_update, state_vector: yjsSnapshot.state_vector }
                    : {}),
            })
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({ detail: 'Erreur lors de la sauvegarde cloud' }));
            if (res.status === 409) {
                const detail = err?.detail && typeof err.detail === 'object' ? err.detail : {};
                const conflict: any = new Error(detail.message || 'Le document a été modifié par un autre utilisateur.');
                conflict.code = 'version_conflict';
                conflict.currentVersion = detail.current_version;
                conflict.updatedAt = detail.updated_at;
                throw conflict;
            }
            throw new Error(err.detail || 'Erreur lors de la sauvegarde cloud');
        }

        return await res.json();
    }

    static async deleteProject(projectId: string): Promise<boolean> {
        const res = await fetch(`${this.getBaseUrl()}/api/projects/${projectId}`, {
            method: 'DELETE',
            headers: this.getHeaders()
        });
        return res.ok;
    }

    // ─── Sharing & Permissions ────────────────────────────────────────────────

    /** Retourne les permissions déjà connues sans déclencher de requête réseau. */
    static peekSharingDetails(projectId: string): ProjectSharingDetails | null {
        return this.sharingCache.get(projectId)?.data ?? null;
    }

    /** Injecte des permissions dans le cache (mise à jour optimiste). */
    static primeSharingDetails(projectId: string, details: ProjectSharingDetails): void {
        this.sharingCache.set(projectId, { data: details, timestamp: Date.now() });
    }

    static invalidateSharingDetails(projectId: string): void {
        this.sharingCache.delete(projectId);
    }

    static invalidateAllSharingDetails(): void {
        this.sharingCache.clear();
        this.sharingRequests.clear();
    }

    /** Précharge les permissions (ex. survol du bouton Partager) sans bloquer l'UI. */
    static prefetchSharingDetails(projectId: string): void {
        if (!projectId || this.sharingCache.has(projectId)) return;
        this.getSharingDetails(projectId).catch(() => { /* silencieux */ });
    }

    static async getSharingDetails(
        projectId: string,
        options: { force?: boolean; maxAgeMs?: number } = {}
    ): Promise<ProjectSharingDetails> {
        const { force = false, maxAgeMs = this.SHARING_CACHE_TTL } = options;
        const cached = this.sharingCache.get(projectId);
        if (!force && cached && Date.now() - cached.timestamp < maxAgeMs) {
            return cached.data;
        }

        // Déduplique les requêtes concurrentes pour un même projet.
        const inFlight = this.sharingRequests.get(projectId);
        if (inFlight) return inFlight;

        const request = (async () => {
            const res = await fetch(`${this.getBaseUrl()}/api/projects/${projectId}/share`, {
                headers: this.getHeaders()
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({ detail: 'Impossible de récupérer les autorisations' }));
                throw new Error(err.detail || 'Impossible de récupérer les autorisations');
            }
            const details = await res.json() as ProjectSharingDetails;
            details.public_role = normalizeProjectRole(details.public_role) === 'editor' ? 'editor' : 'viewer';
            details.collaborators = (details.collaborators || []).map((collaborator) => ({
                ...collaborator,
                role: normalizeProjectRole(collaborator.role) === 'editor' ? 'editor' : 'viewer',
            }));
            this.sharingCache.set(projectId, { data: details, timestamp: Date.now() });
            return details;
        })().finally(() => {
            this.sharingRequests.delete(projectId);
        });

        this.sharingRequests.set(projectId, request);
        return request;
    }

    static async inviteCollaborator(projectId: string, usernameOrEmail: string, role: 'viewer' | 'editor' = 'viewer'): Promise<{ success: boolean; username: string; role: string }> {
        const res = await fetch(`${this.getBaseUrl()}/api/projects/${projectId}/share`, {
            method: 'POST',
            headers: this.getHeaders(),
            body: JSON.stringify({ username_or_email: usernameOrEmail, role })
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({ detail: 'Échec de l\'invitation' }));
            throw new Error(err.detail || 'Échec de l\'invitation');
        }
        return await res.json();
    }

    static async removeCollaborator(projectId: string, targetUserId: string): Promise<boolean> {
        const res = await fetch(`${this.getBaseUrl()}/api/projects/${projectId}/share/${targetUserId}`, {
            method: 'DELETE',
            headers: this.getHeaders()
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({ detail: 'Impossible de retirer le collaborateur' }));
            throw new Error(err.detail || 'Impossible de retirer le collaborateur');
        }
        return true;
    }

    static async updatePublicAccess(projectId: string, isPublic: boolean, publicRole: 'viewer' | 'editor' = 'viewer'): Promise<{ is_public: boolean; public_role: string }> {
        const res = await fetch(`${this.getBaseUrl()}/api/projects/${projectId}/public-access`, {
            method: 'POST',
            headers: this.getHeaders(),
            body: JSON.stringify({ is_public: isPublic, public_role: publicRole })
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({ detail: 'Impossible de modifier l\'accès général' }));
            throw new Error(err.detail || 'Impossible de modifier l\'accès général');
        }
        return await res.json();
    }

    /** Construit une erreur d'accès exploitable même si l'API renvoie une simple chaîne. */
    private static createAccessDeniedError(identifier: string, requiresAuth: boolean, body: any): AccessDeniedError {
        const detail = body && typeof body === 'object' ? body.detail : null;
        if (detail && typeof detail === 'object' && (detail.error === 'access_denied' || detail.project_id)) {
            return new AccessDeniedError({
                project_id: String(detail.project_id || identifier),
                project_title: String(detail.project_title || detail.title || 'Document protégé'),
                owner_username: String(detail.owner_username || detail.owner || 'le propriétaire'),
                requires_auth: Boolean(detail.requires_auth ?? requiresAuth),
                message: typeof detail.message === 'string' ? detail.message : undefined,
            });
        }
        return new AccessDeniedError({
            project_id: String(detail && detail.project_id ? detail.project_id : identifier),
            project_title: 'Document protégé',
            owner_username: 'le propriétaire',
            requires_auth: requiresAuth,
            message: typeof detail === 'string' ? detail : undefined,
        });
    }

    static async getSharedProject(identifier: string): Promise<{ id: string; title: string; state: AppState; role: ProjectRole; is_owner: boolean; share_token: string; updated_at?: string; version?: number }> {
        const res = await fetch(`${this.getBaseUrl()}/api/projects/shared/${encodeURIComponent(identifier)}`, {
            headers: this.getHeaders()
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({ detail: 'Document inaccessible ou introuvable' }));
            const detail = err && err.detail;
            if (res.status === 403 || (detail && typeof detail === 'object' && detail.error === 'access_denied')) {
                throw this.createAccessDeniedError(identifier, res.status === 401 || !this.getToken(), err);
            }
            throw new Error(typeof detail === 'string' ? detail : 'Document inaccessible ou introuvable');
        }
        const data = await res.json();
        return { ...data, role: normalizeProjectRole(data.role) };
    }

    static async requestAccess(projectId: string, requesterName?: string, requesterEmail?: string, message?: string): Promise<{ success: boolean; message: string }> {
        const res = await fetch(`${this.getBaseUrl()}/api/projects/${projectId}/request-access`, {
            method: 'POST',
            headers: this.getHeaders(),
            body: JSON.stringify({
                requester_name: requesterName,
                requester_email: requesterEmail,
                message: message
            })
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({ detail: 'Échec de l\'envoi de la demande d\'accès.' }));
            throw new Error(typeof err.detail === 'string' ? err.detail : 'Échec de l\'envoi de la demande d\'accès.');
        }
        return await res.json();
    }

    static async respondAccessRequest(projectId: string, requestId: string, action: 'approve' | 'reject', role: 'viewer' | 'editor' = 'viewer'): Promise<{ id: string; status: string }> {
        const res = await fetch(`${this.getBaseUrl()}/api/projects/${projectId}/access-requests/${requestId}/respond`, {
            method: 'POST',
            headers: this.getHeaders(),
            body: JSON.stringify({ action, role })
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({ detail: 'Échec du traitement de la demande.' }));
            throw new Error(typeof err.detail === 'string' ? err.detail : 'Échec du traitement de la demande.');
        }
        return await res.json();
    }

    // ─── Marketplace & Community Modules ──────────────────────────────────────

    static async listMarketplaceModules(category?: string, search?: string): Promise<MarketplaceModule[]> {
        const params = new URLSearchParams();
        if (category && category !== 'all') params.append('category', category);
        if (search) params.append('search', search);

        const url = `${this.getBaseUrl()}/api/marketplace/modules${params.toString() ? '?' + params.toString() : ''}`;
        const res = await fetch(url, { headers: this.getHeaders() });
        if (!res.ok) return [];
        return await res.json();
    }

    static async getMarketplaceModule(moduleId: string): Promise<MarketplaceModule> {
        const res = await fetch(`${this.getBaseUrl()}/api/marketplace/modules/${moduleId}`, {
            headers: this.getHeaders()
        });
        if (!res.ok) throw new Error('Module introuvable.');
        return await res.json();
    }

    static async saveMarketplaceModule(moduleData: Partial<MarketplaceModule>): Promise<MarketplaceModule> {
        const isUpdate = !!moduleData.id;
        const url = isUpdate 
            ? `${this.getBaseUrl()}/api/marketplace/modules/${moduleData.id}`
            : `${this.getBaseUrl()}/api/marketplace/modules`;

        const method = isUpdate ? 'PUT' : 'POST';
        const res = await fetch(url, {
            method,
            headers: this.getHeaders(),
            body: JSON.stringify(moduleData)
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({ detail: 'Échec de publication du module' }));
            throw new Error(err.detail || 'Échec de publication du module');
        }
        return await res.json();
    }

    static async updateModuleVisibility(moduleId: string, isPublic: boolean): Promise<boolean> {
        const res = await fetch(`${this.getBaseUrl()}/api/marketplace/modules/${moduleId}/visibility`, {
            method: 'PATCH',
            headers: this.getHeaders(),
            body: JSON.stringify({ is_public: isPublic })
        });
        return res.ok;
    }

    static async forkMarketplaceModule(moduleId: string): Promise<MarketplaceModule> {
        const res = await fetch(`${this.getBaseUrl()}/api/marketplace/modules/${moduleId}/fork`, {
            method: 'POST',
            headers: this.getHeaders()
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({ detail: 'Échec du fork du module' }));
            throw new Error(err.detail || 'Échec du fork');
        }
        return await res.json();
    }

    static async deleteMarketplaceModule(moduleId: string): Promise<boolean> {
        const res = await fetch(`${this.getBaseUrl()}/api/marketplace/modules/${moduleId}`, {
            method: 'DELETE',
            headers: this.getHeaders()
        });
        return res.ok;
    }

    static async generateServerPreview(payload: { name: string; category: string; code?: string; version?: string }): Promise<string> {
        const res = await fetch(`${this.getBaseUrl()}/api/marketplace/preview`, {
            method: 'POST',
            headers: this.getHeaders(),
            body: JSON.stringify(payload)
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({ detail: 'Erreur de prévisualisation serveur' }));
            throw new Error(err.detail || 'Erreur de prévisualisation');
        }
        const data = await res.json();
        return data.preview_image;
    }

    // ─── Synchronized User Library ───────────────────────────────────────────

    static async getUserLibrary(): Promise<UserLibraryItem[]> {
        if (this.isGuest()) return [];
        const res = await fetch(`${this.getBaseUrl()}/api/library`, {
            headers: this.getHeaders()
        });
        if (!res.ok) return [];
        return await res.json();
    }

    static async addToUserLibrary(moduleId: string, customName?: string, category: string = 'code'): Promise<any> {
        if (this.isGuest()) return { success: false, guest: true };
        const res = await fetch(`${this.getBaseUrl()}/api/library/add/${moduleId}`, {
            method: 'POST',
            headers: this.getHeaders(),
            body: JSON.stringify({ custom_name: customName, category })
        });
        return await res.json();
    }

    static async removeFromUserLibrary(moduleId: string): Promise<boolean> {
        if (this.isGuest()) return false;
        const res = await fetch(`${this.getBaseUrl()}/api/library/${moduleId}`, {
            method: 'DELETE',
            headers: this.getHeaders()
        });
        return res.ok;
    }

    static async syncUserLibraryBatch(moduleIds: string[]): Promise<UserLibraryItem[]> {
        if (this.isGuest()) return [];
        const res = await fetch(`${this.getBaseUrl()}/api/library/sync`, {
            method: 'POST',
            headers: this.getHeaders(),
            body: JSON.stringify({ module_ids: moduleIds })
        });
        if (!res.ok) return [];
        return await res.json();
    }
}
