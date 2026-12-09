/**
 * mapLayout.ts — Calculs cartographiques purs (sans React ni Leaflet).
 *
 * Objectif : garantir une **échelle stricte** (1:25 000 par défaut) pour les
 * extraits de carte du carnet. Tant que le tracé tient dans la fenêtre
 * disponible, un seul bloc est produit. Sinon, le tracé est découpé en
 * tronçons contigus, chacun centré sur sa propre emprise.
 *
 * Toutes les coordonnées manipulées ici sont des coordonnées Leaflet
 * `[lat, lng]` (l'ordre interne des étapes `[lng, lat]` est converti en amont).
 */

// ── Constantes cartographiques (EPSG:3857 @ 96 DPI) ─────────────────────────
export const SCALE_CONSTANT = 591657550.5;
export const TILE_SIZE = 256;
/** Taille d'un pixel CSS à 96 DPI, exprimée en mètres. */
export const METERS_PER_PIXEL_AT_96DPI = 0.0254 / 96;
/** Dénominateur de l'échelle par défaut du carnet. */
export const DEFAULT_MAP_SCALE = '1:25000';
/**
 * Longueur minimale d'un tronçon de carte. En dessous, les points de départ et
 * d'arrivée sont visuellement côte à côte et le tronçon n'apporte rien : on
 * fusionne ou on rééquilibre les découpes.
 */
export const DEFAULT_MIN_CHUNK_DISTANCE_M = 400;

export const MAP_SCALE_OPTIONS = [
    { id: '1:10000', denominator: 10000, label: '1:10 000' },
    { id: '1:25000', denominator: 25000, label: '1:25 000' },
    { id: '1:50000', denominator: 50000, label: '1:50 000' },
    { id: '1:100000', denominator: 100000, label: '1:100 000' },
] as const;

export type MapScaleId = (typeof MAP_SCALE_OPTIONS)[number]['id'];

export interface LatLng { 0: number; 1: number }

export interface MapBounds {
    south: number;
    west: number;
    north: number;
    east: number;
}

export interface MapChunk {
    /** Coordonnées Leaflet [lat, lng] du tronçon (avec recouvrement d'un point). */
    latLngs: [number, number][];
    bounds: MapBounds;
    center: [number, number];
    /** Index du tronçon (0-based). */
    index: number;
    /** Nombre total de tronçons. */
    count: number;
}

export interface MapSplitOptions {
    scaleDenominator: number;
    /** Largeur maximale du bloc, en pixels CSS. */
    widthPx: number;
    /** Hauteur maximale du bloc, en pixels CSS. */
    heightPx: number;
    /** Marge interne autour du tracé, en pixels CSS. */
    paddingPx?: number;
    /** `false` pour forcer un seul bloc (le tracé peut être rogné). */
    enabled?: boolean;
    /** Limite de sécurité du nombre de tronçons. */
    maxChunks?: number;
    /** Longueur minimale d'un tronçon, en mètres (défaut : 400 m). */
    minChunkDistanceM?: number;
}

export interface MapLayoutOptions {
    scaleName?: string;
    /** Largeur canonique imposée par l'utilisateur (px CSS). */
    width?: number;
    /** Hauteur canonique imposée par l'utilisateur (px CSS). */
    height?: number;
    /** Largeur réellement disponible dans la page (px CSS). */
    availableWidth?: number;
    /** Découpe automatique en tronçons (défaut : true). */
    split?: boolean;
    paddingPx?: number;
    minWidthPx?: number;
    minHeightPx?: number;
    maxHeightPx?: number;
    /** Latitude de référence pour le calcul d'échelle (défaut : milieu du tracé). */
    latForScale?: number;
    /** Longueur minimale d'un tronçon, en mètres (défaut : 400 m). */
    minChunkDistanceM?: number;
}

export interface MapLayout {
    chunks: MapChunk[];
    /** Dimensions communes à tous les blocs (px CSS). */
    width: number;
    height: number;
    /** Zoom Leaflet fractionnaire exact correspondant à l'échelle demandée. */
    zoom: number;
    scaleDenominator: number;
    scaleLabel: string;
    /** Latitude de référence utilisée pour l'échelle. */
    lat: number;
    geoRatio: number;
}

/**
 * Apparence d'une carte du carnet. Sert à la fois de surcharge par bloc
 * (`CarnetStep.mapPersist`) et de réglages globaux du document
 * (`AppState.map_defaults`).
 */
export interface MapAppearance {
    scaleName?: string;
    width?: number;
    height?: number;
    alignment?: 'left' | 'center' | 'right';
    autoFrame?: boolean;
    splitMode?: 'auto' | 'single';
    routeColor?: string;
    routeWeight?: number;
    routeOpacity?: number;
    routeDash?: 'solid' | 'dashed' | 'dotted';
    showRoute?: boolean;
    showEndpoints?: boolean;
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
    /** Marge interne de la carte (px CSS), éditable par bloc. */
    innerMargin?: number;
    showScaleBadge?: boolean;
    showAnnotations?: boolean;
    showPointAnnotations?: boolean;
    showAreaAnnotations?: boolean;
    showDrawAnnotations?: boolean;
    layerId?: string;
    printZoneId?: string;
    printOrientation?: 'portrait' | 'landscape';
}

export const DEFAULT_MAP_APPEARANCE: Readonly<Required<MapAppearance>> = Object.freeze({
    scaleName: DEFAULT_MAP_SCALE,
    width: 0,
    height: 0,
    alignment: 'left',
    autoFrame: true,
    splitMode: 'auto',
    routeColor: '',
    routeWeight: 4.5,
    routeOpacity: 0.95,
    routeDash: 'solid',
    showRoute: false,
    showEndpoints: true,
    showStart: true,
    showEnd: true,
    startColor: '#22c55e',
    endColor: '#ef4444',
    startIcon: '🚩',
    endIcon: '🏁',
    flagStrokeWidth: 2,
    startLabel: 'Départ',
    endLabel: 'Arrivée',
    showLabels: true,
    labelColor: '#0f172a',
    labelBackground: '#ffffff',
    labelBackgroundOpacity: 0.92,
    labelFontSize: 11,
    labelRadius: 6,
    innerMargin: 14,
    showScaleBadge: true,
    showAnnotations: true,
    showPointAnnotations: true,
    showAreaAnnotations: true,
    showDrawAnnotations: true,
    layerId: '',
    printZoneId: '',
    printOrientation: 'portrait',
});

/**
 * Résout l'apparence effective d'une carte : surcharge du bloc, sinon réglages
 * globaux du document, sinon valeurs par défaut de l'application.
 */
export function resolveMapAppearance(
    persist?: MapAppearance | null,
    defaults?: Partial<MapAppearance> | null,
): Required<MapAppearance> {
    const global = { ...DEFAULT_MAP_APPEARANCE, ...(defaults || {}) };
    const local = persist || {};
    const pick = <K extends keyof Required<MapAppearance>>(key: K): Required<MapAppearance>[K] =>
        local[key] !== undefined
            ? (local[key] as Required<MapAppearance>[K])
            : (global[key] as Required<MapAppearance>[K]);
    return {
        scaleName: pick('scaleName'),
        width: pick('width'),
        height: pick('height'),
        alignment: pick('alignment'),
        autoFrame: pick('autoFrame'),
        splitMode: pick('splitMode'),
        routeColor: pick('routeColor'),
        routeWeight: pick('routeWeight'),
        routeOpacity: pick('routeOpacity'),
        routeDash: pick('routeDash'),
        showRoute: pick('showRoute'),
        showEndpoints: pick('showEndpoints'),
        showStart: pick('showStart'),
        showEnd: pick('showEnd'),
        startColor: pick('startColor'),
        endColor: pick('endColor'),
        startIcon: pick('startIcon'),
        endIcon: pick('endIcon'),
        flagStrokeWidth: pick('flagStrokeWidth'),
        startLabel: pick('startLabel'),
        endLabel: pick('endLabel'),
        showLabels: pick('showLabels'),
        labelColor: pick('labelColor'),
        labelBackground: pick('labelBackground'),
        labelBackgroundOpacity: pick('labelBackgroundOpacity'),
        labelFontSize: pick('labelFontSize'),
        labelRadius: pick('labelRadius'),
        innerMargin: pick('innerMargin'),
        showScaleBadge: pick('showScaleBadge'),
        showAnnotations: pick('showAnnotations'),
        showPointAnnotations: pick('showPointAnnotations'),
        showAreaAnnotations: pick('showAreaAnnotations'),
        showDrawAnnotations: pick('showDrawAnnotations'),
        layerId: pick('layerId'),
        printZoneId: pick('printZoneId'),
        printOrientation: pick('printOrientation'),
    };
}

export interface SmartMapDimensions {
    width: number;
    height: number;
    visualRatio: number;
    geoRatio: number;
}

const DEFAULT_AVAILABLE_WIDTH = 720;
const DEFAULT_MIN_WIDTH = 280;
const DEFAULT_MIN_HEIGHT = 220;
const DEFAULT_MAX_HEIGHT = 720;
const DEFAULT_PADDING = 22;

// ── Projection Web Mercator ─────────────────────────────────────────────────
export function latLngToWorldPixel(lat: number, lng: number, zoom: number): { x: number; y: number } {
    const latRad = (lat * Math.PI) / 180;
    const n = Math.pow(2, zoom);
    const x = ((lng + 180) / 360) * n * TILE_SIZE;
    const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n * TILE_SIZE;
    return { x, y };
}

export function worldPixelToLatLng(x: number, y: number, zoom: number): [number, number] {
    const n = Math.pow(2, zoom);
    const lng = (x / (n * TILE_SIZE)) * 360 - 180;
    const m = Math.PI - (2 * Math.PI * y) / (n * TILE_SIZE);
    const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(m) - Math.exp(-m)));
    return [lat, lng];
}

// ── Échelles ────────────────────────────────────────────────────────────────
export function scaleDenominatorFromName(scaleName?: string | null): number | null {
    if (!scaleName) return null;
    const trimmed = String(scaleName).trim();
    if (!trimmed || trimmed.toLowerCase() === 'auto' || trimmed.toLowerCase() === 'custom') return null;
    const match = /^1\s*:\s*([0-9\s.,]+)$/.exec(trimmed);
    const raw = match ? match[1] : trimmed;
    const value = Number(String(raw).replace(/[\s.,]/g, ''));
    return Number.isFinite(value) && value > 0 ? value : null;
}

export function formatScaleLabel(denominator: number): string {
    const rounded = Math.max(1, Math.round(denominator));
    return `1:${String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f')}`;
}

/**
 * Zoom Leaflet exact (fractionnaire) pour une échelle donnée.
 * Ne PAS arrondir : c'est ce qui garantit le respect strict de l'échelle.
 */
export function calculateZoomForScale(scaleDenominator: number, lat: number): number {
    const cosLat = Math.cos((lat * Math.PI) / 180);
    return Math.log2((SCALE_CONSTANT * cosLat) / Math.max(1, scaleDenominator));
}

export function calculateScaleForZoom(zoom: number, lat: number): number {
    const cosLat = Math.cos((lat * Math.PI) / 180);
    return (SCALE_CONSTANT * cosLat) / Math.pow(2, zoom);
}

/**
 * Dénominateur d'échelle exact pour faire tenir toute l'emprise dans une zone
 * donnée. Utilisé par la carte générale pleine page, qui ne respecte pas une
 * échelle stricte : on privilégie le cadrage complet de l'itinéraire.
 */
export function computeFittingScaleDenominator(
    latLngs: [number, number][],
    widthPx: number,
    heightPx: number,
    lat: number,
    paddingPx: number = 0,
): number {
    if (!latLngs || latLngs.length < 2) return scaleDenominatorFromName(DEFAULT_MAP_SCALE) ?? 25000;
    const usableWidth = Math.max(40, widthPx - 2 * Math.max(0, paddingPx));
    const usableHeight = Math.max(40, heightPx - 2 * Math.max(0, paddingPx));
    const spans = getGroundSpansMeters(getBounds(latLngs), lat);
    const requiredMpp = Math.max(spans.x / usableWidth, spans.y / usableHeight, 0.01);
    return Math.max(1, requiredMpp / METERS_PER_PIXEL_AT_96DPI);
}

/** Mètres au sol par pixel CSS à l'échelle demandée (définition 96 DPI). */
export function metersPerPixelForScale(scaleDenominator: number): number {
    return Math.max(0.01, scaleDenominator * METERS_PER_PIXEL_AT_96DPI);
}

/** Échelle nommée la plus proche d'un dénominateur réel. */
export function nearestScaleName(denominator: number): string {
    let best: (typeof MAP_SCALE_OPTIONS)[number] = MAP_SCALE_OPTIONS[0];
    for (const option of MAP_SCALE_OPTIONS) {
        if (Math.abs(option.denominator - denominator) < Math.abs(best.denominator - denominator)) {
            best = option;
        }
    }
    return best.id;
}

// ── Emprises ────────────────────────────────────────────────────────────────
export function getBounds(latLngs: [number, number][]): MapBounds {
    let south = Infinity;
    let west = Infinity;
    let north = -Infinity;
    let east = -Infinity;
    for (const [lat, lng] of latLngs) {
        if (lat < south) south = lat;
        if (lat > north) north = lat;
        if (lng < west) west = lng;
        if (lng > east) east = lng;
    }
    if (!Number.isFinite(south) || !Number.isFinite(west)) {
        return { south: 0, west: 0, north: 0, east: 0 };
    }
    return { south, west, north, east };
}

/** Centre de l'emprise en projection Mercator (et non simple moyenne des latitudes). */
export function getBoundsCenter(bounds: MapBounds): [number, number] {
    const zoom = 20;
    const a = latLngToWorldPixel(bounds.south, bounds.west, zoom);
    const b = latLngToWorldPixel(bounds.north, bounds.east, zoom);
    return worldPixelToLatLng((a.x + b.x) / 2, (a.y + b.y) / 2, zoom);
}

export function getMidLat(latLngs: [number, number][]): number {
    const bounds = getBounds(latLngs);
    return (bounds.south + bounds.north) / 2;
}

export function getGroundSpansMeters(bounds: MapBounds, lat: number): { x: number; y: number } {
    const cosLat = Math.cos((lat * Math.PI) / 180);
    return {
        x: Math.abs(bounds.east - bounds.west) * 111320 * cosLat,
        y: Math.abs(bounds.north - bounds.south) * 110574,
    };
}

/** Dimensions exactes de l'emprise en pixels à un zoom Leaflet donné. */
export function getBoundsPixelSize(bounds: MapBounds, zoom: number): { width: number; height: number } {
    const a = latLngToWorldPixel(bounds.south, bounds.west, zoom);
    const b = latLngToWorldPixel(bounds.north, bounds.east, zoom);
    return {
        width: Math.abs(b.x - a.x),
        height: Math.abs(b.y - a.y),
    };
}

// ── Découpage du tracé en tronçons ──────────────────────────────────────────
function haversineMeters(a: [number, number], b: [number, number]): number {
    const R = 6371000;
    const phi1 = (a[0] * Math.PI) / 180;
    const phi2 = (b[0] * Math.PI) / 180;
    const dPhi = phi2 - phi1;
    const dLambda = ((b[1] - a[1]) * Math.PI) / 180;
    const h = Math.sin(dPhi / 2) ** 2 + Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function interpolate(a: [number, number], b: [number, number], t: number): [number, number] {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/**
 * Ré-échantillonne une polyligne pour qu'aucune arête ne dépasse `stepMeters`.
 * Indispensable pour pouvoir couper un long segment rectiligne au milieu.
 */
function resampleLatLngs(latLngs: [number, number][], stepMeters: number): [number, number][] {
    if (latLngs.length < 2) return [...latLngs];

    let totalLength = 0;
    for (let i = 1; i < latLngs.length; i++) totalLength += haversineMeters(latLngs[i - 1], latLngs[i]);

    const MAX_POINTS = 4000;
    const safeStep = Math.max(stepMeters, totalLength / MAX_POINTS, 1);
    const out: [number, number][] = [latLngs[0]];

    for (let i = 1; i < latLngs.length; i++) {
        const from = latLngs[i - 1];
        const to = latLngs[i];
        const distance = haversineMeters(from, to);
        const steps = Math.max(1, Math.ceil(distance / safeStep));
        for (let s = 1; s <= steps; s++) {
            const point = s === steps ? to : interpolate(from, to, s / steps);
            const previous = out[out.length - 1];
            if (Math.abs(previous[0] - point[0]) > 1e-12 || Math.abs(previous[1] - point[1]) > 1e-12) {
                out.push(point);
            }
        }
    }
    return out.length >= 2 ? out : [...latLngs];
}

function makeChunk(latLngs: [number, number][], index: number, count: number): MapChunk {
    const bounds = getBounds(latLngs);
    return {
        latLngs,
        bounds,
        center: getBoundsCenter(bounds),
        index,
        count,
    };
}

function chunkRouteLength(latLngs: [number, number][]): number {
    let total = 0;
    for (let i = 1; i < latLngs.length; i++) {
        total += haversineMeters(latLngs[i - 1], latLngs[i]);
    }
    return total;
}

function chunkFitsWindow(
    latLngs: [number, number][],
    zoom: number,
    availableWidthPx: number,
    availableHeightPx: number,
): boolean {
    const size = getBoundsPixelSize(getBounds(latLngs), zoom);
    return size.width <= availableWidthPx && size.height <= availableHeightPx;
}

/**
 * Règle fondamentale : si deux tronçons voisins tiennent ensemble dans la
 * fenêtre à l'échelle demandée, on ne les sépare pas. On fusionne tant que
 * possible, avant de recourir à une découpe.
 */
function mergeAdjacentChunksIfFit(
    rawChunks: [number, number][][],
    zoom: number,
    availableWidthPx: number,
    availableHeightPx: number,
): [number, number][][] {
    const chunks = rawChunks.map((chunk) => [...chunk]);
    let changed = true;
    while (changed && chunks.length > 1) {
        changed = false;
        for (let i = 0; i < chunks.length - 1; i++) {
            const merged = [...chunks[i], ...chunks[i + 1].slice(1)];
            if (chunkFitsWindow(merged, zoom, availableWidthPx, availableHeightPx)) {
                chunks.splice(i, 2, merged);
                changed = true;
                break;
            }
        }
    }
    return chunks;
}

function buildChunksFromBoundaries(
    points: [number, number][],
    boundaries: number[],
): [number, number][][] {
    const chunks: [number, number][][] = [];
    for (let i = 0; i < boundaries.length - 1; i++) {
        const start = boundaries[i];
        const end = boundaries[i + 1];
        if (end <= start) continue;
        const slice = points.slice(start, end + 1);
        if (slice.length >= 2) chunks.push(slice);
    }
    return chunks;
}

/**
 * Après la découpe gloutonne, le dernier tronçon peut être minuscule (le
 * glouton remplit chaque page au maximum et laisse « ce qui reste »).
 * On répartit alors les points en tronçons de longueur équivalente, ce qui
 * supprime les fins de tracé ridicules. Si un tronçon équilibré ne tient pas
 * dans la fenêtre, on retombe sur une fusion locale des tronçons trop courts.
 */
function rebalanceShortChunks(
    rawChunks: [number, number][][],
    points: [number, number][],
    zoom: number,
    availableWidthPx: number,
    availableHeightPx: number,
    minChunkDistanceM: number,
): [number, number][][] {
    if (rawChunks.length <= 1) return rawChunks;

    const lengths = rawChunks.map(chunkRouteLength);
    if (lengths.every((length) => length >= minChunkDistanceM)) return rawChunks;

    const totalLength = lengths.reduce((sum, length) => sum + length, 0);
    const chunkCount = rawChunks.length;

    // Répartition équilibrée en `chunkCount` tronçons de même longueur.
    if (totalLength / chunkCount >= minChunkDistanceM) {
        const targets = Array.from(
            { length: chunkCount - 1 },
            (_, index) => (totalLength * (index + 1)) / chunkCount,
        );
        const boundaries: number[] = [0];
        let traveled = 0;
        let targetIndex = 0;
        for (let i = 1; i < points.length - 1 && targetIndex < targets.length; i++) {
            traveled += haversineMeters(points[i - 1], points[i]);
            while (
                targetIndex < targets.length
                && traveled >= targets[targetIndex]
            ) {
                const boundary = i;
                if (boundary > boundaries[boundaries.length - 1]) boundaries.push(boundary);
                targetIndex++;
            }
        }
        boundaries.push(points.length - 1);

        if (boundaries.length === chunkCount + 1) {
            const balanced = buildChunksFromBoundaries(points, boundaries);
            if (
                balanced.length === chunkCount
                && balanced.every((chunk) =>
                    chunkFitsWindow(chunk, zoom, availableWidthPx, availableHeightPx),
                )
            ) {
                return balanced;
            }
        }
    }

    // Repli : fusionner les tronçons trop courts avec un voisin si le résultat
    // tient encore dans la fenêtre à l'échelle demandée.
    const chunks = rawChunks.map((chunk) => [...chunk]);
    let changed = true;
    while (changed) {
        changed = false;
        for (let i = 0; i < chunks.length; i++) {
            if (chunkRouteLength(chunks[i]) >= minChunkDistanceM) continue;
            const neighbors = [
                i > 0 ? i - 1 : -1,
                i < chunks.length - 1 ? i + 1 : -1,
            ].filter((value) => value >= 0);
            // Fusionner d'abord avec le voisin le plus court.
            neighbors.sort(
                (a, b) => chunkRouteLength(chunks[a]) - chunkRouteLength(chunks[b]),
            );
            for (const neighbor of neighbors) {
                const first = Math.min(i, neighbor);
                const second = Math.max(i, neighbor);
                const merged = [...chunks[first], ...chunks[second].slice(1)];
                if (chunkFitsWindow(merged, zoom, availableWidthPx, availableHeightPx)) {
                    chunks.splice(first, 2, merged);
                    changed = true;
                    break;
                }
            }
            if (changed) break;
        }
    }
    return chunks;
}

/**
 * Découpe une polyligne en tronçons contigus tenant chacun dans la fenêtre
 * à l'échelle demandée. Un même sommet est partagé entre deux tronçons pour
 * garantir la continuité visuelle.
 */
export function splitRouteIntoMapChunks(
    latLngs: [number, number][],
    options: MapSplitOptions,
): MapChunk[] {
    if (!latLngs || latLngs.length < 2) {
        return [makeChunk(latLngs || [], 0, 1)];
    }

    const {
        scaleDenominator,
        widthPx,
        heightPx,
        paddingPx = DEFAULT_PADDING,
        enabled = true,
        maxChunks = 60,
        minChunkDistanceM = DEFAULT_MIN_CHUNK_DISTANCE_M,
    } = options;

    if (!enabled) {
        return [makeChunk(latLngs, 0, 1)];
    }

    const lat = getMidLat(latLngs);
    const zoom = calculateZoomForScale(scaleDenominator, lat);
    const mpp = metersPerPixelForScale(scaleDenominator);

    // La comparaison se fait en pixels Web Mercator au zoom réellement affiché :
    // c'est la seule façon de garantir que le tracé ne sorte jamais du cadre.
    const availableWidthPx = Math.max(24, Math.max(80, widthPx) - 2 * paddingPx - 2);
    const availableHeightPx = Math.max(24, Math.max(80, heightPx) - 2 * paddingPx - 2);

    const bounds = getBounds(latLngs);
    const size = getBoundsPixelSize(bounds, zoom);
    if (size.width <= availableWidthPx && size.height <= availableHeightPx) {
        return [makeChunk(latLngs, 0, 1)];
    }

    const resampled = resampleLatLngs(
        latLngs,
        (Math.min(availableWidthPx, availableHeightPx) * mpp) / 8,
    );

    let rawChunks: [number, number][][] = [];
    let current: [number, number][] = [resampled[0]];
    let firstPixel = latLngToWorldPixel(resampled[0][0], resampled[0][1], zoom);
    let currentMinX = firstPixel.x;
    let currentMaxX = firstPixel.x;
    let currentMinY = firstPixel.y;
    let currentMaxY = firstPixel.y;

    const fits = (minX: number, maxX: number, minY: number, maxY: number) =>
        maxX - minX <= availableWidthPx && maxY - minY <= availableHeightPx;

    for (let i = 1; i < resampled.length; i++) {
        const point = resampled[i];
        const pixel = latLngToWorldPixel(point[0], point[1], zoom);
        const nextMinX = Math.min(currentMinX, pixel.x);
        const nextMaxX = Math.max(currentMaxX, pixel.x);
        const nextMinY = Math.min(currentMinY, pixel.y);
        const nextMaxY = Math.max(currentMaxY, pixel.y);

        if (current.length >= 2 && !fits(nextMinX, nextMaxX, nextMinY, nextMaxY)) {
            rawChunks.push(current);
            const last = current[current.length - 1];
            const lastPixel = latLngToWorldPixel(last[0], last[1], zoom);
            current = [last, point];
            currentMinX = Math.min(lastPixel.x, pixel.x);
            currentMaxX = Math.max(lastPixel.x, pixel.x);
            currentMinY = Math.min(lastPixel.y, pixel.y);
            currentMaxY = Math.max(lastPixel.y, pixel.y);
        } else {
            current.push(point);
            currentMinX = nextMinX;
            currentMaxX = nextMaxX;
            currentMinY = nextMinY;
            currentMaxY = nextMaxY;
        }
    }

    if (current.length >= 2 || rawChunks.length === 0) {
        rawChunks.push(current);
    }

    // Éviter les tronçons ridicules (départ et arrivée côte à côte) : on
    // rééquilibre la découpe ou on fusionne avec un voisin.
    rawChunks = rebalanceShortChunks(
        rawChunks,
        resampled,
        zoom,
        availableWidthPx,
        availableHeightPx,
        minChunkDistanceM,
    );

    // Deux tronçons voisins qui tiennent ensemble ne doivent jamais rester
    // séparés : on tente toutes les fusions adjacentes avant la pagination.
    rawChunks = mergeAdjacentChunksIfFit(
        rawChunks,
        zoom,
        availableWidthPx,
        availableHeightPx,
    );

    // Garde-fou : si un tracé démesuré produit trop de tronçons, on fusionne
    // uniquement les paires dont le résultat tient encore à l'échelle demandée.
    // On ne fusionne jamais au détriment du cadrage (aucun débordement).
    while (rawChunks.length > maxChunks && rawChunks.length > 1) {
        const lengths = rawChunks.map((chunk) => {
            let length = 0;
            for (let j = 1; j < chunk.length; j++) {
                length += haversineMeters(chunk[j - 1], chunk[j]);
            }
            return length;
        });
        const order = lengths
            .map((length, index) => ({ length, index }))
            .sort((a, b) => a.length - b.length);

        let mergedAny = false;
        for (const candidate of order) {
            for (const neighbor of [candidate.index - 1, candidate.index + 1]) {
                if (neighbor < 0 || neighbor >= rawChunks.length) continue;
                const first = Math.min(candidate.index, neighbor);
                const second = Math.max(candidate.index, neighbor);
                const merged = [...rawChunks[first], ...rawChunks[second].slice(1)];
                const mergedSize = getBoundsPixelSize(getBounds(merged), zoom);
                if (mergedSize.width <= availableWidthPx && mergedSize.height <= availableHeightPx) {
                    rawChunks.splice(first, 2, merged);
                    mergedAny = true;
                    break;
                }
            }
            if (mergedAny) break;
        }
        if (!mergedAny) break;
    }

    const count = rawChunks.length;
    return rawChunks.map((chunk, index) => makeChunk(chunk, index, count));
}

// ── Calcul du layout final (dimensions, échelle, tronçons) ──────────────────
export function computeMapLayout(
    latLngs: [number, number][],
    options: MapLayoutOptions = {},
): MapLayout {
    const safeLatLngs = latLngs && latLngs.length >= 2 ? latLngs : [];
    const availableWidth = Math.max(
        160,
        Math.round(options.availableWidth || DEFAULT_AVAILABLE_WIDTH),
    );
    const minWidth = Math.min(availableWidth, options.minWidthPx ?? DEFAULT_MIN_WIDTH);
    const minHeight = options.minHeightPx ?? DEFAULT_MIN_HEIGHT;
    const maxHeight = Math.max(minHeight, options.maxHeightPx ?? options.height ?? DEFAULT_MAX_HEIGHT);

    const lat = options.latForScale ?? getMidLat(safeLatLngs);
    const bounds = getBounds(safeLatLngs);
    const spans = getGroundSpansMeters(bounds, lat);
    const padding = options.paddingPx ?? DEFAULT_PADDING;

    // Échelle : nommée, « auto » (ajustée pour un bloc unique) ou défaut 1:25 000.
    const explicitDenominator = scaleDenominatorFromName(options.scaleName);
    let denominator: number;
    if (explicitDenominator) {
        denominator = explicitDenominator;
    } else if (options.scaleName === 'auto') {
        const usableWidth = Math.max(40, availableWidth - 2 * padding);
        const usableHeight = Math.max(40, maxHeight - 2 * padding);
        const requiredMpp = Math.max(spans.x / usableWidth, spans.y / usableHeight, 0.01);
        const requiredDenominator = requiredMpp / METERS_PER_PIXEL_AT_96DPI;
        const fitting = MAP_SCALE_OPTIONS.find((option) => option.denominator >= requiredDenominator);
        denominator = fitting?.denominator ?? MAP_SCALE_OPTIONS[MAP_SCALE_OPTIONS.length - 1].denominator;
    } else {
        denominator = scaleDenominatorFromName(DEFAULT_MAP_SCALE) ?? 25000;
    }

    // Fenêtre de découpe : largeur choisie (ou disponible), hauteur max.
    const splitWidth = Math.min(
        availableWidth,
        Math.max(160, Math.round(options.width || availableWidth)),
    );
    const splitHeight = Math.min(
        maxHeight,
        Math.max(160, Math.round(options.height || maxHeight)),
    );

    const chunks = splitRouteIntoMapChunks(safeLatLngs, {
        scaleDenominator: denominator,
        widthPx: splitWidth,
        heightPx: splitHeight,
        paddingPx: padding,
        enabled: options.split !== false && safeLatLngs.length >= 2,
        minChunkDistanceM: options.minChunkDistanceM,
    });

    const zoom = calculateZoomForScale(denominator, lat);
    let maxNeededWidth = minWidth;
    let maxNeededHeight = minHeight;
    for (const chunk of chunks) {
        // Dimension exacte en pixels Mercator : aucun débordement possible.
        const chunkSize = getBoundsPixelSize(chunk.bounds, zoom);
        maxNeededWidth = Math.max(maxNeededWidth, Math.ceil(chunkSize.width) + 2 * padding + 2);
        maxNeededHeight = Math.max(maxNeededHeight, Math.ceil(chunkSize.height) + 2 * padding + 2);
    }

    // Par défaut, la carte occupe toute la largeur utile de la page ; la hauteur
    // s'ajuste pour contenir le tronçon sans jamais réduire l'échelle.
    const width = options.width
        ? Math.min(availableWidth, Math.max(minWidth, Math.round(options.width)))
        : Math.max(minWidth, availableWidth);
    const height = options.height
        ? Math.min(maxHeight, Math.max(minHeight, Math.round(options.height)))
        : Math.min(maxHeight, Math.max(minHeight, Math.round(maxNeededHeight)));

    return {
        chunks,
        width,
        height,
        zoom,
        scaleDenominator: denominator,
        scaleLabel: formatScaleLabel(denominator),
        lat,
        geoRatio: spans.x > 0 ? spans.y / spans.x : 1,
    };
}

/** Compatibilité avec les appels historiques (exports HTML / SVG). */
export function calculateSmartMapDimensions(
    latLngs: [number, number][],
    containerWidth: number = DEFAULT_AVAILABLE_WIDTH,
    scaleName: string = DEFAULT_MAP_SCALE,
): SmartMapDimensions {
    if (!latLngs || latLngs.length < 2) {
        return {
            width: containerWidth,
            height: 280,
            visualRatio: Math.round((containerWidth / 280) * 100) / 100,
            geoRatio: 1,
        };
    }
    const layout = computeMapLayout(latLngs, {
        availableWidth: containerWidth,
        scaleName,
        split: false,
    });
    return {
        width: layout.width,
        height: layout.height,
        visualRatio: Math.round((layout.width / layout.height) * 100) / 100,
        geoRatio: Math.round(layout.geoRatio * 100) / 100,
    };
}

export function calculateSmartMapHeight(
    latLngs: [number, number][],
    scaleName: string = DEFAULT_MAP_SCALE,
    canonicalWidth: number = DEFAULT_AVAILABLE_WIDTH,
): number {
    return calculateSmartMapDimensions(latLngs, canonicalWidth, scaleName).height;
}
