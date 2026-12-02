# textual

## Overview
Carnet textual shell integrating the studio WYSIWYG block editor (`../editor/TextVisualEditor.tsx`) alongside Electron's route compilation steps, document title/cover controls, elevation profile, Quick Actions, error inspection sheet, and `Solutions Alt+S` status bar.

## Studio Integration Architecture (`TextualView.tsx`)
- **Embedded Studio Canvas**: Mounts `<TextVisualEditor />` with `hideTitleHeader={true}`, `hideFloatingFooter={true}`, `embedded={true}`, and synchronized `externalViewMode` (`'participant' | 'solution'`), excluding the standalone studio header and floating footer.
- **Preserved Electron Carnet Features**:
  - `CarnetDocumentTitle` (title, icon, cover, elevation toggle) and `CarnetElevationBlock`.
  - Top-right Maximize/Minimize toggle (`viewMode` split/text) and `SplitStageBadgesOverlay`.
  - Auto-computed route steps (`!step.isManual`) synchronized with the map canvas.
  - **Quick Actions** (*Commencer avec* : Message en Morse, Texte libre, Vigenère, Polybe, Templier, and `...` opening `../editor/SlashPalette.tsx`), rendered separately from the bottom Solution bar.
  - **Bottom `TextualStatusBar`**: validation error badge + `ErrorBottomSheet` on the left, and the `Solutions Alt+S` toggle on the right.
- **Mode Page & Export pixel-par-pixel (`PageModeToolbar.tsx` + `../../logic/PageExportEngine.ts`)**: bascule `Flux / Page` dans la barre supérieure droite de `TextualView.tsx` avec feuille calibrée `.sr-page-sheet` à 96 DPI (`A4`, `A5`, `A3`, `Letter`, Portrait/Paysage, thème Papier/App, zoom auto/manuel, repères de saut de page) et export direct PDF/PNG/HTML identique au carnet.
  - Direct block insertion listener (`scoutraider:insert-carnet-block`) from Marketplace and Code Catalog modals.

## Interface
- `[AnnexeToggle.tsx] function AnnexeToggle()`
- `[BlockGutter.tsx] function BlockGutter()`
- `[BlockGutter.tsx] interface BlockGutterProps`
- `[BlockGutter.tsx] const GUTTER_WIDTH`
- `[CarnetElevationBlock.tsx] function CarnetElevationBlock()`
- `[CarnetStepBlock.tsx] function CarnetStepBlock()`
- `[CodeBlockPicker.tsx] function CodeBlockPicker()`
- `[FontSelector.tsx] function FontSelector()`
- `[InlineEditor.tsx] function InlineEditor()`
- `[MarkdownRenderer.tsx] function MarkdownRenderer()`
- `[MarkdownRenderer.tsx] const FONT_PRESETS`
- `[MarkdownRenderer.tsx] const CIPHER_FONTS`
- `[MarkdownRenderer.tsx] const CIPHER_FONT_SIZES`
- `[MarkdownRenderer.tsx] const CIPHER_ICONS`
- `[MiniMap.tsx] function calculateZoomForScale()`
- `[MiniMap.tsx] function calculateScaleForZoom()`
- `[MiniMap.tsx] function calculateSmartMapDimensions()`
- `[MiniMap.tsx] function calculateSmartMapHeight()`
- `[MiniMap.tsx] function MiniMap()`
- `[MiniMap.tsx] interface SmartMapDimensions`
- `[SlashCommandPalette.tsx] function SlashCommandPalette()`
- `[StepInsertSeparator.tsx] function StepInsertSeparator()`
- `[StepSeparator.tsx] function StepSeparator()`
- `[TextualHeader.tsx] function TextualHeader()`
- `[TextualHeader.tsx] const CIPHER_FONT_OPTIONS`
- *(and 5 more exported symbols)*

## Invariants
- **Document Persistence & Undo/Redo Coalescing (`TextualView.tsx`)**: All block and annexe parameter updates flow through `commitDocUpdate` (persisted per project in `localStorage` and preserved by `syncAnnexeBlocks`). Rapid edits to single blocks (`markdown`, `cipher`, `annexe`) and multi-block syncs (`sync:*`, such as `syncBealeBookTextInBlocks`) coalesce within a 700ms burst window so `Ctrl+Z` / `Ctrl+Y` (`handleUndo` / `handleRedo`) cleanly undo/redo logical steps across all blocks and annexes.

## Side Effects
- DOM / browser window side effects

## Verification
- Run: `npm run build`
