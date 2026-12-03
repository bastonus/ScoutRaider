/**
 * ProjectsHomePage.tsx — Page d'accueil des projets ScoutRaider.
 * Route: /projects (nécessite d'être connecté ou invité)
 */

import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { useAuth } from '../AuthContext';
import { useApp } from '../AppContext';
import { CloudAuthService, type CloudProjectSummary } from '../logic/CloudAuthService';
import { getDocumentUrl } from '../logic/documentLink';
import { cacheProjectPreview, extractProjectPreview, getCachedProjectPreview } from '../logic/projectPreview';
import ShareModal from '../components/panels/ShareModal';
import MarketplaceLogoIcon from '../components/marketplace/MarketplaceLogoIcon';
import SrdocFileIcon from '../components/layout/SrdocFileIcon';
import AppFooter from '../components/layout/AppFooter';
import AccountButton from '../components/layout/AccountButton';
import { version } from '../../package.json';
import {
    Search,
    Plus,
    LogOut,
    FolderOpen,
    RefreshCw,
    Share2,
    CopyPlus,
    Trash,
    Trash2,
    RotateCcw,
    User,
    Globe,
    Lock,
    FileText,
    Loader2,
    Eye,
    Boxes,
    LayoutGrid,
    List,
    Code,
    Compass,
    Route,
    BookmarkCheck,
    Download,
    Settings,
    Tag,
    Check,
    Sliders,
    Sparkles,
    ArrowRight,
    Cloud,
    CloudUpload,
    ExternalLink,
    KeyRound,
    Shield,
    ChevronDown,
    ChevronUp
} from 'lucide-react';
import { ModuleManagementService, ManagedModule } from '../logic/ModuleManagementService';
import { IMPLEMENTED_MODULES, type ImplementedModuleInfo } from '../logic/ModuleEngine';
import { presetsManager } from '../logic/PresetsManager';
import { themeManager } from '../logic/ThemeManager';
import { MODULE_HISTORY_CATALOG } from '../logic/moduleHistoryCatalog';
import { EncodedSpecimenPreview } from '../components/marketplace/CipherMarketplaceView';
import {
    MarketplaceThumbPreview,
    type RoutingPreviewData,
} from '../components/marketplace/MarketplaceResourcePreview';
import type { PresetData, ThemeData } from '../logic/types';
import { resolveThemePreviewUrl } from '../logic/themePreview';
import { useResolvedTheme } from '../components/ui/ContextMenuLibrary';
import ModuleEditorModal from '../components/panels/ModuleEditorModal';
import ConfirmDialog from '../components/common/ConfirmDialog';

type TabFilter = 'all' | 'mine' | 'shared';

const SAMPLE_MEASURE_PROJECT: CloudProjectSummary = {
    id: '__measure__',
    title: 'Document sans titre',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    is_owner: true,
    role: 'owner',
} as CloudProjectSummary;

function getGreeting(username: string): string {
    const hour = new Date().getHours();
    const name = username || 'Scout';
    if (hour < 6) return `Bonne nuit, ${name} 🌙`;
    if (hour < 12) return `Bonjour, ${name} 👋`;
    if (hour < 18) return `Bon après-midi, ${name} 👋`;
    return `Bonsoir, ${name} 👋`;
}

// ── Démarrage direct sur un code ─────────────────────────────────────────
type StarterInsert = {
    kind: 'cipher' | 'tool';
    moduleId: string;
    sampleText?: string;
    vigenereKey?: string;
};

const CODE_STARTERS: Array<{
    id: string;
    label: string;
    description: string;
    sample: string;
    vigenereKey?: string;
    icon: React.ReactNode;
}> = [
    {
        id: 'morse',
        label: 'Morse',
        description: 'Points, traits et espaces.',
        sample: 'RENDEZ-VOUS AU VIEUX MOULIN',
        icon: <Code size={18} aria-hidden="true" />,
    },
    {
        id: 'vigenere',
        label: 'Vigenère',
        description: 'Chiffrement à clé secrète.',
        sample: 'CHERCHER LA BALISE SOUS LE GRAND HETRE',
        vigenereKey: 'MOUSTACHE',
        icon: <KeyRound size={18} aria-hidden="true" />,
    },
    {
        id: 'polybe',
        label: 'Carré de Polybe',
        description: 'Coordonnées en grille.',
        sample: 'ALTITUDE 1420 BIVOUAC 04',
        icon: <LayoutGrid size={18} aria-hidden="true" />,
    },
    {
        id: 'templier',
        label: 'Templier',
        description: 'Alphabet des croix.',
        sample: 'FOI COURAGE',
        icon: <Shield size={18} aria-hidden="true" />,
    },
];

const ENIGMA_TEMPLATES: Array<{
    id: string;
    badge: string;
    title: string;
    description: string;
    inserts: StarterInsert[];
}> = [
    {
        id: 'jeu-de-piste',
        badge: 'Jeu de piste',
        title: 'Jeu de piste — 5 balises',
        description: 'Un parcours complet prêt à personnaliser, avec Morse, Polybe et Vigenère.',
        inserts: [
            {
                kind: 'tool',
                moduleId: 'texte_clair',
                sampleText: '# Jeu de piste — 5 balises\n\nRemplacez ce brief par les consignes de votre patrouille. Chaque balise est encodée ci-dessous : modifiez le texte clair pour régénérer le code.',
            },
            { kind: 'cipher', moduleId: 'morse', sampleText: 'PREMIERE BALISE SOUS LE GRAND HETRE' },
            { kind: 'cipher', moduleId: 'polybe', sampleText: 'DEUXIEME BALISE PRES DE LA FONTAINE' },
            { kind: 'cipher', moduleId: 'vigenere', sampleText: 'TROISIEME BALISE DANS LA TOUR', vigenereKey: 'MOUSTACHE' },
            { kind: 'cipher', moduleId: 'morse', sampleText: 'BALISE FINALE AU VIEUX PONT' },
        ],
    },
    {
        id: 'chasse-au-tresor',
        badge: 'Chasse au trésor',
        title: 'Chasse au trésor — 3 étapes',
        description: 'Un enchaînement court pour une veillée ou un après-midi.',
        inserts: [
            {
                kind: 'tool',
                moduleId: 'texte_clair',
                sampleText: '# Chasse au trésor — 3 étapes\n\nAdaptez les lieux et le trésor à votre terrain. Les indices se déchiffrent dans l’ordre.',
            },
            { kind: 'cipher', moduleId: 'templier', sampleText: 'LE TRESOR EST ENTERRE AU PIED DU CHENE' },
            { kind: 'cipher', moduleId: 'polybe', sampleText: 'CREUSER A TROIS PAS VERS LE NORD' },
            { kind: 'cipher', moduleId: 'morse', sampleText: 'SIGNAL LUMINEUX A MINUIT' },
        ],
    },
    {
        id: 'enigme-finale',
        badge: 'Énigme finale',
        title: 'Énigme finale — Vigenère & Morse',
        description: 'Deux codes à chaîner pour révéler le mot de passe final.',
        inserts: [
            {
                kind: 'tool',
                moduleId: 'texte_clair',
                sampleText: '# Énigme finale\n\nLe premier message donne le lieu, le second donne l’heure. Le mot de passe final se cache dans les deux réponses.',
            },
            { kind: 'cipher', moduleId: 'vigenere', sampleText: 'LE DERNIER INDICE EST DANS LA TOUR', vigenereKey: 'MOUSTACHE' },
            { kind: 'cipher', moduleId: 'morse', sampleText: 'RENDEZ-VOUS A LA NUIT TOMBEE' },
        ],
    },
];

// Les modèles sont présentés comme de vrais projets : même carte, même aperçu.
// L'aperçu est généré une fois à partir des blocs clairs, avant tout rendu.
const TEMPLATE_CARDS = ENIGMA_TEMPLATES.map((template) => {
    const previewText = template.inserts
        .map((insert) => insert.sampleText || '')
        .join(' ')
        .replace(/#+\s*/g, '')
        .replace(/[*_`]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 420);
    const project = {
        id: `template-${template.id}`,
        title: template.title,
        created_at: '',
        updated_at: '',
        is_owner: true,
        role: 'owner',
    } as CloudProjectSummary;
    return { template, project, previewText };
});


function parseServerDate(dateStr: string): Date {
    const value = (dateStr || '').trim();
    if (!value) return new Date();
    // Les dates SQLAlchemy sont souvent sérialisées en UTC sans suffixe Z.
    const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
    return new Date(hasZone ? value : `${value}Z`);
}

function formatRelativeDate(dateStr: string, nowMs = Date.now()): string {
    const date = parseServerDate(dateStr);
    const diffMs = Math.max(0, nowMs - date.getTime());
    const diffMin = Math.floor(diffMs / 60000);
    const diffH = Math.floor(diffMin / 60);
    const diffD = Math.floor(diffH / 24);

    if (diffMin < 1) return "À l'instant";
    if (diffMin < 60) return `Il y a ${diffMin} min`;
    if (diffH < 24) return `Il y a ${diffH} h`;
    if (diffD < 2) return 'Hier';
    if (diffD < 30) return `Il y a ${diffD} j`;
    if (diffD < 365) {
        const months = Math.max(1, Math.floor(diffD / 30));
        return `Il y a ${months} mois`;
    }
    const years = Math.max(1, Math.floor(diffD / 365));
    return `Il y a ${years} an${years > 1 ? 's' : ''}`;
}

function stripLeadingTitle(text: string, title: string): string {
    const clean = (text || '').trim();
    const docTitle = (title || '').trim();
    if (!clean || !docTitle) return clean;
    if (clean.toLowerCase().startsWith(docTitle.toLowerCase())) {
        return clean.slice(docTitle.length).replace(/^[\s—:-]+/, '').trim();
    }
    return clean;
}

export default function ProjectsHomePage() {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, isGuest, isLoading, isAuthenticated, logout, newProject, refreshUser } = useAuth();
    const { dispatch } = useApp();
    const resolvedTheme = useResolvedTheme();
    const isDark = resolvedTheme === 'dark';

    const [projects, setProjects] = useState<CloudProjectSummary[]>([]);
    const [previewTexts, setPreviewTexts] = useState<Record<string, string>>({});
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const selectionAnchorRef = useRef<string | null>(null);
    const [nowMs, setNowMs] = useState(() => Date.now());
    const [undoDelete, setUndoDelete] = useState<{ count: number; label: string } | null>(null);
    const pendingDeleteRef = useRef<{ items: CloudProjectSummary[]; timer: number } | null>(null);
    const [marketplaceReady, setMarketplaceReady] = useState(false);
    const [marketplaceConfigReady, setMarketplaceConfigReady] = useState(
        () => themeManager.isLoaded && presetsManager.isLoaded
    );
    const [gridCardHeight, setGridCardHeight] = useState(() => {
        try { return Number(localStorage.getItem('sr:project-card-height:grid')) || 0; } catch { return 0; }
    });
    const [listRowHeight, setListRowHeight] = useState(() => {
        try { return Number(localStorage.getItem('sr:project-card-height:list')) || 0; } catch { return 0; }
    });
    const projectGridRef = useRef<HTMLDivElement | null>(null);
    const hiddenMeasureRef = useRef<HTMLDivElement | null>(null);
    const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
        try { return localStorage.getItem('sr:projects-view') === 'list' ? 'list' : 'grid'; } catch { return 'grid'; }
    });
    const [suggestionsCollapsed, setSuggestionsCollapsed] = useState<boolean>(() => {
        try { return localStorage.getItem('sr:projects-suggestions-collapsed') === '1'; } catch { return false; }
    });
    const moduleById = useMemo(() => new Map(IMPLEMENTED_MODULES.map((m) => [m.id, m])), []);

    useEffect(() => {
        const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
        return () => window.clearInterval(timer);
    }, []);

    useEffect(() => {
        try { localStorage.setItem('sr:projects-view', viewMode); } catch { /* stockage indisponible */ }
    }, [viewMode]);

    useEffect(() => {
        try { localStorage.setItem('sr:projects-suggestions-collapsed', suggestionsCollapsed ? '1' : '0'); } catch { /* stockage indisponible */ }
    }, [suggestionsCollapsed]);
    const previewAccountKey = user?.id || user?.username || 'guest';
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


    // Aperçus .srdoc : cache par compte, régénéré automatiquement s'il manque.
    useEffect(() => {
        if (isGuest || projects.length === 0) return;
        let cancelled = false;
        const next: Record<string, string> = {};
        const missing: CloudProjectSummary[] = [];

        for (const project of projects) {
            const fromServer = project.preview_text?.trim();
            const cached = getCachedProjectPreview(previewAccountKey, project);
            if (fromServer) {
                next[project.id] = fromServer;
                cacheProjectPreview(previewAccountKey, project, fromServer);
            } else if (cached) {
                next[project.id] = cached;
            } else {
                missing.push(project);
            }
        }

        setPreviewTexts(next);
        if (missing.length === 0) return;

        const regenerate = async () => {
            let cursor = 0;
            const worker = async () => {
                while (!cancelled && cursor < missing.length) {
                    const project = missing[cursor++];
                    try {
                        const full = await CloudAuthService.getProject(project.id);
                        const text = extractProjectPreview(full.state);
                        if (!cancelled && text) {
                            cacheProjectPreview(previewAccountKey, project, text);
                            setPreviewTexts((prev) => ({ ...prev, [project.id]: text }));
                        }
                    } catch {
                        // Projet inaccessible (droits révoqués, hors ligne) : pas d'aperçu.
                    }
                }
            };
            await Promise.all([worker(), worker(), worker()]);
        };

        void regenerate();
        return () => { cancelled = true; };
    }, [projects, previewAccountKey, isGuest]);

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

    // Retour depuis le lien de vérification email
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        if (params.get('email_verified') !== '1') return;
        dispatch({ type: 'ADD_NOTIFICATION', message: 'Adresse email vérifiée.', notifType: 'success' });
        if (isAuthenticated) void refreshUser();
        navigate('/projects', { replace: true });
    }, [location.search, isAuthenticated, refreshUser, dispatch, navigate]);

    // Refresh each time the user navigates back to /projects (location.key changes per visit)
    const prevLocationKey = useRef(location.key);
    useEffect(() => {
        if (location.key !== prevLocationKey.current) {
            prevLocationKey.current = location.key;
            if (!isLoading && isAuthenticated && !isGuest) loadProjects(true);
        }
    }, [location.key, isLoading, isAuthenticated, isGuest, loadProjects]);

    // Charge la sélection Marketplace après les projets pour ne pas bloquer l'affichage.
    useEffect(() => {
        if (marketplaceReady || loadingProjects) return;
        const reveal = () => setMarketplaceReady(true);
        const idle = (window as any).requestIdleCallback;
        if (typeof idle === 'function') {
            const id = idle(reveal, { timeout: 1200 });
            return () => (window as any).cancelIdleCallback?.(id);
        }
        const id = window.setTimeout(reveal, 350);
        return () => window.clearTimeout(id);
    }, [marketplaceReady, loadingProjects]);

    // Wait for the async theme/preset catalogues so the theme mini-preview is
    // not skipped when the project list becomes ready first.
    useEffect(() => {
        if (marketplaceConfigReady) return;
        let cancelled = false;
        const check = () => {
            if (cancelled) return;
            if (themeManager.isLoaded && presetsManager.isLoaded) {
                setMarketplaceConfigReady(true);
                return;
            }
            window.setTimeout(check, 120);
        };
        check();
        return () => {
            cancelled = true;
        };
    }, [marketplaceConfigReady]);

    const marketplaceMiniItems = useMemo(() => {
        if (!marketplaceReady || !marketplaceConfigReady) return [];
        const items: Array<{
            id: string;
            title: string;
            author: string;
            category: string;
            preview?: string;
            icon: React.ReactNode;
            module?: ImplementedModuleInfo;
            theme?: ThemeData;
            routing?: RoutingPreviewData;
            preset?: PresetData;
            routeId?: string;
            action:
                | { kind: 'code'; moduleId: string; sampleText: string }
                | { kind: 'map'; layerId: string }
                | { kind: 'routing'; engineId: string }
                | { kind: 'preset'; presetId: string }
                | { kind: 'theme'; themeId: string };
        }> = [];

        const codes = IMPLEMENTED_MODULES.filter((m) =>
            ['morse', 'vigenere', 'polybe', 'drapeaux'].includes(m.id)
        ).slice(0, 2);
        for (const mod of codes) {
            items.push({
                id: `code-${mod.id}`,
                title: mod.label,
                author: 'ScoutRaider',
                category: 'Code',
                icon: <Code size={22} aria-hidden="true" />,
                module: mod,
                action: {
                    kind: 'code',
                    moduleId: mod.id,
                    sampleText: (MODULE_HISTORY_CATALOG as any)[mod.id]?.sampleClear || mod.label,
                },
            });
        }

        items.push({
            id: 'routing-brouter',
            title: 'BRouter Randonnée',
            author: 'OpenStreetMap',
            category: 'Routage',
            icon: <Route size={22} aria-hidden="true" />,
            routeId: 'routing_brouter',
            routing: {
                network: 'OpenStreetMap (GR / PR)',
                mode: 'Calcul pédestre sur graphe',
                formats: ['GPX', 'GeoJSON', 'KML'],
                features: [
                    'Évite les routes nationales et départementales passantes',
                    'Priorise les sentiers balisés GR, GRP et PR',
                    'Calcul du dénivelé positif et négatif intégré',
                ],
            },
            action: { kind: 'routing', engineId: 'routing_brouter' },
        });

        const preset = presetsManager.getAllPresets()[0];
        if (preset) {
            items.push({
                id: `trame-${preset.id}`,
                title: preset.name,
                author: 'ScoutRaider',
                category: 'Trame',
                icon: <Compass size={22} aria-hidden="true" />,
                preset,
                action: { kind: 'preset', presetId: preset.id },
            });
        }

        const themeId = themeManager.getThemeIds()[0];
        const theme = themeId ? themeManager.getTheme(themeId) : undefined;
        if (theme) {
            items.push({
                id: `theme-${themeId}`,
                title: theme.name || themeId,
                author: 'ScoutRaider',
                category: 'Thème',
                icon: <Sparkles size={22} aria-hidden="true" />,
                preview: resolveThemePreviewUrl(theme.preview_image),
                theme,
                action: { kind: 'theme', themeId: themeId },
            });
        }

        return items.slice(0, 7);
    }, [marketplaceReady, marketplaceConfigReady]);

    // Filter projects
    const filteredProjects = projects.filter(p => {
        const matchSearch = !search || p.title.toLowerCase().includes(search.toLowerCase());
        const matchTab =
            tab === 'all' ||
            (tab === 'mine' && p.is_owner) ||
            (tab === 'shared' && !p.is_owner);
        return matchSearch && matchTab;
    });

    // Mesure de référence quand aucun projet n'existe encore.
    useLayoutEffect(() => {
        const el = hiddenMeasureRef.current?.querySelector<HTMLElement>('.project-card');
        if (!el) return;
        const measure = () => {
            const height = Math.round(el.getBoundingClientRect().height);
            if (height <= 0) return;
            if (viewMode === 'grid') {
                setGridCardHeight((prev) => {
                    if (prev === height) return prev;
                    try { localStorage.setItem('sr:project-card-height:grid', String(height)); } catch {}
                    return height;
                });
            } else {
                setListRowHeight((prev) => {
                    if (prev === height) return prev;
                    try { localStorage.setItem('sr:project-card-height:list', String(height)); } catch {}
                    return height;
                });
            }
        };
        measure();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
        ro?.observe(el);
        window.addEventListener('resize', measure);
        return () => {
            ro?.disconnect();
            window.removeEventListener('resize', measure);
        };
    }, [viewMode, filteredProjects.length, loadingProjects]);


    // Mesure en direct de la hauteur réelle des cartes, réutilisée par la carte fantôme.
    useLayoutEffect(() => {
        const container = projectGridRef.current;
        if (!container) return;
        const cards = Array.from(container.querySelectorAll<HTMLElement>('.project-card:not(.sr-project-ghost)'));
        if (cards.length === 0) return;

        let frame = 0;
        const measure = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const first = cards[0];
                if (!first) return;
                const height = Math.round(first.getBoundingClientRect().height);
                if (height <= 0) return;
                if (viewMode === 'grid') {
                    setGridCardHeight((prev) => {
                        if (prev === height) return prev;
                        try { localStorage.setItem('sr:project-card-height:grid', String(height)); } catch {}
                        return height;
                    });
                } else {
                    setListRowHeight((prev) => {
                        if (prev === height) return prev;
                        try { localStorage.setItem('sr:project-card-height:list', String(height)); } catch {}
                        return height;
                    });
                }
            });
        };

        measure();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
        cards.forEach((card) => ro?.observe(card));
        window.addEventListener('resize', measure);
        return () => {
            cancelAnimationFrame(frame);
            ro?.disconnect();
            window.removeEventListener('resize', measure);
        };
    }, [filteredProjects, viewMode, loadingProjects]);


    const selectedOwnedCount = projects.filter((p) => selectedIds.has(p.id) && p.is_owner).length;

    // Ouvre un document neuf, en texte seul : la carte n'est ajoutée que si
    // l'utilisateur la demande. Les blocs de code sont insérés dès que
    // l'éditeur est monté.
    const openFreshDocument = useCallback((inserts: StarterInsert[] = [], title?: string) => {
        newProject();
        navigate('/d/new');
        window.setTimeout(() => {
            if (title) {
                dispatch({ type: 'SET_DOCUMENT_TITLE', title });
            }
            window.dispatchEvent(new CustomEvent('scoutraider:set-view-mode', { detail: { mode: 'text' } }));
        }, 260);
        inserts.forEach((detail, index) => {
            window.setTimeout(() => {
                window.dispatchEvent(new CustomEvent('scoutraider:insert-carnet-block', { detail }));
            }, 460 + index * 260);
        });
    }, [newProject, navigate, dispatch]);

    const handleNewProject = () => openFreshDocument();

    const startWithCode = (starter: typeof CODE_STARTERS[number]) => {
        openFreshDocument(
            [{
                kind: 'cipher',
                moduleId: starter.id,
                sampleText: starter.sample,
                vigenereKey: starter.vigenereKey,
            }],
            `Énigme ${starter.label}`,
        );
    };

    const startWithTemplate = (template: typeof ENIGMA_TEMPLATES[number]) => {
        openFreshDocument(template.inserts, template.title);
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

    const commitPendingDelete = useCallback(async () => {
        const pending = pendingDeleteRef.current;
        if (!pending) return;
        pendingDeleteRef.current = null;
        window.clearTimeout(pending.timer);
        setUndoDelete(null);
        try {
            await Promise.all(pending.items.map((p) => CloudAuthService.deleteProject(p.id)));
        } catch (e: any) {
            setError(e.message);
            setProjects((prev) => {
                const existing = new Set(prev.map((p) => p.id));
                return [...pending.items.filter((p) => !existing.has(p.id)), ...prev]
                    .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
            });
        }
    }, []);

    const queueDelete = useCallback((items: CloudProjectSummary[]) => {
        const owned = items.filter((p) => p.is_owner);
        if (owned.length === 0) return;

        if (pendingDeleteRef.current) {
            void commitPendingDelete();
        }

        const ids = new Set(owned.map((p) => p.id));
        setProjects((prev) => prev.filter((p) => !ids.has(p.id)));
        setSelectedIds((prev) => new Set([...prev].filter((id) => !ids.has(id))));
        setUndoDelete({
            count: owned.length,
            label: owned.length === 1 ? owned[0].title : `${owned.length} projets`,
        });

        const timer = window.setTimeout(() => { void commitPendingDelete(); }, 5000);
        pendingDeleteRef.current = { items: owned, timer };
    }, [commitPendingDelete]);

    const undoLastDelete = () => {
        const pending = pendingDeleteRef.current;
        if (!pending) return;
        pendingDeleteRef.current = null;
        window.clearTimeout(pending.timer);
        setUndoDelete(null);
        setProjects((prev) => {
            const existing = new Set(prev.map((p) => p.id));
            return [...pending.items.filter((p) => !existing.has(p.id)), ...prev]
                .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
        });
    };

    const handleDelete = (p: CloudProjectSummary) => {
        queueDelete([p]);
    };

    const handleCardSelect = (e: React.MouseEvent, project: CloudProjectSummary) => {
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            setSelectedIds((prev) => {
                const next = new Set(prev);
                if (next.has(project.id)) next.delete(project.id);
                else next.add(project.id);
                return next;
            });
            selectionAnchorRef.current = project.id;
            return;
        }
        if (e.shiftKey && selectionAnchorRef.current) {
            e.preventDefault();
            const ids = filteredProjects.map((p) => p.id);
            const from = ids.indexOf(selectionAnchorRef.current);
            const to = ids.indexOf(project.id);
            if (from !== -1 && to !== -1) {
                const [start, end] = from < to ? [from, to] : [to, from];
                setSelectedIds((prev) => new Set([...prev, ...ids.slice(start, end + 1)]));
            }
            return;
        }
        setSelectedIds(new Set());
        selectionAnchorRef.current = project.id;
        handleOpen(project);
    };

    const toggleProjectSelection = (id: string) => {
        selectionAnchorRef.current = id;
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const openMarketplaceItem = (item: (typeof marketplaceMiniItems)[number]) => {
        const action = item.action;
        if (action.kind === 'code') {
            dispatch({
                type: 'SET_MARKETPLACE_NAV',
                patch: { activeCategory: 'code', selectedCodeId: action.moduleId, selectedResourceKey: null },
            });
        } else if (action.kind === 'map') {
            dispatch({
                type: 'SET_MARKETPLACE_NAV',
                patch: { activeCategory: 'maps', selectedCodeId: null, selectedResourceKey: `maps:${action.layerId}` },
            });
        } else if (action.kind === 'routing') {
            dispatch({
                type: 'SET_MARKETPLACE_NAV',
                patch: { activeCategory: 'routing', selectedCodeId: null, selectedResourceKey: `routing:${action.engineId}` },
            });
        } else if (action.kind === 'preset') {
            dispatch({
                type: 'SET_MARKETPLACE_NAV',
                patch: { activeCategory: 'orchestration', selectedCodeId: null, selectedResourceKey: `orchestration:${action.presetId}` },
            });
        } else {
            dispatch({
                type: 'SET_MARKETPLACE_NAV',
                patch: { activeCategory: 'theme', selectedCodeId: null, selectedResourceKey: `theme:${action.themeId}` },
            });
        }
        navigate('/marketplace');
    };

    const handleUseMarketplaceItem = (item: (typeof marketplaceMiniItems)[number]) => {
        newProject();
        const action = item.action;

        if (action.kind === 'map') {
            dispatch({ type: 'SET_IGN_LAYER', layer: action.layerId });
            dispatch({ type: 'ADD_NOTIFICATION', message: `Carte appliquée : ${item.title}`, notifType: 'info' });
        } else if (action.kind === 'routing') {
            localStorage.setItem('scoutraider_active_routing_engine', action.engineId);
            dispatch({ type: 'ADD_NOTIFICATION', message: `Routage appliqué : ${item.title}`, notifType: 'info' });
        } else if (action.kind === 'preset') {
            dispatch({ type: 'SET_PRESET', presetId: action.presetId });
            dispatch({ type: 'ADD_NOTIFICATION', message: `Trame appliquée : ${item.title}`, notifType: 'info' });
        } else if (action.kind === 'theme') {
            dispatch({ type: 'SET_THEME', themeId: action.themeId });
            dispatch({ type: 'ADD_NOTIFICATION', message: `Thème appliqué : ${item.title}`, notifType: 'info' });
        }

        navigate('/d/new');

        if (action.kind === 'code') {
            window.setTimeout(() => {
                window.dispatchEvent(new CustomEvent('scoutraider:insert-carnet-block', {
                    detail: {
                        kind: 'cipher',
                        moduleId: action.moduleId,
                        sampleText: action.sampleText,
                        vigenereKey: action.moduleId === 'vigenere' ? 'MOUSTACHE' : undefined,
                    },
                }));
            }, 350);
        }
    };

    const handleDeleteSelection = () => {
        const owned = projects.filter((p) => selectedIds.has(p.id) && p.is_owner);
        if (owned.length === 0) return;
        queueDelete(owned);
        setSelectedIds(new Set());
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
            <header className="sr-home-topbar" style={s.topBar}>
                <div className="sr-home-topbar-inner" style={s.topBarInner}>
                <div className="sr-home-brand" style={s.brandGroup}>
                    <MarketplaceLogoIcon size={20} />
                    <span className="sr-home-brand-name" style={s.brandName}>ScoutRaider</span>
                    <span className="sr-home-version tabular-nums font-mono" style={s.versionChip}>v{version}</span>
                </div>

                <div className="sr-home-header-actions" style={s.headerActions}>
                    <button
                        type="button"
                        className="sr-btn-neutral sr-home-marketplace-btn"
                        onClick={() => navigate('/marketplace')}
                        title="Ouvrir la Marketplace (cartes, modules, trames et thèmes)"
                        aria-label="Ouvrir la Marketplace"
                        style={{ height: '30px' }}
                    >
                        <Boxes size={13} aria-hidden="true" />
                        <span className="sr-home-marketplace-label">Marketplace</span>
                    </button>

                    <AccountButton />
                </div>
                </div>
            </header>

            {/* ── Main Workspace ── */}
            <main className="sr-home-main" style={s.main}>
                {/* Workspace Title & Primary Action */}
                <div className="sr-home-pagehead" style={s.pageHead}>
                    <div style={s.pageHeadText}>
                        <h1 className="sr-home-title" style={s.pageTitle}>
                            {isGuest ? 'Bienvenue en mode invité' : getGreeting(user?.username || '')}
                        </h1>
                        <p style={s.pageSubtitle}>
                            {isGuest
                                ? 'Créez un code ou une énigme tout de suite, sans compte. La carte est optionnelle.'
                                : 'Créez un code, une énigme ou un carnet de raid. La carte est optionnelle.'}
                        </p>
                    </div>

                    <div className="sr-home-pagehead-actions" style={s.pageHeadActions}>
                        <button
                            type="button"
                            className="sr-btn-ghost"
                            onClick={() => setSuggestionsCollapsed((v) => !v)}
                            aria-expanded={!suggestionsCollapsed}
                            aria-controls="sr-projects-suggestions"
                            title={suggestionsCollapsed ? 'Afficher les suggestions de codes et de modèles' : 'Masquer les suggestions pour ne garder que les projets'}
                            style={{ height: '30px', padding: '0 8px', fontSize: '11.5px', gap: '5px' }}
                        >
                            {suggestionsCollapsed ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronUp size={14} aria-hidden="true" />}
                            <span>{suggestionsCollapsed ? 'Afficher les suggestions' : 'Masquer les suggestions'}</span>
                        </button>
                        {projects.length > 0 && (
                            <button
                                type="button"
                                className="sr-btn-primary sr-pressable"
                                onClick={handleNewProject}
                                style={{ height: '32px', padding: '0 14px', fontSize: '12px' }}
                            >
                                <Plus size={14} aria-hidden="true" />
                                <span>Nouveau document</span>
                            </button>
                        )}
                    </div>
                </div>

                {!suggestionsCollapsed && (
                <div id="sr-projects-suggestions" style={s.suggestions}>
                    {/* ── Créer un code : entrée principale du produit ── */}
                    <section className="sr-home-quickstart" style={s.quickStart} aria-label="Créer un code">
                        <div className="sr-home-section-head" style={s.quickStartHead}>
                            <div style={{ minWidth: 0 }}>
                                <h2 style={s.quickStartTitle}>Créer un code</h2>
                                <p style={s.quickStartSub}>
                                    Choisissez un code : il s'ouvre directement dans un document d'énigmes. Aucune carte requise.
                                </p>
                            </div>
                            <button
                                type="button"
                                className="sr-btn-ghost"
                                onClick={() => navigate('/marketplace')}
                                style={{ height: '28px', padding: '0 6px', flexShrink: 0 }}
                            >
                                Tous les codes <ArrowRight size={13} aria-hidden="true" />
                            </button>
                        </div>
                        <div className="sr-home-starter-grid" style={s.starterGrid}>
                            {CODE_STARTERS.map((starter) => {
                                const mod = moduleById.get(starter.id);
                                return (
                                    <button
                                        key={starter.id}
                                        type="button"
                                        className="sr-starter-card" style={s.starterCard}
                                        onClick={() => startWithCode(starter)}
                                        aria-label={`Créer un document avec un code ${starter.label}`}
                                    >
                                        {mod && (
                                            <span className="sr-starter-preview" style={s.starterPreview}>
                                                <EncodedSpecimenPreview
                                                    mod={mod}
                                                    sampleText={starter.sample}
                                                    isDark={isDark}
                                                    maxScale={0.9}
                                                />
                                            </span>
                                        )}
                                        <span style={s.starterMeta}>
                                            <span style={s.starterIcon}>{starter.icon}</span>
                                            <span style={s.starterLabel}>{starter.label}</span>
                                        </span>
                                        <span className="sr-starter-desc" style={s.starterDesc}>{starter.description}</span>
                                    </button>
                                );
                            })}
                            <button
                                type="button"
                                className="sr-starter-card sr-starter-card--blank" style={s.starterCard}
                                onClick={() => openFreshDocument()}
                                aria-label="Créer un document vierge"
                            >
                                <span className="sr-starter-preview sr-starter-preview--empty" style={s.starterPreviewEmpty}>
                                    <FileText size={20} aria-hidden="true" />
                                </span>
                                <span style={s.starterMeta}>
                                    <span style={s.starterIcon}><FileText size={18} aria-hidden="true" /></span>
                                    <span style={s.starterLabel}>Document vierge</span>
                                </span>
                                <span className="sr-starter-desc" style={s.starterDesc}>Écrire librement, sans carte.</span>
                            </button>
                        </div>
                    </section>

                    {/* ── Modèles d'énigmes prêts à l'emploi ── */}
                    <section className="sr-home-templates" style={s.templateSection} aria-label="Modèles d'énigmes">
                        <div className="sr-home-section-head" style={s.quickStartHead}>
                            <div style={{ minWidth: 0 }}>
                                <h2 style={s.quickStartTitle}>Partir d'un modèle</h2>
                                <p style={s.quickStartSub}>
                                    Des jeux de piste prêts à personnaliser, avec un aperçu généré à l'avance.
                                </p>
                            </div>
                        </div>
                        <div
                            className={`sr-home-templates-row ${viewMode === 'grid' ? 'sr-projects-grid' : 'sr-project-list'}`}
                            style={viewMode === 'list'
                                ? { ...s.list, ['--sr-list-height' as any]: `${Math.max(listRowHeight, 64)}px` }
                                : { ...s.grid, ['--sr-card-height' as any]: `${Math.max(gridCardHeight, 260)}px` }}
                        >
                            {TEMPLATE_CARDS.map(({ template, project, previewText }) => (
                                <ProjectCard
                                    key={template.id}
                                    project={project}
                                    onOpen={() => startWithTemplate(template)}
                                    onShare={() => {}}
                                    onCopyLink={() => {}}
                                    onDelete={() => {}}
                                    copied={false}
                                    previewText={previewText}
                                    selected={false}
                                    onSelect={() => startWithTemplate(template)}
                                    nowMs={nowMs}
                                    variant={viewMode}
                                    onToggleSelection={() => {}}
                                    mode="template"
                                    templateBadge={template.badge}
                                    onUseTemplate={() => startWithTemplate(template)}
                                />
                            ))}
                        </div>
                    </section>
                </div>
                )}

                {/* Filter Tabs & Search Row */}
                <div className="sr-home-toolbar" style={s.toolbar}>
                    {!isGuest ? (
                        <div className="sr-mkt-tabs-scroll sr-home-tabs" role="tablist" aria-label="Filtrer les projets" style={s.tabRow}>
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

                    <div className="sr-home-toolbar-right" style={s.toolbarRight}>
                    <div style={s.viewToggle} role="group" aria-label="Mode d'affichage des projets">
                        <button
                            type="button"
                            className={`sr-header-action${viewMode === 'grid' ? ' is-active' : ''}`}
                            aria-pressed={viewMode === 'grid'}
                            title="Vue grille"
                            aria-label="Vue grille"
                            onClick={() => setViewMode('grid')}
                            style={{ width: '26px', height: '26px', borderRadius: '6px' }}
                        >
                            <LayoutGrid size={14} aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            className={`sr-header-action${viewMode === 'list' ? ' is-active' : ''}`}
                            aria-pressed={viewMode === 'list'}
                            title="Vue en ligne"
                            aria-label="Vue en ligne"
                            onClick={() => setViewMode('list')}
                            style={{ width: '26px', height: '26px', borderRadius: '6px' }}
                        >
                            <List size={14} aria-hidden="true" />
                        </button>
                    </div>
                    <div className="sr-mkt-search sr-home-search" style={s.searchBox}>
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
                        <div style={s.emptyIcon}><Code size={20} aria-hidden="true" /></div>
                        <div style={s.emptyTitle}>
                            Aucun compte requis pour créer
                        </div>
                        <p style={s.emptyHint}>
                            {suggestionsCollapsed
                                ? "Partez d'un document vierge. Tout se sauvegarde en local et peut être exporté dans un fichier. Un compte sert seulement à retrouver vos documents en ligne et à les partager."
                                : "Choisissez un code ou un modèle ci-dessus, ou partez d'un document vierge. Tout se sauvegarde en local et peut être exporté dans un fichier. Un compte sert seulement à retrouver vos documents en ligne et à les partager."}
                        </p>
                        <div style={s.emptyActions}>
                            <button type="button" className="sr-btn-primary" onClick={handleNewProject}>
                                <Plus size={13} aria-hidden="true" /> Commencer sans compte
                            </button>
                            <button type="button" className="sr-btn-secondary" onClick={handleGuestLogin}>
                                <User size={13} aria-hidden="true" /> Créer un compte / Se connecter
                            </button>
                        </div>
                    </div>
                )}

                {/* Empty search state */}
                {!isGuest && !loadingProjects && filteredProjects.length === 0 && !!search && (
                    <div style={s.emptyPanel}>
                        <div style={s.emptyIcon}><SrdocFileIcon size={24} /></div>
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

                {!isGuest && !loadingProjects && !search && filteredProjects.length === 0 && (
                    <div
                        ref={hiddenMeasureRef}
                        aria-hidden="true"
                        style={{
                            position: 'absolute',
                            left: '-10000px',
                            top: 0,
                            width: viewMode === 'grid' ? '260px' : '100%',
                            visibility: 'hidden',
                            pointerEvents: 'none',
                        }}
                    >
                        <ProjectCard
                            project={SAMPLE_MEASURE_PROJECT}
                            onOpen={() => {}}
                            onShare={() => {}}
                            onCopyLink={() => {}}
                            onDelete={() => {}}
                            copied={false}
                            previewText="Aperçu de référence pour mesurer la hauteur d'une carte projet."
                            selected={false}
                            onSelect={() => {}}
                            nowMs={nowMs}
                            variant={viewMode}
                            onToggleSelection={() => {}}
                        />
                    </div>
                )}

                {/* Project grid */}
                {!isGuest && !loadingProjects && !search && (
                    <div
                        ref={projectGridRef}
                        className={`${viewMode === 'grid' ? 'sr-projects-grid' : 'sr-project-list'}${selectedIds.size > 0 ? ' project-selection-active' : ''}`}
                        style={viewMode === 'list'
                            ? { ...s.list, ['--sr-list-height' as any]: `${Math.max(listRowHeight, 64)}px` }
                            : { ...s.grid, ['--sr-card-height' as any]: `${Math.max(gridCardHeight, 260)}px` }}
                    >
                        {filteredProjects.length === 0 && (
                            tab === 'shared'
                                ? <SharedEmptyCard onGoMine={() => setTab('mine')} variant={viewMode} />
                                : <GhostProjectCard onCreate={handleNewProject} variant={viewMode} />
                        )}
                        {filteredProjects.map(p => (
                            <ProjectCard
                                key={p.id}
                                project={p}
                                onOpen={() => handleOpen(p)}
                                onShare={() => setShareTarget(p)}
                                onCopyLink={() => handleCopyLink(p)}
                                onDelete={() => handleDelete(p)}
                                copied={copiedId === p.id}
                                previewText={previewTexts[p.id] || p.preview_text || ''}
                                selected={selectedIds.has(p.id)}
                                onSelect={(e) => handleCardSelect(e, p)}
                                nowMs={nowMs}
                                variant={viewMode}
                                onToggleSelection={() => toggleProjectSelection(p.id)}
                            />
                        ))}
                    </div>
                )}

                {!loadingProjects && marketplaceMiniItems.length > 0 && (
                    <section style={s.mktSection} aria-label="Sélection Marketplace">
                        <div style={s.mktSectionHead}>
                            <div style={{ minWidth: 0 }}>
                                <div style={s.mktSectionTitle}>Marketplace</div>
                                <p style={s.mktSectionSub}>Codes, trames et thèmes à ajouter à vos documents.</p>
                            </div>
                            <button
                                type="button"
                                className="sr-btn-ghost"
                                onClick={() => navigate('/marketplace')}
                                style={{ height: '28px', padding: '0 6px', flexShrink: 0 }}
                            >
                                Tout voir <ArrowRight size={13} aria-hidden="true" />
                            </button>
                        </div>
                        <div style={s.mktRow}>
                            {marketplaceMiniItems.map((item) => (
                                <article
                                    key={item.id}
                                    style={s.mktCard}
                                    role="button"
                                    tabIndex={0}
                                    aria-label={`Ouvrir l'aperçu de ${item.title}`}
                                    onClick={() => openMarketplaceItem(item)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            openMarketplaceItem(item);
                                        }
                                    }}
                                >
                                    <div style={s.mktThumb}>
                                        {item.module ? (
                                            <div style={s.mktCodePreview}>
                                                <EncodedSpecimenPreview
                                                    mod={item.module}
                                                    sampleText={(MODULE_HISTORY_CATALOG as any)[item.module.id]?.sampleClear || item.title}
                                                    isDark={isDark}
                                                    maxScale={1.05}
                                                />
                                            </div>
                                        ) : item.preview || item.theme || item.preset ? (
                                            <MarketplaceThumbPreview
                                                previewImage={item.preview}
                                                theme={item.theme}
                                                routing={item.routing}
                                                preset={item.preset}
                                                routeId={item.routeId}
                                                description={item.title}
                                                name={item.title}
                                            />
                                        ) : (
                                            <span style={s.mktThumbIcon}>{item.icon}</span>
                                        )}
                                        <span style={s.mktCat}>{item.category}</span>
                                    </div>
                                    <div style={s.mktBody}>
                                        <div style={s.mktTitle} title={item.title}>{item.title}</div>
                                        <div style={s.mktAuthor}>{item.author}</div>
                                        <button
                                            type="button"
                                            className="sr-btn-secondary"
                                            onClick={(e) => { e.stopPropagation(); handleUseMarketplaceItem(item); }}
                                            style={{
                                                height: '27px',
                                                fontSize: '11px',
                                                padding: '0 10px',
                                                alignSelf: 'flex-start',
                                                background: 'rgba(171, 241, 186, 0.12)',
                                                color: 'var(--accent-default)',
                                                fontWeight: 600,
                                            }}
                                        >
                                            Utiliser
                                        </button>
                                    </div>
                                </article>
                            ))}
                        </div>
                    </section>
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

                {selectedIds.size > 0 && createPortal(
                    <div
                        role="status"
                        aria-live="polite"
                        style={{
                            ...s.selectionBar,
                            bottom: undoDelete ? '80px' : '24px',
                        }}
                    >
                        <span style={s.selectionCount}>
                            {selectedIds.size} élément{selectedIds.size > 1 ? 's' : ''} sélectionné{selectedIds.size > 1 ? 's' : ''}
                        </span>
                        <div style={s.selectionActions}>
                            <button type="button" className="sr-btn-secondary" onClick={() => setSelectedIds(new Set())}>
                                Annuler
                            </button>
                            {selectedOwnedCount > 0 ? (
                                <button type="button" className="sr-btn-danger" onClick={handleDeleteSelection}>
                                    <Trash size={14} aria-hidden="true" />
                                    Supprimer la sélection
                                </button>
                            ) : (
                                <span style={s.selectionReadOnly}>Lecture seule</span>
                            )}
                        </div>
                    </div>,
                    document.body,
                )}

                {undoDelete && createPortal(
                    <div
                        role="status"
                        style={{
                            position: 'fixed',
                            bottom: '24px',
                            left: '50%',
                            transform: 'translateX(-50%)',
                            zIndex: 9999,
                            background: 'var(--bg-elevated)',
                            border: '1px solid var(--border-strong)',
                            borderRadius: '12px',
                            boxShadow: 'var(--shadow-lg)',
                            padding: '8px 12px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            fontSize: '12.5px',
                            color: 'var(--text-primary)',
                        }}
                    >
                        <span>
                            {undoDelete.count === 1
                                ? `« ${undoDelete.label} » supprimé`
                                : `${undoDelete.count} projets supprimés`}
                        </span>
                        <button
                            type="button"
                            onClick={undoLastDelete}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '4px 10px',
                                borderRadius: '8px',
                                border: '1px solid var(--border-strong)',
                                background: 'rgba(255,255,255,0.06)',
                                color: 'var(--text-primary)',
                                fontWeight: 600,
                                fontSize: '12px',
                                cursor: 'pointer',
                            }}
                        >
                            <RotateCcw size={12} aria-hidden="true" />
                            Annuler
                        </button>
                    </div>,
                    document.body,
                )}
            </main>

            <AppFooter />

            {/* CSS */}
            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
                @keyframes fadeIn { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:translateY(0); } }

                /* Case à cocher de sélection : positionnée sur la carte, quel que soit
                   le périphérique. La règle était auparavant enfermée dans
                   @media (hover: hover), ce qui la laissait dans le flux sur mobile. */
                .project-card .project-select-checkbox {
                    position: absolute;
                    top: 10px;
                    right: 10px;
                    z-index: 5;
                    width: 18px;
                    height: 18px;
                    margin: 0;
                    cursor: pointer;
                    accent-color: var(--accent-default);
                    opacity: 0;
                    pointer-events: none;
                    transition: opacity 100ms ease;
                }
                .project-card .project-select-checkbox.project-select-checkbox--list {
                    position: absolute;
                    left: 12px;
                    top: 50%;
                    right: auto;
                    transform: translateY(-50%);
                }
                .project-card[data-selected="true"] .project-select-checkbox,
                .project-selection-active .project-select-checkbox {
                    opacity: 1;
                    pointer-events: auto;
                }

                @media (hover: hover) {
                    .sr-starter-card:hover { background: var(--bg-hover) !important; }
                    .project-card:hover { background: var(--bg-hover) !important; }
                    .proj-action-btn:hover { background: var(--bg-hover) !important; color: var(--text-primary) !important; }
                    .proj-action-btn--danger { color: var(--text-dim); }
                    .proj-action-btn--danger:hover { background: var(--semantic-danger-bg) !important; color: var(--semantic-red) !important; }
                    .project-card:hover .project-select-checkbox,
                    .project-card:focus-within .project-select-checkbox {
                        opacity: 1;
                        pointer-events: auto;
                    }
                    .project-card:hover .list-doc-icon {
                        opacity: 0;
                    }
                }

                /* Tactile / petits écrans : la case doit rester accessible sans survol. */
                @media (hover: none), (max-width: 767px) {
                    .project-card .project-select-checkbox {
                        opacity: 1;
                        pointer-events: auto;
                        width: 24px;
                        height: 24px;
                    }
                    .project-card .project-select-checkbox.project-select-checkbox--list {
                        left: 8px;
                        top: 15px;
                        transform: none;
                    }
                    .project-card .list-doc-icon {
                        opacity: 0;
                    }
                    .sr-project-list > .sr-project-row .sr-project-main {
                        padding-left: 22px !important;
                    }
                }

                .project-card[data-selected="true"] .list-doc-icon,
                .project-selection-active .list-doc-icon {
                    opacity: 0;
                }
            `}</style>
        </div>
    );
}

/* ── GhostProjectCard (état vide = emplacement de première carte) ─────── */
function GhostProjectCard({ onCreate, variant }: { onCreate: () => void; variant: 'grid' | 'list' }) {
    return (
        <button
            type="button"
            className={`sr-project-ghost${variant === 'list' ? ' sr-project-ghost--list' : ''}`}
            onClick={onCreate}
            aria-label="Créer un nouveau projet"
        >
            <span className="sr-project-ghost-plus"><Plus size={22} aria-hidden="true" /></span>
            <span className="sr-project-ghost-title">Nouveau projet</span>
            <span className="sr-project-ghost-hint">Créer un carnet, une carte ou une trame.</span>
        </button>
    );
}

/* ── SharedEmptyCard (onglet Partagés sans résultat) ─────────────────── */
function SharedEmptyCard({ onGoMine, variant }: { onGoMine: () => void; variant: 'grid' | 'list' }) {
    return (
        <div
            className={`sr-project-ghost sr-project-ghost--static${variant === 'list' ? ' sr-project-ghost--list' : ''}`}
        >
            <span className="sr-project-ghost-plus"><Share2 size={20} aria-hidden="true" /></span>
            <span className="sr-project-ghost-title">Aucun document partagé avec vous</span>
            <span className="sr-project-ghost-hint">
                Les documents partagés explicitement ou ouverts via un lien apparaîtront ici.
            </span>
            <button
                type="button"
                className="sr-btn-secondary"
                onClick={onGoMine}
                style={{
                    height: '28px',
                    marginTop: '4px',
                    background: 'var(--accent-transparent)',
                    color: 'var(--accent-default)',
                    fontWeight: 600,
                }}
            >
                Voir mes projets
            </button>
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
    previewText?: string;
    selected: boolean;
    onSelect: (e: React.MouseEvent) => void;
    nowMs: number;
    variant: 'grid' | 'list';
    onToggleSelection: () => void;
    /** Carte de modèle : même cadre et aperçu qu'un vrai projet, action « Utiliser ». */
    mode?: 'project' | 'template';
    templateBadge?: string;
    onUseTemplate?: () => void;
}

function ProjectCard({ project: p, onOpen, onCopyLink, onDelete, copied, previewText, selected, onSelect, nowMs, variant, onToggleSelection, mode = 'project', templateBadge, onUseTemplate }: CardProps) {
    const isTemplate = mode === 'template';
    const displayDate = isTemplate ? 'Modèle' : formatRelativeDate(p.updated_at, nowMs);
    const longPressTimerRef = useRef<number | null>(null);
    const longPressTriggeredRef = useRef(false);

    const clearLongPress = () => {
        if (longPressTimerRef.current !== null) {
            window.clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
        }
    };

    const handlePointerDown = (e: React.PointerEvent) => {
        if (isTemplate) return;
        const target = e.target as HTMLElement;
        if (target.closest('.proj-action-btn, .project-select-checkbox')) return;
        clearLongPress();
        longPressTriggeredRef.current = false;
        longPressTimerRef.current = window.setTimeout(() => {
            longPressTriggeredRef.current = true;
            if (!selected) onToggleSelection();
        }, 550);
    };

    const handleCardClick = (e: React.MouseEvent) => {
        if (longPressTriggeredRef.current) {
            longPressTriggeredRef.current = false;
            e.preventDefault();
            e.stopPropagation();
            return;
        }
        onSelect(e);
    };

    if (variant === 'list') {
        return (
            <article
                className={`sr-marketplace-card project-card sr-project-row${isTemplate ? ' sr-project-card--template' : ''}`}
                style={{ ...s.listRow, ...(selected ? { outline: '2px solid var(--accent-default)', outlineOffset: '-2px' } : null) }}
                aria-selected={selected}
                data-selected={selected ? 'true' : undefined}
                onPointerDown={handlePointerDown}
                onPointerUp={clearLongPress}
                onPointerLeave={clearLongPress}
                onPointerCancel={clearLongPress}
                onClick={(e) => {
                    if ((e.target as HTMLElement).closest('button, input')) return;
                    handleCardClick(e);
                }}
            >
                {!isTemplate && (
                <input
                    type="checkbox"
                    className="project-select-checkbox project-select-checkbox--list"
                    checked={selected}
                    onChange={onToggleSelection}
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    aria-label={`Sélectionner ${p.title}`}
                />
                )}

                <button type="button" onClick={handleCardClick} className="sr-project-main" style={s.listMain} title={p.title}>
                    <span className="list-doc-icon" style={{ display: 'inline-flex', flexShrink: 0 }}>
                        <SrdocFileIcon size={20} />
                    </span>
                    <span style={s.listTextCol}>
                        <span style={s.listTitle}>{p.title}</span>
                        {previewText && (
                            <span className="sr-project-excerpt" style={s.listExcerpt}>
                                {stripLeadingTitle(previewText, p.title).slice(0, 140)}
                            </span>
                        )}
                    </span>
                </button>

                <div className="sr-project-meta" style={s.listMeta}>
                    {isTemplate ? (
                        <>
                            <span style={s.listSlot}>
                                <span className="sr-template-badge" style={{ ...s.badge, ...s.badgeRole }}>{templateBadge || 'Modèle'}</span>
                            </span>
                            <span style={s.listSlot} />
                            <span className="sr-project-owner" style={s.listSlotOwner} />
                            <span className="sr-project-date tabular-nums" style={s.listDate}>Modèle</span>
                            <div className="sr-project-actions" style={s.listActions}>
                                <button
                                    type="button"
                                    className="proj-action-btn"
                                    style={{ ...s.actionBtn, color: 'var(--accent-default)' }}
                                    title="Utiliser ce modèle"
                                    aria-label={`Utiliser le modèle ${p.title}`}
                                    onClick={(e) => { e.stopPropagation(); onUseTemplate?.(); }}
                                >
                                    <Sparkles size={14} aria-hidden="true" />
                                    <span className="sr-project-action-label" style={s.actionLabel}>Utiliser</span>
                                </button>
                            </div>
                        </>
                    ) : (
                        <>
                            <span style={s.listSlot}>
                                {p.is_public && (
                                    <span style={s.listBadge}>
                                        <Globe size={9} aria-hidden="true" /> Public
                                    </span>
                                )}
                            </span>
                            <span style={s.listSlot}>
                                {p.role && p.role !== 'owner' && (
                                    <span style={{ ...s.badge, ...s.badgeRole }}>
                                        {p.role === 'editor' ? 'Éditeur' : <><Eye size={9} aria-hidden="true" /> Lecteur</>}
                                    </span>
                                )}
                            </span>
                            <span className="sr-project-owner" style={s.listSlotOwner}>
                                {!p.is_owner && p.owner_username && (
                                    <span style={s.listOwner}>
                                        <User size={10} aria-hidden="true" /> {p.owner_username}
                                    </span>
                                )}
                            </span>
                            <span className="sr-project-date tabular-nums" style={s.listDate}>{formatRelativeDate(p.updated_at, nowMs)}</span>
                            <div className="sr-project-actions" style={s.listActions}>
                                <button
                                    type="button"
                                    className="proj-action-btn"
                                    style={s.actionBtn}
                                    title={copied ? 'Lien copié' : 'Copier le lien de partage'}
                                    aria-label={copied ? 'Lien copié' : `Copier le lien de ${p.title}`}
                                    onClick={onCopyLink}
                                >
                                    {copied ? <Check size={14} aria-hidden="true" style={{ color: 'var(--semantic-green)' }} /> : <CopyPlus size={14} aria-hidden="true" />}
                                    <span className="sr-project-action-label" style={s.actionLabel}>{copied ? 'Copié' : 'Dupliquer'}</span>
                                </button>
                                {p.is_owner && (
                                    <button
                                        type="button"
                                        className="proj-action-btn proj-action-btn--danger"
                                        style={s.actionBtn}
                                        title="Supprimer le projet"
                                        aria-label={`Supprimer ${p.title}`}
                                        onClick={onDelete}
                                    >
                                        <Trash size={15} aria-hidden="true" />
                                    </button>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </article>
        );
    }

    return (
        <article
            className={`sr-marketplace-card project-card${isTemplate ? ' sr-project-card--template' : ''}`}
            style={{
                ...s.card,
                ...(selected ? { outline: '2px solid var(--accent-default)', outlineOffset: '-2px' } : null),
            }}
            aria-selected={selected}
            data-selected={selected ? 'true' : undefined}
            onPointerDown={handlePointerDown}
            onPointerUp={clearLongPress}
            onPointerLeave={clearLongPress}
            onPointerCancel={clearLongPress}
            onClick={(e) => {
                if ((e.target as HTMLElement).closest('button, input')) return;
                handleCardClick(e);
            }}
        >
            {!isTemplate && (
            <input
                type="checkbox"
                className="project-select-checkbox"
                checked={selected}
                onChange={onToggleSelection}
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label={`Sélectionner ${p.title}`}
            />
            )}
            {/* Card preview + open action */}
            <button
                type="button"
                onClick={handleCardClick}
                aria-label={isTemplate ? `Utiliser le modèle ${p.title}` : `Ouvrir le projet ${p.title}`}
                style={s.cardPreview}
            >
                {isTemplate ? (
                    templateBadge ? (
                        <span style={s.previewPrivacy} aria-hidden="true">
                            <Sparkles size={9} /> {templateBadge}
                        </span>
                    ) : null
                ) : p.is_public ? (
                    <span style={s.previewPrivacy} aria-hidden="true">
                        <Globe size={9} /> Public
                    </span>
                ) : null}
                {previewText ? (
                    <span style={s.previewText}>
                        {stripLeadingTitle(previewText, p.title)}
                    </span>
                ) : (
                    <span style={s.previewSkeleton} aria-hidden="true">
                        <span style={{ ...s.previewSkeletonLine, width: '92%' }} />
                        <span style={{ ...s.previewSkeletonLine, width: '84%' }} />
                        <span style={{ ...s.previewSkeletonLine, width: '68%' }} />
                    </span>
                )}
            </button>

            {/* Card body */}
            <div className={isTemplate ? 'sr-template-body' : undefined} style={s.cardBody}>
                <span className={isTemplate ? 'sr-template-logo' : undefined} style={s.cardBodyLogo}>
                    <SrdocFileIcon size={36} />
                </span>
                <span className={`tabular-nums${isTemplate ? ' sr-template-date' : ''}`} style={s.cardBodyDate}>
                    {displayDate}
                </span>
                <div style={s.cardBodyContent}>
                <div style={s.cardTop}>
                    <button
                        type="button"
                        onClick={handleCardClick}
                        style={s.cardTitle}
                        title={p.title}
                    >
                        {p.title}
                    </button>
                    <div style={s.badgeRow}>
                        {isTemplate ? (
                            templateBadge ? (
                                <span className="sr-template-badge" style={{ ...s.badge, ...s.badgeRole }}>{templateBadge}</span>
                            ) : null
                        ) : p.role && p.role !== 'owner' ? (
                            <span style={{ ...s.badge, ...s.badgeRole }}>
                                {p.role === 'editor' ? 'Éditeur' : <><Eye size={9} aria-hidden="true" /> Lecteur</>}
                            </span>
                        ) : null}
                    </div>
                </div>

                {!isTemplate && !p.is_owner && p.owner_username && (
                    <p style={s.ownerLine}>
                        <User size={10} aria-hidden="true" />
                        {p.owner_username}
                    </p>
                )}

                <div className={isTemplate ? 'sr-template-actions' : undefined} style={s.cardFooter}>
                    <div style={s.actionRow}>
                        {isTemplate ? (
                            <button
                                type="button"
                                className="proj-action-btn"
                                style={{ ...s.actionBtn, color: 'var(--accent-default)' }}
                                title="Utiliser ce modèle"
                                aria-label={`Utiliser le modèle ${p.title}`}
                                onClick={(e) => { e.stopPropagation(); onUseTemplate?.(); }}
                            >
                                <Sparkles size={14} aria-hidden="true" />
                                <span style={s.actionLabel}>Utiliser</span>
                            </button>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    className="proj-action-btn"
                                    style={s.actionBtn}
                                    title={copied ? 'Lien copié' : 'Copier le lien de partage'}
                                    aria-label={copied ? 'Lien copié' : `Copier le lien de ${p.title}`}
                                    onClick={onCopyLink}
                                >
                                    {copied ? <Check size={14} aria-hidden="true" style={{ color: 'var(--semantic-green)' }} /> : <CopyPlus size={14} aria-hidden="true" />}
                                    <span style={s.actionLabel}>{copied ? 'Copié' : 'Dupliquer'}</span>
                                </button>
                                {p.is_owner && (
                                    <button
                                        type="button"
                                        className="proj-action-btn proj-action-btn--danger"
                                        style={s.actionBtn}
                                        title="Supprimer le projet"
                                        aria-label={`Supprimer ${p.title}`}
                                        onClick={onDelete}
                                    >
                                        <Trash size={15} aria-hidden="true" />
                                    </button>
                                )}
                            </>
                        )}
                    </div>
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
        maxWidth: '1360px',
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
        gap: '6px',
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
        maxWidth: '1360px',
        width: '100%',
        margin: '0 auto',
        padding: 'clamp(32px, 4vw, 48px) clamp(16px, 3vw, 28px) 64px',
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
    pageHeadActions: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        flexShrink: 0,
    },
    viewToggle: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '2px',
        height: '30px',
        padding: '2px',
        borderRadius: '8px',
        background: 'var(--bg-surface)',
        border: 'none',
        flexShrink: 0,
    },
    pageTitle: {
        margin: 0,
        fontSize: 'clamp(26px, 3vw, 34px)',
        fontWeight: 700,
        color: 'var(--text-primary)',
        letterSpacing: '-0.03em',
        lineHeight: 1.15,
    },
    pageSubtitle: {
        margin: 0,
        fontSize: '13px',
        color: 'var(--text-dim)',
        lineHeight: 1.45,
        maxWidth: '640px',
        textWrap: 'balance',
    },

    // ── Création de code (entrée principale) ──
    suggestions: {
        display: 'flex',
        flexDirection: 'column',
        gap: '22px',
    },
    quickStart: {
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        padding: '18px 0',
    },
    quickStartHead: {
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: '12px',
    },
    quickStartTitle: {
        margin: 0,
        fontSize: '15px',
        fontWeight: 700,
        color: 'var(--text-primary)',
        letterSpacing: '-0.01em',
    },
    quickStartSub: {
        margin: '3px 0 0',
        fontSize: '12px',
        color: 'var(--text-dim)',
        lineHeight: 1.45,
        textWrap: 'balance',
    },
    starterGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
        gap: '8px',
    },
    starterCard: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: '6px',
        padding: '9px',
        borderRadius: '12px',
        background: 'var(--bg-surface)',
        border: 'none',
        color: 'var(--text-primary)',
        textAlign: 'left',
        cursor: 'pointer',
        fontFamily: 'inherit',
        overflow: 'hidden',
        transition: 'background 120ms ease',
    },
    starterPreview: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '66px',
        borderRadius: '8px',
        background: 'var(--bg-dark)',
        overflow: 'hidden',
        padding: '6px 8px',
    },
    starterPreviewEmpty: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '66px',
        borderRadius: '8px',
        background: 'var(--bg-dark)',
        color: 'var(--text-dim)',
    },
    starterMeta: {
        display: 'flex',
        alignItems: 'center',
        gap: '7px',
        minWidth: 0,
    },
    starterIcon: {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '24px',
        height: '24px',
        flexShrink: 0,
        borderRadius: '7px',
        background: 'rgba(171, 241, 186, 0.12)',
        color: 'var(--accent-default)',
    },
    starterLabel: {
        fontSize: '12.5px',
        fontWeight: 650,
    },
    starterDesc: {
        fontSize: '11px',
        color: 'var(--text-dim)',
        lineHeight: 1.35,
    },

    // ── Modèles d'énigmes ──
    templateSection: {
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
    },

    // ── Toolbar ──
    toolbar: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '10px',
    },
    tabRow: {
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        flexWrap: 'wrap',
    },
    selectionBar: {
        position: 'fixed',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 9998,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        flexWrap: 'wrap',
        width: 'auto',
        maxWidth: 'calc(100vw - 32px)',
        padding: '8px 12px',
        borderRadius: '12px',
        background: 'var(--bg-elevated)',
        border: '1px solid var(--border-strong)',
        boxShadow: 'var(--shadow-lg)',
    },
    selectionCount: {
        fontSize: '12.5px',
        fontWeight: 600,
        color: 'var(--text-primary)',
        whiteSpace: 'nowrap',
    },
    selectionActions: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        flexWrap: 'wrap',
    },
    selectionReadOnly: {
        fontSize: '11.5px',
        fontWeight: 600,
        color: 'var(--text-dim)',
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
    toolbarRight: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: '8px',
        marginLeft: 'auto',
        flexWrap: 'nowrap',
        flexShrink: 0,
    },
    searchBox: {
        flex: '0 1 240px',
        minWidth: '140px',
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
        justifyContent: 'center',
        textAlign: 'left',
        gap: '8px',
        minHeight: '238px',
        padding: '28px 24px',
        borderRadius: '12px',
        background: 'var(--bg-dark)',
    },
    emptyIcon: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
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
        textAlign: 'left',
        textWrap: 'balance',
    },
    emptyActions: {
        display: 'flex',
        justifyContent: 'flex-start',
        gap: '8px',
        marginTop: '4px',
        flexWrap: 'wrap',
    },

    // ── Grid & cards ──
    grid: {
        gridAutoRows: 'max-content',
        alignItems: 'stretch',
        animation: 'fadeIn 0.2s ease',
    },
    list: {
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        animation: 'fadeIn 0.2s ease',
    },
    listRow: {
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        padding: '8px 12px',
        minWidth: 0,
    },
    listMain: {
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        flex: 1,
        minWidth: 0,
        background: 'transparent',
        border: 'none',
        padding: 0,
        textAlign: 'start',
        cursor: 'pointer',
        color: 'var(--text-primary)',
    },
    listTextCol: {
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
        minWidth: 0,
        flex: 1,
    },
    listExcerpt: {
        fontSize: '11px',
        lineHeight: 1.25,
        color: 'var(--text-dim)',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
    },
    listTitle: {
        display: '-webkit-box',
        WebkitLineClamp: 2,
        WebkitBoxOrient: 'vertical',
        fontSize: '13.5px',
        fontWeight: 650,
        lineHeight: 1.3,
        letterSpacing: '-0.01em',
        overflow: 'hidden',
        whiteSpace: 'normal',
    },
    listMeta: {
        display: 'grid',
        gridTemplateColumns: '72px 86px 132px 92px auto',
        alignItems: 'center',
        gap: '8px',
        flexShrink: 0,
        minWidth: 0,
    },
    listSlot: {
        display: 'flex',
        alignItems: 'center',
        minWidth: 0,
    },
    listSlotOwner: {
        display: 'flex',
        alignItems: 'center',
        minWidth: 0,
        overflow: 'hidden',
    },
    listDate: {
        fontFamily: 'var(--font-ui)',
        fontSize: '12px',
        fontWeight: 500,
        color: 'var(--text-primary)',
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
    },
    listActions: {
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        marginLeft: '8px',
    },
    listBadge: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '3px',
        padding: '2px 6px',
        borderRadius: '5px',
        background: 'rgba(171, 241, 186, 0.14)',
        color: 'var(--accent-default)',
        fontSize: '9px',
        fontWeight: 700,
        letterSpacing: '0.05em',
        textTransform: 'uppercase',
    },
    listOwner: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        fontSize: '11px',
        color: 'var(--text-secondary)',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
    },
    card: {
        position: 'relative',
        height: '100%',
        background: 'var(--bg-surface)',
        border: 'none',
        borderRadius: '12px',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        transition: 'background-color 120ms ease',
    },
    cardPreview: {
        position: 'relative',
        height: '150px',
        width: '100%',
        padding: '14px 16px 12px',
        border: 'none',
        borderBottom: '1px solid #e8e5dc',
        background: '#f7f6f1',
        color: '#18181b',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        justifyContent: 'flex-start',
        textAlign: 'start',
        overflow: 'hidden',
    },
    cardPreviewList: {
        width: '300px',
        height: 'auto',
        minHeight: '132px',
        flexShrink: 0,
        borderBottom: 'none',
        borderRight: '1px solid #e2e8f0',
    },
    previewPrivacy: {
        position: 'absolute',
        top: '10px',
        left: '12px',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: 0,
        background: 'transparent',
        color: '#14532d',
        fontSize: '9px',
        fontWeight: 700,
        letterSpacing: '0.05em',
        textTransform: 'uppercase',
    },
    previewTitle: {
        display: '-webkit-box',
        WebkitLineClamp: 3,
        WebkitBoxOrient: 'vertical',
        marginTop: 0,
        fontSize: '14px',
        fontWeight: 700,
        lineHeight: 1.25,
        letterSpacing: '-0.01em',
        color: '#18181b',
        fontFamily: 'var(--font-heading, "Plus Jakarta Sans", sans-serif)',
        overflow: 'hidden',
        whiteSpace: 'normal',
    },
    previewText: {
        display: '-webkit-box',
        WebkitLineClamp: 6,
        WebkitBoxOrient: 'vertical',
        marginTop: '18px',
        overflow: 'hidden',
        fontFamily: 'var(--font-ui)',
        fontSize: '11.5px',
        lineHeight: 1.5,
        color: '#52525b',
        whiteSpace: 'pre-wrap',
    },
    previewSkeleton: {
        display: 'flex',
        flexDirection: 'column',
        gap: '5px',
        marginTop: '18px',
    },
    previewSkeletonLine: {
        display: 'block',
        height: '5px',
        borderRadius: '3px',
        background: '#e2e8f0',
    },
    cardBody: {
        position: 'relative',
        padding: '14px 16px',
        display: 'flex',
        alignItems: 'stretch',
        gap: '16px',
        flex: 1,
        minHeight: 0,
    },
    cardBodyLogo: {
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'flex-start',
        flexShrink: 0,
        paddingTop: '2px',
        width: '36px',
    },
    cardBodyDate: {
        position: 'absolute',
        left: '16px',
        bottom: '14px',
        fontFamily: 'var(--font-ui)',
        fontSize: '12px',
        fontWeight: 600,
        lineHeight: '26px',
        textAlign: 'left',
        color: 'var(--text-primary)',
        whiteSpace: 'nowrap',
        pointerEvents: 'none',
    },
    cardBodyContent: {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '6px',
        flex: 1,
        minWidth: 0,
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
        fontSize: '16px',
        fontWeight: 700,
        letterSpacing: '-0.015em',
        color: 'var(--text-primary)',
        overflow: 'hidden',
        whiteSpace: 'normal',
        display: '-webkit-box',
        WebkitLineClamp: 2,
        WebkitBoxOrient: 'vertical',
        lineHeight: 1.25,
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
    badgeRole: {
        background: 'rgba(171, 241, 186, 0.12)',
        color: '#ABF1BA',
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
        justifyContent: 'flex-end',
        flexWrap: 'nowrap',
        marginTop: 'auto',
        paddingTop: '4px',
        gap: '6px',
        minHeight: '28px',
    },
    dateText: {
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        fontSize: '11px',
        color: 'var(--text-secondary)',
        fontFamily: 'var(--font-ui)',
    },
    actionRow: {
        display: 'flex',
        gap: '2px',
    },
    actionBtn: {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '3px',
        background: 'transparent',
        border: 'none',
        color: 'var(--text-dim)',
        cursor: 'pointer',
        padding: '0 5px',
        borderRadius: '7px',
        fontSize: '10px',
        fontWeight: 600,
        minWidth: '28px',
        height: '26px',
        whiteSpace: 'nowrap',
    },
    actionLabel: {
        fontSize: '10px',
        fontWeight: 600,
        lineHeight: 1,
    },
    mktSection: {
        marginTop: '28px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
    },
    mktSectionHead: {
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: '12px',
    },
    mktSectionTitle: {
        fontSize: '14px',
        fontWeight: 700,
        color: 'var(--text-primary)',
    },
    mktSectionSub: {
        margin: '2px 0 0',
        fontSize: '11.5px',
        color: 'var(--text-dim)',
    },
    mktRow: {
        display: 'flex',
        gap: '10px',
        overflowX: 'auto',
        paddingBottom: '2px',
        scrollbarWidth: 'thin',
    },
    mktCard: {
        flex: '1 0 190px',
        minWidth: '190px',
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '10px',
        overflow: 'hidden',
        background: 'var(--bg-dark)',
        cursor: 'pointer',
        transition: 'background-color 120ms ease, transform 120ms ease',
    },
    mktThumb: {
        position: 'relative',
        height: '78px',
        background: 'var(--bg-surface)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    mktCodePreview: {
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 8px 8px',
        overflow: 'hidden',
        background: 'var(--bg-surface)',
    },
    mktThumbIcon: {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '38px',
        height: '38px',
        borderRadius: '10px',
        background: 'rgba(171, 241, 186, 0.12)',
        color: 'var(--accent-default)',
    },
    mktCat: {
        position: 'absolute',
        top: '7px',
        left: '8px',
        padding: '2px 5px',
        borderRadius: '4px',
        background: 'rgba(9, 9, 11, 0.72)',
        color: 'var(--text-secondary)',
        fontSize: '9px',
        fontWeight: 700,
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
    },
    mktBody: {
        display: 'flex',
        flexDirection: 'column',
        gap: '3px',
        padding: '9px 10px 10px',
        minWidth: 0,
    },
    mktTitle: {
        fontSize: '12px',
        fontWeight: 650,
        color: 'var(--text-primary)',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
    },
    mktAuthor: {
        fontSize: '10.5px',
        color: 'var(--text-dim)',
        marginBottom: '4px',
    },
};
