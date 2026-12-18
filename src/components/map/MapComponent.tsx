import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { MapContainer, TileLayer, WMSTileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Github } from 'lucide-react';
import { useApp } from '../../AppContext';
import { useViewport } from '../../hooks';
import { backgroundEngine } from '../../logic/BackgroundEngine';
import ActiveRouteLayer from './ActiveRouteLayer';
import InteractiveStages from './InteractiveStages';
import RouteRubberbandLayer from './RouteRubberbandLayer';
import CursorPreviewLine from './CursorPreviewLine';
import { getToolCursor, getToolCursorStyleSheet } from './toolCursors';
import { clearMapHoverHint } from './mapHoverHint';

const TOOL_CURSOR_STYLESHEET = getToolCursorStyleSheet();
import InactiveItinerariesLayer from './InactiveItinerariesLayer';
import AnnotationsMapLayer from './AnnotationsMapLayer';
import DrawAnnotationsLayer from './DrawAnnotationsLayer';
import TextAnnotationsLayer from './TextAnnotationsLayer';
import { computeLayerOrder, layerPaneName, layerPaneZIndex } from '../../logic/LayerOrder';

// Fix default marker icons (leaflet bundling issue with Vite)
const DefaultIcon = L.icon({
    iconUrl: new URL('leaflet/dist/images/marker-icon.png', import.meta.url).href,
    shadowUrl: new URL('leaflet/dist/images/marker-shadow.png', import.meta.url).href,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

// Global map ref accessible from sibling components
export const mapRef: { current: L.Map | null } = { current: null };

import {
    getMapLayer,
    getMapLayerPlacement,
    getMapLayers,
    resolveOrderedMapLayers,
    type MapOverlayStackItem,
} from '../../logic/MapConfig';
import { buildScoutMapFxFilter, getScoutMapFxOverlays, type ScoutMapFxState } from '../../logic/ScoutMapEffects';
import { observeMapResizeNonBlocking, scheduleDeferredEffectRender } from '../../logic/mapResizeScheduler';
import ProceduralInkLayer from './ProceduralInkLayer';

// ── Inner component: captures map instance ───────────────────────────────────
function MapRefCapture() {
    const map = useMap();
    useEffect(() => {
        mapRef.current = map;
        return () => { mapRef.current = null; };
    }, [map]);
    return null;
}

// ── Inner component: handles container resize ────────────────────────────────
function MapResizer() {
    const map = useMap();
    useEffect(() => observeMapResizeNonBlocking(map, 90), [map]);
    return null;
}

function buildMapDescriptors(
    baseLayerId: string,
    overlayStack: MapOverlayStackItem[],
) {
    const allLayers = getMapLayers();
    const descriptors: Array<{ id: string; placement: 'effect' | 'transparent' | 'opaque' }> = [];
    for (const item of overlayStack) {
        const layer = allLayers[item.layerId];
        if (!layer) continue;
        descriptors.push({
            id: item.id,
            placement: getMapLayerPlacement(item.layerId, layer),
        });
    }
    const baseLayer = getMapLayer(baseLayerId);
    descriptors.push({
        id: 'map-base',
        placement: getMapLayerPlacement(baseLayerId, baseLayer),
    });
    return descriptors;
}

// ── Layer panes: panel order drives map z-index ──────────────────────────────
function LayerPaneManager() {
    const map = useMap();
    const { state } = useApp();

    const baseId = state.active_ign_layer || 'PLAN.IGN';
    const overlayStack = useMemo<MapOverlayStackItem[]>(() => {
        if (state.map_overlay_stack && state.map_overlay_stack.length > 0) {
            return state.map_overlay_stack;
        }
        if (state.overlay_ign_layer && state.overlay_ign_layer !== baseId) {
            return [
                {
                    id: `ov-${state.overlay_ign_layer}`,
                    layerId: state.overlay_ign_layer,
                    opacity: state.overlay_opacity ?? 0.45,
                    visible: true,
                },
            ];
        }
        return [];
    }, [state.map_overlay_stack, state.overlay_ign_layer, state.overlay_opacity, baseId]);

    const mapDescriptors = useMemo(
        () => buildMapDescriptors(baseId, overlayStack),
        [baseId, overlayStack],
    );

    const order = useMemo(() => computeLayerOrder({
        itineraries: state.itineraries || [],
        points: state.point_annotations || [],
        areas: state.area_annotations || [],
        draws: state.draw_annotations || [],
        texts: state.text_annotations || [],
        mapLayers: mapDescriptors,
        savedOrder: state.layer_order,
        selectedId: state.selected_layer_id,
    }), [state.itineraries, state.point_annotations, state.area_annotations, state.draw_annotations, state.text_annotations, mapDescriptors, state.layer_order, state.selected_layer_id]);

    // useLayoutEffect runs before react-leaflet's passive effects create the
    // layers, so every child can safely target its pane on first mount.
    useLayoutEffect(() => {
        order.forEach((item, index) => {
            const name = layerPaneName(item.id);
            const pane = map.getPane(name) ?? map.createPane(name);
            pane.style.zIndex = String(layerPaneZIndex(index, order.length));
        });
    }, [map, order]);

    return null;
}

// ── Satellite tile layer controlled externally ───────────────────────────────
export let satLayerRef: { current: L.TileLayer | null } = { current: null };
export let planLayerRef: { current: L.TileLayer | null } = { current: null };

function MapTooltipManager() {
    const map = useMap();
    useEffect(() => {
        const onTooltipOpen = (e: any) => {
            const openedTooltip = e.tooltip;
            map.eachLayer((layer: any) => {
                if (typeof layer.getTooltip === 'function') {
                    const layerTooltip = layer.getTooltip();
                    if (layerTooltip && layerTooltip !== openedTooltip && typeof layer.isTooltipOpen === 'function' && layer.isTooltipOpen()) {
                        layer.closeTooltip();
                    }
                }
            });
        };
        map.on('tooltipopen', onTooltipOpen);
        return () => { map.off('tooltipopen', onTooltipOpen); };
    }, [map]);
    return null;
}

// ── Tile Layer Wrapper ───────────────────────────────────────────────────────
function renderSingleTileLayer(
    layerId: string,
    mapyApiKey: string,
    ignApiKey: string,
    options: {
        keyPrefix: string;
        pane?: string;
        opacity?: number;
        zIndex?: number;
        zoomOffset?: number;
        grayscale?: boolean;
        sepia?: boolean;
    },
) {
    const layer = getMapLayer(layerId);
    if (layer.isEffect) {
        return null;
    }

    let finalUrl = layer.url;
    if (layerId.startsWith('MAPY_')) {
        finalUrl = finalUrl.replace('{key}', mapyApiKey);
    } else if (layer.category === 'IGN (Privé)') {
        finalUrl = finalUrl.replace('{key}', ignApiKey);
    }

    const minZoom = layer.filters?.minZoom;
    const rawOffset = options.zoomOffset ?? layer.filters?.zoomOffset ?? 0;
    const zoomOffset = Math.max(0, Math.min(2, rawOffset));
    const tileSize = zoomOffset > 0 ? Math.round(256 / Math.pow(2, zoomOffset)) : 256;
    const maxNativeZoom = Math.max(1, layer.maxZoom - zoomOffset);
    const layerKey = `${options.keyPrefix}-${layerId}-${mapyApiKey}-${ignApiKey}-z${zoomOffset}-${options.grayscale ? 'bw' : 'c'}-${options.sepia ? 'sp' : 'n'}-${options.pane || ''}`;
    const classNames: string[] = [];
    if (options.grayscale) classNames.push('sr-tile-grayscale');
    if (options.sepia) classNames.push('sr-tile-sepia');
    const className = classNames.length > 0 ? classNames.join(' ') : undefined;

    if (layer.isProcedural && layer.proceduralType) {
        return (
            <ProceduralInkLayer
                key={`${options.keyPrefix}-${layerId}`}
                type={layer.proceduralType}
                opacity={options.opacity ?? 1}
                zIndex={options.zIndex ?? 200}
            />
        );
    }

    if (layer.type === 'wms') {
        return (
            <WMSTileLayer
                key={layerKey}
                pane={options.pane}
                url={layer.url}
                layers={layer.wmsLayer || ''}
                format={layer.wmsFormat || 'image/png'}
                transparent={layer.wmsTransparent === true || options.zIndex !== undefined}
                version={layer.wmsVersion || '1.3.0'}
                minZoom={minZoom}
                maxZoom={Math.max(19, layer.maxZoom)}
                maxNativeZoom={layer.maxZoom}
                opacity={options.opacity ?? 1}
                zIndex={options.zIndex}
                className={className}
            />
        );
    }

    return (
        <TileLayer
            key={layerKey}
            pane={options.pane}
            url={finalUrl}
            minZoom={minZoom}
            tileSize={tileSize}
            zoomOffset={zoomOffset}
            maxZoom={Math.max(19, layer.maxZoom)}
            maxNativeZoom={maxNativeZoom}
            opacity={options.opacity ?? 1}
            zIndex={options.zIndex}
            className={className}
        />
    );
}

export function OrderedMapLayersRenderer({
    overrideLayerId,
    managePanes = false,
}: {
    overrideLayerId?: string;
    managePanes?: boolean;
}) {
    const { state } = useApp();
    const map = useMap();
    const layerId = overrideLayerId || state.active_ign_layer || 'PLAN.IGN';
    const mapyKey = state.mapy_api_key || '';
    const ignKey = state.ign_api_key || '';
    const vf = state.map_visual_filters;

    const zoomOffset = vf?.zoomOffset ?? 0;

    const overlayStack = useMemo<MapOverlayStackItem[]>(() => {
        if (state.map_overlay_stack && state.map_overlay_stack.length > 0) {
            return state.map_overlay_stack;
        }
        if (state.overlay_ign_layer && state.overlay_ign_layer !== layerId) {
            return [
                {
                    id: `ov-${state.overlay_ign_layer}`,
                    layerId: state.overlay_ign_layer,
                    opacity: state.overlay_opacity ?? 0.45,
                    visible: true,
                },
            ];
        }
        return [];
    }, [state.map_overlay_stack, state.overlay_ign_layer, state.overlay_opacity, layerId]);

    const mapDescriptors = useMemo(
        () => buildMapDescriptors(layerId, overlayStack),
        [layerId, overlayStack],
    );

    const fullOrder = useMemo(
        () =>
            computeLayerOrder({
                itineraries: state.itineraries || [],
                points: state.point_annotations || [],
                areas: state.area_annotations || [],
                draws: state.draw_annotations || [],
                texts: state.text_annotations || [],
                mapLayers: mapDescriptors,
                savedOrder: state.layer_order,
                selectedId: state.selected_layer_id,
            }),
        [
            state.itineraries,
            state.point_annotations,
            state.area_annotations,
            state.draw_annotations,
            state.text_annotations,
            mapDescriptors,
            state.layer_order,
            state.selected_layer_id,
        ],
    );

    const baseOpacity = vf?.baseOpacity ?? 1;
    const baseVisible = vf?.baseVisible !== false;

    useLayoutEffect(() => {
        if (!managePanes) return;
        fullOrder.forEach((item, index) => {
            if (item.kind !== 'map') return;
            const name = layerPaneName(item.id);
            const pane = map.getPane(name) ?? map.createPane(name);
            pane.style.zIndex = String(layerPaneZIndex(index, fullOrder.length));
        });
    }, [map, fullOrder, managePanes]);

    const visibleLayers = useMemo(
        () =>
            resolveOrderedMapLayers(
                fullOrder,
                layerId,
                overlayStack,
                layerPaneZIndex,
                getMapLayers(),
                baseOpacity,
                baseVisible,
            ),
        [fullOrder, layerId, overlayStack, baseOpacity, baseVisible],
    );

    const combinedFx = useMemo<ScoutMapFxState>(() => {
        const merged: ScoutMapFxState = { ...(vf?.fx || {}) };
        const allLayers = getMapLayers();
        for (const entry of visibleLayers) {
            const layer = allLayers[entry.layerId];
            if (layer?.isEffect && layer.effectId && entry.opacity > 0) {
                merged[layer.effectId] = entry.opacity;
            }
        }
        return merged;
    }, [vf?.fx, visibleLayers]);

    useEffect(() => {
        const b = vf?.brightness ?? 1;
        const c = vf?.contrast ?? 1;
        const s = vf?.saturate ?? 1;
        const fxFilterStr = buildScoutMapFxFilter(combinedFx);
        const manualDefault = b === 1 && c === 1 && s === 1;
        const manualFilterStr = manualDefault
            ? ''
            : `brightness(${b}) contrast(${c}) saturate(${s})`;
        const filterStr = [fxFilterStr, manualFilterStr].filter(Boolean).join(' ');

        return scheduleDeferredEffectRender(() => {
            const tilePane = map.getPane('tilePane');
            if (tilePane) tilePane.style.filter = filterStr;
            for (const entry of visibleLayers) {
                const pane = map.getPane(layerPaneName(entry.id));
                if (pane) pane.style.filter = filterStr;
            }
        });
    }, [map, vf?.brightness, vf?.contrast, vf?.saturate, combinedFx, visibleLayers]);

    useEffect(() => {
        const container = map.getContainer();
        if (!container) return;
        const overlays = getScoutMapFxOverlays(combinedFx);
        let host = container.querySelector(':scope > .sr-map-fx') as HTMLDivElement | null;
        if (overlays.length === 0) {
            if (host) host.remove();
            return;
        }
        if (!host) {
            host = document.createElement('div');
            host.className = 'sr-map-fx';
            host.style.position = 'absolute';
            host.style.inset = '0';
            host.style.zIndex = '450';
            host.style.pointerEvents = 'none';
            container.appendChild(host);
        }
        host.innerHTML = '';
        // Rendre chaque effet séparément en parallèle pour ne pas bloquer le thread principal
        const cancels = overlays.map((ov, idx) =>
            scheduleDeferredEffectRender(() => {
                if (!host || !host.isConnected) return;
                const dv = document.createElement('div');
                dv.style.position = 'absolute';
                dv.style.inset = '0';
                dv.style.pointerEvents = 'none';
                dv.style.backgroundImage = ov.backgroundImage;
                dv.style.backgroundSize = ov.backgroundSize;
                dv.style.backgroundRepeat = ov.backgroundRepeat;
                dv.style.opacity = String(ov.opacity);
                host.appendChild(dv);
            }, idx * 12),
        );
        return () => {
            for (const cancel of cancels) cancel();
        };
    }, [map, combinedFx]);

    const baseGrayscale = (vf?.grayscale ?? 0) >= 0.5;
    const baseSepia = (vf?.sepia ?? 0) >= 0.5;

    return (
        <>
            {visibleLayers.map((entry) =>
                renderSingleTileLayer(entry.layerId, mapyKey, ignKey, {
                    keyPrefix: entry.id,
                    pane: layerPaneName(entry.id),
                    opacity: entry.opacity,
                    zIndex: entry.zIndex,
                    zoomOffset,
                    grayscale: entry.isBase ? baseGrayscale : entry.grayscale,
                    sepia: entry.isBase ? baseSepia : entry.sepia,
                }),
            )}
        </>
    );
}

function DynamicTileLayer({ overrideLayerId }: { overrideLayerId?: string }) {
    return <OrderedMapLayersRenderer overrideLayerId={overrideLayerId} />;
}

// ── Custom Attribution ───────────────────────────────────────────────────────
function CustomAttribution({ side = 'left', mobileFooter = false, overrideLayerId }: { side?: 'left' | 'right'; mobileFooter?: boolean; overrideLayerId?: string }) {
    const { state } = useApp();
    const layerId = overrideLayerId || state.active_ign_layer || 'PLAN.IGN';
    const layer = getMapLayer(layerId);

    if (mobileFooter) {
        return (
            <div style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 1100,
                height: 'calc(22px + env(safe-area-inset-bottom, 0px))',
                padding: '0 10px env(safe-area-inset-bottom, 0px)',
                boxSizing: 'border-box',
                background: 'var(--bg-dark)',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                fontSize: '9px',
                fontWeight: 600,
                color: 'var(--text-dim)',
                letterSpacing: '0.02em',
                pointerEvents: 'none',
            }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                    <span style={{ color: 'var(--text-secondary)', opacity: 0.8 }}>DATA</span>
                    <span>{layer.attribution}</span>
                </span>
                <a
                    href="https://github.com/bastonus/ScoutRaider"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        color: 'var(--text-dim)',
                        textDecoration: 'none',
                        pointerEvents: 'auto',
                        flexShrink: 0,
                    }}
                >
                    <Github size={11} aria-hidden="true" />
                    <span>GitHub</span>
                </a>
            </div>
        );
    }

    return (
        <div style={{
            position: 'absolute',
            bottom: '8px',
            ...(side === 'right' ? { right: '8px' } : { left: '8px' }),
            zIndex: 1100,
            background: 'var(--bg-elevated)',
            padding: '3px 10px', borderRadius: 'var(--radius-pill)',
            border: '1px solid var(--border-subtle)',
            fontSize: '9px', fontWeight: 600, color: 'var(--text-dim)',
            pointerEvents: 'none', letterSpacing: '0.02em',
            display: 'flex', alignItems: 'center', gap: '6px'
        }}>
            <span style={{ color: 'var(--text-secondary)', opacity: 0.8 }}>DATA</span>
            <span>{layer.attribution}</span>
        </div>
    );
}

// ── POI Layer ────────────────────────────────────────────────────────────────
import { Marker, Popup } from 'react-leaflet';

const customPoiIcon = new L.DivIcon({
    className: 'custom-poi-marker',
    html: `<div style="background-color: #fbbf24; width: 14px; height: 14px; border-radius: 50%; border: 2px solid #fff; box-shadow: 0 0 6px rgba(0,0,0,0.5);"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7]
});

function PoiLayer() {
    const { state } = useApp();
    if (!state.show_pois_on_map) return null;

    // Collect all unique POIs from segment_pois
    const pois = new Map<string, any>();
    if (state.segment_pois) {
        Object.values(state.segment_pois).forEach(segmentPois => {
            segmentPois.forEach((poi: any) => {
                if (poi.lat && poi.lon) {
                    pois.set(poi.id, poi);
                }
            });
        });
    }

    return (
        <>
            {Array.from(pois.values()).map(poi => (
                <Marker key={poi.id} position={[poi.lat, poi.lon]} icon={customPoiIcon}>
                    <Popup className="poi-popup">
                        <div style={{ padding: '4px 8px', fontSize: '13px', fontWeight: 600, color: '#fbbf24', textAlign: 'center' }}>
                            {poi.name}
                        </div>
                    </Popup>
                </Marker>
            ))}
        </>
    );
}

function MapCursorManager({ activeTool }: { activeTool: string }) {
    const map = useMap();
    React.useEffect(() => {
        const container = map.getContainer();
        container.style.cursor = getToolCursor(activeTool);
        container.dataset.activeTool = activeTool || 'default';
        clearMapHoverHint();
        return () => {
            container.style.cursor = '';
            delete container.dataset.activeTool;
            clearMapHoverHint();
        };
    }, [map, activeTool]);
    return <style>{TOOL_CURSOR_STYLESHEET}</style>;
}

function MapEvents({ setCursorPos }: { setCursorPos: (pos: [number, number] | null) => void }) {
    const { state, dispatch } = useApp();
    const activeTool = state.active_tool;
    const stages = state.stages;
    const smallRoads = state.small_roads_only;

    // Keep refs so the click callback always sees fresh data (avoids stale closure)
    const stagesRef = React.useRef(stages);
    const routesRef = React.useRef(state.routes);
    const anchorRef = React.useRef(state.anchor_stage_idx);
    React.useEffect(() => { stagesRef.current = stages; }, [stages]);
    React.useEffect(() => { routesRef.current = state.routes; }, [state.routes]);
    React.useEffect(() => { anchorRef.current = state.anchor_stage_idx; }, [state.anchor_stage_idx]);

    useMapEvents({
        mousemove(e) {
            // If we are dragging a marker, don't update cursor preview to avoid re-renders
            if ((window as any).__markerDragging) {
                if (setCursorPos) setCursorPos(null);
                return;
            }
            if ((activeTool === 'route' || activeTool === 'route_direct') && stages.length > 0) {
                setCursorPos([e.latlng.lat, e.latlng.lng]);
            } else {
                setCursorPos(null);
            }
        },
        mouseout() {
            setCursorPos(null);
        },
        click(e) {
            // Guard: if a stage marker was just dragged, ignore this click.
            // Leaflet can fire a residual map click at the drop position after dragend.
            if ((window as any).__markerDragging) return;

            // Clicking an existing marker (repère, étape, nœud…) must never
            // create a new stage at its exact coordinates. The marker's own
            // click handler takes care of selection/editing.
            const targetEl = e.originalEvent?.target as HTMLElement | null;

            // Exception: with a stage-placement tool, clicking a repère must
            // place the stage exactly on it. The repère lets the click bubble
            // and exposes its id, so we snap to its coordinates.
            let forcedCoords: [number, number] | null = null;
            const pointEl = targetEl?.closest?.('[data-sr-point-id]') as HTMLElement | null;
            if (pointEl) {
                if (activeTool !== 'route' && activeTool !== 'route_direct') return;
                const pointId = pointEl.getAttribute('data-sr-point-id');
                const point = (state.point_annotations || []).find(p => p.id === pointId);
                if (!point) return;
                forcedCoords = [point.coords[0], point.coords[1]];
            } else {
                const isGhostHandle = targetEl?.closest?.('.rubberband-ghost-handle');
                if (!isGhostHandle && targetEl?.closest?.('.leaflet-marker-icon, .leaflet-popup, .leaflet-control')) {
                    return;
                }
            }

            const lat = forcedCoords ? forcedCoords[0] : e.latlng.lat;
            const lon = forcedCoords ? forcedCoords[1] : e.latlng.lng;

            if (activeTool === 'route' || activeTool === 'route_direct') {
                const isDirect = activeTool === 'route_direct';

                // Check if an itinerary is currently selected and active
                const selectedId = state.selected_layer_id;
                const activeItinId = state.active_itinerary_id;
                const selectedItin = (state.itineraries || []).find(it => it.id === selectedId);

                if (!selectedItin) {
                    // No itinerary is selected (or another layer type like Draw or Area was selected).
                    // As requested: "si on dessine sur un itineraire ca doit verifier quil est actif sinon dessiner sur un autre nouvellement créé."
                    // Let the reducer pick a free name/color so we never duplicate
                    // an existing itinerary's name or color.
                    dispatch({ type: 'ADD_ITINERARY' });
                    dispatch({ type: 'ADD_STAGE', lat, lon, label: 'A' });
                    return;
                }

                // If an itinerary is selected but wasn't active yet, activate it
                let currentStages = stagesRef.current;
                let currentRoutes = routesRef.current;
                let anchorIdx = anchorRef.current;

                if (selectedId !== activeItinId) {
                    dispatch({ type: 'SET_ACTIVE_ITINERARY', id: selectedItin.id });
                    currentStages = selectedItin.stages || [];
                    currentRoutes = selectedItin.routes || [];
                    anchorIdx = (selectedItin.stages?.length || 0) - 1;
                }

                const anchorStage = anchorIdx >= 0 && anchorIdx < currentStages.length
                    ? currentStages[anchorIdx] : null;
                const nextOfAnchor = anchorIdx >= 0 && anchorIdx < currentStages.length - 1
                    ? currentStages[anchorIdx + 1] : null;

                dispatch({ type: 'ADD_STAGE', lat, lon, label: '-' });

                if (anchorStage && nextOfAnchor) {
                    // Inserting between anchorIdx and anchorIdx+1
                    if (currentRoutes[anchorIdx]) {
                        dispatch({ type: 'REMOVE_ROUTE', id: currentRoutes[anchorIdx].id });
                    }
                    dispatch({ type: 'SET_LOADING', isLoading: true, text: isDirect ? 'Ligne droite...' : 'Routage (BRouter)...' });
                    backgroundEngine.enqueue('route_leg', 0, `job-route-${Date.now()}-a`, {
                        p1: [anchorStage.coords[0], anchorStage.coords[1]],
                        p2: [lat, lon],
                        profile: isDirect ? 'direct' : 'pedestrian',
                        small_roads: smallRoads,
                        insertIdx: anchorIdx
                    });
                    backgroundEngine.enqueue('route_leg', 0, `job-route-${Date.now()}-b`, {
                        p1: [lat, lon],
                        p2: [nextOfAnchor.coords[0], nextOfAnchor.coords[1]],
                        profile: isDirect ? 'direct' : 'pedestrian',
                        small_roads: smallRoads,
                        insertIdx: anchorIdx + 1
                    });
                } else if (currentStages.length > 0) {
                    // Appending at end
                    const lastStage = anchorStage || currentStages[currentStages.length - 1];
                    const jobId = `job-route-${Date.now()}`;
                    dispatch({ type: 'SET_LOADING', isLoading: true, text: isDirect ? 'Ligne droite...' : 'Routage (BRouter)...' });
                    backgroundEngine.enqueue('route_leg', 0, jobId, {
                        p1: [lastStage.coords[0], lastStage.coords[1]],
                        p2: [lat, lon],
                        profile: isDirect ? 'direct' : 'pedestrian',
                        small_roads: smallRoads,
                        insertIdx: currentStages.length - 1
                    });
                }
            } else if (activeTool === 'node') {
                const map = mapRef.current;
                if (map) {
                    const clickPt = map.latLngToContainerPoint([lat, lon]);
                    const allCoords: [number, number][] = [];
                    (state.routes || []).forEach(r => {
                        if (!r) return;
                        const coords = r.geojson?.geometry?.coordinates || r.geojson?.coordinates || [];
                        coords.forEach((c: any) => allCoords.push([c[1], c[0]]));
                    });

                    let minPixelDist = Infinity;
                    let closestCoordIdx = -1;

                    for (let i = 0; i < allCoords.length - 1; i++) {
                        const a = map.latLngToContainerPoint(allCoords[i]);
                        const b = map.latLngToContainerPoint(allCoords[i + 1]);
                        const l2 = Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2);
                        let proj: { x: number; y: number } = { x: a.x, y: a.y };
                        if (l2 > 0) {
                            const t = Math.max(0, Math.min(1, ((clickPt.x - a.x) * (b.x - a.x) + (clickPt.y - a.y) * (b.y - a.y)) / l2));
                            proj = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
                        }
                        const dist = Math.hypot(clickPt.x - proj.x, clickPt.y - proj.y);
                        if (dist < minPixelDist) {
                            minPixelDist = dist;
                            closestCoordIdx = i;
                        }
                    }

                    if (minPixelDist < 45 && closestCoordIdx !== -1) {
                        const newForced = [...(state.polygonalization_settings?.forced_nodes || []), closestCoordIdx];
                        dispatch({ type: 'SET_POLYGONAL_SETTINGS', settings: { forced_nodes: Array.from(new Set(newForced)) } as any });
                        dispatch({ type: 'ADD_NOTIFICATION', message: 'Nœud ajouté sur le tracé.', notifType: 'info' });
                    }
                }
            }
        }
    });
    return null;
}


export default function MapComponent({
    attributionSide = 'left',
    initialCenter,
    initialZoom = 13,
    lockViewport = false,
    basemapId,
}: {
    attributionSide?: 'left' | 'right';
    initialCenter?: [number, number];
    initialZoom?: number;
    lockViewport?: boolean;
    basemapId?: string;
}) {
    const { state, dispatch } = useApp();
    const { isMobile } = useViewport();
    const [cursorPos, setCursorPos] = React.useState<[number, number] | null>(null);
    const [isSatellite, setIsSatellite] = React.useState(false);
    const position: [number, number] = initialCenter || [48.8566, 2.3522];

    // Expose satellite toggle globally so FloatingSearch can call it
    useEffect(() => {
        (window as any).__mapToggleSatellite = () => setIsSatellite(prev => !prev);
        return () => { delete (window as any).__mapToggleSatellite; };
    }, []);

    const onMapDrop = (e: React.DragEvent) => {
        const moduleId = e.dataTransfer.getData('application/x-scoutraider-module') || e.dataTransfer.getData('text/plain');
        if (!moduleId) return;

        e.preventDefault();
        const map = (window as any).__leafletMap;
        if (!map) return;

        const dropPoint = map.mouseEventToContainerPoint(e.nativeEvent);
        let closestIdx = -1;
        let minPixelDist = Infinity;

        const steps = state.polygonal_steps;
        for (let i = 0; i < steps.length; i++) {
            const coords = steps[i].coords;
            if (coords.length < 2) continue;
            
            for (let j = 0; j < coords.length - 1; j++) {
                const pt1 = coords[j];
                const pt2 = coords[j+1];
                const a = map.latLngToContainerPoint([pt1[1], pt1[0]]);
                const b = map.latLngToContainerPoint([pt2[1], pt2[0]]);
                const p = dropPoint;
                
                const l2 = Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2);
                let dist = 0;
                if (l2 === 0) {
                    dist = Math.sqrt(Math.pow(p.x - a.x, 2) + Math.pow(p.y - a.y, 2));
                } else {
                    let t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2;
                    t = Math.max(0, Math.min(1, t));
                    const proj = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
                    dist = Math.sqrt(Math.pow(p.x - proj.x, 2) + Math.pow(p.y - proj.y, 2));
                }

                if (dist < minPixelDist) {
                    minPixelDist = dist;
                    closestIdx = i;
                }
            }
        }

        if (closestIdx !== -1 && minPixelDist < 50) {
            dispatch({ type: 'ASSIGN_MODULES_RANGE', startIdx: closestIdx, endIdx: closestIdx, moduleId });
        } else {
            dispatch({ type: 'ADD_NOTIFICATION', message: `Aucun tronçon suffisamment proche.`, notifType: 'warning' });
        }
    };

    return (
        <div 
            style={{ width: '100%', height: '100%', position: 'relative' }}
            onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
            }}
            onDragEnter={(e) => e.preventDefault()}
            onDrop={onMapDrop}
        >
            <MapContainer
                center={position}
                zoom={initialZoom}
                style={{ height: '100%', width: '100%' }}
                zoomControl={false}
                attributionControl={false}
                dragging={!lockViewport}
                scrollWheelZoom={!lockViewport}
                doubleClickZoom={!lockViewport}
                touchZoom={!lockViewport}
                boxZoom={!lockViewport}
                keyboard={!lockViewport}
            >
                <MapCursorManager activeTool={state.active_tool} />
                <DynamicTileLayer overrideLayerId={basemapId} />
                <CustomAttribution side={attributionSide} mobileFooter={isMobile && !lockViewport} overrideLayerId={basemapId} />
                <MapRefCapture />
                <MapResizer />
                <MapTooltipManager />
                <LayerPaneManager />
                <MapEvents setCursorPos={setCursorPos} />
                <PoiLayer />
                <InactiveItinerariesLayer />
                <AnnotationsMapLayer />
                <DrawAnnotationsLayer />
                <TextAnnotationsLayer />
                <ActiveRouteLayer />
                <RouteRubberbandLayer />
                <CursorPreviewLine cursorPos={cursorPos} />
                <InteractiveStages />
            </MapContainer>
        </div>
    );
}
