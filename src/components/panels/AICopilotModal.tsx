import React, { useEffect, useState } from 'react';
import {
    X, Sparkles, Bot, Server, KeyRound, Copy, Check, Trash2, RefreshCw,
    ExternalLink, Loader2, FileText, ArrowRight, ShieldCheck, Link2,
    AlertCircle, Wrench, Clock, UserRound,
} from 'lucide-react';
import { useAuth } from '../../AuthContext';
import { useApp } from '../../AppContext';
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

const AI_PROMPT = `Tu es connecté à ScoutRaider via MCP.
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

export default function AICopilotModal({ isOpen, onClose }: AICopilotModalProps) {
    const { isAuthenticated, user } = useAuth();
    const { dispatch } = useApp();

    const [mcpInfo, setMcpInfo] = useState<McpInfo | null>(null);
    const [tools, setTools] = useState<Array<{ name: string; title?: string; description: string }>>([]);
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
            const [info, toolsList] = await Promise.all([mcpApi.getInfo(), mcpApi.listTools()]);
            setMcpInfo(info);
            setTools(toolsList);
        } catch (e: any) {
            setError(e?.message || 'Serveur MCP indisponible.');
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
            notify('Connecte-toi pour créer une clé durable.', 'warning');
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
            setError(e.message || 'Création de clé impossible.');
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
            setError(e.message || 'Révocation impossible.');
        }
    };

    const handleGuestSession = async () => {
        setCreatingGuest(true);
        setError(null);
        try {
            const session = await mcpApi.createGuestSession('Cockpit IA temporaire', 24);
            setGuestSession(session);
            notify('Session invitée créée pour 24 h.', 'success');
        } catch (e: any) {
            setError(e.message || 'Session invitée impossible.');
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
            setError(e.message || 'Création du lien impossible.');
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

    const currentToken = createdKey || guestSession?.access_token || connectorLink?.token || 'sr_live_VOTRE_CLE';

    return (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, backgroundColor: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(5px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '18px' }}>
            <div style={{ width: '100%', maxWidth: '980px', height: '88vh', maxHeight: '860px', backgroundColor: 'var(--bg-canvas, #18191c)', border: '1px solid var(--border-subtle, rgba(255,255,255,0.12))', borderRadius: '12px', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 20px 50px rgba(0,0,0,0.65)' }}>
                <div style={{ padding: '14px 20px', borderBottom: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', backgroundColor: 'rgba(255,255,255,0.02)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        <div style={{ padding: '7px', borderRadius: '9px', background: 'linear-gradient(135deg,#10b981,#059669)', color: '#fff', display: 'flex' }}>
                            <Bot size={19} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '15px', fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                Cockpit IA & MCP
                                <span style={{ fontSize: '10px', padding: '2px 6px', borderRadius: '4px', background: 'rgba(16,185,129,0.2)', color: '#34d399', fontWeight: 600 }}>
                                    {mcpInfo?.mcp_version || 'MCP'}
                                </span>
                                {isAuthenticated && (
                                    <span style={{ fontSize: '10px', padding: '2px 7px', borderRadius: '999px', background: 'rgba(99,102,241,0.18)', color: '#a5b4fc', fontWeight: 600 }}>
                                        {user?.username}
                                    </span>
                                )}
                            </div>
                            <div style={{ fontSize: '11.5px', color: '#888', marginTop: '2px' }}>
                                Lister et modifier tes documents, itinéraires, textes et codes.
                            </div>
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                        <button onClick={() => void loadEverything()} disabled={loading} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '7px', color: '#ccc', cursor: 'pointer', padding: '6px 9px', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px' }}>
                            {loading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Actualiser
                        </button>
                        <button onClick={onClose} aria-label="Fermer" style={{ background: 'transparent', border: 'none', color: '#888', cursor: 'pointer', padding: '4px' }}>
                            <X size={19} />
                        </button>
                    </div>
                </div>

                <div style={{ flex: 1, overflowY: 'auto', padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {error && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '9px 12px', borderRadius: '8px', background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)', color: '#fca5a5', fontSize: '11.5px' }}>
                            <AlertCircle size={14} /> {error}
                        </div>
                    )}

                    <div style={{ padding: '13px 14px', borderRadius: '9px', background: error ? 'rgba(239,68,68,0.07)' : 'rgba(16,185,129,0.07)', border: `1px solid ${error ? 'rgba(239,68,68,0.22)' : 'rgba(16,185,129,0.2)'}`, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                        <div style={{ minWidth: 0, flex: '1 1 340px' }}>
                            <div style={{ fontSize: '13px', fontWeight: 650, color: '#fff', display: 'flex', alignItems: 'center', gap: '7px' }}>
                                <Server size={15} color={error ? '#f87171' : '#34d399'} />
                                {error ? 'Serveur MCP indisponible' : 'Serveur MCP prêt'}
                                {mcpInfo && <span style={{ fontSize: '10px', color: '#34d399', background: 'rgba(16,185,129,0.15)', padding: '2px 6px', borderRadius: '4px' }}>v{mcpInfo.version}</span>}
                            </div>
                            <code style={{ display: 'block', marginTop: '5px', fontSize: '11px', color: '#cbd5e1', overflowWrap: 'anywhere' }}>
                                {mcpInfo?.endpoint || mcpApi.endpoint()}
                            </code>
                        </div>
                        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                            <div style={{ textAlign: 'center' }}><div style={{ fontSize: '17px', fontWeight: 700, color: '#fff' }}>{mcpInfo?.catalog?.modules ?? '—'}</div><div style={{ fontSize: '9.5px', color: '#888', textTransform: 'uppercase' }}>modules</div></div>
                            <div style={{ textAlign: 'center' }}><div style={{ fontSize: '17px', fontWeight: 700, color: '#fff' }}>{mcpInfo?.capabilities.tools ?? tools.length}</div><div style={{ fontSize: '9.5px', color: '#888', textTransform: 'uppercase' }}>outils</div></div>
                            <div style={{ textAlign: 'center' }}><div style={{ fontSize: '17px', fontWeight: 700, color: '#fff' }}>{documents.length}</div><div style={{ fontSize: '9.5px', color: '#888', textTransform: 'uppercase' }}>documents</div></div>
                        </div>
                    </div>

                    <section style={{ padding: '14px', borderRadius: '9px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, color: '#fff' }}>
                            <KeyRound size={15} color="#34d399" /> Clé API sérieuse
                        </div>
                        <p style={{ margin: 0, fontSize: '11.5px', color: '#9ca3af', lineHeight: 1.55 }}>
                            Une clé durable permet à l’IA de <strong>lister tous les documents du compte</strong>, de les lire et de les modifier. Scopes utilisés : lecture, écriture, export, IA, connecteurs.
                        </p>

                        {isAuthenticated ? (
                            <>
                                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                                    <label style={{ flex: '1 1 220px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '10.5px', fontWeight: 600, color: '#aaa', textTransform: 'uppercase' }}>
                                        Nom de la clé
                                        <input value={keyName} onChange={(e) => setKeyName(e.target.value)} maxLength={100} style={{ height: '32px', padding: '0 10px', borderRadius: '7px', border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.05)', color: '#fff', fontSize: '12px' }} />
                                    </label>
                                    <button onClick={handleCreateKey} disabled={creatingKey} style={{ display: 'flex', alignItems: 'center', gap: '6px', height: '32px', padding: '0 12px', background: '#10b981', border: 'none', borderRadius: '7px', color: '#fff', fontSize: '11.5px', fontWeight: 650, cursor: creatingKey ? 'not-allowed' : 'pointer' }}>
                                        {creatingKey ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />} Créer la clé
                                    </button>
                                    <button onClick={openAccount} style={{ display: 'flex', alignItems: 'center', gap: '5px', height: '32px', padding: '0 11px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '7px', color: '#ddd', fontSize: '11px', fontWeight: 600, cursor: 'pointer' }}>
                                        Mon compte <ArrowRight size={12} />
                                    </button>
                                </div>

                                {createdKey && (
                                    <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.25)', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                                        <div style={{ fontSize: '11px', fontWeight: 700, color: '#6ee7b7' }}>Clé créée — copie-la maintenant, elle ne sera plus affichée.</div>
                                        <code style={{ fontSize: '10.5px', color: '#e5e7eb', overflowWrap: 'anywhere' }}>{createdKey}</code>
                                        <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap' }}>
                                            <button onClick={() => copy(createdKey, 'key')} style={smallButton}>{copied === 'key' ? 'Clé copiée' : 'Copier la clé'}</button>
                                            <button onClick={() => copy(mcpApi.configSnippet(createdKey), 'config')} style={smallButton}>{copied === 'config' ? 'Config copiée' : 'Copier la config MCP'}</button>
                                        </div>
                                    </div>
                                )}

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    {keys.length === 0 ? (
                                        <span style={{ fontSize: '11px', color: '#888' }}>Aucune clé durable pour le moment.</span>
                                    ) : keys.map((key) => (
                                        <div key={key.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px', borderRadius: '7px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
                                            <KeyRound size={12} style={{ color: '#888' }} />
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontSize: '11.5px', color: '#fff', fontWeight: 600 }}>{key.name}</div>
                                                <div style={{ fontSize: '10px', color: '#888', overflowWrap: 'anywhere' }}>{key.prefix}… · {key.scopes.join(', ')}</div>
                                            </div>
                                            <button onClick={() => handleRevoke(key.id)} style={{ ...smallButton, color: '#fca5a5' }}><Trash2 size={11} /> Révoquer</button>
                                        </div>
                                    ))}
                                </div>
                            </>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '11.5px', color: '#fbbf24' }}>
                                    <UserRound size={14} /> Tu es en mode invité : l’IA ne peut pas lister tes documents de compte.
                                </div>
                                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                    <button onClick={handleGuestSession} disabled={creatingGuest} style={{ ...smallButton, background: '#10b981', color: '#fff', border: 'none' }}>
                                        {creatingGuest ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />} Session invitée 24 h
                                    </button>
                                    <button onClick={openAccount} style={smallButton}>Créer un compte / se connecter</button>
                                </div>
                                {guestSession && (
                                    <code style={{ fontSize: '10px', color: '#ddd', overflowWrap: 'anywhere' }}>{guestSession.access_token}</code>
                                )}
                            </div>
                        )}
                    </section>

                    <section style={{ padding: '14px', borderRadius: '9px', background: 'rgba(99,102,241,0.07)', border: '1px solid rgba(99,102,241,0.24)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, color: '#fff' }}>
                                <Link2 size={15} color="#a5b4fc" /> Lien direct pour n’importe quelle IA
                            </div>
                            <button onClick={handleCreateLink} disabled={creatingLink} style={{ display: 'flex', alignItems: 'center', gap: '6px', height: '30px', padding: '0 11px', background: '#6366f1', border: 'none', borderRadius: '7px', color: '#fff', fontSize: '11px', fontWeight: 650, cursor: creatingLink ? 'not-allowed' : 'pointer' }}>
                                {creatingLink ? <Loader2 size={12} className="animate-spin" /> : <ExternalLink size={12} />} {connectorLink ? 'Nouveau lien' : 'Générer le lien'}
                            </button>
                        </div>
                        <p style={{ margin: 0, fontSize: '11.5px', color: '#b6b9c9', lineHeight: 1.55 }}>
                            Deux usages : <strong>URL MCP directe</strong> pour les clients qui demandent un « Server URL » (Claude, Cursor…), ou <strong>URL JSON</strong> à lire directement par n’importe quelle IA.
                        </p>

                        {connectorLink ? (
                            <>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                                    <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', color: '#a5b4fc' }}>1. URL MCP directe (Server URL)</div>
                                    <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap' }}>
                                        <code style={{ flex: '1 1 320px', minWidth: 0, padding: '7px 9px', borderRadius: '6px', background: 'rgba(0,0,0,0.35)', border: '1px solid rgba(255,255,255,0.1)', color: '#e5e7eb', fontSize: '10px', overflowWrap: 'anywhere' }}>{connectorLink.server_url}</code>
                                        <button onClick={() => copy(connectorLink.server_url, 'server')} style={smallButton}>{copied === 'server' ? <Check size={11} /> : <Copy size={11} />} Copier</button>
                                    </div>
                                    <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', color: '#a5b4fc', marginTop: '3px' }}>2. URL JSON à lire directement</div>
                                    <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap' }}>
                                        <code style={{ flex: '1 1 320px', minWidth: 0, padding: '7px 9px', borderRadius: '6px', background: 'rgba(0,0,0,0.35)', border: '1px solid rgba(255,255,255,0.1)', color: '#e5e7eb', fontSize: '10px', overflowWrap: 'anywhere' }}>{connectorLink.brief_url}</code>
                                        <button onClick={() => copy(connectorLink.brief_url, 'brief')} style={smallButton}>{copied === 'brief' ? <Check size={11} /> : <Copy size={11} />} Copier</button>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 8px', borderRadius: '999px', fontSize: '10px', fontWeight: 700, background: connectorStatus?.connected ? 'rgba(16,185,129,0.18)' : connectorStatus?.expired ? 'rgba(239,68,68,0.18)' : 'rgba(245,158,11,0.18)', color: connectorStatus?.connected ? '#34d399' : connectorStatus?.expired ? '#f87171' : '#fbbf24' }}>
                                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: connectorStatus?.connected ? '#34d399' : connectorStatus?.expired ? '#f87171' : '#fbbf24' }} />
                                        {connectorStatus?.connected ? `Connexion détectée${connectorStatus.last_used_at ? ` · ${new Date(connectorStatus.last_used_at).toLocaleString('fr-FR')}` : ''}` : connectorStatus?.expired ? 'Lien expiré' : 'En attente du premier appel de l’IA…'}
                                    </span>
                                    <span style={{ fontSize: '10px', color: '#8f93a5' }}><Clock size={10} style={{ verticalAlign: '-1px' }} /> expire {connectorLink.expires_at ? new Date(connectorLink.expires_at).toLocaleString('fr-FR') : '—'}</span>
                                </div>
                                <div style={{ fontSize: '10px', color: '#fbbf24', lineHeight: 1.5 }}>⚠ {connectorLink.warning}</div>
                            </>
                        ) : (
                            <div style={{ fontSize: '10.5px', color: '#8f93a5' }}>Aucun lien généré. Le lien JSON contient la configuration, les outils et la liste de tes documents accessibles.</div>
                        )}
                    </section>

                    <section style={{ padding: '14px', borderRadius: '9px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', gap: '9px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, color: '#fff' }}>
                                <FileText size={15} color="#34d399" /> Mes documents
                            </div>
                            <button onClick={() => void loadDocuments()} disabled={documentsLoading || !isAuthenticated} style={smallButton}>
                                {documentsLoading ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />} Rafraîchir
                            </button>
                        </div>
                        {!isAuthenticated ? (
                            <span style={{ fontSize: '11px', color: '#888' }}>Connecte-toi pour lister les documents de ton compte.</span>
                        ) : documents.length === 0 ? (
                            <span style={{ fontSize: '11px', color: '#888' }}>Aucun document accessible (ou liste en chargement).</span>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                {documents.map((doc) => (
                                    <div key={doc.id} style={{ display: 'flex', alignItems: 'center', gap: '9px', padding: '8px 10px', borderRadius: '7px', background: 'rgba(0,0,0,0.18)', border: '1px solid rgba(255,255,255,0.06)' }}>
                                        <FileText size={13} style={{ color: '#34d399', flexShrink: 0 }} />
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#e5e7eb', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{doc.title}</div>
                                            <div style={{ fontSize: '9.5px', color: '#888', overflowWrap: 'anywhere' }}>{doc.role} · v{doc.version ?? '?'} · {doc.updated_at ? new Date(doc.updated_at).toLocaleString('fr-FR') : '—'}</div>
                                        </div>
                                        <button onClick={() => openDocument(doc.id)} style={{ ...smallButton, flexShrink: 0 }}>Ouvrir</button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    <section style={{ padding: '14px', borderRadius: '9px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', gap: '9px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, color: '#fff' }}>
                            <ShieldCheck size={15} color="#34d399" /> Instructions à donner à l’IA
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11px', color: '#b6b9c9', lineHeight: 1.5 }}>
                            <div>1. <strong>Lister</strong> les documents du compte : <code>scout_list_projects</code>.</div>
                            <div>2. <strong>Lire</strong> un document : <code>scout_get_project</code> (blocs + versions).</div>
                            <div>3. <strong>Modifier</strong> : <code>scout_patch_project</code>, <code>scout_update_block</code>, <code>scout_upsert_carnet_step</code>, <code>scout_edit_segment_text</code>.</div>
                            <div>4. <strong>Vérifier</strong> : <code>scout_review_text</code> et <code>scout_review_itinerary</code>.</div>
                            <div>5. <strong>Rendu final</strong> : <code>scout_set_segment_output</code> + <code>scout_render_segment</code> — couleur adaptative, fond transparent par défaut.</div>
                            <div>6. <strong>Ne pas</strong> supprimer un document/bloc/étape sans confirmation, ni publier ou partager sans demande.</div>
                        </div>
                        <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap' }}>
                            <button onClick={() => copy(AI_PROMPT, 'prompt')} style={smallButton}>{copied === 'prompt' ? <Check size={11} /> : <Copy size={11} />} Copier l’instruction IA</button>
                            <button onClick={() => copy(mcpApi.configSnippet(currentToken), 'any-config')} style={smallButton}>{copied === 'any-config' ? <Check size={11} /> : <Copy size={11} />} Copier la config MCP</button>
                        </div>
                    </section>

                    <section style={{ padding: '14px', borderRadius: '9px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: 700, color: '#ddd' }}>
                            <Wrench size={14} /> Outils principaux ({mcpInfo?.capabilities.tools ?? tools.length})
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '6px' }}>
                            {tools.filter((tool) => /project|document|block|segment|itinerary|stage|poi|text|render|artifact|extract|export/.test(tool.name)).slice(0, 18).map((tool) => (
                                <div key={tool.name} style={{ padding: '7px 9px', borderRadius: '6px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                                    <div style={{ fontSize: '10.5px', color: '#e5e7eb', fontWeight: 600 }}>{tool.title || tool.name}</div>
                                    <code style={{ fontSize: '9px', color: '#34d399' }}>{tool.name}</code>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
}

const smallButton: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    padding: '5px 9px',
    borderRadius: '6px',
    border: '1px solid rgba(255,255,255,0.12)',
    background: 'rgba(255,255,255,0.04)',
    color: '#ddd',
    fontSize: '10.5px',
    fontWeight: 600,
    cursor: 'pointer',
};
