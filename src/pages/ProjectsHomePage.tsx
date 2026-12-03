/**
 * ProjectsHomePage.tsx — Page d'accueil des projets ScoutRaider.
 * Route: /projects (nécessite d'être connecté ou invité)
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { CloudAuthService, type CloudProjectSummary } from '../logic/CloudAuthService';
import { getDocumentUrl } from '../logic/documentLink';
import ShareModal from '../components/panels/ShareModal';
import FleurDeLysLogo from '../components/layout/FleurDeLysLogo';
import { version } from '../../package.json';
import {
    Search,
    Plus,
    LogOut,
    FolderOpen,
    RefreshCw,
    Share2,
    Copy,
    Trash2,
    Clock,
    User,
    Globe,
    Lock,
    ChevronDown,
    FileText,
    Loader2,
    Eye,
    Boxes,
    Code,
    Compass,
    BookmarkCheck,
    Download,
    Settings,
    Tag,
    Check,
    Sliders,
    Sparkles,
    Cloud,
    CloudUpload,
    ExternalLink
} from 'lucide-react';
import { ModuleManagementService, ManagedModule } from '../logic/ModuleManagementService';
import ModuleEditorModal from '../components/panels/ModuleEditorModal';
import ConfirmDialog from '../components/common/ConfirmDialog';

type TabFilter = 'all' | 'mine' | 'shared';

function getGreeting(username: string): string {
    const hour = new Date().getHours();
    const name = username || 'Scout';
    if (hour < 6) return `Bonne nuit, ${name} 🌙`;
    if (hour < 12) return `Bonjour, ${name} 👋`;
    if (hour < 18) return `Bon après-midi, ${name} 👋`;
    return `Bonsoir, ${name} 👋`;
}

function formatRelativeDate(dateStr: string): string {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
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

export default function ProjectsHomePage() {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, isGuest, isLoading, isAuthenticated, logout, newProject } = useAuth();

    const [projects, setProjects] = useState<CloudProjectSummary[]>([]);
    const [loadingProjects, setLoadingProjects] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [tab, setTab] = useState<TabFilter>('all');
    const [search, setSearch] = useState('');
    const [creating, setCreating] = useState(false);
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [shareTarget, setShareTarget] = useState<CloudProjectSummary | null>(null);
    const loadingRef = useRef(false);

    // ── Module Management State ──
    const [activeSection, setActiveSection] = useState<'projects' | 'modules'>('projects');
    const [moduleSearch, setModuleSearch] = useState('');
    const [moduleFilter, setModuleFilter] = useState<'all' | 'private' | 'public' | 'library' | 'crypto' | 'routing'>('all');
    const [modulesList, setModulesList] = useState<ManagedModule[]>(() => ModuleManagementService.getAllModules());
    const [moduleEditorOpen, setModuleEditorOpen] = useState(false);
    const [editingModuleId, setEditingModuleId] = useState<string | null>(null);

    const refreshModules = useCallback(() => {
        setModulesList(ModuleManagementService.getAllModules());
    }, []);

    const handleToggleModulePublic = (modId: string) => {
        ModuleManagementService.togglePublicStatus(modId);
        refreshModules();
    };

    const handleToggleModuleLibrary = (modId: string) => {
        ModuleManagementService.toggleLibraryActive(modId);
        refreshModules();
    };

    const [confirmState, setConfirmState] = useState<{
        title: string;
        message: string;
        confirmLabel: string;
        onConfirm: () => void;
    } | null>(null);

    const handleDeleteModule = (modId: string) => {
        const mod = modulesList.find(m => m.id === modId);
        setConfirmState({
            title: `Supprimer « ${mod?.name || modId} » ?`,
            message: 'Ce module personnalisé sera définitivement supprimé de votre espace local.',
            confirmLabel: 'Supprimer le module',
            onConfirm: () => {
                ModuleManagementService.deleteCustomModule(modId);
                refreshModules();
                setConfirmState(null);
            },
        });
    };

    const [s3Toast, setS3Toast] = useState<{ message: string; isError?: boolean } | null>(null);

    const handlePublishModuleS3 = async (modId: string) => {
        const mod = modulesList.find(m => m.id === modId);
        if (!mod) return;
        setS3Toast({ message: `Téléversement du module ${mod.name} vers Garage S3...` });
        const res = await ModuleManagementService.publishModuleToS3(mod);
        if (res.success) {
            setS3Toast({ message: `✓ Module ${mod.name} enregistré et publié sur S3 Garage (${res.s3_url})` });
            refreshModules();
        } else {
            setS3Toast({ message: `❌ Échec publication S3: ${res.error}`, isError: true });
        }
        setTimeout(() => setS3Toast(null), 4000);
    };

    const filteredModules = useMemo(() => {
        return modulesList.filter(m => {
            if (moduleFilter === 'private' && m.is_public) return false;
            if (moduleFilter === 'public' && !m.is_public) return false;
            if (moduleFilter === 'library' && !ModuleManagementService.isInLibrary(m.id)) return false;
            if (moduleFilter === 'crypto' && m.resource_type !== 'crypto_module') return false;
            if (moduleFilter === 'routing' && m.resource_type !== 'routing_engine' && m.resource_type !== 'path_provider') return false;

            if (moduleSearch.trim()) {
                const q = moduleSearch.toLowerCase();
                const matchName = m.name.toLowerCase().includes(q);
                const matchId = m.id.toLowerCase().includes(q);
                const matchDesc = m.description.toLowerCase().includes(q);
                const matchCap = (m.data_capability || '').toLowerCase().includes(q);
                const matchTag = (m.tags || []).some(t => t.toLowerCase().includes(q));
                if (!matchName && !matchId && !matchDesc && !matchCap && !matchTag) return false;
            }
            return true;
        });
    }, [modulesList, moduleFilter, moduleSearch]);

    // Load projects from cloud — silently refreshes without showing spinner if already has data
    const loadProjects = useCallback(async (silent = false) => {
        if (isGuest || !isAuthenticated) return;
        if (loadingRef.current) return; // prevent concurrent fetches
        loadingRef.current = true;
        if (!silent) setLoadingProjects(true);
        setError(null);
        try {
            const list = await CloudAuthService.listProjects();
            setProjects(list);
        } catch (e: any) {
            setError(e.message || 'Impossible de charger les projets.');
        } finally {
            setLoadingProjects(false);
            loadingRef.current = false;
        }
    }, [isGuest, isAuthenticated]);

    // Initial load when auth resolves
    useEffect(() => {
        if (!isLoading) loadProjects();
    }, [isLoading, loadProjects]);

    // Refresh when window regains focus (user comes back from editor tab)
    useEffect(() => {
        const onFocus = () => { if (!isLoading && isAuthenticated && !isGuest) loadProjects(true); };
        window.addEventListener('focus', onFocus);
        return () => window.removeEventListener('focus', onFocus);
    }, [isLoading, isAuthenticated, isGuest, loadProjects]);

    // Refresh when page becomes visible (browser tab switch)
    useEffect(() => {
        const onVisible = () => {
            if (document.visibilityState === 'visible' && !isLoading && isAuthenticated && !isGuest) {
                loadProjects(true);
            }
        };
        document.addEventListener('visibilitychange', onVisible);
        return () => document.removeEventListener('visibilitychange', onVisible);
    }, [isLoading, isAuthenticated, isGuest, loadProjects]);

    // Refresh each time the user navigates back to /projects (location.key changes per visit)
    const prevLocationKey = useRef(location.key);
    useEffect(() => {
        if (location.key !== prevLocationKey.current) {
            prevLocationKey.current = location.key;
            if (!isLoading && isAuthenticated && !isGuest) loadProjects(true);
        }
    }, [location.key, isLoading, isAuthenticated, isGuest, loadProjects]);

    // Filter projects
    const filteredProjects = projects.filter(p => {
        const matchSearch = !search || p.title.toLowerCase().includes(search.toLowerCase());
        const matchTab =
            tab === 'all' ||
            (tab === 'mine' && p.is_owner) ||
            (tab === 'shared' && !p.is_owner);
        return matchSearch && matchTab;
    });

    const handleNewProject = () => {
        newProject();
        navigate('/d/new');
    };

    const handleOpen = (p: CloudProjectSummary) => {
        // Le lien fichier et le lien de partage sont identiques : UUID du projet.
        navigate(`/d/${p.id}`);
    };

    const handleCopyLink = (p: CloudProjectSummary) => {
        const url = getDocumentUrl(p.id);
        navigator.clipboard.writeText(url).then(() => {
            setCopiedId(p.id);
            setTimeout(() => setCopiedId(null), 2000);
        });
    };

    const handleDelete = (p: CloudProjectSummary) => {
        setConfirmState({
            title: `Supprimer « ${p.title} » ?`,
            message: 'Ce projet et son contenu cloud seront définitivement supprimés. Cette action est irréversible.',
            confirmLabel: 'Supprimer le projet',
            onConfirm: async () => {
                setConfirmState(null);
                try {
                    await CloudAuthService.deleteProject(p.id);
                    setProjects(prev => prev.filter(x => x.id !== p.id));
                } catch (e: any) {
                    setError(e.message);
                }
            },
        });
    };

    const handleLogout = () => {
        logout();
        navigate('/login', { replace: true });
    };

    const handleGuestLogin = () => navigate('/login');

    // ── Render ───────────────────────────────────────────────────────────
    return (
        <div style={s.page}>
            {/* Click-away for user menu */}
            {userMenuOpen && (
                <div style={s.overlay} onClick={() => setUserMenuOpen(false)} />
            )}

            {/* ── Top Navigation Bar (52px, aligné sur la Marketplace) ── */}
            <header style={s.topBar}>
                <div style={s.topBarInner}>
                <div style={s.brandGroup}>
                    <FleurDeLysLogo size={22} color="var(--text-primary)" />
                    <span style={s.brandName}>ScoutRaider</span>
                    <span className="tabular-nums font-mono" style={s.versionChip}>v{version}</span>
                    <span style={s.headerDivider} aria-hidden="true" />
                    <span className="font-mono" style={s.headerEyebrow}>Raids &amp; Carnets</span>
                </div>

                <div style={s.headerActions}>
                    <button
                        type="button"
                        className="sr-btn-neutral"
                        onClick={() => navigate('/marketplace')}
                        title="Ouvrir la Marketplace (cartes, modules, trames et thèmes)"
                    >
                        <Boxes size={13} aria-hidden="true" />
                        <span>Marketplace</span>
                    </button>

                    {isGuest ? (
                        <button type="button" className="sr-btn-secondary" onClick={handleGuestLogin}>
                            <User size={13} aria-hidden="true" />
                            <span>Connexion</span>
                        </button>
                    ) : (
                        <div style={{ position: 'relative' }}>
                            <button
                                type="button"
                                className="sr-btn-secondary"
                                onClick={() => setUserMenuOpen(o => !o)}
                                aria-expanded={userMenuOpen}
                                aria-haspopup="menu"
                                style={{ padding: '0 10px 0 6px' }}
                            >
                                <span style={s.avatarInitial}>{(user?.username || '?')[0].toUpperCase()}</span>
                                <span style={s.sessionUser}>{user?.username || ''}</span>
                                <ChevronDown size={12} color="var(--text-dim)" aria-hidden="true" />
                            </button>
                            {userMenuOpen && (
                                <div role="menu" style={s.userDropdown} onClick={e => e.stopPropagation()}>
                                    <button type="button" role="menuitem" style={s.dropdownItem} onClick={handleLogout}>
                                        <LogOut size={14} aria-hidden="true" /> Déconnexion
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
                </div>
            </header>

            {/* ── Main Workspace ── */}
            <main style={s.main}>
                {/* Workspace Title & Primary Action */}
                <div style={s.pageHead}>
                    <div style={s.pageHeadText}>
                        <span className="font-mono" style={s.eyebrow}>Espace de travail</span>
                        <h1 style={s.pageTitle}>Raids &amp; Carnets</h1>
                        <p style={s.pageSubtitle}>
                            {isGuest
                                ? 'Mode invité — connectez-vous pour synchroniser vos carnets dans le cloud.'
                                : getGreeting(user?.username || '')}
                        </p>
                    </div>

                    <button
                        type="button"
                        className="sr-btn-primary sr-pressable"
                        onClick={handleNewProject}
                        style={{ height: '32px', padding: '0 14px', fontSize: '12px' }}
                    >
                        <Plus size={14} aria-hidden="true" />
                        <span>Nouveau projet</span>
                    </button>
                </div>

                {/* Filter Tabs & Search Row */}
                <div style={s.toolbar}>
                    {!isGuest ? (
                        <div className="sr-mkt-tabs-scroll" role="tablist" aria-label="Filtrer les projets" style={s.tabRow}>
                            {(['all', 'mine', 'shared'] as TabFilter[]).map(t => (
                                <button
                                    key={t}
                                    type="button"
                                    role="tab"
                                    aria-selected={tab === t}
                                    className="sr-mkt-tab"
                                    onClick={() => setTab(t)}
                                >
                                    <span>{t === 'all' ? 'Tous' : t === 'mine' ? 'Mes projets' : 'Partagés'}</span>
                                    <span className="tabular-nums" style={s.tabCount}>
                                        {t === 'all'
                                            ? projects.length
                                            : t === 'mine'
                                            ? projects.filter(p => p.is_owner).length
                                            : projects.filter(p => !p.is_owner).length}
                                    </span>
                                </button>
                            ))}
                        </div>
                    ) : <div />}

                    <div className="sr-mkt-search" style={s.searchBox}>
                        <Search size={13} style={{ color: 'var(--text-dim)', flexShrink: 0 }} aria-hidden="true" />
                        <input
                            type="text"
                            aria-label="Rechercher un projet ou raid"
                            placeholder="Rechercher un projet…"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                        {search && (
                            <button
                                type="button"
                                onClick={() => setSearch('')}
                                aria-label="Effacer la recherche"
                                style={s.searchClear}
                            >
                                <span aria-hidden="true">✕</span>
                            </button>
                        )}
                        {!isGuest && (
                            <button
                                type="button"
                                style={s.searchRefresh}
                                onClick={() => loadProjects(false)}
                                title="Actualiser les projets"
                                aria-label="Actualiser les projets"
                                disabled={loadingProjects}
                            >
                                <RefreshCw size={13} className={loadingProjects ? 'spin' : ''} aria-hidden="true" />
                            </button>
                        )}
                    </div>
                </div>

                {/* Error */}
                {error && (
                    <div role="alert" style={s.errorBox}>
                        <span>{error}</span>
                        <button type="button" aria-label="Fermer l'erreur" style={s.errorClose} onClick={() => setError(null)}>✕</button>
                    </div>
                )}

                {/* Loading */}
                {loadingProjects && (
                    <div role="status" style={s.loadingRow}>
                        <Loader2 size={18} className="spin" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
                        <span style={{ color: 'var(--text-dim)', fontSize: '13px' }}>Chargement des projets…</span>
                    </div>
                )}

                {/* Guest state */}
                {isGuest && !loadingProjects && (
                    <div style={s.emptyPanel}>
                        <div style={s.emptyIcon}><FolderOpen size={20} aria-hidden="true" /></div>
                        <div style={s.emptyTitle}>
                            Espace cloud non connecté
                        </div>
                        <p style={s.emptyHint}>
                            Connectez-vous pour retrouver vos raids enregistrés ou créez un nouveau projet local dès maintenant.
                        </p>
                        <div style={s.emptyActions}>
                            <button type="button" className="sr-btn-primary" onClick={handleGuestLogin}>
                                <User size={13} aria-hidden="true" /> Se connecter
                            </button>
                            <button type="button" className="sr-btn-secondary" onClick={handleNewProject}>
                                <Plus size={13} aria-hidden="true" /> Créer en local
                            </button>
                        </div>
                    </div>
                )}

                {/* Empty state */}
                {!isGuest && !loadingProjects && filteredProjects.length === 0 && (
                    <div style={s.emptyPanel}>
                        <div style={s.emptyIcon}><FileText size={20} aria-hidden="true" /></div>
                        <div style={s.emptyTitle}>
                            {search ? `Aucun résultat pour « ${search} »` : 'Aucun carnet de raid pour le moment'}
                        </div>
                        <p style={s.emptyHint}>
                            {search
                                ? 'Essayez un autre mot-clé ou réinitialisez la recherche.'
                                : 'Créez votre premier itinéraire pour tracer votre parcours et générer le carnet.'}
                        </p>
                        {search ? (
                            <button type="button" className="sr-btn-secondary" onClick={() => setSearch('')}>
                                Effacer la recherche
                            </button>
                        ) : (
                            <button type="button" className="sr-btn-primary" onClick={handleNewProject}>
                                <Plus size={13} aria-hidden="true" /> Nouveau projet
                            </button>
                        )}
                    </div>
                )}

                {/* Project grid */}
                {!isGuest && !loadingProjects && filteredProjects.length > 0 && (
                    <div className="sr-projects-grid" style={s.grid}>
                        {filteredProjects.map(p => (
                            <ProjectCard
                                key={p.id}
                                project={p}
                                onOpen={() => handleOpen(p)}
                                onShare={() => setShareTarget(p)}
                                onCopyLink={() => handleCopyLink(p)}
                                onDelete={() => handleDelete(p)}
                                copied={copiedId === p.id}
                            />
                        ))}
                    </div>
                )}
                {/* Share Modal */}
                {shareTarget && (
                    <ShareModal
                        projectId={shareTarget.id}
                        projectTitle={shareTarget.title}
                        onClose={() => {
                            setShareTarget(null);
                            loadProjects(true);
                        }}
                    />
                )}

                {/* Module Editor Modal */}
                {moduleEditorOpen && (
                    <ModuleEditorModal
                        activeModuleId={editingModuleId}
                        onClose={() => setModuleEditorOpen(false)}
                        onSaved={() => {
                            refreshModules();
                            setModuleEditorOpen(false);
                        }}
                    />
                )}
                {/* Confirmation Dialog */}
                {confirmState && (
                    <ConfirmDialog
                        title={confirmState.title}
                        message={confirmState.message}
                        confirmLabel={confirmState.confirmLabel}
                        onConfirm={confirmState.onConfirm}
                        onCancel={() => setConfirmState(null)}
                    />
                )}
            </main>

            {/* CSS */}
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

/* ── ProjectCard ─────────────────────────────────────────────────────── */
interface CardProps {
    project: CloudProjectSummary;
    onOpen: () => void;
    onShare: () => void;
    onCopyLink: () => void;
    onDelete: () => void;
    copied: boolean;
}

function ProjectCard({ project: p, onOpen, onCopyLink, onDelete, copied }: CardProps) {
    return (
        <article className="sr-card project-card" style={s.card}>
            {/* Card preview + open action */}
            <button
                type="button"
                onClick={onOpen}
                aria-label={`Ouvrir le projet ${p.title}`}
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
            </button>

            {/* Card body */}
            <div style={s.cardBody}>
                <div style={s.cardTop}>
                    <button
                        type="button"
                        onClick={onOpen}
                        style={s.cardTitle}
                        title={p.title}
                    >
                        {p.title}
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
                            title={copied ? 'Lien copié' : 'Copier le lien de partage'}
                            aria-label={copied ? 'Lien copié' : `Copier le lien de ${p.title}`}
                            onClick={onCopyLink}
                        >
                            {copied ? <Check size={12} aria-hidden="true" style={{ color: 'var(--semantic-green)' }} /> : <Copy size={12} aria-hidden="true" />}
                        </button>
                        {p.is_owner && (
                            <button
                                type="button"
                                className="proj-action-btn proj-action-btn--danger"
                                style={{ ...s.actionBtn, ...s.deleteBtn }}
                                title="Supprimer le projet"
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

/* ── ManagedModuleCard (Hub v2 Standard) ─────────────────────────────────── */
interface ManagedModuleCardProps {
    module: ManagedModule;
    onEdit: () => void;
    onTogglePublic: () => void;
    onToggleLibrary: () => void;
    onExport: () => void;
    onPublishS3?: () => void;
    onDelete?: () => void;
}

function ManagedModuleCard({
    module: m,
    onEdit,
    onTogglePublic,
    onToggleLibrary,
    onExport,
    onPublishS3,
    onDelete,
}: ManagedModuleCardProps) {
    const inLib = ModuleManagementService.isInLibrary(m.id);
    const color = m.color || '#ABF1BA';

    return (
        <div
            className="project-card"
            style={{
                ...s.card,
                padding: '18px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: '200px',
                background: '#12131A',
                border: '1px solid #27272A',
                borderRadius: '14px',
                transition: 'all 0.15s ease'
            }}
        >
            <div>
                {/* Header: Icon, Name, Version, Public/Private badge */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{
                            width: '36px', height: '36px', borderRadius: '10px',
                            background: `${color}18`, border: `1px solid ${color}35`,
                            color: color, display: 'flex', alignItems: 'center', justifyContent: 'center',
                            flexShrink: 0
                        }}>
                            {m.resource_type === 'routing_engine' ? <Compass size={17} /> :
                             m.resource_type === 'path_provider' ? <FileText size={17} /> :
                             <Code size={17} />}
                        </div>
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <h3 style={{ margin: 0, fontSize: '13.5px', fontWeight: 700, color: '#f4f4f5' }}>{m.name}</h3>
                                <span style={{ fontSize: '10px', fontFamily: 'monospace', color: '#71717a' }}>v{m.version}</span>
                            </div>
                            <span style={{ fontSize: '11px', color: '#a1a1aa', fontFamily: 'monospace' }}>{m.id}</span>
                        </div>
                    </div>

                    {/* Toggle Public / Private */}
                    <button
                        onClick={(e) => { e.stopPropagation(); onTogglePublic(); }}
                        title={m.is_public ? 'Module Public (cliquer pour rendre privé)' : 'Module Privé (cliquer pour rendre public)'}
                        style={{
                            display: 'flex', alignItems: 'center', gap: '5px',
                            padding: '3px 8px', borderRadius: '6px', cursor: 'pointer',
                            fontSize: '11px', fontWeight: 600, border: 'none',
                            background: m.is_public ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                            color: m.is_public ? '#34d399' : '#fbbf24',
                            transition: 'all 0.15s ease'
                        }}
                    >
                        {m.is_public ? <Globe size={11} /> : <Lock size={11} />}
                        <span>{m.is_public ? 'Public' : 'Privé'}</span>
                    </button>
                </div>

                {/* Capability & Type Tags */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '12px 0 10px', alignItems: 'center' }}>
                    {m.data_capability && (
                        <span style={{
                            fontSize: '10.5px', fontWeight: 700, padding: '2px 8px', borderRadius: '6px',
                            background: 'rgba(255, 255, 255, 0.05)', color: '#ABF1BA',
                            border: '1px solid rgba(255, 255, 255, 0.08)'
                        }}>
                            {m.data_capability}
                        </span>
                    )}
                    <span style={{
                        fontSize: '10.5px', fontWeight: 600, padding: '2px 8px', borderRadius: '6px',
                        background: 'rgba(255, 255, 255, 0.03)', color: '#a1a1aa',
                        border: '1px solid rgba(255, 255, 255, 0.06)'
                    }}>
                        {m.resource_type}
                    </span>
                    {m.is_builtin && (
                        <span style={{
                            fontSize: '10.5px', fontWeight: 600, padding: '2px 8px', borderRadius: '6px',
                            background: 'rgba(16, 185, 129, 0.08)', color: '#6ee7b7'
                        }}>
                            Socle Standard
                        </span>
                    )}
                    {m.s3_url && (
                        <a
                            href={m.s3_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            title={`Télécharger le package S3: ${m.s3_url}`}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '4px',
                                fontSize: '10px', fontWeight: 600, padding: '2px 7px', borderRadius: '6px',
                                background: 'rgba(171, 241, 186, 0.1)', color: '#ABF1BA',
                                border: '1px solid rgba(171, 241, 186, 0.25)', textDecoration: 'none'
                            }}
                        >
                            <Cloud size={10} />
                            <span>S3 Garage</span>
                            <ExternalLink size={9} />
                        </a>
                    )}
                </div>

                {/* Description */}
                <p style={{
                    margin: '0', fontSize: '12px', color: '#9ca3af', lineHeight: 1.5,
                    display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                    overflow: 'hidden'
                }}>
                    {m.description}
                </p>
            </div>

            {/* Footer: Library status toggle + Action buttons */}
            <div style={{
                marginTop: '16px', paddingTop: '12px', borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px'
            }}>
                <button
                    onClick={(e) => { e.stopPropagation(); onToggleLibrary(); }}
                    title={inLib ? 'Actif dans votre carnet de route (cliquer pour désactiver)' : 'Désactivé (cliquer pour inclure)'}
                    style={{
                        display: 'flex', alignItems: 'center', gap: '6px',
                        padding: '5px 10px', borderRadius: '8px', cursor: 'pointer',
                        fontSize: '11px', fontWeight: 600,
                        background: inLib ? 'var(--accent-transparent)' : 'var(--bg-surface)',
                        border: inLib ? '1px solid var(--accent-default)' : '1px solid var(--border-subtle)',
                        color: inLib ? 'var(--accent-hover)' : 'var(--text-dim)'
                    }}
                >
                    <BookmarkCheck size={13} strokeWidth={inLib ? 2.5 : 1.8} />
                    <span>{inLib ? 'Dans la bibliothèque' : 'Inactif'}</span>
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                        onClick={(e) => { e.stopPropagation(); onExport(); }}
                        title="Exporter le manifeste JSON"
                        style={{
                            width: '30px', height: '30px', borderRadius: '7px', border: '1px solid #27272a',
                            background: '#18181b', color: '#a1a1aa', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}
                    >
                        <Download size={13} />
                    </button>
                    {onPublishS3 && (
                        <button
                            onClick={(e) => { e.stopPropagation(); onPublishS3(); }}
                            title={m.s3_url ? `Republier/Mettre à jour sur S3 Garage (${m.s3_url})` : 'Enregistrer et publier sur le bucket S3 Garage'}
                            style={{
                                width: '30px', height: '30px', borderRadius: '7px',
                                border: m.s3_url ? '1px solid rgba(171, 241, 186, 0.35)' : '1px solid #27272a',
                                background: m.s3_url ? 'rgba(171, 241, 186, 0.12)' : '#18181b',
                                color: m.s3_url ? '#ABF1BA' : '#a1a1aa',
                                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center'
                            }}
                        >
                            <CloudUpload size={13} />
                        </button>
                    )}
                    <button
                        onClick={(e) => { e.stopPropagation(); onEdit(); }}
                        title="Modifier et configurer"
                        style={{
                            display: 'flex', alignItems: 'center', gap: '5px',
                            padding: '5px 11px', borderRadius: '7px', border: '1px solid #3f3f46',
                            background: '#27272a', color: '#f4f4f5', cursor: 'pointer',
                            fontSize: '11.5px', fontWeight: 600
                        }}
                    >
                        <span>Gérer</span>
                    </button>
                    {onDelete && (
                        <button
                            onClick={(e) => { e.stopPropagation(); onDelete(); }}
                            title="Supprimer ce module personnalisé"
                            style={{
                                width: '30px', height: '30px', borderRadius: '7px', border: '1px solid rgba(239,68,68,0.3)',
                                background: 'rgba(239,68,68,0.1)', color: '#f87171', cursor: 'pointer',
                                display: 'flex', alignItems: 'center', justifyContent: 'center'
                            }}
                        >
                            <Trash2 size={13} />
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

/* ── Styles ───────────────────────────────────────────────────────────── */
const s: Record<string, React.CSSProperties> = {
    page: {
        minHeight: '100dvh',
        background: 'var(--bg-base)',
        color: 'var(--text-default)',
        fontFamily: 'var(--font-ui)',
        display: 'flex',
        flexDirection: 'column',
    },

    // ── Top bar (52px, alignée sur la Marketplace) ──
    topBar: {
        height: '52px',
        borderBottom: '1px solid var(--border-subtle)',
        background: 'var(--bg-dark)',
        position: 'sticky',
        top: 0,
        zIndex: 100,
        flexShrink: 0,
    },
    topBarInner: {
        width: '100%',
        maxWidth: '1120px',
        height: '100%',
        margin: '0 auto',
        padding: '0 clamp(16px, 3vw, 28px)',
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
    avatarInitial: {
        width: '20px',
        height: '20px',
        borderRadius: '50%',
        background: 'var(--bg-hover)',
        border: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--text-primary)',
        fontSize: '10.5px',
        fontWeight: 700,
        flexShrink: 0,
    },
    sessionUser: {
        maxWidth: '120px',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
    },
    userDropdown: {
        position: 'absolute',
        top: 'calc(100% + 6px)',
        right: 0,
        background: 'var(--bg-elevated)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '10px',
        boxShadow: 'var(--shadow-lg)',
        minWidth: '170px',
        padding: '4px 0',
        zIndex: 3500,
    },
    dropdownItem: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        width: '100%',
        padding: '8px 12px',
        background: 'transparent',
        border: 'none',
        color: 'var(--text-secondary)',
        fontSize: '12px',
        cursor: 'pointer',
        textAlign: 'start',
        fontFamily: 'inherit',
    },
    overlay: {
        position: 'fixed',
        inset: 0,
        zIndex: 99,
    },

    // ── Workspace ──
    main: {
        maxWidth: '1120px',
        width: '100%',
        margin: '0 auto',
        padding: '28px clamp(16px, 3vw, 28px) 64px',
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

    // ── Toolbar ──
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

    // ── Feedback ──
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

    // ── Empty / guest states ──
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
    emptyActions: {
        display: 'flex',
        gap: '8px',
        marginTop: '4px',
        flexWrap: 'wrap',
    },

    // ── Grid & cards ──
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
    deleteBtn: {
        color: 'var(--semantic-red)',
    },
};
