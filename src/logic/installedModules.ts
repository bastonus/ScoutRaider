import { IMPLEMENTED_MODULES, type ImplementedModuleId } from './ModuleEngine';

export const INSTALLED_MODULES_STORAGE_KEY = 'scoutraider_installed_modules_v7';
const LEGACY_STORAGE_KEYS = [
  'scoutraider_installed_modules_v6',
  'scoutraider_installed_modules_v5',
  'scoutraider_installed_modules_v4',
  'scoutraider_installed_modules_v3',
  'scoutraider_installed_modules_v2',
];
const NEWLY_SEPARATED_IDS: ImplementedModuleId[] = [
  'pigpen',
  'rosicrucien',
  'sceau_templiers',
  'tengwar',
  'noir_parler',
  'cirth',
  'moon_runes',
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
  'transposition_colonnes',
  'transposition_simple',
  'grid_transposition',
  'route_cipher',
  'spiral_cipher',
  'digraph_cipher',
  'trifid',
  'keyboard_code',
  'combination_cipher',
  'beale_cipher',
  'book_cipher',
  'null_cipher',
  'one_time_pad',
  'polygraphia',
  'western_university_code',
  'huttese',
  'plus_codes',
  'grille_mgrs_utm',
  'navigation_estime',
  'itineraire_chronometre',
  'methode_point_reference',
  'trace_gisement_xy',
  'balisage_reflexe_nocturne',
  'tableau_azimuts_distances',
];

const KNOWN_MODULES_STORAGE_KEY = 'scoutraider_known_modules_v1';

export const ALL_IMPLEMENTED_MODULE_IDS: ImplementedModuleId[] = IMPLEMENTED_MODULES.map(
  (m) => m.id,
);

const VALID_ID_SET = new Set<string>(ALL_IMPLEMENTED_MODULE_IDS);

function saveKnownModuleIds(ids: ImplementedModuleId[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(KNOWN_MODULES_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

function mergeNewlyDiscoveredModules(currentInstalled: ImplementedModuleId[]): ImplementedModuleId[] {
  try {
    const knownRaw = localStorage.getItem(KNOWN_MODULES_STORAGE_KEY);
    if (!knownRaw) {
      saveKnownModuleIds(ALL_IMPLEMENTED_MODULE_IDS);
      return currentInstalled;
    }
    const knownParsed = JSON.parse(knownRaw);
    if (!Array.isArray(knownParsed)) {
      saveKnownModuleIds(ALL_IMPLEMENTED_MODULE_IDS);
      return currentInstalled;
    }
    const knownSet = new Set<string>(
      knownParsed.filter((id): id is string => typeof id === 'string'),
    );
    const newlyDiscovered = ALL_IMPLEMENTED_MODULE_IDS.filter((id) => !knownSet.has(id));
    const hasChanges =
      newlyDiscovered.length > 0 ||
      knownParsed.some((id) => typeof id === 'string' && !VALID_ID_SET.has(id));

    if (hasChanges) {
      saveKnownModuleIds(ALL_IMPLEMENTED_MODULE_IDS);
    }
    if (newlyDiscovered.length > 0) {
      const merged = Array.from(
        new Set<ImplementedModuleId>([...currentInstalled, ...newlyDiscovered]),
      );
      saveInstalledModuleIds(merged);
      return merged;
    }
    return currentInstalled;
  } catch {
    return currentInstalled;
  }
}

export function loadInstalledModuleIds(): ImplementedModuleId[] {
  if (typeof window === 'undefined') return ALL_IMPLEMENTED_MODULE_IDS;
  try {
    const raw = localStorage.getItem(INSTALLED_MODULES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(
          (id): id is ImplementedModuleId => typeof id === 'string' && VALID_ID_SET.has(id),
        );
        return mergeNewlyDiscoveredModules(valid);
      }
    }
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      const legacyRaw = localStorage.getItem(legacyKey);
      if (legacyRaw) {
        const legacyParsed = JSON.parse(legacyRaw);
        if (Array.isArray(legacyParsed)) {
          const filtered = legacyParsed.filter(
            (id): id is ImplementedModuleId => typeof id === 'string' && VALID_ID_SET.has(id),
          );
          const merged = Array.from(
            new Set<ImplementedModuleId>([...filtered, ...NEWLY_SEPARATED_IDS].filter((id) => VALID_ID_SET.has(id))),
          );
          saveInstalledModuleIds(merged);
          saveKnownModuleIds(ALL_IMPLEMENTED_MODULE_IDS);
          return merged;
        }
      }
    }
    saveKnownModuleIds(ALL_IMPLEMENTED_MODULE_IDS);
    return ALL_IMPLEMENTED_MODULE_IDS;
  } catch {
    return ALL_IMPLEMENTED_MODULE_IDS;
  }
}

export function saveInstalledModuleIds(ids: ImplementedModuleId[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(INSTALLED_MODULES_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}
