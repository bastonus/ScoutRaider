import { type ScoutMapFxId } from './ScoutMapEffects';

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
        description: "L'IGN est la référence cartographique française. Plan, orthophotos, cadastre et cartes historiques (Cassini, État-Major, Scan 50) sont en libre accès via la Géoplateforme ; seul le Scan 25 nécessite une clé.",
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
    },
    'Refuges.info': {
        name: 'Refuges.info (MRI)',
        logo: './assets/logo_osm_white.svg',
        preview: 'https://maps.refuges.info/hiking/15/16638/11334.png',
        description: "Carte topographique de randonnée libre basée sur OpenStreetMap, avec courbes de niveau, ombrage du relief, sentiers et refuges — alternative gratuite au Scan 25.",
        website: 'https://maps.refuges.info'
    },
    'Esri': {
        name: 'Esri World Imagery',
        description: "Imagerie satellite mondiale haute résolution fournie par Esri / Maxar / Earthstar Geographics, en libre accès sans clé API.",
        website: 'https://www.esri.com'
    },
    'Waymarked Trails': {
        name: 'Waymarked Trails',
        logo: './assets/logo_osm_white.svg',
        description: "Surcouche transparente des itinéraires de randonnée pédestre balisés (GR, GRP, PR) issus d'OpenStreetMap.",
        website: 'https://hiking.waymarkedtrails.org'
    }
};

export const CUSTOM_PROVIDER: ProviderMeta = {
    name: 'Fond personnalisé',
    description: "Flux cartographique ajouté manuellement (WMTS, XYZ ou WMS).",
};

export type MapLayerType = 'xyz' | 'wms';

/** Paramètres de filtres et d'affichage d'une couche (inspirés de ScoutMap). */
export interface MapLayerFilterOptions {
    /** Zoom minimum d'affichage (ex. 12 pour Courbes de niveau / Cadastre). */
    minZoom?: number;
    /** Opacité par défaut lorsqu'utilisée en surcouche (0 à 1). */
    defaultOpacity?: number;
    /** Décalage de netteté (zoomOffset, ex. 0, 1, 2). */
    zoomOffset?: number;
    /** Filtres CSS optionnels (1 = neutre pour brightness/contrast/saturate). */
    brightness?: number;
    contrast?: number;
    saturate?: number;
    grayscale?: number;
    sepia?: number;
    hueRotate?: number;
    invert?: number;
}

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
    /** Indique une couche transparente utilisable en surcouche sans masquer le fond. */
    isTransparent?: boolean;
    /** Indique une couche principalement conçue comme surcouche. */
    isOverlay?: boolean;
    /** Indique un calque cartographique procédural dessiné à la plume depuis les données IGN. */
    isProcedural?: boolean;
    proceduralType?: 'relief' | 'forest' | 'water';
    /** Indique un effet visuel ScoutMap traité comme une couche indépendante. */
    isEffect?: boolean;
    effectId?: ScoutMapFxId;
    /** Paramètres de filtres et d'affichage associés à la couche. */
    filters?: MapLayerFilterOptions;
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
    // ── IGN (Public) & Équivalent Scan 25 libre ──────────────────────────────
    'PLAN.IGN': {
        url: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
        attribution: '© IGN',
        maxZoom: 19, category: 'IGN', provider: 'IGN', needsKey: false,
        preview: './assets/preview_plan_ign.png'
    },
    'REFUGES_INFO': {
        url: 'https://maps.refuges.info/hiking/{z}/{x}/{y}.png',
        attribution: '© Maps.Refuges.info | OSM',
        maxZoom: 18, category: 'Rando & Scan 25', provider: 'Refuges.info', needsKey: false,
        label: 'Carte Topo Rando (Refuges.info)',
        preview: 'https://maps.refuges.info/hiking/15/16638/11334.png',
        isFavorite: true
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
        isTransparent: true, isOverlay: true,
        filters: { minZoom: 12, defaultOpacity: 0.85 },
        preview: './assets/preview_cadastre.png'
    },
    'PENTES': {
        url: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=ELEVATION.SLOPES&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
        attribution: '© IGN (Pentes)',
        maxZoom: 19, category: 'IGN', provider: 'IGN', needsKey: false,
        isOverlay: true,
        filters: { minZoom: 6, defaultOpacity: 0.5 },
        preview: './assets/preview_pentes.jpg'
    },
    'COURBES_NIVEAU': {
        url: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=ELEVATION.CONTOUR.LINE&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
        attribution: '© IGN (Courbes de niveau)',
        label: 'Courbes de niveau (IGN)',
        maxZoom: 18, category: 'IGN', provider: 'IGN', needsKey: false,
        isTransparent: true, isOverlay: true,
        filters: { minZoom: 12, defaultOpacity: 0.9 },
        preview: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=ELEVATION.CONTOUR.LINE&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX=14&TILEROW=5824&TILECOL=8382'
    },
    'LIDAR_HD': {
        url: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.SHADOW&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
        attribution: '© IGN (Relief LiDAR HD)',
        label: 'Relief LiDAR HD (IGN)',
        maxZoom: 18, category: 'IGN', provider: 'IGN', needsKey: false,
        isTransparent: true, isOverlay: true,
        filters: { defaultOpacity: 0.55 },
        preview: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.SHADOW&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX=14&TILEROW=5824&TILECOL=8382'
    },
    // ── Calques à la plume (données IGN réelles, portés de ScoutMap) ────────
    'CALQUE_RELIEF': {
        url: 'https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json',
        attribution: '© IGN (Altimétrie) · Rendu ScoutMap',
        label: 'Reliefs à la plume',
        maxZoom: 19, category: 'Calques à la plume', provider: 'IGN', needsKey: false,
        isTransparent: true, isOverlay: true, isProcedural: true, proceduralType: 'relief',
        filters: { defaultOpacity: 0.88 },
        preview: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 48"><rect width="72" height="48" rx="7" fill="#f3e9cf"/><g fill="#f8f0da" stroke="#4a3418" stroke-width="1.3" stroke-linejoin="round"><path d="M6 36L20 14L34 36Z"/><path d="M30 38L47 10L64 38Z"/><path d="M0 40C12 33 20 41 30 37S52 41 72 36V48H0Z" fill="#efe4c6" stroke="none"/></g><g stroke="#4a3418" stroke-width=".9" opacity=".75"><path d="M20 14L24 35M20 14L16 33M47 10L52 36M47 10L42 35M47 10L57 36"/></g></svg>')}`
    },
    'CALQUE_FORET': {
        url: 'https://data.geopf.fr/wfs/ows?TYPENAMES=BDTOPO_V3:zone_de_vegetation',
        attribution: '© IGN (BD TOPO) · Rendu ScoutMap',
        label: 'Forêts à la plume',
        maxZoom: 19, category: 'Calques à la plume', provider: 'IGN', needsKey: false,
        isTransparent: true, isOverlay: true, isProcedural: true, proceduralType: 'forest',
        filters: { defaultOpacity: 0.88 },
        preview: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 48"><rect width="72" height="48" rx="7" fill="#e9efd6"/><g stroke="#2c4a1c" stroke-width="1" stroke-linejoin="round"><g fill="#6aa04c"><path d="M14 36L20 20L26 36Z"/><path d="M30 38L38 16L46 38Z"/><path d="M50 35L56 21L62 35Z"/></g><g fill="#4d8636"><path d="M8 40L13 29L18 40Z"/><path d="M44 41L50 29L56 41Z"/><path d="M58 42L63 32L68 42Z"/></g></g><g stroke="#5a3a1a" stroke-width="1.6"><path d="M20 36V40M38 38V42M56 35V39"/></g></svg>')}`
    },
    'CALQUE_EAU': {
        url: 'https://data.geopf.fr/wfs/ows?TYPENAMES=BDTOPO_V3:troncon_hydrographique',
        attribution: '© IGN (BD TOPO) · Rendu ScoutMap',
        label: 'Rivières et lacs à la plume',
        maxZoom: 19, category: 'Calques à la plume', provider: 'IGN', needsKey: false,
        isTransparent: true, isOverlay: true, isProcedural: true, proceduralType: 'water',
        filters: { defaultOpacity: 0.88 },
        preview: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 48"><rect width="72" height="48" rx="7" fill="#f1ecd9"/><path d="M-2 14C14 6 22 22 38 16S60 8 74 18" fill="none" stroke="#2c5d8f" stroke-width="3.2" stroke-linecap="round"/><path d="M-2 14C14 6 22 22 38 16S60 8 74 18" fill="none" stroke="#9cc4e8" stroke-width="1.2" stroke-linecap="round"/><path d="M14 33C14 28 24 26 32 29C40 32 38 41 28 42C18 43 14 38 14 33Z" fill="#a9cbe8" stroke="#2c5d8f" stroke-width="1.5"/><g stroke="#2c5d8f" stroke-width=".8" opacity=".7"><path d="M18 33H31M19 37H33"/></g></svg>')}`
    },
    // ── Effets visuels sur la carte (traités comme des couches, ScoutMap) ────
    'EFX_PARCH': {
        url: 'effect://parch',
        attribution: 'Effet ScoutMap · Teinte ancienne, fibres et taches discrètes',
        label: 'Parchemin',
        maxZoom: 22, category: 'Effets', provider: 'IGN', needsKey: false,
        isTransparent: true, isOverlay: true, isEffect: true, effectId: 'parch',
        filters: { defaultOpacity: 0.6 },
        preview: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 48"><rect width="72" height="48" rx="6" fill="#e6d3a7"/><path d="M0 32C18 26 36 38 72 28V48H0Z" fill="#c7bc8e"/><path d="M44 0C40 16 52 24 48 48" stroke="#c8a85c" stroke-width="2.5" fill="none"/><rect x="10" y="16" width="7" height="5" fill="#9c8459"/></svg>')}`
    },
    'EFX_CRUMPLE': {
        url: 'effect://crumple',
        attribution: 'Effet ScoutMap · Froissures en relief',
        label: 'Papier froissé',
        maxZoom: 22, category: 'Effets', provider: 'IGN', needsKey: false,
        isTransparent: true, isOverlay: true, isEffect: true, effectId: 'crumple',
        filters: { defaultOpacity: 0.5 },
        preview: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 48"><rect width="72" height="48" rx="6" fill="#eceae0"/><path d="M0 14L24 22L48 10L72 20M8 44L30 28L54 38L72 26" stroke="#b5b1a4" stroke-width="1.4" fill="none"/><path d="M0 15L24 23L48 11L72 21" stroke="#fff" stroke-width="1" fill="none" opacity=".8"/></svg>')}`
    },
    'EFX_FOLD': {
        url: 'effect://fold',
        attribution: 'Effet ScoutMap · Plis marqués, presque déchirés',
        label: 'Carte pliée',
        maxZoom: 22, category: 'Effets', provider: 'IGN', needsKey: false,
        isTransparent: true, isOverlay: true, isEffect: true, effectId: 'fold',
        filters: { defaultOpacity: 0.75 },
        preview: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 48"><rect width="72" height="48" rx="6" fill="#f1efe4"/><path d="M0 32C18 26 36 38 72 28V48H0Z" fill="#cfe3b7"/><path d="M18 0V48M36 0V48M54 0V48M0 24H72" stroke="#4a3719" stroke-opacity=".5" stroke-width="1.3"/><path d="M19 0V48M37 0V48M55 0V48M0 25H72" stroke="#fff" stroke-opacity=".8" stroke-width="1.2"/></svg>')}`
    },
    'EFX_EDGE': {
        url: 'effect://edge',
        attribution: 'Effet ScoutMap · Bords sombres et abîmés',
        label: 'Bords vieillis',
        maxZoom: 22, category: 'Effets', provider: 'IGN', needsKey: false,
        isTransparent: true, isOverlay: true, isEffect: true, effectId: 'edge',
        filters: { defaultOpacity: 0.6 },
        preview: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 48"><rect width="72" height="48" rx="6" fill="#f1efe4"/><rect x="2" y="2" width="68" height="44" rx="5" fill="none" stroke="#4a2c0c" stroke-width="5" stroke-opacity=".7"/></svg>')}`
    },
    'EFX_BW': {
        url: 'effect://bw',
        attribution: 'Effet ScoutMap · Photocopie en niveaux de gris',
        label: 'Noir et blanc',
        maxZoom: 22, category: 'Effets', provider: 'IGN', needsKey: false,
        isTransparent: true, isOverlay: true, isEffect: true, effectId: 'bw',
        filters: { defaultOpacity: 1 },
        preview: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 48"><rect width="72" height="48" rx="6" fill="#e5e5e5"/><path d="M0 32C18 26 36 38 72 28V48H0Z" fill="#c4c4c4"/><path d="M44 0C40 16 52 24 48 48" stroke="#999" stroke-width="2.5" fill="none"/><path d="M0 14C22 10 38 20 72 12" stroke="#777" stroke-width="1.5" fill="none"/></svg>')}`
    },
    'EFX_FADE': {
        url: 'effect://fade',
        attribution: 'Effet ScoutMap · Couleurs adoucies',
        label: 'Délavé',
        maxZoom: 22, category: 'Effets', provider: 'IGN', needsKey: false,
        isTransparent: true, isOverlay: true, isEffect: true, effectId: 'fade',
        filters: { defaultOpacity: 0.5 },
        preview: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 48"><rect width="72" height="48" rx="6" fill="#f4f3ee"/><path d="M0 32C18 26 36 38 72 28V48H0Z" fill="#dce5d2"/><path d="M44 0C40 16 52 24 48 48" stroke="#efe2bc" stroke-width="2.5" fill="none"/></svg>')}`
    },
    // ── IGN historique (libre accès via la Géoplateforme) ────────────────────
    'CASSINI': {
        url: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=AN-IGNF_GEOGRAPHICALGRIDSYSTEMS.CASSINI&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
        attribution: '© IGN (Cassini)',
        maxZoom: 14, category: 'IGN', provider: 'IGN', needsKey: false,
        preview: './assets/ign_cassini_preview.jpg'
    },
    'CASSINI_BNF': {
        url: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=BNF-IGNF_GEOGRAPHICALGRIDSYSTEMS.CASSINI&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
        attribution: '© IGN / BnF (Cassini XVIIIe)',
        label: 'Cassini BnF (XVIIIe)',
        maxZoom: 14, category: 'IGN', provider: 'IGN', needsKey: false,
        preview: './assets/ign_cassini_preview.jpg'
    },
    'SCAN50_1950': {
        url: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=GEOGRAPHICALGRIDSYSTEMS.MAPS.SCAN50.1950&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
        attribution: '© IGN (Scan 50 - 1950)',
        maxZoom: 15, category: 'IGN', provider: 'IGN', needsKey: false,
        preview: './assets/vignette_scan50_1950.jpg'
    },
    'PHOTO_1950': {
        url: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=ORTHOIMAGERY.ORTHOPHOTOS.1950-1965&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
        attribution: '© IGN (Photos aériennes 1950-65)',
        label: 'Photos aériennes 1950-65',
        maxZoom: 18, category: 'IGN', provider: 'IGN', needsKey: false,
        isSatellite: true,
        preview: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=ORTHOIMAGERY.ORTHOPHOTOS.1950-1965&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX=14&TILEROW=5647&TILECOL=8313'
    },
    'ETATMAJOR40': {
        url: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=GEOGRAPHICALGRIDSYSTEMS.ETATMAJOR40&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
        attribution: '© IGN (État-Major 1:40 000)',
        maxZoom: 15, category: 'IGN', provider: 'IGN', needsKey: false,
        preview: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=GEOGRAPHICALGRIDSYSTEMS.ETATMAJOR40&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX=14&TILEROW=5647&TILECOL=8313'
    },

    // ── IGN à accès restreint (clé requise) ─────────────────────────────────
    'SCAN_EXPRESS': {
        url: 'https://data.geopf.fr/private/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=GEOGRAPHICALGRIDSYSTEMS.MAPS.SCAN-EXPRESS.CLASSIQUE&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&apikey={key}',
        attribution: '© IGN (Scan Express)',
        maxZoom: 18, category: 'IGN (Privé)', provider: 'IGN', needsKey: true,
        preview: './assets/ign_scan25_preview.png'
    },

    'SCAN25': {
        url: 'https://data.geopf.fr/private/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=GEOGRAPHICALGRIDSYSTEMS.MAPS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&apikey={key}',
        attribution: '© IGN (Scan 25/100)',
        maxZoom: 18, category: 'IGN (Privé)', provider: 'IGN', needsKey: true,
        preview: './assets/ign_scan25_preview.png',
        isFavorite: true
    },
    // ── OpenStreetMap ────────────────────────────────────────────────────────
    'OSM': {
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '© OSM',
        maxZoom: 19, category: 'OpenStreetMap', provider: 'OSM', needsKey: false,
        preview: './assets/preview_osm.png'
    },
    'OSM_FR': {
        url: 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
        attribution: '© OSM France | OSM',
        label: 'OSM France',
        maxZoom: 20, category: 'OpenStreetMap', provider: 'OSM', needsKey: false,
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
    'SENTIERS_GR': {
        url: 'https://tile.waymarkedtrails.org/hiking/{z}/{x}/{y}.png',
        attribution: '© Waymarked Trails | OSM',
        label: 'Sentiers balisés (GR / PR)',
        maxZoom: 18, category: 'OpenStreetMap', provider: 'Waymarked Trails', needsKey: false,
        isTransparent: true, isOverlay: true,
        filters: { minZoom: 10, defaultOpacity: 0.9 },
        preview: 'https://tile.waymarkedtrails.org/hiking/14/8313/5647.png'
    },
    'ESRI_SAT': {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        attribution: '© Esri — Maxar, Earthstar Geographics',
        label: 'Satellite (Esri)',
        maxZoom: 19, category: 'Satellite', provider: 'Esri', needsKey: false,
        isSatellite: true,
        preview: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/14/5647/8313'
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

// ── Catégories de la Marketplace (les catégories peuvent se recouvrir) ───────

export type MapCategoryId =
    | 'all'
    | 'hiking'
    | 'ign'
    | 'osm'
    | 'satellite'
    | 'paid'
    | 'special';

export interface MapCategoryDefinition {
    id: MapCategoryId;
    label: string;
    shortDesc: string;
}

export const MAP_CATEGORIES: MapCategoryDefinition[] = [
    {
        id: 'all',
        label: 'Toutes cartes',
        shortDesc: 'Tous les fonds de carte disponibles.',
    },
    {
        id: 'hiking',
        label: 'Scan 25 & Rando',
        shortDesc: 'Scan 25, équivalents libres (Refuges.info, Scan Express) et meilleures cartes de randonnée OSM.',
    },
    {
        id: 'ign',
        label: 'IGN',
        shortDesc: 'Fonds officiels de l’IGN (Plan, Satellite, Scan 25, Cadastre, historiques).',
    },
    {
        id: 'osm',
        label: 'OpenStreetMap',
        shortDesc: 'Cartes libres issues d’OpenStreetMap (Refuges.info, OpenTopoMap, CyclOSM, OSM).',
    },
    {
        id: 'satellite',
        label: 'Satellites',
        shortDesc: 'Imagerie aérienne et photographies satellites.',
    },
    {
        id: 'paid',
        label: 'Payantes & Clés',
        shortDesc: 'Fonds nécessitant une clé API (Scan 25, Scan Express, Mapy.cz).',
    },
    {
        id: 'special',
        label: 'Spéciales & Historiques',
        shortDesc: 'Cartes historiques (Cassini, Scan 50, État-Major), cadastre, pentes et hiver.',
    },
];

/** Ordre de mise en avant dans la catégorie « Scan 25 & Rando » : Scan 25 et fausses Scan 25 d'abord, puis meilleures cartes rando OSM/outdoor. */
export const MAP_HIKING_PRIORITY: string[] = [
    'SCAN25',
    'REFUGES_INFO',
    'SCAN_EXPRESS',
    'OPENTOPOMAP',
    'MAPY_OUTDOOR',
    'PLAN.IGN',
    'CYCLOSM',
    'MAPY_WINTER',
];

const BUILTIN_MAP_CATEGORIES: Record<string, Exclude<MapCategoryId, 'all'>[]> = {
    'PLAN.IGN': ['ign', 'hiking'],
    'REFUGES_INFO': ['hiking', 'osm'],
    'SAT.IGN': ['ign', 'satellite'],
    'CADASTRE': ['ign', 'special'],
    'PENTES': ['ign', 'special'],
    'COURBES_NIVEAU': ['ign', 'hiking', 'special'],
    'LIDAR_HD': ['ign', 'hiking', 'special'],
    'CALQUE_RELIEF': ['ign', 'hiking', 'special'],
    'CALQUE_FORET': ['ign', 'hiking', 'special'],
    'CALQUE_EAU': ['ign', 'hiking', 'special'],
    'EFX_PARCH': ['special'],
    'EFX_CRUMPLE': ['special'],
    'EFX_FOLD': ['special'],
    'EFX_EDGE': ['special'],
    'EFX_BW': ['special'],
    'EFX_FADE': ['special'],
    'CASSINI': ['ign', 'special'],
    'CASSINI_BNF': ['ign', 'special'],
    'SCAN50_1950': ['ign', 'special'],
    'PHOTO_1950': ['ign', 'satellite', 'special'],
    'ETATMAJOR40': ['ign', 'special'],
    'SCAN_EXPRESS': ['hiking', 'ign', 'paid'],
    'SCAN25': ['hiking', 'ign', 'paid'],
    'OSM': ['osm'],
    'OSM_FR': ['osm'],
    'CYCLOSM': ['hiking', 'osm'],
    'OPENTOPOMAP': ['hiking', 'osm'],
    'SENTIERS_GR': ['hiking', 'osm', 'special'],
    'ESRI_SAT': ['satellite'],
    'MAPY_OUTDOOR': ['hiking', 'paid'],
    'MAPY_WINTER': ['hiking', 'paid', 'special'],
    'MAPY_SAT': ['satellite', 'paid'],
    'MAPY_BASIC': ['paid'],
};

export function getMapLayerCategories(id: string, layer: MapLayer): Exclude<MapCategoryId, 'all'>[] {
    const mapped = BUILTIN_MAP_CATEGORIES[id];
    if (mapped) return mapped;

    const cats: Exclude<MapCategoryId, 'all'>[] = [];
    if (layer.isSatellite) cats.push('satellite');
    if (layer.needsKey) cats.push('paid');
    if (layer.provider === 'IGN') cats.push('ign');
    if (layer.provider === 'OSM' || layer.provider === 'Refuges.info' || layer.provider === 'Waymarked Trails') cats.push('osm');
    if (cats.length === 0 || layer.isCustom) cats.push('special');
    return cats;
}

/** Indique si une couche possède un canal alpha transparent (ex. Cadastre, Courbes de niveau, Sentiers GR, WMS transparent) et laisse donc voir le fond dessous même à 100 %. */
export function isTransparentMapLayer(id: string, layer: MapLayer): boolean {
    return layer.isTransparent === true || id === 'CADASTRE' || layer.wmsTransparent === true;
}

export function getMapLayerPlacement(
    id: string,
    layer: MapLayer,
): 'effect' | 'transparent' | 'opaque' {
    if (layer.isEffect) return 'effect';
    if (isTransparentMapLayer(id, layer)) return 'transparent';
    return 'opaque';
}

export interface MapOverlayStackItem {
    id: string;
    layerId: string;
    opacity: number;
    visible?: boolean;
    grayscale?: boolean;
    sepia?: boolean;
}

export interface ResolvedRenderLayer {
    key: string;
    layerId: string;
    opacity: number;
    zIndex: number;
    isBase: boolean;
    grayscale?: boolean;
    sepia?: boolean;
}

/**
 * Résout les couches réellement montées/chargées à partir du fond de base et de la pile de surcouches :
 * - ignore les couches masquées ou à opacité <= 0
 * - stoppe le chargement des couches situées sous une couche opaque à 100 % (sans canal transparent)
 */
export function computeVisibleLayerStack(
    baseLayerId: string,
    overlays: MapOverlayStackItem[],
    allLayers: Record<string, MapLayer> = getMapLayers(),
): ResolvedRenderLayer[] {
    const fullStack: Array<{ key: string; layerId: string; opacity: number; isBase: boolean; grayscale?: boolean; sepia?: boolean }> = [
        { key: 'base', layerId: baseLayerId, opacity: 1, isBase: true },
        ...overlays
            .filter((item) => item.visible !== false && item.opacity > 0 && Boolean(allLayers[item.layerId]))
            .map((item) => ({
                key: item.id,
                layerId: item.layerId,
                opacity: Math.max(0, Math.min(1, item.opacity)),
                isBase: false,
                grayscale: item.grayscale,
                sepia: item.sepia,
            })),
    ];

    const keptFromTop: ResolvedRenderLayer[] = [];
    for (let i = fullStack.length - 1; i >= 0; i--) {
        const entry = fullStack[i];
        const layer = allLayers[entry.layerId];
        if (!layer) continue;

        keptFromTop.push({
            key: entry.key,
            layerId: entry.layerId,
            opacity: entry.opacity,
            zIndex: entry.isBase ? 1 : 200 + i * 10,
            isBase: entry.isBase,
            grayscale: entry.grayscale,
            sepia: entry.sepia,
        });

        // Si cette couche est à 100 % et opaque (sans transparence), aucune couche dessous n'est visible.
        if (entry.opacity >= 1 && !isTransparentMapLayer(entry.layerId, layer)) {
            break;
        }
    }

    return keptFromTop.reverse();
}

export interface OrderedMapEntry {
    id: string;
    layerId: string;
    opacity: number;
    visible: boolean;
    zIndex: number;
    isBase: boolean;
    grayscale?: boolean;
    sepia?: boolean;
}

/**
 * Résout les couches carte visibles selon l'ordre exact du panneau Calques (0 = haut = zIndex max).
 * Toute couche masquée, à 0 %, ou située sous une couche opaque à 100 % est ignorée.
 */
export function resolveOrderedMapLayers(
    order: Array<{ kind: string; id: string }>,
    baseLayerId: string,
    overlays: MapOverlayStackItem[],
    zIndexForIndex: (index: number, total: number) => number,
    allLayers: Record<string, MapLayer> = getMapLayers(),
    baseOpacity = 1,
    baseVisible = true,
): OrderedMapEntry[] {
    const byId = new Map<string, MapOverlayStackItem>(overlays.map((o) => [o.id, o]));
    const result: OrderedMapEntry[] = [];
    const total = order.length;

    for (let i = 0; i < order.length; i++) {
        const item = order[i];
        if (item.kind !== 'map') continue;

        const isBase = item.id === 'map-base';
        const overlayItem = isBase ? undefined : byId.get(item.id);
        const layerId = isBase ? baseLayerId : overlayItem?.layerId;
        if (!layerId) continue;

        const layer = allLayers[layerId];
        if (!layer) continue;

        const visible = isBase ? baseVisible : overlayItem?.visible !== false;
        const opacity = Math.max(0, Math.min(1, isBase ? baseOpacity : (overlayItem?.opacity ?? 1)));
        if (!visible || opacity <= 0) continue;

        result.push({
            id: item.id,
            layerId,
            opacity,
            visible: true,
            zIndex: zIndexForIndex(i, total),
            isBase,
            grayscale: overlayItem?.grayscale,
            sepia: overlayItem?.sepia,
        });

        // Stop loading map layers underneath an opaque 100% map layer
        if (opacity >= 1 && !layer.isEffect && !isTransparentMapLayer(layerId, layer)) {
            break;
        }
    }

    return result.reverse();
}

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
