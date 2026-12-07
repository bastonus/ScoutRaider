/**
 * MapExportUtils.ts — Utilitaires pour générer des SVG de cartes autonomes
 * avec tuiles intégrées en base64 (pour export PDF backend sans clés API).
 */

// ─── Constantes EPSG:3857 ─────────────────────────────────────────────────────
const SCALE_CONSTANT = 591657550.5;
const TILE_SIZE = 256;

/**
 * Projette une coordonnée (lat, lng) en pixels monde Web Mercator (EPSG:3857).
 */
export function latLngToWorldPixel(lat: number, lng: number, zoom: number): { x: number; y: number } {
    const latRad = (lat * Math.PI) / 180;
    const n = Math.pow(2, zoom);
    const x = ((lng + 180) / 360) * n * TILE_SIZE;
    const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n * TILE_SIZE;
    return { x, y };
}

/**
 * Calcule le zoom Leaflet pour une échelle dénominateur donnée.
 */
export function calculateZoomForScale(scaleDenominator: number, lat: number): number {
    const latRad = (lat * Math.PI) / 180;
    const cosLat = Math.cos(latRad);
    const z = Math.log2((SCALE_CONSTANT * cosLat) / scaleDenominator);
    return Math.round(z * 4) / 4;
}

import { getMapLayer, type MapLayer } from './MapConfig';

/**
 * Construit une requête GetMap WMS 256×256 pour une tuile XYZ donnée.
 * La projection utilisée est EPSG:3857 (Web Mercator), comme Leaflet.
 */
function buildWmsTileUrl(layer: MapLayer, z: number, x: number, y: number): string {
    const R = 6378137;
    const n = Math.pow(2, z);
    const minX = -R * Math.PI + (2 * R * Math.PI * x) / n;
    const maxX = -R * Math.PI + (2 * R * Math.PI * (x + 1)) / n;
    const maxY = R * Math.PI - (2 * R * Math.PI * y) / n;
    const minY = R * Math.PI - (2 * R * Math.PI * (y + 1)) / n;

    const base = typeof window !== 'undefined' ? window.location.href : 'http://localhost/';
    const url = new URL(layer.url, base);
    const version = layer.wmsVersion === '1.1.1' ? '1.1.1' : '1.3.0';

    url.searchParams.set('SERVICE', 'WMS');
    url.searchParams.set('VERSION', version);
    url.searchParams.set('REQUEST', 'GetMap');
    url.searchParams.set('LAYERS', layer.wmsLayer || '');
    if (!url.searchParams.has('STYLES')) url.searchParams.set('STYLES', '');
    url.searchParams.set(version === '1.1.1' ? 'SRS' : 'CRS', 'EPSG:3857');
    url.searchParams.set('BBOX', `${minX},${minY},${maxX},${maxY}`);
    url.searchParams.set('WIDTH', '256');
    url.searchParams.set('HEIGHT', '256');
    url.searchParams.set('FORMAT', layer.wmsFormat || 'image/png');
    url.searchParams.set('TRANSPARENT', layer.wmsTransparent ? 'TRUE' : 'FALSE');

    return url.toString();
}

/**
 * Génère les URLs des tuiles pour une couche donnée (intégrée ou personnalisée).
 */
export function getTileUrl(layerId: string, z: number, x: number, y: number, apiKeys: { ign?: string; mapy?: string } = {}): string {
    const layer = getMapLayer(layerId);

    if (layer.type === 'wms') {
        return buildWmsTileUrl(layer, z, x, y);
    }

    let url = layer.url;
    if (layer.needsKey) {
        const key = layerId.startsWith('MAPY_') ? apiKeys.mapy : apiKeys.ign;
        url = url.replace('{key}', key || '');
    }
    // Remplacer {s} pour OSM (subdomains)
    url = url.replace('{s}', 'a');
    return url
        .replace('{z}', z.toString())
        .replace('{x}', x.toString())
        .replace('{y}', y.toString());
}

/**
 * Génère un SVG de carte statique avec tuiles (URLs externes).
 * Les tuiles devront être intégrées en base64 via inlineMapTiles().
 */
function escapeMapLabel(value: string): string {
    return value.replace(/[<>&"']/g, (char) =>
        char === '<' ? '&lt;'
            : char === '>' ? '&gt;'
                : char === '&' ? '&amp;'
                    : char === '"' ? '&quot;'
                        : '&apos;',
    );
}

export function generateStaticMapSvg(params: {
    latLngs: [number, number][];
    center: [number, number];
    zoom: number;
    width: number;
    height: number;
    layerId?: string;
    showRoute?: boolean;
    showEndpoints?: boolean;
    showStart?: boolean;
    showEnd?: boolean;
    showAnnotations?: boolean;
    showPointAnnotations?: boolean;
    showAreaAnnotations?: boolean;
    routeColor?: string;
    routeWeight?: number;
    routeOpacity?: number;
    routeDash?: 'solid' | 'dashed' | 'dotted';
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
    pointAnnotations?: any[];
    areaAnnotations?: any[];
    apiKeys?: { ign?: string; mapy?: string };
}): { svg: string; formattedScale: string; tileUrls: string[] } {
    const {
        latLngs, center, zoom, width, height, layerId,
        showRoute, showEndpoints, showStart, showEnd, showAnnotations,
        showPointAnnotations, showAreaAnnotations,
        routeColor = '#6EC97E', routeWeight = 4.5, routeOpacity = 0.95, routeDash = 'solid',
        startColor = '#22c55e', endColor = '#ef4444', startIcon, endIcon, flagStrokeWidth = 2,
        startLabel = 'Départ', endLabel = 'Arrivée', showLabels = true,
        labelColor = '#0f172a', labelBackground = '#ffffff', labelBackgroundOpacity = 0.92,
        labelFontSize = 11, labelRadius = 6,
        pointAnnotations, areaAnnotations, apiKeys = {},
    } = params;

    const W = Math.round(width);
    const H = Math.round(height);

    // zProj : zoom fractionnaire pour projections précises
    // zTile : entier strict pour URLs WMTS/OSM, borné au zoom natif de la couche
    const layer = getMapLayer(layerId || 'PLAN.IGN');
    const zProj = Math.min(18, Math.max(8, zoom));
    const zTile = Math.min(layer.maxZoom, Math.max(8, Math.round(zoom)));
    const scaleRatio = Math.pow(2, zProj - zTile);

    // Pixel monde du centre
    const cPx = latLngToWorldPixel(center[0], center[1], zProj);
    const originX = cPx.x - W / 2;
    const originY = cPx.y - H / 2;

    // Calcul tuiles requises (au zoom entier pour indices)
    const cPxTile = latLngToWorldPixel(center[0], center[1], zTile);
    const minTx = Math.floor((cPxTile.x - (W / 2) / scaleRatio) / TILE_SIZE);
    const maxTx = Math.floor((cPxTile.x + (W / 2) / scaleRatio) / TILE_SIZE);
    const minTy = Math.floor((cPxTile.y - (H / 2) / scaleRatio) / TILE_SIZE);
    const maxTy = Math.floor((cPxTile.y + (H / 2) / scaleRatio) / TILE_SIZE);

    let tilesSvg = '';
    const tileUrls: string[] = [];

    for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
            const px = Math.round(tx * TILE_SIZE * scaleRatio - originX);
            const py = Math.round(ty * TILE_SIZE * scaleRatio - originY);
            const nextPx = Math.round((tx + 1) * TILE_SIZE * scaleRatio - originX);
            const nextPy = Math.round((ty + 1) * TILE_SIZE * scaleRatio - originY);
            const tileW = nextPx - px + 1;
            const tileH = nextPy - py + 1;
            const url = getTileUrl(layerId || 'PLAN.IGN', zTile, tx, ty, apiKeys);
            tileUrls.push(url);
            tilesSvg += `    <image href="${url}" xlink:href="${url}" x="${px}" y="${py}" width="${tileW}" height="${tileH}" preserveAspectRatio="none" />\n`;
        }
    }

    // Tracé de la route
    let routeSvg = '';
    if (showRoute === true && latLngs.length >= 2) {
        const pts = latLngs.map(p => {
            const pos = latLngToWorldPixel(p[0], p[1], zProj);
            return `${Math.round(pos.x - originX)},${Math.round(pos.y - originY)}`;
        }).join(' ');
        const dashArray =
            routeDash === 'dashed' ? ' stroke-dasharray="8 6"' :
            routeDash === 'dotted' ? ' stroke-dasharray="1 6" stroke-linecap="round"' : '';
        routeSvg = `    <polyline points="${pts}" fill="none" stroke="${routeColor}" stroke-width="${routeWeight}" stroke-linecap="round" stroke-linejoin="round" opacity="${routeOpacity}"${dashArray} />\n`;
    }

    // Points de départ (vert) et d'arrivée (rouge)
    let endpointsSvg = '';
    if (showEndpoints !== false && latLngs.length > 0) {
        const drawEndpoint = (point: [number, number], color: string, icon: string | undefined, label: string) => {
            const p = latLngToWorldPixel(point[0], point[1], zProj);
            const x = Math.round(p.x - originX);
            const y = Math.round(p.y - originY);
            let out = '';
            if (icon) {
                out += `    <circle cx="${x}" cy="${y}" r="8" fill="#ffffff" fill-opacity="0.95" stroke="${color}" stroke-width="${flagStrokeWidth}" />\n` +
                    `    <text x="${x}" y="${y + 3}" font-family="Adwaita Sans, Cantarell, system-ui, sans-serif" font-size="9px" text-anchor="middle">${icon}</text>\n`;
            } else {
                out += `    <circle cx="${x}" cy="${y}" r="6" fill="${color}" stroke="#ffffff" stroke-width="2" />\n`;
            }
            if (showLabels && label) {
                const boxH = labelFontSize + 6;
                const boxW = Math.max(24, label.length * labelFontSize * 0.62 + 14);
                const boxY = y - 16 - boxH;
                out += `    <rect x="${Math.round(x - boxW / 2)}" y="${Math.round(boxY)}" width="${Math.round(boxW)}" height="${boxH}" rx="${labelRadius}" fill="${labelBackground}" fill-opacity="${labelBackgroundOpacity}" stroke="rgba(15,23,42,0.12)" stroke-width="0.75" />\n`;
                out += `    <text x="${x}" y="${Math.round(boxY + boxH - 4)}" font-family="Adwaita Sans, Cantarell, system-ui, sans-serif" font-size="${labelFontSize}px" font-weight="600" fill="${labelColor}" text-anchor="middle">${escapeMapLabel(label)}</text>\n`;
            }
            return out;
        };
        if (showStart !== false) endpointsSvg += drawEndpoint(latLngs[0], startColor, startIcon, startLabel);
        if (showEnd !== false) endpointsSvg += drawEndpoint(latLngs[latLngs.length - 1], endColor, endIcon, endLabel);
    }

    // Annotations
    let annotationsSvg = '';
    if (showAnnotations !== false) {
        if (showAreaAnnotations !== false && areaAnnotations) {
            for (const area of areaAnnotations) {
                if (!area.coords || area.coords.length < 3) continue;
                const pts = area.coords.map((c: any) => {
                    const pos = latLngToWorldPixel(c[0], c[1], zProj);
                    return `${Math.round(pos.x - originX)},${Math.round(pos.y - originY)}`;
                }).join(' ');
                annotationsSvg += `    <polygon points="${pts}" fill="${area.color || '#3b82f6'}" fill-opacity="${area.fillOpacity ?? 0.25}" stroke="${area.color || '#3b82f6'}" stroke-width="2" />\n`;
            }
        }
        if (showPointAnnotations !== false && pointAnnotations) {
            for (const pt of pointAnnotations) {
                if (!pt.coords) continue;
                const pos = latLngToWorldPixel(pt.coords[0], pt.coords[1], zProj);
                const x = Math.round(pos.x - originX);
                const y = Math.round(pos.y - originY);
                if (x >= -20 && x <= W + 20 && y >= -20 && y <= H + 20) {
                    annotationsSvg += `    <circle cx="${x}" cy="${y}" r="5.5" fill="${pt.color || '#f59e0b'}" stroke="#ffffff" stroke-width="1.5" />\n`;
                    if (pt.title) {
                        annotationsSvg += `    <text x="${x}" y="${y - 8}" font-family="Adwaita Sans, Cantarell, system-ui, sans-serif" font-size="9px" font-weight="bold" fill="#0f172a" text-anchor="middle" stroke="#ffffff" stroke-width="2.5" paint-order="stroke fill">${pt.title}</text>\n`;
                    }
                }
            }
        }
    }

    // ─── Échelle réelle et barre métrique dynamique ─────────────────────────
    const latRad = (center[0] * Math.PI) / 180;
    const mpp = (156543.03392 * Math.cos(latRad)) / Math.pow(2, zProj);

    const scaleDenominator = mpp * (96 / 0.0254);
    const roundedScale = Math.round(scaleDenominator / 1000) * 1000;
    const formattedScale = `1:${roundedScale.toLocaleString('fr-FR')}`;

    const distanceCandidates = [50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];
    let barDistanceM = 500;
    for (const cand of distanceCandidates) {
        const px = cand / mpp;
        if (px >= 60 && px <= 140) {
            barDistanceM = cand;
            break;
        }
    }
    const barWidthPx = Math.round(barDistanceM / mpp);
    const halfBarWidthPx = Math.round(barWidthPx / 2);
    const barLabel = barDistanceM >= 1000 ? `${barDistanceM / 1000} km` : `${barDistanceM} m`;

    const scaleBarSvg = `
    <g transform="translate(10, ${H - 24})">
        <rect x="0" y="0" width="${barWidthPx + 16}" height="18" fill="rgba(255,255,255,0.85)" stroke="#1e293b" stroke-width="0.75" />
        <rect x="8" y="5" width="${halfBarWidthPx}" height="3.5" fill="#0f172a" />
        <rect x="${8 + halfBarWidthPx}" y="5" width="${barWidthPx - halfBarWidthPx}" height="3.5" fill="#ffffff" stroke="#0f172a" stroke-width="0.5" />
        <text x="${8 + barWidthPx / 2}" y="15" font-family="monospace" font-size="7.5px" font-weight="bold" fill="#0f172a" text-anchor="middle">${barLabel}</text>
    </g>
    <g transform="translate(${W - 100}, ${H - 12})">
        <rect x="-4" y="-8" width="100" height="12" fill="rgba(255,255,255,0.75)" />
        <text x="46" y="1" font-family="monospace" font-size="6.5px" fill="#475569" text-anchor="middle">${formattedScale}</text>
    </g>`;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="display: block; width: 100%; max-width: ${W}px; height: auto; border: 1.5px solid #0f172a; background: #e2e8f0; overflow: hidden; margin: 0 auto;">
${tilesSvg}${annotationsSvg}${routeSvg}${endpointsSvg}${scaleBarSvg}
</svg>`;

    return { svg, formattedScale, tileUrls };
}

/**
 * Télécharge les tuiles et les intègre en base64 dans le SVG.
 * Retourne un SVG autonome sans dépendances externes.
 */
export async function inlineMapTilesInSvg(svg: string, tileUrls: string[]): Promise<string> {
    if (!tileUrls.length) return svg;

    const uniqueUrls = Array.from(new Set(tileUrls));
    const cache = new Map<string, string>();

    await Promise.all(uniqueUrls.map(async (url) => {
        for (let attempt = 0; attempt < 2; attempt++) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 6000);
                const res = await fetch(url, {
                    headers: { 'User-Agent': 'ScoutRaider/1.0 (Cartography Export)' },
                    signal: controller.signal
                });
                clearTimeout(timeoutId);
                if (res.ok) {
                    const buffer = await res.arrayBuffer();
                    const bytes = new Uint8Array(buffer);
                    let binary = '';
                    for (let i = 0; i < bytes.byteLength; i++) {
                        binary += String.fromCharCode(bytes[i]);
                    }
                    const contentType = res.headers.get('content-type') || 'image/png';
                    const b64 = `data:${contentType};base64,${btoa(binary)}`;
                    cache.set(url, b64);
                    return;
                }
            } catch {
                // Retry once
            }
        }
    }));

    let inlinedSvg = svg;
    for (const [url, b64] of cache.entries()) {
        inlinedSvg = inlinedSvg.split(url).join(b64);
    }
    return inlinedSvg;
}

/**
 * Génère un SVG de carte complet et autonome (tuiles en base64) pour un map_snippet.
 * À utiliser lors de la sauvegarde du document pour pré-rendre les cartes.
 */
export async function generateSelfContainedMapSvg(params: {
    latLngs: [number, number][];
    center: [number, number];
    zoom: number;
    width: number;
    height: number;
    layerId?: string;
    scaleName?: string;
    showRoute?: boolean;
    showEndpoints?: boolean;
    showStart?: boolean;
    showEnd?: boolean;
    showAnnotations?: boolean;
    showPointAnnotations?: boolean;
    showAreaAnnotations?: boolean;
    routeColor?: string;
    routeWeight?: number;
    routeOpacity?: number;
    routeDash?: 'solid' | 'dashed' | 'dotted';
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
    pointAnnotations?: any[];
    areaAnnotations?: any[];
    apiKeys?: { ign?: string; mapy?: string };
}): Promise<{ svg: string; formattedScale: string }> {
    const { svg, formattedScale, tileUrls } = generateStaticMapSvg(params);
    const inlinedSvg = await inlineMapTilesInSvg(svg, tileUrls);
    return { svg: inlinedSvg, formattedScale };
}