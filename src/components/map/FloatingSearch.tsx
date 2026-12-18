import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Search, Loader2, MapPin, Plus, ChevronUp, ChevronDown, Check, X, Info, ShieldAlert, Route, FileText } from 'lucide-react';
import { mapRef } from './MapComponent';
import L from 'leaflet';
import { useApp } from '../../AppContext';
import { useRoutes, useUI, useBottomSheetDrag } from '../../hooks';
import { getMapLayer } from '../../logic/MapConfig';
import { backgroundEngine } from '../../logic/BackgroundEngine';
import { SearchResult, searchIGNWithBias, parseCoords } from '../../logic/geocoding';
import RoutePanel from '../panels/RoutePanel';
import { startPanelDragSession } from '../../utils/panelDrag';

// ── Geolocation marker ─────────────────────────────────────────────────────────
let geoMarker: L.CircleMarker | null = null;

function placeGeoMarker(lat: number, lon: number) {
    const map = mapRef.current;
    if (!map) return;
    if (geoMarker) map.removeLayer(geoMarker);
    geoMarker = L.circleMarker([lat, lon], {
        radius: 8,
        color: 'var(--accent-default)',
        fillColor: 'var(--accent-default)',
        fillOpacity: 0.35,
        weight: 2.5,
    }).addTo(map);
    map.flyTo([lat, lon], 15, { duration: 1 });
}

type GeoState = 'idle' | 'loading' | 'done' | 'failed';

/**
 * Rappel du parcours « itinéraire → carnet » : visible dans le panneau Étapes
 * (desktop déployé, colonne ancrée et bottom sheet mobile). Il distingue ce qui
 * est calculé automatiquement de ce que le chef doit ajouter ou vérifier.
 */
interface FloatingSearchProps {
    isSplitMode?: boolean;
    /** When true: component is inside the left column (not floating). */
    docked?: boolean;
    /** Called when the user clicks the dock button or drags to dock. */
    onDock?: () => void;
    /** Called when the user clicks the undock button or drags to undock. */
    onUndock?: () => void;
    /** Optional controlled height of the expanded body in floating desktop mode. */
    panelHeight?: number | null;
    /** Called when the user resizes or resets the floating desktop body height. */
    onPanelHeightChange?: (h: number | null) => void;
    /** Optional max height clamp (e.g. to avoid overlapping bottom-left Calques). */
    maxFloatingBodyHeight?: number | null;
    /** Called when desktop expanded state changes. */
    onExpandedChange?: (expanded: boolean) => void;
}

export default function FloatingSearch({
    isSplitMode = false,
    docked = false,
    onDock,
    onUndock,
    panelHeight: controlledPanelHeight,
    onPanelHeightChange,
    maxFloatingBodyHeight = null,
    onExpandedChange,
}: FloatingSearchProps) {
    const { state } = useApp();
    const { routes = [], stages = [], dispatch } = useRoutes();
    const { activeIgnLayer } = useUI();

    const [query, setQuery] = useState('');
    const [results, setResults] = useState<SearchResult[]>([]);
    const [showResults, setShowResults] = useState(false);
    const [isSearching, setIsSearching] = useState(false);
    const [isFocused, setIsFocused] = useState(false);
    const [isSatellite, setIsSatellite] = useState(false);
    const [geoState, setGeoState] = useState<GeoState>('idle');
    const [isRouteExpanded, setIsRouteExpanded] = useState(() => docked);
    const [itinCtxMenu, setItinCtxMenu] = useState<{ x: number; y: number } | null>(null);
    const itinCtxRef = useRef<HTMLDivElement>(null);
    const itinLongPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const itinTouchOriginRef = useRef<{ x: number; y: number } | null>(null);
    const itinPillLongPressFired = useRef(false);

    const clearItinLongPress = useCallback(() => {
        if (itinLongPressRef.current) {
            clearTimeout(itinLongPressRef.current);
            itinLongPressRef.current = null;
        }
        itinTouchOriginRef.current = null;
    }, []);

    useEffect(() => {
        if (!itinCtxMenu) return;
        const onDown = (e: PointerEvent) => {
            if (itinCtxRef.current && !itinCtxRef.current.contains(e.target as Node)) {
                setItinCtxMenu(null);
            }
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setItinCtxMenu(null);
        };
        document.addEventListener('pointerdown', onDown, true);
        window.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', onDown, true);
            window.removeEventListener('keydown', onKey);
        };
    }, [itinCtxMenu]);
    const [internalPanelHeight, setInternalPanelHeight] = useState<number | null>(null);
    const panelHeight = controlledPanelHeight !== undefined ? controlledPanelHeight : internalPanelHeight;
    const setPanelHeight = useCallback((h: number | null) => {
        if (onPanelHeightChange) onPanelHeightChange(h);
        else setInternalPanelHeight(h);
    }, [onPanelHeightChange]);
    const [isResizing, setIsResizing] = useState(false);
    const expandedBodyRef = useRef<HTMLDivElement>(null);
    const [mobileSnap, setMobileSnap] = useState<'collapsed' | 'half' | 'full'>('collapsed');
    const [sheetDragHeight, setSheetDragHeight] = useState<number | null>(null);
    const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
    const [mobileItinOpen, setMobileItinOpen] = useState(false);
    const [itinQuery, setItinQuery] = useState('');
    const [itinResults, setItinResults] = useState<SearchResult[]>([]);
    const [itinSearching, setItinSearching] = useState(false);
    const itinSheetDrag = useBottomSheetDrag(() => setMobileItinOpen(false));
    const itinPickerDrag = useBottomSheetDrag(() => setItinCtxMenu(null));
    const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth < 768 : false);

    const searchTimeout = useRef<ReturnType<typeof setTimeout>>();
    const containerRef = useRef<HTMLDivElement>(null);
    const cardRef = useRef<HTMLDivElement>(null);
    const searchBarRef = useRef<HTMLDivElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const [dropdownRect, setDropdownRect] = useState<{ top?: number; bottom?: number; left: number; width: number } | null>(null);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Le bouton recherche mobile se déploie en barre : on donne le focus au champ.
    useEffect(() => {
        if (!isMobile || !mobileSearchOpen) return;
        const id = window.setTimeout(() => searchInputRef.current?.focus(), 40);
        return () => window.clearTimeout(id);
    }, [isMobile, mobileSearchOpen]);

    useEffect(() => {
        const handleToggle = () => {
            if (window.innerWidth < 768) {
                setMobileSnap((prev) => (prev === 'collapsed' ? 'half' : 'collapsed'));
            } else {
                setIsRouteExpanded((prev) => !prev);
            }
        };
        window.addEventListener('scoutraider:toggle-route-panel', handleToggle);
        return () => window.removeEventListener('scoutraider:toggle-route-panel', handleToggle);
    }, []);

    // Desktop Esc collapses the route panel when not typing in an input (but not when docked)
    useEffect(() => {
        if (isMobile || !isRouteExpanded || docked) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            const tag = (document.activeElement as HTMLElement | null)?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA') return;
            setIsRouteExpanded(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isMobile, isRouteExpanded, docked]);

    // When docked, always keep route panel expanded
    useEffect(() => {
        if (docked) setIsRouteExpanded(true);
    }, [docked]);

    useEffect(() => {
        onExpandedChange?.(isRouteExpanded);
    }, [isRouteExpanded, onExpandedChange]);

    useEffect(() => {
        const layer = getMapLayer(activeIgnLayer || 'PLAN.IGN');
        const isSat = layer?.isSatellite || false;
        setIsSatellite(isSat);

        if (isSat) {
            localStorage.setItem('lastSatLayerId', activeIgnLayer);
        } else {
            localStorage.setItem('lastPlanLayerId', activeIgnLayer);
        }
    }, [activeIgnLayer]);

    const handleSatellite = () => {
        const layer = getMapLayer(activeIgnLayer || 'PLAN.IGN');
        const isSat = layer?.isSatellite || false;

        if (isSat) {
            const lastPlan = localStorage.getItem('lastPlanLayerId') || 'PLAN.IGN';
            dispatch({ type: 'SET_IGN_LAYER', layer: lastPlan });
        } else {
            const lastSat = localStorage.getItem('lastSatLayerId') || 'SAT.IGN';
            dispatch({ type: 'SET_IGN_LAYER', layer: lastSat });
        }
    };

    const handleGeolocate = useCallback(() => {
        if (geoState === 'loading') return;
        setGeoState('loading');
        if (!navigator.geolocation) {
            setGeoState('failed');
            setTimeout(() => setGeoState('idle'), 3000);
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const { latitude, longitude } = pos.coords;
                placeGeoMarker(latitude, longitude);
                setGeoState('done');
                setTimeout(() => setGeoState('idle'), 4000);
            },
            () => {
                setGeoState('failed');
                setTimeout(() => setGeoState('idle'), 3000);
            },
            { enableHighAccuracy: true, timeout: 8000 }
        );
    }, [geoState]);

    // Biased IGN autocompletion around current map center
    useEffect(() => {
        const trimmed = query.trim();
        if (!trimmed || trimmed.length < 2 || parseCoords(trimmed)) {
            setResults([]);
            setShowResults(isFocused);
            setIsSearching(false);
            return;
        }
        setIsSearching(true);
        clearTimeout(searchTimeout.current);
        searchTimeout.current = setTimeout(async () => {
            try {
                const center = mapRef.current?.getCenter();
                const r = await searchIGNWithBias(
                    trimmed,
                    center ? { lat: center.lat, lon: center.lng } : null
                );
                setResults(r);
                setShowResults(true);
            } finally {
                setIsSearching(false);
            }
        }, 220);
        return () => clearTimeout(searchTimeout.current);
    }, [query, isFocused]);

    useEffect(() => {
        const handleClickOutside = (e: PointerEvent) => {
            const target = e.target as Node;
            const inContainer = containerRef.current?.contains(target);
            const inDropdown = dropdownRef.current?.contains(target);
            if (!inContainer && !inDropdown) {
                setShowResults(false);
                setIsFocused(false);
                searchInputRef.current?.blur();
            }
        };
        document.addEventListener('pointerdown', handleClickOutside, true);
        return () => document.removeEventListener('pointerdown', handleClickOutside, true);
    }, []);

    useEffect(() => {
        if (!showResults || (!results.length && !isFocused)) {
            setDropdownRect(null);
            return;
        }
        const update = () => {
            const rect = searchBarRef.current?.getBoundingClientRect() || cardRef.current?.getBoundingClientRect();
            if (!rect) return;
            const openUpward = rect.bottom + 240 > window.innerHeight;
            setDropdownRect(
                openUpward
                    ? { bottom: window.innerHeight - rect.top + 6, left: rect.left, width: rect.width }
                    : { top: rect.bottom + 6, left: rect.left, width: rect.width }
            );
        };
        update();
        window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, [showResults, results.length, isFocused, isRouteExpanded, mobileSnap, isMobile, stages.length]);

    useEffect(() => {
        if (!isMobile || !mobileItinOpen) return;
        const trimmed = itinQuery.trim();
        if (parseCoords(trimmed) || trimmed.length < 3) {
            setItinResults([]);
            setItinSearching(false);
            return;
        }
        setItinSearching(true);
        const t = setTimeout(async () => {
            try {
                const map = mapRef.current;
                const bias = map
                    ? { lat: map.getCenter().lat, lon: map.getCenter().lng }
                    : undefined;
                const res = await searchIGNWithBias(trimmed, bias, 5);
                setItinResults(res);
            } catch {
                setItinResults([]);
            } finally {
                setItinSearching(false);
            }
        }, 300);
        return () => clearTimeout(t);
    }, [itinQuery, isMobile, mobileItinOpen]);

    useEffect(() => {
        if (!mobileItinOpen) {
            setItinQuery('');
            setItinResults([]);
            setItinSearching(false);
        }
    }, [mobileItinOpen]);

    const addStageFromResult = useCallback(
        (r: SearchResult) => {
            const anchorIdx =
                state.anchor_stage_idx >= 0 && state.anchor_stage_idx < stages.length
                    ? state.anchor_stage_idx
                    : stages.length - 1;

            dispatch({ type: 'ADD_STAGE', lat: r.lat, lon: r.lon, label: '-', address: r.label });

            if (anchorIdx >= 0 && anchorIdx < stages.length) {
                const prev = stages[anchorIdx];
                dispatch({ type: 'SET_LOADING', isLoading: true, text: 'Calcul du tronçon…' });
                backgroundEngine.enqueue('route_leg', 0, `job-add-${Date.now()}`, {
                    p1: [prev.coords[0], prev.coords[1]],
                    p2: [r.lat, r.lon],
                    profile: 'pedestrian',
                    small_roads: state.small_roads_only,
                    insertIdx: anchorIdx,
                });
                if (anchorIdx < stages.length - 1) {
                    const next = stages[anchorIdx + 1];
                    if (routes[anchorIdx]) dispatch({ type: 'REMOVE_ROUTE', id: routes[anchorIdx].id });
                    backgroundEngine.enqueue('route_leg', 0, `job-add-next-${Date.now()}`, {
                        p1: [r.lat, r.lon],
                        p2: [next.coords[0], next.coords[1]],
                        profile: 'pedestrian',
                        small_roads: state.small_roads_only,
                        insertIdx: anchorIdx + 1,
                    });
                }
            }
            dispatch({ type: 'SET_ACTIVE_TOOL', tool: 'route' });
            mapRef.current?.flyTo([r.lat, r.lon], Math.max(mapRef.current.getZoom(), 14), { duration: 0.7 });
            setQuery('');
            setShowResults(false);
            setIsFocused(false);
        },
        [state.anchor_stage_idx, state.small_roads_only, stages, routes, dispatch]
    );

    // Entrée visible « Nouvel itinéraire » : crée un itinéraire vide et ouvre
    // l'édition des étapes, sans passer par le clic droit / appui long.
    const handleNewItinerary = useCallback(() => {
        dispatch({ type: 'ADD_ITINERARY' });
        dispatch({
            type: 'ADD_NOTIFICATION',
            message: 'Nouvel itinéraire créé — ajoutez le départ sur la carte ou par recherche.',
            notifType: 'info',
        });
        setItinCtxMenu(null);
        if (isMobile) {
            setMobileSearchOpen(false);
            setMobileItinOpen(true);
        } else {
            setIsRouteExpanded(true);
        }
    }, [dispatch, isMobile]);

    const selectResult = (r: SearchResult) => {
        if (effectiveExpanded) {
            addStageFromResult(r);
        } else {
            setQuery(r.label);
            setShowResults(false);
            setIsFocused(false);
            mapRef.current?.flyTo([r.lat, r.lon], 15, { duration: 1 });
        }
        if (isMobile) setMobileSearchOpen(false);
    };

    const addStageFromItinSearch = (r: SearchResult) => {
        addStageFromResult(r);
        setItinQuery('');
        setItinResults([]);
    };

    const submitItinSearch = () => {
        const trimmed = itinQuery.trim();
        if (!trimmed) return;
        const coords = parseCoords(trimmed);
        if (coords) {
            dispatch({ type: 'ADD_STAGE', lat: coords.lat, lon: coords.lon, label: '-', address: '' });
            dispatch({ type: 'SET_ACTIVE_TOOL', tool: 'route' });
            mapRef.current?.flyTo([coords.lat, coords.lon], Math.max(mapRef.current?.getZoom() ?? 13, 14), { duration: 0.7 });
            setItinQuery('');
            setItinResults([]);
            return;
        }
        if (itinResults[0]) addStageFromItinSearch(itinResults[0]);
    };

    const handlePickOnMap = () => {
        setShowResults(false);
        setIsFocused(false);
        dispatch({ type: 'SET_ACTIVE_TOOL', tool: 'route' });
        dispatch({
            type: 'ADD_NOTIFICATION',
            message: 'Cliquez sur la carte pour placer une étape.',
            notifType: 'info',
        });
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Escape') {
            setShowResults(false);
            setIsFocused(false);
            searchInputRef.current?.blur();
            return;
        }
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const coords = parseCoords(query);
        if (coords) {
            selectResult({
                label: `${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)}`,
                lat: coords.lat,
                lon: coords.lon,
            });
        } else if (results.length > 0) {
            selectResult(results[0]);
        }
    };

    const geoIcon = () => {
        if (geoState === 'loading') {
            return (
                <svg
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="spin"
                    style={{ transformOrigin: 'center' }}
                >
                    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                </svg>
            );
        }
        if (geoState === 'failed') {
            return (
                <svg
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="var(--semantic-danger)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                >
                    <path d="M12 19v3" />
                    <path d="M12 2v3" />
                    <path d="M18.89 13.24a7 7 0 0 0-8.13-8.13" />
                    <path d="M19 12h3" />
                    <path d="M2 12h3" />
                    <path d="m2 2 20 20" />
                    <path d="M7.05 7.05a7 7 0 0 0 9.9 9.9" />
                </svg>
            );
        }
        return (
            <svg
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <line x1="2" x2="5" y1="12" y2="12" />
                <line x1="19" x2="22" y1="12" y2="12" />
                <line x1="12" x2="12" y1="2" y2="5" />
                <line x1="12" x2="12" y1="19" y2="22" />
                <circle cx="12" cy="12" r="7" />
                <circle cx="12" cy="12" r="3" />
            </svg>
        );
    };

    const toolbarStyle: React.CSSProperties = {
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        padding: '4px',
        height: '40px',
        background: 'var(--bg-elevated)',
        border: 'none',
        borderRadius: 'var(--sr-tb-outer-r)',
        pointerEvents: 'all',
        flexShrink: 0,
    };

    const tbBtnStyle = (active = false): React.CSSProperties => ({
        width: '32px',
        height: '32px',
        border: 'none',
        background: active ? 'rgba(171, 241, 186, 0.16)' : 'transparent',
        borderRadius: 'var(--sr-tb-inner-r)',
        cursor: 'pointer',
        color: active ? 'var(--accent-default)' : geoState === 'failed' ? 'var(--semantic-danger)' : 'var(--text-secondary)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'background 100ms ease, color 100ms ease',
    });

    // ── Long-press drag to dock (fires custom events picked up by MapWorkspace) ─
    const [isDraggingBar, setIsDraggingBar] = useState(false);
    // hover states for 6-dot drag hint on icons
    const [searchIconHover, setSearchIconHover] = useState(false);

    const handleBarPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
        if (docked) return;
        startPanelDragSession(e, 'etapes', {
            ignoreInput: true,
            onDragStateChange: setIsDraggingBar,
        });
    }, [docked]);

    const handleDockedHeaderPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
        if (!docked || isMobile) return;
        startPanelDragSession(e, 'etapes', {
            fromDocked: true,
            ignoreButton: true,
            onDragStateChange: setIsDraggingBar,
        });
    }, [docked, isMobile]);

    const hasStages = stages && stages.length > 0;
    const itineraries = state.itineraries || [];
    const activeItin = itineraries.find((it) => it.id === state.active_itinerary_id) || itineraries[itineraries.length - 1] || null;
    const noTraces = !activeItin;
    const showItinColorDot = Boolean(activeItin && !['#2d8ceb', '#abf1ba'].includes(activeItin.color.toLowerCase()));

    // Top search bar row (always stays at the top; Étapes toggle button switches icon between Route and ChevronUp)
    // Sur mobile l'itinéraire vit dans son propre panneau en haut à gauche ;
    // la barre de recherche du bas ne se déploie plus en bottom sheet.
    const effectiveExpanded = isMobile ? false : isRouteExpanded;

    // Desktop bottom drag-to-resize handle
    const handleDesktopResizeStart = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        e.preventDefault();
        e.stopPropagation();
        const startY = e.clientY;
        const startHeight = expandedBodyRef.current?.getBoundingClientRect().height || 260;
        setIsResizing(true);

        const onMove = (ev: PointerEvent) => {
            const maxH = Math.max(200, window.innerHeight - 104);
            const nextH = Math.round(Math.max(110, Math.min(maxH, startHeight + (ev.clientY - startY))));
            setPanelHeight(nextH);
        };
        const onUp = () => {
            setIsResizing(false);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
    }, [setPanelHeight]);

    // Mobile bottom sheet drag handle (snaps between collapsed / half / full)
    const handleSheetDragStart = useCallback(
        (e: React.PointerEvent<HTMLDivElement>) => {
            if (!isMobile) return;
            e.preventDefault();
            e.stopPropagation();
            const startY = e.clientY;
            const vh = window.innerHeight;
            const halfPx = Math.round(vh * 0.5);
            const fullPx = Math.round(vh * 0.86);
            const collapsedPx = 56;
            const startH =
                mobileSnap === 'full' ? fullPx : mobileSnap === 'half' ? halfPx : collapsedPx;

            let latestH = startH;
            setSheetDragHeight(startH);

            const onMove = (ev: PointerEvent) => {
                latestH = Math.round(Math.max(collapsedPx, Math.min(fullPx, startH + (startY - ev.clientY))));
                setSheetDragHeight(latestH);
            };
            const onUp = () => {
                setSheetDragHeight(null);
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
                window.removeEventListener('pointercancel', onUp);
                if (latestH < (collapsedPx + halfPx) / 2) {
                    setMobileSnap('collapsed');
                } else if (latestH < (halfPx + fullPx) / 2) {
                    setMobileSnap('half');
                } else {
                    setMobileSnap('full');
                }
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            window.addEventListener('pointercancel', onUp);
        },
        [isMobile, mobileSnap]
    );

    // ── Shared close-button style (same as LayerManagerPanel) ───────────────
    const closeBtnStyle: React.CSSProperties = {
        width: 28, height: 28, flexShrink: 0,
        border: 'none', borderRadius: 'var(--sr-map-btn-r)',
        background: 'transparent', color: 'var(--text-dim)',
        cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 15, lineHeight: 1,
        transition: 'background 100ms, color 100ms',
    };

    const searchRow = (
        <>
        {/* Docked header: "Étapes · nom itinéraire · N [✕]" — draggable to move dock side or undock to map */}
        {docked && !isMobile && (
            <div
                onPointerDown={handleDockedHeaderPointerDown}
                onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setItinCtxMenu({ x: e.clientX, y: e.clientY });
                }}
                onMouseEnter={() => setSearchIconHover(true)}
                onMouseLeave={() => setSearchIconHover(false)}
                title="Maintenir et glisser pour déplacer ou remettre sur la carte"
                style={{
                    display: 'flex', alignItems: 'center',
                    padding: '0 8px 0 12px', height: 40, flexShrink: 0,
                    gap: 8,
                    cursor: isDraggingBar ? 'grabbing' : 'grab',
                    userSelect: 'none',
                    touchAction: 'none',
                }}
            >
                {searchIconHover && (
                    <svg width="9" height="12" viewBox="0 0 10 14" fill="var(--text-secondary)" aria-hidden="true" style={{ flexShrink: 0 }}>
                        <circle cx="2.5" cy="2" r="1.3"/><circle cx="7.5" cy="2" r="1.3"/>
                        <circle cx="2.5" cy="7" r="1.3"/><circle cx="7.5" cy="7" r="1.3"/>
                        <circle cx="2.5" cy="12" r="1.3"/><circle cx="7.5" cy="12" r="1.3"/>
                    </svg>
                )}
                <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '0.01em', flexShrink: 0 }}>
                    Étapes
                </span>
                {activeItin && (
                    <>
                        <span style={{ color: 'var(--text-dim)', fontSize: 11, flexShrink: 0 }}>·</span>
                        {activeItin.color && (
                            <span aria-hidden="true" style={{
                                width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                                background: activeItin.visible !== false ? activeItin.color : 'transparent',
                                border: activeItin.visible !== false ? '1.5px solid transparent' : `1.5px solid ${activeItin.color}`,
                            }} />
                        )}
                        <span style={{
                            fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)',
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                            flex: 1, minWidth: 0,
                        }}>
                            {activeItin.name}
                        </span>
                        {stages.length > 0 && (
                            <span className="tabular-nums" style={{
                                fontSize: '10.5px', fontWeight: 700,
                                padding: '2px 7px', borderRadius: 'var(--sr-nested-pill-r)',
                                background: 'rgba(171, 241, 186, 0.16)',
                                color: 'var(--accent-default)', lineHeight: 1.25,
                                fontFamily: 'var(--font-mono)', flexShrink: 0,
                            }}>
                                {stages.length}
                            </span>
                        )}
                    </>
                )}
                <button
                    type="button"
                    onClick={handleNewItinerary}
                    onPointerDown={(e) => e.stopPropagation()}
                    title="Démarrer un itinéraire de raid"
                    aria-label="Nouvel itinéraire"
                    style={{
                        width: isMobile ? 44 : 28,
                        height: isMobile ? 44 : 28,
                        flexShrink: 0,
                        border: 'none',
                        borderRadius: 'var(--sr-map-btn-r)',
                        background: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginLeft: activeItin ? 0 : 'auto',
                        transition: 'background 100ms ease',
                    }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'var(--bg-surface)'; }}
                >
                    <Plus size={14} strokeWidth={2.4} aria-hidden="true" />
                </button>
                {onUndock && (
                    <button
                        type="button"
                        onClick={onUndock}
                        title="Fermer le panneau"
                        aria-label="Fermer le panneau Étapes"
                        style={closeBtnStyle}
                        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--text-dim)'; }}
                    >
                        ✕
                    </button>
                )}
            </div>
        )}
        <div
            ref={searchBarRef}
            className={docked || effectiveExpanded ? 'sr-map-search-field' : undefined}
            onPointerDown={!isMobile && !docked ? handleBarPointerDown : undefined}
            onMouseEnter={!isMobile && !docked ? () => setSearchIconHover(true) : undefined}
            onMouseLeave={!isMobile && !docked ? () => setSearchIconHover(false) : undefined}
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: effectiveExpanded ? '10px' : '10px',
                margin: docked ? '0 6px' : effectiveExpanded ? '6px 6px 0' : 0,
                padding: docked
                    ? '0 6px 0 10px'
                    : effectiveExpanded
                      ? '4px 4px 4px 10px'
                      : '4px 4px 4px 12px',
                height: docked ? '38px' : '40px',
                flexShrink: 0,
                borderRadius: docked || effectiveExpanded ? 'var(--sr-map-row-r)' : 'var(--sr-tb-outer-r)',
                background: docked || effectiveExpanded ? 'var(--bg-surface)' : 'transparent',
                userSelect: 'none',
                cursor: !isMobile && !docked ? (isDraggingBar ? 'grabbing' : 'grab') : undefined,
                touchAction: 'none',
            }}
        >
            <style>{`.sr-search-input::placeholder { color: var(--text-dim); opacity: 1; }`}</style>

            {/* Left icon: 6-dots on hover (drag hint) or letter/spinner */}
            {effectiveExpanded ? (
                <div
                    aria-hidden="true"
                    title={!isMobile && !docked ? `Prochaine étape : ${String.fromCharCode(65 + stages.length)} · maintenir pour déplacer` : `Prochaine étape : ${String.fromCharCode(65 + stages.length)}`}
                    style={{
                        width: '22px', height: '22px', borderRadius: 'var(--sr-map-seg-btn-r)',
                        border: 'none',
                        background: searchIconHover && !isMobile && !docked ? 'transparent' : 'rgba(255,255,255,0.07)',
                        color: 'var(--text-secondary)', fontWeight: 800,
                        fontSize: '10.5px', fontFamily: 'var(--font-mono)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexShrink: 0,
                        cursor: !isMobile && !docked ? (isDraggingBar ? 'grabbing' : 'grab') : undefined,
                        transition: 'background 120ms',
                    }}
                >
                    {isSearching ? (
                        <Loader2 size={12} className="spin" color="var(--text-dim)" />
                    ) : searchIconHover && !isMobile && !docked ? (
                        <svg width="11" height="13" viewBox="0 0 10 14" fill="currentColor" aria-hidden="true">
                            <circle cx="2.5" cy="2"  r="1.3"/><circle cx="7.5" cy="2"  r="1.3"/>
                            <circle cx="2.5" cy="7"  r="1.3"/><circle cx="7.5" cy="7"  r="1.3"/>
                            <circle cx="2.5" cy="12" r="1.3"/><circle cx="7.5" cy="12" r="1.3"/>
                        </svg>
                    ) : (
                        String.fromCharCode(65 + stages.length)
                    )}
                </div>
            ) : isSearching ? (
                <Loader2 size={15} className="spin" color="var(--text-dim)" style={{ flexShrink: 0 }} />
            ) : (
                <>
                    {!isMobile && !docked && searchIconHover
                        ? <svg width="11" height="13" viewBox="0 0 10 14" fill="var(--text-secondary)" aria-hidden="true" style={{ flexShrink: 0 }}>
                            <circle cx="2.5" cy="2"  r="1.3"/><circle cx="7.5" cy="2"  r="1.3"/>
                            <circle cx="2.5" cy="7"  r="1.3"/><circle cx="7.5" cy="7"  r="1.3"/>
                            <circle cx="2.5" cy="12" r="1.3"/><circle cx="7.5" cy="12" r="1.3"/>
                          </svg>
                        : <Search size={15} color="var(--text-secondary)" strokeWidth={2} style={{ flexShrink: 0 }} />
                    }
                </>
            )}
            <input
                ref={searchInputRef}
                type="text"
                className="sr-search-input"
                aria-label={effectiveExpanded ? 'Ajouter une étape par lieu ou coordonnées' : 'Rechercher un lieu'}
                placeholder={effectiveExpanded ? 'Ajouter une étape…' : 'Rechercher un lieu…'}
                style={{
                    flex: 1,
                    minWidth: 0,
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    padding: '0 2px',
                    color: 'var(--text-primary)',
                    fontSize: '13px',
                    fontFamily: 'var(--font-ui)',
                }}
                value={query}
                onChange={(e) => {
                    const val = e.target.value;
                    setQuery(val);
                    if (val.trim().length > 0 && noTraces) {
                        dispatch({ type: 'ADD_ITINERARY' });
                    }
                }}
                onFocus={() => {
                    setIsFocused(true);
                    setShowResults(true);
                }}
                onBlur={() => {
                    setTimeout(() => {
                        setIsFocused(false);
                        setShowResults(false);
                    }, 140);
                }}
                onKeyDown={handleKeyDown}
            />
            {query && (
                <button
                    type="button"
                    aria-label="Effacer la recherche"
                    onClick={() => {
                        setQuery('');
                        setResults([]);
                        searchInputRef.current?.focus();
                    }}
                    style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: 'var(--text-secondary)',
                        padding: '4px 6px',
                        lineHeight: 1,
                        fontSize: '16px',
                        flexShrink: 0,
                    }}
                >
                    ×
                </button>
            )}

            {isMobile && !docked && (
                <button
                    type="button"
                    aria-label="Fermer la recherche"
                    onClick={() => {
                        setMobileSearchOpen(false);
                        setShowResults(false);
                        setIsFocused(false);
                        searchInputRef.current?.blur();
                    }}
                    style={{
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        color: 'var(--text-secondary)',
                        width: '34px',
                        height: '34px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        borderRadius: '9px',
                    }}
                >
                    <X size={17} />
                </button>
            )}

            {/* Itinerary toggle button — desktop/mobile: l'itinéraire est déplacé
                dans un panneau haut-gauche sur mobile. */}
            {!docked && !isMobile && (
            <button
                type="button"
                aria-expanded={effectiveExpanded}
                aria-label={
                    activeItin
                        ? `Étapes de ${activeItin.name}, ${stages.length} étape${stages.length > 1 ? 's' : ''}`
                        : 'Étapes'
                }
                onClick={() => {
                    if (isMobile) {
                        setMobileSnap((prev) => (prev === 'collapsed' ? 'half' : 'collapsed'));
                    } else {
                        setIsRouteExpanded((prev) => !prev);
                    }
                }}
                onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setItinCtxMenu({ x: e.clientX, y: e.clientY });
                }}
                onTouchStart={(e) => {
                    if (e.touches.length !== 1) return;
                    const t = e.touches[0];
                    itinTouchOriginRef.current = { x: t.clientX, y: t.clientY };
                    clearItinLongPress();
                    itinLongPressRef.current = setTimeout(() => {
                        itinLongPressRef.current = null;
                        itinTouchOriginRef.current = null;
                        setItinCtxMenu({ x: t.clientX, y: t.clientY });
                    }, 500);
                }}
                onTouchMove={(e) => {
                    if (!itinLongPressRef.current || !itinTouchOriginRef.current || e.touches.length !== 1) return;
                    const dx = e.touches[0].clientX - itinTouchOriginRef.current.x;
                    const dy = e.touches[0].clientY - itinTouchOriginRef.current.y;
                    if (Math.hypot(dx, dy) > 8) clearItinLongPress();
                }}
                onTouchEnd={clearItinLongPress}
                onTouchCancel={clearItinLongPress}
                title={activeItin ? `${activeItin.name} · clic droit pour changer d'itinéraire` : 'Étapes · bouton + ou clic droit pour démarrer un itinéraire'}
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    height: '32px',
                    padding: isMobile ? '0 8px' : '0 10px',
                    borderRadius: effectiveExpanded ? 'var(--sr-map-btn-r)' : 'var(--sr-tb-inner-r)',
                    border: 'none',
                    background: effectiveExpanded ? 'rgba(255, 255, 255, 0.06)' : 'transparent',
                    color: effectiveExpanded || hasStages
                        ? 'var(--text-primary)'
                        : 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 600,
                    flexShrink: 0,
                }}
            >
                {/* Icon */}
                {effectiveExpanded ? (
                    <ChevronUp size={15} strokeWidth={2.3} aria-hidden="true" />
                ) : activeItin ? (
                    <span
                        aria-hidden="true"
                        style={{
                            width: 10, height: 10, borderRadius: '50%', flexShrink: 0,
                            background: activeItin.visible !== false ? activeItin.color : 'transparent',
                            border: activeItin.visible !== false
                                ? '1.5px solid transparent'
                                : `1.5px solid ${activeItin.color}`,
                            transition: 'background-color 150ms ease, border-color 150ms ease',
                        }}
                    />
                ) : (
                    <ChevronDown size={14} strokeWidth={2} aria-hidden="true" />
                )}
                <span
                    style={{
                        maxWidth: isMobile ? '84px' : '116px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                    }}
                >
                    {activeItin ? activeItin.name : 'Étapes'}
                </span>
                {!noTraces && (
                    <span
                        className="tabular-nums"
                        style={{
                            fontSize: '10.5px',
                            fontWeight: 700,
                            padding: '1px 6px',
                            borderRadius: 'var(--sr-nested-pill-r)',
                            background: effectiveExpanded || stages.length > 0 ? 'rgba(171, 241, 186, 0.16)' : 'rgba(255, 255, 255, 0.10)',
                            color: effectiveExpanded || stages.length > 0 ? 'var(--accent-default)' : 'var(--text-primary)',
                            lineHeight: 1.25,
                            fontFamily: 'var(--font-mono)',
                            flexShrink: 0,
                        }}
                    >
                        {stages.length}
                    </span>
                )}
            </button>
            )}

            {/* Entrée visible pour démarrer un itinéraire sans clic droit ni appui long */}
            {!docked && !isMobile && (
                <button
                    type="button"
                    onClick={handleNewItinerary}
                    onPointerDown={(e) => e.stopPropagation()}
                    aria-label="Nouvel itinéraire"
                title="Démarrer un itinéraire de raid"
                    style={{
                        width: '32px',
                        height: '32px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: effectiveExpanded ? 'var(--sr-map-btn-r)' : 'var(--sr-tb-inner-r)',
                        border: 'none',
                        background: 'var(--bg-hover)',
                        color: 'var(--text-primary)',
                        cursor: 'pointer',
                        flexShrink: 0,
                    }}
                >
                    <Plus size={15} strokeWidth={2.4} aria-hidden="true" />
                </button>
            )}
        </div>
        </>
    );

    return (
        <div
            ref={containerRef}
            id="top-left-container"
            style={
                docked
                    ? {
                          display: 'flex',
                          flexDirection: 'column',
                          flex: 1,
                          minHeight: 0,
                          pointerEvents: 'all',
                          overflow: 'hidden',
                      }
                    : isMobile
                      ? {
                            position: 'absolute',
                            top: '12px',
                            left: '12px',
                            right: '12px',
                            zIndex: 1300,
                            display: 'flex',
                            flexDirection: 'column',
                            pointerEvents: 'none',
                        }
                      : {
                            position: 'absolute',
                            top: '16px',
                            left: '16px',
                            zIndex: 1200,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px',
                            pointerEvents: 'none',
                            maxWidth: 'calc(100% - 32px)',
                        }
            }
        >
            {isMobile && !docked && (
                <>
                    <button
                        type="button"
                        className="sr-map-fab"
                        aria-expanded={mobileItinOpen}
                        aria-label={activeItin
                            ? `Étapes de ${activeItin.name}, ${stages.length} étape${stages.length > 1 ? 's' : ''}`
                            : 'Ouvrir les étapes et démarrer un itinéraire'}
                        title={activeItin ? `${activeItin.name} · appui long pour changer d'itinéraire` : 'Étapes · appui long pour changer d’itinéraire, ou Nouvel itinéraire dans le panneau'}
                        onClick={() => {
                            if (itinPillLongPressFired.current) {
                                itinPillLongPressFired.current = false;
                                return;
                            }
                            setMobileSearchOpen(false);
                            setMobileItinOpen((prev) => !prev);
                        }}
                        onContextMenu={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setItinCtxMenu({ x: e.clientX, y: e.clientY });
                        }}
                        onTouchStart={(e) => {
                            if (e.touches.length !== 1) return;
                            itinPillLongPressFired.current = false;
                            const t = e.touches[0];
                            itinTouchOriginRef.current = { x: t.clientX, y: t.clientY };
                            clearItinLongPress();
                            itinLongPressRef.current = setTimeout(() => {
                                itinLongPressRef.current = null;
                                itinTouchOriginRef.current = null;
                                itinPillLongPressFired.current = true;
                                setItinCtxMenu({ x: t.clientX, y: t.clientY });
                            }, 500);
                        }}
                        onTouchMove={(e) => {
                            if (!itinLongPressRef.current || !itinTouchOriginRef.current || e.touches.length !== 1) return;
                            const dx = e.touches[0].clientX - itinTouchOriginRef.current.x;
                            const dy = e.touches[0].clientY - itinTouchOriginRef.current.y;
                            if (Math.hypot(dx, dy) > 8) clearItinLongPress();
                        }}
                        onTouchEnd={clearItinLongPress}
                        onTouchCancel={clearItinLongPress}
                        style={{
                            position: 'fixed',
                            left: 'max(12px, env(safe-area-inset-left, 12px))',
                            bottom: 'calc(32px + env(safe-area-inset-bottom, 0px) + var(--sr-vv-bottom, 0px))',
                            zIndex: 1300,
                            width: '48px',
                            height: '48px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: '15px',
                            border: 'none',
                            outline: mobileItinOpen ? '1.5px solid var(--accent-default)' : 'none',
                            background: 'var(--bg-elevated)',
                            color: mobileItinOpen ? 'var(--accent-default)' : 'var(--text-primary)',
                            cursor: 'pointer',
                            pointerEvents: 'all',
                        }}
                    >
                        <MapPin size={19} strokeWidth={2.1} aria-hidden="true" />
                        {stages.length > 0 && (
                            <span className="tabular-nums" style={{
                                position: 'absolute',
                                top: '-4px',
                                right: '-4px',
                                minWidth: '18px',
                                height: '18px',
                                padding: '0 4px',
                                borderRadius: '999px',
                                background: 'var(--accent-default)',
                                color: 'var(--accent-primary-text)',
                                fontSize: '10px',
                                fontWeight: 800,
                                lineHeight: '18px',
                                fontFamily: 'var(--font-mono)',
                                textAlign: 'center',
                                boxShadow: '0 1px 4px rgba(0,0,0,0.35)',
                            }}>
                                {stages.length}
                            </span>
                        )}
                    </button>

                    {mobileItinOpen && createPortal(
                        <>
                            <div
                                className="bottom-sheet-backdrop"
                                style={{ zIndex: 2500 }}
                                onClick={() => setMobileItinOpen(false)}
                                aria-hidden="true"
                            />
                            <div
                                className="bottom-sheet-panel"
                                role="dialog"
                                aria-modal="true"
                                aria-label="Étapes et itinéraire"
                                style={{ ...itinSheetDrag.sheetStyle, height: 'min(68dvh, calc(var(--sr-vvh, 100dvh) - 12px))', maxHeight: 'calc(var(--sr-vvh, 100dvh) - 12px)', zIndex: 2600 }}
                            >
                                <button
                                    type="button"
                                    className="bottom-sheet-handle-zone"
                                    onClick={() => setMobileItinOpen(false)}
                                    aria-label="Replier le panneau des étapes"
                                    style={{ width: '100%', background: 'transparent', border: 'none' }}
                                    {...itinSheetDrag.handleProps}
                                >
                                    <div className="bottom-sheet-handle-bar" />
                                </button>

                                {/* Recherche dédiée à l'édition d'itinéraire : ajoute une étape. */}
                                <div style={{ padding: '0 12px 10px', flexShrink: 0 }}>
                                    <div
                                        className="sr-mkt-search"
                                        style={{ height: '38px', paddingRight: '6px' }}
                                    >
                                        <Search size={15} color="var(--text-dim)" aria-hidden="true" style={{ flexShrink: 0 }} />
                                        <input
                                            type="text"
                                            aria-label="Ajouter une étape par lieu ou coordonnées"
                                            placeholder="Ajouter une étape…"
                                            value={itinQuery}
                                            onChange={(e) => setItinQuery(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    submitItinSearch();
                                                }
                                            }}
                                        />
                                        {itinQuery && (
                                            <button
                                                type="button"
                                                aria-label="Effacer la recherche d’étape"
                                                onClick={() => {
                                                    setItinQuery('');
                                                    setItinResults([]);
                                                }}
                                                style={{
                                                    background: 'transparent',
                                                    border: 'none',
                                                    color: 'var(--text-dim)',
                                                    cursor: 'pointer',
                                                    padding: '2px',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    flexShrink: 0,
                                                }}
                                            >
                                                <X size={13} />
                                            </button>
                                        )}
                                        {itinSearching && (
                                            <Loader2 size={13} className="spin" color="var(--text-dim)" style={{ flexShrink: 0 }} />
                                        )}
                                    </div>
                                    {itinResults.length > 0 && (
                                        <div
                                            style={{
                                                marginTop: '6px',
                                                maxHeight: '174px',
                                                overflowY: 'auto',
                                                borderRadius: 'var(--sr-map-row-r)',
                                                background: 'var(--bg-surface)',
                                                padding: '4px',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '2px',
                                                overscrollBehavior: 'contain',
                                            }}
                                        >
                                            {itinResults.map((r, i) => (
                                                <button
                                                    key={`${r.label}-${i}`}
                                                    type="button"
                                                    onClick={() => addStageFromItinSearch(r)}
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '9px',
                                                        width: '100%',
                                                        minHeight: '40px',
                                                        padding: '7px 10px',
                                                        background: 'transparent',
                                                        border: 'none',
                                                        borderRadius: 'var(--sr-map-btn-r)',
                                                        color: 'var(--text-primary)',
                                                        fontSize: '12px',
                                                        textAlign: 'left',
                                                        cursor: 'pointer',
                                                    }}
                                                >
                                                    <MapPin size={14} color="var(--text-dim)" style={{ flexShrink: 0 }} aria-hidden="true" />
                                                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {r.label}
                                                    </span>
                                                    <Plus size={14} color="var(--accent-hover)" style={{ flexShrink: 0 }} aria-hidden="true" />
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                                    <RoutePanel
                                        embedded={true}
                                        isMobile={true}
                                        onClose={() => setMobileItinOpen(false)}
                                        onStageSelected={() => setMobileItinOpen(false)}
                                    />
                                </div>
                            </div>
                        </>,
                        document.body,
                    )}
                </>
            )}

            <div
                style={{
                    display: 'flex',
                    gap: '8px',
                    pointerEvents: 'none',
                    alignItems: docked ? 'stretch' : isMobile ? 'center' : 'flex-start',
                    width: '100%',
                    flex: docked ? 1 : undefined,
                    minHeight: docked ? 0 : undefined,
                }}
            >
                {/* Desktop: top-left floating panel | Mobile: 3-snap bottom sheet | Docked: fills column */}
                <div
                    ref={cardRef}
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        background: docked
                            ? 'transparent'
                            : isMobile && !mobileSearchOpen
                              ? 'transparent'
                              : effectiveExpanded
                                ? 'var(--bg-panel)'
                                : 'var(--bg-elevated)',
                        border: 'none',
                        borderRadius: docked ? 0 : (isMobile ? 'var(--sr-map-row-r)' : effectiveExpanded ? 'var(--sr-map-panel-r)' : 'var(--sr-tb-outer-r)'),
                        pointerEvents: 'all',
                        position: 'relative',
                        width: docked ? '100%' : (isMobile ? (mobileSearchOpen ? '100%' : 'auto') : 'var(--panel-width)'),
                        height: docked ? '100%' : undefined,
                        flex: (docked || (isMobile && mobileSearchOpen)) ? 1 : '0 0 auto',
                        minWidth: 0,
                        minHeight: docked ? 0 : undefined,
                        overflow: docked ? 'hidden' : 'visible',
                        ...(isMobile && !docked && (sheetDragHeight !== null || mobileSnap !== 'collapsed')
                            ? {
                                  height:
                                      sheetDragHeight !== null
                                          ? `${sheetDragHeight}px`
                                          : mobileSnap === 'full'
                                            ? '86dvh'
                                            : '50dvh',
                                  transition: sheetDragHeight === null ? 'height 200ms ease' : undefined,
                              }
                            : {}),
                    }}
                >
                    {isMobile && !docked && !mobileSearchOpen ? (
                        <button
                            type="button"
                            className="sr-map-fab"
                            aria-label="Rechercher un lieu"
                            title="Rechercher un lieu"
                            onClick={() => {
                                setMobileItinOpen(false);
                                setMobileSearchOpen(true);
                            }}
                            style={{
                                width: '48px',
                                height: '48px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderRadius: '15px',
                                border: 'none',
                                background: 'var(--bg-elevated)',
                                color: 'var(--text-primary)',
                                cursor: 'pointer',
                                pointerEvents: 'all',
                            }}
                        >
                            <Search size={20} strokeWidth={2.1} />
                        </button>
                    ) : (
                      <>
                        {/* Search Bar stays pinned at the TOP */}
                        {searchRow}
                      </>
                    )}

                    {/* Expanded Stages Body: desktop only ; sur mobile l'itinéraire
                        est rendu dans le panneau haut-gauche. */}
                    {effectiveExpanded && !isMobile && (
                        <>
                            <div
                                ref={expandedBodyRef}
                                data-etapes-body="true"
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    overflow: 'hidden',
                                    ...(docked
                                        ? { flex: 1, minHeight: 0 }
                                        : isMobile
                                          ? { flex: 1, minHeight: 0 }
                                          : {
                                                height: panelHeight !== null ? `${panelHeight}px` : undefined,
                                                maxHeight: maxFloatingBodyHeight !== null
                                                    ? `${maxFloatingBodyHeight}px`
                                                    : panelHeight !== null ? 'calc(100dvh - 104px)' : '60dvh',
                                                minHeight: 0,
                                            }),
                                }}
                            >
                                <RoutePanel
                                    embedded={true}
                                    isMobile={isMobile}
                                    onClose={() => (isMobile ? setMobileSnap('collapsed') : setIsRouteExpanded(false))}
                                    onStageSelected={() => {
                                        if (isMobile) setMobileSnap('collapsed');
                                    }}
                                />
                            </div>
                            {/* Bottom resize grabber: only shown in floating desktop mode */}
                            {!isMobile && !docked && (
                                <div
                                    role="separator"
                                    aria-orientation="horizontal"
                                    aria-label="Redimensionner la liste des étapes"
                                    title="Glisser pour redimensionner (double-clic pour réinitialiser)"
                                    onPointerDown={handleDesktopResizeStart}
                                    onDoubleClick={() => setPanelHeight(null)}
                                    style={{
                                        height: '12px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        cursor: 'ns-resize',
                                        touchAction: 'none',
                                        borderRadius: '0 0 var(--sr-map-panel-r) var(--sr-map-panel-r)',
                                        background: isResizing
                                            ? 'var(--bg-hover)'
                                            : 'transparent',
                                        flexShrink: 0,
                                        userSelect: 'none',
                                        transition: 'background 150ms ease',
                                    }}
                                >
                                    <div
                                        style={{
                                            width: '36px',
                                            height: '3px',
                                            borderRadius: '999px',
                                            background: isResizing
                                                ? 'var(--accent-default)'
                                                : 'rgba(255, 255, 255, 0.22)',
                                            transition: 'background 150ms ease',
                                        }}
                                    />
                                </div>
                            )}
                        </>
                    )}

                    {/* Autocomplete Dropdown via Portal (above and beyond the component, never clipped) */}
                    {showResults &&
                        (results.length > 0 || isFocused) &&
                        dropdownRect &&
                        createPortal(
                            <div
                                ref={dropdownRef}
                                onMouseDown={(e) => e.preventDefault()}
                                onPointerDown={(e) => e.preventDefault()}
                                style={{
                                    position: 'fixed',
                                    ...(dropdownRect.top !== undefined
                                        ? { top: `${dropdownRect.top}px` }
                                        : { bottom: `${dropdownRect.bottom}px` }),
                                    left: `${dropdownRect.left}px`,
                                    width: `${dropdownRect.width}px`,
                                    background: 'var(--bg-elevated)',
                                    border: 'none',
                                    borderRadius: 'var(--sr-map-panel-r)',
                                    padding: '6px',
                                    gap: '3px',
                                    maxHeight: `${
                                        dropdownRect.top !== undefined
                                            ? Math.max(160, Math.min(310, window.innerHeight - dropdownRect.top - 16))
                                            : Math.max(160, Math.min(280, window.innerHeight - (dropdownRect.bottom || 0) - 16))
                                    }px`,
                                    overflowY: 'auto',
                                    overflowX: 'hidden',
                                    overscrollBehavior: 'contain',
                                    zIndex: 9999,
                                    display: 'flex',
                                    flexDirection: 'column',
                                }}
                            >
                            {results.map((r, i) => (
                                <div
                                    key={i}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        width: '100%',
                                        minWidth: 0,
                                        borderRadius: 'var(--sr-map-row-r)',
                                        overflow: 'hidden',
                                    }}
                                >
                                    <button
                                        type="button"
                                        className="sr-menu-item"
                                        onClick={() => selectResult(r)}
                                        style={{
                                            flex: 1,
                                            minWidth: 0,
                                            minHeight: '38px',
                                            padding: '6px 10px',
                                            fontSize: '12px',
                                            borderRadius: 'var(--sr-map-row-r)',
                                            display: 'flex',
                                            gap: '10px',
                                            alignItems: 'center',
                                            justifyContent: 'flex-start',
                                            textAlign: 'left',
                                        }}
                                    >
                                        <MapPin
                                            size={14}
                                            color="var(--text-dim)"
                                            style={{ flexShrink: 0 }}
                                            aria-hidden="true"
                                        />
                                        <span
                                            style={{
                                                flex: 1,
                                                minWidth: 0,
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                                color: 'var(--text-primary)',
                                            }}
                                        >
                                            {r.label}
                                            {r.postcode && !r.label.includes(r.postcode) && (
                                                <span
                                                    className="tabular-nums"
                                                    style={{
                                                        color: 'var(--text-dim)',
                                                        marginLeft: '6px',
                                                        fontFamily: 'var(--font-mono)',
                                                        fontSize: '11px',
                                                    }}
                                                >
                                                    {r.postcode}
                                                </span>
                                            )}
                                        </span>
                                    </button>
                                    {!effectiveExpanded && (
                                        <button
                                            type="button"
                                            title="Ajouter comme étape"
                                            aria-label={`Ajouter ${r.label} comme étape`}
                                            onClick={() => {
                                                addStageFromResult(r);
                                                if (isMobile) setMobileSnap('half');
                                                else setIsRouteExpanded(true);
                                            }}
                                            style={{
                                                width: '32px',
                                                height: '32px',
                                                marginRight: '3px',
                                                border: 'none',
                                                borderRadius: 'var(--sr-map-btn-r)',
                                                background: 'transparent',
                                                color: 'var(--text-secondary)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                cursor: 'pointer',
                                                flexShrink: 0,
                                            }}
                                        >
                                            <Plus size={15} />
                                        </button>
                                    )}
                                </div>
                            ))}

                            <button
                                type="button"
                                className="sr-menu-item"
                                onClick={handlePickOnMap}
                                style={{
                                    minHeight: '38px',
                                    padding: '6px 10px',
                                    fontSize: '12px',
                                    fontWeight: 600,
                                    color: 'var(--accent-default)',
                                    borderRadius: 'var(--sr-map-row-r)',
                                    display: 'flex',
                                    gap: '10px',
                                    alignItems: 'center',
                                    justifyContent: 'flex-start',
                                    textAlign: 'left',
                                }}
                            >
                                <MapPin size={14} aria-hidden="true" />
                                Choisir sur la carte
                            </button>
                        </div>,
                        document.body
                    )}
                    {/* Itinerary picker context menu (right-click on itinerary button or docked header) */}
                    {itinCtxMenu && createPortal(
                        <>
                        {isMobile && (
                            <div
                                className="bottom-sheet-backdrop"
                                style={{ zIndex: 9999 }}
                                onClick={() => setItinCtxMenu(null)}
                                aria-hidden="true"
                            />
                        )}
                        <div
                            ref={itinCtxRef}
                            role="menu"
                            className={isMobile ? undefined : 'sr-map-ctx-menu'}
                            aria-label="Choisir l'itinéraire actif"
                            style={isMobile ? {
                                position: 'fixed',
                                left: 0,
                                right: 0,
                                bottom: 'var(--sr-vv-bottom, 0px)',
                                zIndex: 10000,
                                maxHeight: 'min(70dvh, calc(var(--sr-vvh, 100dvh) - 12px))',
                                overflowY: 'auto',
                                background: 'var(--bg-panel)',
                                borderTop: 'none',
                                borderRadius: '20px 20px 0 0',
                                padding: '10px 12px calc(12px + env(safe-area-inset-bottom, 0px))',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 2,
                                animation: 'slideUpSheet 220ms cubic-bezier(0.16, 1, 0.3, 1)',
                                ...itinPickerDrag.sheetStyle,
                            } : {
                                position: 'fixed',
                                left: Math.max(8, Math.min(itinCtxMenu.x, window.innerWidth - 230)),
                                top: Math.max(8, Math.min(itinCtxMenu.y, window.innerHeight - Math.min(320, itineraries.length * 36 + 60))),
                                minWidth: 210,
                                maxWidth: 280,
                                maxHeight: 300,
                                overflowY: 'auto',
                                background: 'var(--bg-elevated)',
                                border: 'none',
                                borderRadius: 'var(--sr-map-row-r)',
                                padding: 6,
                                zIndex: 10000,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 2,
                            }}
                        >
                            {isMobile && (
                                <div className="sr-context-sheet-head">
                                    <button
                                        type="button"
                                        className="bottom-sheet-handle-zone"
                                        onClick={() => setItinCtxMenu(null)}
                                        aria-label="Fermer le menu des itinéraires"
                                        style={{ width: '100%', background: 'transparent', border: 'none' }}
                                        {...itinPickerDrag.handleProps}
                                    >
                                        <div className="bottom-sheet-handle-bar" aria-hidden="true" />
                                    </button>
                                    <div className="sr-context-sheet-title-row">
                                        <span className="sr-context-sheet-title">Itinéraire actif</span>
                                        <button
                                            type="button"
                                            className="sr-cipher-sheet-close"
                                            onClick={() => setItinCtxMenu(null)}
                                            aria-label="Fermer le menu"
                                        >
                                            <X size={16} />
                                        </button>
                                    </div>
                                </div>
                            )}
                            <div style={{
                                padding: '4px 8px 3px',
                                fontSize: 11,
                                fontWeight: 600,
                                color: 'var(--text-dim)',
                            }}>
                                Itinéraire actif
                            </div>
                            {itineraries.map((it) => {
                                const isActive = it.id === activeItin?.id;
                                const stageCount = it.stages?.length || 0;
                                return (
                                    <button
                                        key={it.id}
                                        type="button"
                                        role="menuitemradio"
                                        aria-checked={isActive}
                                        onClick={() => {
                                            dispatch({ type: 'SET_ACTIVE_ITINERARY', id: it.id });
                                            setItinCtxMenu(null);
                                        }}
                                        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = isActive ? 'rgba(171, 241, 186, 0.20)' : 'var(--bg-hover)'; }}
                                        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = isActive ? 'rgba(171, 241, 186, 0.14)' : 'transparent'; }}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 8,
                                            width: '100%',
                                            padding: '6px 8px',
                                            border: 'none',
                                            borderRadius: 'var(--sr-map-btn-r)',
                                            background: isActive ? 'rgba(171, 241, 186, 0.14)' : 'transparent',
                                            color: isActive ? 'var(--accent-default)' : 'var(--text-secondary)',
                                            fontSize: 12,
                                            fontWeight: isActive ? 600 : 500,
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                        }}
                                    >
                                        <span aria-hidden="true" style={{
                                            width: 9, height: 9, borderRadius: '50%', flexShrink: 0,
                                            background: it.visible !== false ? it.color : 'transparent',
                                            border: it.visible !== false ? '1.5px solid transparent' : `1.5px solid ${it.color}`,
                                        }} />
                                        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {it.name}
                                        </span>
                                        <span className="tabular-nums" style={{ fontSize: 10.5, color: isActive ? 'var(--accent-default)' : 'var(--text-dim)', fontFamily: 'var(--font-mono)', flexShrink: 0 }}>
                                            {stageCount}
                                        </span>
                                        {isActive && <Check size={13} strokeWidth={2.5} style={{ flexShrink: 0, color: 'var(--accent-default)' }} />}
                                    </button>
                                );
                            })}
                            <div style={{ height: 4 }} aria-hidden="true" />
                            <button
                                type="button"
                                role="menuitem"
                                onClick={handleNewItinerary}
                                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)'; }}
                                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--text-secondary)'; }}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 7,
                                    width: '100%',
                                    padding: '6px 8px',
                                    border: 'none',
                                    borderRadius: 'var(--sr-map-btn-r)',
                                    background: 'transparent',
                                    color: 'var(--text-secondary)',
                                    fontSize: 12,
                                    fontWeight: 500,
                                    cursor: 'pointer',
                                    textAlign: 'left',
                                }}
                            >
                                <Plus size={13} strokeWidth={2.2} style={{ flexShrink: 0 }} />
                                <span>Nouvel itinéraire</span>
                            </button>
                        </div>
                        </>,
                        document.body
                    )}
                </div>

                {/* Satellite + Geolocate Pill — always beside the search bar, including mobile. */}
                {!docked && <div style={toolbarStyle}>
                    <button
                        type="button"
                        onClick={handleSatellite}
                        style={tbBtnStyle(isSatellite)}
                        title={isSatellite ? 'Vue carte topographique' : 'Vue satellite'}
                        aria-label={isSatellite ? 'Vue carte topographique' : 'Vue satellite'}
                    >
                        <svg
                            viewBox="0 0 24 24"
                            width="17"
                            height="17"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M13 13.74a2 2 0 0 1-2 0L2.5 8.87a1 1 0 0 1 0-1.74L11 2.26a2 2 0 0 1 2 0l8.5 4.87a1 1 0 0 1 0 1.74z" />
                            <path d="m20 14.285 1.5.845a1 1 0 0 1 0 1.74L13 21.74a2 2 0 0 1-2 0l-8.5-4.87a1 1 0 0 1 0-1.74l1.5-.845" />
                        </svg>
                    </button>

                    <button
                        type="button"
                        onClick={handleGeolocate}
                        style={{ ...tbBtnStyle(geoState === 'done'), ...(geoState === 'loading' ? { opacity: 0.7 } : {}) }}
                        title="Me localiser"
                        aria-label="Me localiser"
                    >
                        {geoIcon()}
                    </button>
                </div>}
            </div>
        </div>
    );
}
