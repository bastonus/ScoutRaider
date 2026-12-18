# editor

## Overview
Studio WYSIWYG carnet block editor, inline Markdown/cipher pill renderer, slash palette, and deciphering annexe drawer.

## Interface
- `[TextVisualEditor.tsx] export default function TextVisualEditor()` — Document block canvas supporting Markdown, ciphers, Gilwell, Elevation, Map overview, Annexes, multi-selection, undo/redo forwarding, and bidirectional Beale `bookText` sync (`syncBealeBookTextInBlocks`). Props include `externalViewMode`, `hideTitleHeader`, `hideFloatingFooter`, `embedded`, `openAnnexeDrawerSeq`.
- `[WysiwygMarkdownEditor.tsx] export default function WysiwygMarkdownEditor()` — Live contentEditable Markdown & inline cipher pill editor using normal UI font (`--font-ui`) without monospace padding offsets.
- `[MarkdownCipherRenderer.tsx] function resolveFontClassForSegment()`, `renderEncodedOccurrenceHtml()`, `parseMarkdownCipherOccurrences()` — Transforms Markdown + inline/fenced cipher tags, defaulting text ciphers and solutions to `font-ui-clean`.
- `[UnifiedCipherEditor.tsx] function resolveCipherFontCls()`, `CipherEncodedOutput()`, `UnifiedCipherPanel()` — Unified live preview and stacked cipher configuration panel.
- `[CipherEditPopup.tsx] export default function CipherEditPopup()` — Compact borderless cipher-chaining editor (`fit-content` width for short messages, uniform squircle cards `--sr-cipher-card-r` and `28px`/`32px` buttons `--sr-cipher-btn-r` across every step, zero decorative strokes).
- `[VisualBlockEditors.tsx] function CipherBlockEditor()`, `GilwellBlockEditor()`, `ElevationBlockEditor()`, `MapOverviewBlockEditor()`, `PlannedStubBlockEditor()`, `AnnexeBlockEditor()` — Block-level editors (cipher blocks edit in normal UI font at `15px` with zero horizontal margin/padding at rest).
- `[AnnexeDrawer.tsx] function ModuleAnnexeBody()`, `AnnexeBlockEditor()`, `CarnetAnnexesSection()`, `export default function AnnexeDrawer()` — Deciphering reference cards and drawer with borderless/backgroundless inline rendering and click-to-open contextual parameter popovers (`elementPopover` via `SrMenuShell`, e.g. Gilwell SVG appearance and Beale `beale_text` reference editor).
- `[SlashPalette.tsx] function buildSlashMenuItems()`, `export default function SlashPalette()` — Searchable `/`-command insertion menu across Markdown blocks, ciphers, annexes, and catalog entries.

## Invariants
- Embedded mode inside `TextualView` (`hideTitleHeader`, `hideFloatingFooter`, `embedded`) omits the standalone studio chrome while retaining all editing and block controls.
- **Extensible Annexe & Block Parameter Rules**:
  1. **Document Persistence & Undo/Redo (`Ctrl+Z` / `Ctrl+Y`)**: All annexe and block parameters (`bookText`, `accentColor`, `helpLevel`, `dotRadius`, `strokeWidth`, `skeletonWidth`, `skeletonOpacity`, `customLabels`, `customColors`, etc.) must be persisted in `CarnetDocument` via `onChangeConfig` -> `commitDocUpdate` (never only in ephemeral component state). Global `Ctrl+Z` / `Ctrl+Y` (`Cmd+Z` / `Cmd+Shift+Z`) in `TextVisualEditor.tsx` handles document/annexe undo/redo across sliders, popovers, and `[data-doc-undoable="true"]` inputs.
  2. **Clean Inline Rendering (No Box, No Visible Edit Button)**: Reference content in annexes and blocks (e.g. Beale reference text, SVG glyphs) renders without gray card backgrounds, borders, or outer margins, and without permanent visible edit buttons.
  3. **Click-to-Open Linked Parameters (Gilwell Pattern)**: Clicking directly on an interactive element or reference text opens a floating `SrMenuShell` popover (`elementPopover` in `AnnexeDrawer.tsx`) at the pointer coordinates with its linked parameters (`kind: 'beale_text' | 'accent' | 'skeleton' | 'dot' | 'color'`). New annexes and blocks should follow this pattern.

## Verification
- Run: `npm run typecheck && npm run test && npm run build`
