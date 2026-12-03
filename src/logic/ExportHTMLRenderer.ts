/**
 * ExportHTMLRenderer.ts — Minimalist, factual, strictly contained print renderer.
 * 
 * Strict overflow prevention:
 * - max-width: 100%, width: 100%, box-sizing: border-box on all elements
 * - table-layout: fixed, word-break: break-word, overflow-wrap: anywhere
 * - svg width="100%" height="auto" and overflow hidden
 * - No horizontal spillover under any circumstance
 */

import type { CarnetStep, ThemeData } from './types';
import { ModuleLogic } from './ModuleLogic';
import { computeMapLayout, formatScaleLabel, resolveMapAppearance, type MapAppearance } from './mapLayout';
import { MAP_LAYERS } from './MapConfig';

import { calculatePolygonArea, formatArea } from './GeoUtils';
import type { PointAnnotation, AreaAnnotation, Itinerary } from './types';
import type { PaginationPlan } from './MapPagination';

export interface ExportRenderOptions {
    title: string;
    subtitle: string;
    date: string;
    themeTitle: string;
    isSolution: boolean;
    includeGeneralMap: boolean;
    includeElevationProfile?: boolean;
    elevationSvg?: string;
    elevationStats?: { ascend_m: number; descend_m: number; min_alt_m: number; max_alt_m: number; duration_min: number };
    includeMapPagination?: boolean;
    mapPaginationPlan?: PaginationPlan;
    mapPaginationSvg?: string;
    includeAnnexes: boolean;
    vigenereKey: string;
    pointAnnotations?: PointAnnotation[];
    areaAnnotations?: AreaAnnotation[];
    itineraries?: Itinerary[];
    paperSize?: 'A4' | 'A5' | 'A3' | 'Letter';
    apiKeys?: { ign?: string; mapy?: string };
    /** Réglages globaux d'apparence des cartes du document. */
    mapDefaults?: MapAppearance;
    /** Fond de carte actif de l'application (fallback). */
    mapLayerId?: string;
    /** Qualité des tuiles de carte (1=écran, 2=×2, 3=×4). */
    mapQuality?: number;
}

function buildCSS(fontsBase64: Record<string, string>, paperSize: string = 'A4'): string {
    let fontFaces = '';
    if (fontsBase64.morse) {
        fontFaces += `@font-face { font-family: 'Morse'; src: url('data:font/truetype;base64,${fontsBase64.morse}') format('truetype'); }\n`;
    }
    if (fontsBase64.templier) {
        fontFaces += `@font-face { font-family: 'TemplarsCipherPlus'; src: url('data:font/truetype;base64,${fontsBase64.templier}') format('truetype'); }\n`;
    }
    if (fontsBase64.maritime) {
        fontFaces += `@font-face { font-family: 'Maritime'; src: url('data:font/truetype;base64,${fontsBase64.maritime}') format('truetype'); }\n`;
    }

    return `
${fontFaces}

*, *:before, *:after {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
}

html, body {
    width: 100%;
    max-width: 100%;
    overflow-x: hidden;
}

body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    background: #ffffff;
    color: #111111;
    padding: 16px;
    line-height: 1.4;
    font-size: 10.5pt;
    word-break: break-word;
    overflow-wrap: anywhere;
}

@page {
    size: ${paperSize} portrait;
    margin: 14mm 14mm 14mm 14mm;

    @top-left {
        content: string(raidtitle);
        font-family: inherit;
        font-size: 8pt;
        font-weight: 600;
        color: #111111;
        border-bottom: 1pt solid #111111;
        padding-bottom: 2mm;
    }

    @top-right {
        content: string(versiontitle);
        font-family: inherit;
        font-size: 8pt;
        font-weight: 600;
        color: #555555;
        border-bottom: 1pt solid #111111;
        padding-bottom: 2mm;
    }

    @bottom-center {
        content: counter(page) " / " counter(pages);
        font-family: inherit;
        font-size: 8pt;
        color: #666666;
        border-top: 0.5pt solid #cccccc;
        padding-top: 2mm;
    }
}

.raid-title-target {
    string-set: raidtitle content();
    display: none;
}

.version-title-target {
    string-set: versiontitle content();
    display: none;
}

.page-header {
    width: 100%;
    border-bottom: 2pt solid #111111;
    padding-bottom: 10px;
    margin-bottom: 16px;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
}

h1 {
    font-size: 16pt;
    font-weight: 700;
    color: #111111;
    letter-spacing: -0.02em;
    margin: 0;
    word-break: break-word;
}

.subtitle {
    font-size: 8.5pt;
    color: #555555;
    margin-top: 2px;
    font-family: monospace;
}

.step {
    width: 100%;
    max-width: 100%;
    border-bottom: 1pt solid #e5e5e5;
    padding: 8px 0;
    break-inside: avoid;
    page-break-inside: avoid;
    overflow: hidden;
}

.step:last-child {
    border-bottom: none;
}

.step-meta {
    width: 100%;
    display: flex;
    align-items: baseline;
    gap: 8px;
    margin-bottom: 4px;
}

.step-num {
    font-size: 9.5pt;
    font-weight: 700;
    color: #111111;
    font-family: monospace;
    flex-shrink: 0;
}

.step-leg {
    font-size: 9.5pt;
    font-weight: 600;
    color: #111111;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.step-metrics {
    font-size: 8.5pt;
    color: #666666;
    margin-left: auto;
    font-family: monospace;
    flex-shrink: 0;
    white-space: nowrap;
}

.step-content {
    width: 100%;
    font-size: 10.5pt;
    color: #111111;
    line-height: 1.4;
    word-break: break-word;
    overflow-wrap: anywhere;
}

.encoded {
    width: 100%;
    font-size: 11pt;
    color: #000000;
    word-break: break-all;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
}

.solution-clair {
    width: 100%;
    font-size: 9pt;
    color: #555555;
    margin-top: 3px;
    border-left: 2pt solid #111111;
    padding-left: 6px;
    font-style: italic;
    word-break: break-word;
}

/* Module fonts */
.font-morse {
    font-family: 'Morse', 'Courier New', monospace;
    font-size: 15pt;
    line-height: 1.2;
    letter-spacing: 1px;
}

.font-templier {
    font-family: 'TemplarsCipherPlus', 'Courier New', monospace;
    font-size: 15pt;
    line-height: 1.2;
}

.font-maritime {
    font-family: 'Maritime', monospace;
    font-size: 16pt;
    line-height: 1.2;
}

.font-mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

/* Map cards */
.step-map-card {
    width: 100%;
    max-width: 100%;
    margin: 6px 0;
    border: 1pt solid #111111;
    padding: 6px;
    background: #ffffff;
    overflow: hidden;
}

.map-placeholder {
    width: 100% !important;
    max-width: 100% !important;
    min-height: 150px;
    background: #f5f5f5;
    border: 0.5pt solid #cccccc;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #666666;
    font-size: 8.5pt;
    font-family: monospace;
    margin-top: 4px;
    overflow: hidden;
}

/* Strict Tables */
table {
    width: 100% !important;
    max-width: 100% !important;
    table-layout: fixed;
    border-collapse: collapse;
    margin: 8px 0;
    font-size: 8.5pt;
}

th, td {
    border: 0.5pt solid #cccccc;
    padding: 4px 6px;
    text-align: left;
    word-break: break-word;
    overflow-wrap: anywhere;
    vertical-align: top;
}

th {
    background: #f5f5f5;
    font-weight: 600;
    color: #111111;
}

/* SVGs */
svg {
    max-width: 100% !important;
    height: auto !important;
}

/* Annexes */
.annexe-section {
    width: 100%;
    max-width: 100%;
    margin-top: 20px;
    border-top: 1.5pt solid #111111;
    padding-top: 10px;
    break-before: page;
    page-break-before: always;
    break-inside: avoid;
    overflow: hidden;
}

.annexe-title {
    font-size: 10.5pt;
    font-weight: 700;
    text-transform: uppercase;
    margin-bottom: 6px;
    color: #111111;
    letter-spacing: 0.04em;
}

.morse-grid, .nato-grid {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 3px;
    width: 100%;
}

.morse-cell, .nato-cell {
    border: 0.5pt solid #dddddd;
    padding: 2px 4px;
    text-align: center;
    font-size: 8pt;
    overflow: hidden;
}

.mc, .nc {
    font-weight: 700;
    font-family: monospace;
}
`;
}

function getModuleFontClass(moduleId: string): string {
    const map: Record<string, string> = {
        morse: 'font-morse',
        templier: 'font-templier',
        maritime: 'font-maritime',
        vigenere: 'font-mono',
        polybe: 'font-mono',
    };
    return map[moduleId] || '';
}

/**
 * Projette une coordonnée (lat, lng) en pixels monde Web Mercator (EPSG:3857) au niveau de zoom donné.
 */
function latLngToWorldPixel(lat: number, lng: number, zoom: number): { x: number; y: number } {
    const latRad = (lat * Math.PI) / 180;
    const n = Math.pow(2, zoom);
    const x = ((lng + 180) / 360) * n * 256;
    const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n * 256;
    return { x, y };
}

/**
 * Génère le SVG autonome de la carte avec ses tuiles réelles, son tracé vectoriel,
 * ses points de départ et d'arrivée, ses annotations et son échelle dynamique au sol.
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

function generateStaticMapSvg(params: {
    latLngs: [number, number][];
    center: [number, number]; // [lat, lng]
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
    /** Facteur de qualité des tuiles (1 = écran, 2 = ×2, 3 = ×4 en détail). */
    quality?: number;
}): { svg: string; formattedScale: string } {
    const {
        latLngs, center, zoom, width, height, layerId,
        showRoute, showEndpoints, showStart, showEnd, showAnnotations,
        showPointAnnotations, showAreaAnnotations,
        routeColor = '#6EC97E', routeWeight = 4.5, routeOpacity = 0.95, routeDash = 'solid',
        startColor = '#22c55e', endColor = '#ef4444', startIcon, endIcon, flagStrokeWidth = 2,
        startLabel = 'Départ', endLabel = 'Arrivée', showLabels = true,
        labelColor = '#0f172a', labelBackground = '#ffffff', labelBackgroundOpacity = 0.92,
        labelFontSize = 11, labelRadius = 6,
        pointAnnotations, areaAnnotations, apiKeys = {}, quality = 1,
    } = params;

    const W = Math.round(width);
    const H = Math.round(height);

    // zProj : zoom fractionnaire utilisé pour toutes les projections pixel — donne l'échelle EXACTE demandée.
    // zTile : entier strict pour les URLs WMTS/OSM (l'API rejette tout non-entier).
    const zProj = Math.min(18, Math.max(8, zoom));

    // Résoudre la couche AVANT de choisir le zoom des tuiles (limite maxZoom).
    const layer = MAP_LAYERS[layerId || 'PLAN.IGN'] || MAP_LAYERS['PLAN.IGN'];
    const maxTileZoom = Math.min(20, Math.max(8, layer.maxZoom || 19));

    // Qualité PDF : on télécharge des tuiles à un zoom supérieur puis on les
    // dessine à leur taille réelle dans le SVG. ×2 (quality 2) ou ×4 (quality 3)
    // de détail, sans changer l'échelle géométrique de la carte.
    const qualityBoost = Math.max(0, Math.min(2, Math.round(quality) - 1));
    const zTile = Math.min(maxTileZoom, Math.max(8, Math.round(zoom) + qualityBoost));
    const scaleRatio = Math.pow(2, zProj - zTile);

    // Pixel monde du centre (projection à l'échelle fractionnaire exacte)
    const cPx = latLngToWorldPixel(center[0], center[1], zProj);
    const originX = cPx.x - W / 2;
    const originY = cPx.y - H / 2;

    // Tuiles requises : indices calculés dans l'espace de tuiles (zoom zTile)
    // en tenant compte de l'échelle d'affichage scaleRatio
    const cPxTile = latLngToWorldPixel(center[0], center[1], zTile);
    const minTx = Math.floor((cPxTile.x - (W / 2) / scaleRatio) / 256);
    const maxTx = Math.floor((cPxTile.x + (W / 2) / scaleRatio) / 256);
    const minTy = Math.floor((cPxTile.y - (H / 2) / scaleRatio) / 256);
    const maxTy = Math.floor((cPxTile.y + (H / 2) / scaleRatio) / 256);

    let tileUrlTemplate = layer.url;
    if (layer.needsKey) {
        const key = layerId?.startsWith('MAPY_') ? apiKeys.mapy : apiKeys.ign;
        tileUrlTemplate = tileUrlTemplate.replace('{key}', key || '');
    }
    // Remplacer {s} pour OSM (subdomains)
    tileUrlTemplate = tileUrlTemplate.replace('{s}', 'a');

    let tilesSvg = '';
    for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
            const px = Math.round(tx * 256 * scaleRatio - originX);
            const py = Math.round(ty * 256 * scaleRatio - originY);
            const nextPx = Math.round((tx + 1) * 256 * scaleRatio - originX);
            const nextPy = Math.round((ty + 1) * 256 * scaleRatio - originY);
            const tileW = nextPx - px + 1;
            const tileH = nextPy - py + 1;
            const url = tileUrlTemplate
                .replace('{z}', zTile.toString())
                .replace('{x}', tx.toString())
                .replace('{y}', ty.toString());
            tilesSvg += `    <image href="${url}" xlink:href="${url}" x="${px}" y="${py}" width="${tileW}" height="${tileH}" preserveAspectRatio="none" />\n`;
        }
    }

    // Tracé de l'étape
    let routeSvg = '';
    if (showRoute === true && latLngs.length >= 2) {
        const pts = latLngs.map(p => {
            const pos = latLngToWorldPixel(p[0], p[1], zProj);
            return `${Math.round(pos.x - originX)},${Math.round(pos.y - originY)}`;
        }).join(' ');
        const dashArray =
            routeDash === 'dashed' ? ' stroke-dasharray="8 6"' :
            routeDash === 'dotted' ? ' stroke-dasharray="1 6" stroke-linecap="round"' : '';
        routeSvg = `    <polyline points="${pts}" fill="none" stroke="${routeColor}" stroke-width="${routeWeight}" stroke-linecap="round" stroke-linejoin="round" opacity="${routeOpacity}"${dashArray} />
`;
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
                    `    <text x="${x}" y="${y + 3}" font-family="sans-serif" font-size="9px" text-anchor="middle">${icon}</text>\n`;
            } else {
                out += `    <circle cx="${x}" cy="${y}" r="6" fill="${color}" stroke="#ffffff" stroke-width="2" />\n`;
            }
            if (showLabels && label) {
                const boxH = labelFontSize + 6;
                const boxW = Math.max(24, label.length * labelFontSize * 0.62 + 14);
                const boxY = y - 16 - boxH;
                out += `    <rect x="${Math.round(x - boxW / 2)}" y="${Math.round(boxY)}" width="${Math.round(boxW)}" height="${boxH}" rx="${labelRadius}" fill="${labelBackground}" fill-opacity="${labelBackgroundOpacity}" stroke="rgba(15,23,42,0.12)" stroke-width="0.75" />\n`;
                out += `    <text x="${x}" y="${Math.round(boxY + boxH - 4)}" font-family="sans-serif" font-size="${labelFontSize}px" font-weight="600" fill="${labelColor}" text-anchor="middle">${escapeMapLabel(label)}</text>\n`;
            }
            return out;
        };
        if (showStart !== false) endpointsSvg += drawEndpoint(latLngs[0], startColor, startIcon, startLabel);
        if (showEnd !== false) endpointsSvg += drawEndpoint(latLngs[latLngs.length - 1], endColor, endIcon, endLabel);
    }

    // Annotations (aires et repères)
    let annotationsSvg = '';
    if (showAnnotations !== false) {
        if (showAreaAnnotations !== false && areaAnnotations) {
            for (const area of areaAnnotations) {
                if (!area.coords || area.coords.length < 3) continue;
                const pts = area.coords.map((c: any) => {
                    const pos = latLngToWorldPixel(c[0], c[1], zProj);
                    return `${Math.round(pos.x - originX)},${Math.round(pos.y - originY)}`;
                }).join(' ');
                annotationsSvg += `    <polygon points="${pts}" fill="${area.color || '#3b82f6'}" fill-opacity="${area.fillOpacity ?? 0.25}" stroke="${area.color || '#3b82f6'}" stroke-width="2" />
`;
            }
        }
        if (showPointAnnotations !== false && pointAnnotations) {
            for (const pt of pointAnnotations) {
                if (!pt.coords) continue;
                const pos = latLngToWorldPixel(pt.coords[0], pt.coords[1], zProj);
                const x = Math.round(pos.x - originX);
                const y = Math.round(pos.y - originY);
                if (x >= -20 && x <= W + 20 && y >= -20 && y <= H + 20) {
                    annotationsSvg += `    <circle cx="${x}" cy="${y}" r="5.5" fill="${pt.color || '#f59e0b'}" stroke="#ffffff" stroke-width="1.5" />
`;
                    if (pt.title) {
                        annotationsSvg += `    <text x="${x}" y="${y - 8}" font-family="sans-serif" font-size="9px" font-weight="bold" fill="#0f172a" text-anchor="middle" stroke="#ffffff" stroke-width="2.5" paint-order="stroke fill">${pt.title}</text>
`;
                    }
                }
            }
        }
    }

    // ─── Échelle réelle et barre métrique dynamique ─────────────────────────
    // Résolution au sol (mètres par pixel) EPSG:3857
    const latRad = (center[0] * Math.PI) / 180;
    const mpp = (156543.03392 * Math.cos(latRad)) / Math.pow(2, zProj);

    // Dénominateur de l'échelle réelle à 96 DPI standard (1 px = 0.0254 / 96 m)
    const scaleDenominator = mpp * (96 / 0.0254);
    const roundedScale = Math.round(scaleDenominator / 1000) * 1000;
    const formattedScale = `1:${roundedScale.toLocaleString('fr-FR')}`;

    // Choix automatique d'une graduation métrique esthétique (entre 60px et 140px)
    const distanceCandidates = [50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];
    let barDistanceM = 500;
    for (const cand of distanceCandidates) {
        const px = cand / mpp;
        if (px >= 60 && px <= 140) {
            barDistanceM = cand;
            break;
        }
    }
    // Largeur de la barre au pixel près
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

    return { svg, formattedScale };
}

function renderStep(step: CarnetStep, stepNum: number, isSolution: boolean, exportOptions?: ExportRenderOptions): string {
    const fromTo = step.fromLabel && step.toLabel
        ? `${step.fromLabel} → ${step.toLabel}`
        : step.fromLabel || '';

    let visualContent = '';
    if (step.moduleId === 'gilwell' && step.gilwellSvg) {
        visualContent = `<div style="margin: 4px 0; width: 100%; max-width: 100%; overflow: hidden;">${step.gilwellSvg}</div>`;
    } else if (['carte_ign', 'carte_simple', 'drapeaux'].includes(step.moduleId)) {
        const latLngs = (step.coords || []).map((c: any) => [c[1], c[0]] as [number, number]);
        const fallbackLat = latLngs.length > 0
            ? (Math.min(...latLngs.map((p) => p[0])) + Math.max(...latLngs.map((p) => p[0]))) / 2
            : 48.85;
        const appearance = resolveMapAppearance(step.mapPersist, exportOptions?.mapDefaults);
        const scaleName = appearance.scaleName || '1:25000';
        const manualZoom =
            scaleName === 'custom' && step.mapPersist?.zoom !== undefined
                ? step.mapPersist.zoom
                : undefined;
        const scaleNameForLayout = manualZoom !== undefined
            ? `1:${Math.max(1, Math.round(591657550.5 * Math.cos((fallbackLat * Math.PI) / 180) / Math.pow(2, manualZoom)))}`
            : scaleName;

        // Un seul calcul partagé avec l'éditeur : échelle stricte + découpage en tronçons.
        const layout = computeMapLayout(latLngs, {
            scaleName: scaleNameForLayout,
            width: appearance.width > 0 ? appearance.width : undefined,
            height: appearance.height > 0 ? appearance.height : undefined,
            availableWidth: 680,
            split: appearance.splitMode !== 'single',
            latForScale: fallbackLat,
        });

        const effectiveZoom = manualZoom !== undefined ? manualZoom : layout.zoom;
        // Même zoom projeté que generateStaticMapSvg (borné 8–18) pour que le
        // cartouche affiche exactement l'échelle du rendu exporté.
        const exportZoomForLabel = Math.min(18, Math.max(8, effectiveZoom));
        const scaleLabel = formatScaleLabel(
            591657550.5 * Math.cos((fallbackLat * Math.PI) / 180) / Math.pow(2, exportZoomForLabel),
        );

        const mapsSvg = layout.chunks.map((chunk) => {
            const { svg } = generateStaticMapSvg({
                latLngs: chunk.latLngs,
                center: chunk.center,
                zoom: effectiveZoom,
                width: layout.width,
                height: layout.height,
                layerId: appearance.layerId || exportOptions?.mapLayerId || undefined,
                showRoute: appearance.showRoute,
                showEndpoints: appearance.showEndpoints,
                showStart: chunk.index === 0 && appearance.showStart,
                showEnd: chunk.index === layout.chunks.length - 1 && appearance.showEnd,
                showAnnotations: appearance.showAnnotations,
                showPointAnnotations: appearance.showPointAnnotations,
                showAreaAnnotations: appearance.showAreaAnnotations,
                routeColor: appearance.routeColor || undefined,
                routeWeight: appearance.routeWeight,
                routeOpacity: appearance.routeOpacity,
                routeDash: appearance.routeDash,
                startColor: appearance.startColor,
                endColor: appearance.endColor,
                startIcon: appearance.startIcon,
                endIcon: appearance.endIcon,
                flagStrokeWidth: appearance.flagStrokeWidth,
                startLabel: appearance.startLabel,
                endLabel: appearance.endLabel,
                showLabels: appearance.showLabels,
                labelColor: appearance.labelColor,
                labelBackground: appearance.labelBackground,
                labelBackgroundOpacity: appearance.labelBackgroundOpacity,
                labelFontSize: appearance.labelFontSize,
                labelRadius: appearance.labelRadius,
                pointAnnotations: exportOptions?.pointAnnotations,
                areaAnnotations: exportOptions?.areaAnnotations,
                apiKeys: exportOptions?.apiKeys,
                quality: exportOptions?.mapQuality ?? 3,
            });
            const chunkLabel = layout.chunks.length > 1
                ? `<div style="font-size: 7.5pt; font-family: monospace; color: #64748b; margin: 2px 0;">Tronçon ${chunk.index + 1}/${layout.chunks.length}</div>`
                : '';
            return `${chunkLabel}<div style="width: 100%; max-width: 100%; overflow: hidden; display: flex; justify-content: flex-start; margin: 2px 0;">${svg}</div>`;
        }).join('');

        const rawLabel = (step.fromLabel || '').trim();
        const fromLabelClean = (rawLabel && rawLabel.toLowerCase() !== 'none') ? rawLabel : '';

        visualContent = `
        <div class="step-map-card">
            <div style="font-size: 8pt; font-family: monospace; margin-bottom: 4px; display: flex; justify-content: space-between; color: #334155;">
                <span>EXTRAIT CARTOGRAPHIQUE (${scaleLabel}${fromLabelClean ? ' — ' + fromLabelClean : ''})</span>
                <span>Cap ${step.azimuth || 0}° &bull; ${step.distanceM || 0}m</span>
            </div>
            ${mapsSvg}
        </div>`;
    }

function parseCustomCipherTags(text: string): string {
    if (!text) return '';
    return text
        .replace(/\[morse\]([\s\S]*?)\[\/morse\]/gi, '<span class="font-morse">$1</span>')
        .replace(/<morse>([\s\S]*?)<\/morse>/gi, '<span class="font-morse">$1</span>')
        .replace(/\[templier\]([\s\S]*?)\[\/templier\]/gi, '<span class="font-templier">$1</span>')
        .replace(/<templier>([\s\S]*?)<\/templier>/gi, '<span class="font-templier">$1</span>')
        .replace(/\[maritime\]([\s\S]*?)\[\/maritime\]/gi, '<span class="font-maritime">$1</span>')
        .replace(/<maritime>([\s\S]*?)<\/maritime>/gi, '<span class="font-maritime">$1</span>')
        .replace(/\[code\]([\s\S]*?)\[\/code\]/gi, '<code class="font-mono">$1</code>')
        .replace(/<code>([\s\S]*?)<\/code>/gi, '<code class="font-mono">$1</code>');
}

    const fontClass = getModuleFontClass(step.moduleId);
    const rawDisplayText = isSolution ? step.solutionText : (step.encodedText || step.solutionText);
    const displayText = parseCustomCipherTags(rawDisplayText || '');
    const isEncoded = !isSolution && step.moduleId !== 'texte_clair';

    let textContent = '';
    if (!['carte_ign', 'carte_simple', 'gilwell'].includes(step.moduleId) && displayText) {
        if (isEncoded) {
            textContent += `<div class="encoded ${fontClass}">${displayText.replace(/\n/g, '<br>')}</div>`;
            if (isSolution && step.solutionText) {
                textContent += `<div class="solution-clair">${parseCustomCipherTags(step.solutionText)}</div>`;
            }
        } else {
            textContent += `<div class="step-content">${displayText.replace(/\n/g, '<br>')}</div>`;
        }
    }

    return `
  <div class="step">
    <div class="step-meta">
      <span class="step-num">#${stepNum}</span>
      ${fromTo ? `<span class="step-leg">${fromTo}</span>` : ''}
      <span class="step-metrics">${step.distanceM ? `${step.distanceM}m` : ''} ${step.azimuth ? `(${step.azimuth}°)` : ''}</span>
    </div>
    ${visualContent}
    ${textContent}
  </div>`;
}

function renderMorseAnnexe(): string {
    const table = ModuleLogic.getMorseTable();
    let html = '<div class="annexe-section"><div class="annexe-title">Table Morse</div><div class="morse-grid">';
    for (const [char, code] of Object.entries(table)) {
        html += `<div class="morse-cell"><span class="mc">${char.toUpperCase()}</span> : <code>${code}</code></div>`;
    }
    html += '</div></div>';
    return html;
}

function renderPolybeAnnexe(): string {
    const grid = ModuleLogic.getPolybeGrid();
    let html = '<div class="annexe-section"><div class="annexe-title">Carré de Polybe</div>';
    html += '<table><tr><th style="width: 14%;"></th>';
    for (let c = 1; c <= 6; c++) html += `<th style="width: 14%; text-align: center;">${c}</th>`;
    html += '</tr>';
    for (let r = 0; r < 6; r++) {
        html += `<tr><th style="text-align: center;">${r + 1}</th>`;
        for (let c = 0; c < 6; c++) {
            html += `<td style="text-align: center;"><strong>${grid[r][c].char}</strong> <span style="color:#666; font-size:7pt;">${grid[r][c].coord}</span></td>`;
        }
        html += '</tr>';
    }
    html += '</table></div>';
    return html;
}

function renderVigenereAnnexe(key: string): string {
    const { alphabet, table } = ModuleLogic.getVigenereTable(key);
    let html = `<div class="annexe-section"><div class="annexe-title">Table de Vigenère (Clé : ${key})</div>`;
    html += '<table style="font-size: 7.5pt;"><tr><th style="width: 3.5%;"></th>';
    for (const c of alphabet) html += `<th style="width: 3.7%; text-align: center; padding: 2px 1px;">${c}</th>`;
    html += '</tr>';
    for (let i = 0; i < table.length; i++) {
        html += `<tr><th style="text-align: center; padding: 2px 1px;">${alphabet[i]}</th>`;
        for (const c of table[i]) html += `<td style="text-align: center; padding: 2px 1px;">${c}</td>`;
        html += '</tr>';
    }
    html += '</table></div>';
    return html;
}

function renderMaritimeAnnexe(): string {
    const nato = ModuleLogic.getNATOAlphabet();
    let html = '<div class="annexe-section"><div class="annexe-title">Code Maritime & Radio (OTAN)</div><div class="nato-grid">';
    for (const [char, word] of Object.entries(nato)) {
        html += `<div class="nato-cell"><span class="nc">${char.toUpperCase()}</span>: ${word}</div>`;
    }
    html += '</div></div>';
    return html;
}

function renderAnnotationsSection(
    points: PointAnnotation[] = [],
    areas: AreaAnnotation[] = []
): string {
    const activePoints = points.filter(p => p.visible !== false);
    const activeAreas = areas.filter(a => a.visible !== false);

    if (activePoints.length === 0 && activeAreas.length === 0) return '';

    let html = `<div class="annexe-section"><div class="annexe-title">Repères & Périmètres Délimités</div>`;

    if (activePoints.length > 0) {
        html += `
        <table>
          <thead>
            <tr>
              <th style="width: 25%;">Repère</th>
              <th style="width: 30%;">Coordonnées GPS</th>
              <th style="width: 45%;">Consignes</th>
            </tr>
          </thead>
          <tbody>`;
        for (const pt of activePoints) {
            html += `
            <tr>
              <td><strong>${pt.title}</strong></td>
              <td style="font-family: monospace;">${pt.coords[0].toFixed(5)}, ${pt.coords[1].toFixed(5)}</td>
              <td>${pt.text || '—'}</td>
            </tr>`;
        }
        html += `</tbody></table>`;
    }

    if (activeAreas.length > 0) {
        html += `
        <table>
          <thead>
            <tr>
              <th style="width: 25%;">Zone</th>
              <th style="width: 25%;">Superficie</th>
              <th style="width: 50%;">Consignes</th>
            </tr>
          </thead>
          <tbody>`;
        for (const a of activeAreas) {
            const surface = a.formatted_area || formatArea(calculatePolygonArea(a.coords));
            html += `
            <tr>
              <td><strong>${a.title}</strong></td>
              <td style="font-family: monospace;">${surface}</td>
              <td>${a.text || '—'}</td>
            </tr>`;
        }
        html += `</tbody></table>`;
    }

    html += `</div>`;
    return html;
}

export class ExportHTMLRenderer {
    /**
     * Pré-télécharge les tuiles distantes trouvées dans le HTML et les convertit
     * en data:image/png;base64,... pour que WeasyPrint ne souffre d'aucune tuile manquante.
     */
    static async inlineMapTiles(html: string): Promise<string> {
        const tileRegex = /<image\s+[^>]*?(?:href|xlink:href)="(https?:\/\/[^"]+)"[^>]*?\/>/g;
        const matches = Array.from(html.matchAll(tileRegex));
        if (!matches.length) return html;

        const uniqueUrls = Array.from(new Set(matches.map(m => m[1])));
        const cache = new Map<string, string>();

        await Promise.all(uniqueUrls.map(async url => {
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

        let inlinedHtml = html;
        for (const [url, b64] of cache.entries()) {
            inlinedHtml = inlinedHtml.split(url).join(b64);
        }
        return inlinedHtml;
    }

    static render(
        steps: CarnetStep[],
        theme: ThemeData,
        options: ExportRenderOptions,
        fontsBase64: Record<string, string> = {}
    ): string {
        const css = buildCSS(fontsBase64, options.paperSize || 'A4');
        const roleLabel = options.isSolution ? 'SOLUTION' : 'PARTICIPANT';

        let html = `<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${options.title || 'Carnet de route'} — ${roleLabel}</title>
    <style>${css}</style>
</head>
<body>
  <span class="raid-title-target">${options.title || 'CARNET DE ROUTE'}</span>
  <span class="version-title-target">${roleLabel}</span>

  <div class="page-header">
    <div>
      <h1>${options.title || 'CARNET DE ROUTE'}</h1>
      <div class="subtitle">${steps.length} étapes &bull; ${roleLabel} &bull; ${new Date().toLocaleDateString('fr-FR')}</div>
    </div>
  </div>
`;

        if (options.includeElevationProfile && options.elevationSvg) {
            const stats = options.elevationStats;
            html += `
  <div style="width: 100%; margin-bottom: 16px; border-bottom: 1pt solid #111111; padding-bottom: 10px; page-break-inside: avoid; overflow: hidden;">
    <div style="font-size: 8.5pt; font-family: monospace; font-weight: 700; margin-bottom: 4px;">
        PROFIL ALTIMÉTRIQUE ${stats ? `&bull; D+ +${stats.ascend_m}m &bull; D- -${stats.descend_m}m &bull; ${stats.min_alt_m}m / ${stats.max_alt_m}m` : ''}
    </div>
    <div style="width: 100%; max-width: 100%; overflow: hidden;">${options.elevationSvg}</div>
  </div>`;
        }

        let stepNum = 1;
        for (const step of steps) {
            html += renderStep(step, stepNum, options.isSolution, options);
            stepNum++;
        }

        html += renderAnnotationsSection(options.pointAnnotations, options.areaAnnotations);

        if (options.includeAnnexes) {
            const usedModules = new Set(steps.map(s => s.moduleId));
            if (usedModules.has('morse')) html += renderMorseAnnexe();
            if (usedModules.has('polybe')) html += renderPolybeAnnexe();
            if (usedModules.has('vigenere')) html += renderVigenereAnnexe(options.vigenereKey);
            if (usedModules.has('maritime')) html += renderMaritimeAnnexe();
        }

        html += `
</body>
</html>`;
        return html;
    }
}
