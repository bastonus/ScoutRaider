import {
  ROMAN_CLUSTER_END,
  ROMAN_CLUSTER_START,
  ROMAN_DIGIT_TOKENS,
  ROMAN_TOKEN_TO_DIGIT,
  type ModuleSettingField,
  type ModuleSettingOption,
  type ModuleSettingsValues,
} from '../modules/utils';

export type { ModuleSettingField, ModuleSettingOption, ModuleSettingsValues };

// ── Dynamic Self-Contained Module Auto-Discovery ─────────────────────────────
// Copying/pasting or removing a folder under `src/modules/<id>/` automatically
// updates discovered modules, manifests, settings, fonts, and catalogs.

const rawModuleIndexFiles = import.meta.glob('../modules/*/index.ts', {
  eager: true,
}) as Record<string, Record<string, any>>;

const rawModuleManifestFiles = import.meta.glob('../modules/*/manifest.json', {
  eager: true,
}) as Record<string, { default?: Record<string, any> } & Record<string, any>>;

const DISCOVERED_MODULES_MAP = new Map<string, Record<string, any>>();
const DISCOVERED_MANIFESTS_MAP = new Map<string, Record<string, any>>();
const DISCOVERED_FOLDERS_MAP = new Map<string, string>();

const EXCLUDED_INFRA_RESOURCE_TYPES = new Set(['routing_engine', 'path_provider']);

for (const [globPath, manifestRaw] of Object.entries(rawModuleManifestFiles)) {
  const folderMatch = globPath.match(/\.\.\/modules\/([^/]+)\/manifest\.json$/);
  if (!folderMatch) continue;
  const folderId = folderMatch[1];
  const data = manifestRaw?.default ?? manifestRaw;
  if (!data || typeof data !== 'object') continue;
  if (EXCLUDED_INFRA_RESOURCE_TYPES.has(String(data.resource_type || ''))) continue;
  const id = String(data.id || folderId);
  DISCOVERED_MANIFESTS_MAP.set(folderId, data);
  DISCOVERED_FOLDERS_MAP.set(folderId, folderId);
  if (id !== folderId) {
    DISCOVERED_MANIFESTS_MAP.set(id, data);
    DISCOVERED_FOLDERS_MAP.set(id, folderId);
  }
}

for (const [globPath, modExports] of Object.entries(rawModuleIndexFiles)) {
  const folderMatch = globPath.match(/\.\.\/modules\/([^/]+)\/index\.ts$/);
  if (!folderMatch) continue;
  const folderId = folderMatch[1];
  if (folderId.startsWith('routing_') || folderId.startsWith('loader_')) continue;
  const manifest = DISCOVERED_MANIFESTS_MAP.get(folderId);
  const id = String(manifest?.id || modExports?.default?.id || folderId);
  DISCOVERED_MODULES_MAP.set(folderId, modExports);
  if (id !== folderId) DISCOVERED_MODULES_MAP.set(id, modExports);
}

function m(moduleId: string): Record<string, any> | undefined {
  return DISCOVERED_MODULES_MAP.get(moduleId);
}

export function getDiscoveredModule(moduleId: string): Record<string, any> | undefined {
  return DISCOVERED_MODULES_MAP.get(moduleId);
}

export function getDiscoveredManifest(moduleId: string): Record<string, any> | undefined {
  return DISCOVERED_MANIFESTS_MAP.get(moduleId);
}

export function getDiscoveredModuleFolder(moduleId: string): string {
  return DISCOVERED_FOLDERS_MAP.get(moduleId) ?? moduleId;
}

export function getAllDiscoveredManifests(): Record<string, any>[] {
  const seen = new Set<string>();
  const out: Record<string, any>[] = [];
  for (const manifest of DISCOVERED_MANIFESTS_MAP.values()) {
    const id = String(manifest?.id || '');
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(manifest);
  }
  return out;
}

export function getDiscoveredModuleIds(): Set<string> {
  const ids = new Set<string>();
  for (const [globPath] of Object.entries(rawModuleIndexFiles)) {
    const folderMatch = globPath.match(/\.\.\/modules\/([^/]+)\/index\.ts$/);
    if (folderMatch) {
      const folderId = folderMatch[1];
      if (folderId.startsWith('routing_') || folderId.startsWith('loader_')) continue;
      const manifest = DISCOVERED_MANIFESTS_MAP.get(folderId);
      ids.add(String(manifest?.id || folderId));
    }
  }
  return ids;
}

// ── Shared Types (decoupled from individual module folders) ──────────────────

export type MorseMode = 'unicode' | 'ascii' | 'custom' | 'font' | 'symbols';
export type MorseSeparatorMode = 'slash_double' | 'space_slash' | 'custom';
export type PolybeVariant = '6x6' | '5x5';
export type MaritimeMode = 'svg' | 'nato' | 'font';
export type TemplierMode = 'svg' | 'font';
export type SemaphoreMode = 'svg' | 'font';
export type SemaphoreBase = 'person' | 'pillar' | 'empty';
export type SemaphoreStyle = 'regular' | 'bold' | 'slanted' | 'bold_slanted' | 'mono';
export type DancingMenMode = 'svg' | 'font';
export type DancingMenFlagMode = 'word_end' | 'none' | 'all' | 'preserve';
export type DiceCipherMode = 'origin_single' | 'origin_stream' | 'classic_2d6';
export type DiceRenderStyle = 'svg' | 'text';
export type DorabellaMode = 'svg' | 'font';
export type DorabellaVariant = 'direct' | 'solkey' | 'custom';
export type FontanaMode = 'svg' | 'text';
export type MandalorianMode = 'svg' | 'font';
export type HexahueMode = 'svg' | 'font';
export type HexahueSpaceStyle = 'black' | 'white';
export type KlingonMode = 'svg' | 'font';
export type KlingonStyle = 'hasta' | 'mandel' | 'vahbo';
export type AurebeshMode = 'svg' | 'font';
export type AurebeshStyle = 'standard' | 'condensed';
export type TradeCodeMode = 'svg' | 'font';
export type GnommishMode = 'svg' | 'font';
export type DeadspaceMode = 'svg' | 'font';
export type GerudoMode = 'svg' | 'font';
export type SheikahMode = 'svg' | 'font';
export type SheikahStyle = 'regular' | 'bold';
export type HylianBotwMode = 'svg' | 'font';
export type HylianSsMode = 'svg' | 'font';
export type HylianTpMode = 'svg' | 'font';
export type HylianTpStyle = 'gcn_regular' | 'gcn_bold' | 'wii_regular' | 'wii_bold';
export type HylianWwMode = 'svg' | 'font';
export type Hylian64Mode = 'svg' | 'font';
export type ChineseVariant = 'classic' | 'samourai';
export type AnnexeVisibility = 'auto' | 'optional' | 'none';
export type DefaultAnnexeHelpLevel = 'all' | 'schemas' | 'half';
export type MapCipherMode = 'svg' | 'text';
export type CodageVerticalMode = 'svg' | 'font';
export type CodageVerticalStyle = 'courbes' | 'droit';
export type CodageVerticalDirection = 'bottom_up' | 'top_down' | 'rows_bottom_up';
export type CodageVerticalRotationMode =
  | 'fixed_90'
  | 'random_letter'
  | 'random_free'
  | 'alternating_line';
export type WizpenCaseMode = 'lowercase' | 'uppercase' | 'preserve';
export type WizpenSpacingMode = 'compact' | 'expanded';
export type WizpenRenderMode = 'svg' | 'font';
export type TapFormat = 'dots' | 'numbers';
export type RunesMode = 'reversible' | 'phonetic';
export type OghamMode = 'reversible' | 'phonetic';
export type GreekMode = 'reversible' | 'phonetic';
export type GreekCase = 'upper' | 'lower';
export type TengwarMode = 'french_general' | 'sindarin' | 'quenya' | 'beleriand' | 'english';
export type TengwarFontChoice =
  | 'svg'
  | 'svg_ring'
  | 'artano'
  | 'alcarin'
  | 'annatar_italic'
  | 'annatar'
  | 'annatar_bold'
  | 'annatar_bold_italic'
  | 'annatar_csur'
  | 'eldamar'
  | 'formal'
  | 'parmaite'
  | 'noldor'
  | 'noldor_cz'
  | 'quenya'
  | 'sindarin'
  | 'sindarin_cz'
  | 'miriel'
  | 'hanno'
  | 'racina'
  | 'gothika'
  | 'elfic_caslin'
  | 'freemono'
  | 'telcontar'
  | 'constructium';
export type NoirParlerMode = 'black_speech' | 'black_speech_french';
export type CirthMode =
  | 'angerthas_erebor'
  | 'angerthas_moria'
  | 'angerthas_daeron'
  | 'cirth_nurlam';
export type CirthFontChoice =
  | 'svg'
  | 'cirth_erebor'
  | 'cirth_erebor_1'
  | 'cirth_erebor_2'
  | 'angerthas'
  | 'constructium';
export type MoonRuneMode = 'hobbit_phonetic' | 'reversible';
export type MoonRunesFontChoice = 'babelstone_runic' | 'noto_runic' | 'system_mono';
export type SimpleTranspositionMode = 'word_reverse' | 'global_reverse' | 'pair_swap';
export type GridTranspositionMode = 'columns' | 'snake' | 'diagonal';
export type RouteCipherPattern = 'spiral_cw' | 'snake_vert' | 'diag_tr';
export type SpiralMode = 'inward' | 'outward';
export type KeyboardLayout = 'azerty' | 'qwerty';
export type SennaarLanguageId = 'devotees' | 'warriors' | 'bards' | 'alchemists' | 'anchorites';
export type SennaarPos = 'noun' | 'person' | 'place' | 'verb' | 'adj' | 'pron' | 'mod' | 'num';

export interface SennaarWordEntry {
  key: string;
  fr: string;
  en: string;
  pos: SennaarPos;
  aliasesFr: string[];
  pluralFr?: string[];
  aliasesEn: string[];
  pluralEn?: string[];
  note?: string;
}

export interface SennaarLanguageMeta {
  id: SennaarLanguageId;
  prefix: 'D' | 'W' | 'B' | 'A' | 'F';
  nameFr: string;
  nameEn: string;
  levelLabel: string;
  wordOrder: 'SVO' | 'OSV';
  pluralRule: 'reduplicate' | 'before_noun' | 'after_noun' | 'compound_or_after';
  negationStyle: 'pre_verb' | 'bracket_clause';
  hasShirorekha?: boolean;
  hasNumerals?: boolean;
  summaryFr: string;
  grammarBulletsFr: string[];
  examples: Array<{ fr: string; gloss: string; input: string }>;
  words: SennaarWordEntry[];
}

export type SennaarGlyphToken =
  | {
      kind: 'glyph';
      glyphId: string;
      key: string;
      fr: string;
      en: string;
      pos: SennaarPos;
      sourceWord: string;
    }
  | {
      kind: 'alchemist_number';
      value: number;
      sourceWord: string;
    }
  | {
      kind: 'unknown';
      sourceWord: string;
    };

export interface SennaarTranslationClause {
  tokens: SennaarGlyphToken[];
  hadQuestionMark: boolean;
  wasReorderedOsv: boolean;
}

export interface SennaarTranslationResult {
  language: SennaarLanguageMeta;
  lines: SennaarTranslationClause[];
  recognizedCount: number;
  unknownWords: string[];
  ignoredStopWords: string[];
  totalInputWords: number;
}

export interface ElevationPoint {
  distance_m: number;
  elevation_m: number;
}

export interface MapOverviewConfig {
  show_north_arrow?: boolean;
  show_scale?: boolean;
  emergency_contacts?: string[];
}

export type PageFormat =
  | 'A3'
  | 'A4'
  | 'A4-landscape'
  | 'A5'
  | 'A5-landscape'
  | 'A6'
  | 'scout-pocket'
  | 'letter'
  | 'square-20'
  | 'infinite'
  | 'custom';
export type ReadingDirection = 'ltr' | 'rtl';
export type FontSizeMode = 'auto' | 'fixed';
export type SubsequentStartMode = 'repeat-start' | 'suite';
export type NumberingFormat = 'arabic' | 'alpha-upper' | 'alpha-lower' | 'roman';
export type NumberingPosition = 'auto' | 'left' | 'right';
export type NumberingBadgeShape =
  | 'none'
  | 'circle'
  | 'rounded'
  | 'square'
  | 'diamond'
  | 'hexagon';
export type AxisLineStyle =
  | 'dashed'
  | 'dotted'
  | 'solid'
  | 'dash-dot'
  | 'long-dash'
  | 'double';
export type FlowConnectorShape = 'stepped' | 'curved' | 'diagonal';
export type NodeStyle = 'circle' | 'ring' | 'diamond' | 'square' | 'none';

export interface GilwellStep {
  id: string;
  azimut: number;
  distance: number;
  customText?: string;
  customNumber?: string;
  customColor?: string;
  customTextColor?: string;
}

export const AFFINE_VALID_A: number[] =
  m('affine')?.AFFINE_VALID_A ?? [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25];

export const FLAG_COLORS: Array<{ name: string; hex: string }> =
  m('drapeaux')?.FLAG_COLORS ?? [];

export function getPolygraphiaColumns(): Record<string, [string, string, string]> {
  return m('polygraphia')?.POLYGRAPHIA_COLUMNS ?? {};
}

export function getHutteseLexicon(): Record<string, string> {
  return m('huttese')?.HUTTESE_LEXICON ?? {};
}

// ── Dynamic Settings Discovery ───────────────────────────────────────────────

function extractSettingsForModule(
  id: string,
  mod: Record<string, any> | undefined,
  manifest: Record<string, any> | undefined,
): ModuleSettingField[] {
  if (Array.isArray(mod?.default?.settings)) {
    return mod.default.settings;
  }
  if (mod) {
    for (const [exportKey, exportVal] of Object.entries(mod)) {
      if (exportKey.endsWith('_SETTINGS') && Array.isArray(exportVal)) {
        return exportVal;
      }
    }
  }
  if (Array.isArray(manifest?.settings)) {
    return manifest.settings;
  }
  void id;
  return [];
}

export const MODULE_SETTINGS_MAP: Record<string, ModuleSettingField[]> = {};

for (const id of getDiscoveredModuleIds()) {
  const settings = extractSettingsForModule(id, m(id), DISCOVERED_MANIFESTS_MAP.get(id));
  if (settings.length > 0) {
    MODULE_SETTINGS_MAP[id] = settings;
  }
}

// ── Implemented Module Registry (Built Dynamically from Disk) ────────────────

export type KnownImplementedModuleId =
  | 'texte_clair'
  | 'morse'
  | 'vigenere'
  | 'polybe'
  | 'avocat'
  | 'cassis'
  | 'templier'
  | 'sceau_templiers'
  | 'pigpen'
  | 'rosicrucien'
  | 'wizpen'
  | 'maritime'
  | 'cistercien'
  | 'maya'
  | 'cesar_numerique'
  | 'substitution_mot_cle_10'
  | 'complement_a_9'
  | 'code_telephone_t9'
  | 'systeme_majeur'
  | 'cesar_rot13'
  | 'playfair'
  | 'affine'
  | 'atbash'
  | 'bacon'
  | 'adfgvx'
  | 'tap_code'
  | 'base32_base64'
  | 'binaire'
  | 'chiffres_romains'
  | 'scytale'
  | 'rail_fence'
  | 'bifide'
  | 'a1z26'
  | 'code_horloge'
  | 'hexadecimal_ascii'
  | 'runes_futhark'
  | 'moon_runes'
  | 'cirth'
  | 'ogham'
  | 'braille'
  | 'alphabet_grec'
  | 'tengwar'
  | 'noir_parler'
  | 'drapeaux'
  | 'semaphore'
  | 'dancing_men'
  | 'dice_cipher'
  | 'dorabella'
  | 'fontana_cipher'
  | 'mandalorian_mandoa'
  | 'hexahue'
  | 'klingon_piqad'
  | 'aurebesh'
  | 'star_wars_trade_code'
  | 'gnommish'
  | 'deadspace'
  | 'gerudo'
  | 'sheikah_botw'
  | 'hylian_botw'
  | 'hylian_ss'
  | 'hylian_tp'
  | 'hylian_ww'
  | 'hylian_64'
  | 'code_chinois'
  | 'map_cipher'
  | 'codage_vertical'
  | 'gilwell'
  | 'profil_altimetrique'
  | 'apercu_carte'
  | 'carte_simple'
  | 'transposition_colonnes'
  | 'transposition_simple'
  | 'grid_transposition'
  | 'route_cipher'
  | 'spiral_cipher'
  | 'digraph_cipher'
  | 'trifid'
  | 'keyboard_code'
  | 'combination_cipher'
  | 'beale_cipher'
  | 'book_cipher'
  | 'null_cipher'
  | 'one_time_pad'
  | 'polygraphia'
  | 'western_university_code'
  | 'huttese'
  | 'plus_codes'
  | 'grille_mgrs_utm'
  | 'navigation_estime'
  | 'itineraire_chronometre'
  | 'methode_point_reference'
  | 'trace_gisement_xy'
  | 'balisage_reflexe_nocturne'
  | 'tableau_azimuts_distances'
  | 'hieroglyphes_manuel_de_codage'
  | 'alphabet_arameen'
  | 'langage_enochien'
  | 'alphabet_thebain'
  | 'code_lingua_ignota'
  | 'ecriture_wiccane_occulte'
  | 'cuneiforme_persan'
  | 'glyphes_azteques'
  | 'baybayin_panitik'
  | 'art_prehistorique'
  | 'phases_lunaires'
  | 'kana_gojuon'
  | 'langage_covenant_halo'
  | 'ecritures_fantastiques'
  | 'langues_sennaar'
  | 'triangulation'
  | 'trilateration'
  | 'itineraire_polaire'
  | 'croquis_angles_internes'
  | 'itineraire_boucle_fermee'
  | 'navigation_astronomique_solaire'
  | 'systeme_coordonnees_grille'
  | 'grille_occupation_pixel_map'
  | 'parcours_balises_miroirs'
  | 'arbre_decision'
  | 'carte_anamorphosee'
  | 'logigramme_terrain'
  | 'enigmes_topographiques'
  | 'profil_vegetal_pedologique'
  | 'wig_wag';

export type ImplementedModuleId = KnownImplementedModuleId | (string & {});

export type CipherNature = 'algorithmic' | 'graphic' | 'tool';

export const CIPHER_NATURE_LABELS: Record<CipherNature, string> = {
  algorithmic: 'Algorithmique',
  graphic: 'Graphique',
  tool: 'Outil & Carte',
};

export interface ImplementedModuleInfo {
  id: ImplementedModuleId;
  label: string;
  shortDesc: string;
  category: 'crypted_message' | 'graphic' | 'ign_map' | 'explicit_message';
  cipherNature: CipherNature;
  dataCapability:
    | 'numeric'
    | 'alphabetic'
    | 'alphanumeric'
    | 'symbolic_visual'
    | 'map_path'
    | 'elevation_profile'
    | 'map_overview';
  renderType: 'text' | 'grid' | 'svg' | 'map';
  accentColor: string;
  fontClass?: string;
  hasCustomFont?: boolean;
  supportsDecode?: boolean;
  defaultAnnexeId?: string;
  annexeVisibility?: AnnexeVisibility;
  defaultAnnexeHelpLevel?: DefaultAnnexeHelpLevel;
}

const TOOL_CIPHER_NATURE_IDS = new Set<string>([
  'gilwell',
  'profil_altimetrique',
  'apercu_carte',
  'carte_simple',
  'texte_clair',
]);

const GRAPHIC_SCRIPT_OVERRIDE_IDS = new Set<string>([
  'alphabet_grec',
  'hieroglyphes_manuel_de_codage',
  'cuneiforme_persan',
  'siyaq_numbers',
  'kana_gojuon',
  'music_notation',
]);

function inferCipherNature(
  id: string,
  explicit: unknown,
  dataCapability: ImplementedModuleInfo['dataCapability'],
  renderType: ImplementedModuleInfo['renderType'],
  hasCustomFont: boolean,
): CipherNature {
  if (explicit === 'algorithmic' || explicit === 'graphic' || explicit === 'tool') {
    return explicit;
  }
  if (
    TOOL_CIPHER_NATURE_IDS.has(id) ||
    dataCapability === 'map_path' ||
    dataCapability === 'elevation_profile' ||
    dataCapability === 'map_overview'
  ) {
    return 'tool';
  }
  if (id === 'morse') {
    return 'algorithmic';
  }
  if (
    renderType === 'svg' ||
    hasCustomFont ||
    dataCapability === 'symbolic_visual' ||
    GRAPHIC_SCRIPT_OVERRIDE_IDS.has(id)
  ) {
    return 'graphic';
  }
  return 'algorithmic';
}

const VIRTUAL_BUILTIN_MODULES: Array<ImplementedModuleInfo & { order: number }> = [
  {
    id: 'texte_clair',
    label: 'Texte clair (Roadbook)',
    shortDesc: 'Instructions littérales sans chiffrement',
    category: 'explicit_message',
    cipherNature: 'tool',
    dataCapability: 'alphabetic',
    renderType: 'text',
    accentColor: '#52525B',
    annexeVisibility: 'none',
    order: 52,
  },
  {
    id: 'carte_simple',
    label: 'Carte Simple (IGN / OSM)',
    shortDesc: 'Extrait topographique de repérage terrain',
    category: 'ign_map',
    cipherNature: 'tool',
    dataCapability: 'map_overview',
    renderType: 'map',
    accentColor: '#166534',
    annexeVisibility: 'none',
    order: 56,
  },
];

function inferCategory(cap: ImplementedModuleInfo['dataCapability'], explicit?: string): ImplementedModuleInfo['category'] {
  if (
    explicit === 'crypted_message' ||
    explicit === 'graphic' ||
    explicit === 'ign_map' ||
    explicit === 'explicit_message'
  ) {
    return explicit;
  }
  if (cap === 'map_overview') return 'ign_map';
  if (cap === 'map_path' || cap === 'elevation_profile') return 'graphic';
  return 'crypted_message';
}

function inferCapability(rawCap?: string): ImplementedModuleInfo['dataCapability'] {
  if (
    rawCap === 'numeric' ||
    rawCap === 'alphabetic' ||
    rawCap === 'alphanumeric' ||
    rawCap === 'symbolic_visual' ||
    rawCap === 'map_path' ||
    rawCap === 'elevation_profile' ||
    rawCap === 'map_overview'
  ) {
    return rawCap;
  }
  return 'alphanumeric';
}

function inferRenderType(rawRender?: string, hasSvgFn = false): ImplementedModuleInfo['renderType'] {
  if (rawRender === 'text' || rawRender === 'grid' || rawRender === 'svg' || rawRender === 'map') {
    return rawRender;
  }
  if (rawRender === 'image') return 'svg';
  return hasSvgFn ? 'svg' : 'text';
}

function buildDiscoveredModuleList(): ImplementedModuleInfo[] {
  const items: Array<ImplementedModuleInfo & { _order: number }> = [];
  const seen = new Set<string>();

  for (const id of getDiscoveredModuleIds()) {
    if (seen.has(id)) continue;
    seen.add(id);

    const mod = m(id);
    const manifest = DISCOVERED_MANIFESTS_MAP.get(id) ?? {};
    const def = mod?.default ?? {};

    const dataCapability = inferCapability(manifest.data_capability ?? def.capability);
    const hasSvgFn = typeof def.renderSvg === 'function';
    const renderType = inferRenderType(manifest.render_type, hasSvgFn);
    const category = inferCategory(dataCapability, manifest.category);

    const fontFaces = Array.isArray(manifest.fontFaces) ? manifest.fontFaces : [];
    const manifestFontClass =
      manifest.fontClass ?? fontFaces.find((f: any) => typeof f?.className === 'string')?.className;
    const hasCustomFont =
      typeof manifest.hasCustomFont === 'boolean'
        ? manifest.hasCustomFont
        : fontFaces.length > 0;
    const supportsDecode =
      typeof manifest.supportsDecode === 'boolean'
        ? manifest.supportsDecode
        : typeof def.decode === 'function';

    const annexeVisibility: AnnexeVisibility | undefined =
      manifest.annexeVisibility === 'auto' ||
      manifest.annexeVisibility === 'optional' ||
      manifest.annexeVisibility === 'none'
        ? manifest.annexeVisibility
        : undefined;
    const defaultAnnexeHelpLevel: DefaultAnnexeHelpLevel | undefined =
      manifest.defaultAnnexeHelpLevel === 'all' ||
      manifest.defaultAnnexeHelpLevel === 'schemas' ||
      manifest.defaultAnnexeHelpLevel === 'half'
        ? manifest.defaultAnnexeHelpLevel
        : undefined;

    const cipherNature = inferCipherNature(
      id,
      manifest.cipherNature,
      dataCapability,
      renderType,
      hasCustomFont,
    );

    const info: ImplementedModuleInfo & { _order: number } = {
      id,
      label: String(manifest.label || manifest.name || def.name || id),
      shortDesc: String(manifest.shortDesc || manifest.description || ''),
      category,
      cipherNature,
      dataCapability,
      renderType,
      accentColor: String(manifest.accentColor || '#2563EB'),
      ...(manifestFontClass ? { fontClass: String(manifestFontClass) } : {}),
      ...(hasCustomFont ? { hasCustomFont: true } : {}),
      ...(supportsDecode ? { supportsDecode: true } : {}),
      ...(manifest.defaultAnnexeId ? { defaultAnnexeId: String(manifest.defaultAnnexeId) } : {}),
      ...(annexeVisibility ? { annexeVisibility } : {}),
      ...(defaultAnnexeHelpLevel ? { defaultAnnexeHelpLevel } : {}),
      _order: typeof manifest.order === 'number' ? manifest.order : 9000,
    };

    items.push(info);
  }

  for (const vb of VIRTUAL_BUILTIN_MODULES) {
    if (seen.has(vb.id)) continue;
    seen.add(vb.id);
    const { order, ...rest } = vb;
    items.push({ ...rest, _order: order });
  }

  items.sort((a, b) => {
    if (a._order !== b._order) return a._order - b._order;
    return a.label.localeCompare(b.label, 'fr');
  });

  return items.map(({ _order, ...info }) => {
    void _order;
    return info;
  });
}

export const IMPLEMENTED_MODULES: ImplementedModuleInfo[] = buildDiscoveredModuleList();

export const MODULE_INFO_MAP: Record<string, ImplementedModuleInfo> = Object.fromEntries(
  IMPLEMENTED_MODULES.map((mod) => [mod.id, mod]),
);

// ── Hybrid Complement Rules ──────────────────────────────────────────────────

const ALPHABETIC_ONLY_MODULES = new Set<string>([
  'avocat',
  'cassis',
  'cesar_rot13',
  'atbash',
  'affine',
  'playfair',
  'bacon',
  'scytale',
  'rail_fence',
  'bifide',
  'vigenere',
  'templier',
  'sceau_templiers',
  'pigpen',
  'rosicrucien',
  'drapeaux',
  'runes_futhark',
  'moon_runes',
  'cirth',
  'ogham',
  'alphabet_grec',
  'tengwar',
  'noir_parler',
  'dorabella',
  'fontana_cipher',
  'gnommish',
  'deadspace',
  'hylian_botw',
  'hylian_ss',
  'hylian_tp',
  'map_cipher',
  'etruscan',
  'phoenician',
  'meroitique',
  'alphabet_arameen',
  'langage_enochien',
  'code_lingua_ignota',
  'ecriture_wiccane_occulte',
  'glyphes_azteques',
  'phases_lunaires',
]);

const NUMERIC_ONLY_MODULES = new Set<string>([
  'cesar_numerique',
  'substitution_mot_cle_10',
  'complement_a_9',
  'systeme_majeur',
  'chiffres_romains',
  'cistercien',
  'maya',
  'siyaq_numbers',
]);

const BASE_NUMERIC_CHOICES: string[] = [
  'cesar_numerique',
  'complement_a_9',
  'substitution_mot_cle_10',
  'chiffres_romains',
  'systeme_majeur',
  'cistercien',
  'maya',
  'siyaq_numbers',
];

const BASE_ALPHABETIC_CHOICES: string[] = [
  'avocat',
  'cassis',
  'cesar_rot13',
  'atbash',
  'vigenere',
  'morse',
  'polybe',
  'bacon',
  'templier',
  'sceau_templiers',
  'pigpen',
  'rosicrucien',
  'wizpen',
  'maritime',
  'drapeaux',
  'semaphore',
  'dancing_men',
  'dorabella',
  'fontana_cipher',
  'mandalorian_mandoa',
  'hexahue',
  'klingon_piqad',
  'aurebesh',
  'star_wars_trade_code',
  'gnommish',
  'deadspace',
  'gerudo',
  'sheikah_botw',
  'hylian_botw',
  'hylian_ss',
  'hylian_tp',
  'hylian_ww',
  'hylian_64',
  'map_cipher',
  'braille',
  'runes_futhark',
  'moon_runes',
  'cirth',
  'ogham',
  'alphabet_grec',
  'tengwar',
  'noir_parler',
  'etruscan',
  'phoenician',
  'meroitique',
  'hieroglyphes_manuel_de_codage',
  'alphabet_arameen',
  'langage_enochien',
  'alphabet_thebain',
  'code_lingua_ignota',
  'ecriture_wiccane_occulte',
  'cuneiforme_persan',
  'glyphes_azteques',
  'baybayin_panitik',
  'art_prehistorique',
  'phases_lunaires',
  'kana_gojuon',
  'langage_covenant_halo',
  'ecritures_fantastiques',
];

export const COMPLEMENT_NUMERIC_CHOICES: ImplementedModuleId[] = BASE_NUMERIC_CHOICES.filter(
  (id) => Boolean(MODULE_INFO_MAP[id]),
);

const EXISTING_ALPHA_SET = new Set<string>(BASE_ALPHABETIC_CHOICES);
export const COMPLEMENT_ALPHABETIC_CHOICES: ImplementedModuleId[] = [
  ...BASE_ALPHABETIC_CHOICES.filter((id) => Boolean(MODULE_INFO_MAP[id])),
  ...IMPLEMENTED_MODULES.filter(
    (mod) =>
      !EXISTING_ALPHA_SET.has(mod.id) &&
      !NUMERIC_ONLY_MODULES.has(mod.id) &&
      mod.dataCapability !== 'numeric' &&
      mod.dataCapability !== 'map_overview' &&
      mod.dataCapability !== 'map_path' &&
      mod.dataCapability !== 'elevation_profile' &&
      mod.id !== 'texte_clair' &&
      mod.id !== 'carte_simple',
  ).map((mod) => mod.id),
];

export function getComplementRole(moduleId: string): 'numeric' | 'alphabetic' | null {
  if (ALPHABETIC_ONLY_MODULES.has(moduleId)) return 'numeric';
  if (NUMERIC_ONLY_MODULES.has(moduleId)) return 'alphabetic';
  const info = MODULE_INFO_MAP[moduleId];
  if (info?.dataCapability === 'numeric') return 'alphabetic';
  if (info?.dataCapability === 'alphabetic') return 'numeric';
  return null;
}

const NON_CIPHER_SCHEMA_IDS = new Set<string>([
  'gilwell',
  'profil_altimetrique',
  'apercu_carte',
  'carte_simple',
]);

const DECODE_GUIDE_FIELD: ModuleSettingField = {
  key: 'decodeGuide',
  label: 'Espace / ligne de décodage',
  type: 'select',
  defaultValue: 'none',
  options: [
    { value: 'none', label: 'Compact (aucun)' },
    { value: 'space', label: 'Espace libre entre lignes' },
    { value: 'underline', label: 'Ligne continue en dessous' },
    { value: 'dashed', label: 'Ligne pointillée en dessous' },
  ],
};

const MODULES_WITH_DEDICATED_FONT_OR_SVG_ONLY = new Set<string>([
  'maritime',
  'templier',
  'sceau_templiers',
  'pigpen',
  'rosicrucien',
  'wizpen',
  'cistercien',
  'maya',
  'tengwar',
  'noir_parler',
  'cirth',
  'moon_runes',
  'runes_futhark',
  'ogham',
  'braille',
  'alphabet_grec',
  'semaphore',
  'dancing_men',
  'dice_cipher',
  'dorabella',
  'fontana_cipher',
  'mandalorian_mandoa',
  'hexahue',
  'klingon_piqad',
  'aurebesh',
  'star_wars_trade_code',
  'gnommish',
  'deadspace',
  'gerudo',
  'sheikah_botw',
  'hylian_botw',
  'hylian_ss',
  'hylian_tp',
  'hylian_ww',
  'hylian_64',
  'code_chinois',
  'map_cipher',
  'codage_vertical',
  'langues_sennaar',
]);

const TEXT_CIPHER_FONT_FIELD: ModuleSettingField = {
  key: 'cipherFont',
  label: 'Police d’affichage',
  type: 'select',
  defaultValue: 'default',
  renderAsFontPicker: true,
  options: [
    { value: 'default', label: 'Par défaut du code', fontClass: 'font-ui-clean', previewText: 'SCOUT RAIDER 123' },
    { value: 'mono', label: 'JetBrains Mono (Chasse fixe)', fontClass: 'font-mono', previewText: 'SCOUT RAIDER 123' },
    { value: 'sans', label: 'Plus Jakarta Sans (Linéaire)', fontClass: 'font-ui-clean', previewText: 'SCOUT RAIDER 123' },
    { value: 'serif', label: 'Source Serif 4 (Classique)', fontClass: 'font-editorial', previewText: 'SCOUT RAIDER 123' },
  ],
};

export const ROMAN_DIGITS_ELIGIBLE_MODULES = new Set<string>([
  'templier',
  'avocat',
  'cassis',
  'cesar_rot13',
  'atbash',
  'affine',
  'vigenere',
  'alphabet_grec',
  'ogham',
]);

const ROMAN_DIGITS_TEXT_MODULES = new Set<string>([
  'avocat',
  'cassis',
  'cesar_rot13',
  'atbash',
  'affine',
  'vigenere',
  'alphabet_grec',
  'ogham',
]);

const ROMAN_DIGITS_FIELD: ModuleSettingField = {
  key: 'romanDigits',
  label: 'Chiffres romains collés (0–9 → O, I, II… IX)',
  type: 'toggle',
  defaultValue: false,
  hint: 'Remplace 0–9 par O, I, II, III, IV, V, VI, VII, VIII, IX collés par chiffre',
};

export function getModuleSettingsSchema(moduleId: string): ModuleSettingField[] {
  const base = MODULE_SETTINGS_MAP[moduleId] || [];
  if (NON_CIPHER_SCHEMA_IDS.has(moduleId)) return base;
  if (moduleId === 'texte_clair') return [...base, TEXT_CIPHER_FONT_FIELD];

  const info = MODULE_INFO_MAP[moduleId];
  const hasDedicatedVisual =
    MODULES_WITH_DEDICATED_FONT_OR_SVG_ONLY.has(moduleId) ||
    Boolean(info?.hasCustomFont || info?.renderType === 'svg');

  const withFont = hasDedicatedVisual ? base : [...base, TEXT_CIPHER_FONT_FIELD];

  const hasRomanField = withFont.some((f) => f.key === 'romanDigits');
  const withRoman =
    !hasRomanField && ROMAN_DIGITS_ELIGIBLE_MODULES.has(moduleId)
      ? [...withFont, ROMAN_DIGITS_FIELD]
      : withFont;

  const role = getComplementRole(moduleId);
  if (!role) return [...withRoman, DECODE_GUIDE_FIELD];

  const choices = role === 'numeric' ? COMPLEMENT_NUMERIC_CHOICES : COMPLEMENT_ALPHABETIC_CHOICES;

  const complementField: ModuleSettingField = {
    key: 'complementModuleId',
    label: role === 'numeric' ? 'Complément (chiffres)' : 'Complément (lettres)',
    type: 'select',
    defaultValue: '',
    options: [
      { value: '', label: 'Aucun (laisser tel quel)' },
      ...choices.map((id) => ({ value: id, label: MODULE_INFO_MAP[id]?.label || id })),
    ],
  };

  return [...withRoman, complementField, DECODE_GUIDE_FIELD];
}

// ── Encode Options & Hybrid Segments ─────────────────────────────────────────

export interface EncodeOptions {
  key?: string;
  offset?: number;
  morseMode?: MorseMode;
  morseSeparatorMode?: MorseSeparatorMode;
  morseDot?: string;
  morseDash?: string;
  morseLetterSep?: string;
  morseWordSep?: string;
  polybeVariant?: PolybeVariant;
  maritimeMode?: MaritimeMode;
  templierMode?: TemplierMode;
  pigpenMode?: 'svg' | 'font_masonic';
  drapeauxMode?: 'svg' | 'text';
  semaphoreMode?: SemaphoreMode;
  semaphoreBase?: SemaphoreBase;
  semaphoreStyle?: SemaphoreStyle;
  semaphoreNumeralMarkers?: boolean;
  dancingMenMode?: DancingMenMode;
  dancingMenFlagMode?: DancingMenFlagMode;
  diceCipherMode?: DiceCipherMode;
  diceKey?: string;
  diceRenderStyle?: DiceRenderStyle;
  dorabellaMode?: DorabellaMode;
  dorabellaVariant?: DorabellaVariant;
  dorabellaKey?: string;
  fontanaMode?: FontanaMode;
  fontanaLatinEquiv?: boolean;
  mandalorianMode?: MandalorianMode;
  hexahueMode?: HexahueMode;
  hexahueSpaceStyle?: HexahueSpaceStyle;
  klingonMode?: KlingonMode;
  klingonStyle?: KlingonStyle;
  aurebeshMode?: AurebeshMode;
  aurebeshStyle?: AurebeshStyle;
  aurebeshDigraphs?: boolean;
  tradeCodeMode?: TradeCodeMode;
  gnommishMode?: GnommishMode;
  deadspaceMode?: DeadspaceMode;
  gerudoMode?: GerudoMode;
  sheikahMode?: SheikahMode;
  sheikahStyle?: SheikahStyle;
  hylianBotwMode?: HylianBotwMode;
  hylianSsMode?: HylianSsMode;
  hylianTpMode?: HylianTpMode;
  hylianTpStyle?: HylianTpStyle;
  hylianWwMode?: HylianWwMode;
  hylian64Mode?: Hylian64Mode;
  chineseVariant?: ChineseVariant;
  chineseDigits?: boolean;
  chineseRotate90?: boolean;
  mapCipherMode?: MapCipherMode;
  verticalStyle?: CodageVerticalStyle;
  verticalDirection?: CodageVerticalDirection;
  verticalRotationMode?: CodageVerticalRotationMode;
  verticalVariableRotation?: boolean;
  verticalStrokeWidth?: number;
  verticalHandwritten?: number;
  verticalCurveRadius?: number;
  verticalWearGaps?: number;
  verticalMaxRows?: number | string;
  verticalMaxWidthPx?: number;
  verticalRuledLines?: boolean;
  verticalMode?: CodageVerticalMode;
  wizpenCase?: WizpenCaseMode;
  wizpenSpacing?: WizpenSpacingMode;
  wizpenMode?: WizpenRenderMode;
  variant?: 'base64' | 'base32';
  t9WordSeparator?: 'zero' | 'slash';
  tapFormat?: TapFormat;
  faces?: number;
  rails?: number;
  period?: number;
  preserveSpaces?: boolean;
  affineA?: number;
  affineB?: number;
  runesMode?: RunesMode;
  runeSeparator?: 'dot' | 'space';
  oghamMode?: OghamMode;
  oghamFeathers?: boolean;
  brailleNumericPrefix?: boolean;
  brailleFrenchAccents?: boolean;
  greekMode?: GreekMode;
  greekCase?: GreekCase;
  greekFont?: 'ui' | 'serif' | 'mono';
  tengwarMode?: TengwarMode;
  tengwarFont?: TengwarFontChoice;
  noirParlerMode?: NoirParlerMode;
  cirthMode?: CirthMode;
  cirthFont?: CirthFontChoice;
  cirthSeparator?: 'dot' | 'colon' | 'space';
  moonRuneMode?: MoonRuneMode;
  moonRunesFont?: MoonRunesFontChoice;
  runesFont?: 'noto_runic' | 'babelstone_runic' | 'runic_alt' | 'system_mono';
  oghamFont?: 'noto_ogham' | 'system_mono';
  brailleFont?: 'noto_symbols2' | 'system_mono';
  cipherFont?: 'default' | 'mono' | 'sans' | 'serif';
  romanDigits?: boolean;
  complementModuleId?: string;
  showSvgLabels?: boolean;
  decodeGuide?: 'none' | 'space' | 'underline' | 'dashed';
  transpositionMode?: SimpleTranspositionMode;
  routePattern?: GridTranspositionMode | RouteCipherPattern;
  spiralMode?: SpiralMode;
  keyboardLayout?: KeyboardLayout;
  pipeline?: string;
  bookText?: string;
  precision?: string;
  utmFormat?: 'mgrs' | 'utm';
  paceLengthCm?: number;
  walkSpeedKmh?: number;
  startTime?: string;
  refPoint?: string;
  renderMode?: 'svg' | 'font' | 'text';
  fontVariant?: string;
  sennaarLanguage?: 'devotees' | 'warriors' | 'bards' | 'alchemists' | 'anchorites';
  sennaarGrammarMode?: 'authentic' | 'literal';
  sennaarIgnoreArticles?: boolean;
  sennaarUnknownMode?: 'badge' | 'skip';
  sennaarShirorekha?: boolean;
  maxSvgWordWidthPx?: number;
  [extraKey: string]: unknown;
}

export interface HybridEncodedSegment {
  kind: 'alpha' | 'numeric' | 'space';
  moduleId: string;
  clear: string;
  leadingSpace: string;
  trailingSpace: string;
  text: string;
  svg: string | null;
  svgItems?: string[] | null;
}

export function renderModuleSvg(
  moduleId: string,
  text: string,
  options: EncodeOptions = {},
): string | null {
  const showLabels = Boolean(options.showSvgLabels);
  const mod = m(moduleId);
  if (!mod) return null;

  if (moduleId === 'cistercien') {
    const res = mod.encodeCistercian?.(text);
    if (!res) return null;
    return mod.renderCistercianSequenceSVG?.(
      res.glyphs.map((g: any) => g.value),
      { showLabels },
    ) ?? null;
  }
  if (moduleId === 'maya') {
    const res = mod.encodeMayan?.(text);
    if (!res) return null;
    return mod.renderMayanSequenceSVG?.(
      res.numbers.map((n: any) => n.value),
      { showLabels },
    ) ?? null;
  }
  if (moduleId === 'maritime' && (options.maritimeMode ?? 'svg') === 'svg') {
    return mod.renderMaritimeFlagsSVG?.(text, { showLabels }) ?? null;
  }
  if (moduleId === 'templier' && (options.templierMode ?? 'svg') === 'svg') {
    return mod.renderTemplierSVG?.(text, {
      showLabels,
      romanDigits: Boolean(options.romanDigits),
    }) ?? null;
  }
  if (moduleId === 'sceau_templiers') {
    return mod.renderSceauTempliersSVG?.(text, { showLabels }) ?? null;
  }
  if (moduleId === 'pigpen' && (options.pigpenMode ?? 'svg') === 'svg') {
    return mod.renderPigpenSVG?.(text, { showLabels }) ?? null;
  }
  if (moduleId === 'rosicrucien') {
    return mod.renderRosicrucienSVG?.(text, { showLabels }) ?? null;
  }
  if (moduleId === 'wizpen' && (options.wizpenMode ?? 'svg') === 'svg') {
    return mod.renderWizpenSVG?.(text, {
      caseMode: options.wizpenCase ?? 'lowercase',
      spacing: options.wizpenSpacing ?? 'compact',
      showLabels,
    }) ?? null;
  }
  if (moduleId === 'drapeaux' && (options.drapeauxMode ?? 'svg') === 'svg') {
    return mod.renderDrapeauxSVG?.(text) ?? null;
  }
  if (moduleId === 'semaphore' && (options.semaphoreMode ?? 'svg') === 'svg') {
    return mod.renderSemaphoreSVG?.(text, {
      base: options.semaphoreBase ?? 'person',
      style: options.semaphoreStyle ?? 'regular',
      numeralMarkers: options.semaphoreNumeralMarkers ?? true,
      showLabels,
    }) ?? null;
  }
  if (moduleId === 'dancing_men' && (options.dancingMenMode ?? 'svg') === 'svg') {
    return mod.renderDancingMenSVG?.(text, {
      flagMode: options.dancingMenFlagMode ?? 'word_end',
      showLabels,
    }) ?? null;
  }
  if (moduleId === 'dice_cipher' && (options.diceRenderStyle ?? 'svg') === 'svg') {
    return mod.renderDiceCipherSVG?.(text, {
      diceCipherMode: options.diceCipherMode ?? 'origin_single',
      diceKey: options.diceKey ?? '1,1,1,1,1',
      decodeGuide: options.decodeGuide ?? 'none',
      showLabels,
    }) ?? null;
  }
  if (moduleId === 'dorabella' && (options.dorabellaMode ?? 'svg') === 'svg') {
    return mod.renderDorabellaSVG?.(text, {
      dorabellaVariant: options.dorabellaVariant ?? 'direct',
      dorabellaKey: options.dorabellaKey ?? 'DORABELLA',
      showLabels,
    }) ?? null;
  }
  if (moduleId === 'fontana_cipher' && (options.fontanaMode ?? 'svg') === 'svg') {
    return mod.renderFontanaSVG?.(text, {
      fontanaLatinEquiv: options.fontanaLatinEquiv ?? true,
      showLabels,
    }) ?? null;
  }
  if (moduleId === 'mandalorian_mandoa' && (options.mandalorianMode ?? 'svg') === 'svg') {
    return mod.renderMandalorianSVG?.(text, { showLabels }) ?? null;
  }
  if (moduleId === 'hexahue' && (options.hexahueMode ?? 'svg') === 'svg') {
    return mod.renderHexahueSVG?.(text, {
      hexahueSpaceStyle: options.hexahueSpaceStyle ?? 'black',
      showLabels,
    }) ?? null;
  }
  if (moduleId === 'klingon_piqad' && (options.klingonMode ?? 'svg') === 'svg') {
    return mod.renderKlingonSVG?.(text, {
      klingonStyle: options.klingonStyle ?? 'hasta',
      showLabels,
    }) ?? null;
  }
  if (moduleId === 'aurebesh' && (options.aurebeshMode ?? 'svg') === 'svg') {
    return mod.renderAurebeshSVG?.(text, {
      aurebeshStyle: options.aurebeshStyle ?? 'standard',
      aurebeshDigraphs: options.aurebeshDigraphs ?? true,
      showLabels,
    }) ?? null;
  }
  if (moduleId === 'star_wars_trade_code' && (options.tradeCodeMode ?? 'svg') === 'svg') {
    return mod.renderTradeCodeSVG?.(text, { showLabels }) ?? null;
  }
  if (moduleId === 'gnommish' && (options.gnommishMode ?? 'svg') === 'svg') {
    return mod.renderGnommishSVG?.(text, { showLabels }) ?? null;
  }
  if (moduleId === 'deadspace' && (options.deadspaceMode ?? 'svg') === 'svg') {
    return mod.renderDeadspaceSVG?.(text, { showLabels }) ?? null;
  }
  if (moduleId === 'gerudo' && (options.gerudoMode ?? 'svg') === 'svg') {
    return mod.renderGerudoSVG?.(text, { showLabels }) ?? null;
  }
  if (moduleId === 'sheikah_botw' && (options.sheikahMode ?? 'svg') === 'svg') {
    return mod.renderSheikahSVG?.(text, {
      sheikahStyle: options.sheikahStyle ?? 'regular',
      showLabels,
    }) ?? null;
  }
  if (moduleId === 'hylian_botw' && (options.hylianBotwMode ?? 'svg') === 'svg') {
    return mod.renderHylianBotwSVG?.(text, { showLabels }) ?? null;
  }
  if (moduleId === 'hylian_ss' && (options.hylianSsMode ?? 'svg') === 'svg') {
    return mod.renderHylianSsSVG?.(text, { showLabels }) ?? null;
  }
  if (moduleId === 'hylian_tp' && (options.hylianTpMode ?? 'svg') === 'svg') {
    return mod.renderHylianTpSVG?.(text, {
      hylianTpStyle: options.hylianTpStyle ?? 'gcn_regular',
      showLabels,
    }) ?? null;
  }
  if (moduleId === 'hylian_ww' && (options.hylianWwMode ?? 'svg') === 'svg') {
    return mod.renderHylianWwSVG?.(text, { showLabels }) ?? null;
  }
  if (moduleId === 'hylian_64' && (options.hylian64Mode ?? 'svg') === 'svg') {
    return mod.renderHylian64SVG?.(text, { showLabels }) ?? null;
  }
  if (moduleId === 'code_chinois') {
    return mod.renderCodeChinoisSVG?.(text, {
      chineseVariant: options.chineseVariant ?? 'classic',
      chineseDigits: Boolean(options.chineseDigits),
      chineseRotate90: Boolean(options.chineseRotate90),
      showLabels,
    }) ?? null;
  }
  if (moduleId === 'map_cipher' && (options.mapCipherMode ?? 'svg') === 'svg') {
    return mod.renderMapCipherSVG?.(text, { showLabels }) ?? null;
  }
  if (moduleId === 'codage_vertical' && (options.verticalMode ?? 'svg') === 'svg') {
    return mod.renderCodageVerticalSVG?.(text, {
      verticalStyle: options.verticalStyle ?? 'courbes',
      verticalDirection: options.verticalDirection ?? 'rows_bottom_up',
      verticalRotationMode: options.verticalRotationMode,
      verticalVariableRotation: options.verticalVariableRotation,
      verticalStrokeWidth: options.verticalStrokeWidth ?? 1.8,
      verticalHandwritten: options.verticalHandwritten ?? 65,
      verticalCurveRadius: options.verticalCurveRadius ?? 75,
      verticalWearGaps: options.verticalWearGaps ?? 35,
      verticalMaxRows: options.verticalMaxRows ?? 0,
      verticalMaxWidthPx: options.verticalMaxWidthPx,
      verticalRuledLines: options.verticalRuledLines ?? false,
      decodeGuide: options.decodeGuide ?? 'none',
      showLabels,
    }) ?? null;
  }
  if (moduleId === 'tengwar' && isTengwarSvgFont(options.tengwarFont ?? 'svg')) {
    return mod.renderTengwarSVG?.(text, {
      mode: options.tengwarMode ?? 'french_general',
      showLabels,
    }) ?? null;
  }
  if (moduleId === 'noir_parler' && isTengwarSvgFont(options.tengwarFont ?? 'svg_ring')) {
    return mod.renderNoirParlerSVG?.(text, {
      mode: options.noirParlerMode ?? 'black_speech',
      showLabels,
    }) ?? null;
  }
  if (moduleId === 'cirth' && (options.cirthFont ?? 'svg') === 'svg') {
    return mod.renderCirthSVG?.(text, {
      mode: options.cirthMode ?? 'angerthas_erebor',
      separator: options.cirthSeparator ?? 'dot',
      showLabels,
    }) ?? null;
  }

  // Generic plugin fallback for newly pasted modules exporting default.renderSvg
  if (
    typeof mod.default?.renderSvg === 'function' &&
    !NON_CIPHER_SCHEMA_IDS.has(moduleId) &&
    options.renderMode !== 'font' &&
    options.renderMode !== 'text'
  ) {
    const out = mod.default.renderSvg(text, options);
    return typeof out === 'string' ? out : null;
  }
  return null;
}

export function resolvePluginFontClass(
  moduleId: string,
  options: EncodeOptions = {},
): string | null {
  const mod = m(moduleId);
  if (typeof mod?.default?.getFontClass === 'function') {
    const cls = mod.default.getFontClass(options);
    if (typeof cls === 'string' && cls.trim()) return cls.trim();
  }
  const manifest = getDiscoveredManifest(moduleId);
  if (typeof manifest?.fontClass === 'string' && manifest.fontClass.trim()) {
    return manifest.fontClass.trim();
  }
  return null;
}

export function renderModuleSvgItems(
  moduleId: string,
  text: string,
  options: EncodeOptions = {},
): string[] | null {
  const showLabels = Boolean(options.showSvgLabels);
  const mod = m(moduleId);
  if (!mod) return null;

  if (moduleId === 'cistercien') {
    const res = mod.encodeCistercian?.(text);
    if (!res) return null;
    const items = mod.renderCistercianGlyphSVGs?.(
      res.glyphs.map((g: any) => g.value),
      { showLabels },
    );
    return Array.isArray(items) ? items.map((item: any) => item.svg) : null;
  }
  if (moduleId === 'maya') {
    const res = mod.encodeMayan?.(text);
    if (!res) return null;
    const list: number[] = res.numbers.length > 0 ? res.numbers.map((n: any) => n.value) : [0];
    return list.map((n) => mod.renderMayanSequenceSVG?.([n], { showLabels }) ?? '');
  }
  if (typeof mod.default?.renderSvgItems === 'function') {
    return mod.default.renderSvgItems(text, options) ?? null;
  }
  return null;
}

const SVG_WORD_SPLITTABLE_MODULES = new Set<string>([
  'templier',
  'sceau_templiers',
  'pigpen',
  'rosicrucien',
  'wizpen',
  'maritime',
  'tengwar',
  'noir_parler',
  'cirth',
  'semaphore',
  'dancing_men',
  'dorabella',
  'fontana_cipher',
  'mandalorian_mandoa',
  'klingon_piqad',
  'aurebesh',
  'star_wars_trade_code',
  'gnommish',
  'deadspace',
  'gerudo',
  'sheikah_botw',
  'hylian_botw',
  'hylian_ss',
  'hylian_tp',
  'hylian_ww',
  'hylian_64',
  'code_chinois',
  'map_cipher',
  'morse_mountain',
  'wig_wag',
]);

const DEFAULT_MAX_SVG_WORD_WIDTH_PX = 460;

function extractSvgPixelWidth(svg: string | null | undefined): number | null {
  if (!svg) return null;
  const wMatch = svg.match(/<svg[^>]*?\swidth=["'](\d+(?:\.\d+)?)(?:px)?["']/i);
  if (wMatch) {
    const val = parseFloat(wMatch[1]);
    if (Number.isFinite(val) && val > 0) return val;
  }
  const vbMatch = svg.match(/viewBox=["']\s*[-\d.]+\s+[-\d.]+\s+(\d+(?:\.\d+)?)\s+\d+(?:\.\d+)?\s*["']/i);
  if (vbMatch) {
    const val = parseFloat(vbMatch[1]);
    if (Number.isFinite(val) && val > 0) return val;
  }
  return null;
}

function isModuleSvgWordSplittable(moduleId: string): boolean {
  return (
    SVG_WORD_SPLITTABLE_MODULES.has(moduleId) ||
    DISCOVERED_MANIFESTS_MAP.get(moduleId)?.svgWordSplittable === true
  );
}

export function splitOversizedWordSvgChunks(
  moduleId: string,
  word: string,
  opts: EncodeOptions = {},
  maxWidthPx = DEFAULT_MAX_SVG_WORD_WIDTH_PX,
): Array<{ textPart: string; svg: string }> {
  const fullSvg = renderModuleSvg(moduleId, word, opts);
  if (!fullSvg) return [];
  const limit = Math.max(120, Number(maxWidthPx) || DEFAULT_MAX_SVG_WORD_WIDTH_PX);
  const fullW = extractSvgPixelWidth(fullSvg);
  const chars = Array.from(word);
  if (fullW === null || fullW <= limit || chars.length <= 1) {
    return [{ textPart: word, svg: fullSvg }];
  }

  const chunks: Array<{ textPart: string; svg: string }> = [];
  let pos = 0;
  let estLen = Math.max(1, Math.floor((chars.length * limit) / fullW));

  while (pos < chars.length) {
    let len = Math.min(estLen, chars.length - pos);
    let sub = chars.slice(pos, pos + len).join('');
    let subSvg = renderModuleSvg(moduleId, sub, opts);
    let subW = extractSvgPixelWidth(subSvg);

    while (len > 1 && subW !== null && subW > limit) {
      const shrunk = Math.floor((len * limit) / subW);
      len = shrunk < len ? Math.max(1, shrunk) : len - 1;
      sub = chars.slice(pos, pos + len).join('');
      subSvg = renderModuleSvg(moduleId, sub, opts);
      subW = extractSvgPixelWidth(subSvg);
    }

    // Greedily pack up to limit if estimate undershot noticeably
    while (pos + len < chars.length && subW !== null && subW < limit * 0.78) {
      const nextSub = chars.slice(pos, pos + len + 1).join('');
      const nextSvg = renderModuleSvg(moduleId, nextSub, opts);
      const nextW = extractSvgPixelWidth(nextSvg);
      if (nextSvg && nextW !== null && nextW <= limit) {
        len += 1;
        sub = nextSub;
        subSvg = nextSvg;
        subW = nextW;
      } else {
        break;
      }
    }

    estLen = Math.max(1, len);
    chunks.push({ textPart: sub, svg: subSvg || fullSvg });
    pos += len;
  }

  return chunks;
}

export function encodeHybridSegments(
  primaryId: string,
  complementId: string | undefined,
  text: string,
  options: EncodeOptions = {},
): {
  isHybrid: boolean;
  hasSvg: boolean;
  textOutput: string;
  segments: HybridEncodedSegment[];
} {
  const role = complementId ? getComplementRole(primaryId) : null;
  const baseOpts: EncodeOptions = { ...options, complementModuleId: undefined };
  const maxSvgWordWidthPx = Math.max(
    140,
    Number(options.maxSvgWordWidthPx ?? DEFAULT_MAX_SVG_WORD_WIDTH_PX) || DEFAULT_MAX_SVG_WORD_WIDTH_PX,
  );

  if (!role || !complementId || complementId === primaryId || !text) {
    const encodedText = encodeWithModule(primaryId, text, baseOpts);
    const svg = renderModuleSvg(primaryId, text, baseOpts);
    const svgItems = renderModuleSvgItems(primaryId, text, baseOpts);

    if (
      svg &&
      !svgItems &&
      primaryId === 'hexahue' &&
      text.includes('\n')
    ) {
      const tokens = text.split(/(\n+)/);
      const lineSegments: HybridEncodedSegment[] = [];
      for (const tok of tokens) {
        if (!tok) continue;
        if (/^\n+$/.test(tok)) {
          lineSegments.push({
            kind: 'space',
            moduleId: primaryId,
            clear: tok,
            leadingSpace: tok,
            trailingSpace: '',
            text: '',
            svg: null,
            svgItems: null,
          });
        } else {
          lineSegments.push({
            kind: 'alpha',
            moduleId: primaryId,
            clear: tok,
            leadingSpace: '',
            trailingSpace: '',
            text: encodeWithModule(primaryId, tok, baseOpts),
            svg: renderModuleSvg(primaryId, tok, baseOpts),
            svgItems: null,
          });
        }
      }
      if (lineSegments.some((s) => Boolean(s.svg))) {
        return {
          isHybrid: false,
          hasSvg: true,
          textOutput: encodedText,
          segments: lineSegments,
        };
      }
    }

    if (
      svg &&
      !svgItems &&
      isModuleSvgWordSplittable(primaryId)
    ) {
      const tokens = /\s/.test(text) ? text.split(/(\s+)/) : [text];
      const wordSegments: HybridEncodedSegment[] = [];
      for (const tok of tokens) {
        if (!tok) continue;
        if (/^\s+$/.test(tok)) {
          wordSegments.push({
            kind: 'space',
            moduleId: primaryId,
            clear: tok,
            leadingSpace: tok,
            trailingSpace: '',
            text: '',
            svg: null,
            svgItems: null,
          });
        } else {
          const chunks = splitOversizedWordSvgChunks(
            primaryId,
            tok,
            baseOpts,
            maxSvgWordWidthPx,
          );
          if (chunks.length > 0) {
            chunks.forEach((chunk, cIdx) => {
              wordSegments.push({
                kind: 'alpha',
                moduleId: primaryId,
                clear: chunk.textPart,
                leadingSpace: '',
                trailingSpace: cIdx < chunks.length - 1 ? '\n' : '',
                text: encodeWithModule(primaryId, chunk.textPart, baseOpts),
                svg: chunk.svg,
                svgItems: null,
              });
            });
          } else {
            const wordSvg = renderModuleSvg(primaryId, tok, baseOpts);
            const wordEnc = encodeWithModule(primaryId, tok, baseOpts);
            wordSegments.push({
              kind: 'alpha',
              moduleId: primaryId,
              clear: tok,
              leadingSpace: '',
              trailingSpace: '',
              text: wordEnc,
              svg: wordSvg,
              svgItems: null,
            });
          }
        }
      }
      if (wordSegments.some((s) => Boolean(s.svg))) {
        return {
          isHybrid: false,
          hasSvg: true,
          textOutput: encodedText,
          segments: wordSegments,
        };
      }
    }

    return {
      isHybrid: false,
      hasSvg: Boolean(svg),
      textOutput: encodedText,
      segments: [
        {
          kind: role === 'alphabetic' ? 'numeric' : 'alpha',
          moduleId: primaryId,
          clear: text,
          leadingSpace: '',
          trailingSpace: '',
          text: encodedText,
          svg,
          svgItems,
        },
      ],
    };
  }

  const primarySchemaKeys = new Set((MODULE_SETTINGS_MAP[primaryId] || []).map((f) => f.key));
  const complementOpts: EncodeOptions = {
    ...baseOpts,
    ...(primarySchemaKeys.has('offset') ? { offset: undefined } : {}),
    ...(primarySchemaKeys.has('key') ? { key: undefined } : {}),
  };
  const alphaOpts = role === 'numeric' ? baseOpts : complementOpts;
  const numOpts = role === 'numeric' ? complementOpts : baseOpts;

  const alphaId = role === 'numeric' ? primaryId : complementId;
  const numId = role === 'numeric' ? complementId : primaryId;

  const parts = text.split(/(\d+)/);
  const segments: HybridEncodedSegment[] = [];

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!part) continue;

    if (i % 2 === 1) {
      const encoded = encodeWithModule(numId, part, numOpts);
      const svg = renderModuleSvg(numId, part, numOpts);
      const svgItems = renderModuleSvgItems(numId, part, numOpts);
      if (svg && !svgItems && isModuleSvgWordSplittable(numId)) {
        const chunks = splitOversizedWordSvgChunks(numId, part, numOpts, maxSvgWordWidthPx);
        if (chunks.length > 1) {
          chunks.forEach((chunk, cIdx) => {
            segments.push({
              kind: 'numeric',
              moduleId: numId,
              clear: chunk.textPart,
              leadingSpace: '',
              trailingSpace: cIdx < chunks.length - 1 ? '\n' : '',
              text: encodeWithModule(numId, chunk.textPart, numOpts),
              svg: chunk.svg,
              svgItems: null,
            });
          });
          continue;
        }
      }
      segments.push({
        kind: 'numeric',
        moduleId: numId,
        clear: part,
        leadingSpace: '',
        trailingSpace: '',
        text: encoded,
        svg,
        svgItems,
      });
    } else {
      const match = part.match(/^(\s*)([\s\S]*?)(\s*)$/);
      const leadingSpace = match ? match[1] : '';
      const core = match ? match[2] : part;
      const trailingSpace = match ? match[3] : '';
      if (!core) {
        segments.push({
          kind: 'space',
          moduleId: alphaId,
          clear: part,
          leadingSpace: part,
          trailingSpace: '',
          text: '',
          svg: null,
          svgItems: null,
        });
      } else {
        const hasLetter = /[A-Za-zÀ-ÿ]/.test(core);
        const encoded = hasLetter ? encodeWithModule(alphaId, core, alphaOpts) : core;
        const svg = hasLetter ? renderModuleSvg(alphaId, core, alphaOpts) : null;
        const svgItems = hasLetter ? renderModuleSvgItems(alphaId, core, alphaOpts) : null;
        if (hasLetter && svg && !svgItems && isModuleSvgWordSplittable(alphaId)) {
          const tokens = /\s/.test(core) ? core.split(/(\s+)/) : [core];
          let pushedAny = false;
          tokens.forEach((tok, tIdx) => {
            if (!tok) return;
            const segLead = tIdx === 0 ? leadingSpace : '';
            const segTrail = tIdx === tokens.length - 1 ? trailingSpace : '';
            if (/^\s+$/.test(tok)) {
              segments.push({
                kind: 'space',
                moduleId: alphaId,
                clear: tok,
                leadingSpace: `${segLead}${tok}${segTrail}`,
                trailingSpace: '',
                text: '',
                svg: null,
                svgItems: null,
              });
              pushedAny = true;
              return;
            }
            const chunks = splitOversizedWordSvgChunks(alphaId, tok, alphaOpts, maxSvgWordWidthPx);
            if (chunks.length > 0) {
              chunks.forEach((chunk, cIdx) => {
                segments.push({
                  kind: 'alpha',
                  moduleId: alphaId,
                  clear: chunk.textPart,
                  leadingSpace: cIdx === 0 ? segLead : '',
                  trailingSpace: cIdx < chunks.length - 1 ? '\n' : segTrail,
                  text: encodeWithModule(alphaId, chunk.textPart, alphaOpts),
                  svg: chunk.svg,
                  svgItems: null,
                });
              });
              pushedAny = true;
            }
          });
          if (pushedAny) continue;
        }
        segments.push({
          kind: 'alpha',
          moduleId: alphaId,
          clear: core,
          leadingSpace,
          trailingSpace,
          text: encoded,
          svg,
          svgItems,
        });
      }
    }
  }

  const textOutput = segments
    .map((s) => `${s.leadingSpace}${s.text}${s.trailingSpace}`)
    .join('');

  return {
    isHybrid: true,
    hasSvg: segments.some((s) => Boolean(s.svg)),
    textOutput,
    segments,
  };
}

// ── Cipher Nature & Infinite Stacking Pipeline ───────────────────────────────

export interface CipherStackStepInput {
  moduleId: ImplementedModuleId;
  options?: EncodeOptions;
}

export interface CipherStackStepTrace {
  index: number;
  moduleId: ImplementedModuleId;
  label: string;
  nature: CipherNature;
  options: EncodeOptions;
  input: string;
  outputText: string;
}

export interface CipherStackResult {
  steps: CipherStackStepInput[];
  trace: CipherStackStepTrace[];
  finalModuleId: ImplementedModuleId;
  finalOptions: EncodeOptions;
  finalInputText: string;
  hybrid: {
    isHybrid: boolean;
    hasSvg: boolean;
    textOutput: string;
    segments: HybridEncodedSegment[];
  };
}

export function getCipherNature(
  moduleId: string,
  options?: EncodeOptions,
): CipherNature {
  const info = MODULE_INFO_MAP[moduleId];
  const base = info?.cipherNature ?? 'algorithmic';
  if (base === 'tool') return 'tool';
  if (moduleId === 'morse') {
    return options?.morseMode === 'font' ? 'graphic' : 'algorithmic';
  }
  if (moduleId === 'maritime' && options?.maritimeMode === 'nato') {
    return 'algorithmic';
  }
  if (moduleId === 'drapeaux' && options?.drapeauxMode === 'text') {
    return 'algorithmic';
  }
  if (moduleId === 'dice_cipher' && options?.diceRenderStyle === 'text') {
    return 'algorithmic';
  }
  if (moduleId === 'fontana_cipher' && options?.fontanaMode === 'text') {
    return 'algorithmic';
  }
  if (moduleId === 'map_cipher' && options?.mapCipherMode === 'text') {
    return 'algorithmic';
  }
  if (options?.renderMode === 'text') {
    return 'algorithmic';
  }
  return base;
}

export function hasGraphicCipherInStack(
  steps: CipherStackStepInput[],
): boolean {
  return steps.some((s) => getCipherNature(s.moduleId, s.options) === 'graphic');
}

export function getDefaultOptionsForStackStep(
  moduleId: string,
): EncodeOptions {
  if (moduleId === 'vigenere') return { key: 'MOUSTACHE' };
  if (moduleId === 'substitution_mot_cle_10') return { key: 'CHARLESTON' };
  if (moduleId === 'playfair' || moduleId === 'bifide') return { key: 'SCOUT' };
  if (moduleId === 'adfgvx') return { key: 'RAID' };
  return {};
}

export function canAddCipherToStack(
  existingSteps: CipherStackStepInput[],
  candidateModuleId: ImplementedModuleId,
  candidateOptions?: EncodeOptions,
): { allowed: boolean; reason?: string } {
  const candidateNature = getCipherNature(candidateModuleId, candidateOptions);
  if (candidateNature === 'tool') {
    return {
      allowed: false,
      reason: 'Cet outil topographique ne peut pas être empilé.',
    };
  }
  if (candidateNature === 'graphic' && hasGraphicCipherInStack(existingSteps)) {
    return {
      allowed: false,
      reason:
        'Impossible d’empiler un deuxième code graphique sur un texte déjà chiffré graphiquement.',
    };
  }
  return { allowed: true };
}

export function normalizeCipherStackOrdering(
  steps: CipherStackStepInput[],
): CipherStackStepInput[] {
  const algorithmic: CipherStackStepInput[] = [];
  const graphic: CipherStackStepInput[] = [];
  for (const st of steps) {
    if (!st.moduleId) continue;
    if (getCipherNature(st.moduleId, st.options) === 'graphic') {
      if (graphic.length === 0) graphic.push(st);
    } else {
      algorithmic.push(st);
    }
  }
  return [...algorithmic, ...graphic];
}

export function insertCipherIntoStack(
  existingSteps: CipherStackStepInput[],
  candidateModuleId: ImplementedModuleId,
  candidateOptions?: EncodeOptions,
): { ok: boolean; steps: CipherStackStepInput[]; reason?: string; insertedIndex?: number } {
  const normalizedExisting = normalizeCipherStackOrdering(existingSteps);
  const check = canAddCipherToStack(normalizedExisting, candidateModuleId, candidateOptions);
  if (!check.allowed) {
    return { ok: false, steps: normalizedExisting, reason: check.reason };
  }

  const nextStep: CipherStackStepInput = {
    moduleId: candidateModuleId,
    options:
      candidateOptions && Object.keys(candidateOptions).length > 0
        ? candidateOptions
        : getDefaultOptionsForStackStep(candidateModuleId),
  };

  const graphicIdx = normalizedExisting.findIndex(
    (s) => getCipherNature(s.moduleId, s.options) === 'graphic',
  );
  if (graphicIdx >= 0) {
    // Keep existing graphical cipher as the final step; insert the new algorithmic step right before it
    const nextSteps = [
      ...normalizedExisting.slice(0, graphicIdx),
      nextStep,
      ...normalizedExisting.slice(graphicIdx),
    ];
    return { ok: true, steps: nextSteps, insertedIndex: graphicIdx };
  }

  const nextSteps = [...normalizedExisting, nextStep];
  return { ok: true, steps: nextSteps, insertedIndex: nextSteps.length - 1 };
}

export function encodeCipherStack(
  clearText: string,
  steps: CipherStackStepInput[],
  finalOptionsOverride?: EncodeOptions,
): CipherStackResult {
  const ordered = normalizeCipherStackOrdering(steps);
  if (ordered.length === 0) {
    const fallback = {
      isHybrid: false,
      hasSvg: false,
      textOutput: clearText,
      segments: [
        {
          kind: 'alpha' as const,
          moduleId: 'texte_clair',
          clear: clearText,
          leadingSpace: '',
          trailingSpace: '',
          text: clearText,
          svg: null,
          svgItems: null,
        },
      ],
    };
    return {
      steps: [],
      trace: [],
      finalModuleId: 'texte_clair',
      finalOptions: finalOptionsOverride ?? {},
      finalInputText: clearText,
      hybrid: fallback,
    };
  }

  const trace: CipherStackStepTrace[] = [];
  let currentText = clearText;

  for (let i = 0; i < ordered.length - 1; i++) {
    const step = ordered[i];
    const stepOpts: EncodeOptions = {
      ...getDefaultOptionsForStackStep(step.moduleId),
      ...(step.options ?? {}),
    };
    const nextText = encodeWithModule(step.moduleId, currentText, stepOpts);
    const info = MODULE_INFO_MAP[step.moduleId];
    trace.push({
      index: i,
      moduleId: step.moduleId,
      label: (info?.label || step.moduleId).split(' (')[0],
      nature: getCipherNature(step.moduleId, stepOpts),
      options: stepOpts,
      input: currentText,
      outputText: nextText,
    });
    currentText = nextText;
  }

  const last = ordered[ordered.length - 1];
  const mergedFinalOpts: EncodeOptions = {
    ...getDefaultOptionsForStackStep(last.moduleId),
    ...(last.options ?? {}),
    ...(finalOptionsOverride ?? {}),
  };
  const hybrid = encodeHybridSegments(
    last.moduleId,
    mergedFinalOpts.complementModuleId || undefined,
    currentText,
    mergedFinalOpts,
  );
  const lastInfo = MODULE_INFO_MAP[last.moduleId];
  trace.push({
    index: ordered.length - 1,
    moduleId: last.moduleId,
    label: (lastInfo?.label || last.moduleId).split(' (')[0],
    nature: getCipherNature(last.moduleId, mergedFinalOpts),
    options: mergedFinalOpts,
    input: currentText,
    outputText: hybrid.textOutput,
  });

  return {
    steps: ordered,
    trace,
    finalModuleId: last.moduleId,
    finalOptions: mergedFinalOpts,
    finalInputText: currentText,
    hybrid,
  };
}

function expandDigitsToRomanClusters(text: string): string {
  return text.replace(/[0-9]/g, (d) => {
    const token = ROMAN_DIGIT_TOKENS[d];
    return token ? `${ROMAN_CLUSTER_START}${token}${ROMAN_CLUSTER_END}` : d;
  });
}

function collapseRomanClustersToDigits(text: string): string {
  return text.replace(
    new RegExp(`${ROMAN_CLUSTER_START}([^${ROMAN_CLUSTER_END}]+)${ROMAN_CLUSTER_END}`, 'g'),
    (_m, rawCluster: string) => {
      const upper = rawCluster.toUpperCase().replace(/[BF]/g, 'V');
      return ROMAN_TOKEN_TO_DIGIT[upper] ?? rawCluster;
    },
  );
}

export function encodeWithModule(
  moduleId: string,
  text: string,
  options: EncodeOptions = {},
): string {
  if (options.complementModuleId && getComplementRole(moduleId)) {
    return encodeHybridSegments(moduleId, options.complementModuleId, text, options).textOutput;
  }

  const effectiveText =
    options.romanDigits && ROMAN_DIGITS_TEXT_MODULES.has(moduleId)
      ? expandDigitsToRomanClusters(text)
      : text;

  return encodeModuleCore(moduleId, effectiveText, options);
}

function normalizePluginEncodeResult(result: unknown, fallback: string): string {
  if (typeof result === 'string') return result;
  if (result && typeof result === 'object' && 'encoded_text' in result) {
    const val = (result as { encoded_text?: unknown }).encoded_text;
    if (typeof val === 'string') return val;
  }
  return fallback;
}

function normalizePluginDecodeResult(result: unknown, fallback: string): string {
  if (typeof result === 'string') return result;
  if (result && typeof result === 'object' && 'decoded_text' in result) {
    const val = (result as { decoded_text?: unknown }).decoded_text;
    if (typeof val === 'string') return val;
  }
  if (result && typeof result === 'object' && 'encoded_text' in result) {
    const val = (result as { encoded_text?: unknown }).encoded_text;
    if (typeof val === 'string') return val;
  }
  return fallback;
}

function encodeModuleCore(
  moduleId: string,
  text: string,
  options: EncodeOptions = {},
): string {
  const mod = m(moduleId);
  if (!mod) return text;

  switch (moduleId) {
    case 'morse': {
      const mode = options.morseMode === 'symbols' ? 'unicode' : (options.morseMode ?? 'unicode');
      return mod.encodeMorse(text, {
        mode,
        separatorMode: options.morseSeparatorMode ?? 'slash_double',
        dotSymbol: options.morseDot,
        dashSymbol: options.morseDash,
        letterSep: options.morseLetterSep,
        wordSep: options.morseWordSep,
      }).encoded_text;
    }
    case 'vigenere':
      return mod.encodeVigenere(text, options.key || 'MOUSTACHE', false).encoded_text;
    case 'polybe':
      return mod.encodePolybe(text, options.polybeVariant ?? '6x6').encoded_text;
    case 'avocat':
      return mod.encodeAvocat(text, options.offset ?? 10).encoded_text;
    case 'cassis':
      return mod.encodeCassis(text, options.offset ?? 21).encoded_text;
    case 'cesar_rot13':
      return mod.encodeCesarRot13(text, options.offset ?? 13, false).encoded_text;
    case 'cesar_numerique':
      return mod.encodeCesarNumerique(text, options.offset ?? 3, false).encoded_text;
    case 'substitution_mot_cle_10':
      return mod.encodeSubstitutionMotCle10(text, options.key || 'CHARLESTON', false).encoded_text;
    case 'complement_a_9':
      return mod.encodeComplementA9(text).encoded_text;
    case 'code_telephone_t9':
      return mod.encodeTelephoneT9(text, options.t9WordSeparator ?? 'zero').encoded_text;
    case 'systeme_majeur':
      return mod.encodeSystemeMajeur(text).encoded_text;
    case 'playfair':
      return mod.encodePlayfair(text, options.key || 'SCOUT', false).encoded_text;
    case 'affine':
      return mod.encodeAffine(text, options.affineA ?? 5, options.affineB ?? 8, false).encoded_text;
    case 'atbash':
      return mod.encodeAtbash(text).encoded_text;
    case 'bacon':
      return mod.encodeBacon(text).encoded_text;
    case 'adfgvx':
      return mod.encodeAdfgvx(text, options.key || 'RAID', false).encoded_text;
    case 'tap_code':
      return mod.encodeTapCode(text, options.tapFormat ?? 'dots').encoded_text;
    case 'base32_base64':
      return mod.encodeBase32Base64(text, options.variant ?? 'base64', false).encoded_text;
    case 'binaire':
      return mod.encodeBinaire(text, false).encoded_text;
    case 'chiffres_romains':
      return mod.encodeChiffresRomains(text, false).encoded_text;
    case 'scytale':
      return mod.encodeScytale(text, options.faces ?? 4, false, options.preserveSpaces ?? false).encoded_text;
    case 'rail_fence':
      return mod.encodeRailFence(text, options.rails ?? 3, false, options.preserveSpaces ?? false).encoded_text;
    case 'bifide':
      return mod.encodeBifide(text, options.key || '', options.period ?? 5, false).encoded_text;
    case 'a1z26':
      return mod.encodeA1Z26(text, false).encoded_text;
    case 'code_horloge':
      return mod.encodeCodeHorloge(text, false).encoded_text;
    case 'hexadecimal_ascii':
      return mod.encodeHexAscii(text, false).encoded_text;
    case 'templier':
      return mod.encodeTemplier(text).encoded_text;
    case 'sceau_templiers':
      return mod.encodeSceauTempliers(text).encoded_text;
    case 'pigpen':
      return mod.encodePigpen(text).encoded_text;
    case 'rosicrucien':
      return mod.encodeRosicrucien(text).encoded_text;
    case 'wizpen':
      return mod.encodeWizpen(text, options.wizpenCase ?? 'lowercase').encoded_text;
    case 'maritime':
      return mod.encodeMaritime(text, options.maritimeMode ?? 'svg').encoded_text;
    case 'cistercien':
      return mod.encodeCistercian(text).encoded_text;
    case 'maya':
      return mod.encodeMayan(text).encoded_text;
    case 'runes_futhark':
      return mod.encodeRunesFuthark(
        text,
        options.runesMode ?? 'reversible',
        options.runeSeparator ?? 'dot',
        options.runesFont ?? 'noto_runic',
      ).encoded_text;
    case 'ogham':
      return mod.encodeOgham(text, options.oghamFeathers ?? true, options.oghamMode ?? 'reversible').encoded_text;
    case 'braille':
      return mod.encodeBraille(
        text,
        options.brailleNumericPrefix ?? true,
        options.brailleFrenchAccents ?? true,
      ).encoded_text;
    case 'alphabet_grec':
      return mod.encodeAlphabetGrec(text, options.greekMode ?? 'reversible', options.greekCase ?? 'upper').encoded_text;
    case 'tengwar':
      return mod.encodeTengwar(
        text,
        options.tengwarMode ?? 'french_general',
        options.tengwarFont ?? 'svg',
      ).encoded_text;
    case 'noir_parler':
      return mod.encodeNoirParler(
        text,
        options.noirParlerMode ?? 'black_speech',
        options.tengwarFont ?? 'svg_ring',
      ).encoded_text;
    case 'cirth':
      return mod.encodeCirth(
        text,
        options.cirthMode ?? 'angerthas_erebor',
        options.cirthFont ?? 'svg',
        options.cirthSeparator ?? 'dot',
      ).encoded_text;
    case 'moon_runes':
      return mod.encodeMoonRunes(
        text,
        options.moonRuneMode ?? 'hobbit_phonetic',
        options.runeSeparator ?? 'dot',
      ).encoded_text;
    case 'drapeaux':
      return mod.encodeDrapeaux(text).encoded_text;
    case 'semaphore':
      return mod.encodeSemaphore(text, {
        base: options.semaphoreBase ?? 'person',
        style: options.semaphoreStyle ?? 'regular',
        numeralMarkers: options.semaphoreNumeralMarkers ?? true,
      }).encoded_text;
    case 'dancing_men':
      return mod.encodeDancingMen(text, {
        flagMode: options.dancingMenFlagMode ?? 'word_end',
      }).encoded_text;
    case 'dice_cipher':
      return mod.encodeDiceCipher(text, {
        diceCipherMode: options.diceCipherMode ?? 'origin_single',
        diceKey: options.diceKey ?? '1,1,1,1,1',
      });
    case 'dorabella':
      return mod.encodeDorabella(text, {
        dorabellaVariant: options.dorabellaVariant ?? 'direct',
        dorabellaKey: options.dorabellaKey ?? 'DORABELLA',
      });
    case 'fontana_cipher':
      return mod.encodeFontana(text, {
        fontanaLatinEquiv: options.fontanaLatinEquiv ?? true,
      });
    case 'mandalorian_mandoa':
      return mod.encodeMandalorian(text);
    case 'hexahue':
      return mod.encodeHexahue(text, {
        hexahueSpaceStyle: options.hexahueSpaceStyle ?? 'black',
      });
    case 'klingon_piqad':
      return mod.encodeKlingon(text);
    case 'aurebesh':
      return mod.encodeAurebesh(text, {
        aurebeshDigraphs: options.aurebeshDigraphs ?? true,
      });
    case 'star_wars_trade_code':
      return mod.encodeTradeCode(text);
    case 'gnommish':
      return mod.encodeGnommish(text);
    case 'deadspace':
      return mod.encodeDeadspace(text);
    case 'gerudo':
      return mod.encodeGerudo(text);
    case 'sheikah_botw':
      return mod.encodeSheikah(text);
    case 'hylian_botw':
      return mod.encodeHylianBotw(text);
    case 'hylian_ss':
      return mod.encodeHylianSs(text);
    case 'hylian_tp':
      return mod.encodeHylianTp(text);
    case 'hylian_ww':
      return mod.encodeHylianWw(text);
    case 'hylian_64':
      return mod.encodeHylian64(text);
    case 'code_chinois':
      return mod.encodeCodeChinois(text, {
        chineseVariant: options.chineseVariant ?? 'classic',
        chineseDigits: Boolean(options.chineseDigits),
      });
    case 'map_cipher':
      return mod.encodeMapCipher(text);
    case 'codage_vertical':
      return mod.encodeCodageVertical(text, options);
    case 'transposition_colonnes':
      return mod.encodeTranspositionColonnes(
        text,
        options.key || 'SCOUT',
        false,
        options.preserveSpaces ?? false,
      ).encoded_text;
    case 'transposition_simple':
      return mod.encodeTranspositionSimple(
        text,
        options.transpositionMode ?? 'word_reverse',
      ).encoded_text;
    case 'grid_transposition': {
      const rp = options.routePattern;
      const gMode: GridTranspositionMode =
        rp === 'columns' || rp === 'snake' || rp === 'diagonal' ? rp : 'columns';
      return mod.encodeGridTransposition(
        text,
        options.faces ?? 4,
        gMode,
        false,
        options.preserveSpaces ?? false,
      ).encoded_text;
    }
    case 'route_cipher': {
      const rp = options.routePattern;
      const rPat: RouteCipherPattern =
        rp === 'spiral_cw' || rp === 'snake_vert' || rp === 'diag_tr' ? rp : 'spiral_cw';
      return mod.encodeRouteCipher(
        text,
        options.faces ?? 5,
        rPat,
        false,
        options.preserveSpaces ?? false,
      ).encoded_text;
    }
    case 'spiral_cipher':
      return mod.encodeSpiralCipher(
        text,
        options.spiralMode ?? 'inward',
        false,
        options.preserveSpaces ?? false,
      ).encoded_text;
    case 'digraph_cipher':
      return mod.encodeDigraphCipher(text, options.key || 'RAID SCOUT', false).encoded_text;
    case 'trifid':
      return mod.encodeTrifid(text, options.key || 'SCOUT', options.period ?? 5, false).encoded_text;
    case 'keyboard_code':
      return mod.encodeKeyboardCode(
        text,
        options.keyboardLayout ?? 'azerty',
        options.offset ?? 1,
        false,
      ).encoded_text;
    case 'combination_cipher':
      return mod.encodeCombinationCipher(text, options.pipeline || 'cesar:+3 | atbash').encoded_text;
    case 'beale_cipher':
      return mod.encodeBealeCipher(text, options.bookText || undefined).encoded_text;
    case 'book_cipher':
      return mod.encodeBookCipher(text, options.bookText || undefined).encoded_text;
    case 'null_cipher':
      return mod.encodeNullCipher(text, options.offset ?? 1).encoded_text;
    case 'one_time_pad':
      return mod.encodeOneTimePad(text, options.key || 'SCOUTRAIDERECLAIREUR', false).encoded_text;
    case 'polygraphia':
      return mod.encodePolygraphia(text, options.period ?? 3).encoded_text;
    case 'western_university_code':
      return mod.encodeWesternUniversity(text, options.offset ?? 0).encoded_text;
    case 'huttese':
      return mod.encodeHuttese(text, options.preserveSpaces ?? true).encoded_text;
    case 'plus_codes':
      return mod.encodePlusCodes(text, options.precision ?? '10').encoded_text;
    case 'grille_mgrs_utm':
      return mod.encodeGrilleMgrsUtm(
        text,
        options.utmFormat ?? 'mgrs',
        options.precision ?? '5',
      ).encoded_text;
    case 'navigation_estime':
      return mod.encodeNavigationEstime(
        text,
        options.paceLengthCm ?? 145,
        options.walkSpeedKmh ?? 4,
      ).encoded_text;
    case 'itineraire_chronometre':
      return mod.encodeItineraireChronometre(
        text,
        options.startTime || '08:30',
        options.walkSpeedKmh ?? 4,
      ).encoded_text;
    case 'methode_point_reference':
      return mod.encodePointReference(text, options.refPoint || '48.8566, 2.3522').encoded_text;
    case 'trace_gisement_xy':
      return mod.encodeTraceGisementXY(text, options.preserveSpaces ?? true).encoded_text;
    case 'balisage_reflexe_nocturne':
      return mod.encodeBalisageNocturne(text, options.preserveSpaces ?? true).encoded_text;
    case 'tableau_azimuts_distances':
      return mod.encodeTableauAzimuts(text, options.preserveSpaces ?? true).encoded_text;
    case 'texte_clair':
    case 'plain':
    case 'carte_simple':
    case 'carte_ign':
    case 'gilwell':
      return text;
    default: {
      const def = mod.default;
      if (typeof def?.encode === 'function') {
        return normalizePluginEncodeResult(def.encode(text, options), text);
      }
      if (typeof def?.transform === 'function') {
        return normalizePluginEncodeResult(def.transform(text, options), text);
      }
      return text;
    }
  }
}

export function decodeWithModule(
  moduleId: string,
  text: string,
  options: EncodeOptions = {},
): string {
  const decoded = decodeModuleCore(moduleId, text, options);
  if (
    decoded.includes(ROMAN_CLUSTER_START) ||
    (options.romanDigits && ROMAN_DIGITS_TEXT_MODULES.has(moduleId))
  ) {
    return collapseRomanClustersToDigits(decoded);
  }
  return decoded;
}

function decodeModuleCore(
  moduleId: string,
  text: string,
  options: EncodeOptions = {},
): string {
  const mod = m(moduleId);
  if (!mod) return text;

  switch (moduleId) {
    case 'morse':
      return mod.decodeMorse(text, {
        separatorMode: options.morseSeparatorMode,
        dotSymbol: options.morseDot,
        dashSymbol: options.morseDash,
        letterSep: options.morseLetterSep,
        wordSep: options.morseWordSep,
      });
    case 'polybe':
      return mod.decodePolybe(text, options.polybeVariant ?? '6x6');
    case 'vigenere':
      return mod.decodeVigenere(text, options.key || 'MOUSTACHE');
    case 'avocat': {
      const off = options.offset ?? 10;
      return mod.encodeAvocat(text, (26 - (off % 26)) % 26).encoded_text;
    }
    case 'cassis': {
      const off = options.offset ?? 21;
      return mod.encodeCassis(text, (26 - (off % 26)) % 26).encoded_text;
    }
    case 'cesar_rot13':
      return mod.encodeCesarRot13(text, options.offset ?? 13, true).encoded_text;
    case 'cesar_numerique':
      return mod.encodeCesarNumerique(text, options.offset ?? 3, true).encoded_text;
    case 'substitution_mot_cle_10':
      return mod.encodeSubstitutionMotCle10(text, options.key || 'CHARLESTON', true).encoded_text;
    case 'complement_a_9':
      return mod.encodeComplementA9(text).encoded_text;
    case 'code_telephone_t9':
      return mod.decodeTelephoneT9(text);
    case 'systeme_majeur':
      return mod.decodeSystemeMajeur(text);
    case 'playfair':
      return mod.encodePlayfair(text, options.key || 'SCOUT', true).encoded_text;
    case 'affine':
      return mod.encodeAffine(text, options.affineA ?? 5, options.affineB ?? 8, true).encoded_text;
    case 'atbash':
      return mod.encodeAtbash(text).encoded_text;
    case 'bacon':
      return mod.decodeBacon(text);
    case 'adfgvx':
      return mod.encodeAdfgvx(text, options.key || 'RAID', true).encoded_text;
    case 'tap_code':
      return mod.decodeTapCode(text);
    case 'base32_base64':
      return mod.encodeBase32Base64(text, options.variant ?? 'base64', true).encoded_text;
    case 'binaire':
      return mod.encodeBinaire(text, true).encoded_text;
    case 'chiffres_romains':
      return mod.encodeChiffresRomains(text, true).encoded_text;
    case 'scytale':
      return mod.encodeScytale(text, options.faces ?? 4, true, options.preserveSpaces ?? false).encoded_text;
    case 'rail_fence':
      return mod.encodeRailFence(text, options.rails ?? 3, true, options.preserveSpaces ?? false).encoded_text;
    case 'bifide':
      return mod.encodeBifide(text, options.key || '', options.period ?? 5, true).encoded_text;
    case 'a1z26':
      return mod.encodeA1Z26(text, true).encoded_text;
    case 'code_horloge':
      return mod.encodeCodeHorloge(text, true).encoded_text;
    case 'hexadecimal_ascii':
      return mod.encodeHexAscii(text, true).encoded_text;
    case 'templier':
      return mod.decodeTemplier(text);
    case 'sceau_templiers':
      return mod.decodeSceauTempliers(text);
    case 'pigpen':
      return mod.decodePigpen(text);
    case 'rosicrucien':
      return mod.decodeRosicrucien(text);
    case 'wizpen':
      return mod.decodeWizpen(text);
    case 'maritime':
      return mod.decodeMaritime(text);
    case 'drapeaux':
      return mod.decodeDrapeaux(text);
    case 'semaphore':
      return mod.decodeSemaphore(text);
    case 'dancing_men':
      return mod.decodeDancingMen(text);
    case 'dice_cipher':
      return mod.decodeDiceCipher(text, {
        diceCipherMode: options.diceCipherMode ?? 'origin_single',
        diceKey: options.diceKey ?? '1,1,1,1,1',
      });
    case 'dorabella':
      return mod.decodeDorabella(text, {
        dorabellaVariant: options.dorabellaVariant ?? 'direct',
        dorabellaKey: options.dorabellaKey ?? 'DORABELLA',
      });
    case 'fontana_cipher':
      return mod.decodeFontana(text);
    case 'mandalorian_mandoa':
      return mod.decodeMandalorian(text);
    case 'hexahue':
      return mod.decodeHexahue(text);
    case 'klingon_piqad':
      return mod.decodeKlingon(text);
    case 'aurebesh':
      return mod.decodeAurebesh(text);
    case 'star_wars_trade_code':
      return mod.decodeTradeCode(text);
    case 'gnommish':
      return mod.decodeGnommish(text);
    case 'deadspace':
      return mod.decodeDeadspace(text);
    case 'gerudo':
      return mod.decodeGerudo(text);
    case 'sheikah_botw':
      return mod.decodeSheikah(text);
    case 'hylian_botw':
      return mod.decodeHylianBotw(text);
    case 'hylian_ss':
      return mod.decodeHylianSs(text);
    case 'hylian_tp':
      return mod.decodeHylianTp(text);
    case 'hylian_ww':
      return mod.decodeHylianWw(text);
    case 'hylian_64':
      return mod.decodeHylian64(text);
    case 'code_chinois':
      return mod.decodeCodeChinois(text, {
        chineseVariant: options.chineseVariant ?? 'classic',
        chineseDigits: Boolean(options.chineseDigits),
      });
    case 'map_cipher':
      return mod.decodeMapCipher(text);
    case 'codage_vertical':
      return mod.decodeCodageVertical(text);
    case 'cistercien':
      return mod.decodeCistercian(text);
    case 'maya':
      return mod.decodeMayan(text);
    case 'runes_futhark':
      return mod.decodeRunesFuthark(text, options.runesMode ?? 'reversible');
    case 'ogham':
      return mod.decodeOgham(text, options.oghamMode ?? 'reversible');
    case 'braille':
      return mod.decodeBraille(text);
    case 'alphabet_grec':
      return mod.decodeAlphabetGrec(text);
    case 'tengwar':
      return mod.decodeTengwar(text, options.tengwarMode ?? 'french_general').decoded_text;
    case 'noir_parler':
      return mod.decodeNoirParler(text).decoded_text;
    case 'cirth':
      return mod.decodeCirth(text).decoded_text;
    case 'moon_runes':
      return mod.decodeMoonRunes(text, options.moonRuneMode ?? 'hobbit_phonetic');
    case 'transposition_colonnes':
      return mod.encodeTranspositionColonnes(
        text,
        options.key || 'SCOUT',
        true,
        options.preserveSpaces ?? false,
      ).encoded_text;
    case 'transposition_simple':
      return mod.encodeTranspositionSimple(
        text,
        options.transpositionMode ?? 'word_reverse',
      ).encoded_text;
    case 'grid_transposition': {
      const rp = options.routePattern;
      const gMode: GridTranspositionMode =
        rp === 'columns' || rp === 'snake' || rp === 'diagonal' ? rp : 'columns';
      return mod.encodeGridTransposition(
        text,
        options.faces ?? 4,
        gMode,
        true,
        options.preserveSpaces ?? false,
      ).encoded_text;
    }
    case 'route_cipher': {
      const rp = options.routePattern;
      const rPat: RouteCipherPattern =
        rp === 'spiral_cw' || rp === 'snake_vert' || rp === 'diag_tr' ? rp : 'spiral_cw';
      return mod.encodeRouteCipher(
        text,
        options.faces ?? 5,
        rPat,
        true,
        options.preserveSpaces ?? false,
      ).encoded_text;
    }
    case 'spiral_cipher':
      return mod.encodeSpiralCipher(
        text,
        options.spiralMode ?? 'inward',
        true,
        options.preserveSpaces ?? false,
      ).encoded_text;
    case 'digraph_cipher':
      return mod.encodeDigraphCipher(text, options.key || 'RAID SCOUT', true).encoded_text;
    case 'trifid':
      return mod.encodeTrifid(text, options.key || 'SCOUT', options.period ?? 5, true).encoded_text;
    case 'keyboard_code':
      return mod.encodeKeyboardCode(
        text,
        options.keyboardLayout ?? 'azerty',
        options.offset ?? 1,
        true,
      ).encoded_text;
    case 'combination_cipher':
      return mod.decodeCombinationCipher(text, options.pipeline || 'cesar:+3 | atbash').decoded_text;
    case 'beale_cipher':
      return mod.decodeBealeCipher(text, options.bookText || undefined).decoded_text;
    case 'book_cipher':
      return mod.decodeBookCipher(text, options.bookText || undefined).decoded_text;
    case 'null_cipher':
      return mod.decodeNullCipher(text, options.offset ?? 1).decoded_text;
    case 'one_time_pad':
      return mod.decodeOneTimePad(text, options.key || 'SCOUTRAIDERECLAIREUR').decoded_text;
    case 'polygraphia':
      return mod.decodePolygraphia(text).decoded_text;
    case 'western_university_code':
      return mod.decodeWesternUniversity(text, options.offset ?? 0).decoded_text;
    case 'huttese':
      return mod.decodeHuttese(text, options.preserveSpaces ?? true).decoded_text;
    case 'plus_codes':
      return mod.decodePlusCodes(text).decoded_text;
    case 'grille_mgrs_utm':
      return mod.decodeGrilleMgrsUtm(text).decoded_text;
    case 'navigation_estime':
      return mod.decodeNavigationEstime(text).decoded_text;
    case 'itineraire_chronometre':
      return mod.decodeItineraireChronometre(text).decoded_text;
    case 'methode_point_reference':
      return mod.decodePointReference(text, options.refPoint || '48.8566, 2.3522').decoded_text;
    case 'trace_gisement_xy':
      return mod.decodeTraceGisementXY(text).decoded_text;
    case 'balisage_reflexe_nocturne':
      return mod.decodeBalisageNocturne(text).decoded_text;
    case 'tableau_azimuts_distances':
      return mod.decodeTableauAzimuts(text).decoded_text;
    default: {
      const def = mod.default;
      if (typeof def?.decode === 'function') {
        return normalizePluginDecodeResult(def.decode(text, options), text);
      }
      if (typeof def?.encode === 'function') {
        return normalizePluginDecodeResult(def.encode(text, { ...options, decode: true }), text);
      }
      return text;
    }
  }
}

export function getMorseDetails(text: string) {
  return m('morse')?.encodeMorse?.(text, 'unicode') ?? { encoded_text: text, unicode_text: text, ascii_text: text, font_text: text, tokens: [] };
}

export function getMaritimeDetails(text: string) {
  return m('maritime')?.encodeMaritime?.(text) ?? { encoded_text: text, tokens: [] };
}

// ── Safe Dynamic Re-Exports for Components & AnnexeRegistry ──────────────────

export function toMorseFontText(text: string): string {
  return m('morse')?.toMorseFontText?.(text) ?? text;
}
export function toMorseSymbols(text: string): string {
  return m('morse')?.toMorseSymbols?.(text) ?? text;
}
export function encodeMorse(text: string, modeOrOptions: any = 'unicode', sep: any = 'slash_double') {
  return m('morse')?.encodeMorse?.(text, modeOrOptions, sep) ?? { encoded_text: text, unicode_text: text, ascii_text: text, font_text: text, tokens: [] };
}
export function decodeMorse(text: string, options?: any): string {
  return m('morse')?.decodeMorse?.(text, options) ?? text;
}

export function encodeCistercian(text: string): {
  encoded_text: string;
  font_text?: string;
  glyphs: Array<{ value: number; [k: string]: any }>;
} {
  return m('cistercien')?.encodeCistercian?.(text) ?? { encoded_text: '', font_text: '', glyphs: [] };
}
export function decodeCistercian(text: string): string {
  return m('cistercien')?.decodeCistercian?.(text) ?? text;
}
export function renderCistercianGlyphSVGs(
  values: number[],
  opts?: any,
): Array<{ value: number; svg: string }> {
  return m('cistercien')?.renderCistercianGlyphSVGs?.(values, opts) ?? [];
}
export function renderCistercianSequenceSVG(values: number[], opts?: any): string {
  return m('cistercien')?.renderCistercianSequenceSVG?.(values, opts) ?? '';
}
export function renderCistercianKeySVG(opts?: any): string {
  return m('cistercien')?.renderCistercianKeySVG?.(opts) ?? '';
}

export function encodeMayan(text: string): {
  encoded_text: string;
  font_text?: string;
  numbers: Array<{ value: number; [k: string]: any }>;
} {
  return m('maya')?.encodeMayan?.(text) ?? { encoded_text: '', font_text: '', numbers: [] };
}
export function decodeMayan(text: string): string {
  return m('maya')?.decodeMayan?.(text) ?? text;
}
export function renderMayanSequenceSVG(values: number[], opts?: any): string {
  return m('maya')?.renderMayanSequenceSVG?.(values, opts) ?? '';
}
export function renderMayanKeySVG(opts?: any): string {
  return m('maya')?.renderMayanKeySVG?.(opts) ?? '';
}
export function renderScytaleAnnexeDiagramSVG(opts?: any): string {
  return m('scytale')?.renderScytaleAnnexeDiagramSVG?.(opts) ?? '';
}

export function renderMaritimeFlagsSVG(text: string, opts?: any): string {
  return m('maritime')?.renderMaritimeFlagsSVG?.(text, opts) ?? '';
}
export function renderTemplierSVG(text: string, opts?: any): string {
  return m('templier')?.renderTemplierSVG?.(text, opts) ?? '';
}
export function renderTemplierKeySVG(opts?: any): string {
  return m('templier')?.renderTemplierKeySVG?.(opts) ?? '';
}
export function renderTemplierCrossFiguresSVG(opts?: any) {
  return m('templier')?.renderTemplierCrossFiguresSVG?.(opts) ?? [];
}
export function renderSceauTempliersSVG(text: string, opts?: any): string {
  return m('sceau_templiers')?.renderSceauTempliersSVG?.(text, opts) ?? '';
}
export function renderSceauTempliersFiguresSVG(opts?: any) {
  return m('sceau_templiers')?.renderSceauTempliersFiguresSVG?.(opts) ?? [];
}
export function renderPigpenSVG(text: string, opts?: any): string {
  return m('pigpen')?.renderPigpenSVG?.(text, opts) ?? '';
}
export function renderMasonicPigpenFiguresSVG(opts?: any) {
  return m('pigpen')?.renderMasonicPigpenFiguresSVG?.(opts) ?? [];
}
export function renderMorseTreeDiagramSVG(opts?: any): string {
  const mod = m('morse');
  return (
    mod?.renderMorseTreeDiagramSVG?.(opts) ??
    mod?.renderTreeDiagramSVG?.(opts) ??
    mod?.default?.renderTreeDiagramSVG?.(opts) ??
    ''
  );
}
export function renderTabulaRectaDiagramSVG(opts?: any): string {
  const mod = m('vigenere');
  return (
    mod?.renderTabulaRectaDiagramSVG?.(opts) ??
    mod?.default?.renderTabulaRectaDiagramSVG?.(opts) ??
    ''
  );
}
export function renderBaconAnnexeFiguresSVG(opts?: any) {
  const mod = m('bacon');
  return (
    mod?.renderBaconAnnexeFiguresSVG?.(opts) ??
    mod?.renderAnnexeFiguresSVG?.(opts) ??
    mod?.default?.renderAnnexeFiguresSVG?.(opts) ??
    []
  );
}
export function renderRosicrucienSVG(text: string, opts?: any): string {
  return m('rosicrucien')?.renderRosicrucienSVG?.(text, opts) ?? '';
}
export function renderRosicrucianFiguresSVG(opts?: any) {
  return m('rosicrucien')?.renderRosicrucianFiguresSVG?.(opts) ?? [];
}
export function renderDrapeauxSVG(text: string): string {
  return m('drapeaux')?.renderDrapeauxSVG?.(text) ?? '';
}

export function renderWizpenSVG(text: string, opts?: any): string {
  return m('wizpen')?.renderWizpenSVG?.(text, opts) ?? '';
}
export function renderWizpenKeySVG(opts?: any): string {
  return m('wizpen')?.renderWizpenKeySVG?.(opts) ?? '';
}
export function renderWizpenAnnexeFiguresSVG(
  caseMode: WizpenCaseMode = 'lowercase',
  opts?: any,
) {
  return m('wizpen')?.renderWizpenAnnexeFiguresSVG?.(caseMode, opts) ?? [];
}
export const WIZPEN_REFERENCE_GROUPS: Array<{ label: string; chars: string[] }> =
  m('wizpen')?.WIZPEN_REFERENCE_GROUPS ?? [];
export const POLYBE_GRID_5X5: string[] = m('polybe')?.POLYBE_GRID_5X5 ?? [];

export function renderTengwarSVG(text: string, opts?: any): string {
  return m('tengwar')?.renderTengwarSVG?.(text, opts) ?? '';
}
export function renderTengwarAnnexeFiguresSVG(opts?: any) {
  return m('tengwar')?.renderTengwarAnnexeFiguresSVG?.(opts) ?? [];
}
export function getTengwarFontCssClass(fontChoice?: string): string {
  return m('tengwar')?.getTengwarFontCssClass?.(fontChoice) ?? m('noir_parler')?.getTengwarFontCssClass?.(fontChoice) ?? '';
}
export function isTengwarSvgFont(fontChoice?: string): boolean {
  const fn = m('tengwar')?.isTengwarSvgFont ?? m('noir_parler')?.isTengwarSvgFont;
  if (fn) return fn(fontChoice);
  return !fontChoice || fontChoice === 'svg' || fontChoice === 'svg_ring';
}

export function renderNoirParlerSVG(text: string, opts?: any): string {
  return m('noir_parler')?.renderNoirParlerSVG?.(text, opts) ?? '';
}
export function renderNoirParlerAnnexeFiguresSVG(opts?: any) {
  return m('noir_parler')?.renderNoirParlerAnnexeFiguresSVG?.(opts) ?? [];
}
export function renderCirthSVG(text: string, opts?: any): string {
  return m('cirth')?.renderCirthSVG?.(text, opts) ?? '';
}
export function renderCirthAnnexeFiguresSVG(opts?: any) {
  return m('cirth')?.renderCirthAnnexeFiguresSVG?.(opts) ?? [];
}
export const CIRTH_FONT_CLASS_MAP: Record<string, string> = m('cirth')?.CIRTH_FONT_CLASS_MAP ?? {};

export function renderSemaphoreSVG(text: string, opts?: any): string {
  return m('semaphore')?.renderSemaphoreSVG?.(text, opts) ?? '';
}
export function renderSemaphoreAnnexeFiguresSVG(opts?: any) {
  return m('semaphore')?.renderSemaphoreAnnexeFiguresSVG?.(opts) ?? [];
}
export function getSemaphoreFontClass(base: SemaphoreBase = 'person', style: SemaphoreStyle = 'regular'): string {
  return m('semaphore')?.getSemaphoreFontClass?.(base, style) ?? 'font-semaphore-person-regular';
}
export const SEMAPHORE_POSTURES: Record<string, any> = m('semaphore')?.SEMAPHORE_POSTURES ?? {};
export const SEMAPHORE_SPECIAL_SIGNALS: any[] = m('semaphore')?.SEMAPHORE_SPECIAL_SIGNALS ?? [];

export function renderDancingMenSVG(text: string, opts?: any): string {
  return m('dancing_men')?.renderDancingMenSVG?.(text, opts) ?? '';
}
export function renderDancingMenAnnexeFiguresSVG(opts?: any) {
  return m('dancing_men')?.renderDancingMenAnnexeFiguresSVG?.(opts) ?? [];
}
export const DANCING_MEN_GLYPHS: Record<string, any> = m('dancing_men')?.DANCING_MEN_GLYPHS ?? {};

export interface OriginMatrixRow {
  index: number;
  dice: [number, number, number, number, number];
  diceLabel: string;
  word: string;
  code3: string;
  coords: number[];
  symbols: string[];
}

export function renderDiceCipherSVG(text: string, opts?: any): string {
  return m('dice_cipher')?.renderDiceCipherSVG?.(text, opts) ?? '';
}
export function renderDiceKeyStripSVG(rowIndex: number, stroke = 'currentColor'): string {
  return m('dice_cipher')?.renderDiceKeyStripSVG?.(rowIndex, stroke) ?? '';
}
export function renderSingleDieSvg(
  value: number,
  x: number,
  y: number,
  size: number,
  stroke: string,
): string {
  return m('dice_cipher')?.renderSingleDieSvg?.(value, x, y, size, stroke) ?? '';
}
export function getOriginMatrixRow(idx: number): OriginMatrixRow {
  return (
    m('dice_cipher')?.getOriginMatrixRow?.(idx) ?? {
      index: 0,
      dice: [1, 1, 1, 1, 1],
      diceLabel: '1,1,1,1,1',
      word: 'abacus',
      code3: '000',
      coords: [],
      symbols: [],
    }
  );
}
export function resolveDiceMatrixRows(key: string, count?: number): number[] {
  return m('dice_cipher')?.resolveDiceMatrixRows?.(key, count) ?? [];
}
export function buildClassic2d6Grid(key: string): string[] {
  return m('dice_cipher')?.buildClassic2d6Grid?.(key) ?? [];
}

export function renderDorabellaSVG(text: string, opts?: any): string {
  return m('dorabella')?.renderDorabellaSVG?.(text, opts) ?? '';
}
export function buildDorabellaSubstitutionKey(
  variant: DorabellaVariant = 'direct',
  customKey = 'DORABELLA',
): string {
  return m('dorabella')?.buildDorabellaSubstitutionKey?.(variant, customKey) ?? '';
}
export const DORABELLA_SHADOWWOLF_KEY: Record<string, any> = m('dorabella')?.DORABELLA_SHADOWWOLF_KEY ?? {};

export function renderFontanaSVG(text: string, opts?: any): string {
  return m('fontana_cipher')?.renderFontanaSVG?.(text, opts) ?? '';
}
export const FONTANA_CANONICAL_LETTERS: string[] = m('fontana_cipher')?.FONTANA_CANONICAL_LETTERS ?? [];

export function renderMandalorianSVG(text: string, opts?: any): string {
  return m('mandalorian_mandoa')?.renderMandalorianSVG?.(text, opts) ?? '';
}
export function renderHexahueSVG(text: string, opts?: any): string {
  return m('hexahue')?.renderHexahueSVG?.(text, opts) ?? '';
}
export function renderKlingonSVG(text: string, opts?: any): string {
  return m('klingon_piqad')?.renderKlingonSVG?.(text, opts) ?? '';
}
export function getKlingonFontClass(style: KlingonStyle = 'hasta'): string {
  return m('klingon_piqad')?.getKlingonFontClass?.(style) ?? 'font-klingon-hasta';
}
export const KLINGON_CANONICAL_TOKENS: string[] = m('klingon_piqad')?.KLINGON_CANONICAL_TOKENS ?? [];

export function renderAurebeshSVG(text: string, opts?: any): string {
  return m('aurebesh')?.renderAurebeshSVG?.(text, opts) ?? '';
}
export function getAurebeshFontClass(style: AurebeshStyle = 'standard'): string {
  return m('aurebesh')?.getAurebeshFontClass?.(style) ?? 'font-aurebesh';
}
export const AUREBESH_DIGRAPHS: string[] = m('aurebesh')?.AUREBESH_DIGRAPHS ?? ['AE', 'CH', 'EO', 'KH', 'NG', 'OO', 'SH', 'TH'];
export function renderTradeCodeSVG(text: string, opts?: any): string {
  return m('star_wars_trade_code')?.renderTradeCodeSVG?.(text, opts) ?? '';
}
export function renderGnommishSVG(text: string, opts?: any): string {
  return m('gnommish')?.renderGnommishSVG?.(text, opts) ?? '';
}
export function renderDeadspaceSVG(text: string, opts?: any): string {
  return m('deadspace')?.renderDeadspaceSVG?.(text, opts) ?? '';
}
export function renderGerudoSVG(text: string, opts?: any): string {
  return m('gerudo')?.renderGerudoSVG?.(text, opts) ?? '';
}
export function renderSheikahSVG(text: string, opts?: any): string {
  return m('sheikah_botw')?.renderSheikahSVG?.(text, opts) ?? '';
}
export function getSheikahFontClass(style: SheikahStyle = 'regular'): string {
  return m('sheikah_botw')?.getSheikahFontClass?.(style) ?? 'font-sheikah';
}
export function renderHylianBotwSVG(text: string, opts?: any): string {
  return m('hylian_botw')?.renderHylianBotwSVG?.(text, opts) ?? '';
}
export function renderHylianSsSVG(text: string, opts?: any): string {
  return m('hylian_ss')?.renderHylianSsSVG?.(text, opts) ?? '';
}
export function renderHylianTpSVG(text: string, opts?: any): string {
  return m('hylian_tp')?.renderHylianTpSVG?.(text, opts) ?? '';
}
export function getHylianTpFontClass(style: HylianTpStyle = 'gcn_regular'): string {
  return m('hylian_tp')?.getHylianTpFontClass?.(style) ?? 'font-hylian-tp-gcn';
}
export function renderHylianWwSVG(text: string, opts?: any): string {
  return m('hylian_ww')?.renderHylianWwSVG?.(text, opts) ?? '';
}
export function renderHylian64SVG(text: string, opts?: any): string {
  return m('hylian_64')?.renderHylian64SVG?.(text, opts) ?? '';
}
export function renderCodeChinoisSVG(text: string, opts?: any): string {
  return m('code_chinois')?.renderCodeChinoisSVG?.(text, opts) ?? '';
}
export function renderCodeChinoisSingleGlyphSVG(ch: string, opts?: any): string {
  return m('code_chinois')?.renderCodeChinoisSingleGlyphSVG?.(ch, opts) ?? '';
}
export function renderCodeChinoisAnnexeFiguresSVG(opts?: any) {
  return m('code_chinois')?.renderCodeChinoisAnnexeFiguresSVG?.(opts) ?? [];
}
export function renderMapCipherSVG(text: string, opts?: any): string {
  return m('map_cipher')?.renderMapCipherSVG?.(text, opts) ?? '';
}
export function renderMapCipherGridSVG(strokeColor?: string): string {
  return m('map_cipher')?.renderMapCipherGridSVG?.(strokeColor) ?? '';
}
export function renderCodageVerticalSVG(text: string, opts?: any): string {
  return m('codage_vertical')?.renderCodageVerticalSVG?.(text, opts) ?? '';
}
export function renderCodageVerticalSingleGlyphSVG(ch: string, opts?: any): string {
  return m('codage_vertical')?.renderCodageVerticalSingleGlyphSVG?.(ch, opts) ?? '';
}
export function renderCodageVerticalKeySVG(opts?: any): string {
  return m('codage_vertical')?.renderCodageVerticalKeySVG?.(opts) ?? '';
}

export function getModuleTables() {
  const polybeMod = m('polybe');
  const POLYBE_GRID: string[] = polybeMod?.POLYBE_GRID ?? [];
  const POLYBE_LOOKUP: Record<string, string> = polybeMod?.POLYBE_LOOKUP ?? {};
  const polybeRows: { char: string; coord: string }[][] = [];
  for (let row = 0; row < 6; row++) {
    const cells: { char: string; coord: string }[] = [];
    for (let col = 0; col < 6; col++) {
      const idx = row * 6 + col;
      cells.push({
        char: idx < POLYBE_GRID.length ? POLYBE_GRID[idx] : '',
        coord: `${row + 1}${col + 1}`,
      });
    }
    polybeRows.push(cells);
  }

  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const vigenereTable = Array.from({ length: 26 }, (_, i) =>
    [...alphabet.slice(i), ...alphabet.slice(0, i)],
  );

  return {
    morseTable: m('morse')?.MORSE_TABLE ?? {},
    polybeRows,
    polybeLookup: POLYBE_LOOKUP,
    vigenereTable,
    natoMap: m('maritime')?.NATO_MAP ?? {},
  };
}

export function renderElevationPreview(points: ElevationPoint[], width = 620, height = 160) {
  const mod = m('profil_altimetrique');
  return {
    stats: mod?.computeElevationStats?.(points) ?? { min_alt: 0, max_alt: 0, gain_d_plus: 0, loss_d_minus: 0 },
    svg: mod?.renderElevationSVG?.(points, width, height) ?? '',
  };
}

export function renderCartouchePreview(title: string, config: MapOverviewConfig) {
  const mod = m('apercu_carte');
  return (
    mod?.generateSynopticCartouche?.(title, config) ?? {
      title,
      has_north_arrow: config.show_north_arrow ?? true,
      has_scale: config.show_scale ?? true,
      emergency_box: config.emergency_contacts || ['112 (Urgences Europe)', '15 (SAMU)'],
    }
  );
}

export interface GilwellInputStep {
  id: string;
  azimuth: number;
  distanceM: number;
  label: string;
  text: string;
  customText?: string;
  customNumber?: string;
  customColor?: string;
  customTextColor?: string;
}

export interface GilwellPreviewOptions {
  pageFormat?: PageFormat;
  columnsPerPage?: number;
  autoFitColumns?: boolean;
  showColumnDividers?: boolean;
  margin?: number;
  wrapWidth?: number;
  avoidCenterAxisText?: boolean;
  numberingEnabled?: boolean;
  badgeShape?: NumberingBadgeShape;
  badgeFilled?: boolean;
  numberingFormat?: NumberingFormat;
  numberingPosition?: NumberingPosition;
  numberingStartAt?: number;
  numberingPrefix?: string;
  numberingSuffix?: string;
  axisVisible?: boolean;
  axisLineStyle?: AxisLineStyle;
  nodeStyle?: NodeStyle;
  nodeSize?: number;
  arrowLength?: number;
  flowConnectorEnabled?: boolean;
  flowConnectorShape?: FlowConnectorShape;
  flowConnectorLineStyle?: Exclude<AxisLineStyle, 'double'>;
  flowConnectorShowArrow?: boolean;
  flowConnectorShowLabel?: boolean;
  showNorth?: boolean;
  northLabel?: string;
  showStart?: boolean;
  startLabel?: string;
  subsequentStartMode?: SubsequentStartMode;
  suiteTemplate?: string;
  pageStartOverrides?: Record<string, string>;
  stepTextTemplate?: string;
  fontFamily?: string;
  fontSizeMode?: FontSizeMode;
  fontSizeBase?: number;
  darkSurface?: boolean;
}

export function buildGilwellConfigForPreview(
  stepsCount: number,
  direction: ReadingDirection = 'ltr',
  opts?: GilwellPreviewOptions,
) {
  const gilwellMod = m('gilwell');
  const createDefaultGilwellConfig = gilwellMod?.createDefaultGilwellConfig;
  if (!createDefaultGilwellConfig) return null;

  const isDark = opts?.darkSurface ?? true;
  const ink = isDark ? '#FAFAFA' : '#0F172A';
  const mutedInk = isDark ? '#A1A1AA' : '#0F172A';
  const defaultCfg = createDefaultGilwellConfig();

  return createDefaultGilwellConfig({
    readingDirection: direction,
    pageFormat: opts?.pageFormat ?? 'infinite',
    columnsPerPage: opts?.columnsPerPage ?? (stepsCount > 3 ? 2 : 1),
    autoFitColumns: opts?.autoFitColumns ?? true,
    showColumnDividers: opts?.showColumnDividers ?? false,
    columnDividerColor: isDark ? '#3F3F46' : '#CBD5E1',
    margin: opts?.margin ?? 1.8,
    wrapWidth: opts?.wrapWidth ?? 20,
    avoidCenterAxisText: opts?.avoidCenterAxisText ?? true,
    showNorth: opts?.showNorth ?? true,
    northLabel: opts?.northLabel ?? 'NORD',
    showStart: opts?.showStart ?? true,
    startLabel: opts?.startLabel ?? 'DÉPART',
    subsequentStartMode: opts?.subsequentStartMode ?? 'repeat-start',
    suiteTemplate: opts?.suiteTemplate ?? 'SUITE ({firstStep}–{lastStep})',
    pageStartOverrides: opts?.pageStartOverrides ?? {},
    stepTextTemplate: opts?.stepTextTemplate || '{azimut}° sur {distance}m',
    fontFamily: opts?.fontFamily || defaultCfg.fontFamily,
    fontSizeMode: opts?.fontSizeMode ?? 'auto',
    fontSizeBase: opts?.fontSizeBase ?? 12,
    responsiveDarkModeSvg: false,
    colors: {
      textMain: ink,
      axisLine: mutedInk,
      arrowFill: ink,
      arrowEdge: ink,
      startText: ink,
      northText: ink,
      northArrow: ink,
    },
    arrow: {
      ...defaultCfg.arrow,
      length: opts?.arrowLength ?? defaultCfg.arrow.length,
    },
    axis: {
      visible: opts?.axisVisible ?? true,
      lineStyle: opts?.axisLineStyle ?? 'long-dash',
      strokeWidth: 1.6,
      color: mutedInk,
      nodeStyle: opts?.nodeStyle ?? 'circle',
      nodeSize: opts?.nodeSize ?? 4.5,
      nodeColor: ink,
    },
    flowConnector: {
      ...defaultCfg.flowConnector,
      enabled: opts?.flowConnectorEnabled ?? true,
      shape: opts?.flowConnectorShape ?? 'curved',
      lineStyle: opts?.flowConnectorLineStyle ?? 'dotted',
      color: mutedInk,
      showArrow: opts?.flowConnectorShowArrow ?? true,
      showLabel: opts?.flowConnectorShowLabel ?? false,
    },
    numbering: {
      enabled: opts?.numberingEnabled ?? true,
      format: opts?.numberingFormat ?? 'arabic',
      startAt: opts?.numberingStartAt ?? 1,
      prefix: opts?.numberingPrefix ?? '',
      suffix: opts?.numberingSuffix ?? '',
      position: opts?.numberingPosition ?? 'auto',
      badgeShape: opts?.badgeShape ?? 'circle',
      badgeFilled: opts?.badgeFilled ?? false,
      badgeBorderColor: mutedInk,
      badgeFillColor: isDark ? '#18181B' : '#ECFDF5',
      badgeBorderWidth: 1.3,
      offsetCm: 0.55,
      fontSize: 11,
      color: ink,
    },
  });
}

export function renderGilwellSvgPages(
  steps: GilwellInputStep[],
  direction: ReadingDirection = 'ltr',
  opts?: GilwellPreviewOptions,
): string[] {
  const gilwellMod = m('gilwell');
  const GilwellEngine = gilwellMod?.GilwellEngine;
  const cfg = buildGilwellConfigForPreview(steps.length, direction, opts);
  if (!GilwellEngine || !cfg) return [];

  const gilwellSteps: any[] = steps.map((s) => ({
    id: s.id,
    azimut: s.azimuth,
    distance: s.distanceM,
    customText:
      s.customText !== undefined
        ? s.customText
        : s.label
          ? `${s.azimuth}° sur ${s.distanceM}m · ${s.label}`
          : undefined,
    customNumber: s.customNumber,
    customColor: s.customColor,
    customTextColor: s.customTextColor,
  }));

  const pages = GilwellEngine.computePages(gilwellSteps, cfg);
  return pages.map((p: any) => GilwellEngine.renderPageToSvgString(p, cfg));
}

export function renderGilwellSvgPreview(
  steps: GilwellInputStep[],
  direction: ReadingDirection = 'ltr',
  opts?: GilwellPreviewOptions,
): string {
  return renderGilwellSvgPages(steps, direction, opts)[0] || '';
}

export function getSennaarLanguages(): Record<SennaarLanguageId, SennaarLanguageMeta> | null {
  const mod = m('langues_sennaar');
  return mod?.SENNAAR_LANGUAGES ?? mod?.default?.sennaarLanguages ?? null;
}

export function getSennaarLanguageMeta(langId: SennaarLanguageId): SennaarLanguageMeta | null {
  const langs = getSennaarLanguages();
  if (!langs) return null;
  return langs[langId] ?? langs.devotees ?? null;
}

export function translateTextToSennaar(
  text: string,
  langId: SennaarLanguageId,
  opts: {
    grammarMode?: 'authentic' | 'literal';
    ignoreArticles?: boolean;
  } = {},
): SennaarTranslationResult | null {
  const mod = m('langues_sennaar');
  const fn = mod?.translateTextToSennaar ?? mod?.default?.translateTextToSennaar;
  if (typeof fn !== 'function') return null;
  return fn(text, langId, opts);
}
