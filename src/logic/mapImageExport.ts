import { triggerBlobDownload } from './codeExport';
import { parseTileUrl } from './PageExportEngine';

async function loadImageForCanvas(src: string): Promise<{ img: HTMLImageElement; revoke?: () => void } | null> {
  if (!src) return null;
  if (src.startsWith('data:') || src.startsWith('blob:')) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ img });
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  try {
    const resp = await fetch(src, { mode: 'cors' });
    if (resp.ok) {
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      return await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ img, revoke: () => URL.revokeObjectURL(url) });
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(null);
        };
        img.src = url;
      });
    }
  } catch {
    // Fall through to anonymous Image load
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve({ img });
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function rasterizeSvg(svgEl: SVGSVGElement, width: number, height: number): Promise<HTMLImageElement | null> {
  if (width <= 0 || height <= 0) return null;
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  if (!clone.getAttribute('xmlns')) {
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  const serialized = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

function getEffectiveLayerStyle(el: HTMLElement): { opacity: number; filter: string } {
  let opacity = 1;
  const filters: string[] = [];
  let cur: HTMLElement | null = el;
  while (cur && !cur.classList.contains('leaflet-container')) {
    const style = window.getComputedStyle(cur);
    const op = parseFloat(style.opacity);
    if (Number.isFinite(op)) opacity *= op;
    if (style.filter && style.filter !== 'none') {
      filters.push(style.filter);
    }
    cur = cur.parentElement;
  }
  return {
    opacity: Math.max(0, Math.min(1, opacity)),
    filter: filters.length > 0 ? filters.join(' ') : 'none',
  };
}

/**
 * Capture un bloc carte Leaflet en haute résolution (qualité PDF : sous-tuiles Z+2
 * quand disponibles + suréchantillonnage 3×) et retourne `{ dataUrl, width, height }`.
 */
export async function captureMapElementDataUrl(
  containerEl: HTMLElement,
): Promise<{ dataUrl: string; width: number; height: number }> {
  const rect = containerEl.getBoundingClientRect();
  const width = Math.max(1, Math.round(rect.width));
  const height = Math.max(1, Math.round(rect.height));
  const dpr = 3;

  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const tiles = Array.from(containerEl.querySelectorAll<HTMLImageElement>('img.leaflet-tile')).filter(
    (img) => img.complete && img.naturalWidth > 0 && img.style.display !== 'none',
  );

  // Même logique que l'export PDF : Z+2 pour obtenir 4× plus de détail sans changer l'échelle
  const boost = tiles.length > 40 ? 1 : 2;
  const hostMaxZoomAttr = containerEl.closest<HTMLElement>('[data-map-max-zoom]')?.getAttribute('data-map-max-zoom')
    || containerEl.getAttribute('data-map-max-zoom');
  const maxZoom = Number(hostMaxZoomAttr) || 19;

  for (const tile of tiles) {
    const tRect = tile.getBoundingClientRect();
    if (tRect.width <= 0 || tRect.height <= 0) continue;
    const { opacity, filter } = getEffectiveLayerStyle(tile);
    if (opacity <= 0.005) continue;

    const src = tile.currentSrc || tile.src;
    const parsed = parseTileUrl(src);
    const targetZ = parsed ? Math.min(maxZoom, parsed.z + boost) : 0;
    const factor = parsed ? Math.pow(2, targetZ - parsed.z) : 1;

    let drewSubtiles = false;
    if (parsed && factor > 1) {
      const subJobs: Array<{ row: number; col: number; url: string }> = [];
      for (let row = 0; row < factor; row++) {
        for (let col = 0; col < factor; col++) {
          subJobs.push({
            row,
            col,
            url: parsed.rewrite(targetZ, parsed.x * factor + col, parsed.y * factor + row),
          });
        }
      }
      const subLoaded = await Promise.all(
        subJobs.map(async (j) => ({ ...j, loaded: await loadImageForCanvas(j.url) })),
      );
      if (subLoaded.every((s) => s.loaded !== null)) {
        const subW = tRect.width / factor;
        const subH = tRect.height / factor;
        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.filter = filter;
        for (const s of subLoaded) {
          if (!s.loaded) continue;
          ctx.drawImage(
            s.loaded.img,
            tRect.left - rect.left + s.col * subW,
            tRect.top - rect.top + s.row * subH,
            subW,
            subH,
          );
          s.loaded.revoke?.();
        }
        ctx.restore();
        drewSubtiles = true;
      } else {
        for (const s of subLoaded) s.loaded?.revoke?.();
      }
    }

    if (!drewSubtiles) {
      const loaded = await loadImageForCanvas(src);
      if (!loaded) continue;
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.filter = filter;
      ctx.drawImage(
        loaded.img,
        tRect.left - rect.left,
        tRect.top - rect.top,
        tRect.width,
        tRect.height,
      );
      ctx.restore();
      loaded.revoke?.();
    }
  }

  // Eventuels <canvas> internes (calques à la plume, effets)
  const innerCanvases = Array.from(containerEl.querySelectorAll<HTMLCanvasElement>('canvas'));
  for (const c of innerCanvases) {
    if (c.width <= 0 || c.height <= 0) continue;
    const cRect = c.getBoundingClientRect();
    const { opacity, filter } = getEffectiveLayerStyle(c);
    try {
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.filter = filter;
      ctx.drawImage(c, cRect.left - rect.left, cRect.top - rect.top, cRect.width, cRect.height);
      ctx.restore();
    } catch {
      // Ignore tainted inner canvas
    }
  }

  // Calques vectoriels SVG (tracés, polygones, marqueurs SVG)
  const svgs = Array.from(containerEl.querySelectorAll<SVGSVGElement>('.leaflet-pane svg'));
  for (const svg of svgs) {
    const sRect = svg.getBoundingClientRect();
    if (sRect.width <= 0 || sRect.height <= 0) continue;
    const img = await rasterizeSvg(svg, sRect.width, sRect.height);
    if (!img) continue;
    const { opacity } = getEffectiveLayerStyle(svg as unknown as HTMLElement);
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.drawImage(img, sRect.left - rect.left, sRect.top - rect.top, sRect.width, sRect.height);
    ctx.restore();
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width,
    height,
  };
}

export async function exportMapElementToPng(containerEl: HTMLElement, filename: string): Promise<void> {
  const { dataUrl } = await captureMapElementDataUrl(containerEl);
  const resp = await fetch(dataUrl);
  const blob = await resp.blob();
  const safeName = filename.toLowerCase().endsWith('.png') ? filename : `${filename}.png`;
  triggerBlobDownload(blob, safeName);
}
