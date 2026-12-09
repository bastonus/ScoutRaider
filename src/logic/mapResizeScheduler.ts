import type L from 'leaflet';

/**
 * Observe le redimensionnement d'une carte Leaflet sans jamais bloquer le thread principal :
 * - Les dimensions CSS du conteneur changent instantanément.
 * - `map.invalidateSize({ animate: false, pan: false })` est différé (trailing debounce + rAF)
 *   pour éviter de recalculer tuiles, calques et effets à chaque pixel du redimensionnement.
 */
export function observeMapResizeNonBlocking(
  map: L.Map,
  debounceMs = 90,
): () => void {
  const container = map.getContainer();
  if (!container || typeof ResizeObserver === 'undefined') {
    return () => {};
  }

  let timer: ReturnType<typeof setTimeout> | null = null;
  let rafId: number | null = null;
  let disposed = false;

  const flushInvalidate = () => {
    if (disposed) return;
    rafId = requestAnimationFrame(() => {
      if (disposed) return;
      delete container.dataset.resizing;
      map.invalidateSize({ animate: false, pan: false, debounceMoveend: true });
    });
  };

  const ro = new ResizeObserver(() => {
    if (disposed) return;
    container.dataset.resizing = 'true';
    if (timer) clearTimeout(timer);
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    timer = setTimeout(flushInvalidate, debounceMs);
  });

  ro.observe(container);

  return () => {
    disposed = true;
    ro.disconnect();
    if (timer) clearTimeout(timer);
    if (rafId !== null) cancelAnimationFrame(rafId);
    delete container.dataset.resizing;
  };
}

/**
 * Planifie une tâche de rendu lourde de manière asynchrone et non bloquante
 * (requestIdleCallback si disponible, sinon setTimeout(0) après rAF),
 * afin que plusieurs calques/effets se rendent séparément et en parallèle sans figer l'UI.
 */
export function scheduleDeferredEffectRender(
  task: () => void,
  delayMs = 0,
): () => void {
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let rafId: number | null = null;
  let idleId: number | null = null;

  const run = () => {
    if (cancelled) return;
    rafId = requestAnimationFrame(() => {
      if (cancelled) return;
      const win = window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (typeof win.requestIdleCallback === 'function') {
        idleId = win.requestIdleCallback(
          () => {
            if (!cancelled) task();
          },
          { timeout: 120 },
        );
      } else {
        timer = setTimeout(() => {
          if (!cancelled) task();
        }, 0);
      }
    });
  };

  if (delayMs > 0) {
    timer = setTimeout(run, delayMs);
  } else {
    run();
  }

  return () => {
    cancelled = true;
    if (timer) clearTimeout(timer);
    if (rafId !== null) cancelAnimationFrame(rafId);
    const win = window as unknown as { cancelIdleCallback?: (id: number) => void };
    if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
      win.cancelIdleCallback(idleId);
    }
  };
}
