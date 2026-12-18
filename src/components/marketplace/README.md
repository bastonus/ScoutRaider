# marketplace

## Overview
Unified cryptographic marketplace and resource hub. The same `UnifiedResourceHub` powers four dispositions (full page, modal, docked sidebar, single-category panel) with shared navigation state, live SVG/annexe previews, saved-library sync and direct insertion into the carnet.

> **Roadmap / Architecture note:** La Marketplace mélange actuellement des ressources grand public (codes, thèmes, trames) avec des outils très techniques (**cartes / fonds de carte** et **routage**). À terme, la Marketplace sera largement remaniée et simplifiée pour en retirer les cartes et le routage vers des espaces dédiés, afin de conserver une interface accessible et centrée sur la création de parcours.
>
> **Filtres de couches (ScoutMap) :** Les couches cartographiques (`MapLayer.filters` / `MapLayerFilterOptions` dans `src/logic/MapConfig.ts`) embarquent désormais des paramètres de filtres (`minZoom`, `defaultOpacity`, `zoomOffset`, `brightness`, `contrast`, `saturate`, `grayscale`, `sepia`, `hueRotate`, `invert`). Il est prévu que ces filtres puissent être exposés ou ajustés ultérieurement depuis la Marketplace (ou le futur espace dédié aux cartes).

## Interface

- `[CipherMarketplaceView.tsx]` — Default export `CipherMarketplaceView`. Also exports:
  - `CipherModuleCard` — card surface with real preview, bookmark, insert action, family/nature badges.
  - `CipherDetailView` — fixed top bar (back, save, insert, close), preview carousel (specimen / annexe / live encoding), technical info, external links and proximity recommendations.
  - `MarketplaceSortMode` — `'default' | 'chronology' | 'affinity' | 'alpha'`.
- `[MarketplaceLogoIcon.tsx]` — vector logo used by the hub header.
- `[CategoryOverflowBar.tsx]` — responsive category tabs with a “Plus” overflow menu.
- `[FamiliesOverflowBar.tsx]` — cipher-family filter chips.
- `../common/LazyPreviewSlot.tsx` — deferred previews (`IntersectionObserver`), skeleton and progressive batches.
- `../common/ScrollFadeRow.tsx` — horizontal row with fade edges.

## Hub integration

`UnifiedResourceHub.tsx` imports the card/detail exports and renders them in all dispositions. It reads `state.marketplace_nav` and dispatches `SET_MARKETPLACE_NAV`; locked single-category panels keep an isolated local nav state. Backend data comes from `CloudAuthService.listMarketplaceModules()` / `getUserLibrary()` and falls back to local modules, map layers, routing engines, presets and themes.

## Design tokens

Marketplace CSS lives at the end of `src/index.css` (`.sr-mkt-*`, `.sr-marketplace-card`, `.sr-install-btn`, `.sr-mkt-skeleton-shimmer`). Root tokens: `--neutral-active-*`, `--mkt-ref-green`, `--cta-green-*`, plus squircle & concentric corner tokens (`--corner-squircle: superellipse(1.819)`, `--sr-card-corner-r`, `--sr-card-badge-r` enforcing `R_outer = R_inner + margin` and converting nested badges/pills to squircles).

## Verification

- Run: `npm run typecheck && npm run test && npm run build`
- Manual: open the hub from Projects, from the studio sidebar and via the expand modal; confirm category/search state is shared, and test insertion, bookmarking and the mobile bottom sheet.
