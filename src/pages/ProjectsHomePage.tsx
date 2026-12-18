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
import { cacheProjectPreview, cacheProjectPreviewData, extractProjectPreviewData, getCachedProjectPreviewData, getCarnetDisplayTitle, withCopySuffix, type ProjectPreviewData } from '../logic/projectPreview';
import ProjectVisualPreview from '../components/preview/ProjectVisualPreview';
import ShareModal from '../components/panels/ShareModal';
import MarketplaceLogoIcon from '../components/marketplace/MarketplaceLogoIcon';
import SrdocFileIcon from '../components/layout/SrdocFileIcon';
import AccountButton from '../components/layout/AccountButton';
import {
    Search,
    Map,
    Route,
    Plus,
    LogOut,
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
    BookmarkCheck,
    Download,
    Settings,
    Tag,
    Check,
    Sliders,
    ArrowRight,
    Cloud,
    CloudUpload,
    ExternalLink,
    ChevronDown
} from 'lucide-react';
import { ModuleManagementService, ManagedModule } from '../logic/ModuleManagementService';
import ModuleEditorModal from '../components/panels/ModuleEditorModal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { useViewport, writeStoredLayout } from '../hooks';

type TabFilter = 'all' | 'mine' | 'shared';

const SAMPLE_MEASURE_PROJECT: CloudProjectSummary = {
    id: '__measure__',
    title: 'Carnet sans titre',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    is_owner: true,
    role: 'owner',
} as CloudProjectSummary;

function getGreeting(username: string): string {
    const hour = new Date().getHours();
    const name = username || 'Scout';
    if (hour < 6) return `Bonne nuit, ${name}`;
    if (hour < 12) return `Bonjour, ${name}`;
    if (hour < 18) return `Bon après-midi, ${name}`;
    return `Bonsoir, ${name}`;
}

// ── Démarrage direct sur un modèle ───────────────────────────────────────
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
}> = [
    {
        id: 'morse',
        label: 'Morse',
        description: 'Points et traits pour épeler un message.',
        sample: 'CAP NORD',
    },
    {
        id: 'vigenere',
        label: 'Vigenère',
        description: 'Chaque lettre est décalée selon un mot-clé.',
        sample: 'TROUVER LA SOURCE',
        vigenereKey: 'MOUSTACHE',
    },
    {
        id: 'polybe',
        label: 'Carré de Polybe',
        description: 'Chaque lettre devient une paire de chiffres.',
        sample: 'COL 1420',
    },
    {
        id: 'templier',
        label: 'Templier',
        description: 'Des symboles en croix remplacent les lettres.',
        sample: 'SECRET DU TEMPLE',
    },
];

// Trois exemples complets et cohérents : le contenu clair sert d’aperçu et
// devient directement un carnet utilisable, sans texte générique à remplacer.
const ENIGMA_TEMPLATES: Array<{
    id: string;
    badge: string;
    title: string;
    meta: string;
    description: string;
    inserts: StarterInsert[];
}> = [
    {
        id: 'jeu-de-piste',
        badge: 'Jeu de piste',
        title: 'Le secret du Vieux Chêne',
        meta: '2 h · 6–8 scouts',
        description: 'Une boucle de 2 km autour du vieux chêne, avec Morse, Polybe et Vigenère.',
        inserts: [
            {
                kind: 'tool',
                moduleId: 'texte_clair',
                sampleText: "Jeu de piste pour une patrouille de 6 à 8 scouts, sur une boucle de 2 km autour du vieux chêne. Départ au lavoir, retour à la chapelle. Chaque balise donne le lieu de la suivante ; avancez dans l’ordre.\n\nLa clé du message Vigenère est CHENE.",
            },
            { kind: 'cipher', moduleId: 'morse', sampleText: 'PREMIERE BALISE DERRIERE LE LAVOIR' },
            { kind: 'cipher', moduleId: 'polybe', sampleText: 'DEUXIEME BALISE A LA FONTAINE SAINT MARTIN' },
            { kind: 'cipher', moduleId: 'vigenere', sampleText: 'TROISIEME BALISE DANS LA TOUR DE LA CHAPELLE', vigenereKey: 'CHENE' },
            { kind: 'cipher', moduleId: 'morse', sampleText: 'LE TRESOR EST SOUS LA PREMIERE MARCHE DE LA CHAPELLE' },
        ],
    },
    {
        id: 'chasse-au-tresor',
        badge: 'Chasse au trésor',
        title: 'Le coffre de l’Anse des Mouettes',
        meta: 'Un après-midi · équipes de 4',
        description: 'Un après-midi de camp sur la plage, avec Templier, Polybe et Morse.',
        inserts: [
            {
                kind: 'tool',
                moduleId: 'texte_clair',
                sampleText: "Chasse au trésor pour un après-midi de camp, en équipes de quatre. Trois indices se déchiffrent dans l’ordre : Templier, Polybe, puis Morse. Le coffre est enterré dans le sable, jamais sous les rochers.",
            },
            { kind: 'cipher', moduleId: 'templier', sampleText: 'LE COFFRE EST SOUS LA CABANE DU PECHEUR' },
            { kind: 'cipher', moduleId: 'polybe', sampleText: 'CREUSEZ A TROIS PAS DU PILIER NORD' },
            { kind: 'cipher', moduleId: 'morse', sampleText: 'SIGNAL LUMINEUX QUAND LE COFFRE EST OUVERT' },
        ],
    },
    {
        id: 'enigme-finale',
        badge: 'Énigme finale',
        title: 'Le mot de passe du bivouac',
        meta: 'Veillée · 2 temps',
        description: 'Deux messages à croiser pour trouver le mot de passe de la veillée.',
        inserts: [
            {
                kind: 'tool',
                moduleId: 'texte_clair',
                sampleText: "Énigme de veillée à résoudre en deux temps. Déchiffrez le message Vigenère avec la clé PROMESSE : il donne le lieu. Déchiffrez ensuite le Morse : il donne l’heure. Le mot de passe final s’écrit en majuscules, sans espace : le dernier mot du message Vigenère suivi de l’heure du message Morse (exemple : PONT20H).",
            },
            { kind: 'cipher', moduleId: 'vigenere', sampleText: 'LE LIEU EST LA TOUR', vigenereKey: 'PROMESSE' },
            { kind: 'cipher', moduleId: 'morse', sampleText: 'L HEURE EST 21H' },
        ],
    },
    {
        id: 'grand-jeu',
        badge: 'Grand jeu',
        title: 'L’expédition du Val Perdu',
        meta: 'Journée · 3 équipes',
        description: 'Parcours d’orientation en forêt avec balises codées en César, Braille et Morse.',
        inserts: [
            {
                kind: 'tool',
                moduleId: 'texte_clair',
                sampleText: "Grand jeu d’orientation sur la journée pour trois équipes. Chaque poste délivre un fragment de coordonnées : décalez de 3 lettres pour César, relevez les points en Braille, puis rejoignez le point de ralliement avant la tombée du jour.",
            },
            { kind: 'cipher', moduleId: 'cesar', sampleText: 'CAP AU NORD VERS LA SOURCE' },
            { kind: 'cipher', moduleId: 'braille', sampleText: 'PONT DE PIERRE' },
            { kind: 'cipher', moduleId: 'morse', sampleText: 'RALLIEMENT AU REFUGE' },
        ],
    },
];

// ── Transmission d’un démarrage vers l’éditeur ───────────────────────────
// Le carnet émet « carnet-export-root-ready » quand son DOM visible est monté.
// On attend ce signal plutôt que des délais fixes pour ne jamais perdre les
// blocs d’un démarrage rapide ou sur un appareil lent.
let cancelPendingStarterHandoff: (() => void) | null = null;
let cancelPendingToolHandoff: (() => void) | null = null;

// /d/new réinitialise le projet dans un effet de montage de EditorPage
// (NEW_PROJECT), ce qui efface un SET_ACTIVE_TOOL envoyé avant la navigation.
// On réapplique donc l'outil une fois la carte de l'éditeur montée, puis on
// vérifie qu'il reste actif (sans gêner le parcours Raid qui garde « route »).
function handoffActiveToolWhenEditorReady(
    tool: string,
    dispatch: (action: { type: 'SET_ACTIVE_TOOL'; tool: string }) => void,
): void {
    if (typeof window === 'undefined') return;
    cancelPendingToolHandoff?.();
    let cancelled = false;
    let timer: number | null = null;
    let raf = 0;
    let waits = 0;
    let stableFrames = 0;

    const cleanup = () => {
        cancelled = true;
        if (timer !== null) window.clearTimeout(timer);
        if (raf) cancelAnimationFrame(raf);
        if (cancelPendingToolHandoff === cancel) cancelPendingToolHandoff = null;
    };
    const cancel = () => cleanup();

    const verify = () => {
        if (cancelled) return;
        const container = document.querySelector<HTMLElement>('[data-active-tool]');
        if (!container) {
            if (waits++ < 200) {
                timer = window.setTimeout(verify, 40);
            } else {
                cleanup();
            }
            return;
        }
        if (container.dataset.activeTool === tool) {
            stableFrames += 1;
            if (stableFrames >= 4) {
                cleanup();
                return;
            }
        } else {
            stableFrames = 0;
            dispatch({ type: 'SET_ACTIVE_TOOL', tool });
        }
        raf = requestAnimationFrame(verify);
    };

    cancelPendingToolHandoff = cancel;
    // Laisse d'abord EditorPage monter et exécuter son NEW_PROJECT initial.
    timer = window.setTimeout(verify, 0);
}

function handoffStarterWhenCarnetReady(run: () => void): void {
    if (typeof window === 'undefined') return;
    cancelPendingStarterHandoff?.();
    let cancelled = false;
    let timer: number | null = null;

    const cancel = () => {
        cancelled = true;
        window.removeEventListener('scoutraider:carnet-export-root-ready', onReady as EventListener);
        if (timer !== null) window.clearTimeout(timer);
        if (cancelPendingStarterHandoff === cancel) cancelPendingStarterHandoff = null;
    };

    const onReady = (event: Event) => {
        const detail = (event as CustomEvent)?.detail as { root?: HTMLElement | null } | undefined;
        const root = detail?.root;
        // Ignore un rendu hors écran (export) et attend le carnet visible.
        if (root && (!root.isConnected || !root.closest('[data-textual-pane="true"]'))) return;
        if (!root && !document.querySelector('[data-textual-pane="true"]')) return;
        window.removeEventListener('scoutraider:carnet-export-root-ready', onReady as EventListener);
        // L'éditeur réinitialise le projet à son montage (/d/new). On laisse
        // cette initialisation se terminer avant d'écrire le titre et les blocs.
        timer = window.setTimeout(() => {
            timer = null;
            if (cancelled) return;
            cancelled = true;
            if (cancelPendingStarterHandoff === cancel) cancelPendingStarterHandoff = null;
            run();
        }, 0);
    };
    cancelPendingStarterHandoff = cancel;
    window.addEventListener('scoutraider:carnet-export-root-ready', onReady as EventListener);
}

// Les modèles sont présentés comme de vrais projets : même carte, même aperçu.
// L'aperçu est composé une fois à partir des vrais inserts clairs, avant tout rendu.
export const TEMPLATE_CARDS = ENIGMA_TEMPLATES.map((template) => {
    const textInsert = template.inserts.find((insert) => insert.kind === 'tool' && insert.moduleId === 'texte_clair');
    const previewText = (textInsert?.sampleText || template.inserts
        .map((insert) => insert.sampleText || '')
        .filter(Boolean)
        .join(' '))
        .replace(/^#\s+.*\n+/m, '')
        .replace(/#+\s*/g, '')
        .replace(/[*_`]/g, '')
        .trim()
        .slice(0, 420);
    const codes = template.inserts
        .filter((insert) => Boolean(insert.kind === 'cipher' && insert.moduleId && insert.sampleText))
        .map((insert) => ({
            moduleId: insert.moduleId,
            sampleText: insert.sampleText || '',
            ...(insert.vigenereKey ? { vigenereKey: insert.vigenereKey } : {}),
        }));
    const previewData: ProjectPreviewData = {
        text: previewText,
        textBlocks: [previewText],
        codes,
        map: null,
        maps: [],
        structured: true,
    };
    const project = {
        id: `template-${template.id}`,
        title: template.title,
        created_at: '',
        updated_at: '',
        is_owner: true,
        role: 'owner',
    } as CloudProjectSummary;
    return { template, project, previewText, previewData };
});

const MODELS_OPEN_STORAGE_KEY = 'sr:home:models-open';

function readStoredModelsOpen(): boolean {
    try {
        const raw = localStorage.getItem(MODELS_OPEN_STORAGE_KEY);
        if (raw === null) return true;
        const parsed = JSON.parse(raw);
        return typeof parsed === 'boolean' ? parsed : true;
    } catch {
        return true;
    }
}

function writeStoredModelsOpen(open: boolean): void {
    try {
        localStorage.setItem(MODELS_OPEN_STORAGE_KEY, JSON.stringify(open));
    } catch {
        // Stockage indisponible : l'état reste simplement en mémoire.
    }
}

const CARNETS_OPEN_STORAGE_KEY = 'sr:home:carnets-open';

function readStoredCarnetsOpen(): boolean {
    try {
        const raw = localStorage.getItem(CARNETS_OPEN_STORAGE_KEY);
        if (raw === null) return true;
        const parsed = JSON.parse(raw);
        return typeof parsed === 'boolean' ? parsed : true;
    } catch {
        return true;
    }
}

function writeStoredCarnetsOpen(open: boolean): void {
    try {
        localStorage.setItem(CARNETS_OPEN_STORAGE_KEY, JSON.stringify(open));
    } catch {
        // Stockage indisponible : l'état reste simplement en mémoire.
    }
}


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

    if (diffMin < 1) return 'À l’instant';
    if (diffMin < 60) return `Il y a ${diffMin} min`;
    if (diffH < 24) return `Il y a ${diffH} h`;
    if (diffD < 2) return 'Hier';
    if (diffD < 30) return `Il y a ${diffD} jours`;
    const fullDate = date.toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
    return fullDate;
}

function stripLeadingTitle(text: string, title: string): string {
    let clean = (text || '').trim();
    const docTitle = (title || '').trim();
    if (!clean || !docTitle) return clean;
    // Anciens carnets de modèle : retire un éventuel H1 initial identique au titre.
    const headingMatch = clean.match(/^#\s+([^\n]+)\n+/);
    if (headingMatch && headingMatch[1].trim().toLowerCase() === docTitle.toLowerCase()) {
        clean = clean.slice(headingMatch[0].length).trim();
    }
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
    const { isMobile } = useViewport();

    const [projects, setProjects] = useState<CloudProjectSummary[]>([]);
    const [projectPreviews, setProjectPreviews] = useState<Record<string, ProjectPreviewData>>({});
    const [previewErrors, setPreviewErrors] = useState<Record<string, string>>({});
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const selectionAnchorRef = useRef<string | null>(null);
    const [nowMs, setNowMs] = useState(() => Date.now());
    const [undoDelete, setUndoDelete] = useState<{ count: number; label: string } | null>(null);
    const pendingDeleteRef = useRef<{ items: CloudProjectSummary[]; timer: number } | null>(null);
    const [gridCardHeight, setGridCardHeight] = useState(() => {
        try { return Number(localStorage.getItem('sr:project-card-height:grid')) || 0; } catch { return 0; }
    });
    const [listRowHeight, setListRowHeight] = useState(() => {
        try { return Number(localStorage.getItem('sr:project-card-height:list')) || 0; } catch { return 0; }
    });
    const projectGridRef = useRef<HTMLDivElement | null>(null);
    const hiddenMeasureRef = useRef<HTMLDivElement | null>(null);
    const topNewButtonRef = useRef<HTMLButtonElement | null>(null);
    const [showHeaderNewButton, setShowHeaderNewButton] = useState(false);
    const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
        try { return localStorage.getItem('sr:projects-view') === 'list' ? 'list' : 'grid'; } catch { return 'grid'; }
    });

    useEffect(() => {
        const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
        return () => window.clearInterval(timer);
    }, []);

    useEffect(() => {
        try { localStorage.setItem('sr:projects-view', viewMode); } catch { /* stockage indisponible */ }
    }, [viewMode]);

    // Le bouton « Carnet vierge » du header fixe n'apparaît que lorsque celui
    // de la page a quitté le viewport (IntersectionObserver + repli scroll).
    useEffect(() => {
        const target = topNewButtonRef.current;
        if (!target || typeof window === 'undefined') return;
        const isVisible = () => {
            const rect = target.getBoundingClientRect();
            const vh = window.innerHeight || document.documentElement.clientHeight;
            const vw = window.innerWidth || document.documentElement.clientWidth;
            return rect.bottom > 0 && rect.top < vh && rect.right > 0 && rect.left < vw;
        };
        let observer: IntersectionObserver | null = null;
        let raf = 0;
        const update = () => setShowHeaderNewButton(!isVisible());
        if (typeof IntersectionObserver !== 'undefined') {
            observer = new IntersectionObserver((entries) => {
                const entry = entries[0];
                if (!entry) return;
                setShowHeaderNewButton(!entry.isIntersecting);
            }, { threshold: 0 });
            observer.observe(target);
            update();
        } else {
            const onScroll = () => {
                cancelAnimationFrame(raf);
                raf = requestAnimationFrame(update);
            };
            window.addEventListener('scroll', onScroll, { passive: true });
            window.addEventListener('resize', onScroll);
            update();
            return () => {
                cancelAnimationFrame(raf);
                window.removeEventListener('scroll', onScroll);
                window.removeEventListener('resize', onScroll);
            };
        }
        return () => { observer?.disconnect(); };
    }, []);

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

    // ── Workbenches ──
    const [codeWorkbenchOpen, setCodeWorkbenchOpen] = useState(false);
    const [modelsOpen, setModelsOpen] = useState<boolean>(() => readStoredModelsOpen());
    const [carnetsOpen, setCarnetsOpen] = useState<boolean>(() => readStoredCarnetsOpen());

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
            setError(e.message || 'Impossible de charger les carnets.');
        } finally {
            setLoadingProjects(false);
            loadingRef.current = false;
        }
    }, [isGuest, isAuthenticated]);


    // Aperçus .srdoc : cache structuré par compte (texte + codes + carte),
    // enrichi depuis le vrai contenu du document, avec repli sur preview_text serveur.
    useEffect(() => {
        if (isGuest || projects.length === 0) return;
        let cancelled = false;
        const next: Record<string, ProjectPreviewData> = {};
        const missing: CloudProjectSummary[] = [];

        for (const project of projects) {
            const fromServer = project.preview_text?.trim();
            const cached = getCachedProjectPreviewData(previewAccountKey, project);
            if (cached?.structured) {
                next[project.id] = cached;
                if (fromServer && !cached.text) {
                    next[project.id] = { ...cached, text: fromServer, textBlocks: cached.textBlocks?.length ? cached.textBlocks : [fromServer] };
                }
                continue;
            }
            if (cached) {
                next[project.id] = fromServer && !cached.text
                    ? { ...cached, text: fromServer, textBlocks: [fromServer] }
                    : cached;
                missing.push(project);
                continue;
            }
            if (fromServer) {
                const fallback: ProjectPreviewData = {
                    text: fromServer,
                    textBlocks: [fromServer],
                    codes: [],
                    map: null,
                    maps: [],
                    structured: false,
                };
                next[project.id] = fallback;
                cacheProjectPreview(previewAccountKey, project, fromServer);
                missing.push(project);
                continue;
            }
            missing.push(project);
        }

        setProjectPreviews(next);
        setPreviewErrors({});
        if (missing.length === 0) return;

        const regenerate = async () => {
            let cursor = 0;
            const worker = async () => {
                while (!cancelled && cursor < missing.length) {
                    const project = missing[cursor++];
                    try {
                        const full = await CloudAuthService.getProject(project.id);
                        const extracted = extractProjectPreviewData(full.state);
                        if (!cancelled) {
                            cacheProjectPreviewData(previewAccountKey, project, extracted);
                            setProjectPreviews((prev) => ({ ...prev, [project.id]: extracted }));
                            setPreviewErrors((prev) => {
                                if (!prev[project.id]) return prev;
                                const copy = { ...prev };
                                delete copy[project.id];
                                return copy;
                            });
                        }
                    } catch {
                        // Erreur réelle de récupération : message discret uniquement
                        // si aucun repli serveur n'est disponible.
                        if (!cancelled) {
                            setPreviewErrors((prev) => ({ ...prev, [project.id]: 'Aperçu indisponible' }));
                        }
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
    }, [filteredProjects, viewMode, loadingProjects, carnetsOpen]);


    const selectedOwnedCount = projects.filter((p) => selectedIds.has(p.id) && p.is_owner).length;

    // Prépare l’état de vue lu par App au montage de /d/new, puis prévient
    // l’éditeur s’il est déjà monté. Les parcours carte et itinéraire démarrent
    // sur la carte ; le carnet manuel reste en texte.
    const prepareEditorLandingView = useCallback((flow: 'text' | 'itinerary' | 'map') => {
        const mode = flow === 'text' ? 'text' : 'map';
        writeStoredLayout('sr-view-mode-v1', mode);
        if (isMobile) {
            writeStoredLayout('sr-mobile-pane-v1', mode);
        }
        writeStoredLayout('sr-last-single-view-v1', mode);
        window.dispatchEvent(new CustomEvent('scoutraider:set-view-mode', { detail: { mode } }));
    }, [isMobile]);

    // Ouvre un document neuf, en texte seul par défaut : la carte n'est
    // ajoutée que si l'utilisateur la demande. Les blocs d'un modèle ou d'un
    // code sont remis au carnet dès que son DOM visible signale être prêt.
    const openFreshDocument = useCallback((
        inserts: StarterInsert[] = [],
        title?: string,
        options: {
            flow?: 'text' | 'itinerary' | 'map';
            notification?: string;
            activeTool?: string;
        } = {},
    ) => {
        cancelPendingToolHandoff?.();
        newProject();
        prepareEditorLandingView(options.flow ?? 'text');
        if (options.activeTool) {
            dispatch({ type: 'SET_ACTIVE_TOOL', tool: options.activeTool });
            handoffActiveToolWhenEditorReady(options.activeTool, dispatch);
        }
        if (options.notification) {
            dispatch({ type: 'ADD_NOTIFICATION', message: options.notification, notifType: 'info' });
        }
        if (inserts.length > 0 || title) {
            handoffStarterWhenCarnetReady(() => {
                if (title) {
                    dispatch({ type: 'SET_DOCUMENT_TITLE', title });
                }
                inserts.forEach((detail) => {
                    window.dispatchEvent(new CustomEvent('scoutraider:insert-carnet-block', { detail }));
                });
            });
        }
        navigate('/d/new');
    }, [newProject, navigate, dispatch, prepareEditorLandingView]);

    // Le banc de test peut envoyer un code vers un carnet : sur l'accueil,
    // aucun éditeur n'écoute encore cet événement, donc on ouvre le carnet ici.
    useEffect(() => {
        if (!codeWorkbenchOpen) return;
        const handleInsertCipher = (event: Event) => {
            const detail = (event as CustomEvent)?.detail as {
                kind?: string;
                moduleId?: string;
                sampleText?: string;
                vigenereKey?: string;
            } | undefined;
            if (detail?.kind !== 'cipher' || !detail.moduleId || !detail.sampleText) return;
            setCodeWorkbenchOpen(false);
            openFreshDocument([{
                kind: 'cipher',
                moduleId: detail.moduleId,
                sampleText: detail.sampleText,
                vigenereKey: detail.vigenereKey,
            }]);
        };
        window.addEventListener('scoutraider:insert-carnet-block', handleInsertCipher);
        return () => window.removeEventListener('scoutraider:insert-carnet-block', handleInsertCipher);
    }, [codeWorkbenchOpen, openFreshDocument]);

    const handleNewProject = () => openFreshDocument();

    const handleStartFromItinerary = () => openFreshDocument([], undefined, {
        flow: 'itinerary',
        activeTool: 'route',
        notification: 'Tracez votre itinéraire sur la carte.',
    });

    const handleOpenCartography = () => openFreshDocument([], undefined, {
        flow: 'map',
        activeTool: 'annotate_point',
        notification: 'Choisissez un fond, puis ajoutez repères, zones, tracés ou textes.',
    });

    const startWithTemplate = (template: typeof ENIGMA_TEMPLATES[number]) => {
        // Le carnet créé est une copie du modèle : titre explicite pour ne pas
        // le confondre avec la carte du modèle original.
        openFreshDocument(template.inserts, withCopySuffix(template.title));
    };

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
            label: owned.length === 1 ? owned[0].title : `${owned.length} carnets`,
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
    const showCarnets = !isGuest && projects.length > 0;

    return (
        <div style={s.page}>
            {/* ── Top Navigation Bar ── */}
            <header className="sr-home-topbar" style={s.topBar}>
                <div className="sr-home-topbar-inner" style={s.topBarInner}>
                    <div className="sr-home-brand" style={s.brandGroup}>
                        <MarketplaceLogoIcon size={20} />
                        <span className="sr-home-brand-name" style={s.brandName}>ScoutRaider</span>
                    </div>

                    <div className="sr-home-header-actions" style={s.headerActions}>
                        {showHeaderNewButton && (
                            <button
                                type="button"
                                className="sr-home-header-new"
                                onClick={handleNewProject}
                                aria-label="Créer un carnet vierge"
                                title="Carnet vierge"
                            >
                                <Plus size={13} aria-hidden="true" />
                                <span>Carnet vierge</span>
                            </button>
                        )}

                        <button
                            type="button"
                            className="sr-btn-neutral sr-home-marketplace-btn"
                            onClick={() => navigate('/marketplace')}
                            aria-label="Ressources"
                            title="Ressources pour vos jeux"
                            style={{ height: '30px' }}
                        >
                            <Boxes size={13} aria-hidden="true" />
                            <span className="sr-home-marketplace-label">Ressources</span>
                        </button>

                        <AccountButton />
                    </div>
                </div>
            </header>

            {/* ── Galerie des modèles de raid ── */}
            <main className="sr-gallery-main">
                <div className="sr-gallery-inner">
                    <div className="sr-gallery-head">
                        <h1 className="sr-gallery-title">
                            {isGuest ? 'Choisir un raid' : getGreeting(user?.username || '')}
                        </h1>
                        <button
                            ref={topNewButtonRef}
                            type="button"
                            className="sr-gallery-blank sr-gallery-blank--top"
                            onClick={handleNewProject}
                        >
                            <Plus size={15} aria-hidden="true" />
                            Carnet vierge
                        </button>
                    </div>

                    <details
                        className="sr-gallery-models"
                        open={modelsOpen}
                        onToggle={(e) => {
                            const open = e.currentTarget.open;
                            setModelsOpen(open);
                            writeStoredModelsOpen(open);
                        }}
                    >
                        <summary className="sr-gallery-models-summary">
                            <h2 id="sr-gallery-models-title" className="sr-gallery-section-title">
                                Modèles de raid
                            </h2>
                            <ChevronDown size={16} className="sr-gallery-models-chev" aria-hidden="true" />
                        </summary>
                        <div className="sr-gallery-models-body">
                            <div className="sr-projects-grid sr-template-grid">
                                {TEMPLATE_CARDS.map(({ template, previewData }) => (
                                    <TemplateGalleryCard
                                        key={template.id}
                                        template={template}
                                        previewData={previewData}
                                        onUse={() => startWithTemplate(template)}
                                    />
                                ))}
                            </div>
                        </div>
                    </details>

                    {showCarnets ? (
                        <details
                            className="sr-launch-carnets"
                            open={carnetsOpen}
                            onToggle={(e) => {
                                const open = e.currentTarget.open;
                                setCarnetsOpen(open);
                                writeStoredCarnetsOpen(open);
                            }}
                        >
                            <summary className="sr-launch-carnets-summary">
                                <h2 id="sr-launch-carnets-title" className="sr-launch-carnets-title">
                                    Mes carnets ({projects.length})
                                </h2>
                                <ChevronDown size={16} className="sr-launch-carnets-chev" aria-hidden="true" />
                            </summary>
                            <div className="sr-launch-carnets-body">
                                <div className="sr-home-toolbar" style={s.toolbar}>
                                    <div className="sr-mkt-tabs-scroll sr-home-tabs" role="tablist" aria-label="Filtrer les carnets" style={s.tabRow}>
                                        {(['all', 'mine', 'shared'] as TabFilter[]).map(t => (
                                            <button
                                                key={t}
                                                type="button"
                                                role="tab"
                                                aria-selected={tab === t}
                                                className="sr-mkt-tab"
                                                onClick={() => setTab(t)}
                                            >
                                                <span>{t === 'all' ? 'Tous' : t === 'mine' ? 'Mes carnets' : 'Partagés'}</span>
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

                                    <div className="sr-home-toolbar-right" style={s.toolbarRight}>
                                        <div style={s.viewToggle} role="group" aria-label="Mode d'affichage des carnets">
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
                                                aria-label="Rechercher un carnet ou raid"
                                                placeholder="Rechercher un carnet…"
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
                                            <button
                                                type="button"
                                                style={s.searchRefresh}
                                                onClick={() => loadProjects(false)}
                                                title="Actualiser les carnets"
                                                aria-label="Actualiser les carnets"
                                                disabled={loadingProjects}
                                            >
                                                <RefreshCw size={13} className={loadingProjects ? 'spin' : ''} aria-hidden="true" />
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {error && (
                                    <div role="alert" style={s.errorBox}>
                                        <span>{error}</span>
                                        <button type="button" aria-label="Fermer l'erreur" style={s.errorClose} onClick={() => setError(null)}>✕</button>
                                    </div>
                                )}

                                {filteredProjects.length === 0 && !!search && (
                                    <div style={s.emptyPanel}>
                                        <div style={s.emptyIcon}><SrdocFileIcon size={24} /></div>
                                        <div style={s.emptyTitle}>
                                            Aucun résultat pour « {search} »
                                        </div>
                                        <button type="button" className="sr-btn-secondary" onClick={() => setSearch('')}>
                                            Effacer la recherche
                                        </button>
                                    </div>
                                )}

                                {filteredProjects.length > 0 && (
                                    <div
                                        ref={projectGridRef}
                                        className={`${viewMode === 'grid' ? 'sr-projects-grid' : 'sr-project-list'}${selectedIds.size > 0 ? ' project-selection-active' : ''}`}
                                        style={viewMode === 'list'
                                            ? { ...s.list, ['--sr-list-height' as any]: `${Math.max(listRowHeight, 64)}px` }
                                            : { ...s.grid, ['--sr-card-height' as any]: `${Math.max(gridCardHeight, 220)}px` }}
                                    >
                                        {filteredProjects.map(p => (
                                            <ProjectCard
                                                key={p.id}
                                                project={p}
                                                onOpen={() => handleOpen(p)}
                                                onShare={() => setShareTarget(p)}
                                                onCopyLink={() => handleCopyLink(p)}
                                                onDelete={() => handleDelete(p)}
                                                copied={copiedId === p.id}
                                                previewData={projectPreviews[p.id] || (p.preview_text?.trim()
                                                    ? { text: p.preview_text.trim(), textBlocks: [p.preview_text.trim()], codes: [], map: null, maps: [], structured: false }
                                                    : null)}
                                                previewError={previewErrors[p.id] || null}
                                                previewText={projectPreviews[p.id]?.text || p.preview_text || ''}
                                                selected={selectedIds.has(p.id)}
                                                onSelect={(e) => handleCardSelect(e, p)}
                                                nowMs={nowMs}
                                                variant={viewMode}
                                                onToggleSelection={() => toggleProjectSelection(p.id)}
                                            />
                                        ))}
                                    </div>
                                )}

                                {filteredProjects.length === 0 && !search && (
                                    <div
                                        className={`${viewMode === 'grid' ? 'sr-projects-grid' : 'sr-project-list'}`}
                                    >
                                        {tab === 'shared'
                                            ? <SharedEmptyCard onGoMine={() => setTab('mine')} variant={viewMode} />
                                            : <GhostProjectCard onCreate={handleNewProject} variant={viewMode} />}
                                    </div>
                                )}
                            </div>
                        </details>
                    ) : (
                        <details
                            className="sr-launch-carnets"
                            open={carnetsOpen}
                            onToggle={(e) => {
                                const open = e.currentTarget.open;
                                setCarnetsOpen(open);
                                writeStoredCarnetsOpen(open);
                            }}
                        >
                            <summary className="sr-launch-carnets-summary">
                                <h2 id="sr-launch-carnets-title" className="sr-launch-carnets-title">
                                    Mes carnets
                                </h2>
                                <ChevronDown size={16} className="sr-launch-carnets-chev" aria-hidden="true" />
                            </summary>
                            <div className="sr-launch-carnets-body">
                                <div className="sr-projects-grid">
                                    <GhostProjectCard onCreate={handleNewProject} variant="grid" />
                                    {isGuest && (
                                        <div
                                            className="sr-project-ghost sr-project-ghost--static"
                                            style={{ padding: '18px 20px', textAlign: 'center', gap: '8px' }}
                                        >
                                            <span className="sr-project-ghost-title" style={{ fontSize: '13px', fontWeight: 650, color: 'var(--text-primary)' }}>
                                                Sauvegarde locale dans le navigateur
                                            </span>
                                            <span style={{ fontSize: '12px', lineHeight: 1.45, color: 'var(--text-secondary)', maxWidth: '280px' }}>
                                                Vos carnets restent enregistrés dans ce navigateur. Créez un compte pour les synchroniser sur tous vos appareils.
                                            </span>
                                            <button
                                                type="button"
                                                className="sr-btn-secondary"
                                                onClick={handleGuestLogin}
                                                style={{
                                                    height: '30px',
                                                    marginTop: '4px',
                                                    background: 'var(--accent-transparent)',
                                                    color: 'var(--accent-default)',
                                                    fontWeight: 600,
                                                }}
                                            >
                                                Créer un compte ou se connecter
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </details>
                    )}
                </div>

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
                            bottom: undoDelete
                                ? 'calc(80px + var(--sr-vv-bottom, 0px))'
                                : 'calc(24px + var(--sr-vv-bottom, 0px))',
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
                            bottom: 'calc(24px + var(--sr-vv-bottom, 0px))',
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
                                : `${undoDelete.count} carnets supprimés`}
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

            {/* CSS */}
            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
                @keyframes fadeIn { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:translateY(0); } }

                /* ── Galerie des modèles de raid ── */
                .sr-home-header-new {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 5px;
                    height: 34px;
                    padding: 0 12px;
                    border: none;
                    border-radius: 9px;
                    background: #ABF1BA;
                    color: #0d2417;
                    font-family: inherit;
                    font-size: 12px;
                    font-weight: 700;
                    white-space: nowrap;
                    flex-shrink: 0;
                    cursor: pointer;
                    transition: background-color 100ms ease, transform 150ms ease-out;
                }
                .sr-home-header-new:active { transform: scale(0.98); }
                @media (hover: hover) {
                    .sr-home-header-new:hover { background: #c4f7cd; color: #0d2417; }
                }
                @media (max-width: 640px) {
                    .sr-home-header-new {
                        height: 44px;
                        padding: 0 10px;
                        font-size: 12px;
                        border-radius: 10px;
                        gap: 4px;
                    }
                    .sr-home-header-new svg { width: 12px; height: 12px; }
                }
                @media (max-width: 360px) {
                    .sr-home-brand-name { display: none !important; }
                }
                .sr-gallery-main {
                    flex: 1;
                    width: 100%;
                    min-width: 0;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    padding: clamp(32px, 5vw, 56px) clamp(16px, 3vw, 28px) 56px;
                }
                .sr-gallery-inner {
                    width: 100%;
                    max-width: 1360px;
                    margin: 0 auto;
                    display: flex;
                    flex-direction: column;
                    min-width: 0;
                }
                .sr-gallery-head {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 16px;
                    margin-bottom: 26px;
                    min-width: 0;
                }
                .sr-gallery-title {
                    margin: 0;
                    min-width: 0;
                    font-size: clamp(24px, 2.6vw, 32px);
                    font-weight: 650;
                    line-height: 1.15;
                    letter-spacing: -0.025em;
                    color: var(--text-primary);
                    text-wrap: balance;
                    overflow-wrap: anywhere;
                }
                .sr-gallery-models {
                    width: 100%;
                    min-width: 0;
                }
                .sr-gallery-models-summary {
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    min-height: 36px;
                    padding: 4px 2px;
                    list-style: none;
                    cursor: pointer;
                    user-select: none;
                    color: var(--text-secondary);
                    border-radius: 6px;
                }
                .sr-gallery-models-summary::-webkit-details-marker { display: none; }
                .sr-gallery-models-summary::marker { content: ''; }
                .sr-gallery-section-title {
                    margin: 0;
                    font-size: 13.5px;
                    font-weight: 650;
                    letter-spacing: -0.005em;
                    color: var(--text-secondary);
                }
                .sr-gallery-models-chev {
                    flex-shrink: 0;
                    transition: transform 140ms ease;
                }
                .sr-gallery-models[open] .sr-gallery-models-chev { transform: rotate(180deg); }
                .sr-gallery-models-body {
                    margin-top: 14px;
                    width: 100%;
                    min-width: 0;
                }
                .sr-template-grid {
                    width: 100%;
                    min-width: 0;
                }
                .sr-template-grid > .project-card {
                    min-height: 0;
                }
                .sr-gallery-blank {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 7px;
                    height: 38px;
                    padding: 0 15px;
                    background: rgba(171, 241, 186, 0.12);
                    border: none;
                    border-radius: 9px;
                    color: var(--accent-hover, #ABF1BA);
                    font-family: inherit;
                    font-size: 12.5px;
                    font-weight: 650;
                    cursor: pointer;
                    white-space: nowrap;
                    flex-shrink: 0;
                    transition: background-color 100ms ease, color 100ms ease, transform 150ms ease-out;
                }
                .sr-gallery-blank--top {
                    align-self: flex-start;
                    height: 40px;
                    padding: 0 16px;
                    background: #ABF1BA;
                    color: #0d2417;
                    font-size: 13px;
                    font-weight: 700;
                    border-radius: 10px;
                }
                .sr-gallery-blank:active {
                    transform: scale(0.98);
                }
                .sr-launch-carnets {
                    margin-top: 34px;
                    width: 100%;
                    min-width: 0;
                }
                .sr-launch-carnets-summary {
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    min-height: 36px;
                    padding: 4px 2px;
                    list-style: none;
                    cursor: pointer;
                    user-select: none;
                    color: var(--text-secondary);
                    border-radius: 6px;
                }
                .sr-launch-carnets-summary::-webkit-details-marker { display: none; }
                .sr-launch-carnets-summary::marker { content: ''; }
                .sr-launch-carnets-title {
                    display: inline-flex;
                    align-items: center;
                    margin: 0;
                    color: inherit;
                    font-size: 13.5px;
                    font-weight: 650;
                    letter-spacing: -0.005em;
                }
                .sr-launch-carnets-chev {
                    flex-shrink: 0;
                    transition: transform 140ms ease;
                }
                .sr-launch-carnets[open] .sr-launch-carnets-chev { transform: rotate(180deg); }
                .sr-launch-carnets-body {
                    display: flex;
                    flex-direction: column;
                    gap: 14px;
                    margin-top: 14px;
                    min-width: 0;
                }
                .sr-launch-carnets:not([open]) .sr-launch-carnets-body {
                    display: none;
                }
                .project-card-preview {
                    height: 176px !important;
                }
                /* Manifeste : pas de remontée au survol, pas de glow, pas de contour. */
                .sr-gallery-main .sr-marketplace-card:hover,
                .sr-gallery-main .project-card:hover,
                .sr-gallery-main .sr-template-card:hover {
                    transform: none !important;
                    box-shadow: none !important;
                }
                .sr-template-card { border: none !important; }
                .sr-template-card--clickable:focus-visible {
                    outline: 2px solid var(--accent-default);
                    outline-offset: 2px;
                }
                .sr-home-topbar .sr-btn-neutral { border: none !important; background: var(--bg-surface); }
                .sr-gallery-main .proj-action-btn:hover {
                    background: rgba(171, 241, 186, 0.22) !important;
                    color: var(--accent-hover, #ABF1BA) !important;
                }
                @media (hover: hover) {
                    .sr-gallery-blank:hover {
                        background: rgba(171, 241, 186, 0.2);
                        color: var(--accent-hover, #ABF1BA);
                    }
                    .sr-gallery-blank--top:hover {
                        background: #c4f7cd;
                        color: #0d2417;
                    }
                    .sr-gallery-models-summary:hover,
                    .sr-launch-carnets-summary:hover { color: var(--text-primary); }
                }
                @media (max-width: 640px) {
                    .sr-gallery-main { padding: 24px 14px 88px; }
                    .sr-gallery-head {
                        margin-bottom: 20px;
                        gap: 10px;
                        align-items: flex-start;
                    }
                    .sr-gallery-title {
                        font-size: clamp(21px, 5.8vw, 26px);
                        line-height: 1.18;
                    }
                    .sr-home-header-new {
                        display: none !important;
                    }
                    .sr-gallery-blank--top {
                        position: fixed;
                        right: max(16px, env(safe-area-inset-right, 16px));
                        bottom: max(16px, env(safe-area-inset-bottom, 16px));
                        z-index: 1200;
                        height: 46px;
                        padding: 0 18px;
                        border-radius: 999px;
                        corner-shape: var(--corner-round, round);
                        font-size: 13.5px;
                        box-shadow: 0 8px 22px rgba(0, 0, 0, 0.38);
                    }
                    .sr-gallery-blank {
                        height: 44px;
                        padding: 0 16px;
                        font-size: 13px;
                    }
                    .project-card-preview { height: 176px !important; }
                    .sr-template-grid {
                        display: flex !important;
                        flex-direction: row;
                        gap: 12px;
                        overflow-x: auto;
                        scroll-snap-type: x mandatory;
                        -webkit-overflow-scrolling: touch;
                        scrollbar-width: none;
                        margin: 0 -14px;
                        padding: 0 14px 4px;
                    }
                    .sr-template-grid::-webkit-scrollbar { display: none; }
                    .sr-template-grid > .sr-template-card {
                        flex: 0 0 68%;
                        min-width: 0;
                        scroll-snap-align: start;
                    }
                    .sr-launch-carnets { margin-top: 28px; }
                    .sr-launch-carnets-summary { min-height: 44px; }
                }
                @media (max-width: 360px) {
                    .sr-gallery-main { padding-left: 12px; padding-right: 12px; }
                    .sr-gallery-head { gap: 8px; }
                    .sr-gallery-blank--top {
                        right: max(12px, env(safe-area-inset-right, 12px));
                        bottom: max(12px, env(safe-area-inset-bottom, 12px));
                        padding: 0 16px;
                        font-size: 13px;
                    }
                }

                /* Case à cocher de sélection : positionnée discrètement sans décaler l'aperçu. */
                .project-card .project-select-checkbox {
                    position: absolute;
                    top: 10px;
                    right: 10px;
                    left: auto;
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
                    .project-card:hover .project-select-checkbox,
                    .project-card:focus-within .project-select-checkbox {
                        opacity: 1;
                        pointer-events: auto;
                    }
                    .project-card:hover .list-doc-icon {
                        opacity: 0;
                    }
                }

                /* Petits écrans tactiles : la case reste accessible sans survol. */
                @media (max-width: 767px) {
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
                @media (max-width: 640px) {
                    .sr-launch-carnets .project-card .proj-action-btn {
                        min-width: 44px;
                        height: 44px !important;
                        padding: 0 9px;
                    }
                    .sr-launch-carnets .project-card-meta-row {
                        min-height: 52px;
                        padding: 4px 10px;
                    }
                    .sr-launch-carnets .project-card-meta-row .sr-project-action-label,
                    .sr-launch-carnets .project-card-meta-row .actionLabel {
                        display: inline;
                    }
                }
                @supports (corner-shape: superellipse(2)) {
                    .sr-home-header-new { border-radius: 17px; }
                    .sr-gallery-models-summary,
                    .sr-launch-carnets-summary { border-radius: 12px; }
                    .sr-gallery-blank { border-radius: 18px; }
                    .sr-gallery-blank--top { border-radius: 19px; }
                    @media (max-width: 640px) {
                        .sr-home-header-new { border-radius: 20px; }
                        .sr-gallery-blank--top { border-radius: 999px; }
                    }
                }
            `}</style>
        </div>
    );
}

/* ── TemplateGalleryCard (même carte et même aperçu qu'un vrai document) ── */
function TemplateGalleryCard({
    template,
    previewData,
    onUse,
}: {
    template: typeof ENIGMA_TEMPLATES[number];
    previewData: ProjectPreviewData;
    onUse: () => void;
}) {
    return (
        <article
            className="sr-marketplace-card project-card sr-template-card sr-template-card--clickable"
            style={{ ...s.card, cursor: 'pointer' }}
            role="button"
            tabIndex={0}
            aria-label={`Ouvrir le modèle : ${template.title}`}
            onClick={onUse}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onUse();
                }
            }}
        >
            <div className="project-card-preview" style={s.cardPreview}>
                <ProjectVisualPreview
                    preview={previewData}
                    title={template.title}
                    compact
                    maxCodes={3}
                />
            </div>

            <div className="sr-template-meta-row" style={s.cardGridBody}>
                <span style={s.templateMeta}>{template.meta}</span>
                <span style={s.previewStatusPill} aria-label={`Catégorie : ${template.badge}`} title={template.badge}>
                    {template.badge}
                </span>
            </div>
        </article>
    );
}

/* ── GhostProjectCard (état vide = emplacement de première carte) ─────── */
function GhostProjectCard({ onCreate, variant }: { onCreate: () => void; variant: 'grid' | 'list' }) {
    return (
        <button
            type="button"
            className={`sr-project-ghost${variant === 'list' ? ' sr-project-ghost--list' : ''}`}
            onClick={onCreate}
            aria-label="Rédiger un nouveau carnet"
        >
            <span className="sr-project-ghost-plus"><Plus size={22} aria-hidden="true" /></span>
            <span className="sr-project-ghost-title">Rédiger un nouveau carnet</span>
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
            <span className="sr-project-ghost-title">Aucun carnet partagé avec vous</span>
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
                Voir mes carnets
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
    previewData?: ProjectPreviewData | null;
    previewError?: string | null;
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

function ProjectCard({ project: p, onOpen, onCopyLink, onDelete, copied, previewText, previewData, previewError, selected, onSelect, nowMs, variant, onToggleSelection, mode = 'project', templateBadge, onUseTemplate }: CardProps) {
    const isTemplate = mode === 'template';
    const displayTitle = getCarnetDisplayTitle(p.title);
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
                    aria-label={`Sélectionner ${displayTitle}`}
                />
                )}

                <button type="button" onClick={handleCardClick} className="sr-project-main" style={s.listMain} title={displayTitle}>
                    <span style={s.listTextCol}>
                        <span style={s.listTitle}>{displayTitle}</span>
                        {(previewData?.text || previewText) && (
                            <span className="sr-project-excerpt" style={s.listExcerpt}>
                                {stripLeadingTitle(previewData?.text || previewText || '', displayTitle).slice(0, 140)}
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
                                <span style={{ ...s.actionLabel, color: 'var(--accent-default)' }}>Modèle</span>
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
                                    aria-label={copied ? 'Lien copié' : `Copier le lien de ${displayTitle}`}
                                    onClick={onCopyLink}
                                >
                                    {copied ? <Check size={14} aria-hidden="true" style={{ color: 'var(--semantic-green)' }} /> : <CopyPlus size={14} aria-hidden="true" />}
                                    <span className="sr-project-action-label" style={s.actionLabel}>{copied ? 'Copié' : 'Copier le lien'}</span>
                                </button>
                                {p.is_owner && (
                                    <button
                                        type="button"
                                        className="proj-action-btn proj-action-btn--danger"
                                        style={s.actionBtn}
                                        title="Supprimer le carnet"
                                        aria-label={`Supprimer ${displayTitle}`}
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
                aria-label={`Sélectionner ${displayTitle}`}
            />
            )}
            {/* Card preview + open action */}
            <button
                type="button"
                onClick={handleCardClick}
                className="project-card-preview"
                style={s.cardPreview}
            >
                <span
                    style={{
                        position: 'absolute',
                        width: 1,
                        height: 1,
                        padding: 0,
                        margin: -1,
                        overflow: 'hidden',
                        clip: 'rect(0, 0, 0, 0)',
                        whiteSpace: 'nowrap',
                        border: 0,
                    }}
                >
                    {isTemplate ? `Ouvrir le modèle ${displayTitle}. ` : `Ouvrir le carnet ${displayTitle}. `}
                </span>
                <ProjectVisualPreview
                    preview={previewData}
                    fallbackText={previewText}
                    title={displayTitle}
                    compact
                    maxCodes={isTemplate ? 3 : 2}
                    error={previewError}
                />
            </button>

            {/* Card meta: uniquement date + statut + actions */}
            <div className="project-card-meta-row" style={s.cardGridBody}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                    <span className="tabular-nums" style={s.dateText}>{displayDate}</span>
                    {!isTemplate && p.is_public && (
                        <span style={s.previewPrivacy} aria-label="Carnet public" title="Carnet public">
                            <Globe size={9} aria-hidden="true" /> Public
                        </span>
                    )}
                </span>
                <div style={s.actionRow}>
                    {isTemplate ? (
                        <span style={{ ...s.actionLabel, color: 'var(--accent-default)' }}>Ouvrir le modèle</span>
                    ) : (
                        <>
                            <button
                                type="button"
                                className="proj-action-btn"
                                style={s.actionBtn}
                                title={copied ? 'Lien copié' : 'Copier le lien de partage'}
                                aria-label={copied ? 'Lien copié' : `Copier le lien de ${displayTitle}`}
                                onClick={onCopyLink}
                            >
                                {copied ? <Check size={14} aria-hidden="true" style={{ color: 'var(--semantic-green)' }} /> : <CopyPlus size={14} aria-hidden="true" />}
                            </button>
                            {p.is_owner && (
                                <button
                                    type="button"
                                    className="proj-action-btn proj-action-btn--danger"
                                    style={s.actionBtn}
                                    title="Supprimer le carnet"
                                    aria-label={`Supprimer ${displayTitle}`}
                                    onClick={onDelete}
                                >
                                    <Trash size={15} aria-hidden="true" />
                                </button>
                            )}
                        </>
                    )}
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
                marginTop: '16px', paddingTop: '12px',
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
        minHeight: 'var(--sr-vvh, 100dvh)',
        width: '100%',
        maxWidth: '100%',
        overflowX: 'clip',
        paddingTop: 'calc(52px + env(safe-area-inset-top, 0px))',
        boxSizing: 'border-box',
        background: 'var(--bg-base)',
        color: 'var(--text-default)',
        fontFamily: 'var(--font-ui)',
        display: 'flex',
        flexDirection: 'column',
    },

    // ── Top bar (52px, alignée sur la Marketplace) ──
    topBar: {
        height: 'calc(52px + env(safe-area-inset-top, 0px))',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingLeft: 'max(clamp(16px, 3vw, 28px), env(safe-area-inset-left, 0px))',
        paddingRight: 'max(clamp(16px, 3vw, 28px), env(safe-area-inset-right, 0px))',
        boxSizing: 'border-box',
        background: 'var(--bg-dark)',
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        width: '100%',
        zIndex: 200,
        flexShrink: 0,
    },
    topBarInner: {
        width: '100%',
        maxWidth: '1360px',
        height: '100%',
        margin: '0 auto',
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
    // ── Lanceur : deux activités principales, puis outils compacts ──
    flowSection: {
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
    },
    featuredGrid: {
        display: 'grid',
        gap: '12px',
    },
    featuredCard: {
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        borderRadius: '14px',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        overflow: 'hidden',
    },
    featuredPreview: {
        position: 'relative',
        height: '148px',
        overflow: 'hidden',
        flexShrink: 0,
        background: 'var(--bg-dark)',
    },
    gamePreview: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '14px 18px',
    },
    gameSheet: {
        display: 'flex',
        flexDirection: 'column',
        gap: '7px',
        width: '100%',
        maxWidth: '330px',
        padding: '11px 13px',
        borderRadius: '8px',
        background: '#f1ede4',
        color: '#18181b',
        boxShadow: '0 8px 22px rgba(0, 0, 0, 0.22)',
        fontFamily: 'var(--font-ui)',
    },
    gameSheetHead: {
        display: 'flex',
        alignItems: 'center',
        gap: '7px',
        minWidth: 0,
    },
    gameSheetBadge: {
        flexShrink: 0,
        padding: '2px 6px',
        borderRadius: '4px',
        background: 'rgba(21, 128, 61, 0.1)',
        color: '#14532d',
        fontSize: '9.5px',
        fontWeight: 700,
    },
    gameSheetTitle: {
        minWidth: 0,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        fontSize: '12px',
        fontWeight: 700,
        color: '#18181b',
    },
    gameSheetText: {
        margin: 0,
        display: '-webkit-box',
        WebkitLineClamp: 4,
        WebkitBoxOrient: 'vertical',
        overflow: 'hidden',
        fontSize: '10.5px',
        lineHeight: 1.45,
        color: '#52525b',
    },
    featuredPreviewImg: {
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        display: 'block',
    },
    routeOverlay: {
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        filter: 'drop-shadow(0 1px 3px rgba(0, 0, 0, 0.7))',
    },
    featuredBody: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        padding: '12px 14px 14px',
        minWidth: 0,
    },
    featuredText: {
        display: 'flex',
        flexDirection: 'column',
        gap: '3px',
        minWidth: 0,
    },
    featuredTitle: {
        margin: 0,
        fontSize: '15px',
        fontWeight: 700,
        lineHeight: 1.25,
        letterSpacing: '-0.01em',
        color: 'var(--text-primary)',
    },
    featuredCue: {
        fontSize: '11px',
        lineHeight: 1.35,
        color: 'var(--text-dim)',
    },
    featuredAction: {
        flexShrink: 0,
        padding: '0 14px',
        fontSize: '12px',
        gap: '6px',
    },
    toolList: {
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '12px',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        overflow: 'hidden',
    },
    toolRow: {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '10px',
        minWidth: 0,
    },
    toolRowPreparing: {
        opacity: 0.72,
    },
    toolThumb: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '76px',
        height: '46px',
        flexShrink: 0,
        borderRadius: '6px',
        background: 'var(--bg-dark)',
        overflow: 'hidden',
    },
    toolThumbPreparing: {
        filter: 'grayscale(1)',
    },
    toolThumbImg: {
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        display: 'block',
    },
    toolInfo: {
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
        minWidth: 0,
        flex: 1,
    },
    toolTitle: {
        margin: 0,
        fontSize: '13px',
        fontWeight: 650,
        lineHeight: 1.25,
        color: 'var(--text-primary)',
    },
    toolCue: {
        fontSize: '11px',
        lineHeight: 1.35,
        color: 'var(--text-dim)',
    },
    titleLine: {
        display: 'flex',
        alignItems: 'center',
        gap: '7px',
        flexWrap: 'wrap',
        minWidth: 0,
    },
    formatChip: {
        flexShrink: 0,
        padding: '1px 6px',
        borderRadius: '4px',
        border: '1px solid var(--border-subtle)',
        background: 'var(--bg-elevated)',
        color: 'var(--text-secondary)',
        fontSize: '9.5px',
        fontWeight: 700,
        letterSpacing: '0.03em',
        lineHeight: 1.5,
        whiteSpace: 'nowrap',
    },
    toolAction: {
        flexShrink: 0,
        padding: '0 11px',
        fontSize: '11.5px',
        gap: '5px',
    },
    toolStatus: {
        flexShrink: 0,
        padding: '3px 9px',
        borderRadius: 'var(--sr-nested-pill-r, 999px)',
        background: 'var(--bg-elevated)',
        border: '1px solid var(--border-subtle)',
        fontSize: '10.5px',
        fontWeight: 650,
        color: 'var(--text-secondary)',
        whiteSpace: 'nowrap',
    },

    // ── Exemples de grands jeux et codes ──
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
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: '3px',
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
        display: '-webkit-box',
        WebkitLineClamp: 3,
        WebkitBoxOrient: 'vertical',
        overflow: 'hidden',
        fontSize: '10.5px',
        lineHeight: 1.35,
        color: 'var(--text-dim)',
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
        lineHeight: 1.3,
    },
    guestHeader: {
        display: 'flex',
        alignItems: 'flex-start',
        gap: '12px',
        minWidth: 0,
    },
    guestTitleBlock: {
        minWidth: 0,
    },
    guestTitleStrong: {
        fontSize: '14px',
        fontWeight: 700,
        color: 'var(--accent-default)',
        lineHeight: 1.3,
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
        fontSize: '9.5px',
        fontWeight: 700,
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
        height: '176px',
        width: '100%',
        padding: 0,
        border: 'none',
        background: '#f1ede4',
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
    },
    previewPrivacy: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '3px 8px',
        borderRadius: 'var(--sr-card-badge-r, 999px)',
        background: 'rgba(171, 241, 186, 0.14)',
        color: '#ABF1BA',
        fontSize: '10px',
        fontWeight: 700,
        lineHeight: 1.2,
        whiteSpace: 'nowrap',
    },
    previewStatusPill: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '3px 9px',
        borderRadius: 'var(--sr-card-badge-r, 999px)',
        background: 'rgba(171, 241, 186, 0.14)',
        color: '#ABF1BA',
        fontSize: '10px',
        fontWeight: 700,
        lineHeight: 1.2,
        whiteSpace: 'nowrap',
        maxWidth: '100%',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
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
        fontFamily: 'var(--font-heading, "Adwaita Sans", Cantarell, system-ui, sans-serif)',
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
        justifyContent: 'flex-end',
    },
    templateMeta: {
        fontFamily: 'var(--font-ui)',
        fontSize: '11px',
        fontWeight: 500,
        lineHeight: 1.35,
        color: 'var(--text-secondary)',
        fontVariantNumeric: 'tabular-nums',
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
    cardGridBody: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        padding: '10px',
        minHeight: '40px',
        minWidth: 0,
    },
    dateText: {
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        fontSize: '11.5px',
        color: 'var(--text-secondary)',
        fontFamily: 'var(--font-ui)',
        whiteSpace: 'nowrap',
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
};
