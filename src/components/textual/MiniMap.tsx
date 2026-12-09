/**
 * MiniMap.tsx — Carte d'extrait topographique du carnet de route.
 *
 * Invariants :
 * - **Échelle stricte** : 1:25 000 par défaut, calculée sur la page et ses
 *   dimensions. Le zoom Leaflet est fractionnaire et n'est jamais arrondi.
 * - **Découpage automatique** : si le tracé ne tient pas à l'échelle demandée
 *   dans la largeur/hauteur disponible, il est réparti en plusieurs tronçons
 *   contigus (un bloc de carte par tronçon).
 * - **Cadrage automatique** : chaque bloc est centré sur l'emprise complète de
 *   son tronçon (virages et changements de direction compris).
 * - **DA de l'application** : aucune ombre, aucun flou, pastilles et poignées
 *   arrondies aux couleurs du thème.
 * - **Attribution masquée** : ni logo ni bandeau Leaflet/IGN dans la carte.
 */

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { MapContainer, TileLayer, WMSTileLayer, Polyline, CircleMarker, Polygon, Marker, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { ZoomIn, ZoomOut, Lock, MapPinned } from 'lucide-react';
import { useApp } from '../../AppContext';
import { MODULE_META } from '../../logic/ModuleRegistry';
import { getMapLayer } from '../../logic/MapConfig';
import { OrderedMapLayersRenderer } from '../map/MapComponent';
import { CodeExportModal, HoverExportButton } from '../export/CodeExportModal';
import type { CodeExportTarget } from '../../logic/codeExport';
import { captureMapElementDataUrl } from '../../logic/mapImageExport';
import { observeMapResizeNonBlocking } from '../../logic/mapResizeScheduler';
import { useViewport } from '../../hooks';
import {
    DEFAULT_MAP_SCALE,
    calculateScaleForZoom,
    calculateZoomForScale,
    computeFittingScaleDenominator,
    computeMapLayout,
    formatScaleLabel,
    MAP_SCALE_OPTIONS,
    metersPerPixelForScale,
    resolveMapAppearance,
    type MapChunk,
} from '../../logic/mapLayout';

// Ré-exports historiques (utilisés par l'export HTML/SVG et les autres vues).
export {
    calculateSmartMapDimensions,
    calculateSmartMapHeight,
    calculateZoomForScale,
    calculateScaleForZoom,
} from '../../logic/mapLayout';
export type { SmartMapDimensions } from '../../logic/mapLayout';

// ── Types ───────────────────────────────────────────────────────────────────

export interface MiniMapPersist {
    zoom?: number;
    center?: [number, number];
    bounds?: [[number, number], [number, number]];
    height?: number;
    width?: number;
    widthPercent?: number;
    alignment?: 'left' | 'center' | 'right';
    scaleName?: string;
    layerId?: string;
    isLocked?: boolean;
    showRoute?: boolean;
    showEndpoints?: boolean;
    showAnnotations?: boolean;
    /** Cadrage automatique sur l'emprise complète du tracé (défaut : true). */
    autoFrame?: boolean;
    /** Découpage automatique en tronçons (défaut : true). */
    splitMode?: 'auto' | 'single';
    /** Zone d'impression (AreaAnnotation id) et orientation pour carte_zone_impression. */
    printZoneId?: string;
    printOrientation?: 'portrait' | 'landscape';

    // ── Apparence du tracé ──
    routeColor?: string;
    routeWeight?: number;
    routeOpacity?: number;
    routeDash?: 'solid' | 'dashed' | 'dotted';
    showStart?: boolean;
    showEnd?: boolean;
    startColor?: string;
    endColor?: string;
    startIcon?: string;
    endIcon?: string;
    flagStrokeWidth?: number;
    startLabel?: string;
    endLabel?: string;
    showLabels?: boolean;
    labelColor?: string;
    labelBackground?: string;
    labelBackgroundOpacity?: number;
    labelFontSize?: number;
    labelRadius?: number;
    /** Marge interne de la carte (px CSS). */
    innerMargin?: number;
    showScaleBadge?: boolean;

    // ── Calques d'annotations ──
    showPointAnnotations?: boolean;
    showAreaAnnotations?: boolean;
    showDrawAnnotations?: boolean;
}

interface MiniMapProps {
    stepId: string;
    moduleId: string;
    coords: [number, number][];
    initialPersist?: MiniMapPersist;
    /** Ouvre le menu contextuel commun du bloc (clic droit sur la carte). */
    onOpenContextMenu?: (position: { x: number; y: number }) => void;
    /**
     * Carte générale : cadrage automatique sur toute l'emprise, sans échelle
     * stricte et sans découpage en tronçons.
     */
    fitToPage?: boolean;
    /** Persiste les réglages ailleurs que dans `state.carnet_steps`. */
    persist?: (patch: Partial<MiniMapPersist>) => void;
    /** Carte non interactive (pas de zoom, pas de déplacement, pas de poignées). */
    staticView?: boolean;
}

// ── Contrôleurs Leaflet ─────────────────────────────────────────────────────

function MapViewController({ center, zoom }: { center: [number, number]; zoom: number }) {
    const map = useMap();
    useEffect(() => {
        if (!map) return;
        const currentCenter = map.getCenter();
        const currentZoom = map.getZoom();
        const moved =
            Math.abs(currentCenter.lat - center[0]) > 1e-7 ||
            Math.abs(currentCenter.lng - center[1]) > 1e-7;
        const zoomed = Math.abs(currentZoom - zoom) > 1e-5;
        if (moved || zoomed) {
            map.setView(center, zoom, { animate: false });
        }
    }, [map, center, zoom]);
    return null;
}

function MapPersister({
    enabled,
    onStateChange,
}: {
    enabled: boolean;
    onStateChange: (zoom: number, center: [number, number], bounds: [[number, number], [number, number]]) => void;
}) {
    useMapEvents({
        moveend: (e) => {
            if (!enabled) return;
            const map = e.target;
            const center: [number, number] = [map.getCenter().lat, map.getCenter().lng];
            const bounds: [[number, number], [number, number]] = [
                [map.getBounds().getSouthWest().lat, map.getBounds().getSouthWest().lng],
                [map.getBounds().getNorthEast().lat, map.getBounds().getNorthEast().lng],
            ];
            onStateChange(map.getZoom(), center, bounds);
        },
    });
    return null;
}

function MapResizer() {
    const map = useMap();
    useEffect(() => observeMapResizeNonBlocking(map, 90), [map]);
    return null;
}

function MapLockController({ isLocked }: { isLocked: boolean }) {
    const map = useMap();
    useEffect(() => {
        if (!map) return;
        if (isLocked) {
            map.dragging.disable();
            map.touchZoom.disable();
            map.doubleClickZoom.disable();
            map.boxZoom.disable();
            map.keyboard.disable();
        } else {
            map.dragging.enable();
            map.touchZoom.enable();
            map.doubleClickZoom.enable();
            map.boxZoom.enable();
            map.keyboard.enable();
        }
    }, [map, isLocked]);
    return null;
}

/** Molette : Ctrl/⌘ + molette pour zoomer, sinon affiche la pastille d'aide. */
function MapWheelController({ onZoomBy }: { onZoomBy: (direction: 1 | -1) => void }) {
    const map = useMap();
    const [showHint, setShowHint] = useState(false);
    const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (!map) return;
        const container = map.getContainer();
        const handleWheel = (e: WheelEvent) => {
            if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                onZoomBy(e.deltaY < 0 ? 1 : -1);
            } else {
                setShowHint(true);
                if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
                hintTimerRef.current = setTimeout(() => setShowHint(false), 1600);
            }
        };
        container.addEventListener('wheel', handleWheel, { passive: false });
        return () => {
            container.removeEventListener('wheel', handleWheel);
            if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
        };
    }, [map, onZoomBy]);

    if (!showHint) return null;

    return (
        <div
            data-no-export="true"
            style={{
                position: 'absolute',
                left: '50%',
                bottom: '10px',
                transform: 'translateX(-50%)',
                zIndex: 460,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 12px',
                borderRadius: '9999px',
                background: 'var(--accent-default)',
                color: 'var(--accent-primary-text)',
                fontSize: '11px',
                fontWeight: 600,
                lineHeight: 1.3,
                whiteSpace: 'nowrap',
                pointerEvents: 'none',
                boxShadow: 'none',
            }}
        >
            <Lock size={11} />
            <span>Ctrl + molette pour ajuster le zoom</span>
        </div>
    );
}

// ── Tuiles cartographiques dynamiques ───────────────────────────────────────
function MiniDynamicTileLayer({ overrideLayerId }: { overrideLayerId?: string }) {
    return <OrderedMapLayersRenderer overrideLayerId={overrideLayerId} managePanes={true} />;
}

// ── Libellés éditables directement sur la carte ────────────────────────────
const MAP_LABEL_SWATCHES = ['#ffffff', '#0f172a', '#22c55e', '#ef4444', '#f59e0b', '#3b82f6', '#ABF1BA', '#64748b'];

function colorWithAlpha(color: string, alpha: number): string {
    const clamped = Math.max(0, Math.min(1, alpha));
    if (/^#[0-9a-f]{6}$/i.test(color)) {
        const hex = Math.round(clamped * 255).toString(16).padStart(2, '0');
        return `${color}${hex}`;
    }
    return color;
}

function escapeHtmlLabel(value: string): string {
    return value.replace(/[&<>"']/g, (char) =>
        char === '&' ? '&amp;'
            : char === '<' ? '&lt;'
                : char === '>' ? '&gt;'
                    : char === '"' ? '&quot;'
                        : '&#39;',
    );
}

/** Étiquette posée au-dessus d'un drapeau, sous forme de marqueur Leaflet fiable. */
function buildMapLabelIcon(
    text: string,
    color: string,
    background: string,
    backgroundOpacity: number,
    fontSize: number,
    radius: number,
): L.DivIcon {
    const safeText = escapeHtmlLabel(text || ' ');
    const width = Math.max(46, Math.ceil(text.length * fontSize * 0.62 + 18));
    const height = fontSize + 10;
    return L.divIcon({
        className: 'sr-map-label-icon',
        html: `<span style="display:inline-flex;align-items:center;justify-content:center;padding:2px 8px;border-radius:${radius}px;background:${colorWithAlpha(background, backgroundOpacity)};color:${color};font-family:var(--font-ui,'Adwaita Sans',Cantarell,system-ui,sans-serif);font-size:${fontSize}px;font-weight:600;line-height:1.4;white-space:nowrap;border:1px solid rgba(15,23,42,0.12);box-sizing:border-box;">${safeText}</span>`,
        iconSize: [width, height],
        iconAnchor: [width / 2, height + 28],
    });
}

// ── Poignées de redimensionnement (design app) ──────────────────────────────
type DragHandle = 'bottom' | 'right' | 'corner-br' | 'corner-bl' | 'corner-tr' | 'corner-tl';

function MapHandle({
    position,
    cursor,
    visible,
    active,
    onMouseDown,
    title,
    kind = 'dot',
}: {
    position: React.CSSProperties;
    cursor: string;
    visible: boolean;
    active?: boolean;
    onMouseDown: (e: React.MouseEvent) => void;
    title: string;
    kind?: 'dot' | 'bar';
}) {
    const isBar = kind === 'bar';
    return (
        <div
            data-no-export="true"
            className="sr-map-handle"
            onMouseDown={onMouseDown}
            title={title}
            style={{
                position: 'absolute',
                width: isBar ? undefined : '9px',
                height: isBar ? undefined : '9px',
                background: active ? 'var(--accent-default)' : 'var(--bg-elevated)',
                border: active
                    ? '1px solid var(--accent-default)'
                    : '1px solid var(--border-strong)',
                borderRadius: isBar ? '9999px' : '50%',
                boxShadow: 'none',
                cursor,
                zIndex: 50,
                opacity: visible ? 1 : 0,
                pointerEvents: visible ? 'auto' : 'none',
                transition: 'opacity 140ms ease, background 120ms ease, border-color 120ms ease',
                ...position,
            }}
        />
    );
}

// ── Carte d'un tronçon ──────────────────────────────────────────────────────

interface MiniMapBlockProps {
    stepId: string;
    moduleId: string;
    chunk: MapChunk;
    count: number;
    center: [number, number];
    zoom: number;
    scaleLabel: string;
    scaleDenominator: number;
    width: number;
    height: number;
    alignment: 'left' | 'center' | 'right';
    routeColor: string;
    layerId: string;
    showRoute: boolean;
    showEndpoints: boolean;
    showStart: boolean;
    showEnd: boolean;
    showAnnotations: boolean;
    showPointAnnotations: boolean;
    showAreaAnnotations: boolean;
    showDrawAnnotations: boolean;
    showScaleBadge: boolean;
    routeWeight: number;
    routeOpacity: number;
    routeDash: 'solid' | 'dashed' | 'dotted';
    startColor: string;
    endColor: string;
    startIcon?: string;
    endIcon?: string;
    flagStrokeWidth: number;
    maxTileZoom: number;
    startLabel: string;
    endLabel: string;
    showLabels: boolean;
    labelColor: string;
    labelBackground: string;
    labelBackgroundOpacity: number;
    labelFontSize: number;
    labelRadius: number;
    innerMargin: number;
    onUpdateAppearance: (patch: Partial<MiniMapPersist>) => void;
    onUpdateGlobalAppearance: (patch: Partial<MiniMapPersist>) => void;
    autoFrame: boolean;
    isDragging: DragHandle | null;
    showControls: boolean;
    dragLiveDimensions: { widthPx: number; heightPx: number } | null;
    onStartDrag: (type: DragHandle, e: React.MouseEvent) => void;
    onWheelZoom: (direction: 1 | -1) => void;
    onMapMoved: (zoom: number, center: [number, number], bounds: [[number, number], [number, number]]) => void;
    resizable: boolean;
    staticView: boolean;
}

function MiniMapBlock({
    stepId,
    moduleId,
    chunk,
    count,
    center,
    zoom,
    scaleLabel,
    scaleDenominator,
    width,
    height,
    alignment,
    routeColor,
    layerId,
    showRoute,
    showEndpoints,
    showStart,
    showEnd,
    showAnnotations,
    showPointAnnotations,
    showAreaAnnotations,
    showDrawAnnotations,
    showScaleBadge,
    routeWeight,
    routeOpacity,
    routeDash,
    startColor,
    endColor,
    startIcon,
    endIcon,
    flagStrokeWidth,
    maxTileZoom,
    startLabel,
    endLabel,
    showLabels,
    labelColor,
    labelBackground,
    labelBackgroundOpacity,
    labelFontSize,
    labelRadius,
    innerMargin,
    onUpdateAppearance,
    onUpdateGlobalAppearance,
    autoFrame,
    isDragging,
    showControls,
    dragLiveDimensions,
    onStartDrag,
    onWheelZoom,
    onMapMoved,
    resizable,
    staticView,
}: MiniMapBlockProps) {
    const { state } = useApp();
    const [inspecting, setInspecting] = useState<'start' | 'end' | 'scale' | 'route' | null>(null);
    const [scaleScope, setScaleScope] = useState<'document' | 'block'>('document');
    const [customScaleDraft, setCustomScaleDraft] = useState(String(Math.round(scaleDenominator)));

    useEffect(() => {
        setCustomScaleDraft(String(Math.round(scaleDenominator)));
    }, [scaleDenominator]);

    const applyScale = (scaleName: string) => {
        if (scaleScope === 'document') {
            onUpdateGlobalAppearance({ scaleName });
        } else {
            onUpdateAppearance({ scaleName });
        }
    };

    const effectiveWidth = isDragging && dragLiveDimensions ? dragLiveDimensions.widthPx : width;
    const effectiveHeight = isDragging && dragLiveDimensions ? dragLiveDimensions.heightPx : height;

    const scaleBar = useMemo(() => {
        const mpp = metersPerPixelForScale(scaleDenominator);
        const candidates = [25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];
        let distance = candidates[candidates.length - 1];
        for (const candidate of candidates) {
            const px = candidate / mpp;
            if (px >= 52 && px <= 120) {
                distance = candidate;
                break;
            }
        }
        return {
            widthPx: Math.max(28, Math.min(140, Math.round(distance / mpp))),
            label: distance >= 1000 ? `${distance / 1000} km` : `${distance} m`,
        };
    }, [scaleDenominator]);

    const blockRef = useRef<HTMLDivElement>(null);
    const [isExporting, setIsExporting] = useState(false);
    const [exportTarget, setExportTarget] = useState<CodeExportTarget | null>(null);

    const handleExportPng = useCallback(async () => {
        if (!blockRef.current || isExporting) return;
        setIsExporting(true);
        try {
            const suffix = count > 1 ? `-p${chunk.index + 1}` : '';
            const { dataUrl, width: imgW, height: imgH } = await captureMapElementDataUrl(blockRef.current);
            setExportTarget({
                kind: 'image',
                title: `Carte ${moduleId || 'IGN'}${count > 1 ? ` (Page ${chunk.index + 1}/${count})` : ''}`,
                filenameBase: `carte-${moduleId || 'ign'}${suffix}`,
                imageDataUrl: dataUrl,
                width: imgW,
                height: imgH,
            });
        } catch (err) {
            console.error('[MiniMap] Capture haute résolution échouée', err);
        } finally {
            setIsExporting(false);
        }
    }, [isExporting, count, chunk.index, moduleId]);

    const latLngs = chunk.latLngs;
    const isFirstChunk = chunk.index === 0;
    const isLastChunk = chunk.index === count - 1;

    return (
        <div
            ref={blockRef}
            className="sr-export-hover-wrap"
            data-sr-page-subitem="true"
            data-map-chunk={`${chunk.index + 1}`}
            data-map-natural-height={effectiveHeight}
            data-map-max-zoom={maxTileZoom}
            style={{
                width: `${effectiveWidth}px`,
                height: `${effectiveHeight}px`,
                position: 'relative',
                maxWidth: '100%',
                marginLeft: alignment === 'center' ? 'auto' : undefined,
                marginRight: alignment === 'center' ? 'auto' : undefined,
                alignSelf:
                    alignment === 'right' ? 'flex-end' : alignment === 'center' ? 'center' : 'flex-start',
            }}
        >
            {isDragging && dragLiveDimensions && (
                <div
                    data-no-export="true"
                    style={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        zIndex: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '4px 12px',
                        borderRadius: '9999px',
                        background: 'var(--accent-default)',
                        color: 'var(--accent-primary-text)',
                        fontSize: '11px',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        pointerEvents: 'none',
                        boxShadow: 'none',
                    }}
                >
                    <MapPinned size={11} />
                    <span>
                        {dragLiveDimensions.widthPx} × {dragLiveDimensions.heightPx} px
                    </span>
                </div>
            )}

            <div
                style={{
                    position: 'absolute',
                    inset: 0,
                    overflow: 'hidden',
                    borderRadius: '8px',
                    border: isDragging
                        ? '1px solid var(--accent-default)'
                        : '1px solid var(--border-subtle)',
                    background: 'var(--bg-base)',
                    boxShadow: 'none',
                }}
            >
                <MapContainer
                    center={center}
                    zoom={zoom}
                    style={{ height: '100%', width: '100%', background: 'var(--bg-base)' }}
                    scrollWheelZoom={false}
                    zoomControl={false}
                    attributionControl={false}
                    zoomSnap={0}
                    zoomDelta={0.5}
                    minZoom={4}
                    maxZoom={21}
                    dragging={!staticView}
                    doubleClickZoom={!staticView}
                    touchZoom={!staticView}
                    boxZoom={!staticView}
                    keyboard={!staticView}
                >
                    <MiniDynamicTileLayer overrideLayerId={layerId} />

                    {showRoute && (
                        <Polyline
                            positions={latLngs}
                            eventHandlers={{ click: () => setInspecting('route') }}
                            pathOptions={{
                                color: routeColor,
                                weight: routeWeight,
                                opacity: routeOpacity,
                                dashArray:
                                    routeDash === 'dashed'
                                        ? '8 6'
                                        : routeDash === 'dotted'
                                            ? '1 6'
                                            : undefined,
                                lineCap: routeDash === 'dotted' ? 'round' : 'butt',
                            }}
                        />
                    )}

                    {showEndpoints && showStart && isFirstChunk && latLngs.length > 0 && (
                        startIcon ? (
                            <Marker
                                position={latLngs[0]}
                                eventHandlers={{ click: () => setInspecting('start') }}
                                icon={L.divIcon({
                                    className: 'sr-map-icon-marker',
                                    html: `<span style="display:flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:9999px;background:rgba(255,255,255,0.95);border:${flagStrokeWidth}px solid ${startColor};box-sizing:border-box;font-size:13px;line-height:1;">${startIcon}</span>`,
                                    iconSize: [22, 22],
                                    iconAnchor: [11, 22],
                                })}
                            />
                        ) : (
                            <CircleMarker
                                center={latLngs[0]}
                                radius={5}
                                pathOptions={{ fillColor: startColor, fillOpacity: 1, color: '#ffffff', weight: 2 }}
                            />
                        )
                    )}
                    {showEndpoints && showEnd && isLastChunk && latLngs.length > 0 && (
                        endIcon ? (
                            <Marker
                                position={latLngs[latLngs.length - 1]}
                                eventHandlers={{ click: () => setInspecting('end') }}
                                icon={L.divIcon({
                                    className: 'sr-map-icon-marker',
                                    html: `<span style="display:flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:9999px;background:rgba(255,255,255,0.95);border:${flagStrokeWidth}px solid ${endColor};box-sizing:border-box;font-size:13px;line-height:1;">${endIcon}</span>`,
                                    iconSize: [22, 22],
                                    iconAnchor: [11, 22],
                                })}
                            />
                        ) : (
                            <CircleMarker
                                center={latLngs[latLngs.length - 1]}
                                radius={5}
                                pathOptions={{ fillColor: endColor, fillOpacity: 1, color: '#ffffff', weight: 2 }}
                            />
                        )
                    )}

                    {showAnnotations && (
                        <>
                            {showPointAnnotations && (state.point_annotations || [])
                                .filter((pt: any) => pt.visible !== false)
                                .map((pt: any) => (
                                    <CircleMarker
                                        key={pt.id}
                                        center={[pt.coords[0], pt.coords[1]]}
                                        radius={5.5}
                                        pathOptions={{
                                            fillColor: pt.color || '#f59e0b',
                                            fillOpacity: 0.9,
                                            color: '#ffffff',
                                            weight: 1.5,
                                        }}
                                    >
                                        {pt.title && (
                                            <Tooltip permanent={false} direction="top">
                                                {pt.title}
                                            </Tooltip>
                                        )}
                                    </CircleMarker>
                                ))}

                            {showAreaAnnotations && (state.area_annotations || [])
                                .filter(
                                    (area: any) =>
                                        area.visible !== false && area.coords && area.coords.length >= 3,
                                )
                                .map((area: any) => (
                                    <Polygon
                                        key={area.id}
                                        positions={area.coords.map((c: any) => [c[0], c[1]])}
                                        pathOptions={{
                                            color: area.color || '#3b82f6',
                                            fillColor: area.color || '#3b82f6',
                                            fillOpacity: area.fillOpacity ?? 0.25,
                                            weight: 2,
                                        }}
                                    />
                                ))}

                            {showDrawAnnotations && (state.draw_annotations || [])
                                .filter((draw: any) => draw.visible !== false)
                                .map((draw: any) =>
                                    (draw.strokes || []).map((stroke: any, sIdx: number) => {
                                        if (!stroke.points || stroke.points.length < 2) return null;
                                        return (
                                            <Polyline
                                                key={`${draw.id}-${sIdx}`}
                                                positions={stroke.points.map((p: any) => [p[0], p[1]])}
                                                pathOptions={{
                                                    color: stroke.color || draw.color || '#ef4444',
                                                    weight: stroke.strokeWidth || draw.strokeWidth || 3,
                                                    opacity: stroke.opacity ?? 0.85,
                                                }}
                                            />
                                        );
                                    }),
                                )}
                        </>
                    )}

                    <MapViewController center={center} zoom={zoom} />
                    <MapPersister enabled={!autoFrame} onStateChange={onMapMoved} />
                    <MapResizer />
                    <MapLockController isLocked={autoFrame} />
                    <MapWheelController onZoomBy={onWheelZoom} />
                    {showLabels && isFirstChunk && latLngs.length > 0 && (
                        <Marker
                            position={latLngs[0]}
                            icon={buildMapLabelIcon(
                                startLabel,
                                labelColor,
                                labelBackground,
                                labelBackgroundOpacity,
                                labelFontSize,
                                labelRadius,
                            )}
                            eventHandlers={{ click: () => setInspecting('start') }}
                        />
                    )}
                    {showLabels && isLastChunk && latLngs.length > 0 && (
                        <Marker
                            position={latLngs[latLngs.length - 1]}
                            icon={buildMapLabelIcon(
                                endLabel,
                                labelColor,
                                labelBackground,
                                labelBackgroundOpacity,
                                labelFontSize,
                                labelRadius,
                            )}
                            eventHandlers={{ click: () => setInspecting('end') }}
                        />
                    )}
                </MapContainer>

                {/* Échelle réelle */}
                {showScaleBadge && (
                <div
                    style={{
                        position: 'absolute',
                        top: '8px',
                        right: '8px',
                        zIndex: 450,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '2px 8px',
                        borderRadius: '9999px',
                        background: 'var(--bg-elevated)',
                        color: 'var(--text-secondary)',
                        border: '1px solid var(--border-subtle)',
                        fontSize: '11px',
                        fontWeight: 600,
                        fontFamily: 'var(--font-mono)',
                        whiteSpace: 'nowrap',
                        letterSpacing: '0.02em',
                        pointerEvents: 'auto',
                        cursor: 'pointer',
                        boxShadow: 'none',
                        fontVariantNumeric: 'tabular-nums',
                    }}
                    onClick={() => setInspecting('scale')}
                    title="Paramètres de l’échelle"
                >
                    {scaleLabel}
                </div>
                )}

                {/* Indication de tronçon */}
                {count > 1 && (
                    <div
                        data-no-export="true"
                        style={{
                            position: 'absolute',
                            top: '8px',
                            left: '8px',
                            zIndex: 450,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '2px 8px',
                            borderRadius: '9999px',
                            background: 'var(--bg-elevated)',
                            color: 'var(--text-dim)',
                            border: '1px solid var(--border-subtle)',
                            fontSize: '11px',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            pointerEvents: 'none',
                            boxShadow: 'none',
                        }}
                    >
                        <MapPinned size={10} />
                        <span>
                            Tronçon {chunk.index + 1}/{count}
                        </span>
                    </div>
                )}

                {/* Barre d'échelle graphique */}
                {showScaleBadge && (
                    <div
                        style={{
                            position: 'absolute',
                            bottom: '8px',
                            left: '8px',
                            zIndex: 450,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '3px 8px',
                            borderRadius: '9999px',
                            background: 'var(--bg-elevated)',
                            border: '1px solid var(--border-subtle)',
                            boxShadow: 'none',
                            pointerEvents: 'auto',
                            cursor: 'pointer',
                        }}
                        onClick={() => setInspecting('scale')}
                        title="Paramètres de l’échelle"
                    >
                        <span
                            aria-hidden="true"
                            style={{
                                display: 'inline-flex',
                                width: `${scaleBar.widthPx}px`,
                                height: '5px',
                                border: '1px solid var(--text-secondary)',
                                borderRadius: '2px',
                                overflow: 'hidden',
                            }}
                        >
                            <span style={{ width: '50%', background: 'var(--text-secondary)' }} />
                            <span style={{ width: '50%', background: 'transparent' }} />
                        </span>
                        <span
                            style={{
                                fontSize: '10.5px',
                                fontWeight: 600,
                                color: 'var(--text-secondary)',
                                fontFamily: 'var(--font-mono)',
                                fontVariantNumeric: 'tabular-nums',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {scaleBar.label}
                        </span>
                    </div>
                )}

                {/* Zoom */}
                {!staticView && (
                <div
                    data-no-export="true"
                    style={{
                        position: 'absolute',
                        bottom: '8px',
                        right: '8px',
                        zIndex: 400,
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden',
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '8px',
                        boxShadow: 'none',
                        opacity: showControls ? 1 : 0,
                        pointerEvents: showControls ? 'auto' : 'none',
                        transition: 'opacity 140ms ease',
                    }}
                >
                    <button
                        type="button"
                        onClick={() => onWheelZoom(1)}
                        title="Zoom avant"
                        aria-label="Zoom avant"
                        style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--text-dim)',
                            cursor: 'pointer',
                            padding: '5px 6px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'var(--bg-hover)';
                            e.currentTarget.style.color = 'var(--text-primary)';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent';
                            e.currentTarget.style.color = 'var(--text-dim)';
                        }}
                    >
                        <ZoomIn size={12} />
                    </button>
                    <div style={{ height: '1px', background: 'var(--border-subtle)' }} />
                    <button
                        type="button"
                        onClick={() => onWheelZoom(-1)}
                        title="Zoom arrière"
                        aria-label="Zoom arrière"
                        style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--text-dim)',
                            cursor: 'pointer',
                            padding: '5px 6px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'var(--bg-hover)';
                            e.currentTarget.style.color = 'var(--text-primary)';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent';
                            e.currentTarget.style.color = 'var(--text-dim)';
                        }}
                    >
                        <ZoomOut size={12} />
                    </button>
                </div>
                )}

                {/* Paramètres de l'élément sélectionné (drapeau, libellé, échelle) */}
                {inspecting && (
                    <div
                        data-no-export="true"
                        aria-hidden="true"
                        onClick={() => setInspecting(null)}
                        style={{
                            position: 'absolute',
                            inset: 0,
                            zIndex: 690,
                            background: 'transparent',
                        }}
                    />
                )}
                {inspecting && (
                    <div
                        data-no-export="true"
                        onClick={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                        style={{
                            position: 'absolute',
                            left: '8px',
                            bottom: '42px',
                            zIndex: 700,
                            width: '224px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px',
                            padding: '9px',
                            borderRadius: '10px',
                            background: 'var(--bg-elevated)',
                            border: '1px solid var(--border-strong)',
                            boxShadow: 'none',
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-dim)' }}>
                                {inspecting === 'start'
                                    ? 'Départ'
                                    : inspecting === 'end'
                                        ? 'Arrivée'
                                        : inspecting === 'route'
                                            ? 'Tracé'
                                            : 'Échelle'}
                            </span>
                            <button
                                type="button"
                                onClick={() => setInspecting(null)}
                                aria-label="Fermer les paramètres"
                                title="Fermer"
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '26px',
                                    height: '26px',
                                    padding: 0,
                                    margin: '-4px -4px -4px 0',
                                    borderRadius: '7px',
                                    border: '1px solid transparent',
                                    background: 'transparent',
                                    color: 'var(--text-secondary)',
                                    cursor: 'pointer',
                                    fontSize: '17px',
                                    lineHeight: 1,
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.background = 'var(--bg-hover)';
                                    e.currentTarget.style.color = 'var(--text-primary)';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.background = 'transparent';
                                    e.currentTarget.style.color = 'var(--text-secondary)';
                                }}
                            >
                                ×
                            </button>
                        </div>

                        {inspecting === 'scale' ? (
                            <>
                                <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                                    Échelle actuelle : <strong style={{ color: 'var(--text-primary)' }}>{scaleLabel}</strong>
                                </div>
                                <div style={{ display: 'flex', gap: '3px' }}>
                                    {([
                                        { id: 'document' as const, label: 'Tout le document' },
                                        { id: 'block' as const, label: 'Ce bloc' },
                                    ]).map((scope) => {
                                        const isActive = scaleScope === scope.id;
                                        return (
                                            <button
                                                key={scope.id}
                                                type="button"
                                                onClick={() => setScaleScope(scope.id)}
                                                style={{
                                                    flex: 1,
                                                    padding: '3px 4px',
                                                    borderRadius: '6px',
                                                    fontSize: '10.5px',
                                                    fontWeight: isActive ? 700 : 500,
                                                    cursor: 'pointer',
                                                    border: isActive
                                                        ? '1px solid var(--accent-default)'
                                                        : '1px solid var(--border-subtle)',
                                                    background: isActive ? 'var(--accent-transparent)' : 'transparent',
                                                    color: isActive ? 'var(--accent-hover)' : 'var(--text-secondary)',
                                                }}
                                            >
                                                {scope.label}
                                            </button>
                                        );
                                    })}
                                </div>
                                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                                    <span>Valeur 1:N</span>
                                    <input
                                        type="number"
                                        min={1000}
                                        max={500000}
                                        step={1000}
                                        value={customScaleDraft}
                                        onChange={(e) => setCustomScaleDraft(e.target.value)}
                                        onBlur={() => {
                                            const value = Math.max(1000, Math.min(500000, Math.round(Number(customScaleDraft) || 25000)));
                                            setCustomScaleDraft(String(value));
                                            applyScale(`1:${value}`);
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                e.currentTarget.blur();
                                            }
                                        }}
                                        style={{
                                            width: '86px',
                                            padding: '3px 6px',
                                            borderRadius: '6px',
                                            border: '1px solid var(--border-subtle)',
                                            background: 'var(--bg-base)',
                                            color: 'var(--text-primary)',
                                            fontSize: '11px',
                                            outline: 'none',
                                        }}
                                    />
                                </label>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '3px' }}>
                                    {MAP_SCALE_OPTIONS.map((option) => {
                                        const isActive =
                                            Math.abs(scaleDenominator - option.denominator) / option.denominator < 0.02;
                                        return (
                                            <button
                                                key={option.id}
                                                type="button"
                                                onClick={() => applyScale(option.id)}
                                                style={{
                                                    padding: '4px 4px',
                                                    borderRadius: '6px',
                                                    fontSize: '11px',
                                                    fontWeight: isActive ? 700 : 500,
                                                    cursor: 'pointer',
                                                    border: isActive
                                                        ? '1px solid var(--accent-default)'
                                                        : '1px solid var(--border-subtle)',
                                                    background: isActive ? 'var(--accent-transparent)' : 'transparent',
                                                    color: isActive ? 'var(--accent-hover)' : 'var(--text-primary)',
                                                }}
                                            >
                                                {option.label}
                                            </button>
                                        );
                                    })}
                                    <button
                                        type="button"
                                        onClick={() => applyScale('auto')}
                                        style={{
                                            padding: '4px 4px',
                                            borderRadius: '6px',
                                            fontSize: '11px',
                                            cursor: 'pointer',
                                            border: '1px solid var(--border-subtle)',
                                            background: 'transparent',
                                            color: 'var(--text-primary)',
                                        }}
                                    >
                                        Auto
                                    </button>
                                </div>
                                <label
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: '6px',
                                        fontSize: '11px',
                                        color: 'var(--text-secondary)',
                                    }}
                                >
                                    <span>Marge interne</span>
                                    <input
                                        type="range"
                                        min={4}
                                        max={48}
                                        step={2}
                                        value={innerMargin}
                                        aria-label="Marge interne de la carte"
                                        onChange={(e) =>
                                            onUpdateAppearance({ innerMargin: Number(e.target.value) })
                                        }
                                        style={{ width: '92px', accentColor: 'var(--accent-default)' }}
                                    />
                                    <span
                                        className="font-mono"
                                        style={{ width: '30px', textAlign: 'right', color: 'var(--text-primary)' }}
                                    >
                                        {innerMargin}px
                                    </span>
                                </label>
                                <button
                                    type="button"
                                    className="sr-role-menuitem"
                                    onClick={() => onUpdateAppearance({ showScaleBadge: !showScaleBadge })}
                                    style={{ minHeight: '26px', fontSize: '12px' }}
                                >
                                    <span>{showScaleBadge ? 'Masquer l’échelle' : 'Afficher l’échelle'}</span>
                                    <span style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>{scaleLabel}</span>
                                </button>
                            </>
                        ) : inspecting === 'route' ? (
                            <>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Couleur</span>
                                    <div style={{ display: 'flex', gap: '2px' }}>
                                        {MAP_LABEL_SWATCHES.map((color) => {
                                            const active = routeColor.toLowerCase() === color.toLowerCase();
                                            return (
                                                <button
                                                    key={`route-${color}`}
                                                    type="button"
                                                    aria-label={color}
                                                    onClick={() => onUpdateAppearance({ routeColor: color })}
                                                    style={{
                                                        width: '13px', height: '13px', borderRadius: '50%',
                                                        background: color, padding: 0, cursor: 'pointer',
                                                        border: active ? '2px solid var(--accent-default)' : '1px solid var(--border-strong)',
                                                    }}
                                                />
                                            );
                                        })}
                                    </div>
                                </div>
                                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                                    <span>Épaisseur</span>
                                    <input
                                        type="range"
                                        min={1}
                                        max={12}
                                        step={0.5}
                                        value={routeWeight}
                                        onChange={(e) => onUpdateAppearance({ routeWeight: Number(e.target.value) })}
                                        style={{ width: '110px', accentColor: 'var(--accent-default)' }}
                                    />
                                </label>
                                <div style={{ display: 'flex', gap: '3px' }}>
                                    {([
                                        { id: 'solid' as const, label: 'Plein' },
                                        { id: 'dashed' as const, label: 'Tirets' },
                                        { id: 'dotted' as const, label: 'Points' },
                                    ]).map((dash) => (
                                        <button
                                            key={dash.id}
                                            type="button"
                                            onClick={() => onUpdateAppearance({ routeDash: dash.id })}
                                            className="sr-role-menuitem"
                                            style={{
                                                flex: 1, minHeight: '24px', fontSize: '11px',
                                                justifyContent: 'center',
                                                border: routeDash === dash.id ? '1px solid var(--accent-default)' : undefined,
                                            }}
                                        >
                                            {dash.label}
                                        </button>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    className="sr-role-menuitem"
                                    onClick={() => onUpdateAppearance({ showRoute: !showRoute })}
                                    style={{ minHeight: '24px', fontSize: '11px' }}
                                >
                                    <span>{showRoute ? 'Masquer le tracé' : 'Afficher le tracé'}</span>
                                </button>
                            </>
                        ) : (
                            <>
                                <input
                                    value={inspecting === 'start' ? startLabel : endLabel}
                                    onChange={(e) =>
                                        onUpdateAppearance(
                                            inspecting === 'start'
                                                ? { startLabel: e.target.value }
                                                : { endLabel: e.target.value },
                                        )
                                    }
                                    placeholder={inspecting === 'start' ? 'Départ' : 'Arrivée'}
                                    style={{
                                        width: '100%',
                                        boxSizing: 'border-box',
                                        padding: '4px 7px',
                                        borderRadius: '6px',
                                        border: '1px solid var(--border-subtle)',
                                        background: 'var(--bg-base)',
                                        color: 'var(--text-primary)',
                                        fontSize: '12px',
                                        outline: 'none',
                                    }}
                                />
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Contour</span>
                                    <div style={{ display: 'flex', gap: '2px' }}>
                                        {MAP_LABEL_SWATCHES.map((color) => {
                                            const active = (inspecting === 'start' ? startColor : endColor).toLowerCase() === color.toLowerCase();
                                            return (
                                                <button
                                                    key={`elem-${color}`}
                                                    type="button"
                                                    aria-label={color}
                                                    onClick={() =>
                                                        onUpdateAppearance(
                                                            inspecting === 'start' ? { startColor: color } : { endColor: color },
                                                        )
                                                    }
                                                    style={{
                                                        width: '13px', height: '13px', borderRadius: '50%',
                                                        background: color, padding: 0, cursor: 'pointer',
                                                        border: active ? '2px solid var(--accent-default)' : '1px solid var(--border-strong)',
                                                    }}
                                                />
                                            );
                                        })}
                                    </div>
                                </div>
                                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                                    <span>Épaisseur</span>
                                    <input
                                        type="range"
                                        min={0}
                                        max={8}
                                        step={0.5}
                                        value={flagStrokeWidth}
                                        onChange={(e) => onUpdateAppearance({ flagStrokeWidth: Number(e.target.value) })}
                                        style={{ width: '110px', accentColor: 'var(--accent-default)' }}
                                    />
                                </label>
                                <div style={{ display: 'flex', gap: '4px' }}>
                                    <button
                                        type="button"
                                        className="sr-role-menuitem"
                                        onClick={() =>
                                            onUpdateAppearance(
                                                inspecting === 'start'
                                                    ? { showStart: !showStart }
                                                    : { showEnd: !showEnd },
                                            )
                                        }
                                        style={{ flex: 1, minHeight: '24px', fontSize: '11px' }}
                                    >
                                        {inspecting === 'start'
                                            ? showStart ? 'Masquer le drapeau' : 'Afficher le drapeau'
                                            : showEnd ? 'Masquer le drapeau' : 'Afficher le drapeau'}
                                    </button>
                                    <button
                                        type="button"
                                        className="sr-role-menuitem"
                                        onClick={() => onUpdateAppearance({ showLabels: !showLabels })}
                                        style={{ flex: 1, minHeight: '24px', fontSize: '11px' }}
                                    >
                                        {showLabels ? 'Masquer libellés' : 'Afficher libellés'}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* Poignées */}
            {resizable && (
              <>
            <MapHandle
                position={{ top: '-4.5px', left: '-4.5px' }}
                cursor="nwse-resize"
                visible={showControls}
                active={isDragging === 'corner-tl'}
                onMouseDown={(e) => onStartDrag('corner-tl', e)}
                title="Redimensionner la carte"
            />
            <MapHandle
                position={{ top: '-4.5px', right: '-4.5px' }}
                cursor="nesw-resize"
                visible={showControls}
                active={isDragging === 'corner-tr'}
                onMouseDown={(e) => onStartDrag('corner-tr', e)}
                title="Redimensionner la carte"
            />
            <MapHandle
                position={{ bottom: '-4.5px', left: '-4.5px' }}
                cursor="nesw-resize"
                visible={showControls}
                active={isDragging === 'corner-bl'}
                onMouseDown={(e) => onStartDrag('corner-bl', e)}
                title="Redimensionner la carte"
            />
            <MapHandle
                position={{ bottom: '-4.5px', right: '-4.5px' }}
                cursor="nwse-resize"
                visible={showControls}
                active={isDragging === 'corner-br'}
                onMouseDown={(e) => onStartDrag('corner-br', e)}
                title="Glisser pour redimensionner largeur et hauteur"
            />
            <MapHandle
                kind="bar"
                position={{ bottom: '-4px', left: 'calc(50% - 14px)', width: '28px', height: '6px' }}
                cursor="ns-resize"
                visible={showControls}
                active={isDragging === 'bottom'}
                onMouseDown={(e) => onStartDrag('bottom', e)}
                title="Glisser verticalement pour ajuster la hauteur"
            />
            <MapHandle
                kind="bar"
                position={{ right: '-4px', top: 'calc(50% - 14px)', width: '6px', height: '28px' }}
                cursor="ew-resize"
                visible={showControls}
                active={isDragging === 'right'}
                onMouseDown={(e) => onStartDrag('right', e)}
                title="Glisser horizontalement pour ajuster la largeur"
            />
              </>
            )}
            <HoverExportButton
                visible={showControls}
                label={isExporting ? 'Préparation…' : 'Télécharger'}
                title="Exporter la carte (PNG haute résolution, fond, proportions…)"
                onClick={handleExportPng}
            />
            <CodeExportModal
                target={exportTarget}
                onClose={() => setExportTarget(null)}
            />
        </div>
    );
}

// ── Contraintes de mise en page (mode Page) ─────────────────────────────────
/**
 * Mesure la hauteur utile d'une page (hors marges) quand le carnet est en
 * mode Page. Les blocs de carte ne dépassent jamais cette hauteur : ils sont
 * découpés en tronçons, puis réassemblés automatiquement si la page change
 * de format/marges et libère de la place.
 */
function usePageContentHeight(ref: React.RefObject<HTMLDivElement>) {
    const [pageContentHeight, setPageContentHeight] = useState<number | null>(null);

    useEffect(() => {
        let scheduled = false;
        let disposed = false;

        const measure = () => {
            if (disposed) return;
            const host = ref.current;
            if (!host) return;
            const sheet = host.closest('.sr-page-sheet') as HTMLElement | null;
            if (!sheet) {
                setPageContentHeight((prev) => (prev === null ? prev : null));
                return;
            }
            const liveSheet = document.querySelector<HTMLElement>('.sr-page-sheet-live');
            const pageHeight = liveSheet?.offsetHeight ?? 0;
            if (!pageHeight) {
                setPageContentHeight((prev) => (prev === null ? prev : null));
                return;
            }
            const cs = window.getComputedStyle(sheet);
            const paddingTop = Number.parseFloat(cs.paddingTop) || 0;
            const paddingBottom = Number.parseFloat(cs.paddingBottom) || 0;
            // Réserve pour les marges du bloc et l'espacement entre tronçons.
            const next = Math.max(180, Math.round(pageHeight - paddingTop - paddingBottom - 28));
            setPageContentHeight((prev) => (prev === next ? prev : next));
        };

        const schedule = () => {
            if (scheduled || disposed) return;
            scheduled = true;
            requestAnimationFrame(() => {
                scheduled = false;
                measure();
            });
        };

        measure();

        const ro = new ResizeObserver(schedule);
        if (ref.current) ro.observe(ref.current);
        const liveSheet = document.querySelector<HTMLElement>('.sr-page-sheet-live');
        if (liveSheet) ro.observe(liveSheet);

        // Détecte l'apparition/disparition des feuilles de page et les changements
        // de contenu qui peuvent décaler la mise en page.
        const mo = new MutationObserver(schedule);
        if (document.body) {
            mo.observe(document.body, { childList: true, subtree: true });
        }
        window.addEventListener('resize', schedule);

        return () => {
            disposed = true;
            ro.disconnect();
            mo.disconnect();
            window.removeEventListener('resize', schedule);
        };
    }, [ref]);

    return pageContentHeight;
}

// ── Composant principal ─────────────────────────────────────────────────────

export default function MiniMap({ stepId, moduleId, coords, initialPersist, onOpenContextMenu, fitToPage = false, persist, staticView = false }: MiniMapProps) {
    const { state, dispatch } = useApp();
    const { isMobile } = useViewport();
    const appearance = useMemo(
        () => resolveMapAppearance(initialPersist, state.map_defaults),
        [initialPersist, state.map_defaults],
    );

    const persistMap = useCallback(
        (patch: Partial<MiniMapPersist>) => {
            if (persist) {
                persist(patch);
                return;
            }
            dispatch({ type: 'PERSIST_MAP_STATE', stepId, ...patch });
        },
        [dispatch, persist, stepId],
    );

    const latLngs = useMemo(
        () => (coords || []).map((c) => [c[1], c[0]] as [number, number]),
        [coords],
    );

    const wrapperRef = useRef<HTMLDivElement>(null);
    const [availableWidth, setAvailableWidth] = useState<number>(750);
    const [isHovered, setIsHovered] = useState(false);
    const pageContentHeight = usePageContentHeight(wrapperRef);

    useEffect(() => {
        if (!wrapperRef.current) return;
        let rafId: number | null = null;
        const ro = new ResizeObserver((entries) => {
            const last = entries[entries.length - 1];
            const nextWidth = last?.contentRect.width ? Math.round(last.contentRect.width) : 0;
            if (nextWidth <= 0) return;
            if (rafId !== null) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                setAvailableWidth(nextWidth);
            });
        });
        ro.observe(wrapperRef.current);
        return () => {
            ro.disconnect();
            if (rafId !== null) cancelAnimationFrame(rafId);
        };
    }, []);

    const routeColor =
        appearance.routeColor
        || MODULE_META[moduleId as keyof typeof MODULE_META]?.color
        || '#ABF1BA';
    const routeWeight = appearance.routeWeight;
    const routeOpacity = appearance.routeOpacity;
    const routeDash = appearance.routeDash;
    const startColor = appearance.startColor;
    const endColor = appearance.endColor;
    const startIcon = appearance.startIcon;
    const endIcon = appearance.endIcon;
    const flagStrokeWidth = Math.max(0, Math.min(8, appearance.flagStrokeWidth));
    const startLabel = appearance.startLabel;
    const endLabel = appearance.endLabel;
    const showLabels = appearance.showLabels;
    const labelColor = appearance.labelColor;
    const labelBackground = appearance.labelBackground;
    const labelBackgroundOpacity = appearance.labelBackgroundOpacity;
    const labelFontSize = appearance.labelFontSize;
    const labelRadius = appearance.labelRadius;

    const midpointLat = useMemo(() => {
        if (latLngs.length === 0) return 48.85;
        return (Math.min(...latLngs.map((p) => p[0])) + Math.max(...latLngs.map((p) => p[0]))) / 2;
    }, [latLngs]);

    const autoFrame = fitToPage ? true : appearance.autoFrame;
    const splitEnabled = fitToPage ? false : appearance.splitMode !== 'single';
    const alignment: 'left' | 'center' | 'right' = appearance.alignment;
    const layerId = appearance.layerId || '';
    const maxTileZoom = getMapLayer(layerId || state.active_ign_layer || 'PLAN.IGN').maxZoom;
    const showRoute = appearance.showRoute;
    const showEndpoints = appearance.showEndpoints;
    const showStart = appearance.showStart;
    const showEnd = appearance.showEnd;
    const showAnnotations = appearance.showAnnotations;
    const showPointAnnotations = appearance.showPointAnnotations;
    const showAreaAnnotations = appearance.showAreaAnnotations;
    const showDrawAnnotations = appearance.showDrawAnnotations;
    const showScaleBadge = appearance.showScaleBadge;

    // Marge intérieure de la carte : éditable par bloc, avec une petite
    // réserve supplémentaire pour la pastille d'échelle et les étiquettes.
    const innerMargin = Math.max(4, Math.min(48, appearance.innerMargin ?? 14));
    const mapPaddingPx = innerMargin + (showScaleBadge ? 12 : 0) + (showLabels ? 4 : 0);

    // Échelle : surcharge du bloc, sinon réglage global du document.
    const scaleName = appearance.scaleName || DEFAULT_MAP_SCALE;
    const manualZoom =
        !fitToPage && initialPersist?.scaleName === 'custom' && initialPersist?.zoom !== undefined
            ? initialPersist.zoom
            : undefined;
    const scaleNameForLayout = useMemo(() => {
        if (fitToPage) return 'auto';
        if (manualZoom === undefined) return scaleName;
        const denom = calculateScaleForZoom(manualZoom, midpointLat);
        return `1:${Math.max(1, Math.round(denom))}`;
    }, [fitToPage, manualZoom, midpointLat, scaleName]);

    const persistedWidth = useMemo(() => {
        if (appearance.width && appearance.width > 0) return appearance.width;
        const pct = initialPersist?.widthPercent;
        if (pct && pct > 0) {
            return Math.max(220, Math.round((availableWidth * Math.min(100, pct)) / 100));
        }
        return undefined;
    }, [appearance.width, initialPersist?.widthPercent, availableWidth]);

    const fitToPageHeight = useMemo(() => {
        const preferred = pageContentHeight ?? initialPersist?.height ?? 520;
        return Math.max(240, Math.min(860, Math.round(preferred)));
    }, [initialPersist?.height, pageContentHeight]);

    const layout = useMemo(() => {
        if (fitToPage) {
            const denominator = computeFittingScaleDenominator(
                latLngs,
                availableWidth,
                fitToPageHeight,
                midpointLat,
                mapPaddingPx,
            );
            return computeMapLayout(latLngs, {
                scaleName: `1:${Math.max(1, Math.ceil(denominator * 1.01))}`,
                width: availableWidth,
                height: fitToPageHeight,
                availableWidth,
                split: false,
                latForScale: midpointLat,
                paddingPx: mapPaddingPx,
                maxHeightPx: fitToPageHeight,
            });
        }
        return computeMapLayout(latLngs, {
            scaleName: scaleNameForLayout,
            width: persistedWidth,
            height: appearance.height > 0 ? appearance.height : undefined,
            availableWidth,
            split: splitEnabled,
            latForScale: midpointLat,
            // Réserve la pastille d'échelle et les étiquettes aux bords.
            paddingPx: mapPaddingPx,
            // En mode Page : ne jamais dépasser la hauteur utile d'une page.
            maxHeightPx: pageContentHeight ?? undefined,
        });
    }, [
        appearance.height,
        availableWidth,
        fitToPage,
        fitToPageHeight,
        latLngs,
        mapPaddingPx,
        midpointLat,
        pageContentHeight,
        persistedWidth,
        scaleNameForLayout,
        splitEnabled,
    ]);

    const zoom = manualZoom !== undefined ? manualZoom : layout.zoom;
    // On affiche l'échelle réellement rendue par Leaflet (et non la valeur
    // théorique demandée) : cela couvre les éventuels arrondis/clampings de zoom.
    const effectiveScaleDenominator = calculateScaleForZoom(zoom, midpointLat);
    const scaleLabel = formatScaleLabel(effectiveScaleDenominator);

    const handleMapMoved = useCallback(
        (newZoom: number, newCenter: [number, number], newBounds: [[number, number], [number, number]]) => {
            persistMap({
                zoom: newZoom,
                center: newCenter,
                bounds: newBounds,
                scaleName: 'custom',
            });
        },
        [persistMap],
    );

    const handleWheelZoom = useCallback(
        (direction: 1 | -1) => {
            const nextZoom = Math.min(21, Math.max(4, zoom + direction * 0.5));
            persistMap({ zoom: nextZoom, scaleName: 'custom' });
        },
        [persistMap, zoom],
    );

    // ── Drag & resize 1:1 (pas de transformation CSS) ──
    const [isDragging, setIsDragging] = useState<DragHandle | null>(null);
    const [dragLiveDimensions, setDragLiveDimensions] = useState<{ widthPx: number; heightPx: number } | null>(
        null,
    );

    const handleStartDrag = useCallback(
        (type: DragHandle, e: React.MouseEvent) => {
            e.preventDefault();
            e.stopPropagation();

            const startX = e.clientX;
            const startY = e.clientY;
            const startW = layout.width;
            const startH = layout.height;

            setIsDragging(type);

            const onMouseMove = (moveEvent: MouseEvent) => {
                const deltaX = moveEvent.clientX - startX;
                const deltaY = moveEvent.clientY - startY;
                let newW = startW;
                let newH = startH;

                if (type === 'bottom' || type === 'corner-br' || type === 'corner-bl') {
                    newH = Math.min(1200, Math.max(180, Math.round(startH + deltaY)));
                } else if (type === 'corner-tr' || type === 'corner-tl') {
                    newH = Math.min(1200, Math.max(180, Math.round(startH - deltaY)));
                }
                if (type === 'right' || type === 'corner-br' || type === 'corner-tr') {
                    newW = Math.min(availableWidth, Math.max(220, Math.round(startW + deltaX)));
                } else if (type === 'corner-bl' || type === 'corner-tl') {
                    newW = Math.min(availableWidth, Math.max(220, Math.round(startW - deltaX)));
                }
                setDragLiveDimensions({ widthPx: newW, heightPx: newH });
            };

            const onMouseUp = (upEvent: MouseEvent) => {
                window.removeEventListener('mousemove', onMouseMove);
                window.removeEventListener('mouseup', onMouseUp);
                setIsDragging(null);
                setDragLiveDimensions(null);

                const deltaX = upEvent.clientX - startX;
                const deltaY = upEvent.clientY - startY;
                let finalW = startW;
                let finalH = startH;

                if (type === 'bottom' || type === 'corner-br' || type === 'corner-bl') {
                    finalH = Math.min(1200, Math.max(180, Math.round(startH + deltaY)));
                } else if (type === 'corner-tr' || type === 'corner-tl') {
                    finalH = Math.min(1200, Math.max(180, Math.round(startH - deltaY)));
                }
                if (type === 'right' || type === 'corner-br' || type === 'corner-tr') {
                    finalW = Math.min(availableWidth, Math.max(220, Math.round(startW + deltaX)));
                } else if (type === 'corner-bl' || type === 'corner-tl') {
                    finalW = Math.min(availableWidth, Math.max(220, Math.round(startW - deltaX)));
                }

                persistMap({
                    width: finalW,
                    height: finalH,
                });
            };

            window.addEventListener('mousemove', onMouseMove);
            window.addEventListener('mouseup', onMouseUp);
        },
        [availableWidth, layout.height, layout.width, persistMap],
    );

    if (!coords || coords.length < 2) return null;

    const showControls = isHovered || Boolean(isDragging) || isMobile;

    return (
        <div
            ref={wrapperRef}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onContextMenuCapture={(e) => {
                if (!onOpenContextMenu) return;
                e.preventDefault();
                e.stopPropagation();
                onOpenContextMenu({ x: e.clientX, y: e.clientY });
            }}
            style={{
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems:
                    alignment === 'right' ? 'flex-end' : alignment === 'center' ? 'center' : 'flex-start',
                gap: '8px',
                margin: '10px 0 14px 0',
                position: 'relative',
                zIndex: 2,
            }}
        >
            <style>{`
                .sr-map-handle:hover {
                    background: var(--accent-default) !important;
                    border-color: var(--accent-default) !important;
                }
            `}</style>

            {isDragging && (
                <div
                    data-no-export="true"
                    style={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: 99999,
                        cursor:
                            isDragging === 'bottom'
                                ? 'ns-resize'
                                : isDragging === 'right'
                                    ? 'ew-resize'
                                    : 'nwse-resize',
                        userSelect: 'none',
                    }}
                />
            )}

            {layout.chunks.map((chunk) => (
                <MiniMapBlock
                    key={`${stepId}-${chunk.index}`}
                    stepId={stepId}
                    moduleId={moduleId}
                    chunk={chunk}
                    count={layout.chunks.length}
                    center={
                        autoFrame ||
                        chunk.index > 0 ||
                        !initialPersist?.center ||
                        (initialPersist.center[0] === 0 && initialPersist.center[1] === 0)
                            ? chunk.center
                            : initialPersist.center
                    }
                    zoom={zoom}
                    scaleLabel={scaleLabel}
                    scaleDenominator={effectiveScaleDenominator}
                    width={layout.width}
                    height={layout.height}
                    alignment={alignment}
                    routeColor={routeColor}
                    layerId={layerId}
                    showRoute={showRoute}
                    showEndpoints={showEndpoints}
                    showStart={showStart}
                    showEnd={showEnd}
                    showAnnotations={showAnnotations}
                    showPointAnnotations={showPointAnnotations}
                    showAreaAnnotations={showAreaAnnotations}
                    showDrawAnnotations={showDrawAnnotations}
                    showScaleBadge={showScaleBadge}
                    routeWeight={routeWeight}
                    routeOpacity={routeOpacity}
                    routeDash={routeDash}
                    startColor={startColor}
                    endColor={endColor}
                    startIcon={startIcon}
                    endIcon={endIcon}
                    flagStrokeWidth={flagStrokeWidth}
                    maxTileZoom={maxTileZoom}
                    startLabel={startLabel}
                    endLabel={endLabel}
                    showLabels={showLabels}
                    labelColor={labelColor}
                    labelBackground={labelBackground}
                    labelBackgroundOpacity={labelBackgroundOpacity}
                    labelFontSize={labelFontSize}
                    labelRadius={labelRadius}
                    innerMargin={innerMargin}
                    onUpdateAppearance={(patch) => persistMap(patch)}
                    onUpdateGlobalAppearance={(patch) =>
                        dispatch({ type: 'SET_MAP_DEFAULTS', patch })
                    }
                    autoFrame={autoFrame}
                    isDragging={isDragging}
                    showControls={showControls}
                    dragLiveDimensions={dragLiveDimensions}
                    onStartDrag={handleStartDrag}
                    onWheelZoom={handleWheelZoom}
                    onMapMoved={handleMapMoved}
                    resizable={!fitToPage}
                    staticView={staticView || fitToPage}
                />
            ))}
        </div>
    );
}
