# panels

## Overview
Sidebar panels and modals for route editing, layer management, exports, cloud auth, the unified Marketplace (`UnifiedResourceHub.tsx` + `MarketplaceModal.tsx` embedding `../marketplace/CipherMarketplaceView.tsx`), and the Documentation & Code Catalog pop-up (`CodeCatalogModal.tsx`).

`UnifiedResourceHub` supports four dispositions: `page` (Projects → Marketplace), `modal` (expand from the studio sidebar), `sidebar` (docked right panel) and `panel` (locked single-category libraries). All four share `state.marketplace_nav`; see [docs/MARKETPLACE_UI_ARCHITECTURE.md](../../../docs/MARKETPLACE_UI_ARCHITECTURE.md).

## Interface
- `[CodeCatalogModal.tsx] function CodeCatalogModal()` (modal pop-up hosting `../catalog/CodeCatalogView.tsx` and `../workbench/ModuleTestWorkbench.tsx`, triggered from `MenuBar` `'Aide'` / `'Marketplace'` submenus, `CommandPalette`, and `scoutraider:open-catalog`)
- `[AICopilotModal.tsx] function AICopilotModal()`
- `[AuthModal.tsx] function AuthModal()`
- `[CloudProjectsModal.tsx] function CloudProjectsModal()`
- `[CsvSettingsModal.tsx] function CsvSettingsModal()`
- `[DifficultyLibrary.tsx] function DifficultyLibrary()`
- `[DocAccessDeniedModal.tsx] function DocAccessDeniedModal()`
- `[ExportJobItem.tsx] function ExportJobItem()`
- `[ExportModal.tsx] function ExportModal()`
- `[ExportPanel.tsx] function ExportPanel()`
- `[LayerManagerPanel.tsx] function LayerManagerPanel()`
- `[LeftSidebarPanel.tsx] function LeftSidebarPanel()`
- `[LibraryBase.tsx] function LibraryBase()`
- `[LibraryBase.tsx] interface LibraryItem`
- `[LibraryPanel.tsx] function LibraryPanel()`
- `[MapLibraryPanel.tsx] function MapLibraryPanel()`
- `[MarketplaceModal.tsx] function MarketplaceModal()`
- `[ModuleEditorModal.tsx] function ModuleEditorModal()`
- `[PreferencesModal.tsx] function PreferencesModal()`
- `[PresetEditorModal.tsx] function PresetEditorModal()`
- `[ProjectsDashboardModal.tsx] function ProjectsDashboardModal()`
- `[RoutePanel.tsx] function RoutePanel()`
- `[ShareModal.tsx] function ShareModal()`
- `[ThemeEditorModal.tsx] function ThemeEditorModal()`
- `[ThemePanel.tsx] function ThemePanel()`
- `[UnifiedResourceHub.tsx] function UnifiedResourceHub()`
- *(and 3 more exported symbols)*

## Invariants
- None

## Side Effects
- DOM / browser window side effects
- Network HTTP API calls (fetch/axios)

## Verification
- Run: `npm run build`
