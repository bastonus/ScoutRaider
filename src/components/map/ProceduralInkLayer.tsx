import { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import { useApp } from '../../AppContext';
import {
  PROCEDURAL_AREA_CAPS,
  computeBBoxAreaKm2,
  drawProceduralInk,
  generateForestData,
  generateReliefData,
  generateWaterData,
  type InkBBox,
  type ProceduralInkData,
  type ProceduralInkType,
} from '../../logic/ScoutMapInkEngine';
import { scheduleDeferredEffectRender } from '../../logic/mapResizeScheduler';

interface ProceduralInkLayerProps {
  type: ProceduralInkType;
  opacity: number;
  zIndex: number;
}

const DATA_CACHE = new Map<string, ProceduralInkData>();

export default function ProceduralInkLayer({
  type,
  opacity,
  zIndex,
}: ProceduralInkLayerProps) {
  const map = useMap();
  const { dispatch } = useApp();
  const dataRef = useRef<ProceduralInkData | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastFetchedKeyRef = useRef<string>('');
  const pad = 0.25;

  useEffect(() => {
    const paneName = `procedural-ink-${type}`;
    const pane = map.getPane(paneName) || map.createPane(paneName);
    pane.style.zIndex = String(zIndex);
    pane.style.pointerEvents = 'none';

    const canvas = L.DomUtil.create('canvas', 'sr-procedural-ink-canvas', pane);
    canvas.style.position = 'absolute';
    canvas.style.pointerEvents = 'none';
    canvasRef.current = canvas;

    const redraw = () => {
      const cv = canvasRef.current;
      const data = dataRef.current;
      if (!cv) return;
      const sz = map.getSize();
      const w = Math.round(sz.x * (1 + 2 * pad));
      const h = Math.round(sz.y * (1 + 2 * pad));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      L.DomUtil.setPosition(cv, map.containerPointToLayerPoint([-sz.x * pad, -sz.y * pad]));
      cv.width = w * dpr;
      cv.height = h * dpr;
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
      cv.style.opacity = String(opacity);
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (data && opacity > 0) {
        drawProceduralInk(ctx, map, type, data, w, h, pad);
      }
    };

    const fetchAndDraw = async () => {
      const b = map.getBounds();
      const bbox: InkBBox = {
        s: b.getSouth(),
        w: b.getWest(),
        n: b.getNorth(),
        e: b.getEast(),
      };
      const area = computeBBoxAreaKm2(bbox);
      if (area.a > PROCEDURAL_AREA_CAPS[type]) {
        dataRef.current = null;
        redraw();
        dispatch({
          type: 'ADD_NOTIFICATION',
          message: `Calque ${type} : zone trop grande (${Math.round(area.a)} km² > ${PROCEDURAL_AREA_CAPS[type]} km²). Zoomez pour l'afficher.`,
          notifType: 'info',
        });
        return;
      }

      const key = `${type}:${bbox.s.toFixed(3)}:${bbox.w.toFixed(3)}:${bbox.n.toFixed(3)}:${bbox.e.toFixed(3)}`;
      if (lastFetchedKeyRef.current === key && dataRef.current) {
        redraw();
        return;
      }

      const cached = DATA_CACHE.get(key);
      if (cached) {
        lastFetchedKeyRef.current = key;
        dataRef.current = cached;
        redraw();
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        let result: ProceduralInkData;
        if (type === 'relief') {
          result = await generateReliefData(bbox, 10000, controller.signal);
        } else if (type === 'forest') {
          result = await generateForestData(bbox, 10000, controller.signal);
        } else {
          result = await generateWaterData(bbox, 10000, controller.signal);
        }
        if (controller.signal.aborted) return;
        DATA_CACHE.set(key, result);
        lastFetchedKeyRef.current = key;
        dataRef.current = result;
        redraw();
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : 'Impossible de préparer le calque.';
        dispatch({
          type: 'ADD_NOTIFICATION',
          message: `Calque ${type} : ${msg}`,
          notifType: 'info',
        });
      }
    };

    let cancelScheduledDraw: (() => void) | null = null;
    const scheduleFetchAndDraw = (delayMs = 0) => {
      cancelScheduledDraw?.();
      cancelScheduledDraw = scheduleDeferredEffectRender(() => {
        void fetchAndDraw();
      }, delayMs);
    };

    const onMoveOrZoom = () => scheduleFetchAndDraw(0);
    const onResize = () => scheduleFetchAndDraw(60);

    const onZoomStart = () => {
      if (canvasRef.current) canvasRef.current.style.opacity = '0';
    };

    map.on('moveend zoomend', onMoveOrZoom);
    map.on('resize', onResize);
    map.on('zoomstart', onZoomStart);
    scheduleFetchAndDraw(0);

    return () => {
      cancelScheduledDraw?.();
      abortRef.current?.abort();
      map.off('moveend zoomend', onMoveOrZoom);
      map.off('resize', onResize);
      map.off('zoomstart', onZoomStart);
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      canvasRef.current = null;
    };
  }, [map, type, zIndex, dispatch]);

  useEffect(() => {
    if (canvasRef.current) {
      canvasRef.current.style.opacity = String(opacity);
    }
  }, [opacity]);

  return null;
}
