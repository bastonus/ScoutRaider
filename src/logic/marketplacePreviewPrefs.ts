import { isAnnexeDisabledForModule } from './annexeRegistry';
import type { ImplementedModuleId } from './ModuleEngine';

export type MarketplaceSlideKind = 'encoded' | 'annexe' | 'image';

export interface ModuleMarketplacePreviewPref {
  primarySlide?: MarketplaceSlideKind;
  customImage?: string;
}

export type MarketplacePreviewPrefsMap = Partial<
  Record<ImplementedModuleId, ModuleMarketplacePreviewPref>
>;

export const MARKETPLACE_PREVIEW_PREFS_KEY = 'scoutraider_marketplace_preview_prefs_v1';

export const ANNEXE_FIRST_MODULE_IDS = new Set<ImplementedModuleId>([
  'templier',
  'sceau_templiers',
  'pigpen',
  'rosicrucien',
  'wizpen',
  'tengwar',
  'noir_parler',
  'cirth',
  'polybe',
  'vigenere',
  'cistercien',
  'maya',
  'maritime',
  'drapeaux',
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
  'map_cipher',
  'deadspace',
  'gerudo',
  'sheikah_botw',
  'hylian_botw',
  'hylian_ss',
  'hylian_tp',
  'hylian_ww',
  'hylian_64',
  'code_chinois',
  'code_horloge',
]);

export function loadMarketplacePreviewPrefs(): MarketplacePreviewPrefsMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(MARKETPLACE_PREVIEW_PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as MarketplacePreviewPrefsMap;
  } catch {
    return {};
  }
}

export function saveMarketplacePreviewPrefs(prefs: MarketplacePreviewPrefsMap): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(MARKETPLACE_PREVIEW_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function getDefaultPrimarySlide(moduleId: ImplementedModuleId): MarketplaceSlideKind {
  if (isAnnexeDisabledForModule(moduleId)) return 'encoded';
  return ANNEXE_FIRST_MODULE_IDS.has(moduleId) ? 'annexe' : 'encoded';
}

export function getAvailableSlidesForModule(
  moduleId: ImplementedModuleId,
  pref?: ModuleMarketplacePreviewPref,
): MarketplaceSlideKind[] {
  const hasAnnexe = !isAnnexeDisabledForModule(moduleId);
  const hasImage = Boolean(pref?.customImage);
  const available: MarketplaceSlideKind[] = ['encoded'];
  if (hasAnnexe) available.push('annexe');
  if (hasImage) available.push('image');
  return available;
}

export function getEffectivePrimarySlide(
  moduleId: ImplementedModuleId,
  pref?: ModuleMarketplacePreviewPref,
): MarketplaceSlideKind {
  const available = getAvailableSlidesForModule(moduleId, pref);
  const preferred = pref?.primarySlide ?? getDefaultPrimarySlide(moduleId);
  if (available.includes(preferred)) return preferred;
  return available[0];
}

export function buildOrderedSlides(
  moduleId: ImplementedModuleId,
  pref?: ModuleMarketplacePreviewPref,
): MarketplaceSlideKind[] {
  const available = getAvailableSlidesForModule(moduleId, pref);
  const primary = getEffectivePrimarySlide(moduleId, pref);
  return [primary, ...available.filter((s) => s !== primary)];
}
