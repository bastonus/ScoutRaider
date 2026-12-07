// ── Map Configuration & Metadata ──────────────────────────────────────────────

export interface ProviderMeta {
    name: string;
    logo?: string;
    preview?: string;
    description: string;
    website?: string;
}

export const PROVIDERS: Record<string, ProviderMeta> = {
    'IGN': {
        name: 'IGN France',
        logo: './assets/IGN_logo.svg',
        preview: './assets/preview_plan_ign.png',
        description: "L'Institut National de l'Information Géographique et Forestière est la référence pour la cartographie française (Scan 25, Cassini, Orthophotos).",
        website: 'https://www.ign.fr'
    },
    'Mapy.cz': {
        name: 'Mapy.cz (Seznam)',
        logo: './assets/logo_mapy_white.svg',
        preview: 'https://napoveda.seznam.cz/wp-content/uploads/2021/04/turisticka.png',
        description: "Service cartographique de Seznam.cz, offrant les meilleures cartes outdoor et sentiers de randonnée en Europe.",
        website: 'https://mapy.cz'
    },
    'OSM': {
        name: 'OpenStreetMap',
        logo: './assets/logo_osm_white.svg',
        preview: './assets/preview_osm.png',
        description: "Projet de cartographie collaborative mondiale. Gratuit, libre et constamment mis à jour par la communauté.",
        website: 'https://www.openstreetmap.org'
    }
};

export const CUSTOM_PROVIDER: ProviderMeta = {
    name: 'Fond personnalisé',
    description: "Flux cartographique ajouté manuellement (WMTS, XYZ ou WMS).",
};

export type MapLayerType = 'xyz' | 'wms';

export interface MapLayer {
    url: string;
    attribution: string;
    maxZoom: number;
    category: string;
    provider: string;
    needsKey?: boolean;
    preview?: string;
    isFavorite?: boolean;
    isSatellite?: boolean;
    serviceLabel?: string;
    /** Libellé affiché ; à défaut, l'identifiant de la couche est utilisé. */
    label?: string;
    /** 'xyz' (WMTS/XYZ avec {z}/{x}/{y}) ou 'wms' (GetMap avec LAYERS). */
    type?: MapLayerType;
    wmsLayer?: string;
    wmsVersion?: string;
    wmsFormat?: string;
    wmsTransparent?: boolean;
    isCustom?: boolean;
}

export const MAP_LAYERS: Record<string, MapLayer> = {
    // ── IGN (Public) ─────────────────────────────────────────────────────────
    'PLAN.IGN': {
        url: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
        attribution: '© IGN',
        maxZoom: 19, category: 'IGN', provider: 'IGN', needsKey: false,
        preview: './assets/preview_plan_ign.png'
    },
    'SAT.IGN': {
        url: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
        attribution: '© IGN',
        maxZoom: 19, category: 'IGN', provider: 'IGN', needsKey: false,
        preview: './assets/preview_sat_ign.jpg',
        isSatellite: true
    },
    'CADASTRE': {
        url: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=CADASTRALPARCELS.PARCELLAIRE_EXPRESS&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
        attribution: '© IGN (Cadastre)',
        maxZoom: 19, category: 'IGN', provider: 'IGN', needsKey: false,
        preview: './assets/preview_cadastre.png'
    },
    'PENTES': {
        url: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=ELEVATION.SLOPES&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
        attribution: '© IGN (Pentes)',
        maxZoom: 19, category: 'IGN', provider: 'IGN', needsKey: false,
        preview: './assets/preview_pentes.jpg'
    },
    // Miroir communautaire IGN TOP 25 (tuiles GeoWebCache : plus rapide et plus
    // fiable que le WMS direct, qui renvoie des tuiles blanches après le zoom 5).
    'TOP25.IGN': {
        url: 'https://ign.silverhorse.fr/geoserver/gwc/service/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=ign:france_25k&STYLE=&FORMAT=image/png&TILEMATRIXSET=EPSG:900913&TILEMATRIX=EPSG:900913:{z}&TILEROW={y}&TILECOL={x}',
        attribution: '© IGN — TOP 25 (ign.silverhorse.fr)',
        maxZoom: 15, category: 'IGN', provider: 'IGN', needsKey: false,
        preview: './assets/ign_scan25_preview.png',
        serviceLabel: 'WMTS miroir (GeoWebCache)'
    },

    // ── IGN (Privé - Community) ─────────────────────────────────────────────
    'SCAN_EXPRESS': {
        url: 'https://data.geopf.fr/private/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=GEOGRAPHICALGRIDSYSTEMS.MAPS.SCAN-EXPRESS.CLASSIQUE&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&apikey={key}',
        attribution: '© IGN (Scan Express)',
        maxZoom: 18, category: 'IGN (Privé)', provider: 'IGN', needsKey: true,
        preview: './assets/ign_scan25_preview.png'
    },

    // ── IGN (Privé - Community) ─────────────────────────────────────────────
    'SCAN25': {
        url: 'https://data.geopf.fr/private/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=GEOGRAPHICALGRIDSYSTEMS.MAPS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&apikey={key}',
        attribution: '© IGN (Scan 25/100)',
        maxZoom: 18, category: 'IGN (Privé)', provider: 'IGN', needsKey: true,
        preview: './assets/ign_scan25_preview.png',
        isFavorite: true
    },
    'CASSINI': {
        url: 'https://data.geopf.fr/private/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=GEOGRAPHICALGRIDSYSTEMS.CASSINI&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&apikey={key}',
        attribution: '© IGN (Cassini)',
        maxZoom: 15, category: 'IGN (Privé)', provider: 'IGN', needsKey: true,
        preview: './assets/ign_cassini_preview.jpg'
    },
    'SCAN50_1950': {
        url: 'https://data.geopf.fr/private/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=GEOGRAPHICALGRIDSYSTEMS.1950SCAN50&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&apikey={key}',
        attribution: '© IGN (Scan 50 - 1950)',
        maxZoom: 16, category: 'IGN (Privé)', provider: 'IGN', needsKey: true,
        preview: './assets/vignette_scan50_1950.jpg'
    },

    // ── OpenStreetMap ────────────────────────────────────────────────────────
    'OSM': {
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '© OSM',
        maxZoom: 19, category: 'OpenStreetMap', provider: 'OSM', needsKey: false,
        preview: './assets/preview_osm.png'
    },
    'CYCLOSM': {
        url: 'https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png',
        attribution: '© CyclOSM | OSM',
        maxZoom: 19, category: 'OpenStreetMap', provider: 'OSM', needsKey: false,
        preview: './assets/preview_cyclosm.png'
    },
    'OPENTOPOMAP': {
        url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
        attribution: '© OpenTopoMap | OSM',
        maxZoom: 17, category: 'OpenStreetMap', provider: 'OSM', needsKey: false,
        preview: './assets/preview_opentopomap.png'
    },

    // ── Mapy.cz ──────────────────────────────────────────────────────────────
    'MAPY_OUTDOOR': {
        url: 'https://api.mapy.cz/v1/maptiles/outdoor/256/{z}/{x}/{y}?apikey={key}',
        attribution: '© Mapy.cz | OSM',
        maxZoom: 19, category: 'Mapy.cz', provider: 'Mapy.cz', needsKey: true,
        preview: './assets/vignette_mapy_outdoor.png',
        isFavorite: true
    },
    'MAPY_WINTER': {
        url: 'https://api.mapy.cz/v1/maptiles/winter/256/{z}/{x}/{y}?apikey={key}',
        attribution: '© Mapy.cz | OSM',
        maxZoom: 19, category: 'Mapy.cz', provider: 'Mapy.cz', needsKey: true,
        preview: './assets/vignette_mapy_winter.png'
    },
    'MAPY_SAT': {
        url: 'https://api.mapy.cz/v1/maptiles/aerial/256/{z}/{x}/{y}?apikey={key}',
        attribution: '© Mapy.cz',
        maxZoom: 19, category: 'Mapy.cz', provider: 'Mapy.cz', needsKey: true,
        preview: './assets/vignette_mapy_sat.jpg',
        isSatellite: true
    },
    'MAPY_BASIC': {
        url: 'https://api.mapy.cz/v1/maptiles/basic/256/{z}/{x}/{y}?apikey={key}',
        attribution: '© Mapy.cz | OSM',
        maxZoom: 19, category: 'Mapy.cz', provider: 'Mapy.cz', needsKey: true,
        preview: './assets/vignette_mapy_basic.png',
        isFavorite: true
    }
};

// ── Couches personnalisées (persistées dans localStorage) ────────────────────
// Elles sont fusionnées avec MAP_LAYERS pour le rendu, les listes et l'export.

const CUSTOM_LAYERS_STORAGE_KEY = 'scoutraider_custom_map_layers_v1';
const mapLayersListeners = new Set<() => void>();

function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function canUseLocalStorage(): boolean {
    try {
        return typeof window !== 'undefined' && !!window.localStorage;
    } catch {
        return false;
    }
}

function sanitizeCustomLayer(raw: unknown): MapLayer | null {
    if (!isPlainRecord(raw)) return null;

    const url = typeof raw.url === 'string' ? raw.url.trim() : '';
    if (!url || !/^https?:\/\//i.test(url)) return null;

    const type: MapLayerType = raw.type === 'wms' ? 'wms' : 'xyz';
    const wmsLayer = typeof raw.wmsLayer === 'string' ? raw.wmsLayer.trim() : '';

    if (type === 'xyz' && !(url.includes('{z}') && url.includes('{x}') && url.includes('{y}'))) {
        return null;
    }
    if (type === 'wms' && !wmsLayer) return null;

    const rawMaxZoom = Number(raw.maxZoom);
    const maxZoom = Number.isFinite(rawMaxZoom)
        ? Math.min(24, Math.max(1, Math.round(rawMaxZoom)))
        : 18;

    const wmsVersion = raw.wmsVersion === '1.1.1' ? '1.1.1' : '1.3.0';
    const wmsFormat = typeof raw.wmsFormat === 'string' && raw.wmsFormat.trim()
        ? raw.wmsFormat.trim()
        : 'image/png';

    return {
        url,
        attribution: typeof raw.attribution === 'string' && raw.attribution.trim()
            ? raw.attribution.trim()
            : '© Carte personnalisée',
        maxZoom,
        category: 'Personnalisé',
        provider: 'custom',
        needsKey: false,
        label: typeof raw.label === 'string' && raw.label.trim()
            ? raw.label.trim()
            : 'Fond personnalisé',
        type,
        wmsLayer: type === 'wms' ? wmsLayer : undefined,
        wmsVersion: type === 'wms' ? wmsVersion : undefined,
        wmsFormat: type === 'wms' ? wmsFormat : undefined,
        wmsTransparent: type === 'wms' ? raw.wmsTransparent === true : undefined,
        serviceLabel: type === 'wms' ? 'Service WMS personnalisé' : 'Service de tuiles personnalisé',
        isCustom: true,
    };
}

function readCustomLayers(): Record<string, MapLayer> {
    if (!canUseLocalStorage()) return {};
    try {
        const stored = window.localStorage.getItem(CUSTOM_LAYERS_STORAGE_KEY);
        if (!stored) return {};
        const parsed: unknown = JSON.parse(stored);
        if (!isPlainRecord(parsed)) return {};

        const result: Record<string, MapLayer> = {};
        for (const [id, raw] of Object.entries(parsed)) {
            if (!/^CUSTOM_[A-Z0-9_]+$/.test(id)) continue;
            const layer = sanitizeCustomLayer(raw);
            if (layer) result[id] = layer;
        }
        return result;
    } catch {
        return {};
    }
}

let customLayers: Record<string, MapLayer> = readCustomLayers();
let cachedMergedLayers: Record<string, MapLayer> | null = null;

function notifyMapLayersChanged(): void {
    cachedMergedLayers = null;
    mapLayersListeners.forEach((listener) => {
        try {
            listener();
        } catch {
            // Un abonné défaillant ne doit pas casser les autres.
        }
    });
}

function persistCustomLayers(): void {
    if (!canUseLocalStorage()) return;
    try {
        window.localStorage.setItem(CUSTOM_LAYERS_STORAGE_KEY, JSON.stringify(customLayers));
    } catch {
        // Quota dépassé ou stockage indisponible : les couches restent en mémoire.
    }
}

export function subscribeMapLayers(listener: () => void): () => void {
    mapLayersListeners.add(listener);
    return () => { mapLayersListeners.delete(listener); };
}

/** Toutes les couches : intégrées + personnalisées. Référence stable. */
export function getMapLayers(): Record<string, MapLayer> {
    if (!cachedMergedLayers) {
        cachedMergedLayers = { ...MAP_LAYERS, ...customLayers };
    }
    return cachedMergedLayers;
}

/** Résout une couche par identifiant, avec repli sur le fond IGN Plan. */
export function getMapLayer(id: string): MapLayer {
    return getMapLayers()[id] || MAP_LAYERS['PLAN.IGN'];
}

function slugifyMapId(value: string): string {
    const slug = value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 40);
    return slug || 'FOND';
}

export interface CustomMapLayerInput {
    label: string;
    url: string;
    type: MapLayerType;
    maxZoom: number;
    attribution: string;
    wmsLayer?: string;
    wmsVersion?: string;
    wmsFormat?: string;
    wmsTransparent?: boolean;
}

export function addCustomMapLayer(input: CustomMapLayerInput): { id: string; layer: MapLayer } {
    const baseId = `CUSTOM_${slugifyMapId(input.label)}`;
    let id = baseId;
    let suffix = 2;
    while (getMapLayers()[id]) {
        id = `${baseId}_${suffix}`;
        suffix += 1;
    }

    const layer = sanitizeCustomLayer({
        ...input,
        category: 'Personnalisé',
        provider: 'custom',
        needsKey: false,
        isCustom: true,
    });
    if (!layer) {
        throw new Error('Configuration de fond de carte invalide.');
    }

    customLayers = { ...customLayers, [id]: layer };
    persistCustomLayers();
    notifyMapLayersChanged();
    return { id, layer };
}

export function removeCustomMapLayer(id: string): boolean {
    if (!customLayers[id]) return false;
    const next = { ...customLayers };
    delete next[id];
    customLayers = next;
    persistCustomLayers();
    notifyMapLayersChanged();
    return true;
}
