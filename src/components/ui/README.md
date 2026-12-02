# ui

## Overview
Unified context menu primitives, declarative module settings form, and cipher picker submenus used across block menus, inline cipher pills, and annex configuration.

## Interface
- `[ContextMenuLibrary.tsx] function useResolvedTheme()`, `SrContextMenu()`, `SrModuleSettingsForm()`, `AnnexeSettingsPanel()`, `BealeBookTextControl()`, `CipherPickerSubmenu()`, `SrMenuShell()`, `SrMenuSubmenu()`, `SrToggleSwitch()`
- `BealeBookTextControl`: Shared large textarea (`14px`, resizable), curated `BEALE_PRESET_TEXTS` buttons, `.txt`/`.md` file uploader, and live A–Z coverage counter shared between encoding right-click parameters, annex settings, and direct inline Beale annex editing.

## Invariants
- Menus containing `bookText` or multiline fields automatically widen (`420px`–`560px`) for comfortable reference text editing.

## Verification
- Run: `npm run typecheck && npm run build`
