/**
 * types.ts — Shared data interfaces for ScoutRaider Suite v5
 * Used by StateManager, CarnetEngine, ConstraintChecker, and all UI components.
 */

import type { MapAppearance } from './mapLayout';

// ─────────────────────────────────────────────────────────────────────────────
// GEO / SEGMENTS
// ─────────────────────────────────────────────────────────────────────────────

/** A single stage in the route (A, B, C…) — user-placed waypoints */
export interface Stage {
    id: string;
    coords: [number, number]; // [lat, lon]
    label: string; // "A", "B", "C"…
    address?: string; // Optional precise address set via IGN search
}

/** A polygonalised segment (one azimut leg) */
export interface PolySegment {
    azimut: number;
    distance: number;
    coords: [number, number][];
    properties: {
        azimut: number;
        metrage: number;
        coords_intersection: [number, number];
        start_idx: number;
        point_idx: number;
    };
    /** Which leg this segment belongs to (for UI effects) */
    leg_key?: string;
    /** Module assigned to this segment (for encoding tool) */
    assigned_module?: string;
    /** POI nearest to this segment's turning point (persisted in .srdoc) */
    poi?: { name: string; type: string; distance_m: number } | null;
}

/** A GeoJSON Feature representing a polygonalised segment */
export interface SegmentFeature {
    type: "Feature";
    properties: {
        azimut: number;
        metrage: number;
        coords_intersection: [number, number];
        start_idx: number;
        point_idx: number;
    };
    geometry: {
        type: "LineString";
        coordinates: [number, number][];
    };
}

/** A route leg (A→B computed path) */
export interface LegRoute {
    name: string;      // "A → B"
    leg_key: string;   // unique key for caching
    geometry: {
        type: "LineString";
        coordinates: [number, number][];
        properties?: {
            is_fallback?: boolean;
            danger_level?: DangerLevel | null;
        };
    };
}

export type DangerLevel = 'extreme' | 'high' | 'minor' | 'motorway_cross';

/** A route dict — stored in state.routes[] */
export interface RouteDict {
    id: string; // The leg_key, e.g. leg_A_B
    name?: string;
    distance_m: number;
    geojson: any; // GeoJSON Feature or FeatureCollection
    alternatives?: LegRoute[]; // array of LegRoute showing alternate calculated paths
    color?: string;
    visible?: boolean;
    locked?: boolean;
    order?: number;
    profile?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// POLYGONALISATION SETTINGS
// ─────────────────────────────────────────────────────────────────────────────

export interface PolygonalisationSettings {
    tolerance: number;        // angle tolerance in degrees (default 45)
    allow_offroad: boolean;   // hors-piste mode — straight lines
    force_intersections: boolean; // detect & force splits at road crossings
    min_dist: number;         // minimum segment length in meters
    bypassed: boolean;        // if true, skip polygonalisation
    masked_nodes: number[];
    forced_nodes: number[];
}

// ─────────────────────────────────────────────────────────────────────────────
// PRESETS
// ─────────────────────────────────────────────────────────────────────────────

export interface PresetOverrides {
    min_distance_m?: number;
    max_distance_m?: number;
    max_occurrences?: number;
    max_azimuts?: number;
}

export interface PresetData {
    name: string;
    id?: string;
    isCustom?: boolean;
    stagesCount?: number;
    maxDistanceKm?: number;
    alternatingCiphers?: boolean;
    constraints?: string[];
    polygonalisation?: {
        tolerance_angle: number;
        hors_piste: boolean;
        forcer_carrefours: boolean;
    };
    weights: Record<string, number>;
    overrides: Record<string, PresetOverrides>;
}

export interface PresetsFile {
    active_preset: string | null;
    factory: Record<string, PresetData>;
    custom: Record<string, PresetData>;
}

// ─────────────────────────────────────────────────────────────────────────────
// THEMES
// ─────────────────────────────────────────────────────────────────────────────

export interface ThemeData {
    id?: string;
    name?: string;
    accent?: string;
    description?: string;
    icon?: string;
    preview_image?: string;
    intros: string[];
    actions: string[];
    poi: string | string[]; // Allow string for backward compatibility, but target is string[]
    poi_contextual?: Record<string, string[]>;
    vigenere_key: string;
    drapeaux_intros: string[];
    drapeaux_real: string[];
    drapeaux_fake: string[];
    drapeaux_outro: string[];
    labels?: Record<string, string>;
}

export type ThemesFile = Record<string, ThemeData>;

/** Partial theme overrides from app state (user customizations) */
export type ThemeOverrides = Partial<ThemeData> & Record<string, any>;

// ─────────────────────────────────────────────────────────────────────────────
// MODULE REGISTRY
// ─────────────────────────────────────────────────────────────────────────────

export interface ModuleManifest {
    category: ModuleCategory;
    description: string;
    rules_explanation?: string;
    type: 'visual' | 'written';
}

export type ModuleCategory = 'crypted_message' | 'graphic' | 'ign_map' | 'explicit_message';

export interface CategoryConstraints {
    type: 'visual' | 'written';
    min_distance_m?: number;
    max_distance_m?: number | null;
    max_azimuts?: number | null;
    max_occurrences?: number;
    forbidden_zones?: string[];
    priority?: string;
    trigger?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// ORCHESTRATOR
// ─────────────────────────────────────────────────────────────────────────────

/** A single entry in the path plan: [moduleName, startIndex, segmentCount] */
export type PathPlanEntry = [string, number, number];

// ─────────────────────────────────────────────────────────────────────────────
// VALIDATION
// ─────────────────────────────────────────────────────────────────────────────

export interface ValidationViolation {
    level: 'error' | 'warning';
    seg_idx: number;
    message: string;
    explanation: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// CARNET / TEXT MODE
// ─────────────────────────────────────────────────────────────────────────────

/** A single step (étape) in the carnet. Maps to a route segment. */
export interface CarnetStep {
    id: string;
    /** Route stage labels bracketing this segment, e.g. ["A", "B"] */
    fromLabel: string;
    toLabel: string;
    /** The encoding module assigned to this segment */
    moduleId: ModuleId;
    /** Distance in metres */
    distanceM: number;
    /** Azimuth in degrees (0–360) */
    azimuth: number;
    /** Coordinates of this segment */
    coords: [number, number][];
    /** Plain text solution content (visible in Orga mode) */
    solutionText: string;
    /** Encoded version of the content */
    encodedText: string;
    /** Navigation language style overriding the default random mix */
    navLanguage?: NavLanguage;
    /** List of POIs retrieved around this step from the backend */
    pois?: POIResult[];
    /** Constraint violations for this step */
    warnings: ConstraintWarning[];
    /** If true, this is a manual commentary block, not calculated from route */
    isManual?: boolean;
    /**
     * Type of manual block: 'html' for CKEditor rich content, 'code' for encoded textual module.
     * Only relevant when isManual === true.
     */
    manualType?: 'html' | 'code';
    /**
     * If true, this computed step's text has been manually edited by the user.
     * When set, constraint warnings are suppressed for this step.
     */
    isEdited?: boolean;
    /** If true, this computed step is hidden by the user (restorable via Undo or section regeneration) */
    isHidden?: boolean;
    /** Optional text color for free text blocks */
    textColor?: string;
    /** Optional text alignment for free text blocks */
    textAlign?: 'left' | 'center' | 'right';
    /**
     * For manual steps: the polygonal segment index of the LAST segment
     * of the computed step that precedes this comment.
     * Used by autoRebuildCarnet to re-insert the comment in the right place
     * even when preceding steps merge/split due to module reassignment.
     * -1 = insert at the very beginning (before all computed steps).
     */
    anchorSegmentIdx?: number;
    /** Map zoom level for this step's Leaflet map (if carte_ign/drapeaux) */
    mapZoom?: number;
    /** Map center override for this step */
    mapCenter?: [number, number];
    /**
     * Persisted map state for carte_ign/drapeaux mini-maps.
     * Stores the user-chosen zoom level and bounding box so the map
     * reopens exactly as the user left it.
     */
    mapPersist?: {
        zoom: number;
        center: [number, number];
        bounds?: [[number, number], [number, number]];
        height?: number;
        width?: number; // Largeur canonique en pixels
        widthPercent?: number; // e.g. 50, 75, 100
        alignment?: 'left' | 'center' | 'right';
        scaleName?: string; // '1:10000' | '1:25000' | '1:50000' | '1:100000' | 'auto' | 'custom'
        layerId?: string;
        isLocked?: boolean;
        showRoute?: boolean; // Afficher ou masquer l'itinéraire
        showEndpoints?: boolean; // Afficher ou masquer les points de début et fin
        showAnnotations?: boolean; // Afficher ou masquer les repères, aires et dessins
        /** Cadrage automatique sur l'emprise complète du tracé (défaut : true). */
        autoFrame?: boolean;
        /** Découpage automatique en tronçons si l'échelle ne tient pas (défaut : 'auto'). */
        splitMode?: 'auto' | 'single';

        // ── Apparence du tracé ──
        routeColor?: string;
        routeWeight?: number;
        routeOpacity?: number;
        routeDash?: 'solid' | 'dashed' | 'dotted';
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
        showScaleBadge?: boolean;

        // ── Calques d'annotations ──
        showPointAnnotations?: boolean;
        showAreaAnnotations?: boolean;
        showDrawAnnotations?: boolean;
    };
    /** Indices of polygonal segments that this step encompasses */
    segmentIndices?: number[];
    stepIndices?: number[];
    originalSegmentIndex?: number;
    isTitleStep?: boolean;
    /** Gilwell SVG string (computed live) */
    gilwellSvg?: string;
    /** Annexes included for this step */
    annexes?: AnnexeId[];
    /** Manual steps inserted between lines of this computed step */
    inlineManualSteps?: Record<number, CarnetStep>;
    /** Optional stacked cipher pipeline for multi-layer encryption */
    cipherStack?: import('./ModuleEngine').CipherStackStepInput[];
}

export type NavLanguage = 'Horaire' | 'Cardinaux' | 'Azimut' | 'Tournant';

export interface POIResult {
    id: string;
    name: string;
    type: string; // e.g. "bakery", "church", "landmark"
    selected: boolean;
    lat: number;
    lon: number;
}

/** Known module identifiers (matches legacy/modules/ directory names) */
export type ModuleId =
    | 'morse'
    | 'vigenere'
    | 'polybe'
    | 'gilwell'
    | 'avocat'
    | 'drapeaux'
    | 'maritime'
    | 'cassis'
    | 'templier'
    | 'texte_clair'
    | 'carte_ign'
    | 'carte_simple'
    | 'carte_zone_impression'
    | 'carte_itineraire_complet';

/** Known annexe identifiers */
export type AnnexeId =
    | 'alphabet_morse'
    | 'grille_polybe'
    | 'alphabet_gilwell'
    | 'tableau_vigenere'
    | 'index_drapeaux'
    | 'methode_avocat'
    | 'code_templier';

// ─────────────────────────────────────────────────────────────────────────────
// CONSTRAINT WARNINGS
// ─────────────────────────────────────────────────────────────────────────────

export type WarningSeverity = 'error' | 'warning' | 'info';

export interface ConstraintWarning {
    id: string;
    stepId: string;
    severity: WarningSeverity;
    rule: string;
    message: string;
    /** Human-readable explanation of the violated rule */
    detail?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// EXPORT QUEUE
// ─────────────────────────────────────────────────────────────────────────────

export type ExportFormat = 'pdf' | 'html' | 'docx' | 'csv';
export type ExportStatus = 'pending' | 'computing' | 'done' | 'error';

export interface ExportJob {
    id: string;
    format: ExportFormat;
    status: ExportStatus;
    /** Label shown in the queue (e.g. "Carnet Contrebandier — PDF") */
    label: string;
    /** 0–100 */
    progress: number;
    /** Estimated seconds remaining */
    etaSeconds?: number;
    /** Output file size in bytes (once done) */
    fileSizeBytes?: number;
    /** Effective export duration in ms (once done) */
    durationMs?: number;
    /** Error message if status === 'error' */
    error?: string;
    createdAt: number;
    completedAt?: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// BACKGROUND JOB QUEUE
// ─────────────────────────────────────────────────────────────────────────────

export type JobType = 'route_leg' | 'azimut_leg' | 'poi_search' | 'carnet_update' | 'encoding';
export type JobPriority = 0 | 1 | 2 | 3 | 4; // 0=route_leg, 1=azimut, 2=poi, 3=carnet, 4=encoding

export interface BackgroundJob {
    id: string;
    type: JobType;
    priority: JobPriority;
    data: any;
}

// ─────────────────────────────────────────────────────────────────────────────
// NOTIFICATIONS (UI-ONLY)
// ─────────────────────────────────────────────────────────────────────────────

export interface Notification {
    id: string;
    message: string;
    type: 'info' | 'success' | 'warning' | 'error';
    expiresAt: number;
    actionLabel?: string;
    onAction?: () => void;
}

// ─────────────────────────────────────────────────────────────────────────────
// ITINERARIES & MULTI-ROUTE
// ─────────────────────────────────────────────────────────────────────────────

export interface Itinerary {
    id: string;
    name: string;
    color: string;
    visible: boolean;
    stages: Stage[];
    routes: RouteDict[];
    polygonal_steps: PolySegment[];
    polygonal_legs: Record<string, PolySegment[]>;
    carnet_steps: CarnetStep[];
    custom_assignments?: Record<string, string>;
    custom_languages?: Record<string, NavLanguage>;
}

// ─────────────────────────────────────────────────────────────────────────────
// ANNOTATIONS (POINTS AVEC TEXTE, ZONES/AREAS)
// ─────────────────────────────────────────────────────────────────────────────

export interface AnnotationLayerDef {
    id: string;
    name: string;
    type: 'points' | 'areas' | 'mixed';
    visible: boolean;
    color?: string;
    isDefault?: boolean;
}

export type AnnotationIcon = 'pin' | 'flag' | 'camp' | 'water' | 'danger' | 'star' | 'info';

export interface PointAnnotation {
    id: string;
    type: 'point';
    layerId: string;
    title: string;
    text: string;
    coords: [number, number]; // [lat, lon]
    color: string;
    icon?: AnnotationIcon;
    visible: boolean;
    createdAt: number;
    address?: string;
}

export interface AreaAnnotation {
    id: string;
    type: 'area';
    layerId: string;
    title: string;
    text?: string;
    coords: [number, number][]; // [[lat, lon], ...] — control vertices
    /** Per-edge BRouter path from coords[i] → coords[(i+1)%n]. null = straight segment. */
    edgeRoutes?: ([number, number][] | null)[];
    routedCoords?: [number, number][]; // Legacy: full routed boundary (kept for compat)
    followRoads?: boolean;
    color: string;
    fillOpacity: number;
    visible: boolean;
    area_m2?: number;
    formatted_area?: string;
    createdAt: number;
}

export interface DrawStroke {
    id: string;
    points: [number, number][]; // actual current lat/lng positions (transforms baked in)
    color: string;
    strokeWidth: number; // pixels 1–20
    opacity: number;     // 0–1
    createdAt: number;
}

export interface DrawAnnotation {
    id: string;
    type: 'draw';
    layerId: string;
    title: string;
    visible: boolean;
    color: string;        // default color for new strokes
    strokeWidth: number;  // default width for new strokes
    opacity: number;      // default opacity for new strokes
    strokes: DrawStroke[];
    createdAt: number;
}

export interface TextItem {
    id: string;
    text: string;
    points: [number, number][]; // 4 corners [TL, TR, BR, BL] in [lat, lng] for native Transformer compatibility
    color: string;
    fontSize: number;           // base font size in pixels (e.g. 16)
    fontFamily?: string;
    bold?: boolean;
    italic?: boolean;
    backgroundColor?: string;   // optional badge background color
    opacity: number;            // 0–1
    createdAt: number;
}

export interface TextAnnotation {
    id: string;
    type: 'text';
    layerId: string;
    title: string;
    visible: boolean;
    color: string;
    fontSize: number;
    opacity: number;
    texts: TextItem[];
    createdAt: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// APP-LEVEL STATE
// ─────────────────────────────────────────────────────────────────────────────

export type AppMode = 'map' | 'textual';
export type CarnetView = 'participant' | 'solution';

export interface MarketplaceNavState {
    activeCategory: 'all' | 'maps' | 'routing' | 'code' | 'orchestration' | 'theme';
    savedOnly: boolean;
    selectedCodeId: string | null;
    selectedResourceKey: string | null;
    searchQuery: string;
    proximityRefId: string;
}

export interface AppState {
    version: string;
    document_title: string;
    document_title_synced?: boolean;
    current_filepath?: string | null;
    active_mode: AppMode;

    // Multi-route model
    routes: RouteDict[];
    active_route_id: string | null;
    route_chain: string[];

    // Multi-itinerary support (Layer manager)
    itineraries: Itinerary[];
    active_itinerary_id: string;

    // Annotations & Layers
    annotation_layers: AnnotationLayerDef[];
    point_annotations: PointAnnotation[];
    area_annotations: AreaAnnotation[];
    draw_annotations: DrawAnnotation[];
    text_annotations: TextAnnotation[];

    // Stages (user waypoints A, B, C…)
    stages: Stage[];

    // GeoJSON data (merged route geometry)
    geojson_data: any | null;

    // Polygonalisation
    polygonalization_settings: PolygonalisationSettings;
    polygonal_steps: PolySegment[];
    polygonal_legs: Record<string, PolySegment[]>;
    pending_azimut_legs: string[];

    // Module assignments & language overrides
    distribution_mode: 'auto' | 'manual';
    active_preset_id: string;
    custom_assignments: Record<string, string>;
    custom_languages: Record<string, NavLanguage>;

    // UI
    active_tool: string;
    anchor_stage_idx: number; // -1 = no anchor, ≥0 = insert after this stage index
    show_azimuth_arrows: boolean;
    active_ign_layer: string;
    overlay_ign_layer?: string | null;
    overlay_opacity?: number;
    map_overlay_stack?: import('./MapConfig').MapOverlayStackItem[];
    map_visual_filters?: {
        brightness?: number;
        contrast?: number;
        saturate?: number;
        grayscale?: number;
        sepia?: number;
        zoomOffset?: number;
        baseOpacity?: number;
        baseVisible?: boolean;
        fx?: import('./ScoutMapEffects').ScoutMapFxState;
    };
    mapy_api_key: string;
    ign_api_key: string;
    small_roads_only: boolean;
    show_pois_on_map: boolean;
    show_dangers_on_map: boolean;
    show_stages_on_map: boolean;
    auto_check_updates: boolean;
    /** Réglages d'apparence communs à toutes les cartes du carnet. */
    map_defaults: MapAppearance;

    // Persisted POI tracking per segment
    segment_pois: Record<string, POIResult[]>;

    // Theme
    theme_id: string;
    theme_overrides: Record<string, string>;

    // Carnet / Textual mode
    carnet_steps: CarnetStep[];
    carnet_view: CarnetView;
    carnet_include_general_map: boolean;
    carnet_include_elevation_profile?: boolean;
    elevation_profile_svg?: string;
    elevation_profile_stats?: any;
    enabled_annexes: AnnexeId[];
    disabled_annexes?: AnnexeId[];

    // Export
    export_queue: ExportJob[];

    // Marketplace navigation (shared across sidebar, modal, page and panels)
    marketplace_nav: MarketplaceNavState;

    // UI transient state (not persisted in .scoutproj)
    is_loading: boolean;
    loading_text: string;
    notifications: Notification[];

    // Panel layer selection (shared between LayerManagerPanel and map layers)
    selected_layer_id: string | null;
    selected_sublayer_id: string | null;

    // Persisted layer display order (array of { kind, id } objects)
    layer_order: Array<{ kind: 'itin' | 'point' | 'area' | 'draw' | 'text' | 'map'; id: string }>;

    // ☁️ Cloud Sync
    cloud_sync_status: 'synced' | 'pending' | 'offline' | 'error';
    cloud_last_synced: number | null;
    cloud_project_id: string | null;
    cloud_share_token: string | null;
    autosave_enabled: boolean;
}
