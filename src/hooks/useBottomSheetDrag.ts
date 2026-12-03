import { useCallback, useRef, useState } from 'react';

/**
 * useBottomSheetDrag — glisser vers le bas pour fermer un panneau remontant.
 *
 * Renvoie :
 * - `handleProps` à étaler sur la poignée ;
 * - `sheetStyle` à fusionner sur le panneau pour le suivre pendant le geste.
 *
 * Un tap simple reste géré par le `onClick` existant de la poignée. Un glissement
 * supérieur au seuil ferme le panneau ; un petit glissement le laisse se remettre
 * en place.
 */
export function useBottomSheetDrag(onDismiss: () => void, dismissThreshold = 90) {
  const [dragY, setDragY] = useState(0);
  const dragYRef = useRef(0);
  const startYRef = useRef(0);
  const draggingRef = useRef(false);
  const [dragging, setDragging] = useState(false);

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    draggingRef.current = true;
    startYRef.current = e.clientY;
    dragYRef.current = 0;
    setDragY(0);
    setDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (!draggingRef.current) return;
    const next = Math.max(0, e.clientY - startYRef.current);
    dragYRef.current = next;
    setDragY(next);
  }, []);

  const finishDrag = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const moved = dragYRef.current;
    dragYRef.current = 0;
    setDragY(0);
    if (moved > dismissThreshold) onDismiss();
  }, [dismissThreshold, onDismiss]);

  return {
    handleProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag,
    },
    sheetStyle: {
      transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
      transition: dragging ? 'none' : 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
    },
    dragY,
    dragging,
  };
}
