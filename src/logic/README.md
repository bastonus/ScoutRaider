# logic

## Overview
Frontend business logic engines: routing, polygonization, state management, export rendering, unified 370+ cipher module execution (`ModuleEngine.ts`), module font loading (`moduleFontLoader.ts`), studio carnet block conversion (`carnetTypes.ts`, `blockSplit.ts`, `codeExport.ts`), and Marketplace historical catalog metadata (`moduleHistoryCatalog.ts`).

## Key Studio & Cipher Additions
- `[ModuleEngine.ts] IMPLEMENTED_MODULES, encodeWithModule(), decodeWithModule(), getDiscoveredManifest(), getDiscoveredModuleFolder(), MODULE_INFO_MAP` — dynamic Vite `import.meta.glob` discovery across non-cartographic cipher/script/language modules (filtering out `routing_engine` / `path_provider`), defaulting text ciphers to the normal UI font (`font-ui-clean`).
- `[moduleFontLoader.ts] initModuleFonts(), getAllInlineModuleFontsCss()` — eager loading of custom `.ttf`/`.otf`/`.woff2` cipher fonts from `src/modules/*/fonts/**` (invoked at startup in `src/main.tsx`) and full Base64 `@font-face` inlining for pixel-perfect exports.
- `[PageExportEngine.ts] getPageDimensions(), collectActiveDocumentCss(), paginateElementsIntoPages(), buildPixelPerfectHtmlPages(), exportCarnetPixelPerfect()` — 96 DPI page layout geometry, active CSS + Base64 font/image inlining, DOM block pagination into `.sr-page-sheet` pages, and pixel-identical PDF (Chromium `printToPDF`), PNG (`capturePage`), and standalone HTML export.
- `[ModuleLogic.ts] & [ModuleRegistry.ts]` — compatibility bridge delegating legacy `ModuleLogic.encode` calls to `encodeWithModule` (preserving historical behavior such as `morseWithSymbols('SOS') === '... --- ...'`) with `ModuleEngine` metadata fallback.
- `[annexeRegistry.ts]`, `[blockSplit.ts]`, `[carnetTypes.ts]`, `[codeExport.ts]`, `[installedModules.ts]`, `[manifestAffinity.ts]`, `[marketplacePreviewPrefs.ts]`, `[moduleHistoryCatalog.ts]`, `[multiSelectionOps.ts]`, `[sampleCarnet.ts]` — carnet serialization, cipher annex tables (including numbered word references and configurable `bookText` for Beale), multi-selection transforms, historical profiles, and export helpers.

## Interface
- `[AIService.ts] class AIService`
- `[AIService.ts] interface AIConfig`
- `[AIService.ts] interface StagePayload`
- `[AIService.ts] interface NarrativeResponse`
- `[AIService.ts] interface RiddleResponse`
- `[AIService.ts] interface SafetyAlert`
- `[AIService.ts] interface SafetyAuditResponse`
- `[AIService.ts] interface ConnectorInfo`
- `[BackgroundEngine.ts] function clearRouteCache()`
- `[BackgroundEngine.ts] function invalidateRouteCacheForLeg()`
- `[BackgroundEngine.ts] class BackgroundEngine`
- `[BackgroundEngine.ts] const backgroundEngine`
- `[CarnetEngine.ts] class CarnetEngine`
- `[CloudAuthService.ts] function generateDocId()`
- `[CloudAuthService.ts] class AccessDeniedError`
- `[CloudAuthService.ts] class CloudAuthService`
- `[CloudAuthService.ts] interface UserProfile`
- `[CloudAuthService.ts] interface CloudProjectSummary`
- `[CloudAuthService.ts] interface Collaborator`
- `[CloudAuthService.ts] interface ProjectAccessRequest`
- `[CloudAuthService.ts] interface ProjectSharingDetails`
- `[CloudAuthService.ts] interface MarketplaceModule`
- `[CloudAuthService.ts] interface UserLibraryItem`
- `[ConstraintChecker.ts] class ConstraintChecker`
- `[ElevationService.ts] class ElevationService`
- *(and 131 more exported symbols)*

## Invariants
- [AIService.ts] Requires: !(!res.ok)
- [CloudAuthService.ts] Requires: !(!res.ok)
- [ElevationService.ts] Requires: !(!resp.ok)
- [IGNClient.ts] Requires: !(!response.ok)

## Side Effects
- Browser storage access (localStorage)
- DOM / browser window side effects
- IPC calls via window.electronAPI
- Network HTTP API calls (fetch/axios)

## Verification
- Run: `npm run build`
