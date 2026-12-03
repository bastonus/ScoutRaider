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
import { MapContainer, TileLayer, Polyline, CircleMarker, Polygon, Marker, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { ZoomIn, ZoomOut, Lock, MapPinned } from 'lucide-react';
import { useApp } from '../../AppContext';
import { MODULE_META } from '../../logic/ModuleRegistry';
import { MAP_LAYERS } from '../../logic/MapConfig';
import { useViewport } from '../../hooks';
import {
    DEFAULT_MAP_SCALE,
    calculateScaleForZoom,
    calculateZoomForScale,
    computeMapLayout,
    formatScaleLabel,
    metersPerPixelForScale,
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
    useEffect(() => {
        if (!map) return;
        const container = map.getContainer();
        const ro = new ResizeObserver(() => {
            map.invalidateSize({ debounceMoveend: true });
        });
        ro.observe(container);
        return () => ro.disconnect();
    }, [map]);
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
    const { state } = useApp();
    const layerId = overrideLayerId || state.active_ign_layer || 'PLAN.IGN';
    const layer = MAP_LAYERS[layerId] || MAP_LAYERS['PLAN.IGN'];

    let finalUrl = layer.url;
    if (layerId.startsWith('MAPY_')) {
        finalUrl = finalUrl.replace('{key}', state.mapy_api_key || '');
    } else if (layer.category === 'IGN (Privé)') {
        finalUrl = finalUrl.replace('{key}', state.ign_api_key || '');
    }

    return (
        <TileLayer
            key={layerId + (state.mapy_api_key || '') + (state.ign_api_key || '')}
            url={finalUrl}
            maxZoom={Math.max(19, layer.maxZoom)}
            maxNativeZoom={layer.maxZoom}
            attribution={layer.attribution}
        />
    );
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
    autoFrame: boolean;
    isDragging: DragHandle | null;
    showControls: boolean;
    dragLiveDimensions: { widthPx: number; heightPx: number } | null;
    onStartDrag: (type: DragHandle, e: React.MouseEvent) => void;
    onWheelZoom: (direction: 1 | -1) => void;
    onMapMoved: (zoom: number, center: [number, number], bounds: [[number, number], [number, number]]) => void;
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
    autoFrame,
    isDragging,
    showControls,
    dragLiveDimensions,
    onStartDrag,
    onWheelZoom,
    onMapMoved,
}: MiniMapBlockProps) {
    const { state } = useApp();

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

    const latLngs = chunk.latLngs;
    const isFirstChunk = chunk.index === 0;
    const isLastChunk = chunk.index === count - 1;

    return (
        <div
            data-sr-page-subitem="true"
            data-map-chunk={`${chunk.index + 1}`}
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
                >
                    <MiniDynamicTileLayer overrideLayerId={layerId} />

                    {showRoute && (
                        <Polyline
                            positions={latLngs}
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
                                icon={L.divIcon({
                                    className: 'sr-map-icon-marker',
                                    html: `<span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:9999px;background:${startColor};border:2px solid #fff;font-size:14px;line-height:1;box-sizing:border-box;">${startIcon}</span>`,
                                    iconSize: [26, 26],
                                    iconAnchor: [13, 13],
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
                                icon={L.divIcon({
                                    className: 'sr-map-icon-marker',
                                    html: `<span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:9999px;background:${endColor};border:2px solid #fff;font-size:14px;line-height:1;box-sizing:border-box;">${endIcon}</span>`,
                                    iconSize: [26, 26],
                                    iconAnchor: [13, 13],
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
                </MapContainer>

                {/* Échelle réelle */}
                {showScaleBadge && (
                <div
                    data-no-export="true"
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
                        pointerEvents: 'none',
                        boxShadow: 'none',
                        fontVariantNumeric: 'tabular-nums',
                    }}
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
                        data-no-export="true"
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
                            pointerEvents: 'none',
                        }}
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
            </div>

            {/* Poignées */}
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

export default function MiniMap({ stepId, moduleId, coords, initialPersist }: MiniMapProps) {
    const { dispatch } = useApp();
    const { isMobile } = useViewport();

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
        const ro = new ResizeObserver((entries) => {
            for (const entry of entries) {
                if (entry.contentRect.width > 0) {
                    setAvailableWidth(Math.round(entry.contentRect.width));
                }
            }
        });
        ro.observe(wrapperRef.current);
        return () => ro.disconnect();
    }, []);

    const routeColor = initialPersist?.routeColor
        || MODULE_META[moduleId as keyof typeof MODULE_META]?.color
        || '#ABF1BA';
    const routeWeight = initialPersist?.routeWeight ?? 4.5;
    const routeOpacity = initialPersist?.routeOpacity ?? 0.95;
    const routeDash = initialPersist?.routeDash || 'solid';
    const startColor = initialPersist?.startColor || '#22c55e';
    const endColor = initialPersist?.endColor || '#ef4444';
    const startIcon = initialPersist?.startIcon || undefined;
    const endIcon = initialPersist?.endIcon || undefined;

    const midpointLat = useMemo(() => {
        if (latLngs.length === 0) return 48.85;
        return (Math.min(...latLngs.map((p) => p[0])) + Math.max(...latLngs.map((p) => p[0]))) / 2;
    }, [latLngs]);

    const autoFrame = initialPersist?.autoFrame !== false;
    const splitEnabled = initialPersist?.splitMode !== 'single';
    const alignment: 'left' | 'center' | 'right' = initialPersist?.alignment || 'left';
    const layerId = initialPersist?.layerId || '';
    const showRoute = initialPersist?.showRoute !== false;
    const showEndpoints = initialPersist?.showEndpoints !== false;
    const showStart = initialPersist?.showStart !== false;
    const showEnd = initialPersist?.showEnd !== false;
    const showAnnotations = initialPersist?.showAnnotations !== false;
    const showPointAnnotations = initialPersist?.showPointAnnotations !== false;
    const showAreaAnnotations = initialPersist?.showAreaAnnotations !== false;
    const showDrawAnnotations = initialPersist?.showDrawAnnotations !== false;
    const showScaleBadge = initialPersist?.showScaleBadge !== false;

    // Échelle : nommée (défaut 1:25 000) ou zoom manuel persisté.
    const scaleName = initialPersist?.scaleName || DEFAULT_MAP_SCALE;
    const manualZoom =
        scaleName === 'custom' && initialPersist?.zoom !== undefined
            ? initialPersist.zoom
            : undefined;
    const scaleNameForLayout = useMemo(() => {
        if (manualZoom === undefined) return scaleName;
        const denom = calculateScaleForZoom(manualZoom, midpointLat);
        return `1:${Math.max(1, Math.round(denom))}`;
    }, [manualZoom, midpointLat, scaleName]);

    const persistedWidth = useMemo(() => {
        if (initialPersist?.width && initialPersist.width > 0) return initialPersist.width;
        const pct = initialPersist?.widthPercent;
        if (pct && pct > 0) {
            return Math.max(220, Math.round((availableWidth * Math.min(100, pct)) / 100));
        }
        return undefined;
    }, [initialPersist?.width, initialPersist?.widthPercent, availableWidth]);

    const layout = useMemo(
        () =>
            computeMapLayout(latLngs, {
                scaleName: scaleNameForLayout,
                width: persistedWidth,
                height: initialPersist?.height,
                availableWidth,
                split: splitEnabled,
                latForScale: midpointLat,
                // En mode Page : ne jamais dépasser la hauteur utile d'une page.
                maxHeightPx: pageContentHeight ?? undefined,
            }),
        [
            latLngs,
            scaleNameForLayout,
            persistedWidth,
            initialPersist?.height,
            availableWidth,
            splitEnabled,
            midpointLat,
            pageContentHeight,
        ],
    );

    const zoom = manualZoom !== undefined ? manualZoom : layout.zoom;
    const effectiveScaleDenominator =
        manualZoom !== undefined
            ? calculateScaleForZoom(manualZoom, midpointLat)
            : layout.scaleDenominator;
    const scaleLabel = formatScaleLabel(effectiveScaleDenominator);

    // Initialise l'échelle 1:25 000 sans jamais écraser un réglage existant.
    useEffect(() => {
        if (!initialPersist?.scaleName) {
            dispatch({
                type: 'PERSIST_MAP_STATE',
                stepId,
                scaleName: DEFAULT_MAP_SCALE,
                splitMode: 'auto',
                autoFrame: true,
            });
        }
    }, [stepId, initialPersist?.scaleName, dispatch]);

    const handleMapMoved = useCallback(
        (newZoom: number, newCenter: [number, number], newBounds: [[number, number], [number, number]]) => {
            dispatch({
                type: 'PERSIST_MAP_STATE',
                stepId,
                zoom: newZoom,
                center: newCenter,
                bounds: newBounds,
                scaleName: 'custom',
            });
        },
        [dispatch, stepId],
    );

    const handleWheelZoom = useCallback(
        (direction: 1 | -1) => {
            const nextZoom = Math.min(21, Math.max(4, zoom + direction * 0.5));
            dispatch({ type: 'PERSIST_MAP_STATE', stepId, zoom: nextZoom, scaleName: 'custom' });
        },
        [dispatch, stepId, zoom],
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

                dispatch({
                    type: 'PERSIST_MAP_STATE',
                    stepId,
                    width: finalW,
                    height: finalH,
                });
            };

            window.addEventListener('mousemove', onMouseMove);
            window.addEventListener('mouseup', onMouseUp);
        },
        [availableWidth, dispatch, layout.height, layout.width, stepId],
    );

    if (!coords || coords.length < 2) return null;

    const showControls = isHovered || Boolean(isDragging) || isMobile;

    return (
        <div
            ref={wrapperRef}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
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
                    autoFrame={autoFrame}
                    isDragging={isDragging}
                    showControls={showControls}
                    dragLiveDimensions={dragLiveDimensions}
                    onStartDrag={handleStartDrag}
                    onWheelZoom={handleWheelZoom}
                    onMapMoved={handleMapMoved}
                />
            ))}
        </div>
    );
}
