import React, { useEffect, useState } from 'react';
import {
    X, Server, KeyRound, Copy, Check, Trash2, RefreshCw,
    ExternalLink, Loader2, FileText, ArrowRight, ShieldCheck, Link2,
    AlertCircle, Clock, UserRound, Plus,
} from 'lucide-react';
import { useAuth } from '../../AuthContext';
import { useApp } from '../../AppContext';
import { useViewport } from '../../hooks';
import {
    mcpApi,
    type McpInfo,
    type McpToolResult,
    type ApiKeyRecord,
    type GuestSession,
    type ConnectorLink,
    type ConnectorStatus,
} from '../../services/mcpService';

interface AICopilotModalProps {
    isOpen: boolean;
    onClose: () => void;
    initialTab?: string;
}

interface ProjectSummary {
    id: string;
    title: string;
    role: string;
    is_owner?: boolean;
    version?: number;
    updated_at?: string;
    stats?: Record<string, any>;
}

type McpTab = 'connect' | 'keys' | 'documents';

function humanError(error: any, fallback: string): string {
    const raw = String(error?.message || '').toLowerCase();
    if (!raw || raw.includes('failed to fetch') || raw.includes('networkerror') || raw.includes('load failed')) {
        return 'Serveur MCP injoignable pour le moment. Réessaie dans un instant.';
    }
    if (raw.includes('unauthorized') || raw.includes('401')) {
        return 'Session expirée. Reconnecte-toi pour continuer.';
    }
    return error?.message || fallback;
}

const AI_PROMPT = `Tu es connecté à ScoutRaider. Utilise les outils ScoutRaider exposés par le serveur.
Objectif : gérer mes itinéraires, mes textes, mes codes et le rendu final de mes segments.

Règles :
1. Commence toujours par scout_list_projects pour lister mes documents (compte + partages).
2. Avant de modifier un document, lis-le avec scout_get_project (include_blocks=true, include_versions=true).
3. Crée une version avec scout_create_project_version avant une modification importante.
4. Modifie de façon ciblée avec scout_patch_project, scout_update_block, scout_upsert_carnet_step ou scout_edit_segment_text.
5. Vérifie les textes avec scout_review_text et l'itinéraire avec scout_review_itinerary.
6. Pour le rendu final d'un segment, utilise scout_set_segment_output puis scout_render_segment :
   couleur adaptative, fond transparent, SVG par défaut.
7. Ne supprime jamais un document, un bloc ou une étape sans me le demander explicitement.
8. Ne publie pas de module et ne modifie pas les partages sans demande explicite.
9. N'affiche jamais ma clé API dans une réponse.
10. Termine par scout_export_project si je demande un PDF, HTML, .srproj, JSON ou Markdown.`;

export default function AICopilotModal({ isOpen, onClose, initialTab }: AICopilotModalProps) {
    const { isAuthenticated, user } = useAuth();
    const { dispatch } = useApp();
    const { isMobile } = useViewport();

    const [tab, setTab] = useState<McpTab>(
        initialTab === 'keys' || initialTab === 'documents' ? initialTab : 'connect',
    );
    const [mcpInfo, setMcpInfo] = useState<McpInfo | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
    const [keyName, setKeyName] = useState('Assistant IA');
    const [creatingKey, setCreatingKey] = useState(false);
    const [createdKey, setCreatedKey] = useState<string | null>(null);
    const [guestSession, setGuestSession] = useState<GuestSession | null>(null);
    const [creatingGuest, setCreatingGuest] = useState(false);
    const [connectorLink, setConnectorLink] = useState<ConnectorLink | null>(null);
    const [connectorStatus, setConnectorStatus] = useState<ConnectorStatus | null>(null);
    const [creatingLink, setCreatingLink] = useState(false);
    const [copied, setCopied] = useState<string | null>(null);
    const [documents, setDocuments] = useState<ProjectSummary[]>([]);
    const [documentsLoading, setDocumentsLoading] = useState(false);

    const notify = (message: string, notifType: 'info' | 'success' | 'warning' | 'error' = 'info') => {
        dispatch({ type: 'ADD_NOTIFICATION', message, notifType });
    };

    const copy = async (value: string, label: string) => {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(label);
            window.setTimeout(() => setCopied(null), 1800);
        } catch {
            notify('Copie impossible dans ce contexte.', 'error');
        }
    };

    const unwrap = (result: McpToolResult): any => (
        result?.structuredContent ?? (() => {
            try { return JSON.parse(result?.content?.[0]?.text || '{}'); } catch { return {}; }
        })()
    );

    const loadDocuments = async () => {
        if (!isAuthenticated) {
            setDocuments([]);
            return;
        }
        setDocumentsLoading(true);
        try {
            const result = await mcpApi.callTool('scout_list_projects', { limit: 100 });
            const structured = unwrap(result);
            setDocuments(structured.projects || []);
        } catch {
            setDocuments([]);
        } finally {
            setDocumentsLoading(false);
        }
    };

    const loadKeys = async () => {
        if (!isAuthenticated) {
            setKeys([]);
            return;
        }
        try {
            const data = await mcpApi.listKeys();
            setKeys((data.keys || []).filter((key) => !key.is_guest));
        } catch {
            setKeys([]);
        }
    };

    const loadEverything = async () => {
        setLoading(true);
        setError(null);
        try {
            const info = await mcpApi.getInfo();
            setMcpInfo(info);
        } catch (e: any) {
            setError(humanError(e, 'Serveur indisponible.'));
        } finally {
            setLoading(false);
        }
        await Promise.all([loadKeys(), loadDocuments()]);
    };

    useEffect(() => {
        if (isOpen) {
            void loadEverything();
        }
    }, [isOpen, isAuthenticated]);

    useEffect(() => {
        if (!isOpen || !connectorLink || connectorStatus?.connected || connectorStatus?.expired) return;
        const timer = window.setInterval(async () => {
            try {
                setConnectorStatus(await mcpApi.getConnectionStatus(connectorLink.key_id));
            } catch {
                /* réseau : prochain tick */
            }
        }, 4000);
        return () => window.clearInterval(timer);
    }, [isOpen, connectorLink, connectorStatus?.connected, connectorStatus?.expired]);

    if (!isOpen) return null;

    const handleCreateKey = async () => {
        if (!isAuthenticated) {
            notify('Connecte-toi pour obtenir une clé durable.', 'warning');
            return;
        }
        setCreatingKey(true);
        setError(null);
        try {
            const created = await mcpApi.createKey(keyName.trim() || 'Assistant IA', ['read', 'write', 'export', 'ai', 'connectors']);
            setCreatedKey(created.key);
            await loadKeys();
            notify('Clé API créée. Copie-la maintenant : elle ne sera plus affichée.', 'success');
        } catch (e: any) {
            setError(humanError(e, 'Impossible d’obtenir la clé.'));
        } finally {
            setCreatingKey(false);
        }
    };

    const handleRevoke = async (keyId: string) => {
        setError(null);
        try {
            await mcpApi.revokeKey(keyId);
            setKeys((current) => current.filter((key) => key.id !== keyId));
            notify('Clé API révoquée.');
        } catch (e: any) {
            setError(humanError(e, 'Révocation impossible.'));
        }
    };

    const handleGuestSession = async () => {
        setCreatingGuest(true);
        setError(null);
        try {
            const session = await mcpApi.createGuestSession('ScoutRaider temporaire', 24);
            setGuestSession(session);
            notify('Session invitée créée pour 24 h.', 'success');
        } catch (e: any) {
            setError(humanError(e, 'Session invitée impossible.'));
        } finally {
            setCreatingGuest(false);
        }
    };

    const handleCreateLink = async () => {
        setCreatingLink(true);
        setError(null);
        try {
            const link = await mcpApi.createConnectorLink(24);
            setConnectorLink(link);
            setConnectorStatus({
                key_id: link.key_id,
                connected: false,
                last_used_at: null,
                expires_at: link.expires_at,
                expired: false,
                is_guest: !isAuthenticated,
                status: 'waiting',
            });
            notify('Lien créé. Colle-le dans l’IA ou dans Claude → Server URL.', 'success');
        } catch (e: any) {
            setError(humanError(e, 'Impossible de préparer le lien.'));
        } finally {
            setCreatingLink(false);
        }
    };

    const openAccount = () => {
        onClose();
        window.location.hash = '#/account';
    };

    const openDocument = (id: string) => {
        onClose();
        window.location.hash = `#/d/${id}`;
    };

    const statusLabel = error ? 'Serveur indisponible' : loading ? 'Connexion…' : 'Serveur prêt';
    const statusColor = error ? 'var(--danger, #f87171)' : loading ? 'var(--warning, #fbbf24)' : 'var(--success, #34d399)';

    const tabs: Array<{ id: McpTab; label: string; icon: React.ReactNode }> = [
        { id: 'connect', label: 'Connexion', icon: <Link2 size={15} /> },
        { id: 'keys', label: 'Clés API', icon: <KeyRound size={15} /> },
        { id: 'documents', label: 'Documents', icon: <FileText size={15} /> },
    ];

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="MCP"
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 9999,
                backgroundColor: 'rgba(8, 10, 12, 0.62)',
                backdropFilter: 'blur(8px)',
                display: 'flex',
                alignItems: isMobile ? 'stretch' : 'center',
                justifyContent: 'center',
                padding: isMobile ? 0 : '24px',
            }}
            onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
        >
            <div
                style={{
                    width: '100%',
                    maxWidth: isMobile ? '100%' : '1040px',
                    height: isMobile ? '100dvh' : 'min(860px, 92dvh)',
                    backgroundColor: 'var(--bg-canvas, #18191c)',
                    border: isMobile ? 'none' : '1px solid var(--border-subtle, #27272a)',
                    borderRadius: isMobile ? 0 : '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    boxShadow: isMobile ? 'none' : '0 32px 80px rgba(0,0,0,0.55)',
                }}
            >
                <header
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '16px',
                        padding: isMobile ? '14px 14px' : '18px 22px',
                        borderBottom: '1px solid var(--border-subtle, #27272a)',
                        background: 'var(--bg-elevated, #1C1C21)',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                        <div
                            aria-hidden="true"
                            style={{
                                width: '40px',
                                height: '40px',
                                flexShrink: 0,
                                borderRadius: '11px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                background: 'rgba(171, 241, 186, 0.1)',
                                border: '1px solid rgba(171, 241, 186, 0.22)',
                                color: 'var(--accent-default, #ABF1BA)',
                            }}
                        >
                            <Server size={19} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                                <h2 style={{ margin: 0, fontSize: '17px', lineHeight: 1.2, fontWeight: 700, color: 'var(--text-primary, #fafafa)' }}>
                                    MCP
                                </h2>
                                {isAuthenticated && user?.username && (
                                    <span style={badgeStyle}>{user.username}</span>
                                )}
                            </div>
                            <p style={{ margin: '3px 0 0', fontSize: '11.5px', lineHeight: 1.35, color: 'var(--text-dim, #8a8f98)' }}>
                                Connecter un assistant IA à ScoutRaider
                            </p>
                        </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                        {!isMobile && (
                            <span style={statusPillStyle(statusColor)}>
                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: statusColor }} />
                                {statusLabel}
                            </span>
                        )}
                        <button
                            type="button"
                            onClick={() => void loadEverything()}
                            disabled={loading}
                            title="Actualiser"
                            style={iconButtonStyle}
                        >
                            {loading ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
                        </button>
                        <button type="button" onClick={onClose} aria-label="Fermer" style={iconButtonStyle}>
                            <X size={18} />
                        </button>
                    </div>
                </header>

                <nav
                    role="tablist"
                    aria-label="Sections MCP"
                    style={{
                        display: 'flex',
                        gap: '4px',
                        padding: isMobile ? '8px 10px' : '9px 18px',
                        borderBottom: '1px solid var(--border-subtle, #27272a)',
                        background: 'var(--bg-elevated, #1C1C21)',
                        overflowX: 'auto',
                    }}
                >
                    {tabs.map((item) => {
                        const active = tab === item.id;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setTab(item.id)}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '7px',
                                    height: '34px',
                                    padding: '0 12px',
                                    borderRadius: '8px',
                                    border: active ? '1px solid var(--border-subtle, #27272a)' : '1px solid transparent',
                                    background: active ? 'var(--surface-tint, rgba(255,255,255,0.05))' : 'transparent',
                                    color: active ? 'var(--text-primary, #fafafa)' : 'var(--text-dim, #8a8f98)',
                                    fontSize: '12px',
                                    fontWeight: 650,
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                {item.icon}
                                {item.label}
                            </button>
                        );
                    })}
                </nav>

                <div
                    style={{
                        flex: 1,
                        minHeight: 0,
                        overflowY: 'auto',
                        padding: isMobile ? '14px' : '20px 22px 26px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '14px',
                    }}
                >
                    {error && (
                        <div style={alertStyle}>
                            <AlertCircle size={15} /> {error}
                        </div>
                    )}

                    {tab === 'connect' && (
                        <>
                            <section style={cardStyle}>
                                <div style={cardHeaderRow}>
                                    <div style={cardTitleStyle}>
                                        <Server size={16} color="var(--accent-default, #ABF1BA)" /> Serveur MCP
                                    </div>
                                    <span style={statusPillStyle(statusColor)}>
                                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: statusColor }} />
                                        {statusLabel}
                                    </span>
                                </div>
                                <p style={mutedText}>
                                    Endpoint JSON-RPC à utiliser dans l’assistant ou le connecteur MCP.
                                </p>
                                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                    <code style={codeBlockStyle}>{mcpInfo?.endpoint || mcpApi.endpoint()}</code>
                                    <button
                                        type="button"
                                        onClick={() => copy(mcpInfo?.endpoint || mcpApi.endpoint(), 'endpoint')}
                                        style={secondaryButtonStyle}
                                    >
                                        {copied === 'endpoint' ? <Check size={13} /> : <Copy size={13} />}
                                        {copied === 'endpoint' ? 'Copié' : 'Copier'}
                                    </button>
                                </div>
                            </section>

                            <section style={cardStyle}>
                                <div style={cardHeaderRow}>
                                    <div style={cardTitleStyle}>
                                        <ExternalLink size={16} color="var(--accent-default, #ABF1BA)" /> Lien direct
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleCreateLink}
                                        disabled={creatingLink}
                                        style={primaryButtonStyle(creatingLink)}
                                    >
                                        {creatingLink ? <Loader2 size={13} className="animate-spin" /> : <ExternalLink size={13} />}
                                        {connectorLink ? 'Lien prêt' : 'Préparer le lien'}
                                    </button>
                                </div>
                                <p style={mutedText}>
                                    Une URL à coller comme « Server URL », et une URL JSON lisible par n’importe quelle IA.
                                </p>

                                {connectorLink ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                            <span style={fieldLabelStyle}>1 · URL ScoutRaider</span>
                                            <div style={urlRowStyle}>
                                                <code style={codeBlockStyle}>{connectorLink.server_url}</code>
                                                <button type="button" onClick={() => copy(connectorLink.server_url, 'server')} style={secondaryButtonStyle}>
                                                    {copied === 'server' ? <Check size={13} /> : <Copy size={13} />}
                                                    Copier
                                                </button>
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                            <span style={fieldLabelStyle}>2 · URL JSON</span>
                                            <div style={urlRowStyle}>
                                                <code style={codeBlockStyle}>{connectorLink.brief_url}</code>
                                                <button type="button" onClick={() => copy(connectorLink.brief_url, 'brief')} style={secondaryButtonStyle}>
                                                    {copied === 'brief' ? <Check size={13} /> : <Copy size={13} />}
                                                    Copier
                                                </button>
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                                            <span style={statusPillStyle(
                                                connectorStatus?.connected ? 'var(--success, #34d399)'
                                                    : connectorStatus?.expired ? 'var(--danger, #f87171)'
                                                        : 'var(--warning, #fbbf24)',
                                            )}>
                                                <span style={{
                                                    width: '6px',
                                                    height: '6px',
                                                    borderRadius: '50%',
                                                    background: connectorStatus?.connected ? '#34d399' : connectorStatus?.expired ? '#f87171' : '#fbbf24',
                                                }} />
                                                {connectorStatus?.connected
                                                    ? `Connexion détectée${connectorStatus.last_used_at ? ` · ${new Date(connectorStatus.last_used_at).toLocaleString('fr-FR')}` : ''}`
                                                    : connectorStatus?.expired ? 'Lien expiré' : 'En attente du premier appel'}
                                            </span>
                                            <span style={{ fontSize: '10.5px', color: 'var(--text-dim, #8a8f98)' }}>
                                                <Clock size={10} style={{ verticalAlign: '-1px' }} /> expire {connectorLink.expires_at ? new Date(connectorLink.expires_at).toLocaleString('fr-FR') : '—'}
                                            </span>
                                        </div>
                                        <p style={{ margin: 0, fontSize: '10.5px', lineHeight: 1.5, color: 'var(--warning, #fbbf24)' }}>
                                            {connectorLink.warning}
                                        </p>
                                    </div>
                                ) : (
                                    <div style={emptyStyle}>
                                        Aucun lien généré. Il contiendra la configuration, les outils et tes documents accessibles.
                                    </div>
                                )}
                            </section>

                            <section style={cardStyle}>
                                <div style={cardHeaderRow}>
                                    <div style={cardTitleStyle}>
                                        <ShieldCheck size={16} color="var(--accent-default, #ABF1BA)" /> Instruction pour l’IA
                                    </div>
                                    <button type="button" onClick={() => copy(AI_PROMPT, 'prompt')} style={secondaryButtonStyle}>
                                        {copied === 'prompt' ? <Check size={13} /> : <Copy size={13} />}
                                        {copied === 'prompt' ? 'Copié' : 'Copier l’instruction'}
                                    </button>
                                </div>
                                <p style={mutedText}>
                                    À coller dans les instructions système de l’assistant pour cadrer son usage de ScoutRaider.
                                </p>
                            </section>
                        </>
                    )}

                    {tab === 'keys' && (
                        <>
                            <section style={cardStyle}>
                                <div style={cardHeaderRow}>
                                    <div style={cardTitleStyle}>
                                        <KeyRound size={16} color="var(--accent-default, #ABF1BA)" /> Clé API durable
                                    </div>
                                    <button type="button" onClick={openAccount} style={secondaryButtonStyle}>
                                        Mon compte <ArrowRight size={13} />
                                    </button>
                                </div>

                                {isAuthenticated ? (
                                    <>
                                        <p style={mutedText}>
                                            Une clé permet à un assistant de retrouver tes documents entre deux sessions.
                                        </p>
                                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                                            <label style={{ flex: '1 1 240px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                                <span style={fieldLabelStyle}>Nom de la clé</span>
                                                <input
                                                    value={keyName}
                                                    onChange={(event) => setKeyName(event.target.value)}
                                                    maxLength={100}
                                                    style={inputStyle}
                                                />
                                            </label>
                                            <button type="button" onClick={handleCreateKey} disabled={creatingKey} style={primaryButtonStyle(creatingKey)}>
                                                {creatingKey ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                                                Ajouter la clé
                                            </button>
                                        </div>

                                        {createdKey && (
                                            <div style={highlightCardStyle}>
                                                <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--success, #6ee7b7)' }}>
                                                    Clé créée — copie-la maintenant, elle ne sera plus affichée.
                                                </div>
                                                <code style={{ ...codeBlockStyle, background: 'rgba(0,0,0,0.28)' }}>{createdKey}</code>
                                                <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap' }}>
                                                    <button type="button" onClick={() => copy(createdKey, 'key')} style={secondaryButtonStyle}>
                                                        {copied === 'key' ? <Check size={13} /> : <Copy size={13} />}
                                                        {copied === 'key' ? 'Clé copiée' : 'Copier la clé'}
                                                    </button>
                                                    <button type="button" onClick={() => copy(mcpApi.configSnippet(createdKey), 'config')} style={secondaryButtonStyle}>
                                                        {copied === 'config' ? <Check size={13} /> : <Copy size={13} />}
                                                        Copier la configuration
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                                            {keys.length === 0 ? (
                                                <div style={emptyStyle}>Aucune clé durable pour le moment.</div>
                                            ) : keys.map((key) => (
                                                <div key={key.id} style={listRowStyle}>
                                                    <KeyRound size={14} style={{ color: 'var(--text-dim, #8a8f98)', flexShrink: 0 }} />
                                                    <div style={{ flex: 1, minWidth: 0 }}>
                                                        <div style={{ fontSize: '12px', color: 'var(--text-primary, #fafafa)', fontWeight: 650 }}>{key.name}</div>
                                                        <div style={{ fontSize: '10.5px', color: 'var(--text-dim, #8a8f98)', overflowWrap: 'anywhere' }}>
                                                            {key.prefix}… · {key.scopes.join(', ')}
                                                        </div>
                                                    </div>
                                                    <button type="button" onClick={() => handleRevoke(key.id)} style={{ ...secondaryButtonStyle, color: 'var(--danger, #fca5a5)' }}>
                                                        <Trash2 size={12} /> Révoquer
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <p style={mutedText}>
                                            En mode invité, l’assistant ne voit pas les documents d’un compte. Les exports d’annexes et de codes fonctionnent déjà sans clé.
                                        </p>
                                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                            <button type="button" onClick={handleGuestSession} disabled={creatingGuest} style={primaryButtonStyle(creatingGuest)}>
                                                {creatingGuest ? <Loader2 size={13} className="animate-spin" /> : <UserRound size={13} />}
                                                Session invitée 24 h
                                            </button>
                                            <button type="button" onClick={openAccount} style={secondaryButtonStyle}>
                                                S’inscrire / se connecter
                                            </button>
                                        </div>
                                        {guestSession && (
                                            <div style={highlightCardStyle}>
                                                <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--success, #6ee7b7)' }}>
                                                    Session invitée créée
                                                </div>
                                                <code style={{ ...codeBlockStyle, background: 'rgba(0,0,0,0.28)' }}>{guestSession.access_token}</code>
                                                <button type="button" onClick={() => copy(guestSession.access_token, 'guest')} style={secondaryButtonStyle}>
                                                    {copied === 'guest' ? <Check size={13} /> : <Copy size={13} />}
                                                    {copied === 'guest' ? 'Jeton copié' : 'Copier le jeton'}
                                                </button>
                                            </div>
                                        )}
                                    </>
                                )}
                            </section>
                        </>
                    )}

                    {tab === 'documents' && (
                        <section style={cardStyle}>
                            <div style={cardHeaderRow}>
                                <div style={cardTitleStyle}>
                                    <FileText size={16} color="var(--accent-default, #ABF1BA)" /> Mes documents
                                </div>
                                <button
                                    type="button"
                                    onClick={() => void loadDocuments()}
                                    disabled={documentsLoading || !isAuthenticated}
                                    style={secondaryButtonStyle}
                                >
                                    {documentsLoading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                                    Rafraîchir
                                </button>
                            </div>
                            {!isAuthenticated ? (
                                <div style={emptyStyle}>Connecte-toi pour lister les documents de ton compte.</div>
                            ) : documents.length === 0 ? (
                                <div style={emptyStyle}>Aucun document accessible pour le moment.</div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                                    {documents.map((doc) => (
                                        <div key={doc.id} style={listRowStyle}>
                                            <FileText size={14} style={{ color: 'var(--accent-default, #ABF1BA)', flexShrink: 0 }} />
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontSize: '12px', fontWeight: 650, color: 'var(--text-primary, #fafafa)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {doc.title}
                                                </div>
                                                <div style={{ fontSize: '10.5px', color: 'var(--text-dim, #8a8f98)', overflowWrap: 'anywhere' }}>
                                                    {doc.role} · v{doc.version ?? '?'} · {doc.updated_at ? new Date(doc.updated_at).toLocaleString('fr-FR') : '—'}
                                                </div>
                                            </div>
                                            <button type="button" onClick={() => openDocument(doc.id)} style={{ ...secondaryButtonStyle, flexShrink: 0 }}>
                                                Ouvrir
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    )}
                </div>
            </div>
        </div>
    );
}

const badgeStyle: React.CSSProperties = {
    fontSize: '10px',
    padding: '2px 7px',
    borderRadius: 'var(--sr-nested-pill-r, 999px)',
    background: 'var(--surface-tint, rgba(255,255,255,0.05))',
    border: '1px solid var(--border-subtle, #27272a)',
    color: 'var(--text-dim, #8a8f98)',
    fontWeight: 600,
};

const statusPillStyle = (color: string): React.CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '4px 9px',
    borderRadius: 'var(--sr-nested-pill-r, 999px)',
    fontSize: '10.5px',
    fontWeight: 650,
    color,
    background: 'var(--surface-tint, rgba(255,255,255,0.05))',
    border: '1px solid var(--border-subtle, #27272a)',
    whiteSpace: 'nowrap',
});

const iconButtonStyle: React.CSSProperties = {
    width: '32px',
    height: '32px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'transparent',
    border: '1px solid var(--border-subtle, #27272a)',
    borderRadius: '8px',
    color: 'var(--text-dim, #8a8f98)',
    cursor: 'pointer',
};

const cardStyle: React.CSSProperties = {
    padding: '16px',
    borderRadius: '16px',
    background: 'var(--bg-elevated, #1C1C21)',
    border: '1px solid var(--border-subtle, #27272a)',
    display: 'flex',
    flexDirection: 'column',
    gap: '11px',
};

const cardHeaderRow: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    flexWrap: 'wrap',
};

const cardTitleStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '13px',
    fontWeight: 700,
    color: 'var(--text-primary, #fafafa)',
};

const mutedText: React.CSSProperties = {
    margin: 0,
    fontSize: '11.5px',
    lineHeight: 1.55,
    color: 'var(--text-dim, #8a8f98)',
};

const fieldLabelStyle: React.CSSProperties = {
    fontSize: '10px',
    fontWeight: 700,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: 'var(--text-dim, #8a8f98)',
};

const codeBlockStyle: React.CSSProperties = {
    display: 'block',
    flex: '1 1 300px',
    minWidth: 0,
    padding: '8px 10px',
    borderRadius: '7px',
    background: 'var(--bg-canvas, #18191c)',
    border: '1px solid var(--border-subtle, #27272a)',
    color: 'var(--text-primary, #e5e7eb)',
    fontSize: '10.5px',
    lineHeight: 1.45,
    overflowWrap: 'anywhere',
};

const urlRowStyle: React.CSSProperties = {
    display: 'flex',
    gap: '7px',
    flexWrap: 'wrap',
    alignItems: 'stretch',
};

const inputStyle: React.CSSProperties = {
    height: '34px',
    padding: '0 10px',
    borderRadius: '8px',
    border: '1px solid var(--border-subtle, #27272a)',
    background: 'var(--bg-canvas, #18191c)',
    color: 'var(--text-primary, #fafafa)',
    fontSize: '12px',
    outline: 'none',
};

const primaryButtonStyle = (busy = false): React.CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    height: '34px',
    padding: '0 13px',
    borderRadius: '8px',
    border: '1px solid rgba(171, 241, 186, 0.35)',
    background: 'var(--accent-default, #ABF1BA)',
    color: '#101810',
    fontSize: '11.5px',
    fontWeight: 700,
    cursor: busy ? 'not-allowed' : 'pointer',
    opacity: busy ? 0.7 : 1,
    whiteSpace: 'nowrap',
});

const secondaryButtonStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    height: '34px',
    padding: '0 11px',
    borderRadius: '8px',
    border: '1px solid var(--border-subtle, #27272a)',
    background: 'var(--surface-tint, rgba(255,255,255,0.04))',
    color: 'var(--text-primary, #e4e4e7)',
    fontSize: '11.5px',
    fontWeight: 650,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
};

const listRowStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '9px 11px',
    borderRadius: '9px',
    background: 'var(--bg-canvas, #18191c)',
    border: '1px solid var(--border-subtle, #27272a)',
};

const highlightCardStyle: React.CSSProperties = {
    padding: '11px 12px',
    borderRadius: '9px',
    background: 'rgba(52, 211, 153, 0.07)',
    border: '1px solid rgba(52, 211, 153, 0.24)',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
};

const emptyStyle: React.CSSProperties = {
    padding: '12px',
    borderRadius: '9px',
    background: 'var(--bg-canvas, #18191c)',
    border: '1px dashed var(--border-subtle, #27272a)',
    color: 'var(--text-dim, #8a8f98)',
    fontSize: '11px',
    lineHeight: 1.5,
};

const alertStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 12px',
    borderRadius: '9px',
    background: 'rgba(239, 68, 68, 0.09)',
    border: '1px solid rgba(239, 68, 68, 0.25)',
    color: 'var(--danger, #fca5a5)',
    fontSize: '11.5px',
};
