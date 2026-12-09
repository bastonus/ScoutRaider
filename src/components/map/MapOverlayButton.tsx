import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Contrast,
  Eye,
  EyeOff,
  GripVertical,
  Info,
  Layers,
  Map as MapIcon,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useUI, useMapLayers } from '../../hooks';
import {
  PROVIDERS,
  computeVisibleLayerStack,
  getMapLayer,
  type MapLayer,
  type MapOverlayStackItem,
} from '../../logic/MapConfig';

interface MapOverlayButtonProps {
  buttonStyle?: React.CSSProperties;
}

type PanelMode = 'stack' | 'add';
type AddFilter = 'all' | 'maps' | 'procedural' | 'effects' | 'base';

function LayerThumb({
  id,
  layer,
  size = 40,
}: {
  id: string;
  layer?: MapLayer;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const src = layer ? layer.preview || PROVIDERS[layer.provider]?.preview : undefined;

  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '8px',
        overflow: 'hidden',
        flexShrink: 0,
        background: 'var(--bg-dark)',
        outline: '1px solid oklch(1 0 0 / 0.1)',
        outlineOffset: '-1px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--text-dim)',
      }}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={layer?.label || id}
          loading="lazy"
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <MapIcon size={16} aria-hidden="true" />
      )}
    </div>
  );
}

function AddCardThumb({
  id,
  layer,
  selected,
  badge,
}: {
  id: string;
  layer?: MapLayer;
  selected: boolean;
  badge?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = layer ? layer.preview || PROVIDERS[layer.provider]?.preview : undefined;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '76px',
        borderRadius: '6px',
        overflow: 'hidden',
        background: 'var(--bg-dark)',
        outline: '1px solid oklch(1 0 0 / 0.1)',
        outlineOffset: '-1px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--text-dim)',
      }}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={layer?.label || id}
          loading="lazy"
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <MapIcon size={20} aria-hidden="true" />
      )}

      {selected ? (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '5px',
            right: '5px',
            width: '20px',
            height: '20px',
            borderRadius: '999px',
            background: 'var(--accent-default)',
            color: '#09100b',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 2px 6px rgba(0,0,0,0.45)',
          }}
        >
          <Check size={12} strokeWidth={2.8} />
        </span>
      ) : badge ? (
        <span
          style={{
            position: 'absolute',
            top: '5px',
            right: '5px',
            padding: '2px 6px',
            borderRadius: '6px',
            background: 'rgba(9, 14, 11, 0.82)',
            color: '#fff',
            fontSize: '9.5px',
            fontWeight: 700,
          }}
        >
          {badge}
        </span>
      ) : null}
    </div>
  );
}

export default function MapOverlayButton({ buttonStyle }: MapOverlayButtonProps) {
  const {
    activeIgnLayer,
    overlayIgnLayer,
    overlayOpacity,
    mapOverlayStack,
    mapVisualFilters,
    mapyApiKey,
    ignApiKey,
    dispatch,
  } = useUI();
  const mapLayers = useMapLayers();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<PanelMode>('stack');
  const [addFilter, setAddFilter] = useState<AddFilter>('all');
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});
  const [infoOpenMap, setInfoOpenMap] = useState<Record<string, boolean>>({});
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const isInteractingRef = useRef(false);
  const lastPointerTypeRef = useRef<string>('mouse');

  const [pos, setPos] = useState<{ top: number; left: number; width: number }>({
    top: 64,
    left: 16,
    width: 400,
  });
  const [customPos, setCustomPos] = useState<{ top: number; left: number } | null>(null);
  const dragPanelRef = useRef<{
    startX: number;
    startY: number;
    origLeft: number;
    origTop: number;
  } | null>(null);

  const baseId = activeIgnLayer || 'PLAN.IGN';
  const baseLayer = getMapLayer(baseId);
  const isSatellite = Boolean(baseLayer?.isSatellite);

  const stack = useMemo<MapOverlayStackItem[]>(() => {
    if (mapOverlayStack && mapOverlayStack.length > 0) {
      return mapOverlayStack;
    }
    if (overlayIgnLayer && overlayIgnLayer !== baseId && mapLayers[overlayIgnLayer]) {
      return [
        {
          id: `ov-${overlayIgnLayer}`,
          layerId: overlayIgnLayer,
          opacity: overlayOpacity ?? 0.45,
          visible: true,
        },
      ];
    }
    return [];
  }, [mapOverlayStack, overlayIgnLayer, overlayOpacity, baseId, mapLayers]);

  const renderedLayers = useMemo(
    () => computeVisibleLayerStack(baseId, stack, mapLayers),
    [baseId, stack, mapLayers],
  );
  const renderedKeys = useMemo(
    () => new Set(renderedLayers.map((l) => l.key)),
    [renderedLayers],
  );

  const visibleOverlaysCount = stack.filter(
    (s) => s.visible !== false && s.opacity > 0 && renderedKeys.has(s.id),
  ).length;
  const isBaseLoaded = renderedKeys.has('base');
  const baseGrayscale = (mapVisualFilters?.grayscale ?? 0) >= 0.5;
  const baseSepia = (mapVisualFilters?.sepia ?? 0) >= 0.5;

  const isHoverCapable = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openPopover = () => {
    clearCloseTimer();
    setOpen(true);
  };

  const scheduleClosePopover = () => {
    if (isInteractingRef.current || customPos !== null) return;
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      if (!isInteractingRef.current) {
        setOpen(false);
      }
    }, 220);
  };

  useEffect(() => () => clearCloseTimer(), []);

  const handleToggleSatellite = () => {
    if (isSatellite) {
      const lastPlan = localStorage.getItem('lastPlanLayerId') || 'PLAN.IGN';
      dispatch({ type: 'SET_IGN_LAYER', layer: lastPlan });
    } else {
      const lastSat = localStorage.getItem('lastSatLayerId') || 'SAT.IGN';
      dispatch({ type: 'SET_IGN_LAYER', layer: lastSat });
    }
  };

  const handleButtonClick = () => {
    if (isHoverCapable() && lastPointerTypeRef.current !== 'touch') {
      handleToggleSatellite();
      return;
    }
    setOpen((prev) => !prev);
  };

  useLayoutEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      const btn = btnRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const popW = Math.min(416, vw - 24);
      const left = Math.max(12, Math.min(rect.left, vw - popW - 12));
      const estimatedH = 520;
      const top =
        rect.bottom + 8 + estimatedH <= vh - 12
          ? rect.bottom + 8
          : Math.max(12, rect.top - estimatedH - 8);
      setPos({ top, left, width: popW });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('resize', updatePosition);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        clearCloseTimer();
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (popRef.current?.contains(target) || btnRef.current?.contains(target)) {
        return;
      }
      clearCloseTimer();
      setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('mousedown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('mousedown', onPointerDown, true);
    };
  }, [open]);

  // Drag panel header to move freely on screen
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragPanelRef.current;
      if (!drag) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      setCustomPos({
        left: Math.max(8, Math.min(vw - pos.width - 8, drag.origLeft + dx)),
        top: Math.max(8, Math.min(vh - 100, drag.origTop + dy)),
      });
    };
    const onPointerUp = () => {
      if (dragPanelRef.current) {
        dragPanelRef.current = null;
        isInteractingRef.current = false;
      }
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [pos.width]);

  const isLayerMissingKey = (id: string) => {
    const layer = mapLayers[id];
    if (!layer?.needsKey) return false;
    if (layer.provider === 'IGN') return !ignApiKey;
    if (layer.provider === 'Mapy.cz') return !mapyApiKey;
    return false;
  };

  const commitStack = (nextStack: MapOverlayStackItem[]) => {
    dispatch({ type: 'SET_MAP_OVERLAY_STACK', stack: nextStack });
  };

  const addLayerToStack = (layerId: string) => {
    const layer = mapLayers[layerId];
    const defaultOpacity = layer?.filters?.defaultOpacity ?? 0.6;
    const nextItem: MapOverlayStackItem = {
      id: `ov-${layerId}-${Date.now()}`,
      layerId,
      opacity: defaultOpacity,
      visible: true,
      grayscale: false,
    };
    commitStack([...stack, nextItem]);
    setMode('stack');
  };

  const updateStackItem = (id: string, patch: Partial<MapOverlayStackItem>) => {
    commitStack(stack.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeStackItem = (id: string) => {
    commitStack(stack.filter((item) => item.id !== id));
  };

  const reorderStackItems = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    const srcIdx = stack.findIndex((i) => i.id === sourceId);
    const dstIdx = stack.findIndex((i) => i.id === targetId);
    if (srcIdx < 0 || dstIdx < 0) return;
    const next = [...stack];
    const [moved] = next.splice(srcIdx, 1);
    next.splice(dstIdx, 0, moved);
    commitStack(next);
  };

  const layerEntries = Object.entries(mapLayers);
  const filteredAddEntries = useMemo(() => {
    return layerEntries.filter(([id, layer]) => {
      if (addFilter === 'base') return !layer.isEffect && !layer.isProcedural;
      if (id === baseId && addFilter !== 'all') return false;
      if (addFilter === 'effects') return Boolean(layer.isEffect);
      if (addFilter === 'procedural') return Boolean(layer.isProcedural);
      if (addFilter === 'maps') return !layer.isEffect && !layer.isProcedural;
      return true;
    });
  }, [layerEntries, addFilter, baseId]);

  const panelTop = customPos?.top ?? pos.top;
  const panelLeft = customPos?.left ?? pos.left;
  const buttonActive = isSatellite || open || visibleOverlaysCount > 0 || baseGrayscale || baseSepia;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onPointerDown={(e) => {
          lastPointerTypeRef.current = e.pointerType || 'mouse';
        }}
        onMouseEnter={() => {
          if (isHoverCapable()) openPopover();
        }}
        onMouseLeave={() => {
          if (isHoverCapable()) scheduleClosePopover();
        }}
        onClick={handleButtonClick}
        aria-expanded={open}
        aria-label={
          isSatellite
            ? 'Vue carte topographique (survoler pour les couches)'
            : 'Vue satellite (survoler pour les couches)'
        }
        title={
          isSatellite
            ? 'Clic : vue carte · Survol : couches & effets'
            : 'Clic : vue satellite · Survol : couches & effets'
        }
        style={{
          position: 'relative',
          width: '32px',
          height: '32px',
          border: buttonActive
            ? '1px solid var(--border-strong)'
            : '1px solid transparent',
          background: buttonActive ? 'rgba(255,255,255,0.14)' : 'transparent',
          borderRadius: '10px',
          cursor: 'pointer',
          color: buttonActive ? 'var(--text-primary)' : 'var(--text-secondary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 100ms ease',
          WebkitTapHighlightColor: 'transparent',
          ...buttonStyle,
        }}
      >
        <Layers size={17} strokeWidth={2} aria-hidden="true" />
        {(visibleOverlaysCount > 0 || baseGrayscale) && (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: '4px',
              right: '4px',
              width: '6px',
              height: '6px',
              borderRadius: '999px',
              background: 'var(--accent-default)',
              boxShadow: '0 0 0 1.5px var(--bg-elevated)',
            }}
          />
        )}
      </button>

      {open &&
        createPortal(
          <div
            ref={popRef}
            role="dialog"
            aria-label="Couches de la carte"
            onMouseEnter={() => {
              if (isHoverCapable()) openPopover();
            }}
            onMouseLeave={() => {
              if (isHoverCapable()) scheduleClosePopover();
            }}
            style={{
              position: 'fixed',
              top: `${panelTop}px`,
              left: `${panelLeft}px`,
              width: `${pos.width}px`,
              maxHeight: 'calc(100vh - 24px)',
              overflow: 'hidden',
              zIndex: 13000,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '14px',
              boxShadow:
                '0 14px 36px rgba(0, 0, 0, 0.48), 0 2px 8px rgba(0, 0, 0, 0.28)',
              display: 'flex',
              flexDirection: 'column',
              color: 'var(--text-primary)',
            }}
          >
            {/* ── DRAGGABLE HEADER ("Couches") ── */}
            <div
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                isInteractingRef.current = true;
                dragPanelRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  origLeft: panelLeft,
                  origTop: panelTop,
                };
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                padding: '10px 12px',
                borderBottom: '1px solid var(--border-subtle)',
                cursor: 'grab',
                userSelect: 'none',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Layers size={15} style={{ color: 'var(--accent-default)' }} aria-hidden="true" />
                <span style={{ fontSize: '13px', fontWeight: 700 }}>
                  Couches
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setMode((m) => (m === 'stack' ? 'add' : 'stack'))}
                  style={{
                    height: '26px',
                    padding: '0 9px',
                    borderRadius: '8px',
                    border:
                      mode === 'add'
                        ? '1px solid var(--border-strong)'
                        : '1px solid var(--border-subtle)',
                    background:
                      mode === 'add' ? 'rgba(255,255,255,0.12)' : 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  {mode === 'stack' ? (
                    <>
                      <Plus size={12} aria-hidden="true" />
                      <span>Ajouter</span>
                    </>
                  ) : (
                    <span>Voir la pile</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearCloseTimer();
                    setCustomPos(null);
                    setOpen(false);
                  }}
                  aria-label="Fermer"
                  style={{
                    width: '26px',
                    height: '26px',
                    borderRadius: '8px',
                    border: '1px solid transparent',
                    background: 'transparent',
                    color: 'var(--text-dim)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* ── STACK VIEW (Every map, procedural layer & effect is a uniform layer card) ── */}
            {mode === 'stack' && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  overflowY: 'auto',
                  overscrollBehavior: 'contain',
                  maxHeight: '460px',
                }}
              >
                {[...stack].reverse().map((item) => {
                  const layer = mapLayers[item.layerId];
                  if (!layer) return null;
                  const pct = Math.round(item.opacity * 100);
                  const isVisible = item.visible !== false;
                  const isLoaded = renderedKeys.has(item.id);
                  const isCollapsed = Boolean(collapsedMap[item.id]);
                  const showInfo = Boolean(infoOpenMap[item.id]);

                  return (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={() => setDraggedId(item.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (draggedId) reorderStackItems(draggedId, item.id);
                        setDraggedId(null);
                      }}
                      onDragEnd={() => setDraggedId(null)}
                      style={{
                        padding: '12px',
                        borderBottom: '1px solid var(--border-subtle)',
                        background:
                          draggedId === item.id ? 'rgba(255,255,255,0.05)' : 'transparent',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                        opacity: isVisible ? 1 : 0.6,
                      }}
                    >
                      {/* Top Row: Grip + Thumb + Title/Provider + Icons */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          title="Glisser pour réorganiser"
                          style={{
                            color: 'var(--text-dim)',
                            cursor: 'grab',
                            display: 'inline-flex',
                            flexShrink: 0,
                          }}
                        >
                          <GripVertical size={15} />
                        </span>

                        <LayerThumb id={item.layerId} layer={layer} size={40} />

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: '13px',
                              fontWeight: 700,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {layer.label || item.layerId}
                          </div>
                          <div
                            style={{
                              fontSize: '10.5px',
                              color: 'var(--text-dim)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {layer.category}
                            {!isLoaded ? ' · Non chargée (optimisée)' : ''}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
                          <button
                            type="button"
                            onClick={() => removeStackItem(item.id)}
                            title="Supprimer cette couche"
                            aria-label="Supprimer cette couche"
                            style={{
                              width: '26px',
                              height: '26px',
                              borderRadius: '6px',
                              border: 'none',
                              background: 'transparent',
                              color: 'var(--text-secondary)',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateStackItem(item.id, { visible: !isVisible })}
                            title={isVisible ? 'Masquer' : 'Afficher'}
                            aria-label={isVisible ? 'Masquer' : 'Afficher'}
                            style={{
                              width: '26px',
                              height: '26px',
                              borderRadius: '6px',
                              border: 'none',
                              background: 'transparent',
                              color: isVisible ? 'var(--text-primary)' : 'var(--text-dim)',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {isVisible ? <Eye size={14} /> : <EyeOff size={14} />}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedMap((p) => ({ ...p, [item.id]: !isCollapsed }))
                            }
                            title={isCollapsed ? 'Déplier' : 'Replier'}
                            aria-label={isCollapsed ? 'Déplier' : 'Replier'}
                            style={{
                              width: '26px',
                              height: '26px',
                              borderRadius: '6px',
                              border: 'none',
                              background: 'transparent',
                              color: 'var(--text-dim)',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                          </button>
                        </div>
                      </div>

                      {!isCollapsed && (
                        <>
                          {/* Smooth Opacity Slider */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={1}
                              value={pct}
                              aria-label={`Opacité de ${layer.label || item.layerId}`}
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                isInteractingRef.current = true;
                              }}
                              onPointerUp={() => {
                                isInteractingRef.current = false;
                              }}
                              onInput={(e) =>
                                updateStackItem(item.id, {
                                  opacity: Number((e.target as HTMLInputElement).value) / 100,
                                })
                              }
                              onChange={(e) =>
                                updateStackItem(item.id, {
                                  opacity: Number(e.target.value) / 100,
                                })
                              }
                              style={{
                                flex: 1,
                                accentColor: 'var(--accent-default)',
                                cursor: 'pointer',
                              }}
                            />
                            <span
                              style={{
                                minWidth: '36px',
                                textAlign: 'right',
                                fontSize: '12px',
                                fontWeight: 600,
                                fontVariantNumeric: 'tabular-nums',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              {pct}%
                            </span>
                          </div>

                          {/* Quick actions row */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              onClick={() =>
                                setInfoOpenMap((p) => ({ ...p, [item.id]: !showInfo }))
                              }
                              style={{
                                border: 'none',
                                background: 'transparent',
                                padding: 0,
                                color: showInfo ? 'var(--text-primary)' : 'var(--text-secondary)',
                                fontSize: '11.5px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                              }}
                            >
                              <Info size={13} aria-hidden="true" />
                              <span>Infos</span>
                            </button>

                            {!layer.isEffect && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateStackItem(item.id, { grayscale: !item.grayscale })
                                  }
                                  style={{
                                    border: 'none',
                                    background: 'transparent',
                                    padding: 0,
                                    color: item.grayscale
                                      ? 'var(--accent-default)'
                                      : 'var(--text-secondary)',
                                    fontSize: '11.5px',
                                    fontWeight: item.grayscale ? 700 : 600,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                  }}
                                >
                                  <Contrast size={13} aria-hidden="true" />
                                  <span>Noir et blanc</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateStackItem(item.id, { sepia: !item.sepia })
                                  }
                                  style={{
                                    border: 'none',
                                    background: 'transparent',
                                    padding: 0,
                                    color: item.sepia
                                      ? 'var(--accent-default)'
                                      : 'var(--text-secondary)',
                                    fontSize: '11.5px',
                                    fontWeight: item.sepia ? 700 : 600,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                  }}
                                >
                                  <span>Sépia</span>
                                </button>
                              </>
                            )}
                          </div>

                          {showInfo && (
                            <div
                              style={{
                                padding: '6px 8px',
                                borderRadius: '8px',
                                background: 'var(--bg-dark)',
                                fontSize: '10.5px',
                                color: 'var(--text-dim)',
                                lineHeight: 1.4,
                              }}
                            >
                              {layer.attribution} · Zoom max {layer.maxZoom}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}

                {/* ── BASE LAYER CARD (Bottom of stack) ── */}
                <div
                  style={{
                    padding: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    background: 'rgba(0,0,0,0.14)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <LayerThumb id={baseId} layer={baseLayer} size={40} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '13px',
                          fontWeight: 700,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {baseLayer.label || baseId}
                      </div>
                      <div style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>
                        Fond de base · {isBaseLoaded ? 'Chargé' : 'Optimisé (non chargé)'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAddFilter('base');
                        setMode('add');
                      }}
                      style={{
                        padding: '5px 9px',
                        borderRadius: '7px',
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      Changer
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: 'SET_MAP_VISUAL_FILTERS',
                          filters: { grayscale: baseGrayscale ? 0 : 1 },
                        })
                      }
                      style={{
                        border: 'none',
                        background: 'transparent',
                        padding: 0,
                        color: baseGrayscale ? 'var(--accent-default)' : 'var(--text-secondary)',
                        fontSize: '11.5px',
                        fontWeight: baseGrayscale ? 700 : 600,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                    >
                      <Contrast size={13} aria-hidden="true" />
                      <span>Noir et blanc</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: 'SET_MAP_VISUAL_FILTERS',
                          filters: { sepia: baseSepia ? 0 : 1 },
                        })
                      }
                      style={{
                        border: 'none',
                        background: 'transparent',
                        padding: 0,
                        color: baseSepia ? 'var(--accent-default)' : 'var(--text-secondary)',
                        fontSize: '11.5px',
                        fontWeight: baseSepia ? 700 : 600,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                    >
                      <span>Sépia</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── ADD VIEW (2-column grid with large previews for Maps, Procedural layers & Effects) ── */}
            {mode === 'add' && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  padding: '10px',
                  maxHeight: '460px',
                  overflow: 'hidden',
                }}
              >
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                  {(
                    [
                      { id: 'all', label: 'Tout' },
                      { id: 'maps', label: 'Cartes' },
                      { id: 'procedural', label: 'Calques' },
                      { id: 'effects', label: 'Effets' },
                      { id: 'base', label: 'Fond de base' },
                    ] as Array<{ id: AddFilter; label: string }>
                  ).map((f) => {
                    const active = addFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setAddFilter(f.id)}
                        style={{
                          flex: 1,
                          minWidth: '64px',
                          height: '26px',
                          borderRadius: '7px',
                          border: active
                            ? '1px solid var(--border-strong)'
                            : '1px solid var(--border-subtle)',
                          background: active ? 'rgba(255,255,255,0.12)' : 'var(--bg-surface)',
                          color: active ? 'var(--text-primary)' : 'var(--text-dim)',
                          fontSize: '11px',
                          fontWeight: active ? 700 : 600,
                          cursor: 'pointer',
                        }}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: '8px',
                    overflowY: 'auto',
                    overscrollBehavior: 'contain',
                    paddingRight: '2px',
                  }}
                >
                  {filteredAddEntries.map(([id, layer]) => {
                    const missingKey = isLayerMissingKey(id);
                    const isBaseTab = addFilter === 'base';
                    const isSelectedBase = isBaseTab && id === baseId;
                    const countInStack = stack.filter((s) => s.layerId === id).length;
                    const isActiveEffect = Boolean(layer.isEffect && countInStack > 0);

                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={missingKey}
                        onClick={() => {
                          if (isBaseTab) {
                            dispatch({ type: 'SET_IGN_LAYER', layer: id });
                            setMode('stack');
                          } else if (layer.isEffect && countInStack > 0) {
                            commitStack(stack.filter((s) => s.layerId !== id));
                          } else {
                            addLayerToStack(id);
                          }
                        }}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px',
                          width: '100%',
                          padding: '6px',
                          borderRadius: '10px',
                          border:
                            isSelectedBase || isActiveEffect
                              ? '1px solid var(--border-strong)'
                              : '1px solid var(--border-subtle)',
                          background:
                            isSelectedBase || isActiveEffect
                              ? 'rgba(255,255,255,0.09)'
                              : 'var(--bg-surface)',
                          color: missingKey ? 'var(--text-dim)' : 'var(--text-primary)',
                          opacity: missingKey ? 0.55 : 1,
                          cursor: missingKey ? 'not-allowed' : 'pointer',
                          textAlign: 'left',
                          WebkitTapHighlightColor: 'transparent',
                        }}
                      >
                        <AddCardThumb
                          id={id}
                          layer={layer}
                          selected={isSelectedBase || isActiveEffect}
                          badge={
                            !isBaseTab && !isActiveEffect
                              ? countInStack > 0
                                ? `×${countInStack}`
                                : '+ Ajouter'
                              : undefined
                          }
                        />
                        <div style={{ width: '100%', minWidth: 0, padding: '0 2px' }}>
                          <div
                            style={{
                              fontSize: '11.5px',
                              fontWeight: 700,
                              lineHeight: 1.25,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {layer.label || id}
                          </div>
                          <div
                            style={{
                              fontSize: '10px',
                              color: 'var(--text-dim)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {layer.category}
                            {missingKey ? ' · Clé requise' : ''}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
