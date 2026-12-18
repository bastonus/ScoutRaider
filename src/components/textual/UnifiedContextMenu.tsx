/**
 * UnifiedContextMenu.tsx — Menu contextuel unifié et synthétique
 * Style épuré identique à la barre d'outils flottante (bg-elevated, border-strong, shadow-lg)
 * Déclenché par :
 * - Clic gauche sur le bouton 3 points du gutter
 * - Clic droit n'importe où sur le bloc
 * - Appui long (500ms) sur mobile / tactile
 */
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
    MoreVertical, Edit2, Trash2, Copy, MoveUp, MoveDown,
    Lock, Unlock, Eye, EyeOff, Palette, MapPin, Check,
    Waves, Key, Grid, Hash, Flag, RotateCcw, Minus, Type, Layers, Code2, ChevronRight, X,
    SlidersHorizontal
} from 'lucide-react';
import { ModuleManagementService } from '../../logic/ModuleManagementService';
import { themeManager } from '../../logic/ThemeManager';
import { useApp } from '../../AppContext';
import { useViewport, useBottomSheetDrag } from '../../hooks';
import {
    CipherPickerSubmenu,
    SrMenuRow,
    SrMenuDivider,
    SrModuleSettingsForm,
} from '../ui/ContextMenuLibrary';
import type { ImplementedModuleId } from '../../logic/ModuleEngine';
import type { ModuleId, NavLanguage } from '../../logic/types';
import type { ModuleSettingField } from '../../modules/utils';
import {
    computeMapLayout,
    DEFAULT_MAP_APPEARANCE,
    MAP_SCALE_OPTIONS,
    resolveMapAppearance,
    scaleDenominatorFromName,
    DEFAULT_MAP_SCALE,
} from '../../logic/mapLayout';
import { getMapLayers } from '../../logic/MapConfig';
import type { MiniMapPersist } from './MiniMap';
import MapTraceImportSection from './MapTraceImportSection';

export interface UnifiedContextMenuProps {
    blockType: 'html' | 'code' | 'computed' | 'map' | 'annexe' | 'title' | 'generic';
    blockId: string;
    blockData?: any;
    availableCiphers?: ModuleId[];
    anchorPosition?: { x: number; y: number } | null;
    triggerRef?: React.RefObject<HTMLButtonElement>;
    isHovered?: boolean;
    showTriggerButton?: boolean;
    isLocked?: boolean;
    isSolutionView?: boolean;
    hasSolution?: boolean;
    navLanguage?: string;
    pois?: Array<{ id: string; name: string; selected: boolean }>;
    onEdit?: () => void;
    onDelete?: () => void;
    onDuplicate?: () => void;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    onCopy?: () => void;
    onLinkReference?: () => void;
    onConvertToCode?: (cipher: ModuleId) => void;
    onConvertToHtml?: () => void;
    onChangeCipher?: (cipher: ModuleId) => void;
    onChangeLanguage?: (lang: string) => void;
    onTogglePOI?: (poiId: string) => void;
    onToggleSolution?: () => void;
    onLockToggle?: () => void;
    onOpenFontSelector?: () => void;
    onOpenSettings?: () => void;
    onRegenerate?: () => void;
    onDetach?: () => void;
    onRestoreGenerated?: () => void;
    onChangeTextColor?: (color: string) => void;
    onChangeTextAlign?: (align: 'left' | 'center' | 'right') => void;
    onChangeMapSize?: (size: 'column' | 'wide' | 'full') => void;
    onToggleMapAutoFrame?: () => void;
    /** Patch unifié des paramètres de carte (échelle, dimensions, cadrage…). */
    onUpdateMap?: (patch: Partial<MiniMapPersist>) => void;
    onOpenOnMap?: () => void;
    isComputedBlock?: boolean;
    onClose?: () => void;
}



const NAV_LANGUAGES: { id: NavLanguage; label: string }[] = [
    { id: 'Horaire', label: '12h' },
    { id: 'Cardinaux', label: 'N-E' },
    { id: 'Azimut', label: 'Azimut' },
    { id: 'Tournant', label: 'Tournant' },
];

const MAP_SWATCHES = [
    '#ABF1BA', '#22c55e', '#ef4444', '#f59e0b',
    '#3b82f6', '#a855f7', '#ffffff', '#0f172a',
];

const MAP_ICONS = ['', '🚩', '⛺', '🏁', '📍', '🥾', '🔥', '⭐'];

function buildMapSettingsSchema(): ModuleSettingField[] {
    return [
    {
        key: 'layerId', label: 'Fond de carte', type: 'select', defaultValue: '',
        group: 'Fond de carte',
        options: [
            { value: '', label: 'Fond actif de l’application' },
            ...Object.entries(getMapLayers()).map(([id, layer]) => ({
                value: id,
                label: layer.label || id,
            })),
        ],
    },
    {
        key: 'scaleName', label: 'Échelle', type: 'select', defaultValue: DEFAULT_MAP_SCALE,
        group: 'Échelle & dimensions',
        options: [
            ...MAP_SCALE_OPTIONS.map((scale) => ({ value: scale.id, label: scale.label })),
            { value: 'auto', label: 'Automatique (ajustée)' },
            { value: 'custom', label: 'Personnalisée (zoom manuel)' },
        ],
    },
    {
        key: 'scaleDenominator', label: 'Valeur 1:N personnalisée', type: 'number', defaultValue: 25000,
        group: 'Échelle & dimensions', min: 1000, max: 500000, step: 1000,
    },
    {
        key: 'width', label: 'Largeur', type: 'select', defaultValue: 0,
        group: 'Échelle & dimensions',
        options: [
            { value: 0, label: 'Auto (pleine colonne)' },
            { value: 480, label: '480 px' },
            { value: 600, label: '600 px' },
            { value: 720, label: '720 px' },
        ],
    },
    {
        key: 'height', label: 'Hauteur', type: 'select', defaultValue: 0,
        group: 'Échelle & dimensions',
        options: [
            { value: 0, label: 'Auto (selon la page)' },
            { value: 280, label: '280 px' },
            { value: 400, label: '400 px' },
            { value: 560, label: '560 px' },
        ],
    },
    {
        key: 'alignment', label: 'Alignement', type: 'select', defaultValue: 'left',
        group: 'Échelle & dimensions',
        options: [
            { value: 'left', label: 'Gauche' },
            { value: 'center', label: 'Centre' },
            { value: 'right', label: 'Droite' },
        ],
    },
    {
        key: 'autoFrame', label: 'Cadrer automatiquement', type: 'toggle', defaultValue: true,
        group: 'Cadrage',
        hint: 'Centre chaque tronçon sur l’emprise complète du tracé.',
    },
    {
        key: 'splitMode', label: 'Découper en tronçons', type: 'select', defaultValue: 'auto',
        group: 'Cadrage',
        options: [
            { value: 'auto', label: 'Automatique (selon la page)' },
            { value: 'single', label: 'Bloc unique' },
        ],
    },
    {
        key: 'routeDash', label: 'Style du chemin', type: 'select', defaultValue: 'solid',
        group: 'Tracé',
        options: [
            { value: 'solid', label: 'Plein' },
            { value: 'dashed', label: 'Tirets' },
            { value: 'dotted', label: 'Pointillés' },
        ],
    },
    {
        key: 'routeWeight', label: 'Épaisseur', type: 'number', defaultValue: 4.5,
        group: 'Tracé', min: 1, max: 12, step: 0.5,
    },
    {
        key: 'routeOpacity', label: 'Opacité', type: 'select', defaultValue: 1,
        group: 'Tracé',
        options: [
            { value: 1, label: '100 %' },
            { value: 0.75, label: '75 %' },
            { value: 0.5, label: '50 %' },
        ],
    },
    {
        key: 'flagStrokeWidth', label: 'Contour des drapeaux', type: 'number', defaultValue: 2,
        group: 'Drapeaux', min: 0, max: 8, step: 0.5,
    },
    {
        key: 'showLabels', label: 'Afficher les libellés', type: 'toggle', defaultValue: true,
        group: 'Libellés',
    },
    {
        key: 'startLabel', label: 'Texte départ', type: 'text', defaultValue: 'Départ',
        group: 'Libellés', placeholder: 'Départ',
    },
    {
        key: 'endLabel', label: 'Texte arrivée', type: 'text', defaultValue: 'Arrivée',
        group: 'Libellés', placeholder: 'Arrivée',
    },
    {
        key: 'labelFontSize', label: 'Taille du texte', type: 'number', defaultValue: 11,
        group: 'Libellés', min: 8, max: 20, step: 1,
    },
    {
        key: 'labelRadius', label: 'Arrondi du fond', type: 'number', defaultValue: 6,
        group: 'Libellés', min: 0, max: 20, step: 1,
    },
    {
        key: 'labelBackgroundOpacity', label: 'Opacité du fond', type: 'number', defaultValue: 0.92,
        group: 'Libellés', min: 0, max: 1, step: 0.05,
    },
    {
        key: 'showRoute', label: 'Afficher le chemin', type: 'toggle', defaultValue: false,
        group: 'Visibilité',
    },
    {
        key: 'showStart', label: 'Afficher le départ', type: 'toggle', defaultValue: true,
        group: 'Visibilité',
    },
    {
        key: 'showEnd', label: 'Afficher l’arrivée', type: 'toggle', defaultValue: true,
        group: 'Visibilité',
    },
    {
        key: 'showScaleBadge', label: 'Afficher l’échelle', type: 'toggle', defaultValue: true,
        group: 'Visibilité',
    },
    {
        key: 'showPointAnnotations', label: 'Repères', type: 'toggle', defaultValue: true,
        group: 'Calques',
    },
    {
        key: 'showAreaAnnotations', label: 'Aires', type: 'toggle', defaultValue: true,
        group: 'Calques',
    },
    {
        key: 'showDrawAnnotations', label: 'Dessins', type: 'toggle', defaultValue: true,
        group: 'Calques',
    },
    ];
}

export default function UnifiedContextMenu({
    blockType,
    blockId,
    blockData,
    anchorPosition,
    triggerRef,
    isHovered = false,
    showTriggerButton = false,
    isLocked = false,
    isSolutionView = false,
    hasSolution = false,
    navLanguage,
    pois = [],
    onEdit,
    onDelete,
    onDuplicate,
    onMoveUp,
    onMoveDown,
    onCopy,
    onConvertToCode,
    onConvertToHtml,
    onChangeCipher,
    onChangeLanguage,
    onTogglePOI,
    onToggleSolution,
    onLockToggle,
    onOpenFontSelector,
    onRegenerate,
    onDetach,
    onRestoreGenerated,
    onChangeTextColor,
    onChangeTextAlign,
    onChangeMapSize,
    onToggleMapAutoFrame,
    onUpdateMap,
    onOpenOnMap,
    isComputedBlock = false,
    onClose
}: UnifiedContextMenuProps) {
    const { state, dispatch } = useApp();
    const { isMobile } = useViewport();
    const [isOpen, setIsOpen] = useState(false);
    const [showAdvancedCodes, setShowAdvancedCodes] = useState(false);
    const [showMapSettings, setShowMapSettings] = useState(blockType === 'map');
    // Par défaut, les réglages carte s'appliquent à tout le document (choix unique).
    const [mapSettingsScope, setMapSettingsScope] = useState<'document' | 'block'>('document');
    const [menuCoords, setMenuCoords] = useState<{ x: number; y: number } | null>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const triggerButtonRef = useRef<HTMLButtonElement>(null);

    const currentCipher = blockData?.moduleId as ModuleId | undefined;
    const mapPersist: MiniMapPersist = blockData?.mapPersist || {};
    // Apparence effective du bloc (surcharge locale ou réglages globaux).
    const blockAppearance = resolveMapAppearance(mapPersist, state.map_defaults);
    // Réglages globaux seuls (utilisés quand la portée « document » est active).
    const documentAppearance = resolveMapAppearance(undefined, state.map_defaults);
    const activeAppearance =
        mapSettingsScope === 'document' ? documentAppearance : blockAppearance;

    const mapScaleName = activeAppearance.scaleName || DEFAULT_MAP_SCALE;
    const mapChunkCount = useMemo(() => {
        if (blockType !== 'map') return 1;
        const coords: [number, number][] = Array.isArray(blockData?.coords) ? blockData.coords : [];
        const latLngs = coords.map((c) => [c[1], c[0]] as [number, number]);
        if (latLngs.length < 2) return 1;
        const layout = computeMapLayout(latLngs, {
            scaleName: mapScaleName,
            width: activeAppearance.width || undefined,
            height: activeAppearance.height || undefined,
            availableWidth: 720,
            split: activeAppearance.splitMode !== 'single',
        });
        return layout.chunks.length;
    }, [
        blockType,
        blockData?.coords,
        mapScaleName,
        activeAppearance.width,
        activeAppearance.height,
        activeAppearance.splitMode,
    ]);

    // Les paramètres carte sont toujours disponibles pour un bloc carte, même si
    // l'appelant n'a pas fourni de callback dédié.
    const updateMap = useCallback(
        (patch: Partial<MiniMapPersist>) => {
            if (onUpdateMap) {
                onUpdateMap(patch);
                return;
            }
            dispatch({ type: 'PERSIST_MAP_STATE', stepId: blockId, ...patch });
        },
        [onUpdateMap, dispatch, blockId],
    );

    /** Applique un réglage soit au document entier, soit au bloc courant. */
    const applyMapPatch = useCallback(
        (patch: Partial<MiniMapPersist>) => {
            if (mapSettingsScope === 'document') {
                dispatch({ type: 'SET_MAP_DEFAULTS', patch });
                return;
            }
            updateMap(patch);
        },
        [mapSettingsScope, dispatch, updateMap],
    );

    const mapScaleLabel =
        mapScaleName === 'auto'
            ? 'Auto'
            : mapScaleName === 'custom'
                ? 'Personnalisée'
                : MAP_SCALE_OPTIONS.find((scale) => scale.id === mapScaleName)?.label || mapScaleName;

    const mapSettingValues: Record<string, string | number | boolean | undefined> = {
        layerId: activeAppearance.layerId || '',
        scaleName: mapScaleName,
        scaleDenominator: Math.round(
            scaleDenominatorFromName(mapScaleName) ?? 25000,
        ),
        width: activeAppearance.width || 0,
        height: activeAppearance.height || 0,
        alignment: activeAppearance.alignment,
        autoFrame: activeAppearance.autoFrame,
        splitMode: activeAppearance.splitMode === 'single' ? 'single' : 'auto',
        routeDash: activeAppearance.routeDash,
        routeWeight: activeAppearance.routeWeight,
        routeOpacity: activeAppearance.routeOpacity,
        flagStrokeWidth: activeAppearance.flagStrokeWidth,
        showLabels: activeAppearance.showLabels,
        startLabel: activeAppearance.startLabel,
        endLabel: activeAppearance.endLabel,
        labelFontSize: activeAppearance.labelFontSize,
        labelRadius: activeAppearance.labelRadius,
        labelBackgroundOpacity: activeAppearance.labelBackgroundOpacity,
        showRoute: activeAppearance.showRoute,
        showStart: activeAppearance.showStart,
        showEnd: activeAppearance.showEnd,
        showScaleBadge: activeAppearance.showScaleBadge,
        showPointAnnotations: activeAppearance.showPointAnnotations,
        showAreaAnnotations: activeAppearance.showAreaAnnotations,
        showDrawAnnotations: activeAppearance.showDrawAnnotations,
    };

    const handleMapSettingChange = (key: string, value: string | number | boolean) => {
        switch (key) {
            case 'layerId':
                applyMapPatch({ layerId: String(value) });
                break;
            case 'scaleName':
                applyMapPatch({ scaleName: String(value) });
                break;
            case 'scaleDenominator':
                applyMapPatch({ scaleName: `1:${Math.max(100, Math.round(Number(value)))}` });
                break;
            case 'width':
                applyMapPatch({ width: Number(value) || 0 });
                break;
            case 'height':
                applyMapPatch({ height: Number(value) || 0 });
                break;
            case 'alignment':
                applyMapPatch({ alignment: value as 'left' | 'center' | 'right' });
                break;
            case 'autoFrame':
                applyMapPatch({ autoFrame: Boolean(value) });
                break;
            case 'splitMode':
                applyMapPatch({ splitMode: value === 'single' ? 'single' : 'auto' });
                break;
            case 'routeDash':
                applyMapPatch({ routeDash: value as 'solid' | 'dashed' | 'dotted' });
                break;
            case 'routeWeight':
                applyMapPatch({ routeWeight: Number(value) });
                break;
            case 'routeOpacity':
                applyMapPatch({ routeOpacity: Number(value) });
                break;
            case 'flagStrokeWidth':
                applyMapPatch({ flagStrokeWidth: Number(value) });
                break;
            case 'showLabels':
                applyMapPatch({ showLabels: Boolean(value) });
                break;
            case 'startLabel':
                applyMapPatch({ startLabel: String(value) });
                break;
            case 'endLabel':
                applyMapPatch({ endLabel: String(value) });
                break;
            case 'labelFontSize':
                applyMapPatch({ labelFontSize: Number(value) });
                break;
            case 'labelRadius':
                applyMapPatch({ labelRadius: Number(value) });
                break;
            case 'labelBackgroundOpacity':
                applyMapPatch({ labelBackgroundOpacity: Number(value) });
                break;
            case 'labelColor':
                applyMapPatch({ labelColor: String(value) });
                break;
            case 'labelBackground':
                applyMapPatch({ labelBackground: String(value) });
                break;
            case 'showRoute':
                applyMapPatch({ showRoute: Boolean(value) });
                break;
            case 'showStart':
                applyMapPatch({ showStart: Boolean(value) });
                break;
            case 'showEnd':
                applyMapPatch({ showEnd: Boolean(value) });
                break;
            case 'showScaleBadge':
                applyMapPatch({ showScaleBadge: Boolean(value) });
                break;
            case 'showPointAnnotations':
                applyMapPatch({ showPointAnnotations: Boolean(value) });
                break;
            case 'showAreaAnnotations':
                applyMapPatch({ showAreaAnnotations: Boolean(value) });
                break;
            case 'showDrawAnnotations':
                applyMapPatch({ showDrawAnnotations: Boolean(value) });
                break;
            default:
                break;
        }
    };

    const resetMapAppearance = () => {
        if (mapSettingsScope === 'document') {
            dispatch({ type: 'SET_MAP_DEFAULTS', patch: { ...DEFAULT_MAP_APPEARANCE } });
            return;
        }
        updateMap({
            zoom: undefined,
            center: undefined,
            scaleName: DEFAULT_MAP_SCALE,
            width: 0,
            height: 0,
            alignment: 'left',
            autoFrame: true,
            splitMode: 'auto',
            routeColor: '',
            routeWeight: 4.5,
            routeOpacity: 0.95,
            routeDash: 'solid',
            showRoute: false,
            showEndpoints: true,
            showStart: true,
            showEnd: true,
            startColor: '#22c55e',
            endColor: '#ef4444',
            startIcon: '🚩',
            endIcon: '🏁',
            flagStrokeWidth: 2,
            startLabel: 'Départ',
            endLabel: 'Arrivée',
            showLabels: true,
            labelColor: '#0f172a',
            labelBackground: '#ffffff',
            labelBackgroundOpacity: 0.92,
            labelFontSize: 11,
            labelRadius: 6,
            showScaleBadge: true,
            showAnnotations: true,
            showPointAnnotations: true,
            showAreaAnnotations: true,
            showDrawAnnotations: true,
        });
    };

    const themeIds = useMemo(() => {
        try {
            return themeManager.getThemeIds();
        } catch {
            return ['Neutre'];
        }
    }, [isOpen]);

    // Chargement dynamique de tous les ciphers (standards + codes avancés)
    const { standardCiphers, advancedCiphers } = useMemo(() => {
        const STANDARD_IDS = new Set(['morse', 'vigenere', 'avocat', 'cassis', 'polybe', 'templier', 'maritime', 'texte_clair']);
        const managedModules = ModuleManagementService.getAllModules();
        const textualModules = managedModules.filter(m =>
            m.resource_type === 'crypto_module' &&
            !['map_path', 'elevation_profile', 'map_overview'].includes(m.data_capability || '')
        );
        const mapped = textualModules.map(m => ({
            id: m.id as ModuleId,
            label: m.name.length > 14 ? m.name.split(' ')[0] : m.name,
            fullName: m.name,
            color: m.color || '#6b7280',
            isAdvanced: !STANDARD_IDS.has(m.id),
        }));
        return {
            standardCiphers: mapped.filter(c => !c.isAdvanced),
            advancedCiphers: mapped.filter(c => c.isAdvanced),
        };
    }, []);
    const dynamicCiphers = useMemo(() => [...standardCiphers, ...advancedCiphers], [standardCiphers, advancedCiphers]);

    const menuInstanceId = useRef(`ctx-${Math.random().toString(36).slice(2)}`);

    // Synchronisation si ouverture par anchorPosition externe (clic droit ou long press)
    useEffect(() => {
        if (anchorPosition) {
            window.dispatchEvent(new CustomEvent('textual:close-menus', { detail: { except: menuInstanceId.current } }));
            setMenuCoords(anchorPosition);
            setIsOpen(true);
        }
    }, [anchorPosition]);

    const handleClose = () => {
        setIsOpen(false);
        setMenuCoords(null);
        onClose?.();
    };
    const sheetDrag = useBottomSheetDrag(handleClose);

    // Clic extérieur, Échap, défilement, ou ouverture d'un autre menu
    useEffect(() => {
        if (!isOpen) return;
        const handleOutside = (e: MouseEvent | TouchEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                handleClose();
            }
        };
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') handleClose();
        };
        const handleScroll = (e: Event) => {
            if (menuRef.current && menuRef.current.contains(e.target as Node)) return;
            handleClose();
        };
        const handleCloseOthers = (e: Event) => {
            const except = (e as CustomEvent).detail?.except;
            if (except !== menuInstanceId.current) handleClose();
        };
        document.addEventListener('mousedown', handleOutside);
        document.addEventListener('touchstart', handleOutside);
        document.addEventListener('keydown', handleKeyDown);
        window.addEventListener('scroll', handleScroll, true);
        window.addEventListener('textual:close-menus', handleCloseOthers);
        return () => {
            document.removeEventListener('mousedown', handleOutside);
            document.removeEventListener('touchstart', handleOutside);
            document.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('scroll', handleScroll, true);
            window.removeEventListener('textual:close-menus', handleCloseOthers);
        };
    }, [isOpen]);

    const toggleFromButton = (e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
        if (isOpen) {
            handleClose();
        } else {
            if (triggerButtonRef.current) {
                const rect = triggerButtonRef.current.getBoundingClientRect();
                setMenuCoords({ x: rect.right + 6, y: rect.top });
            }
            setIsOpen(true);
        }
    };

    // Calcul de position ajustée aux bords de l'écran
    const getComputedPosition = (): React.CSSProperties => {
        const menuWidth = 284;
        const menuHeight = 290;
        let x = menuCoords ? menuCoords.x : 0;
        let y = menuCoords ? menuCoords.y : 0;

        if (x + menuWidth > window.innerWidth - 8) {
            x = Math.max(8, window.innerWidth - menuWidth - 8);
        }
        if (y + menuHeight > window.innerHeight - 8) {
            y = Math.max(8, window.innerHeight - menuHeight - 8);
        }

        return {
            position: 'fixed',
            left: `${x}px`,
            top: `${y}px`,
            zIndex: 99999,
        };
    };

    const triggerButton = (
        <button
            ref={triggerButtonRef}
            type="button"
            onClick={toggleFromButton}
            title="Options du bloc (clic gauche ou clic droit)"
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '20px',
                height: '20px',
                border: 'none',
                background: isOpen ? 'var(--bg-hover)' : 'transparent',
                color: isOpen ? 'var(--accent-hover)' : 'var(--text-dim)',
                cursor: 'pointer',
                padding: 0,
                borderRadius: '4px',
                opacity: isOpen ? 1 : (isHovered ? 0.9 : 0.2),
                transition: 'opacity 150ms ease, background 120ms ease, color 120ms ease',
            }}
            onMouseEnter={e => {
                e.currentTarget.style.color = 'var(--text-primary)';
                e.currentTarget.style.background = 'var(--bg-hover)';
            }}
            onMouseLeave={e => {
                e.currentTarget.style.color = isOpen ? 'var(--accent-hover)' : 'var(--text-dim)';
                e.currentTarget.style.background = isOpen ? 'var(--bg-hover)' : 'transparent';
            }}
        >
            <MoreVertical size={14} strokeWidth={2.2} />
        </button>
    );

    return (
        <div
            className="unified-context-menu-wrapper"
            style={{ position: 'relative', display: showTriggerButton ? 'inline-flex' : 'contents', alignItems: 'center' }}
            onClick={e => e.stopPropagation()}
        >
            {showTriggerButton && triggerButton}

            {isOpen && typeof document !== 'undefined' && createPortal(
                <>
                {isMobile && (
                    <div
                        className="bottom-sheet-backdrop"
                        style={{ zIndex: 99998 }}
                        onClick={handleClose}
                        aria-hidden="true"
                    />
                )}
                <div
                    ref={menuRef}
                    role="menu"
                    aria-label={`Options du bloc (${blockType})`}
                    style={isMobile
                        ? {
                            position: 'fixed',
                            left: 0,
                            right: 0,
                            bottom: 'var(--sr-vv-bottom, 0px)',
                            zIndex: 99999,
                            ...sheetDrag.sheetStyle,
                        }
                        : { ...getComputedPosition(), zIndex: 99999 }}
                    onMouseDown={e => e.stopPropagation()}
                    onTouchStart={e => e.stopPropagation()}
                    onKeyDown={e => {
                        if (e.key === 'Escape') {
                            e.preventDefault();
                            e.stopPropagation();
                            handleClose();
                        }
                    }}
                >
                    <div style={{
                        width: isMobile ? '100%' : '284px',
                        maxHeight: isMobile ? 'min(80dvh, calc(var(--sr-vvh, 100dvh) - 12px))' : '420px',
                        overflowY: 'auto',
                        overscrollBehavior: 'contain',
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: isMobile ? '20px 20px 0 0' : '10px',
                        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
                        padding: isMobile ? '10px 12px calc(12px + env(safe-area-inset-bottom, 0px))' : '6px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                        animation: isMobile ? 'slideUpSheet 220ms cubic-bezier(0.16, 1, 0.3, 1)' : 'popIn 120ms ease-out',
                        userSelect: 'none',
                        boxSizing: 'border-box',
                    }}>
                        {isMobile && (
                            <div className="sr-context-sheet-head">
                                <button
                                    type="button"
                                    className="bottom-sheet-handle-zone"
                                    onClick={handleClose}
                                    aria-label="Fermer le menu"
                                    style={{ width: '100%', background: 'transparent', border: 'none' }}
                                    {...sheetDrag.handleProps}
                                >
                                    <div className="bottom-sheet-handle-bar" aria-hidden="true" />
                                </button>
                                <div className="sr-context-sheet-title-row">
                                    <span className="sr-context-sheet-title">
                                        {blockType === 'html' ? 'Options du texte'
                                            : blockType === 'map' ? 'Options de la carte'
                                            : blockType === 'code' ? 'Options du code'
                                            : 'Options du bloc'}
                                    </span>
                                    <button
                                        type="button"
                                        className="sr-cipher-sheet-close"
                                        onClick={handleClose}
                                        aria-label="Fermer le menu"
                                    >
                                        <X size={16} />
                                    </button>
                                </div>
                            </div>
                        )}
                        {/* En-tête : type du bloc (puisque l'icône de gouttière permanente est retirée) */}
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '2px 6px 4px',
                            fontSize: '12px',
                            fontWeight: 600,
                            color: 'var(--text-dim)',
                            borderBottom: '1px solid var(--border-subtle)',
                        }}>
                            <span>
                                {blockType === 'html' ? 'Texte libre'
                                    : blockType === 'map' ? 'Carte'
                                    : blockType === 'code' ? `Code (${currentCipher || 'chiffré'})`
                                    : isComputedBlock ? `Texte guidé (${currentCipher || 'clair'})`
                                    : 'Bloc'}
                            </span>
                            {blockData?.isEdited && (
                                <span style={{ fontSize: '11px', color: 'var(--accent-hover)' }}>Modifié</span>
                            )}
                        </div>

                        {/* 1. BARRE D'ACTIONS COMMUNES (Dupliquer, Déplacer, Supprimer) */}
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            background: 'rgba(255, 255, 255, 0.03)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: '8px',
                            padding: '2px 4px',
                        }}>
                            {onEdit && (
                                <button
                                    role="menuitem"
                                    type="button"
                                    onClick={() => { onEdit(); handleClose(); }}
                                    title="Éditer le texte"
                                    style={quickBtnStyle}
                                    onMouseEnter={quickBtnHover}
                                    onMouseLeave={quickBtnUnhover}
                                >
                                    <Edit2 size={13} strokeWidth={2.2} />
                                </button>
                            )}
                            {blockType === 'map' && (
                                <button
                                    role="menuitem"
                                    type="button"
                                    onClick={() => setShowMapSettings(v => !v)}
                                    title="Paramètres de la carte (échelle, couleurs, calques)"
                                    aria-label="Paramètres de la carte"
                                    style={{
                                        ...quickBtnStyle,
                                        color: showMapSettings ? 'var(--accent-hover)' : quickBtnStyle.color,
                                        background: showMapSettings ? 'var(--accent-transparent)' : quickBtnStyle.background,
                                    }}
                                    onMouseEnter={quickBtnHover}
                                    onMouseLeave={quickBtnUnhover}
                                >
                                    <SlidersHorizontal size={13} strokeWidth={2.2} />
                                </button>
                            )}
                            {onDuplicate && (
                                <button
                                    role="menuitem"
                                    type="button"
                                    onClick={() => { onDuplicate(); handleClose(); }}
                                    title="Dupliquer"
                                    style={quickBtnStyle}
                                    onMouseEnter={quickBtnHover}
                                    onMouseLeave={quickBtnUnhover}
                                >
                                    <Copy size={13} strokeWidth={2.2} />
                                </button>
                            )}
                            {onMoveUp && (
                                <button
                                    role="menuitem"
                                    type="button"
                                    onClick={() => { onMoveUp(); handleClose(); }}
                                    title="Monter (Alt+Maj+↑)"
                                    style={quickBtnStyle}
                                    onMouseEnter={quickBtnHover}
                                    onMouseLeave={quickBtnUnhover}
                                >
                                    <MoveUp size={13} strokeWidth={2.2} />
                                </button>
                            )}
                            {onMoveDown && (
                                <button
                                    role="menuitem"
                                    type="button"
                                    onClick={() => { onMoveDown(); handleClose(); }}
                                    title="Descendre (Alt+Maj+↓)"
                                    style={quickBtnStyle}
                                    onMouseEnter={quickBtnHover}
                                    onMouseLeave={quickBtnUnhover}
                                >
                                    <MoveDown size={13} strokeWidth={2.2} />
                                </button>
                            )}
                            <div style={{ width: '1px', height: '16px', background: 'var(--border-subtle)', margin: '0 2px' }} />
                            {onDelete && (
                                <button
                                    role="menuitem"
                                    type="button"
                                    onClick={() => {
                                        onDelete();
                                        handleClose();
                                    }}
                                    title={isComputedBlock ? 'Masquer ce bloc (Annuler disponible)' : 'Supprimer'}
                                    style={{ ...quickBtnStyle, color: '#ef4444' }}
                                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(239, 68, 68, 0.15)')}
                                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                                >
                                    <Trash2 size={13} strokeWidth={2.2} />
                                </button>
                            )}
                        </div>

                        {/* Entrées propres : Texte libre (Couleur, Alignement) */}
                        {blockType === 'html' && (onChangeTextColor || onChangeTextAlign) && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                {onChangeTextColor && (
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 4px' }}>
                                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Couleur</span>
                                        <div style={{ display: 'flex', gap: '4px' }}>
                                            {['var(--text-primary)', '#a1a1aa', '#60a5fa', '#4ade80', '#fbbf24', '#f87171'].map(c => (
                                                <button
                                                    key={c}
                                                    role="menuitem"
                                                    type="button"
                                                    aria-label={`Couleur ${c}`}
                                                    onClick={() => { onChangeTextColor(c); handleClose(); }}
                                                    style={{
                                                        width: '16px', height: '16px', borderRadius: '50%',
                                                        background: c, border: '1px solid var(--border-strong)', cursor: 'pointer', padding: 0,
                                                    }}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                )}
                                {onChangeTextAlign && (
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 4px' }}>
                                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Alignement</span>
                                        <div style={{ display: 'flex', gap: '3px' }}>
                                            {(['left', 'center', 'right'] as const).map(a => (
                                                <button
                                                    key={a}
                                                    role="menuitem"
                                                    type="button"
                                                    onClick={() => { onChangeTextAlign(a); handleClose(); }}
                                                    style={{
                                                        padding: '2px 7px', borderRadius: '5px', fontSize: '12px',
                                                        border: '1px solid var(--border-subtle)',
                                                        background: blockData?.textAlign === a ? 'var(--bg-hover)' : 'transparent',
                                                        color: 'var(--text-primary)', cursor: 'pointer',
                                                    }}
                                                >
                                                    {a === 'left' ? 'Gauche' : a === 'center' ? 'Centre' : 'Droite'}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Entrées propres : texte guidé calculé depuis le parcours */}
                        {isComputedBlock && (blockType === 'computed' || blockType === 'code') && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                {onRegenerate && (
                                    <button
                                        role="menuitem"
                                        type="button"
                                        onClick={() => { onRegenerate(); handleClose(); }}
                                        style={rowItemStyle}
                                        onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-hover)')}
                                        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                                    >
                                        <span style={{ fontSize: '12px', color: 'var(--text-primary)' }}>Recalculer le texte</span>
                                    </button>
                                )}
                                {onDetach && (
                                    <button
                                        role="menuitem"
                                        type="button"
                                        onClick={() => { onDetach(); handleClose(); }}
                                        style={rowItemStyle}
                                        onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-hover)')}
                                        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                                    >
                                        <span style={{ fontSize: '12px', color: 'var(--text-primary)' }}>Détacher (convertir en bloc libre)</span>
                                    </button>
                                )}
                                {blockData?.isEdited && onRestoreGenerated && (
                                    <button
                                        role="menuitem"
                                        type="button"
                                        onClick={() => { onRestoreGenerated(); handleClose(); }}
                                        style={rowItemStyle}
                                        onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-hover)')}
                                        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                                    >
                                        <span style={{ fontSize: '12px', color: 'var(--accent-hover)' }}>Revenir au texte calculé</span>
                                    </button>
                                )}
                            </div>
                        )}

                        {/* Entrées propres : Carte (paramètres custom via le même menu que les codes) */}
                        {blockType === 'map' && (
                            <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                {(
                                    <>
                                        <SrMenuRow
                                            highlighted
                                            active={showMapSettings}
                                            hasSubmenu
                                            icon={<MapPin size={14} />}
                                            label="Paramètres de la carte"
                                            detail={`${mapScaleLabel}${mapChunkCount > 1 ? ` · ${mapChunkCount} tr.` : ''}`}
                                            onClick={() => setShowMapSettings(v => !v)}
                                        />
                                        {showMapSettings && (
                                            <div
                                                role="menu"
                                                aria-label="Paramètres de la carte"
                                                className="sr-role-submenu"
                                                style={{
                                                    position: 'static',
                                                    marginTop: '2px',
                                                    width: '100%',
                                                    maxHeight: 'none',
                                                    boxSizing: 'border-box',
                                                }}
                                            >
                                                <div
                                                    style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
                                                    onClick={(e) => e.stopPropagation()}
                                                    onMouseDown={(e) => e.stopPropagation()}
                                                >
                                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '0 2px' }}>
                                                        <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-dim)' }}>
                                                            Carte · {mapScaleLabel}
                                                        </span>
                                                        <span className="font-mono" style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>
                                                            {mapChunkCount > 1 ? `${mapChunkCount} tronçons` : 'Bloc unique'}
                                                        </span>
                                                    </div>

                                                    <div style={{ display: 'flex', gap: '3px', padding: '0 2px' }}>
                                                        {([
                                                            { id: 'document' as const, label: 'Tout le document' },
                                                            { id: 'block' as const, label: 'Ce bloc' },
                                                        ]).map((scope) => {
                                                            const isActive = mapSettingsScope === scope.id;
                                                            return (
                                                                <button
                                                                    key={scope.id}
                                                                    type="button"
                                                                    onClick={() => setMapSettingsScope(scope.id)}
                                                                    style={{
                                                                        flex: 1,
                                                                        padding: '3px 6px',
                                                                        borderRadius: '6px',
                                                                        fontSize: '11px',
                                                                        fontWeight: isActive ? 700 : 500,
                                                                        cursor: 'pointer',
                                                                        border: isActive ? '1px solid var(--accent-default)' : '1px solid var(--border-subtle)',
                                                                        background: isActive ? 'var(--accent-transparent)' : 'transparent',
                                                                        color: isActive ? 'var(--accent-hover)' : 'var(--text-secondary)',
                                                                    }}
                                                                >
                                                                    {scope.label}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>

                                                    <SrModuleSettingsForm
                                                        schema={buildMapSettingsSchema()}
                                                        values={mapSettingValues}
                                                        onChange={handleMapSettingChange}
                                                        compact
                                                    />

                                                    <SrMenuDivider />

                                                    <MapTraceImportSection isMobile={isMobile} />

                                                    <SrMenuDivider />

                                                    <button
                                                        role="menuitem"
                                                        type="button"
                                                        className="sr-role-menuitem"
                                                        onClick={() => {
                                                            window.dispatchEvent(
                                                                new CustomEvent('scoutraider:open-marketplace', {
                                                                    detail: { category: 'maps' },
                                                                }),
                                                            );
                                                            handleClose();
                                                        }}
                                                    >
                                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                                                            <Layers size={13} color="var(--accent-hover)" />
                                                            <span>Parcourir la marketplace des fonds de carte</span>
                                                        </span>
                                                    </button>

                                                    <SrMenuDivider />

                                                    {/* Couleurs du tracé et des bornes */}
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                        <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-dim)', padding: '0 2px' }}>
                                                            Couleurs
                                                        </div>
                                                        {([
                                                            { key: 'routeColor' as const, label: 'Chemin', fallback: '#ABF1BA' },
                                                            { key: 'startColor' as const, label: 'Contour départ', fallback: '#22c55e' },
                                                            { key: 'endColor' as const, label: 'Contour arrivée', fallback: '#ef4444' },
                                                            { key: 'labelColor' as const, label: 'Texte libellé', fallback: '#0f172a' },
                                                            { key: 'labelBackground' as const, label: 'Fond libellé', fallback: '#ffffff' },
                                                        ]).map((row) => {
                                                            const current = (mapPersist[row.key] || row.fallback).toLowerCase();
                                                            return (
                                                                <div key={row.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '0 2px' }}>
                                                                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{row.label}</span>
                                                                    <div style={{ display: 'flex', gap: '3px' }}>
                                                                        {MAP_SWATCHES.map((color) => {
                                                                            const isActive = current === color.toLowerCase();
                                                                            return (
                                                                                <button
                                                                                    key={`${row.key}-${color}`}
                                                                                    role="menuitem"
                                                                                    type="button"
                                                                                    aria-label={`${row.label} ${color}`}
                                                                                    onClick={() => applyMapPatch({ [row.key]: color } as Partial<MiniMapPersist>)}
                                                                                    style={{
                                                                                        width: '14px', height: '14px', borderRadius: '50%',
                                                                                        background: color, padding: 0, cursor: 'pointer',
                                                                                        border: isActive ? '2px solid var(--accent-default)' : '1px solid var(--border-strong)',
                                                                                    }}
                                                                                />
                                                                            );
                                                                        })}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>

                                                    <SrMenuDivider />

                                                    {/* Icônes de départ / arrivée */}
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                        <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-dim)', padding: '0 2px' }}>
                                                            Icônes
                                                        </div>
                                                        {([
                                                            { key: 'startIcon' as const, label: 'Départ', fallback: '🚩' },
                                                            { key: 'endIcon' as const, label: 'Arrivée', fallback: '🏁' },
                                                        ]).map((row) => {
                                                            const current = mapPersist[row.key] ?? row.fallback;
                                                            return (
                                                                <div key={row.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '0 2px' }}>
                                                                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{row.label}</span>
                                                                    <div style={{ display: 'flex', gap: '2px' }}>
                                                                        {MAP_ICONS.map((icon, idx) => {
                                                                            const value = icon || '';
                                                                            const isActive = current === value;
                                                                            return (
                                                                                <button
                                                                                    key={`${row.key}-${idx}`}
                                                                                    role="menuitem"
                                                                                    type="button"
                                                                                    aria-label={value ? `Icône ${value}` : 'Aucune icône'}
                                                                                    onClick={() => applyMapPatch({ [row.key]: value } as Partial<MiniMapPersist>)}
                                                                                    style={{
                                                                                        width: '24px', height: '22px', borderRadius: '5px', padding: 0,
                                                                                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                                                                        fontSize: '12px', lineHeight: 1,
                                                                                        border: isActive ? '1px solid var(--accent-default)' : '1px solid var(--border-subtle)',
                                                                                        background: isActive ? 'var(--accent-transparent)' : 'transparent',
                                                                                        color: 'var(--text-primary)', cursor: 'pointer',
                                                                                    }}
                                                                                >
                                                                                    {value || '∅'}
                                                                                </button>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>

                                                    <SrMenuDivider />

                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                                        <button
                                                            role="menuitem"
                                                            type="button"
                                                            className="sr-role-menuitem"
                                                            onClick={resetMapAppearance}
                                                        >
                                                            <span>Réinitialiser la carte (1:25 000)</span>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </>
                                )}
                                {onOpenOnMap && (
                                    <SrMenuRow
                                        icon={<MapPin size={14} />}
                                        label="Afficher sur la carte"
                                        onClick={() => { onOpenOnMap(); handleClose(); }}
                                    />
                                )}
                            </div>
                        )}

                        {/* 2. CHIFFREMENT & CODES (même sélecteur unifié que les blocs normaux) */}
                        {(blockType === 'code' || blockType === 'computed') && (
                            <div style={{ position: 'relative' }}>
                                <button
                                    role="menuitem"
                                    type="button"
                                    onClick={() => setShowAdvancedCodes(v => !v)}
                                    style={{
                                        width: '100%',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: '8px',
                                        padding: '7px 10px',
                                        borderRadius: '7px',
                                        border: '1px solid rgba(171, 241, 186, 0.22)',
                                        background: 'rgba(171, 241, 186, 0.08)',
                                        color: 'var(--accent-hover)',
                                        fontSize: '12px',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                    }}
                                >
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                                        <Code2 size={14} />
                                        <span>Chiffrement & Codes</span>
                                    </span>
                                    <ChevronRight size={13} />
                                </button>
                                {showAdvancedCodes && (
                                    <CipherPickerSubmenu
                                        placement="side"
                                        currentCipher={currentCipher as ImplementedModuleId}
                                        onSelectCipher={(cId) => {
                                            onChangeCipher?.(cId as ModuleId);
                                            handleClose();
                                        }}
                                    />
                                )}
                            </div>
                        )}

                            {/* Thème narratif appliqué à l'ensemble des phrases calculées */}
                        {blockType === 'computed' && themeIds.length > 0 && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <div style={sectionLabelStyle}>Thème (toutes les phrases calculées)</div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px' }}>
                                    {themeIds.map(tId => {
                                        const isActive = state.theme_id === tId;
                                        return (
                                            <button
                                                key={tId}
                                                role="menuitem"
                                                type="button"
                                                onClick={() => {
                                                    dispatch({ type: 'SET_THEME', themeId: tId });
                                                    handleClose();
                                                }}
                                                style={{
                                                    padding: '3px 8px',
                                                    borderRadius: '6px',
                                                    border: isActive ? '1px solid var(--accent-default)' : '1px solid var(--border-subtle)',
                                                    background: isActive ? 'var(--accent-transparent)' : 'transparent',
                                                    color: isActive ? 'var(--accent-hover)' : 'var(--text-primary)',
                                                    fontSize: '11.5px',
                                                    fontWeight: isActive ? 600 : 400,
                                                    cursor: 'pointer',
                                                }}
                                                onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = 'var(--bg-hover)'; }}
                                                onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}
                                            >
                                                {tId}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Pour texte libre / étape guidée : Chiffrer / Convertir en code (tous les codes) */}
                        {(blockType === 'html' || blockType === 'computed') && onConvertToCode && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', padding: '4px', borderRadius: '8px', background: 'rgba(171, 241, 186, 0.06)', border: '1px solid rgba(171, 241, 186, 0.16)' }}>
                                <div style={{ ...sectionLabelStyle, color: 'var(--accent-hover)' }}>
                                    {blockType === 'computed' ? 'Transformer en code' : 'Chiffrer avec un code'}
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '3px' }}>
                                    {dynamicCiphers.map(c => (
                                        <button
                                            key={c.id}
                                            role="menuitem"
                                            type="button"
                                            onClick={() => { onConvertToCode(c.id); handleClose(); }}
                                            title={c.fullName}
                                            style={{
                                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px',
                                                padding: '4px', borderRadius: '6px', border: '1px solid var(--border-subtle)',
                                                background: 'transparent', color: c.color, fontSize: '10.5px', fontWeight: 600, cursor: 'pointer'
                                            }}
                                            onMouseEnter={e => (e.currentTarget.style.background = `${c.color}15`)}
                                            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                                        >
                                            <Code2 size={11} color={c.color} strokeWidth={2.4} />
                                            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* 3. GUIDAGE (HORAIRE, CARDINAUX, AZIMUT, TOURNANT) — pour blocs calculés */}
                        {blockType === 'computed' && onChangeLanguage && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                <div style={sectionLabelStyle}>Guidage</div>
                                <div style={{ display: 'flex', gap: '3px' }}>
                                    {NAV_LANGUAGES.map(lang => {
                                        const isCurrent = navLanguage === lang.id;
                                        return (
                                            <button
                                                key={lang.id}
                                                type="button"
                                                onClick={() => { onChangeLanguage(lang.id); handleClose(); }}
                                                style={{
                                                    flex: 1,
                                                    padding: '4px 0',
                                                    borderRadius: '6px',
                                                    border: isCurrent ? '1px solid var(--accent-default)' : '1px solid var(--border-subtle)',
                                                    background: isCurrent ? 'rgba(171, 241, 186, 0.15)' : 'transparent',
                                                    color: isCurrent ? 'var(--accent-hover)' : 'var(--text-dim)',
                                                    fontSize: '10.5px',
                                                    fontWeight: isCurrent ? 700 : 500,
                                                    cursor: 'pointer',
                                                    textAlign: 'center',
                                                    transition: 'all 80ms ease'
                                                }}
                                                onMouseEnter={e => { if (!isCurrent) e.currentTarget.style.background = 'var(--bg-hover)'; }}
                                                onMouseLeave={e => { if (!isCurrent) e.currentTarget.style.background = 'transparent'; }}
                                            >
                                                {lang.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* 4. ACTIONS COMPACTES : SOLUTION, VERROUILLAGE, POLICES */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', borderTop: '1px solid var(--border-subtle)', paddingTop: '4px' }}>
                            {/* Toggle Solution / Participant */}
                            {hasSolution && onToggleSolution && (
                                <button
                                    type="button"
                                    onClick={() => { onToggleSolution(); handleClose(); }}
                                    style={rowItemStyle}
                                    onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-hover)')}
                                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                                        {isSolutionView ? <EyeOff size={13} color="var(--semantic-green)" /> : <Eye size={13} color="var(--text-dim)" />}
                                        <span style={{ fontSize: '11px', color: isSolutionView ? 'var(--semantic-green)' : 'var(--text-primary)', fontWeight: 500 }}>
                                            {isSolutionView ? 'Vue organisateur (solution)' : 'Vue participant (chiffré)'}
                                        </span>
                                    </div>
                                    <span style={{ fontSize: '9.5px', color: 'var(--text-dim)', background: 'rgba(255,255,255,0.06)', padding: '1px 5px', borderRadius: '4px' }}>
                                        {isSolutionView ? 'Actif' : 'Masqué'}
                                    </span>
                                </button>
                            )}

                            {/* Toggle Verrouillage */}
                            {onLockToggle && (
                                <button
                                    type="button"
                                    onClick={() => { onLockToggle(); handleClose(); }}
                                    style={rowItemStyle}
                                    onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-hover)')}
                                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                                        {isLocked ? <Lock size={13} color="var(--semantic-orange)" /> : <Unlock size={13} color="var(--text-dim)" />}
                                        <span style={{ fontSize: '11px', color: 'var(--text-primary)', fontWeight: 500 }}>
                                            {isLocked ? 'Étape verrouillée' : 'Verrouiller cette étape'}
                                        </span>
                                    </div>
                                </button>
                            )}

                            {/* Sélecteur de typographie */}
                            {onOpenFontSelector && (
                                <button
                                    type="button"
                                    onClick={() => { onOpenFontSelector(); handleClose(); }}
                                    style={rowItemStyle}
                                    onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-hover)')}
                                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                                        <Palette size={13} color="var(--accent-default)" />
                                        <span style={{ fontSize: '11px', color: 'var(--text-primary)', fontWeight: 500 }}>
                                            Polices et typographie…
                                        </span>
                                    </div>
                                </button>
                            )}

                            {/* Points d'intérêt (POIs) */}
                            {pois.length > 0 && onTogglePOI && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '2px' }}>
                                    <div style={sectionLabelStyle}>Repères (POI)</div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px' }}>
                                        {pois.map(poi => (
                                            <button
                                                key={poi.id}
                                                type="button"
                                                onClick={() => onTogglePOI(poi.id)}
                                                style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '4px',
                                                    padding: '3px 7px',
                                                    borderRadius: '4px',
                                                    border: poi.selected ? '1px solid var(--semantic-orange)' : '1px solid var(--border-subtle)',
                                                    background: poi.selected ? 'rgba(245, 158, 11, 0.15)' : 'transparent',
                                                    color: poi.selected ? 'var(--semantic-orange)' : 'var(--text-dim)',
                                                    fontSize: '10px',
                                                    fontWeight: poi.selected ? 700 : 400,
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                <MapPin size={10} />
                                                <span>{poi.name}</span>
                                                {poi.selected && <Check size={10} strokeWidth={2.5} />}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
                </>,
                document.body
            )}
        </div>
    );
}

// ─── Styles constants pour le menu synthétique ──────────────────────────────
const quickBtnStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '32px',
    height: '28px',
    borderRadius: '6px',
    border: 'none',
    background: 'transparent',
    color: 'var(--text-secondary)',
    cursor: 'pointer',
    transition: 'all 90ms ease',
};

const quickBtnHover = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.style.background = 'var(--bg-hover)';
    e.currentTarget.style.color = 'var(--text-primary)';
};

const quickBtnUnhover = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.style.background = 'transparent';
    e.currentTarget.style.color = 'var(--text-secondary)';
};

const sectionLabelStyle: React.CSSProperties = {
    fontSize: '9.5px',
    fontWeight: 700,
    color: 'var(--text-dim)',
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    paddingLeft: '2px',
};

const rowItemStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    padding: '5px 6px',
    borderRadius: '6px',
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    transition: 'background 80ms ease',
    textAlign: 'left',
};
