import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
    Bell, 
    Settings, 
    Maximize2, 
    Minus, 
    X, 
    PanelLeft, 
    PanelRight,
    PanelBottom,
    Map as MapIcon,
    Type,
    Columns,
    Cloud,
    CloudOff,
    Loader2,
    User,
    LogOut,
    FolderOpen,
    Search,
    Share2,
    Copy,
    Eye,
    Globe,
    Lock,
    Menu,
    ChevronDown,
    ChevronRight,
    Download,
    FileText,
    Boxes,
    Sparkles,
    Pencil,
    Undo2,
    Redo2,
    ArrowLeft
} from 'lucide-react';
import MarketplaceLogoIcon from '../marketplace/MarketplaceLogoIcon';
import AICopilotModal from '../panels/AICopilotModal';
import { useApp } from '../../AppContext';
import { useAuth } from '../../AuthContext';
import { useViewport } from '../../hooks';
import { StateManager } from '../../logic/StateManager';
import type { ViewMode, SectionId } from '../../App';

interface MenuBarProps {
    onSearch?: (query: string) => void;
    onToggleSidebar?: (side: 'left' | 'right') => void;
    rightSidebarOpen?: boolean;
    viewMode?: ViewMode;
    onViewModeChange?: (mode: ViewMode) => void;
    onExport?: () => void;
    onPreferencesOpen?: () => void;
    onSetRightSection?: (id: SectionId) => void;
    onOpenCommandPalette?: () => void;
    onOpenMarketplace?: () => void;
    marketplaceActive?: boolean;
}

export default function MenuBar({ onToggleSidebar, rightSidebarOpen, viewMode = 'map', onViewModeChange, onExport, onPreferencesOpen, onSetRightSection, onOpenCommandPalette, onOpenMarketplace, marketplaceActive = false }: MenuBarProps) {
    const { state, dispatch } = useApp();
    const { 
        user, 
        isGuest, 
        isAuthenticated, 
        cloudSyncStatus, 
        cloudProjectId,
        currentProjectRole,
        setAuthModalOpen, 
        setProjectsModalOpen, 
        setShareModalOpen,
        makeEditableCopy,
        saveToCloudNow, 
        logout,
        newProject 
    } = useAuth();

    const navigate = useNavigate();
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const userMenuRef = useRef<HTMLDivElement>(null);
    const [openMenu, setOpenMenu] = useState<string | null>(null);
    const [showNotifHistory, setShowNotifHistory] = useState(false);
    const [updateStatus, setUpdateStatus] = useState<'idle' | 'checking' | 'available' | 'downloading' | 'downloaded'>('idle');
    const [updateProgress, setUpdateProgress] = useState(0);
    const [updateInfo, setUpdateInfo] = useState<any>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const measureSpanRef = useRef<HTMLSpanElement>(null);
    const titleInputRef = useRef<HTMLInputElement>(null);

    const [titleInput, setTitleInput] = useState(state.document_title || 'Document sans titre');
    const [titleWidth, setTitleWidth] = useState(180);
    const [titleMenuOpen, setTitleMenuOpen] = useState(false);
    const [readOnlyHover, setReadOnlyHover] = useState(false);
    const [compactMenuOpen, setCompactMenuOpen] = useState(false);

    const { isMobile, isTablet, width } = useViewport();
    const compactSearch = width < 1100;
    const compactMenus = width < 980;
    const showShareLabel = width >= 900;
    const showExportLabel = width >= 900;
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [expandedMobileMenu, setExpandedMobileMenu] = useState<string | null>(null);
    const [aiModalOpen, setAiModalOpen] = useState(false);
    const [aiModalTab, setAiModalTab] = useState<'narrative' | 'riddles' | 'safety' | 'mcp' | 'config'>('narrative');

    useEffect(() => {
        setTitleInput(state.document_title || 'Document sans titre');
    }, [state.document_title]);

    useEffect(() => {
        if (measureSpanRef.current) {
            const w = measureSpanRef.current.offsetWidth;
            setTitleWidth(Math.max(140, Math.min(360, w + 16)));
        }
    }, [titleInput]);

    const handleCommitTitle = useCallback(() => {
        const clean = titleInput.trim() || 'Document sans titre';
        setTitleInput(clean);
        if (clean !== state.document_title) {
            dispatch({ type: 'SET_DOCUMENT_TITLE', title: clean });
        }
    }, [titleInput, state.document_title, dispatch]);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setOpenMenu(null);
                setShowNotifHistory(false);
                setTitleMenuOpen(false);
                setCompactMenuOpen(false);
            }
            if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
                setUserMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const isManualCheck = useRef(false);

    useEffect(() => {
        const electron = (window as any).electronAPI;
        if (!electron) return;

        // Listen for native Electron menu actions (shortcuts triggered from native menu)
        const unsubMenu = electron.onMenuAction((action: string) => {
            if (action === 'new') menus['Fichier'][0].action();
            else if (action === 'open') menus['Fichier'][1].action();
            else if (action === 'save') menus['Fichier'][3].action();
            else if (action === 'save-as') menus['Fichier'][4].action();
            else if (action === 'undo') dispatch({ type: 'UNDO' });
            else if (action === 'redo') dispatch({ type: 'REDO' });
        });

        const unsubUC = electron.onUpdateChecking(() => {
            setUpdateStatus('checking');
        });

        const unsubUA = electron.onUpdateAvailable((info: any) => {
            isManualCheck.current = false;
            setUpdateStatus('available');
            setUpdateInfo(info);
        });

        const unsubUNA = electron.onUpdateNotAvailable(() => {
            if (isManualCheck.current) {
                dispatch({ type: 'ADD_NOTIFICATION', message: 'ScoutRaider est à jour !', notifType: 'info' });
                isManualCheck.current = false;
            }
            setUpdateStatus('idle');
        });

        const unsubUE = electron.onUpdateError((err: string) => {
            if (isManualCheck.current) {
                if (err === 'DEV_MODE') {
                    dispatch({ type: 'ADD_NOTIFICATION', message: 'Mises à jour indisponibles en mode développement.', notifType: 'info' });
                } else {
                    dispatch({ type: 'ADD_NOTIFICATION', message: 'Erreur lors de la recherche de mises à jour.', notifType: 'error' });
                }
                isManualCheck.current = false;
            }
            setUpdateStatus('idle');
        });

        const unsubUP = electron.onUpdateProgress((progress: any) => {
            setUpdateStatus('downloading');
            setUpdateProgress(Math.round(progress.percent || 0));
        });

        const unsubUD = electron.onUpdateDownloaded(() => {
            setUpdateStatus('downloaded');
        });

        // Trigger auto-check if enabled
        if (state.auto_check_updates) {
            setTimeout(() => {
                electron.checkForUpdates();
            }, 3000);
        }

        return () => {
            unsubMenu();
            unsubUC();
            unsubUA();
            unsubUNA();
            unsubUE();
            unsubUP();
            unsubUD();
        };
    }, [dispatch]);

    // Global keyboard shortcuts (for browser dev or when native menu misses it)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey || e.metaKey) {
                switch(e.key.toLowerCase()) {
                    case 'e':
                        e.preventDefault();
                        onExport?.();
                        break;
                    case 'i':
                        e.preventDefault();
                        setAiModalOpen(true);
                        break;
                    case 's':
                        e.preventDefault();
                        if (e.shiftKey) menus['Fichier'][4].action(); // Save as
                        else menus['Fichier'][3].action(); // Save
                        break;
                    case 'n':
                        e.preventDefault();
                        menus['Fichier'][0].action(); // New
                        break;
                    case 'o':
                        e.preventDefault();
                        menus['Fichier'][1].action(); // Open
                        break;
                    case 'z':
                        e.preventDefault();
                        if (e.shiftKey) dispatch({ type: 'REDO' });
                        else dispatch({ type: 'UNDO' });
                        break;
                    case 'y':
                        e.preventDefault();
                        dispatch({ type: 'REDO' });
                        break;
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [dispatch, state]);

    const toggleMenu = (menuName: string) => {
        setOpenMenu(prev => prev === menuName ? null : menuName);
    };

    const handleAction = (action: () => void) => {
        action();
        setOpenMenu(null);
    };

    const menus: Record<string, any[]> = {
        'Fichier': [
            { label: 'Nouveau Projet', shortcut: 'Ctrl+N', action: () => {
                newProject();
                navigate('/d/new');
                dispatch({ type: 'ADD_NOTIFICATION', message: 'Nouveau projet créé.', notifType: 'info' });
            }},
            { label: 'Ouvrir Projet...', shortcut: 'Ctrl+O', action: async () => {
                const loaded = await StateManager.loadProject();
                if (loaded) {
                    dispatch({ type: 'LOAD_PROJECT', state: loaded });
                    dispatch({ type: 'ADD_NOTIFICATION', message: 'Projet chargé.', notifType: 'info' });
                }
            }},
            { label: 'Importer Projet...', action: async () => {
                const loaded = await StateManager.loadProject();
                if (loaded) {
                    dispatch({ type: 'LOAD_PROJECT', state: loaded });
                    dispatch({ type: 'ADD_NOTIFICATION', message: 'Projet importé.', notifType: 'info' });
                }
            }},
            { divider: true },
            { label: 'Enregistrer', shortcut: 'Ctrl+S', action: async () => {
                dispatch({ type: 'SET_LOADING', isLoading: true, text: 'Enregistrement...' });
                const res = await StateManager.saveProject(state, state.current_filepath || undefined);
                dispatch({ type: 'SET_LOADING', isLoading: false });
                if (res) {
                    if (typeof res === 'object' && res.filepath) {
                        dispatch({ type: 'SET_CURRENT_FILEPATH', filepath: res.filepath });
                    }
                    dispatch({ type: 'ADD_NOTIFICATION', message: 'Projet enregistré.', notifType: 'info' });
                }
            }},
            { label: 'Enregistrer sous...', shortcut: 'Ctrl+Shift+S', action: async () => {
                dispatch({ type: 'SET_LOADING', isLoading: true, text: 'Enregistrement...' });
                const res = await StateManager.saveProject(state, undefined);
                dispatch({ type: 'SET_LOADING', isLoading: false });
                if (res) {
                    if (typeof res === 'object' && res.filepath) {
                        dispatch({ type: 'SET_CURRENT_FILEPATH', filepath: res.filepath });
                    }
                    dispatch({ type: 'ADD_NOTIFICATION', message: 'Projet enregistré sous un nouveau nom.', notifType: 'info' });
                }
            }},
            { divider: true },
            { label: 'Espace Documents (Cloud)...', action: () => {
                if (isGuest) setAuthModalOpen(true);
                else setProjectsModalOpen(true);
            }},
            { label: 'Partager le document...', action: () => {
                if (isGuest) setAuthModalOpen(true);
                else setShareModalOpen(true);
            }},
            { label: 'Créer une copie modifiable', action: () => {
                makeEditableCopy();
            }},
            { label: 'Synchroniser avec le cloud', action: () => {
                if (isGuest) setAuthModalOpen(true);
                else saveToCloudNow();
            }},
            { divider: true },
            { label: 'Exporter...', shortcut: 'Ctrl+E', action: () => onExport?.() },
        ],
        'Édition': [
            { label: 'Annuler', shortcut: 'Ctrl+Z', action: () => dispatch({ type: 'UNDO' }) },
            { label: 'Rétablir', shortcut: 'Ctrl+Y', action: () => dispatch({ type: 'REDO' }) },
        ],
        'Vue': [
            {
                label: `${state.show_stages_on_map ? '✓' : '  '} Étapes sur la carte`,
                action: () => dispatch({ type: 'TOGGLE_STAGES_ON_MAP' })
            },
            {
                label: `${state.show_pois_on_map ? '✓' : '  '} Points d'intérêt (POI)`,
                action: () => dispatch({ type: 'TOGGLE_POIS_ON_MAP' })
            },
            {
                label: `${state.show_dangers_on_map ? '✓' : '  '} Coloration danger des tracés`,
                action: () => dispatch({ type: 'TOGGLE_DANGERS_ON_MAP' })
            },
            { divider: true },
            {
                label: `${state.show_azimuth_arrows ? '✓' : '  '} Flèches d'azimut`,
                action: () => dispatch({ type: 'TOGGLE_AZIMUTH_ARROWS' })
            },
            { divider: true },
            { label: 'Carte seule', shortcut: 'Alt+1', action: () => onViewModeChange?.('map') },
            { label: 'Texte seul', shortcut: 'Alt+2', action: () => onViewModeChange?.('text') },
            { label: 'Vue côte à côte', shortcut: 'Alt+3', action: () => onViewModeChange?.('split') },
        ],
        'IA & MCP': [
            { label: 'Ouvrir le Copilote de Raid...', shortcut: 'Ctrl+I', action: () => { setAiModalTab('narrative'); setAiModalOpen(true); } },
            { label: 'Scénariser le raid (thème & récits)...', action: () => { setAiModalTab('narrative'); setAiModalOpen(true); } },
            { label: 'Créer des énigmes codées...', action: () => { setAiModalTab('riddles'); setAiModalOpen(true); } },
            { label: 'Auditer la sécurité topographique...', action: () => { setAiModalTab('safety'); setAiModalOpen(true); } },
            { divider: true },
            { label: 'Connecteurs & Serveur MCP...', action: () => { setAiModalTab('mcp'); setAiModalOpen(true); } },
            { label: 'Configuration Fournisseurs IA...', action: () => { setAiModalTab('config'); setAiModalOpen(true); } },
        ],
        'Marketplace': [
            { label: 'Ouvrir la Marketplace & Hub...', shortcut: 'Ctrl+M', action: () => onOpenMarketplace?.() },
            { divider: true },
            { label: 'Fonds de carte...', action: () => { onSetRightSection?.('maps'); onToggleSidebar?.('right'); } },
            { label: 'Codes & Énigmes...', action: () => { onSetRightSection?.('modules'); onToggleSidebar?.('right'); } },
            { label: 'Règles de raid & Difficulté...', action: () => { onSetRightSection?.('orchestration'); onToggleSidebar?.('right'); } },
            { label: 'Thèmes & Récits...', action: () => { onSetRightSection?.('themes'); onToggleSidebar?.('right'); } },
            { divider: true },
            { label: 'Documentation & Catalogue des codes...', action: () => window.dispatchEvent(new CustomEvent('scoutraider:open-catalog', { detail: { tab: 'catalog' } })) },
            { label: 'Banc de test des codes...', action: () => window.dispatchEvent(new CustomEvent('scoutraider:open-catalog', { detail: { tab: 'workbench' } })) },
            { label: 'Ma Bibliothèque synchronisée...', action: () => onOpenMarketplace?.() },
        ],
        'Aide': [
            { label: 'Documentation & Catalogue des codes...', shortcut: 'F1', action: () => window.dispatchEvent(new CustomEvent('scoutraider:open-catalog', { detail: { tab: 'catalog' } })) },
            { label: 'Banc de test en direct (codes)...', action: () => window.dispatchEvent(new CustomEvent('scoutraider:open-catalog', { detail: { tab: 'workbench' } })) },
            { divider: true },
            { label: 'Vérifier les mises à jour...', action: async () => {
                if ((window as any).electronAPI) {
                    isManualCheck.current = true;
                    dispatch({ type: 'ADD_NOTIFICATION', message: 'Recherche de mises à jour...', notifType: 'info' });
                    try {
                        const result = await (window as any).electronAPI.checkForUpdates();
                        if (result && result.error) {
                            // Error is already handled by the onUpdateError listener, 
                            // but we can add extra logic here if needed.
                        }
                    } catch (e) {
                        console.error("Check for updates failed", e);
                    }
                } else {
                    dispatch({ type: 'ADD_NOTIFICATION', message: 'Indisponible dans le navigateur.', notifType: 'warning' });
                }
            }},
            { label: 'Console de développement', shortcut: 'F12', action: () => {
                if ((window as any).electronAPI) {
                    (window as any).electronAPI.toggleDevTools();
                } else {
                    dispatch({ type: 'ADD_NOTIFICATION', message: 'Indisponible dans le navigateur.', notifType: 'warning' });
                }
            }},
            { divider: true },
            { label: 'Guide du Raid', shortcut: 'F1', action: () => {
                window.open('https://github.com/bastonus/ScoutRaider/wiki', '_blank');
            }},
            { label: 'Suggestions & Feedback', action: () => {
                window.open('https://github.com/bastonus/ScoutRaider/issues/new', '_blank');
            }},
            { divider: true },
            { label: 'À propos', action: async () => {
                let version = typeof __APP_VERSION__ !== 'undefined' ? `v${__APP_VERSION__}` : 'v0.3.3-beta';
                if ((window as any).electronAPI) {
                    try {
                        version = `v${await (window as any).electronAPI.getAppVersion()}`;
                    } catch {}
                }
                dispatch({ type: 'ADD_NOTIFICATION', message: `ScoutRaider Suite ${version}`, notifType: 'info' });
            }},
        ]
    };

    const handleWindowControl = (action: string) => {
        (window as any).electronAPI?.windowControl(action);
    };

    const syncLabel = isGuest
        ? 'Mode invité — non synchronisé'
        : cloudSyncStatus === 'saving'
            ? 'Enregistrement en cours…'
            : cloudSyncStatus === 'error'
                ? 'Erreur de synchronisation'
                : 'Synchronisé avec le cloud';

    const focusTitle = () => {
        setTitleMenuOpen(false);
        titleInputRef.current?.focus();
        titleInputRef.current?.select();
    };

    const desktopMenuEntries = Object.entries(menus).filter(([name]) => name !== 'Marketplace');

    return (
        <header className="menu-bar" style={{
            height: isMobile ? 'auto' : '48px',
            userSelect: 'none',
            background: 'var(--bg-dark)',
            borderBottom: '1px solid var(--glass-border)',
            display: 'flex',
            flexDirection: isMobile ? 'column' : 'row',
            alignItems: isMobile ? 'stretch' : 'center',
            padding: isMobile ? '0' : '0 12px',
            gap: isMobile ? 0 : '10px',
            justifyContent: isMobile ? 'flex-start' : 'space-between',
            zIndex: 2000,
        } as React.CSSProperties & { WebkitAppRegion: string }}>
{/* @ts-ignore WebkitAppRegion is Electron-specific */}

            {isMobile ? (
                <>
                    {/* ═══ MOBILE ROW 1: Logo+Titre à gauche, Partage+Profil à droite ═══ */}
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        width: '100%',
                        height: '48px',
                        padding: '0 10px',
                        boxSizing: 'border-box',
                        WebkitAppRegion: 'no-drag'
                    } as any}>
                        {/* Gauche: Logo + Titre + Cloud */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1, marginRight: '8px' }}>
                            <button
                                type="button"
                                onClick={() => navigate('/projects')}
                                title="Retour aux projets"
                                aria-label="Retour aux projets"
                                className="sr-header-action"
                                style={{ width: 'auto', padding: '0 5px', gap: '3px' }}
                            >
                                <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
                                <MarketplaceLogoIcon size={24} />
                            </button>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', minWidth: 0, flex: 1 }}>
                                <input
                                    type="text"
                                    value={titleInput}
                                    onChange={(e) => setTitleInput(e.target.value)}
                                    onBlur={handleCommitTitle}
                                    onFocus={(e) => e.target.select()}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') e.currentTarget.blur();
                                        else if (e.key === 'Escape') { setTitleInput(state.document_title || 'Document sans titre'); e.currentTarget.blur(); }
                                    }}
                                    title={`Renommer le document · ${syncLabel}`}
                                    placeholder="Document sans titre"
                                    style={{
                                        flex: 1, minWidth: 0, height: '26px',
                                        background: 'transparent', border: '1px solid transparent',
                                        borderRadius: '6px', color: '#ffffff', fontSize: '14.5px',
                                        fontWeight: 600, lineHeight: '22px', padding: '1px 5px',
                                        outline: 'none', cursor: 'text',
                                        transition: 'all 0.15s ease', textOverflow: 'ellipsis',
                                    }}
                                    onMouseEnter={(e) => { if (document.activeElement !== e.currentTarget) { e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.22)'; e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)'; } }}
                                    onMouseLeave={(e) => { if (document.activeElement !== e.currentTarget) { e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.backgroundColor = 'transparent'; } }}
                                    onFocusCapture={(e) => { e.currentTarget.style.borderColor = 'var(--accent-default)'; e.currentTarget.style.backgroundColor = 'rgba(0, 0, 0, 0.35)'; e.currentTarget.style.boxShadow = '0 0 0 2px rgba(171, 241, 186, 0.28)'; e.currentTarget.style.cursor = 'text'; }}
                                    onBlurCapture={(e) => { e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.boxShadow = 'none'; e.currentTarget.style.cursor = 'pointer'; }}
                                />
                                <button
                                    type="button"
                                    className="sr-header-action"
                                    onClick={() => { if (isGuest) setAuthModalOpen(true); else setProjectsModalOpen(true); }}
                                    title={`Connexion cloud : ${syncLabel}`}
                                    aria-label={`État de connexion cloud : ${syncLabel}`}
                                    style={{ width: '26px', height: '26px', borderRadius: '6px', flexShrink: 0 }}
                                >
                                    {isGuest ? (
                                        <CloudOff size={15} color="#FCD34D" aria-hidden="true" />
                                    ) : cloudSyncStatus === 'saving' ? (
                                        <Loader2 size={15} color="var(--accent-hover)" style={{ animation: 'spin 1s linear infinite' }} aria-hidden="true" />
                                    ) : cloudSyncStatus === 'error' ? (
                                        <CloudOff size={15} color="var(--semantic-danger)" aria-hidden="true" />
                                    ) : (
                                        <Cloud size={15} color="var(--accent-default)" aria-hidden="true" />
                                    )}
                                </button>
                                {currentProjectRole === 'viewer' && (
                                    <div style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
                                        <div
                                            title={`${syncLabel} · Toucher pour créer une copie modifiable`}
                                            onClick={() => makeEditableCopy()}
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '4px',
                                                height: '22px',
                                                padding: '0 8px',
                                                borderRadius: 'var(--radius-pill)',
                                                background: 'rgba(245, 158, 11, 0.12)',
                                                border: 'none',
                                                color: '#FCD34D',
                                                fontSize: '10.5px',
                                                fontWeight: 600,
                                                userSelect: 'none',
                                                cursor: 'pointer',
                                                whiteSpace: 'nowrap'
                                            }}
                                        >
                                            <Eye size={11} strokeWidth={2.2} />
                                            <span>Lecture seule</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Droite: Partage + Profil */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                            <button
                                onClick={() => { if (isGuest) setAuthModalOpen(true); else setShareModalOpen(true); }}
                                title="Partager ce document"
                                className="sr-header-action"
                            >
                                <Share2 size={15} aria-hidden="true" />
                            </button>
                            <button
                                onClick={() => setMobileMenuOpen(true)}
                                title={!isGuest && user ? `Menu & Profil : ${user.username}` : "Menu & Connexion"}
                                className="sr-header-action is-avatar"
                                style={{ position: 'relative' }}
                            >
                                {!isGuest && user?.username ? (
                                    <span style={{ fontSize: '11.5px', fontWeight: 600, textTransform: 'uppercase' }}>{user.username.charAt(0)}</span>
                                ) : (
                                    <User size={14} />
                                )}
                                <span style={{
                                    position: 'absolute', top: '4px', right: '4px',
                                    width: '5px', height: '5px', borderRadius: '50%',
                                    background: 'var(--accent-default)',
                                    border: '1.5px solid var(--bg-dark)'
                                }} />
                            </button>
                        </div>
                    </div>

                    {/* ═══ MOBILE ROW 2: Carte / Carnet / Market — full width, compressible ═══ */}
                    <div style={{
                        display: 'flex', alignItems: 'center',
                        width: '100%', padding: '0 8px 6px 8px', boxSizing: 'border-box',
                        WebkitAppRegion: 'no-drag'
                    } as any}>
                        <div style={{
                            display: 'flex', alignItems: 'center', width: '100%',
                            background: 'var(--bg-elevated)', borderRadius: '12px',
                            padding: '3px', border: '1px solid var(--border-subtle)',
                            boxShadow: 'var(--shadow-sm, 0 2px 8px rgba(0,0,0,0.25))', gap: '3px'
                        }}>
                            <button
                                onClick={() => onViewModeChange?.('map')}
                                style={{
                                    flex: '1 1 0', minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    gap: '5px', height: '30px', borderRadius: '9px', border: 'none',
                                    background: viewMode === 'map' && !rightSidebarOpen && !marketplaceActive ? 'var(--accent-default)' : 'transparent',
                                    color: viewMode === 'map' && !rightSidebarOpen && !marketplaceActive ? 'var(--accent-primary-text)' : 'var(--text-dim)',
                                    fontSize: '11.5px', fontWeight: viewMode === 'map' && !rightSidebarOpen && !marketplaceActive ? 700 : 500,
                                    cursor: 'pointer', transition: 'all 120ms ease',
                                    boxShadow: viewMode === 'map' && !rightSidebarOpen && !marketplaceActive ? '0 2px 8px var(--accent-glow)' : 'none'
                                }}
                            >
                                <MapIcon size={13} strokeWidth={2.2} style={{ flexShrink: 0 }} />
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Carte</span>
                            </button>
                            <button
                                onClick={() => onViewModeChange?.('text')}
                                style={{
                                    flex: '1 1 0', minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    gap: '5px', height: '30px', borderRadius: '9px', border: 'none',
                                    background: viewMode === 'text' && !rightSidebarOpen && !marketplaceActive ? 'var(--accent-default)' : 'transparent',
                                    color: viewMode === 'text' && !rightSidebarOpen && !marketplaceActive ? 'var(--accent-primary-text)' : 'var(--text-dim)',
                                    fontSize: '11.5px', fontWeight: viewMode === 'text' && !rightSidebarOpen && !marketplaceActive ? 700 : 500,
                                    cursor: 'pointer', transition: 'all 120ms ease',
                                    boxShadow: viewMode === 'text' && !rightSidebarOpen && !marketplaceActive ? '0 2px 8px var(--accent-glow)' : 'none'
                                }}
                            >
                                <FileText size={13} strokeWidth={2.2} style={{ flexShrink: 0 }} />
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Carnet</span>
                            </button>
                            <button
                                onClick={() => {
                                    if (onOpenMarketplace) onOpenMarketplace();
                                    else window.dispatchEvent(new CustomEvent('scoutraider:open-marketplace'));
                                }}
                                style={{
                                    flex: '1 1 0', minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    gap: '5px', height: '30px', borderRadius: '9px', border: 'none',
                                    background: (marketplaceActive || rightSidebarOpen) ? 'var(--accent-default)' : 'transparent',
                                    color: (marketplaceActive || rightSidebarOpen) ? 'var(--accent-primary-text)' : 'var(--text-dim)',
                                    fontSize: '11.5px', fontWeight: (marketplaceActive || rightSidebarOpen) ? 700 : 500,
                                    cursor: 'pointer', transition: 'all 120ms ease',
                                    boxShadow: (marketplaceActive || rightSidebarOpen) ? '0 2px 8px var(--accent-glow)' : 'none'
                                }}
                            >
                                <Boxes size={13} strokeWidth={2.2} style={{ flexShrink: 0 }} />
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Market</span>
                            </button>
                        </div>
                    </div>
                </>
            ) : (
                <>
            {/* ═══ DESKTOP LEFT: Logo + Title + Menus ═══ */}
            <div style={{ display: 'flex', alignItems: 'center', gap: isTablet ? '8px' : '10px', flexShrink: 0, minWidth: 0, WebkitAppRegion: 'no-drag' } as any} ref={menuRef}>
                <button
                    type="button"
                    onClick={() => navigate('/projects')}
                    title="Retour aux projets"
                    aria-label="Retour aux projets"
                    className="sr-header-action"
                    style={{ width: 'auto', padding: '0 6px', gap: '4px' }}
                >
                    <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
                    <MarketplaceLogoIcon size={28} />
                </button>

                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '4px', minWidth: 0, flexShrink: 1 }}>
                    <span ref={measureSpanRef} style={{ position: 'absolute', visibility: 'hidden', height: 0, overflow: 'hidden', whiteSpace: 'pre', fontSize: '15px', fontWeight: 600, fontFamily: 'inherit', pointerEvents: 'none' }}>
                        {titleInput || 'Document sans titre'}
                    </span>
                    <input
                        ref={titleInputRef}
                        type="text" value={titleInput}
                        onChange={(e) => setTitleInput(e.target.value)}
                        onBlur={handleCommitTitle}
                        onFocus={(e) => e.target.select()}
                        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); else if (e.key === 'Escape') { setTitleInput(state.document_title || 'Document sans titre'); e.currentTarget.blur(); } }}
                        title={`Renommer le document · ${syncLabel}`}
                        placeholder="Document sans titre"
                        style={{ width: `${titleWidth}px`, maxWidth: compactMenus ? '170px' : width < 1280 ? '220px' : '320px', height: '26px', background: 'transparent', border: '1px solid transparent', borderRadius: '6px', color: '#ffffff', fontSize: '15px', fontWeight: 600, lineHeight: '22px', padding: '1px 6px', outline: 'none', cursor: 'text', transition: 'background-color 100ms ease, border-color 100ms ease, box-shadow 100ms ease', textOverflow: 'ellipsis' }}
                        onMouseEnter={(e) => { if (document.activeElement !== e.currentTarget) { e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)'; } }}
                        onMouseLeave={(e) => { if (document.activeElement !== e.currentTarget) { e.currentTarget.style.backgroundColor = 'transparent'; } }}
                        onFocusCapture={(e) => { e.currentTarget.style.borderColor = 'var(--accent-default)'; e.currentTarget.style.backgroundColor = 'rgba(0, 0, 0, 0.35)'; e.currentTarget.style.boxShadow = '0 0 0 2px rgba(171, 241, 186, 0.28)'; }}
                        onBlurCapture={(e) => { e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.boxShadow = 'none'; }}
                    />
                    <button
                        type="button"
                        className="sr-header-action"
                        aria-label="Actions du fichier"
                        aria-haspopup="menu"
                        aria-expanded={titleMenuOpen}
                        title="Actions du fichier"
                        onClick={() => setTitleMenuOpen(prev => !prev)}
                        style={{ width: '22px', height: '26px', borderRadius: '6px', flexShrink: 0 }}
                    >
                        <ChevronDown size={14} strokeWidth={2} aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        className="sr-header-action"
                        onClick={() => { if (isGuest) setAuthModalOpen(true); else setProjectsModalOpen(true); }}
                        title={`Connexion cloud : ${syncLabel}`}
                        aria-label={`État de connexion cloud : ${syncLabel}`}
                        style={{ width: '24px', height: '26px', borderRadius: '6px', flexShrink: 0 }}
                    >
                        {isGuest ? (
                            <CloudOff size={15} color="#FCD34D" aria-hidden="true" />
                        ) : cloudSyncStatus === 'saving' ? (
                            <Loader2 size={15} color="var(--accent-hover)" style={{ animation: 'spin 1s linear infinite' }} aria-hidden="true" />
                        ) : cloudSyncStatus === 'error' ? (
                            <CloudOff size={15} color="var(--semantic-danger)" aria-hidden="true" />
                        ) : (
                            <Cloud size={15} color="var(--accent-default)" aria-hidden="true" />
                        )}
                    </button>

                    {currentProjectRole === 'viewer' && (
                        <div
                            style={{ position: 'relative', flexShrink: 0 }}
                            onMouseEnter={() => setReadOnlyHover(true)}
                            onMouseLeave={() => setReadOnlyHover(false)}
                        >
                            <div
                                title={`${syncLabel} · Lecture seule`}
                                onClick={() => makeEditableCopy()}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    height: '22px',
                                    padding: '0 9px',
                                    borderRadius: 'var(--radius-pill)',
                                    background: 'rgba(245, 158, 11, 0.12)',
                                    border: 'none',
                                    color: '#FCD34D',
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    letterSpacing: '0.01em',
                                    userSelect: 'none',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap'
                                }}
                            >
                                <Eye size={12} strokeWidth={2.2} style={{ opacity: 0.95 }} />
                                <span>Lecture seule</span>
                            </div>
                            {readOnlyHover && (
                                <div className="sr-header-menu" style={{ top: 'calc(100% + 6px)', left: 0, minWidth: '220px' }}>
                                    <button type="button" className="sr-header-menu-item" onClick={() => { setReadOnlyHover(false); makeEditableCopy(); }}>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                                            <Copy size={13} aria-hidden="true" />
                                            Créer une copie modifiable
                                        </span>
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {titleMenuOpen && (
                        <div className="sr-header-menu" role="menu" aria-label="Actions du fichier">
                            <button type="button" role="menuitem" className="sr-header-menu-item" onClick={focusTitle}>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Pencil size={13} aria-hidden="true" /> Renommer</span>
                            </button>
                            <button type="button" role="menuitem" className="sr-header-menu-item" onClick={() => { setTitleMenuOpen(false); makeEditableCopy(); }}>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Copy size={13} aria-hidden="true" /> Dupliquer</span>
                            </button>
                            <div className="sr-header-menu-divider" />
                            <div className="sr-header-menu-label">Historique</div>
                            <button type="button" role="menuitem" className="sr-header-menu-item" onClick={() => { setTitleMenuOpen(false); dispatch({ type: 'UNDO' }); }}>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Undo2 size={13} aria-hidden="true" /> Annuler</span>
                                <span style={{ color: 'var(--text-dim)', fontSize: '10px', fontFamily: 'var(--font-mono)' }}>Ctrl Z</span>
                            </button>
                            <button type="button" role="menuitem" className="sr-header-menu-item" onClick={() => { setTitleMenuOpen(false); dispatch({ type: 'REDO' }); }}>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Redo2 size={13} aria-hidden="true" /> Rétablir</span>
                                <span style={{ color: 'var(--text-dim)', fontSize: '10px', fontFamily: 'var(--font-mono)' }}>Ctrl Y</span>
                            </button>
                        </div>
                    )}
                </div>

                {compactMenus ? (
                    <div style={{ position: 'relative', flexShrink: 0 }}>
                        <button
                            type="button"
                            className="sr-header-action"
                            title="Menu principal"
                            aria-label="Menu principal"
                            aria-haspopup="menu"
                            aria-expanded={compactMenuOpen}
                            onClick={() => setCompactMenuOpen(prev => !prev)}
                        >
                            <Menu size={16} strokeWidth={2} aria-hidden="true" />
                        </button>
                        {compactMenuOpen && (
                            <div className="sr-header-menu" role="menu" aria-label="Menu principal" style={{ minWidth: '250px' }}>
                                {desktopMenuEntries.map(([name, items], groupIdx) => (
                                    <React.Fragment key={name}>
                                        {groupIdx > 0 && <div className="sr-header-menu-divider" />}
                                        <div className="sr-header-menu-label">{name}</div>
                                        {items.map((item, idx) =>
                                            (item as any).divider ? (
                                                <div key={idx} className="sr-header-menu-divider" />
                                            ) : (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    role="menuitem"
                                                    className="sr-header-menu-item"
                                                    onClick={() => { handleAction((item as any).action as () => void); setCompactMenuOpen(false); }}
                                                >
                                                    <span>{(item as any).label}</span>
                                                    {(item as any).shortcut && <span style={{ color: 'var(--text-dim)', fontSize: '10px', fontFamily: 'var(--font-mono)' }}>{(item as any).shortcut}</span>}
                                                </button>
                                            )
                                        )}
                                    </React.Fragment>
                                ))}
                            </div>
                        )}
                    </div>
                ) : (
                    <nav aria-label="Menu principal" style={{ display: 'flex', alignItems: 'center', gap: '4px', marginLeft: '2px' }}>
                        {desktopMenuEntries.map(([name, items]) => (
                            <div key={name} style={{ position: 'relative' }}>
                                <button
                                    type="button"
                                    className="sr-menu-trigger"
                                    aria-haspopup="menu"
                                    aria-expanded={openMenu === name}
                                    onClick={() => toggleMenu(name)}
                                    onMouseEnter={() => openMenu && setOpenMenu(name)}
                                >
                                    {name === 'IA & MCP' && <Sparkles size={12} color="var(--accent-default)" aria-hidden="true" />}
                                    <span>{name}</span>
                                </button>
                                {openMenu === name && (
                                    <div
                                        role="menu"
                                        aria-label={name}
                                        style={{ position: 'absolute', top: '100%', left: 0, marginTop: '4px', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: '8px', boxShadow: 'var(--shadow-lg)', minWidth: '220px', padding: '4px 0', zIndex: 3000, overscrollBehavior: 'contain' }}
                                    >
                                        {items.map((item, idx) =>
                                            (item as any).divider ? (
                                                <div key={idx} role="separator" style={{ height: '1px', background: 'var(--border-subtle)', margin: '4px 0' }} />
                                            ) : (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    role="menuitem"
                                                    className="sr-menu-item"
                                                    onClick={() => handleAction((item as any).action as () => void)}
                                                >
                                                    <span>{(item as any).label}</span>
                                                    {(item as any).shortcut && <span style={{ color: 'var(--text-dim)', fontSize: '11px', fontFamily: 'var(--font-mono)' }}>{(item as any).shortcut}</span>}
                                                </button>
                                            )
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </nav>
                )}
            </div>

            {/* ═══ DESKTOP CENTER: Recherche ═══ */}
            <div style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 8px', WebkitAppRegion: 'drag' } as any}>
                {onOpenCommandPalette && (
                    <button
                        type="button"
                        className={`sr-header-search${compactSearch ? ' is-compact' : ''}`}
                        onClick={onOpenCommandPalette}
                        aria-label="Ouvrir la palette de commandes (Ctrl+K)"
                        title="Rechercher — Ctrl K"
                        style={{ WebkitAppRegion: 'no-drag' } as any}
                    >
                        <Search size={14} aria-hidden="true" />
                        {!compactSearch && (
                            <>
                                <span style={{ flex: 1, textAlign: 'left' }}>Rechercher…</span>
                                <kbd>Ctrl K</kbd>
                            </>
                        )}
                    </button>
                )}
            </div>

            {/* ═══ DESKTOP RIGHT: Controls ═══ */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', WebkitAppRegion: 'no-drag', flexShrink: 0 } as any}>
                <button
                    type="button"
                    className="sr-btn-secondary sr-header-btn"
                    onClick={() => { if (isGuest) setAuthModalOpen(true); else setShareModalOpen(true); }}
                    title="Partager ce document"
                    aria-label="Partager ce document"
                    style={{ padding: showShareLabel ? '0 12px' : '0', width: showShareLabel ? undefined : '32px', background: 'transparent' }}
                >
                    <Share2 size={14} color="var(--text-dim)" aria-hidden="true" />
                    {showShareLabel && <span>Partager</span>}
                </button>
                {onExport && (
                    <button
                        type="button"
                        className="sr-btn-primary sr-header-btn"
                        onClick={onExport}
                        title="Exporter le carnet de raid (Ctrl+E)"
                        aria-label="Exporter le carnet de raid"
                        style={{ padding: showExportLabel ? '0 14px' : '0', width: showExportLabel ? undefined : '32px' }}
                    >
                        <Download size={14} aria-hidden="true" />
                        {showExportLabel && <span>Exporter</span>}
                    </button>
                )}
                {updateStatus !== 'idle' && (
                    <div role="status" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 10px', borderRadius: '20px', background: 'var(--accent-transparent)', border: '1px solid var(--border-strong)', marginRight: '8px' }}>
                        {updateStatus === 'checking' && <span style={{ fontSize: '11px', color: 'var(--text-dim)', fontWeight: 600 }}>Recherche…</span>}
                        {updateStatus === 'available' && <span style={{ fontSize: '11px', color: 'var(--accent-hover)', fontWeight: 600 }}>Mise à jour disponible</span>}
                        {updateStatus === 'downloading' && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <div style={{ width: '60px', height: '4px', background: 'var(--bg-hover)', borderRadius: '2px', overflow: 'hidden' }}>
                                    <div style={{ width: `${updateProgress}%`, height: '100%', background: 'var(--accent-primary)', transition: 'width 0.3s' }} />
                                </div>
                                <span className="tabular-nums" style={{ fontSize: '10px', color: 'var(--accent-hover)', fontWeight: 700 }}>{updateProgress}%</span>
                            </div>
                        )}
                        {updateStatus === 'downloaded' && (
                            <button
                                type="button"
                                onClick={() => (window as any).electronAPI?.quitAndInstall()}
                                style={{ background: 'var(--accent-primary)', border: 'none', borderRadius: '12px', padding: '3px 10px', fontSize: '10.5px', fontWeight: 600, color: 'var(--accent-primary-text)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}
                            >
                                Redémarrer pour mettre à jour
                            </button>
                        )}
                    </div>
                )}
                <div style={{ width: '1px', height: '18px', background: 'var(--border-subtle)', margin: '0 2px' }} />
                <div style={{ display: 'flex', alignItems: 'center', gap: '2px', position: 'relative' }}>
                    <button type="button" className="sr-header-action" title="Préférences (Ctrl+,)" aria-label="Préférences" onClick={onPreferencesOpen}><Settings size={17} strokeWidth={2.2} aria-hidden="true" /></button>
                    <button type="button" className="sr-header-action" title="Historique des notifications" aria-label="Historique des notifications" aria-expanded={showNotifHistory} onClick={() => { setShowNotifHistory(!showNotifHistory); setOpenMenu(null); }} style={{ position: 'relative' }}>
                        <Bell size={17} strokeWidth={2.2} aria-hidden="true" />
                        {state.notifications.length > 0 && <span aria-hidden="true" style={{ position: 'absolute', top: '4px', right: '4px', width: '5px', height: '5px', background: 'var(--accent-default)', borderRadius: '50%', border: '1.5px solid var(--bg-dark)' }} />}
                    </button>
                    {showNotifHistory && (
                        <div style={{ position: 'absolute', top: '100%', right: 0, marginTop: '8px', width: '320px', maxHeight: '400px', overflowY: 'auto', overscrollBehavior: 'contain', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', boxShadow: 'var(--shadow-lg)', zIndex: 3000, display: 'flex', flexDirection: 'column' }}>
                            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>Historique des Notifications</div>
                            {state.notifications.length === 0 ? (
                                <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-dim)', fontSize: '12px' }}>Aucune notification.</div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column' }}>
                                    {[...state.notifications].reverse().map(notif => (
                                        <div key={notif.id} style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', gap: '12px', alignItems: 'flex-start', background: notif.type === 'error' ? 'var(--semantic-danger-bg)' : notif.type === 'warning' ? 'var(--semantic-orange-bg)' : 'transparent' }}>
                                            <div aria-hidden="true" style={{ color: notif.type === 'error' ? 'var(--semantic-red)' : notif.type === 'warning' ? 'var(--semantic-orange)' : 'var(--semantic-green)', marginTop: '2px' }}>•</div>
                                            <div style={{ flex: 1 }}><div style={{ fontSize: '12px', color: 'var(--text-primary)', lineHeight: 1.4 }}>{notif.message}</div></div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
                <div style={{ position: 'relative', marginLeft: '2px' }} ref={userMenuRef}>
                    {!isGuest && user ? (
                        <button type="button" onClick={() => setUserMenuOpen(prev => !prev)} title={`Connecté : ${user.username} (${syncLabel})`} aria-label={`Menu utilisateur (${user.username})`} aria-expanded={userMenuOpen}
                            className="sr-header-action is-avatar" style={{ position: 'relative' }}>
                            <span style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase' }}>{user.username ? user.username.charAt(0) : <User size={13} aria-hidden="true" />}</span>
                            <span aria-hidden="true" style={{ position: 'absolute', top: '4px', right: '4px', width: '5px', height: '5px', borderRadius: '50%', background: 'var(--accent-default)', border: '1.5px solid var(--bg-dark)' }} />
                        </button>
                    ) : (
                        <button type="button" onClick={() => setAuthModalOpen(true)} title="Connexion au compte (Actuellement en mode Invité)" aria-label="Connexion au compte"
                            className="sr-header-action is-avatar" style={{ position: 'relative' }}>
                            <User size={15} aria-hidden="true" />
                            <span aria-hidden="true" style={{ position: 'absolute', top: '4px', right: '4px', width: '5px', height: '5px', borderRadius: '50%', background: 'var(--accent-default)', border: '1.5px solid var(--bg-dark)' }} />
                        </button>
                    )}
                    {userMenuOpen && !isGuest && user && (
                        <div style={{ position: 'absolute', top: 'calc(100% + 6px)', right: 0, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)', minWidth: '200px', padding: '4px 0', zIndex: 3500, overscrollBehavior: 'contain' }}>
                            <div style={{ padding: '6px 12px 8px', borderBottom: '1px solid var(--border-subtle)', fontSize: '11px', color: 'var(--text-dim)' }}>Connecté : <strong style={{ color: 'var(--text-primary)' }}>{user.username}</strong></div>
                            <div className="menu-item-hover" onClick={() => { setProjectsModalOpen(true); setUserMenuOpen(false); }} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 12px', cursor: 'pointer', fontSize: '12px', color: 'var(--text-primary)' }}><FolderOpen size={13} color="var(--text-dim)" /><span>Mes documents cloud</span></div>
                            <div className="menu-item-hover" onClick={() => { saveToCloudNow(); setUserMenuOpen(false); }} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 12px', cursor: 'pointer', fontSize: '12px', color: 'var(--text-primary)' }}><Cloud size={13} color="var(--text-dim)" /><span>Enregistrer maintenant</span></div>
                            <div style={{ height: '1px', background: 'var(--border-subtle)', margin: '4px 0' }} />
                            <div className="menu-item-hover" onClick={() => { logout(); setUserMenuOpen(false); }} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 12px', cursor: 'pointer', fontSize: '12px', color: 'var(--semantic-danger)' }}><LogOut size={13} /><span>Se déconnecter</span></div>
                        </div>
                    )}
                </div>
                {(window as any).electronAPI && (
                    <>
                        <div style={{ width: '1px', height: '16px', background: 'var(--bg-border)', margin: '0 4px' }}></div>
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                            <button onClick={() => handleWindowControl('minimize')} className="sr-header-action win-control" style={{ color: 'var(--text-primary)' }}><Minus size={16} /></button>
                            <button onClick={() => handleWindowControl('maximize')} className="sr-header-action win-control" style={{ color: 'var(--text-primary)' }}><Maximize2 size={13} /></button>
                            <button onClick={() => handleWindowControl('close')} className="sr-header-action win-control hover-red" style={{ color: 'var(--text-primary)' }}><X size={16} /></button>
                        </div>
                    </>
                )}
            </div>
                </>
            )}

            {/* MOBILE MENU DRAWER / BOTTOM SHEET */}
            {isMobile && mobileMenuOpen && (
                <>
                    <div 
                        className="bottom-sheet-backdrop" 
                        onClick={() => {
                            setMobileMenuOpen(false);
                            setExpandedMobileMenu(null);
                        }} 
                    />
                    <div className="bottom-sheet-panel" style={{ height: '78dvh', zIndex: 3500 }}>
                        <div className="bottom-sheet-handle-bar" />
                        <div className="bottom-sheet-header">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                                <User size={16} color="var(--accent-default)" />
                                <span>Menu & Profil</span>
                            </div>
                            <button
                                onClick={() => {
                                    setMobileMenuOpen(false);
                                    setExpandedMobileMenu(null);
                                }}
                                aria-label="Fermer le menu"
                                style={{ background: 'transparent', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', padding: '6px' }}
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 14px' }}>
                            {/* USER PROFILE & CLOUD CARD */}
                            <div style={{
                                background: 'var(--bg-surface)',
                                border: '1px solid var(--border-subtle)',
                                borderRadius: 'var(--radius-sm)',
                                padding: '12px',
                                marginBottom: '12px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '10px'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <div style={{
                                            width: '32px',
                                            height: '32px',
                                            borderRadius: '50%',
                                            background: 'var(--bg-elevated)',
                                            border: '1px solid var(--border-subtle)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            color: 'var(--text-primary)',
                                            fontWeight: 600,
                                            fontSize: '13px',
                                            textTransform: 'uppercase'
                                        }}>
                                            {!isGuest && user?.username ? user.username.charAt(0) : <User size={15} />}
                                        </div>
                                        <div>
                                            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                                                {!isGuest && user ? user.username : 'Mode Invité'}
                                            </div>
                                            <div style={{ fontSize: '11px', color: 'var(--text-dim)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <span style={{
                                                    width: '6px',
                                                    height: '6px',
                                                    borderRadius: '50%',
                                                    background: isGuest ? 'var(--semantic-warning)' : cloudSyncStatus === 'saving' ? '#ABF1BA' : cloudSyncStatus === 'error' ? 'var(--semantic-danger)' : 'var(--semantic-success)'
                                                }} />
                                                <span>{isGuest ? 'Non synchronisé au cloud' : cloudSyncStatus === 'saving' ? 'Enregistrement...' : 'Synchronisé PostgreSQL'}</span>
                                            </div>
                                        </div>
                                    </div>
                                    {isGuest ? (
                                        <button
                                            onClick={() => {
                                                setMobileMenuOpen(false);
                                                setAuthModalOpen(true);
                                            }}
                                            style={{
                                                padding: '6px 12px',
                                                borderRadius: '6px',
                                                background: 'var(--accent-default)',
                                                border: 'none',
                                                color: 'var(--accent-primary-text)',
                                                fontSize: '11.5px',
                                                fontWeight: 600,
                                                cursor: 'pointer'
                                            }}
                                        >
                                            Connexion
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => {
                                                logout();
                                                setMobileMenuOpen(false);
                                            }}
                                            style={{
                                                padding: '5px 10px',
                                                borderRadius: '6px',
                                                background: 'transparent',
                                                border: '1px solid var(--border-subtle)',
                                                color: 'var(--semantic-danger)',
                                                fontSize: '11.5px',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '4px'
                                            }}
                                        >
                                            <LogOut size={12} />
                                            <span>Déconnexion</span>
                                        </button>
                                    )}
                                </div>

                                {!isGuest && (
                                    <div style={{ display: 'flex', gap: '8px', borderTop: '1px solid var(--border-subtle)', paddingTop: '8px' }}>
                                        <button
                                            onClick={() => {
                                                setMobileMenuOpen(false);
                                                setProjectsModalOpen(true);
                                            }}
                                            style={{
                                                flex: 1,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '6px',
                                                padding: '6px 8px',
                                                borderRadius: '6px',
                                                background: 'var(--bg-elevated)',
                                                border: '1px solid var(--border-subtle)',
                                                color: 'var(--text-primary)',
                                                fontSize: '11.5px',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            <FolderOpen size={13} color="var(--text-dim)" />
                                            <span>Mes documents</span>
                                        </button>
                                        <button
                                            onClick={() => {
                                                saveToCloudNow();
                                            }}
                                            style={{
                                                flex: 1,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '6px',
                                                padding: '6px 8px',
                                                borderRadius: '6px',
                                                background: 'var(--bg-elevated)',
                                                border: '1px solid var(--border-subtle)',
                                                color: 'var(--text-primary)',
                                                fontSize: '11.5px',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            <Cloud size={13} color="var(--accent-default)" />
                                            <span>Sauvegarder</span>
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* BOUTON D'EXPORT RAPIDE MOBILE */}
                            {onExport && (
                                <button
                                    onClick={() => {
                                        setMobileMenuOpen(false);
                                        onExport();
                                    }}
                                    style={{
                                        width: '100%',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '8px',
                                        padding: '10px 14px',
                                        borderRadius: 'var(--radius-sm)',
                                        background: 'var(--accent-default)',
                                        border: 'none',
                                        color: 'var(--accent-primary-text)',
                                        fontSize: '12.5px',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        marginBottom: '12px',
                                        boxShadow: 'none'
                                    }}
                                >
                                    <Download size={15} strokeWidth={2.4} />
                                    <span>Exporter le carnet de raid</span>
                                </button>
                            )}

                            {/* VIEW MODE SWITCHER */}
                            <div style={{
                                display: 'flex',
                                gap: '4px',
                                marginBottom: '14px',
                                background: 'var(--bg-elevated)',
                                padding: '3px',
                                borderRadius: '14px',
                                border: '1px solid var(--border-subtle)'
                            }}>
                                <button
                                    onClick={() => {
                                        onViewModeChange?.('map');
                                        setMobileMenuOpen(false);
                                    }}
                                    style={{
                                        flex: 1,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '6px',
                                        padding: '7px 4px',
                                        borderRadius: '10px',
                                        border: 'none',
                                        background: viewMode === 'map' ? 'var(--accent-default)' : 'transparent',
                                        color: viewMode === 'map' ? 'var(--accent-primary-text)' : 'var(--text-dim)',
                                        fontSize: '11.5px',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                        boxShadow: 'none'
                                    }}
                                >
                                    <MapIcon size={13} strokeWidth={2.2} />
                                    <span>Carte Topo</span>
                                </button>
                                <button
                                    onClick={() => {
                                        onViewModeChange?.('text');
                                        setMobileMenuOpen(false);
                                    }}
                                    style={{
                                        flex: 1,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '6px',
                                        padding: '7px 4px',
                                        borderRadius: '10px',
                                        border: 'none',
                                        background: viewMode === 'text' ? 'var(--accent-default)' : 'transparent',
                                        color: viewMode === 'text' ? 'var(--accent-primary-text)' : 'var(--text-dim)',
                                        fontSize: '11.5px',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                        boxShadow: 'none'
                                    }}
                                >
                                    <FileText size={13} strokeWidth={2.2} />
                                    <span>Carnet</span>
                                </button>
                                <button
                                    onClick={() => {
                                        onViewModeChange?.('split');
                                        setMobileMenuOpen(false);
                                    }}
                                    style={{
                                        flex: 1,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '6px',
                                        padding: '7px 4px',
                                        borderRadius: '10px',
                                        border: 'none',
                                        background: viewMode === 'split' ? 'var(--accent-default)' : 'transparent',
                                        color: viewMode === 'split' ? 'var(--accent-primary-text)' : 'var(--text-dim)',
                                        fontSize: '11.5px',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                        boxShadow: 'none'
                                    }}
                                >
                                    <Columns size={13} strokeWidth={2.2} />
                                    <span>Scindée</span>
                                </button>
                            </div>

                            {/* MENUS ACCORDION */}
                            {Object.entries(menus).map(([name, items]) => {
                                const isExp = expandedMobileMenu === name;
                                return (
                                    <div key={name} style={{ borderBottom: '1px solid var(--border-subtle)', marginBottom: '4px' }}>
                                        <div
                                            onClick={() => setExpandedMobileMenu(isExp ? null : name)}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                padding: '12px 6px',
                                                cursor: 'pointer',
                                                color: isExp ? 'var(--accent-default)' : 'var(--text-primary)',
                                                fontSize: '13.5px',
                                                fontWeight: 600
                                            }}
                                        >
                                            <span>{name}</span>
                                            {isExp ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                                        </div>
                                        {isExp && (
                                            <div style={{ padding: '0 6px 12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                {items.map((item, idx) =>
                                                    (item as any).divider ? (
                                                        <div key={idx} style={{ height: '1px', background: 'var(--border-subtle)', margin: '6px 0' }} />
                                                    ) : (
                                                        <div
                                                            key={idx}
                                                            className="menu-item-hover"
                                                            onClick={() => {
                                                                handleAction((item as any).action as () => void);
                                                                setMobileMenuOpen(false);
                                                                setExpandedMobileMenu(null);
                                                            }}
                                                            style={{
                                                                display: 'flex',
                                                                justifyContent: 'space-between',
                                                                alignItems: 'center',
                                                                padding: '10px 12px',
                                                                borderRadius: 'var(--radius-xs)',
                                                                cursor: 'pointer',
                                                                color: 'var(--text-primary)',
                                                                fontSize: '13px'
                                                            }}
                                                        >
                                                            <span>{(item as any).label}</span>
                                                            {(item as any).shortcut && <span style={{ color: 'var(--text-dim)', fontSize: '11px', fontFamily: 'var(--font-mono)' }}>{(item as any).shortcut}</span>}
                                                        </div>
                                                    )
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}

                            {/* PREFERENCES SHORTCUT */}
                            <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--border-subtle)' }}>
                                <button
                                    onClick={() => {
                                        setMobileMenuOpen(false);
                                        onPreferencesOpen?.();
                                    }}
                                    style={{
                                        width: '100%',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '8px',
                                        padding: '10px',
                                        borderRadius: '8px',
                                        background: 'var(--bg-surface)',
                                        border: '1px solid var(--border-subtle)',
                                        color: 'var(--text-primary)',
                                        fontSize: '12.5px',
                                        fontWeight: 500,
                                        cursor: 'pointer'
                                    }}
                                >
                                    <Settings size={15} />
                                    <span>Préférences de l'application</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* AI Copilot & MCP Hub Modal */}
            <AICopilotModal
                isOpen={aiModalOpen}
                onClose={() => setAiModalOpen(false)}
                initialTab={aiModalTab}
            />
        </header>
    );
}

function getViewBtnStyle(active: boolean, isCompact = false): React.CSSProperties {
    return {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '5px',
        padding: isCompact ? '4px 8px' : '4px 10px',
        borderRadius: 'var(--radius-pill)',
        border: `1px solid ${active ? 'var(--accent-default)' : 'transparent'}`,
        background: active ? 'var(--accent-default)' : 'transparent',
        color: active ? 'var(--accent-primary-text)' : 'var(--text-dim)',
        fontSize: '11px',
        fontWeight: active ? 600 : 500,
        cursor: 'pointer',
        transition: 'all 100ms ease',
        boxShadow: 'none',
    };
}
