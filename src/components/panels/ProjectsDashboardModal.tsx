import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    X, Plus, Search, User, Trash2,
    Share2, Link, Check, RefreshCw, FileText, Globe, Lock,
    Clock, Eye, Loader2,
} from 'lucide-react';
import { CloudAuthService, type CloudProjectSummary } from '../../logic/CloudAuthService';
import { getDocumentUrl } from '../../logic/documentLink';
import { useAuth } from '../../AuthContext';
import { useUI } from '../../hooks';
import FleurDeLysLogo from '../layout/FleurDeLysLogo';
import { version } from '../../../package.json';
import ShareModal from './ShareModal';

interface ProjectsDashboardModalProps {
    onClose: () => void;
}

type TabType = 'all' | 'owned' | 'shared';

function formatRelativeDate(dateStr?: string): string {
    if (!dateStr) return 'Récemment';
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return 'Récemment';
    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffH = Math.floor(diffMin / 60);
    const diffD = Math.floor(diffH / 24);

    if (diffMin < 1) return "À l'instant";
    if (diffMin < 60) return `Il y a ${diffMin} min`;
    if (diffH < 24) return `Il y a ${diffH}h`;
    if (diffD < 2) return 'Hier';
    if (diffD < 7) return `Il y a ${diffD} jours`;
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: diffD > 365 ? 'numeric' : undefined });
}

function getGreeting(username: string): string {
    const hour = new Date().getHours();
    const name = username || 'Scout';
    if (hour < 6) return `Bonne nuit, ${name} 🌙`;
    if (hour < 12) return `Bonjour, ${name} 👋`;
    if (hour < 18) return `Bon après-midi, ${name} 👋`;
    return `Bonsoir, ${name} 👋`;
}

export default function ProjectsDashboardModal({ onClose }: ProjectsDashboardModalProps) {
    const navigate = useNavigate();
    const { user, newProject, cloudProjectId } = useAuth();
    const { dispatch } = useUI();

    const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth < 640 : false);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 640);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const [projects, setProjects] = useState<CloudProjectSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeTab, setActiveTab] = useState<TabType>('all');
    const [shareModalTarget, setShareModalTarget] = useState<{ id: string; title: string } | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);

    const fetchProjects = async () => {
        setLoading(true);
        setError(null);
        try {
            const list = await CloudAuthService.listProjects();
            setProjects(list);
        } catch (err: any) {
            setError(err.message || 'Impossible de charger la liste des documents.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProjects();
    }, []);

    const filteredProjects = useMemo(() => {
        return projects.filter(p => {
            if (activeTab === 'owned' && !p.is_owner) return false;
            if (activeTab === 'shared' && p.is_owner) return false;

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const titleMatch = (p.title || '').toLowerCase().includes(q);
                const ownerMatch = (p.owner_username || '').toLowerCase().includes(q);
                return titleMatch || ownerMatch;
            }
            return true;
        });
    }, [projects, activeTab, searchQuery]);

    const handleOpen = (project: CloudProjectSummary) => {
        onClose();
        navigate(`/d/${project.id}`);
    };

    const handleNewDocument = () => {
        newProject();
        onClose();
        navigate('/d/new');
    };

    const handleDelete = async (project: CloudProjectSummary, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm(`Supprimer définitivement le document « ${project.title} » ?`)) return;
        try {
            await CloudAuthService.deleteProject(project.id);
            setProjects(prev => prev.filter(x => x.id !== project.id));
            dispatch({ type: 'ADD_NOTIFICATION', message: 'Document supprimé.', notifType: 'info' });
        } catch (err: any) {
            dispatch({ type: 'ADD_NOTIFICATION', message: err.message || 'Erreur de suppression.', notifType: 'error' });
        }
    };

    const handleCopyPermalink = (project: CloudProjectSummary, e: React.MouseEvent) => {
        e.stopPropagation();
        const url = getDocumentUrl(project.id);
        if (!url) return;
        navigator.clipboard.writeText(url);
        setCopiedId(project.id);
        setTimeout(() => setCopiedId(null), 2500);
        dispatch({ type: 'ADD_NOTIFICATION', message: 'Lien copié dans le presse-papier.', notifType: 'info' });
    };

    const counts = {
        all: projects.length,
        owned: projects.filter(p => p.is_owner).length,
        shared: projects.filter(p => !p.is_owner).length,
    };

    return (
        <div
            style={{
                position: 'fixed', inset: 0, zIndex: 9999,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                padding: isMobile ? 0 : '24px',
                background: 'rgba(9, 9, 11, 0.82)',
                backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
                fontFamily: 'var(--font-ui)',
            }}
            onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Espace documents"
                style={{
                    width: '100%',
                    maxWidth: isMobile ? '100vw' : '1080px',
                    height: isMobile ? '100dvh' : 'min(860px, 92dvh)',
                    display: 'flex', flexDirection: 'column', overflow: 'hidden',
                    background: 'var(--bg-base)',
                    border: isMobile ? 'none' : '1px solid var(--border-subtle)',
                    borderRadius: isMobile ? 0 : '14px',
                    boxShadow: '0 24px 70px rgba(0,0,0,0.75)',
                    color: 'var(--text-default)',
                }}
            >
                {/* Barre supérieure — même langage que la vue Projets */}
                <header style={s.topBar}>
                    <div style={s.brandGroup}>
                        <FleurDeLysLogo size={22} color="var(--text-primary)" />
                        <span style={s.brandName}>ScoutRaider</span>
                        <span className="tabular-nums font-mono" style={s.versionChip}>v{version}</span>
                        <span style={s.headerDivider} aria-hidden="true" />
                        <span className="font-mono" style={s.headerEyebrow}>Espace Documents</span>
                    </div>

                    <div style={s.headerActions}>
                        <button
                            type="button"
                            className="sr-btn-secondary"
                            onClick={fetchProjects}
                            title="Actualiser les documents"
                            disabled={loading}
                        >
                            <RefreshCw size={13} className={loading ? 'spin' : ''} aria-hidden="true" />
                            <span>Actualiser</span>
                        </button>
                        <button
                            type="button"
                            className="sr-btn-secondary"
                            onClick={onClose}
                            aria-label="Fermer l'espace documents"
                            style={{ padding: '0 10px' }}
                        >
                            <X size={14} aria-hidden="true" />
                            <span>Fermer</span>
                        </button>
                    </div>
                </header>

                {/* Contenu défilant */}
                <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain' }}>
                    <main style={{ ...s.main, padding: isMobile ? '20px 16px 40px' : '28px clamp(16px, 3vw, 28px) 48px' }}>
                        {/* Titre de page + action principale */}
                        <div style={s.pageHead}>
                            <div style={s.pageHeadText}>
                                <span className="font-mono" style={s.eyebrow}>Espace de travail</span>
                                <h1 style={s.pageTitle}>Raids &amp; Carnets</h1>
                                <p style={s.pageSubtitle}>
                                    {getGreeting(user?.username || '')} — retrouvez vos documents cloud et les carnets partagés.
                                </p>
                            </div>

                            <button
                                type="button"
                                className="sr-btn-primary sr-pressable"
                                onClick={handleNewDocument}
                                style={{ height: '32px', padding: '0 14px', fontSize: '12px' }}
                            >
                                <Plus size={14} aria-hidden="true" />
                                <span>Nouveau projet</span>
                            </button>
                        </div>

                        {/* Onglets + recherche */}
                        <div style={s.toolbar}>
                            <div className="sr-mkt-tabs-scroll" role="tablist" aria-label="Filtrer les documents" style={s.tabRow}>
                                {(['all', 'owned', 'shared'] as TabType[]).map(t => (
                                    <button
                                        key={t}
                                        type="button"
                                        role="tab"
                                        aria-selected={activeTab === t}
                                        className="sr-mkt-tab"
                                        onClick={() => setActiveTab(t)}
                                    >
                                        <span>{t === 'all' ? 'Tous' : t === 'owned' ? 'Mes projets' : 'Partagés'}</span>
                                        <span className="tabular-nums" style={s.tabCount}>{counts[t]}</span>
                                    </button>
                                ))}
                            </div>

                            <div className="sr-mkt-search" style={s.searchBox}>
                                <Search size={13} style={{ color: 'var(--text-dim)', flexShrink: 0 }} aria-hidden="true" />
                                <input
                                    type="text"
                                    aria-label="Rechercher un document"
                                    placeholder="Rechercher un document…"
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery('')}
                                        aria-label="Effacer la recherche"
                                        style={s.searchClear}
                                    >
                                        <span aria-hidden="true">✕</span>
                                    </button>
                                )}
                                <button
                                    type="button"
                                    style={s.searchRefresh}
                                    onClick={fetchProjects}
                                    title="Actualiser les documents"
                                    aria-label="Actualiser les documents"
                                    disabled={loading}
                                >
                                    <RefreshCw size={13} className={loading ? 'spin' : ''} aria-hidden="true" />
                                </button>
                            </div>
                        </div>

                        {/* Erreur */}
                        {error && (
                            <div role="alert" style={s.errorBox}>
                                <span>{error}</span>
                                <button type="button" aria-label="Fermer l'erreur" style={s.errorClose} onClick={() => setError(null)}>✕</button>
                            </div>
                        )}

                        {/* Chargement */}
                        {loading && (
                            <div role="status" style={s.loadingRow}>
                                <Loader2 size={18} className="spin" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
                                <span style={{ color: 'var(--text-dim)', fontSize: '13px' }}>Chargement des documents…</span>
                            </div>
                        )}

                        {/* Vide */}
                        {!loading && !error && filteredProjects.length === 0 && (
                            <div style={s.emptyPanel}>
                                <div style={s.emptyIcon}><FileText size={20} aria-hidden="true" /></div>
                                <div style={s.emptyTitle}>
                                    {searchQuery ? `Aucun résultat pour « ${searchQuery} »` : 'Aucun carnet de raid pour le moment'}
                                </div>
                                <p style={s.emptyHint}>
                                    {searchQuery
                                        ? 'Essayez un autre mot-clé ou réinitialisez la recherche.'
                                        : 'Créez votre premier itinéraire pour tracer votre parcours et générer le carnet.'}
                                </p>
                                {searchQuery ? (
                                    <button type="button" className="sr-btn-secondary" onClick={() => setSearchQuery('')}>
                                        Effacer la recherche
                                    </button>
                                ) : (
                                    <button type="button" className="sr-btn-primary" onClick={handleNewDocument}>
                                        <Plus size={13} aria-hidden="true" /> Nouveau projet
                                    </button>
                                )}
                            </div>
                        )}

                        {/* Grille de cartes */}
                        {!loading && !error && filteredProjects.length > 0 && (
                            <div className="sr-projects-grid" style={s.grid}>
                                {filteredProjects.map(p => (
                                    <DocumentCard
                                        key={p.id}
                                        project={p}
                                        active={cloudProjectId === p.id}
                                        copied={copiedId === p.id}
                                        onOpen={() => handleOpen(p)}
                                        onShare={() => setShareModalTarget({ id: p.id, title: p.title })}
                                        onCopyLink={(e) => handleCopyPermalink(p, e)}
                                        onDelete={(e) => handleDelete(p, e)}
                                    />
                                ))}
                            </div>
                        )}
                    </main>
                </div>
            </div>

            {/* Sous-modale : partage */}
            {shareModalTarget && (
                <ShareModal
                    projectId={shareModalTarget.id}
                    projectTitle={shareModalTarget.title}
                    onClose={() => setShareModalTarget(null)}
                />
            )}

            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
                @keyframes fadeIn { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:translateY(0); } }
                @media (hover: hover) {
                    .project-card:hover { border-color: var(--border-strong) !important; }
                    .proj-action-btn:hover { background: var(--bg-hover); color: var(--text-primary); }
                    .proj-action-btn--danger:hover { background: var(--semantic-danger-bg); color: var(--semantic-red); }
                }
            `}</style>
        </div>
    );
}

/* ── Carte document — identique à la carte Projet ─────────────────────── */
interface DocumentCardProps {
    project: CloudProjectSummary;
    active: boolean;
    copied: boolean;
    onOpen: () => void;
    onShare: () => void;
    onCopyLink: (e: React.MouseEvent) => void;
    onDelete: (e: React.MouseEvent) => void;
}

function DocumentCard({ project: p, active, copied, onOpen, onShare, onCopyLink, onDelete }: DocumentCardProps) {
    return (
        <article className="sr-card project-card" style={s.card} data-active={active || undefined}>
            <button
                type="button"
                onClick={onOpen}
                aria-label={`Ouvrir le document ${p.title}`}
                style={s.cardPreview}
            >
                <span style={s.previewGlow} aria-hidden="true" />
                <span style={s.previewSheet} aria-hidden="true">
                    <span style={s.previewSheetLine} />
                    <span style={{ ...s.previewSheetLine, width: '72%' }} />
                    <span style={{ ...s.previewSheetLine, width: '86%' }} />
                </span>
                <span style={s.previewBadge} aria-hidden="true">
                    <FileText size={13} />
                    <span className="font-mono">CARNET</span>
                </span>
                {active && (
                    <span style={s.openBadge}>Ouvert</span>
                )}
            </button>

            <div style={s.cardBody}>
                <div style={s.cardTop}>
                    <button type="button" onClick={onOpen} style={s.cardTitle} title={p.title}>
                        {p.title || 'Document sans titre'}
                    </button>
                    <div style={s.badgeRow}>
                        {p.is_public
                            ? <span style={{ ...s.badge, ...s.badgePublic }}><Globe size={9} aria-hidden="true" /> Public</span>
                            : <span style={{ ...s.badge, ...s.badgePrivate }}><Lock size={9} aria-hidden="true" /> Privé</span>
                        }
                        {p.role && p.role !== 'owner' && (
                            <span style={{ ...s.badge, ...s.badgeRole }}>
                                {p.role === 'editor' ? 'Éditeur' : <><Eye size={9} aria-hidden="true" /> Lecteur</>}
                            </span>
                        )}
                        {p.is_owner && (
                            <span style={{ ...s.badge, ...s.badgeOwner }}>Propriétaire</span>
                        )}
                    </div>
                </div>

                {!p.is_owner && p.owner_username && (
                    <p style={s.ownerLine}>
                        <User size={10} aria-hidden="true" />
                        {p.owner_username}
                    </p>
                )}

                <div style={s.cardFooter}>
                    <span className="tabular-nums" style={s.dateText}>
                        <Clock size={10} aria-hidden="true" />
                        {formatRelativeDate(p.updated_at)}
                    </span>

                    <div style={s.actionRow}>
                        <button
                            type="button"
                            className="proj-action-btn"
                            style={s.actionBtn}
                            title="Partager le document"
                            aria-label={`Partager ${p.title}`}
                            onClick={(e) => { e.stopPropagation(); onShare(); }}
                        >
                            <Share2 size={12} aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            className="proj-action-btn"
                            style={s.actionBtn}
                            title={copied ? 'Lien copié' : 'Copier le lien du document'}
                            aria-label={copied ? 'Lien copié' : `Copier le lien de ${p.title}`}
                            onClick={onCopyLink}
                        >
                            {copied
                                ? <Check size={12} aria-hidden="true" style={{ color: 'var(--semantic-green)' }} />
                                : <Link size={12} aria-hidden="true" />}
                        </button>
                        {p.is_owner && (
                            <button
                                type="button"
                                className="proj-action-btn proj-action-btn--danger"
                                style={{ ...s.actionBtn, color: 'var(--semantic-red)' }}
                                title="Supprimer le document"
                                aria-label={`Supprimer ${p.title}`}
                                onClick={onDelete}
                            >
                                <Trash2 size={12} aria-hidden="true" />
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </article>
    );
}

/* ── Styles — mêmes tokens et proportions que ProjectsHomePage ────────── */
const s: Record<string, React.CSSProperties> = {
    topBar: {
        height: '52px',
        flexShrink: 0,
        borderBottom: '1px solid var(--border-subtle)',
        background: 'var(--bg-dark)',
        padding: '0 clamp(14px, 2.5vw, 22px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
    },
    brandGroup: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        minWidth: 0,
    },
    brandName: {
        fontSize: '13.5px',
        fontWeight: 650,
        color: 'var(--text-primary)',
        letterSpacing: '-0.02em',
        whiteSpace: 'nowrap',
    },
    versionChip: {
        fontSize: '10.5px',
        fontWeight: 500,
        color: 'var(--text-dim)',
        padding: '1px 6px',
        borderRadius: '6px',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        whiteSpace: 'nowrap',
    },
    headerDivider: {
        width: '1px',
        height: '16px',
        background: 'var(--border-subtle)',
        margin: '0 2px',
        flexShrink: 0,
    },
    headerEyebrow: {
        fontSize: '11.5px',
        color: 'var(--text-dim)',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
    },
    headerActions: {
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        flexShrink: 0,
    },
    main: {
        maxWidth: '1120px',
        width: '100%',
        margin: '0 auto',
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
    },
    pageHead: {
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px',
    },
    pageHeadText: {
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        minWidth: 0,
    },
    eyebrow: {
        fontSize: '10.5px',
        fontWeight: 600,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: 'var(--text-dim)',
    },
    pageTitle: {
        margin: 0,
        fontSize: 'clamp(20px, 2.5vw, 24px)',
        fontWeight: 700,
        color: 'var(--text-primary)',
        letterSpacing: '-0.02em',
        lineHeight: 1.15,
    },
    pageSubtitle: {
        margin: 0,
        fontSize: '12.5px',
        color: 'var(--text-dim)',
        lineHeight: 1.45,
    },
    toolbar: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '10px',
        paddingBottom: '12px',
        borderBottom: '1px solid var(--border-subtle)',
    },
    tabRow: {
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        flexWrap: 'wrap',
    },
    tabCount: {
        fontSize: '10px',
        fontWeight: 700,
        color: 'var(--text-dim)',
        fontFamily: 'var(--font-mono)',
        fontVariantNumeric: 'tabular-nums',
        padding: '0 2px',
        opacity: 0.85,
    },
    searchBox: {
        flex: '0 1 280px',
        minWidth: '180px',
        height: '30px',
        paddingRight: '5px',
    },
    searchClear: {
        background: 'transparent',
        border: 'none',
        color: 'var(--text-dim)',
        cursor: 'pointer',
        padding: '2px',
        display: 'inline-flex',
        alignItems: 'center',
        flexShrink: 0,
        fontSize: '11px',
    },
    searchRefresh: {
        background: 'transparent',
        border: 'none',
        borderLeft: '1px solid var(--border-subtle)',
        color: 'var(--text-dim)',
        cursor: 'pointer',
        padding: '0 6px',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        flexShrink: 0,
    },
    errorBox: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'var(--semantic-danger-bg)',
        border: '1px solid rgba(239,68,68,0.22)',
        borderRadius: '10px',
        padding: '10px 14px',
        color: 'var(--semantic-red)',
        fontSize: '12.5px',
    },
    errorClose: {
        background: 'none',
        border: 'none',
        color: 'inherit',
        cursor: 'pointer',
        fontSize: '13px',
        padding: '0 4px',
    },
    loadingRow: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        padding: '48px 0',
    },
    emptyPanel: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: '8px',
        padding: '28px 24px',
        borderRadius: '12px',
        border: '1px dashed var(--border-strong)',
        background: 'var(--bg-dark)',
    },
    emptyIcon: {
        width: '36px',
        height: '36px',
        borderRadius: '10px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        color: 'var(--text-dim)',
    },
    emptyTitle: {
        fontSize: '14px',
        fontWeight: 650,
        color: 'var(--text-primary)',
    },
    emptyHint: {
        margin: 0,
        fontSize: '12.5px',
        color: 'var(--text-dim)',
        maxWidth: '440px',
        lineHeight: 1.5,
    },
    grid: {
        gridAutoRows: 'max-content',
        animation: 'fadeIn 0.2s ease',
    },
    card: {
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '12px',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        transition: 'border-color 120ms ease, background-color 120ms ease',
    },
    cardPreview: {
        position: 'relative',
        height: '108px',
        width: '100%',
        padding: 0,
        border: 'none',
        borderBottom: '1px solid var(--border-subtle)',
        background: 'var(--bg-dark)',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    previewGlow: {
        position: 'absolute',
        inset: 0,
        background: 'radial-gradient(120% 90% at 50% 0%, var(--surface-tint) 0%, transparent 70%)',
        pointerEvents: 'none',
    },
    previewSheet: {
        position: 'relative',
        width: '86px',
        height: '64px',
        borderRadius: '5px',
        background: 'var(--bg-elevated)',
        border: '1px solid var(--border-subtle)',
        boxShadow: '0 6px 16px rgba(0,0,0,0.28)',
        padding: '12px 10px',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        transform: 'rotate(-1.5deg)',
    },
    previewSheetLine: {
        display: 'block',
        height: '3px',
        width: '100%',
        borderRadius: '2px',
        background: 'var(--border-strong)',
        opacity: 0.75,
    },
    previewBadge: {
        position: 'absolute',
        left: '10px',
        top: '9px',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        fontSize: '9px',
        fontWeight: 600,
        letterSpacing: '0.06em',
        color: 'var(--text-dim)',
        textTransform: 'uppercase',
    },
    openBadge: {
        position: 'absolute',
        right: '10px',
        top: '9px',
        fontSize: '9px',
        fontWeight: 700,
        letterSpacing: '0.05em',
        textTransform: 'uppercase',
        color: 'var(--accent-primary)',
        background: 'rgba(171,241,186,0.12)',
        border: '1px solid rgba(171,241,186,0.28)',
        borderRadius: '5px',
        padding: '2px 6px',
    },
    cardBody: {
        padding: '12px 14px 13px',
        display: 'flex',
        flexDirection: 'column',
        gap: '7px',
        flex: 1,
    },
    cardTop: {
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        minWidth: 0,
    },
    cardTitle: {
        background: 'transparent',
        border: 'none',
        padding: 0,
        textAlign: 'start',
        cursor: 'pointer',
        fontFamily: 'inherit',
        width: '100%',
        fontSize: '14px',
        fontWeight: 650,
        letterSpacing: '-0.015em',
        color: 'var(--text-primary)',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
    },
    badgeRow: {
        display: 'flex',
        gap: '4px',
        flexWrap: 'wrap',
    },
    badge: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '3px',
        fontSize: '9.5px',
        fontWeight: 600,
        borderRadius: '5px',
        padding: '2px 6px',
        lineHeight: 1.2,
    },
    badgePublic: {
        background: 'rgba(171,241,186,0.12)',
        color: 'var(--mkt-ref-green)',
    },
    badgePrivate: {
        background: 'var(--bg-dark)',
        color: 'var(--text-dim)',
        border: '1px solid var(--border-subtle)',
    },
    badgeRole: {
        background: 'rgba(171, 241, 186, 0.12)',
        color: '#ABF1BA',
    },
    badgeOwner: {
        background: 'rgba(245,158,11,0.10)',
        color: '#FCD34D',
    },
    ownerLine: {
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        fontSize: '11px',
        color: 'var(--text-dim)',
        margin: 0,
    },
    cardFooter: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 'auto',
        paddingTop: '4px',
        gap: '8px',
    },
    dateText: {
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        fontSize: '10.5px',
        color: 'var(--text-dim)',
        fontFamily: 'var(--font-mono)',
    },
    actionRow: {
        display: 'flex',
        gap: '2px',
    },
    actionBtn: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'transparent',
        border: 'none',
        color: 'var(--text-dim)',
        cursor: 'pointer',
        padding: '5px',
        borderRadius: '6px',
        fontSize: '12px',
        minWidth: '26px',
        height: '26px',
    },
};
