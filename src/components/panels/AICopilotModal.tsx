import React, { useState, useEffect } from 'react';
import { 
    X, 
    Sparkles, 
    BookOpen, 
    Key, 
    ShieldAlert, 
    Network, 
    Settings, 
    Play, 
    Check, 
    AlertTriangle, 
    ExternalLink, 
    Loader2, 
    Copy,
    Bot,
    Server,
    RefreshCw,
    UserRound,
    Wrench,
    ArrowRight,
    Lock,
} from 'lucide-react';
import { useRoutes, useCarnet } from '../../hooks';
import { useAuth } from '../../AuthContext';
import { AIService, AIConfig, AIProviderStatus, NarrativeResponse, SafetyAuditResponse, RiddleResponse, ConnectorInfo } from '../../logic/AIService';
import { mcpApi, type McpInfo, type GuestSession, type ConnectorLink, type ConnectorStatus } from '../../services/mcpService';

interface AICopilotModalProps {
    isOpen: boolean;
    onClose: () => void;
    initialTab?: 'narrative' | 'riddles' | 'safety' | 'mcp' | 'config';
}

export default function AICopilotModal({ isOpen, onClose, initialTab = 'narrative' }: AICopilotModalProps) {
    const { stages, dispatch } = useRoutes();
    const { segmentPois } = useCarnet();
    const { isAuthenticated, user } = useAuth();
    const [activeTab, setActiveTab] = useState<'narrative' | 'riddles' | 'safety' | 'mcp' | 'config'>(initialTab);

    // AI Config State
    const [config, setConfig] = useState<AIConfig>(() => AIService.getConfig());
    const [configSaved, setConfigSaved] = useState(false);

    // Narrative State
    const [themeInput, setThemeInput] = useState('Les Bâtisseurs de Cathédrales');
    const [targetTone, setTargetTone] = useState<'epic' | 'mysterious' | 'scout_classic' | 'humorous'>('epic');
    const [scoutBranch, setScoutBranch] = useState<'louveteaux' | 'eclaireurs' | 'ainés' | 'patrouille_libre'>('eclaireurs');
    const [narrativeLoading, setNarrativeLoading] = useState(false);
    const [narrativeResult, setNarrativeResult] = useState<NarrativeResponse | null>(null);

    // Riddles State
    const firstPoi = Object.values(segmentPois || {}).flat()[0]?.name;
    const [selectedPoi, setSelectedPoi] = useState(firstPoi || 'Abbaye en ruines');
    const [riddleModule, setRiddleModule] = useState('morse');
    const [riddleDifficulty, setRiddleDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
    const [riddleLoading, setRiddleLoading] = useState(false);
    const [riddleResult, setRiddleResult] = useState<RiddleResponse | null>(null);

    // Safety Audit State
    const [auditLoading, setAuditLoading] = useState(false);
    const [auditResult, setAuditResult] = useState<SafetyAuditResponse | null>(null);

    // MCP & Connectors State
    const [connectors, setConnectors] = useState<ConnectorInfo[]>([]);
    const [connectorsLoading, setConnectorsLoading] = useState(false);
    const [copiedMcpConfig, setCopiedMcpConfig] = useState(false);
    const [mcpInfo, setMcpInfo] = useState<McpInfo | null>(null);
    const [mcpTools, setMcpTools] = useState<Array<{ name: string; title?: string; description: string }>>([]);
    const [mcpLoading, setMcpLoading] = useState(false);
    const [mcpError, setMcpError] = useState<string | null>(null);
    const [guestSession, setGuestSession] = useState<GuestSession | null>(null);
    const [creatingGuest, setCreatingGuest] = useState(false);
    const [aiStatus, setAiStatus] = useState<AIProviderStatus | null>(null);
    const [statusLoading, setStatusLoading] = useState(false);
    const [connectorLink, setConnectorLink] = useState<ConnectorLink | null>(null);
    const [connectorStatus, setConnectorStatus] = useState<ConnectorStatus | null>(null);
    const [creatingLink, setCreatingLink] = useState(false);
    const [copiedConnectorUrl, setCopiedConnectorUrl] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setActiveTab(initialTab);
            loadConnectors();
            void loadMcpAndAiStatus();
        }
    }, [isOpen, initialTab]);

    const loadMcpAndAiStatus = async () => {
        setMcpLoading(true);
        setStatusLoading(true);
        setMcpError(null);
        try {
            const [info, tools, status] = await Promise.all([
                mcpApi.getInfo(),
                mcpApi.listTools(),
                AIService.checkAIStatus(),
            ]);
            setMcpInfo(info);
            setMcpTools(tools);
            setAiStatus(status);
        } catch (e: any) {
            setMcpError(e?.message || 'Serveur MCP indisponible.');
        } finally {
            setMcpLoading(false);
            setStatusLoading(false);
        }
    };

    const loadConnectors = async () => {
        setConnectorsLoading(true);
        try {
            const list = await AIService.listConnectors();
            setConnectors(list);
        } catch (e) {
            console.error('Failed to load connectors', e);
        } finally {
            setConnectorsLoading(false);
        }
    };

    if (!isOpen) return null;

    // Collect current stages info
    const stagesPayload = (stages || []).map((st, idx) => ({
        to_label: st.label || `Balise ${idx + 1}`,
        distance_m: 1200, // Estimated or calculated distance
        poi: (st as any).poi || st.address || null
    }));

    const totalKm = (stagesPayload.length * 1.2) || 8.5;

    const handleSaveConfig = () => {
        AIService.saveConfig(config);
        setConfigSaved(true);
        setTimeout(() => setConfigSaved(false), 2000);
        dispatch({ type: 'ADD_NOTIFICATION', message: 'Préférences IA enregistrées. Les clés fournisseur restent côté serveur.', notifType: 'info' });
    };

    const handleGenerateNarrative = async () => {
        setNarrativeLoading(true);
        try {
            const res = await AIService.generateNarrative(themeInput, stagesPayload, targetTone, scoutBranch);
            setNarrativeResult(res);
            dispatch({ type: 'ADD_NOTIFICATION', message: `Scénario "${res.theme_title}" généré avec succès !`, notifType: 'info' });
        } catch (e: any) {
            dispatch({ type: 'ADD_NOTIFICATION', message: `Erreur IA: ${e.message}`, notifType: 'error' });
        } finally {
            setNarrativeLoading(false);
        }
    };

    const handleGenerateRiddle = async () => {
        setRiddleLoading(true);
        try {
            const res = await AIService.generateRiddle(selectedPoi, 'monument', undefined, riddleModule, riddleDifficulty);
            setRiddleResult(res);
            dispatch({ type: 'ADD_NOTIFICATION', message: `Énigme pour ${selectedPoi} générée !`, notifType: 'info' });
        } catch (e: any) {
            dispatch({ type: 'ADD_NOTIFICATION', message: `Erreur énigme: ${e.message}`, notifType: 'error' });
        } finally {
            setRiddleLoading(false);
        }
    };

    const handleRunSafetyAudit = async () => {
        setAuditLoading(true);
        try {
            const res = await AIService.auditSafety(stagesPayload, totalKm, 280, 'eclaireurs');
            setAuditResult(res);
            dispatch({ type: 'ADD_NOTIFICATION', message: `Audit de sécurité terminé : statut ${res.global_rating}`, notifType: 'info' });
        } catch (e: any) {
            dispatch({ type: 'ADD_NOTIFICATION', message: `Erreur audit: ${e.message}`, notifType: 'error' });
        } finally {
            setAuditLoading(false);
        }
    };

    const copyMcpConfigToClipboard = async () => {
        const token = guestSession?.access_token || 'sr_live_VOTRE_CLE';
        try {
            await navigator.clipboard.writeText(mcpApi.configSnippet(token));
            setCopiedMcpConfig(true);
            setTimeout(() => setCopiedMcpConfig(false), 2000);
            dispatch({
                type: 'ADD_NOTIFICATION',
                message: guestSession
                    ? 'Configuration MCP copiée avec le jeton invité.'
                    : 'Configuration MCP copiée. Remplacez « sr_live_VOTRE_CLE » par une clé de votre compte.',
                notifType: guestSession ? 'info' : 'warning',
            });
        } catch {
            dispatch({ type: 'ADD_NOTIFICATION', message: 'Copie impossible dans ce contexte.', notifType: 'error' });
        }
    };

    const handleCreateGuestSession = async () => {
        setCreatingGuest(true);
        try {
            const session = await mcpApi.createGuestSession('Copilote IA intégré', 24);
            setGuestSession(session);
            dispatch({ type: 'ADD_NOTIFICATION', message: 'Session invitée MCP créée pour 24 h.', notifType: 'info' });
        } catch (e: any) {
            dispatch({ type: 'ADD_NOTIFICATION', message: `Session invitée impossible : ${e.message}`, notifType: 'error' });
        } finally {
            setCreatingGuest(false);
        }
    };

    const openAccountKeys = () => {
        onClose();
        window.location.hash = '#/account';
    };

    const handleCreateConnectorLink = async () => {
        setCreatingLink(true);
        try {
            const link = await mcpApi.createConnectorLink(24);
            setConnectorLink(link);
            setConnectorStatus({
                key_id: link.key_id,
                connected: false,
                last_used_at: null,
                expires_at: link.expires_at,
                expired: false,
                is_guest: false,
                status: 'waiting',
            });
            dispatch({ type: 'ADD_NOTIFICATION', message: 'Lien Claude généré. Collez-le dans « Server URL ».', notifType: 'info' });
        } catch (e: any) {
            dispatch({ type: 'ADD_NOTIFICATION', message: `Lien Claude impossible : ${e.message}`, notifType: 'error' });
        } finally {
            setCreatingLink(false);
        }
    };

    const refreshConnectorStatus = async () => {
        if (!connectorLink) return;
        try {
            setConnectorStatus(await mcpApi.getConnectionStatus(connectorLink.key_id));
        } catch {
            /* réseau : on réessaiera au prochain tick */
        }
    };

    useEffect(() => {
        if (!isOpen || !connectorLink || connectorStatus?.connected || connectorStatus?.expired) return;
        const timer = window.setInterval(refreshConnectorStatus, 4000);
        return () => window.clearInterval(timer);
    }, [isOpen, connectorLink, connectorStatus?.connected, connectorStatus?.expired]);

    const copyConnectorUrl = async () => {
        if (!connectorLink) return;
        try {
            await navigator.clipboard.writeText(connectorLink.server_url);
            setCopiedConnectorUrl(true);
            setTimeout(() => setCopiedConnectorUrl(false), 1800);
            dispatch({ type: 'ADD_NOTIFICATION', message: 'URL serveur copiée pour Claude.', notifType: 'info' });
        } catch {
            dispatch({ type: 'ADD_NOTIFICATION', message: 'Copie impossible dans ce contexte.', notifType: 'error' });
        }
    };

    return (
        <div style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            backgroundColor: 'rgba(0,0,0,0.7)',
            backdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
        }}>
            <div style={{
                width: '100%',
                maxWidth: '850px',
                height: '80vh',
                maxHeight: '750px',
                backgroundColor: 'var(--bg-canvas, #18191c)',
                border: '1px solid var(--border-subtle, rgba(255,255,255,0.12))',
                borderRadius: '12px',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                boxShadow: '0 20px 40px rgba(0,0,0,0.6)'
            }}>
                {/* Header */}
                <div style={{
                    padding: '14px 20px',
                    borderBottom: '1px solid var(--border-subtle, rgba(255,255,255,0.1))',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: 'rgba(255,255,255,0.02)'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{
                            padding: '6px',
                            borderRadius: '8px',
                            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                            color: '#fff',
                            display: 'flex'
                        }}>
                            <Sparkles size={18} />
                        </div>
                        <div>
                            <div style={{ fontSize: '15px', fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                Copilote IA & MCP
                                <span style={{ fontSize: '10px', padding: '2px 6px', borderRadius: '4px', background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', fontWeight: 600 }}>
                                    {mcpInfo?.mcp_version || 'MCP'}
                                </span>
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--text-dim, #888)' }}>
                                Scénarisation, énigmes, audit de sécurité et autonomie agent
                            </div>
                        </div>
                    </div>

                    <button 
                        onClick={onClose}
                        style={{ background: 'transparent', border: 'none', color: '#888', cursor: 'pointer', padding: '4px' }}
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Tabs Bar */}
                <div style={{
                    display: 'flex',
                    borderBottom: '1px solid var(--border-subtle, rgba(255,255,255,0.08))',
                    padding: '0 16px',
                    backgroundColor: 'rgba(0,0,0,0.2)',
                    gap: '4px'
                }}>
                    {[
                        { id: 'narrative', label: 'Scénarisation & Thème', icon: BookOpen },
                        { id: 'riddles', label: 'Énigmes & Balises', icon: Key },
                        { id: 'safety', label: 'Audit Sécurité', icon: ShieldAlert },
                        { id: 'mcp', label: 'MCP & Connecteurs', icon: Network },
                        { id: 'config', label: 'Fournisseurs IA', icon: Settings },
                    ].map(tab => {
                        const Icon = tab.icon;
                        const isActive = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id as any)}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '10px 14px',
                                    background: 'transparent',
                                    border: 'none',
                                    borderBottom: isActive ? '2px solid #10b981' : '2px solid transparent',
                                    color: isActive ? '#fff' : '#888',
                                    fontSize: '12px',
                                    fontWeight: isActive ? 600 : 500,
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                }}
                            >
                                <Icon size={14} />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                {/* Content Body */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>
                    {/* 1. NARRATIVE TAB */}
                    {activeTab === 'narrative' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '12px' }}>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 600, color: '#aaa', textTransform: 'uppercase' }}>
                                        Thème imaginaire du Raid
                                    </label>
                                    <input 
                                        type="text"
                                        value={themeInput}
                                        onChange={e => setThemeInput(e.target.value)}
                                        placeholder="Ex: Les Chevaliers de la Table Ronde, Le Maquis de 1944..."
                                        style={{
                                            width: '100%',
                                            marginTop: '6px',
                                            padding: '8px 12px',
                                            backgroundColor: 'rgba(255,255,255,0.05)',
                                            border: '1px solid rgba(255,255,255,0.1)',
                                            borderRadius: '6px',
                                            color: '#fff',
                                            fontSize: '13px'
                                        }}
                                    />
                                </div>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 600, color: '#aaa', textTransform: 'uppercase' }}>
                                        Tonalité
                                    </label>
                                    <select
                                        value={targetTone}
                                        onChange={e => setTargetTone(e.target.value as any)}
                                        style={{
                                            width: '100%',
                                            marginTop: '6px',
                                            padding: '8px 12px',
                                            backgroundColor: '#222',
                                            border: '1px solid rgba(255,255,255,0.1)',
                                            borderRadius: '6px',
                                            color: '#fff',
                                            fontSize: '13px'
                                        }}
                                    >
                                        <option value="epic">Épique & Héroïque</option>
                                        <option value="mysterious">Mystérieux & Enquête</option>
                                        <option value="scout_classic">Scout Traditionnel</option>
                                        <option value="humorous">Léger & Humoristique</option>
                                    </select>
                                </div>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 600, color: '#aaa', textTransform: 'uppercase' }}>
                                        Branche Scoute
                                    </label>
                                    <select
                                        value={scoutBranch}
                                        onChange={e => setScoutBranch(e.target.value as any)}
                                        style={{
                                            width: '100%',
                                            marginTop: '6px',
                                            padding: '8px 12px',
                                            backgroundColor: '#222',
                                            border: '1px solid rgba(255,255,255,0.1)',
                                            borderRadius: '6px',
                                            color: '#fff',
                                            fontSize: '13px'
                                        }}
                                    >
                                        <option value="louveteaux">Louveteaux (8-12 ans)</option>
                                        <option value="eclaireurs">Éclaireurs (12-17 ans)</option>
                                        <option value="ainés">Pionniers / Routiers (17+)</option>
                                    </select>
                                </div>
                            </div>

                            <button
                                onClick={handleGenerateNarrative}
                                disabled={narrativeLoading}
                                style={{
                                    alignSelf: 'flex-start',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    padding: '9px 16px',
                                    backgroundColor: '#10b981',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: '6px',
                                    fontWeight: 600,
                                    fontSize: '13px',
                                    cursor: narrativeLoading ? 'not-allowed' : 'pointer'
                                }}
                            >
                                {narrativeLoading ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
                                {narrativeLoading ? 'Création de la trame...' : 'Générer la trame narrative'}
                            </button>

                            {narrativeResult && (
                                <div style={{
                                    marginTop: '12px',
                                    padding: '16px',
                                    backgroundColor: 'rgba(16, 185, 129, 0.05)',
                                    border: '1px solid rgba(16, 185, 129, 0.2)',
                                    borderRadius: '8px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '12px'
                                }}>
                                    <h4 style={{ margin: 0, color: '#34d399', fontSize: '16px' }}>{narrativeResult.theme_title}</h4>
                                    <div>
                                        <strong style={{ color: '#fff', fontSize: '13px' }}>Introduction de départ :</strong>
                                        <p style={{ margin: '4px 0', fontSize: '13px', color: '#ccc', fontStyle: 'italic' }}>
                                            "{narrativeResult.intro_story}"
                                        </p>
                                    </div>

                                    <div>
                                        <strong style={{ color: '#fff', fontSize: '13px' }}>Progression par étapes :</strong>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
                                            {narrativeResult.stage_stories.map((st, i) => (
                                                <div key={i} style={{ padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: '6px', fontSize: '12px' }}>
                                                    <span style={{ fontWeight: 600, color: '#fff' }}>{st.title} : </span>
                                                    <span style={{ color: '#bbb' }}>{st.story_snippet}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div>
                                        <strong style={{ color: '#fff', fontSize: '13px' }}>Dénouement final :</strong>
                                        <p style={{ margin: '4px 0', fontSize: '13px', color: '#ccc' }}>
                                            "{narrativeResult.outro_story}"
                                        </p>
                                    </div>

                                    {narrativeResult.suggested_music_or_atmosphere && (
                                        <div style={{ fontSize: '11px', color: '#888' }}>
                                            🎵 Ambiance / Chant suggéré : <strong>{narrativeResult.suggested_music_or_atmosphere}</strong>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {/* 2. RIDDLES TAB */}
                    {activeTab === 'riddles' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '12px' }}>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 600, color: '#aaa', textTransform: 'uppercase' }}>
                                        Lieu ou Point d'Intérêt (POI)
                                    </label>
                                    <input 
                                        type="text"
                                        value={selectedPoi}
                                        onChange={e => setSelectedPoi(e.target.value)}
                                        placeholder="Ex: Fontaine Saint-Martin, Dolmen de la Pierre Levée..."
                                        style={{
                                            width: '100%',
                                            marginTop: '6px',
                                            padding: '8px 12px',
                                            backgroundColor: 'rgba(255,255,255,0.05)',
                                            border: '1px solid rgba(255,255,255,0.1)',
                                            borderRadius: '6px',
                                            color: '#fff',
                                            fontSize: '13px'
                                        }}
                                    />
                                </div>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 600, color: '#aaa', textTransform: 'uppercase' }}>
                                        Code de chiffrement
                                    </label>
                                    <select
                                        value={riddleModule}
                                        onChange={e => setRiddleModule(e.target.value)}
                                        style={{
                                            width: '100%',
                                            marginTop: '6px',
                                            padding: '8px 12px',
                                            backgroundColor: '#222',
                                            border: '1px solid rgba(255,255,255,0.1)',
                                            borderRadius: '6px',
                                            color: '#fff',
                                            fontSize: '13px'
                                        }}
                                    >
                                        <option value="morse">Code Morse</option>
                                        <option value="avocat">Chiffre Avocat (A=K)</option>
                                        <option value="cassis">Chiffre Cassis (K=6)</option>
                                        <option value="templier">Code des Templiers</option>
                                        <option value="polybe">Carré de Polybe</option>
                                        <option value="vigenere">Chiffre de Vigenère</option>
                                    </select>
                                </div>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 600, color: '#aaa', textTransform: 'uppercase' }}>
                                        Difficulté
                                    </label>
                                    <select
                                        value={riddleDifficulty}
                                        onChange={e => setRiddleDifficulty(e.target.value as any)}
                                        style={{
                                            width: '100%',
                                            marginTop: '6px',
                                            padding: '8px 12px',
                                            backgroundColor: '#222',
                                            border: '1px solid rgba(255,255,255,0.1)',
                                            borderRadius: '6px',
                                            color: '#fff',
                                            fontSize: '13px'
                                        }}
                                    >
                                        <option value="easy">Facile (Initié)</option>
                                        <option value="medium">Moyen (Éclaireur)</option>
                                        <option value="hard">Difficile (Expert)</option>
                                    </select>
                                </div>
                            </div>

                            <button
                                onClick={handleGenerateRiddle}
                                disabled={riddleLoading}
                                style={{
                                    alignSelf: 'flex-start',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    padding: '9px 16px',
                                    backgroundColor: '#10b981',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: '6px',
                                    fontWeight: 600,
                                    fontSize: '13px',
                                    cursor: riddleLoading ? 'not-allowed' : 'pointer'
                                }}
                            >
                                {riddleLoading ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
                                {riddleLoading ? 'Génération de l\'énigme...' : 'Créer une énigme codée'}
                            </button>

                            {riddleResult && (
                                <div style={{
                                    padding: '16px',
                                    backgroundColor: 'rgba(255,255,255,0.03)',
                                    border: '1px solid rgba(255,255,255,0.1)',
                                    borderRadius: '8px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '10px'
                                }}>
                                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#fff' }}>
                                        Énigme à imprimer dans le carnet :
                                    </div>
                                    <div style={{ fontStyle: 'italic', fontSize: '13px', color: '#e5e7eb', background: 'rgba(0,0,0,0.3)', padding: '10px 14px', borderRadius: '6px' }}>
                                        "{riddleResult.riddle_text}"
                                    </div>
                                    <div style={{ display: 'flex', gap: '20px', fontSize: '12px' }}>
                                        <div>
                                            <span style={{ color: '#888' }}>Mot-clé solution : </span>
                                            <strong style={{ color: '#34d399', letterSpacing: '1px' }}>{riddleResult.solution_word}</strong>
                                        </div>
                                    </div>
                                    {riddleResult.pedagogical_tip && (
                                        <div style={{ fontSize: '12px', color: '#aaa', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '8px' }}>
                                            💡 Conseil animateur : {riddleResult.pedagogical_tip}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {/* 3. SAFETY AUDIT TAB */}
                    {activeTab === 'safety' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(255,255,255,0.02)', padding: '12px 16px', borderRadius: '8px' }}>
                                <div>
                                    <div style={{ fontSize: '13px', fontWeight: 600, color: '#fff' }}>
                                        Synthèse du tracé actif : {stagesPayload.length} étapes ({totalKm.toFixed(1)} km)
                                    </div>
                                    <div style={{ fontSize: '11px', color: '#888' }}>
                                        Vérification automatique des seuils de fatigue, risques de soif et règles scoutes.
                                    </div>
                                </div>
                                <button
                                    onClick={handleRunSafetyAudit}
                                    disabled={auditLoading}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        padding: '8px 14px',
                                        backgroundColor: '#10b981',
                                        color: '#fff',
                                        border: 'none',
                                        borderRadius: '6px',
                                        fontWeight: 600,
                                        fontSize: '12px',
                                        cursor: auditLoading ? 'not-allowed' : 'pointer'
                                    }}
                                >
                                    {auditLoading ? <Loader2 size={14} className="animate-spin" /> : <ShieldAlert size={14} />}
                                    {auditLoading ? 'Audit en cours...' : 'Lancer l\'audit de sécurité'}
                                </button>
                            </div>

                            {auditResult && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                    <div style={{
                                        padding: '12px 16px',
                                        borderRadius: '8px',
                                        backgroundColor: auditResult.global_rating === 'safe' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                                        border: `1px solid ${auditResult.global_rating === 'safe' ? '#10b981' : '#f59e0b'}`
                                    }}>
                                        <div style={{ fontWeight: 700, color: auditResult.global_rating === 'safe' ? '#34d399' : '#fbbf24', fontSize: '14px' }}>
                                            Niveau global : {auditResult.global_rating.toUpperCase()}
                                        </div>
                                        <div style={{ fontSize: '13px', color: '#e5e7eb', marginTop: '4px' }}>
                                            {auditResult.summary}
                                        </div>
                                    </div>

                                    {auditResult.alerts.length > 0 && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                            <div style={{ fontSize: '12px', fontWeight: 600, color: '#aaa' }}>Alertes & Recommandations :</div>
                                            {auditResult.alerts.map((al, idx) => (
                                                <div key={idx} style={{ padding: '10px 12px', borderRadius: '6px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#f87171', fontSize: '13px', fontWeight: 600 }}>
                                                        <AlertTriangle size={14} />
                                                        {al.title}
                                                    </div>
                                                    <div style={{ fontSize: '12px', color: '#ccc', margin: '3px 0' }}>{al.description}</div>
                                                    <div style={{ fontSize: '11px', color: '#34d399' }}>✓ Conseil : {al.recommendation}</div>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    <div style={{ fontSize: '12px', color: '#888', background: 'rgba(0,0,0,0.2)', padding: '10px 14px', borderRadius: '6px' }}>
                                        💧 <strong>Points d'eau :</strong> {auditResult.water_points_advice}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* 4. MCP & CONNECTORS TAB */}
                    {activeTab === 'mcp' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div style={{
                                padding: '14px',
                                borderRadius: '8px',
                                background: mcpError ? 'rgba(239, 68, 68, 0.08)' : 'rgba(16, 185, 129, 0.08)',
                                border: `1px solid ${mcpError ? 'rgba(239, 68, 68, 0.25)' : 'rgba(16, 185, 129, 0.2)'}`,
                                display: 'flex',
                                alignItems: 'flex-start',
                                justifyContent: 'space-between',
                                gap: '12px',
                                flexWrap: 'wrap',
                            }}>
                                <div style={{ minWidth: 0, flex: '1 1 340px' }}>
                                    <div style={{ fontWeight: 600, color: '#fff', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <Server size={16} color={mcpError ? '#f87171' : '#34d399'} />
                                        {mcpLoading ? 'Connexion au serveur MCP…' : mcpError ? 'Serveur MCP indisponible' : 'Serveur MCP opérationnel'}
                                        {mcpInfo && (
                                            <span style={{ fontSize: '10px', padding: '2px 6px', borderRadius: '4px', background: 'rgba(16,185,129,0.18)', color: '#34d399' }}>
                                                v{mcpInfo.version}
                                            </span>
                                        )}
                                    </div>
                                    <div style={{ fontSize: '11.5px', color: '#aaa', marginTop: '5px', overflowWrap: 'anywhere' }}>
                                        {mcpInfo?.endpoint || mcpApi.endpoint()}
                                    </div>
                                    <div style={{ fontSize: '11px', color: mcpError ? '#f87171' : '#888', marginTop: '4px' }}>
                                        {mcpError || 'Projets, blocs, codes, exports, Yjs, fichiers et extraction PDF/images/SVG/cartes.'}
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                    <button
                                        onClick={loadMcpAndAiStatus}
                                        disabled={mcpLoading}
                                        style={{
                                            display: 'flex', alignItems: 'center', gap: '6px',
                                            padding: '7px 12px', backgroundColor: 'rgba(255,255,255,0.06)',
                                            border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px',
                                            color: '#e5e7eb', fontSize: '11px', fontWeight: 600,
                                            cursor: mcpLoading ? 'not-allowed' : 'pointer'
                                        }}
                                    >
                                        <RefreshCw size={13} /> Actualiser
                                    </button>
                                    <button
                                        onClick={copyMcpConfigToClipboard}
                                        style={{
                                            display: 'flex', alignItems: 'center', gap: '6px',
                                            padding: '7px 12px', backgroundColor: '#10b981',
                                            border: 'none', borderRadius: '6px', color: '#fff',
                                            fontSize: '11px', fontWeight: 600, cursor: 'pointer'
                                        }}
                                    >
                                        {copiedMcpConfig ? <Check size={14} /> : <Copy size={14} />}
                                        {copiedMcpConfig ? 'Copié !' : 'Copier la configuration'}
                                    </button>
                                </div>
                            </div>

                            <div style={{
                                padding: '14px',
                                borderRadius: '8px',
                                background: 'rgba(99, 102, 241, 0.08)',
                                border: '1px solid rgba(99, 102, 241, 0.28)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '10px',
                            }}>
                                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                                    <div style={{ minWidth: 0, flex: '1 1 320px' }}>
                                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: '7px' }}>
                                            <ArrowRight size={15} color="#a5b4fc" /> Lien direct pour Claude
                                        </div>
                                        <div style={{ fontSize: '11px', color: '#b6b9c9', marginTop: '3px', lineHeight: 1.55 }}>
                                            Claude → <strong>Settings → Connectors → Add custom connector</strong>.
                                            Collez l’URL ci-dessous dans le champ <strong>Server URL</strong>, puis vérifiez la connexion ici.
                                        </div>
                                    </div>
                                    <button
                                        onClick={handleCreateConnectorLink}
                                        disabled={creatingLink}
                                        style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 12px', backgroundColor: '#6366f1', border: 'none', borderRadius: '6px', color: '#fff', fontSize: '11px', fontWeight: 600, cursor: creatingLink ? 'not-allowed' : 'pointer' }}
                                    >
                                        {creatingLink ? <Loader2 size={13} className="animate-spin" /> : <ExternalLink size={13} />}
                                        {creatingLink ? 'Génération…' : connectorLink ? 'Générer un nouveau lien' : 'Générer le lien Claude'}
                                    </button>
                                </div>

                                {connectorLink ? (
                                    <>
                                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                                            <code style={{ flex: '1 1 320px', minWidth: 0, padding: '8px 10px', borderRadius: '6px', background: 'rgba(0,0,0,0.35)', border: '1px solid rgba(255,255,255,0.1)', color: '#e5e7eb', fontSize: '10.5px', overflowWrap: 'anywhere' }}>
                                                {connectorLink.server_url}
                                            </code>
                                            <button onClick={copyConnectorUrl} style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '7px 11px', backgroundColor: '#6366f1', border: 'none', borderRadius: '6px', color: '#fff', fontSize: '11px', fontWeight: 600, cursor: 'pointer' }}>
                                                {copiedConnectorUrl ? <Check size={13} /> : <Copy size={13} />}
                                                {copiedConnectorUrl ? 'Copié !' : 'Copier l’URL'}
                                            </button>
                                            <button onClick={() => window.open(connectorLink.server_url, '_blank', 'noopener,noreferrer')} style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '7px 11px', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', color: '#e5e7eb', fontSize: '11px', fontWeight: 600, cursor: 'pointer' }}>
                                                <ExternalLink size={13} /> Tester
                                            </button>
                                        </div>
                                        <ol style={{ margin: 0, paddingLeft: '18px', fontSize: '10.5px', color: '#c7c9d6', lineHeight: 1.6 }}>
                                            {connectorLink.claude.steps.map((step) => <li key={step}>{step}</li>)}
                                        </ol>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                                            <span style={{
                                                display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 8px', borderRadius: '999px', fontSize: '10px', fontWeight: 700,
                                                background: connectorStatus?.connected ? 'rgba(16,185,129,0.18)' : connectorStatus?.expired ? 'rgba(239,68,68,0.18)' : 'rgba(245,158,11,0.18)',
                                                color: connectorStatus?.connected ? '#34d399' : connectorStatus?.expired ? '#f87171' : '#fbbf24',
                                            }}>
                                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: connectorStatus?.connected ? '#34d399' : connectorStatus?.expired ? '#f87171' : '#fbbf24' }} />
                                                {connectorStatus?.connected
                                                    ? `Connexion détectée${connectorStatus.last_used_at ? ` le ${new Date(connectorStatus.last_used_at).toLocaleString('fr-FR')}` : ''}`
                                                    : connectorStatus?.expired
                                                        ? 'Lien expiré'
                                                        : 'En attente du premier appel Claude…'}
                                            </span>
                                            <span style={{ fontSize: '10px', color: '#8f93a5' }}>
                                                Jeton temporaire · expire le {connectorLink.expires_at ? new Date(connectorLink.expires_at).toLocaleString('fr-FR') : '—'}
                                            </span>
                                        </div>
                                        <div style={{ fontSize: '10px', color: '#fbbf24', lineHeight: 1.5 }}>
                                            ⚠ {connectorLink.warning}
                                        </div>
                                    </>
                                ) : (
                                    <div style={{ fontSize: '10.5px', color: '#8f93a5' }}>
                                        Aucun lien généré. Le lien contient un jeton temporaire et n’accorde que les droits nécessaires à l’édition du carnet.
                                    </div>
                                )}
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '8px' }}>
                                {[
                                    { label: 'Outils', value: mcpInfo?.capabilities.tools ?? mcpTools.length, icon: Wrench },
                                    { label: 'Ressources', value: mcpInfo?.capabilities.resources ?? '—', icon: BookOpen },
                                    { label: 'Prompts', value: mcpInfo?.capabilities.prompts ?? '—', icon: Sparkles },
                                    { label: 'Artefacts max', value: mcpInfo ? `${mcpInfo.limits.artifact_max_mb} Mo` : '—', icon: Server },
                                ].map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <div key={item.label} style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', textTransform: 'uppercase', color: '#888', fontWeight: 700 }}>
                                                <Icon size={12} /> {item.label}
                                            </div>
                                            <div style={{ fontSize: '17px', fontWeight: 700, color: '#fff', marginTop: '4px' }}>{item.value}</div>
                                        </div>
                                    );
                                })}
                            </div>

                            <div style={{
                                padding: '12px 14px', borderRadius: '8px',
                                background: 'rgba(255,255,255,0.03)',
                                border: '1px solid rgba(255,255,255,0.08)',
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                                    {isAuthenticated ? <UserRound size={16} color="#34d399" /> : <Lock size={16} color="#fbbf24" />}
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#fff' }}>
                                            {isAuthenticated ? `Compte : ${user?.username}` : 'Aucune clé API active dans cette fenêtre'}
                                        </div>
                                        <div style={{ fontSize: '11px', color: '#888', marginTop: '2px' }}>
                                            {isAuthenticated
                                                ? 'Créez et révoquez vos clés durables dans Mon compte → Accès IA & MCP.'
                                                : 'Créez une session invitée de 24 h ou une clé durable depuis votre compte.'}
                                        </div>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                    {isAuthenticated ? (
                                        <button onClick={openAccountKeys} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 12px', backgroundColor: '#10b981', border: 'none', borderRadius: '6px', color: '#fff', fontSize: '11px', fontWeight: 600, cursor: 'pointer' }}>
                                            Gérer les clés API <ArrowRight size={13} />
                                        </button>
                                    ) : (
                                        <button onClick={handleCreateGuestSession} disabled={creatingGuest} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 12px', backgroundColor: '#10b981', border: 'none', borderRadius: '6px', color: '#fff', fontSize: '11px', fontWeight: 600, cursor: creatingGuest ? 'not-allowed' : 'pointer' }}>
                                            {creatingGuest ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                                            {creatingGuest ? 'Création…' : 'Session invitée 24 h'}
                                        </button>
                                    )}
                                </div>
                            </div>

                            {guestSession && (
                                <div style={{ padding: '12px 14px', borderRadius: '8px', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                                    <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#fbbf24' }}>
                                        Session invitée expirant le {new Date(guestSession.expires_at).toLocaleString('fr-FR')}
                                    </div>
                                    <code style={{ fontSize: '11px', color: '#e5e7eb', overflowWrap: 'anywhere' }}>{guestSession.access_token}</code>
                                    <span style={{ fontSize: '10.5px', color: '#aaa' }}>Copiez la configuration ci-dessus : elle utilise automatiquement ce jeton.</span>
                                </div>
                            )}

                            <div>
                                <div style={{ fontSize: '11px', fontWeight: 700, color: '#aaa', marginBottom: '8px', textTransform: 'uppercase' }}>
                                    Outils disponibles ({mcpTools.length})
                                </div>
                                {mcpLoading ? (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#888', fontSize: '12px' }}>
                                        <Loader2 size={14} className="animate-spin" /> Chargement du catalogue…
                                    </div>
                                ) : (
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
                                        {mcpTools.slice(0, 16).map((tool) => (
                                            <div key={tool.name} style={{ padding: '9px 11px', borderRadius: '7px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
                                                <div style={{ fontSize: '11.5px', fontWeight: 650, color: '#e5e7eb' }}>{tool.title || tool.name}</div>
                                                <div style={{ fontSize: '10px', color: '#888', marginTop: '2px', lineHeight: 1.4 }}>{tool.description?.slice(0, 120)}</div>
                                                <code style={{ fontSize: '9.5px', color: '#34d399' }}>{tool.name}</code>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                {mcpTools.length > 16 && (
                                    <div style={{ fontSize: '10.5px', color: '#888', marginTop: '6px' }}>
                                        + {mcpTools.length - 16} autres outils (projets, partage, IA, géo, Hub…)
                                    </div>
                                )}
                            </div>

                            <div>
                                <div style={{ fontSize: '11px', fontWeight: 700, color: '#aaa', marginBottom: '8px', textTransform: 'uppercase' }}>
                                    Connecteurs externes
                                </div>
                                {connectorsLoading ? (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#888', fontSize: '12px' }}>
                                        <Loader2 size={14} className="animate-spin" /> Chargement des connecteurs...
                                    </div>
                                ) : connectors.length === 0 ? (
                                    <div style={{ fontSize: '11.5px', color: '#888' }}>Aucun connecteur disponible.</div>
                                ) : (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        {connectors.map(c => (
                                            <div key={c.id} style={{
                                                padding: '10px 12px', borderRadius: '8px',
                                                background: 'rgba(255,255,255,0.03)',
                                                border: '1px solid rgba(255,255,255,0.08)',
                                                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px'
                                            }}>
                                                <div style={{ minWidth: 0 }}>
                                                    <div style={{ fontWeight: 600, color: '#fff', fontSize: '12.5px' }}>{c.name}</div>
                                                    <div style={{ fontSize: '10.5px', color: '#888', marginTop: '2px' }}>{c.description}</div>
                                                </div>
                                                <span style={{ fontSize: '9.5px', padding: '2px 8px', borderRadius: '12px', background: c.is_enabled ? 'rgba(16,185,129,0.2)' : 'rgba(255,255,255,0.08)', color: c.is_enabled ? '#34d399' : '#aaa', flexShrink: 0 }}>
                                                    {c.is_enabled ? 'Actif' : 'Désactivé'}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* 5. CONFIG TAB */}
                    {activeTab === 'config' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                                <div>
                                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: '7px' }}>
                                        <Server size={15} color="#34d399" /> Fournisseurs configurés sur le serveur
                                    </div>
                                    <div style={{ fontSize: '11px', color: '#888', marginTop: '3px' }}>
                                        Les clés fournisseur restent côté serveur (variables d’environnement). Aucune clé n’est stockée dans le navigateur.
                                    </div>
                                </div>
                                <button
                                    onClick={loadMcpAndAiStatus}
                                    disabled={statusLoading}
                                    style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 12px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', color: '#e5e7eb', fontSize: '11px', fontWeight: 600, cursor: statusLoading ? 'not-allowed' : 'pointer' }}
                                >
                                    {statusLoading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Actualiser
                                </button>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' }}>
                                {[
                                    { id: 'ollama', label: 'Ollama local', sub: aiStatus?.ollama.available ? `${aiStatus.ollama.models.length} modèle(s)` : 'Hors-ligne', configured: Boolean(aiStatus?.ollama.available) },
                                    { id: 'gemini', label: 'Google Gemini', sub: aiStatus?.gemini.configured ? 'Clé serveur détectée' : 'Non configuré', configured: Boolean(aiStatus?.gemini.configured) },
                                    { id: 'claude', label: 'Anthropic Claude', sub: aiStatus?.claude.configured ? 'Clé serveur détectée' : 'Non configuré', configured: Boolean(aiStatus?.claude.configured) },
                                    { id: 'openai', label: 'OpenAI', sub: aiStatus?.openai.configured ? 'Clé serveur détectée' : 'Non configuré', configured: Boolean(aiStatus?.openai.configured) },
                                ].map((prov) => (
                                    <div key={prov.id} style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                            <span style={{ fontSize: '12px', fontWeight: 650, color: '#fff' }}>{prov.label}</span>
                                            <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: prov.configured ? '#34d399' : '#6b7280', boxShadow: prov.configured ? '0 0 8px rgba(52,211,153,0.7)' : 'none' }} />
                                        </div>
                                        <div style={{ fontSize: '10.5px', color: '#888', marginTop: '3px' }}>{prov.sub}</div>
                                    </div>
                                ))}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '9px 12px', borderRadius: '7px', background: 'rgba(16,185,129,0.07)', border: '1px solid rgba(16,185,129,0.18)', fontSize: '11px', color: '#a7f3d0' }}>
                                <Check size={14} /> Repli hors-ligne actif : les générateurs déterministes fonctionnent sans aucun fournisseur.
                            </div>

                            <div>
                                <label style={{ fontSize: '11px', fontWeight: 600, color: '#aaa', textTransform: 'uppercase' }}>
                                    Fournisseur préféré pour ce document
                                </label>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px', marginTop: '8px' }}>
                                    {[
                                        { id: 'gemini', label: 'Google Gemini', sub: 'Cloud rapide' },
                                        { id: 'claude', label: 'Anthropic Claude', sub: 'Haute précision' },
                                        { id: 'openai', label: 'OpenAI', sub: 'Cloud standard' },
                                        { id: 'ollama', label: 'Ollama', sub: 'Local / hors-ligne' },
                                    ].map(prov => (
                                        <div
                                            key={prov.id}
                                            onClick={() => setConfig(prev => ({ ...prev, provider: prov.id as any }))}
                                            style={{
                                                padding: '11px',
                                                borderRadius: '8px',
                                                backgroundColor: config.provider === prov.id ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255,255,255,0.03)',
                                                border: `1px solid ${config.provider === prov.id ? '#10b981' : 'rgba(255,255,255,0.08)'}`,
                                                cursor: 'pointer',
                                                textAlign: 'center'
                                            }}
                                        >
                                            <div style={{ fontSize: '12.5px', fontWeight: 600, color: config.provider === prov.id ? '#34d399' : '#fff' }}>
                                                {prov.label}
                                            </div>
                                            <div style={{ fontSize: '10px', color: '#888', marginTop: '2px' }}>{prov.sub}</div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: '12px' }}>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 600, color: '#aaa', textTransform: 'uppercase' }}>
                                        Modèle (optionnel)
                                    </label>
                                    <input
                                        type="text"
                                        value={config.modelName || ''}
                                        onChange={e => setConfig(prev => ({ ...prev, modelName: e.target.value }))}
                                        placeholder={config.provider === 'gemini' ? 'gemini-1.5-flash' : config.provider === 'claude' ? 'claude-3-5-sonnet-20241022' : config.provider === 'ollama' ? 'llama3' : 'gpt-4o-mini'}
                                        style={{ width: '100%', marginTop: '6px', padding: '8px 12px', backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px', color: '#fff', fontSize: '13px' }}
                                    />
                                </div>
                                {config.provider === 'ollama' && (
                                    <div>
                                        <label style={{ fontSize: '11px', fontWeight: 600, color: '#aaa', textTransform: 'uppercase' }}>
                                            Hôte Ollama
                                        </label>
                                        <input
                                            type="text"
                                            value={config.endpointUrl || 'http://localhost:11434'}
                                            onChange={e => setConfig(prev => ({ ...prev, endpointUrl: e.target.value }))}
                                            placeholder="http://localhost:11434"
                                            style={{ width: '100%', marginTop: '6px', padding: '8px 12px', backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px', color: '#fff', fontSize: '13px' }}
                                        />
                                    </div>
                                )}
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 600, color: '#aaa', textTransform: 'uppercase' }}>
                                        Température : {Number(config.temperature ?? 0.7).toFixed(1)}
                                    </label>
                                    <input
                                        type="range"
                                        min="0"
                                        max="1"
                                        step="0.1"
                                        value={config.temperature ?? 0.7}
                                        onChange={e => setConfig(prev => ({ ...prev, temperature: Number(e.target.value) }))}
                                        style={{ width: '100%', marginTop: '12px', accentColor: '#10b981' }}
                                    />
                                </div>
                            </div>

                            <button
                                onClick={handleSaveConfig}
                                style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 18px', backgroundColor: '#10b981', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
                            >
                                {configSaved ? <Check size={16} /> : <Settings size={16} />}
                                {configSaved ? 'Enregistré !' : 'Enregistrer les préférences'}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
