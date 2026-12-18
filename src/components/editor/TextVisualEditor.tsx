import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  Code,
  Code2,
  Copy,
  Download,
  Heading1,
  Heading2,
  Italic,
  List,
  Lock,
  Map as MapIcon,
  MoveDown,
  MoveUp,
  Palette,
  Quote,
  RotateCcw,
  Trash2,
  Underline,
  X,
} from 'lucide-react';
import type { CarnetBlock, CarnetDocument, CarnetViewMode } from '../../logic/carnetTypes';
import {
  IMPLEMENTED_MODULES,
  MODULE_INFO_MAP,
  insertCipherIntoStack,
  normalizeCipherStackOrdering,
  renderElevationPreview,
  renderGilwellSvgPreview,
  type CipherStackStepInput,
  type ImplementedModuleId,
} from '../../logic/ModuleEngine';
import {
  DEFAULT_DOCUMENT_ACCENT_COLOR,
  buildAnnexeBlock,
  detectCarnetModuleIds,
  detectCarnetModuleOptions,
  getActiveAnnexeModuleIds,
  getModuleAnnexeDefinition,
  isAnnexeDisabledForModule,
  type AnnexeConfigInput,
  type DocumentAnnexeColorPrefs,
} from '../../logic/annexeRegistry';
import MarkdownCipherRenderer, {
  applyOccurrenceSettingPatch,
  applyOccurrenceSettingsBatch,
  applyOccurrenceStackUpdate,
  getOccurrenceStack,
  occurrenceToSettingsValues,
  parseMarkdownCipherOccurrences,
  updateMarkdownCipherOccurrence,
} from './MarkdownCipherRenderer';
import WysiwygMarkdownEditor, {
  type WysiwygMarkdownEditorHandle,
} from './WysiwygMarkdownEditor';
import CipherEditPopup from './CipherEditPopup';
import type { SlashInsertAction } from './SlashPalette';
import { BlockDropIndicator } from '../textual/BlockGutter';
import MapTraceImportSection from '../textual/MapTraceImportSection';
import AnnexeDrawer, {
  AnnexeBlockEditor,
  InactiveAnnexesPills,
} from './AnnexeDrawer';
import {
  CipherBlockEditor,
  ElevationBlockEditor,
  GilwellBlockEditor,
  GeneralMapBlockEditor,
  PrintZoneBlockEditor,
  MapOverviewBlockEditor,
  PlannedStubBlockEditor,
  applyBlockSettingsBatch,
  applyBlockSettingsPatch,
  buildCipherBlockEncodeOpts,
  buildCipherTagSnippet,
  buildGilwellPreviewOptions,
  getBlockSettingsValues,
} from './VisualBlockEditors';
import {
  renderAnnexeExportSvg,
  renderCartoucheExportSvg,
  renderMarkdownExportSvg,
  renderPlannedStubExportSvg,
  resolveClassicLatinCopyText,
  type CodeExportTarget,
} from '../../logic/codeExport';
import { CodeExportModal, HoverExportButton } from '../export/CodeExportModal';
import {
  ANNEXE_ACCENT_SWATCHES,
  CipherPickerSubmenu,
  SR_GUTTER_WIDTH,
  SR_TEXT_COLORS,
  SrBlockGutter,
  SrContextMenu,
  SrMenuSubmenu,
  SrSelectionBubble,
  useResolvedTheme,
  type InlineFormatAction,
  type SelectionFormatState,
  type SrContextMenuAction,
  type TextTypeTransform,
} from '../ui/ContextMenuLibrary';
import {
  ensureModuleInstalled,
  isCodeDrag,
  readDraggedCode,
} from '../../logic/codeDrag';
import {
  normalizeDocumentLineBlocks,
  splitMarkdownIntoBlockContents,
} from '../../logic/blockSplit';
import {
  applyMarkdownBlockTypeTransform,
  applyMarkdownInlineFormatToSlice,
  deleteMarkdownSliceAndCiphers,
  detectMarkdownSelectionFormatState,
  doesRangeOverlapElement,
  extractRenderedBlockSlice,
  restoreDomSelectionFromSpecs,
  wrapMarkdownSliceWithCipher,
  type TouchedBlockSlice,
} from '../../logic/multiSelectionOps';
import {
  anchorAfterGenerated,
  anchorBeforeGenerated,
  lastSegmentOf,
  orderBlocksByAnchor,
  resolveAnchorSlot,
} from '../../logic/blockOrdering';

interface MultiSelectionState {
  touched: TouchedBlockSlice[];
  generatedIds?: string[];
  rect: { top: number; left: number; width: number };
  formatState?: SelectionFormatState;
  commonAlign?: 'left' | 'center' | 'right';
}

/**
 * Étape générée par la carte, rendue dans le flux de l'éditeur pour partager
 * l'ordre, la sélection et le glisser-déposer avec les blocs libres.
 */
export interface GeneratedBlockItem {
  id: string;
  segmentIndices?: number[];
  node: React.ReactNode;
  /** Actions groupées disponibles depuis la barre de multi-sélection. */
  onDelete?: () => void;
  onDuplicate?: () => void;
  onChangeCipher?: (cipher: ImplementedModuleId) => void;
  onEdit?: () => void;
  onToggleSolution?: () => void;
}

interface TextVisualEditorProps {
  doc: CarnetDocument;
  onChangeDoc: (next: CarnetDocument) => void;
  onResetSample: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onOpenCatalogEntry: (catalogId: string) => void;
  appendEmptyBlockSeq?: number;
  onConsumeAppendSeq?: (seq: number) => boolean;
  focusBlockRequest?: { blockId: string; seq: number } | null;
  onConsumeFocusSeq?: (seq: number) => boolean;
  installedModuleIds?: ImplementedModuleId[];
  extraDetectedModuleIds?: ImplementedModuleId[];
  externalViewMode?: CarnetViewMode;
  hideTitleHeader?: boolean;
  hideFloatingFooter?: boolean;
  embedded?: boolean;
  pageMode?: boolean;
  openAnnexeDrawerSeq?: number;
  /** Étapes générées par la carte, intercalées avec les blocs libres. */
  generatedItems?: GeneratedBlockItem[];
}

const NUMERIC_DEFAULTS = new Set<ImplementedModuleId>([
  'cistercien',
  'maya',
  'cesar_numerique',
  'substitution_mot_cle_10',
  'complement_a_9',
  'systeme_majeur',
  'chiffres_romains',
]);

function syncBealeBookTextInBlocks(
  blocks: CarnetBlock[],
  nextBookText: string,
): CarnetBlock[] {
  return blocks.map((b) => {
    if (b.type === 'annexe' && b.moduleId === 'beale_cipher') {
      return { ...b, bookText: nextBookText };
    }
    if (b.type === 'cipher') {
      const touchesBeale =
        b.moduleId === 'beale_cipher' ||
        Boolean(b.cipherStack?.some((s) => s.moduleId === 'beale_cipher'));
      if (!touchesBeale) return b;
      return {
        ...b,
        ...(b.moduleId === 'beale_cipher' ? { bookText: nextBookText } : {}),
        ...(b.cipherStack
          ? {
              cipherStack: b.cipherStack.map((st) =>
                st.moduleId === 'beale_cipher'
                  ? { ...st, options: { ...(st.options ?? {}), bookText: nextBookText } }
                  : st,
              ),
            }
          : {}),
      };
    }
    if (b.type === 'markdown') {
      const occs = parseMarkdownCipherOccurrences(b.content);
      const bealeOccIndices = occs
        .filter((occ) => occ.moduleId === 'beale_cipher')
        .map((occ) => occ.index);
      if (bealeOccIndices.length === 0) return b;
      let nextContent = b.content;
      for (const occIdx of bealeOccIndices) {
        nextContent = applyOccurrenceSettingPatch(nextContent, occIdx, 'bookText', nextBookText);
      }
      return nextContent === b.content ? b : { ...b, content: nextContent };
    }
    return b;
  });
}

export function buildBlockFromAction(action: SlashInsertAction): CarnetBlock {
  const uid = `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  switch (action.kind) {
    case 'markdown':
      return { id: uid, type: 'markdown', stageTag: 'Note', content: action.template };
    case 'cipher': {
      const clearText =
        action.clearText ??
        (action.moduleId === 'cistercien'
          ? '42 365 1420'
          : action.moduleId === 'maya'
            ? '19 42 400 1984'
            : NUMERIC_DEFAULTS.has(action.moduleId)
              ? '1420 0830'
              : 'CAP AU NORD VERS LA SOURCE');
      const vKey =
        action.moduleId === 'vigenere'
          ? action.vigenereKey || 'MOUSTACHE'
          : undefined;
      const attr = vKey ? ` key="${vKey.replace(/"/g, "'")}"` : '';
      return {
        id: uid,
        type: 'markdown',
        stageTag: 'Épreuve',
        content: `[${action.moduleId}${attr}]${clearText}[/${action.moduleId}]`,
      };
    }
    case 'gilwell':
      return {
        id: uid,
        type: 'gilwell',
        title: 'Nouveau ruban Gilwell',
        stageTag: 'Azimut',
        readingDirection: 'ltr',
        columnsPerPage: 1,
        showNorth: true,
        steps: [
          { id: `${uid}_1`, azimuth: 35, distanceM: 450, label: 'Départ', text: 'Prendre le sentier est' },
          { id: `${uid}_2`, azimuth: 120, distanceM: 600, label: 'Croisement', text: 'Longer la lisière' },
        ],
      };
    case 'elevation':
      return {
        id: uid,
        type: 'elevation',
        title: 'Nouveau profil altimétrique',
        stageTag: 'Relief',
        showMetrics: true,
        points: [
          { distance_m: 0, elevation_m: 500 },
          { distance_m: 500, elevation_m: 640 },
          { distance_m: 1100, elevation_m: 790 },
          { distance_m: 1600, elevation_m: 710 },
        ],
      };
    case 'map_overview':
      return {
        id: uid,
        type: 'map_overview',
        title: 'Cartouche synoptique',
        stageTag: 'Carte',
        showNorthArrow: true,
        showScale: true,
        emergencyContacts: ['112 (Urgences Europe)', '15 (SAMU)'],
        zoneNote: 'Secteur topographique · Carte IGN 1:25 000',
      };
    case 'map_general':
      return {
        id: uid,
        type: 'map_general',
        title: 'Carte générale',
        stageTag: 'Carte',
        mapPersist: {
          showRoute: true,
          showEndpoints: true,
          showAnnotations: true,
          autoFrame: true,
          splitMode: 'single',
          showScaleBadge: false,
        },
      };
    case 'map_print_zone':
      return {
        id: uid,
        type: 'map_print_zone',
        title: 'Zone d’impression',
        stageTag: 'Carte',
        mapPersist: {
          scaleName: '1:25000',
          printOrientation: 'portrait',
        },
      };
    case 'planned_stub':
      return {
        id: uid,
        type: 'planned_stub',
        title: action.entry.name,
        stageTag: 'À coder',
        catalogId: action.entry.id,
        sampleInput: action.entry.dataCapability === 'numeric' ? '1420 0830' : 'POINT DE RENDEZ VOUS',
        notes: `Préparé depuis la liste Scout · Ressource ${action.entry.hubResourceType}`,
      };
    case 'annexe':
      return buildAnnexeBlock(action.moduleId, { pinned: true });
    case 'page_break':
      return {
        id: uid,
        type: 'page_break',
      };
  }
}

function MarkdownCipherEditPopup({
  block,
  occurrenceIndex,
  installedModuleIds,
  viewMode,
  onChangeContent,
  onClose,
}: {
  block: Extract<CarnetBlock, { type: 'markdown' }>;
  occurrenceIndex: number;
  installedModuleIds?: ImplementedModuleId[];
  viewMode: Exclude<CarnetViewMode, 'raw'>;
  onChangeContent: (content: string) => void;
  onClose: () => void;
}) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const host = document.querySelector<HTMLElement>(
      `[data-block-id="${block.id.replace(/"/g, '\\"')}"] [data-block-content="true"]`,
    );
    setAnchorEl(
      host?.querySelector<HTMLElement>(`[data-cipher-occ="${occurrenceIndex}"]`) ?? null,
    );
  }, [block.id, block.content, occurrenceIndex]);

  const occurrences = parseMarkdownCipherOccurrences(block.content);
  const occ = occurrences[occurrenceIndex];
  if (!occ) return null;

  const currentStack = getOccurrenceStack(occ);
  const settingsValues = occurrenceToSettingsValues(occ);
  const updateStack = (steps: CipherStackStepInput[]) => {
    onChangeContent(applyOccurrenceStackUpdate(block.content, occurrenceIndex, steps));
  };

  return (
    <CipherEditPopup
      isOpen
      anchorEl={anchorEl}
      moduleId={occ.moduleId}
      complementModuleId={occ.parsedOpts.complementModuleId}
      cipherStack={currentStack.length >= 2 ? currentStack : undefined}
      installedModuleIds={installedModuleIds}
      clearText={occ.inner}
      onChangeClearText={(inner) =>
        onChangeContent(
          updateMarkdownCipherOccurrence(block.content, occurrenceIndex, () => ({ inner })),
        )
      }
      encodeOpts={occ.parsedOpts}
      settingsValues={settingsValues}
      effectiveView={viewMode}
      textAlign={block.textAlign}
      textColor={block.textColor}
      onChangeSetting={(key, value) =>
        onChangeContent(applyOccurrenceSettingPatch(block.content, occurrenceIndex, key, value))
      }
      onChangeSettingBatch={(patch) =>
        onChangeContent(applyOccurrenceSettingsBatch(block.content, occurrenceIndex, patch))
      }
      onAddStackStep={(moduleId, insertAfterIdx) => {
        if (insertAfterIdx !== undefined && insertAfterIdx < currentStack.length - 1) {
          const next = [
            ...currentStack.slice(0, insertAfterIdx + 1),
            { moduleId, options: {} },
            ...currentStack.slice(insertAfterIdx + 1),
          ];
          updateStack(normalizeCipherStackOrdering(next));
          return;
        }
        const inserted = insertCipherIntoStack(currentStack, moduleId);
        if (inserted.ok) updateStack(inserted.steps);
      }}
      onChangeStepModule={(idx, moduleId) =>
        updateStack(
          normalizeCipherStackOrdering(
            currentStack.map((step, stepIdx) =>
              stepIdx === idx ? { moduleId, options: {} } : step,
            ),
          ),
        )
      }
      onRemoveStackStep={(idx) => updateStack(currentStack.filter((_, stepIdx) => stepIdx !== idx))}
      onReorderStack={(next) => updateStack(normalizeCipherStackOrdering(next))}
      onDelete={() => {
        onChangeContent(
          updateMarkdownCipherOccurrence(block.content, occurrenceIndex, () => ({
            unwrapToPlain: true,
          })),
        );
        onClose();
      }}
      onClose={onClose}
    />
  );
}

export default function TextVisualEditor({
  doc,
  onChangeDoc,
  onResetSample,
  onUndo,
  onRedo,
  onOpenCatalogEntry,
  appendEmptyBlockSeq = 0,
  onConsumeAppendSeq,
  focusBlockRequest,
  onConsumeFocusSeq,
  installedModuleIds,
  extraDetectedModuleIds,
  externalViewMode,
  hideTitleHeader = false,
  hideFloatingFooter = false,
  embedded = false,
  pageMode = false,
  openAnnexeDrawerSeq = 0,
  generatedItems = [],
}: TextVisualEditorProps) {
  const resolvedTheme = useResolvedTheme();
  const [internalViewMode, setInternalViewMode] = useState<CarnetViewMode>('participant');
  const viewMode = externalViewMode ?? internalViewMode;
  const setViewMode = setInternalViewMode;
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [selectedBlockIds, setSelectedBlockIds] = useState<Set<string>>(new Set());
  const [selectedGeneratedIds, setSelectedGeneratedIds] = useState<Set<string>>(new Set());
  const [selectionAnchorKey, setSelectionAnchorKey] = useState<string | null>(null);
  const [popupBlockId, setPopupBlockId] = useState<string | null>(null);
  const [hoveredBlockId, setHoveredBlockId] = useState<string | null>(null);

  // Le DOM d'édition remplace le rendu statique : la pagination doit être
  // recalculée pour conserver exactement les mêmes fragments et marges de page.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('scoutraider:carnet-editing-changed', {
      detail: { editing: Boolean(editingBlockId) },
    }));
  }, [editingBlockId]);
  const [contextMenuState, setContextMenuState] = useState<
    | { kind: 'block'; blockId: string; x: number; y: number }
    | { kind: 'md-cipher'; blockId: string; occIndex: number; x: number; y: number }
    | null
  >(null);
  // Appui long tactile → menu contextuel du bloc (mobile).
  const blockLongPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blockTouchOriginRef = useRef<{ x: number; y: number } | null>(null);
  const cancelBlockLongPress = useCallback(() => {
    if (blockLongPressRef.current) {
      clearTimeout(blockLongPressRef.current);
      blockLongPressRef.current = null;
    }
    blockTouchOriginRef.current = null;
  }, []);
  const contextMenuAnchor = useMemo(
    () => (contextMenuState ? { x: contextMenuState.x, y: contextMenuState.y } : null),
    [contextMenuState?.x, contextMenuState?.y],
  );
  const handleCloseContextMenu = useCallback(() => setContextMenuState(null), []);
  const [annexeOpen, setAnnexeOpen] = useState(false);
  const [docColorPopoverOpen, setDocColorPopoverOpen] = useState(false);
  const docColorPopoverRef = useRef<HTMLDivElement | null>(null);
  const [showUnusedAnnexes, setShowUnusedAnnexes] = useState(false);

  useEffect(() => {
    if (!docColorPopoverOpen) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (docColorPopoverRef.current && !docColorPopoverRef.current.contains(target)) {
        setDocColorPopoverOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDocColorPopoverOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [docColorPopoverOpen]);
  const [carnetSpacing, setCarnetSpacing] = useState<'serre' | 'normal' | 'aere'>(() => {
    if (typeof window === 'undefined') return 'normal';
    const saved = localStorage.getItem('sr-carnet-spacing');
    return saved === 'serre' || saved === 'aere' ? saved : 'normal';
  });
  const [dragBlockId, setDragBlockId] = useState<string | null>(null);
  const [dragOverBlockId, setDragOverBlockId] = useState<string | null>(null);
  const [dragOverGeneratedId, setDragOverGeneratedId] = useState<string | null>(null);
  const dragGroupRef = useRef<string[]>([]);
  const generatedRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [codeDropTarget, setCodeDropTarget] = useState<
    | { kind: 'insert'; index: number; position: 'before' | 'after' }
    | { kind: 'apply'; blockId: string }
    | null
  >(null);

  // ─── Ordre unifié carte + blocs libres ───────────────────────────────────
  const generatedAnchors = useMemo(
    () => generatedItems.map((item) => ({ id: item.id, segmentIndices: item.segmentIndices })),
    [generatedItems],
  );
  const generatedById = useMemo(() => {
    const map = new Map<string, GeneratedBlockItem>();
    for (const item of generatedItems) map.set(item.id, item);
    return map;
  }, [generatedItems]);
  const orderedEntries = useMemo(
    () => orderBlocksByAnchor(doc.blocks, generatedAnchors),
    [doc.blocks, generatedAnchors],
  );
  const selectedCount = selectedBlockIds.size + selectedGeneratedIds.size;

  const isBlockSelected = useCallback(
    (blockId: string) => selectedBlockIds.has(blockId),
    [selectedBlockIds],
  );
  const isGeneratedSelected = useCallback(
    (generatedId: string) => selectedGeneratedIds.has(generatedId),
    [selectedGeneratedIds],
  );

  const clearBlockSelection = useCallback(() => {
    setSelectedBlockId(null);
    setSelectedBlockIds(new Set());
    setSelectedGeneratedIds(new Set());
    setSelectionAnchorKey(null);
  }, []);

  const selectSingleFreeBlock = useCallback((blockId: string) => {
    setSelectedBlockId(blockId);
    setSelectedBlockIds(new Set([blockId]));
    setSelectedGeneratedIds(new Set());
    setSelectionAnchorKey(`free:${blockId}`);
  }, []);

  const selectSingleGenerated = useCallback((generatedId: string) => {
    setSelectedBlockId(null);
    setSelectedBlockIds(new Set());
    setSelectedGeneratedIds(new Set([generatedId]));
    setSelectionAnchorKey(`generated:${generatedId}`);
  }, []);

  const applyBlockSelection = useCallback(
    (
      kind: 'free' | 'generated',
      id: string,
      event: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean },
    ) => {
      const key = `${kind}:${id}`;
      if (event.shiftKey && selectionAnchorKey) {
        const anchorIdx = orderedEntries.findIndex((entry) =>
          entry.kind === 'free'
            ? `free:${entry.block.id}` === selectionAnchorKey
            : `generated:${entry.generated.id}` === selectionAnchorKey,
        );
        const targetIdx = orderedEntries.findIndex((entry) =>
          entry.kind === 'free'
            ? `free:${entry.block.id}` === key
            : `generated:${entry.generated.id}` === key,
        );
        if (anchorIdx >= 0 && targetIdx >= 0) {
          const [start, end] = anchorIdx <= targetIdx ? [anchorIdx, targetIdx] : [targetIdx, anchorIdx];
          const freeIds = new Set<string>();
          const generatedIds = new Set<string>();
          for (let i = start; i <= end; i += 1) {
            const entry = orderedEntries[i];
            if (entry.kind === 'free') freeIds.add(entry.block.id);
            else generatedIds.add(entry.generated.id);
          }
          setSelectedBlockIds(freeIds);
          setSelectedGeneratedIds(generatedIds);
          setSelectedBlockId(kind === 'free' ? id : null);
          return;
        }
      }

      if (event.ctrlKey || event.metaKey) {
        if (kind === 'free') {
          setSelectedBlockIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
          });
          setSelectedBlockId(id);
        } else {
          setSelectedGeneratedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
          });
        }
        setSelectionAnchorKey(key);
        return;
      }

      if (kind === 'free') selectSingleFreeBlock(id);
      else selectSingleGenerated(id);
    },
    [orderedEntries, selectSingleFreeBlock, selectSingleGenerated, selectionAnchorKey],
  );

  useEffect(() => {
    const clear = () => setCodeDropTarget(null);
    window.addEventListener('dragend', clear);
    window.addEventListener('drop', clear);
    return () => {
      window.removeEventListener('dragend', clear);
      window.removeEventListener('drop', clear);
    };
  }, []);

  // Markdown inline selection bubble state
  const [bubbleState, setBubbleState] = useState<{
    blockId: string;
    position: { x: number; y: number };
    formatState?: SelectionFormatState;
  } | null>(null);

  const titleTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const wysiwygRefs = useRef<Record<string, WysiwygMarkdownEditorHandle | null>>({});
  useEffect(() => {
    const clearSelection = () => {
      setSelectedBlockId(null);
      setSelectedBlockIds(new Set());
      setSelectedGeneratedIds(new Set());
      setSelectionAnchorKey(null);
      setEditingBlockId(null);
      setMultiSelState(null);
      setBubbleState(null);
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (
        target.closest(
          '[data-block-id], [data-generated-block-id], .sr-computed-line-group, .carnet-step-row, [role="menu"], [role="listbox"], [data-sr-cipher-edit-portal="true"], [data-sr-font-picker-menu="true"], .sr-popup-backdrop, .sr-export-modal, .sr-selection-bubble',
        )
      ) {
        return;
      }
      clearSelection();
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('scoutraider:clear-block-selection', clearSelection);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('scoutraider:clear-block-selection', clearSelection);
    };
  }, []);

  const blockRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const blockContentRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const rawTextareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const pendingRevealBlockIdRef = useRef<string | null>(null);
  const pendingInlineFormatRef = useRef<{ blockId: string; action: InlineFormatAction } | null>(null);
  const markdownEditWrapRef = useRef<HTMLDivElement | null>(null);
  const [initialCipherOccIndex, setInitialCipherOccIndex] = useState<number | null>(null);
  const [initialCaretEdge, setInitialCaretEdge] = useState<'start' | 'end'>('end');
  const [initialCaretFromEnd, setInitialCaretFromEnd] = useState<number | null>(null);
  const [dragReadyBlockId, setDragReadyBlockId] = useState<string | null>(null);

  // Multi-block / non-editing partial DOM selection state
  const [multiSelState, setMultiSelState] = useState<MultiSelectionState | null>(null);
  const hasBatchSelection =
    selectedCount >= 2 ||
    Boolean(
      multiSelState &&
        multiSelState.touched.length + (multiSelState.generatedIds?.length ?? 0) >= 2,
    );
  const [multiToolbarSubmenu, setMultiToolbarSubmenu] = useState<'color' | 'cipher' | null>(null);
  const [exportTarget, setExportTarget] = useState<CodeExportTarget | null>(null);
  const pendingDomSelectionRestoreRef = useRef<Array<{
    blockId: string;
    markdown: string;
    mdStart: number;
    mdEnd: number;
    touchedOccIndices: number[];
  }> | null>(null);

  const detectedModuleIds = useMemo(
    () => detectCarnetModuleIds(doc, extraDetectedModuleIds),
    [doc, extraDetectedModuleIds],
  );
  const detectedModuleOptions = useMemo(() => detectCarnetModuleOptions(doc), [doc]);
  const enabledAnnexes = useMemo(() => getActiveAnnexeModuleIds(doc), [doc]);
  const detectedSet = useMemo(() => new Set<string>(detectedModuleIds), [detectedModuleIds]);

  const docColorPrefs: DocumentAnnexeColorPrefs = useMemo(
    () => ({
      annexeColorMode: doc.annexeColorMode ?? 'single',
      accentColor: doc.accentColor ?? DEFAULT_DOCUMENT_ACCENT_COLOR,
    }),
    [doc.annexeColorMode, doc.accentColor],
  );

  const annexeBlocksMap = useMemo(() => {
    const map: Record<string, Extract<CarnetBlock, { type: 'annexe' }>> = {};
    for (const blk of doc.blocks) {
      if (blk.type === 'annexe') {
        map[blk.moduleId] = blk;
      }
    }
    return map;
  }, [doc.blocks]);

  const handleChangeDocColorPrefs = useCallback(
    (patch: DocumentAnnexeColorPrefs) => {
      onChangeDoc({
        ...doc,
        annexeColorMode: patch.annexeColorMode ?? doc.annexeColorMode ?? 'single',
        accentColor: patch.accentColor !== undefined ? patch.accentColor : doc.accentColor,
      });
    },
    [doc, onChangeDoc],
  );

  const handleApplyColorToAll = useCallback(
    (color: string) => {
      onChangeDoc({
        ...doc,
        annexeColorMode: 'single',
        accentColor: color,
        blocks: doc.blocks.map((b) =>
          b.type === 'annexe' ? { ...b, accentColor: undefined } : b,
        ),
      });
    },
    [doc, onChangeDoc],
  );

  const handleChangeAnnexeConfigByModule = useCallback(
    (moduleId: string, patch: AnnexeConfigInput) => {
      let nextBlocks = doc.blocks.map((b) =>
        b.type === 'annexe' && b.moduleId === moduleId ? { ...b, ...patch } : b,
      );
      if (moduleId === 'beale_cipher' && patch.bookText !== undefined) {
        nextBlocks = syncBealeBookTextInBlocks(nextBlocks, patch.bookText);
      }
      onChangeDoc({
        ...doc,
        blocks: nextBlocks,
      });
    },
    [doc, onChangeDoc],
  );

  const dismissAnnexeModule = useCallback(
    (moduleId: string) => {
      const remaining = doc.blocks.filter(
        (b) => !(b.type === 'annexe' && b.moduleId === moduleId),
      );
      const nextBlocks: CarnetBlock[] =
        remaining.length > 0
          ? remaining
          : [
              {
                id: `blk_${Date.now()}`,
                type: 'markdown',
                stageTag: 'Note',
                content: '',
              },
            ];
      const nextDismissed = Array.from(new Set([...(doc.dismissedAnnexes ?? []), moduleId]));
      onChangeDoc({
        ...doc,
        dismissedAnnexes: nextDismissed,
        blocks: nextBlocks,
      });
    },
    [doc, onChangeDoc],
  );

  const addAnnexeModule = useCallback(
    (moduleId: ImplementedModuleId, afterId?: string | null) => {
      if (isAnnexeDisabledForModule(moduleId)) return;
      const nextDismissed = (doc.dismissedAnnexes ?? []).filter((id) => id !== moduleId);
      const existingIdx = doc.blocks.findIndex(
        (b) => b.type === 'annexe' && b.moduleId === moduleId,
      );
      if (existingIdx >= 0) {
        const nextBlocks = doc.blocks.map((b, i) =>
          i === existingIdx && b.type === 'annexe'
            ? { ...b, collapsed: false, pinned: true }
            : b,
        );
        onChangeDoc({ ...doc, dismissedAnnexes: nextDismissed, blocks: nextBlocks });
        return;
      }
      const newAnnexe = buildAnnexeBlock(moduleId, { pinned: true });
      const nextBlocks = [...doc.blocks];
      if (afterId) {
        const idx = nextBlocks.findIndex((b) => b.id === afterId);
        if (idx >= 0) {
          nextBlocks.splice(idx + 1, 0, newAnnexe);
        } else {
          nextBlocks.push(newAnnexe);
        }
      } else {
        nextBlocks.push(newAnnexe);
      }
      onChangeDoc({ ...doc, dismissedAnnexes: nextDismissed, blocks: nextBlocks });
    },
    [doc, onChangeDoc],
  );

  const toggleAnnexeModule = useCallback(
    (moduleId: string) => {
      const exists = enabledAnnexes.includes(moduleId as ImplementedModuleId);
      if (exists) {
        dismissAnnexeModule(moduleId);
      } else {
        addAnnexeModule(moduleId as ImplementedModuleId);
      }
    },
    [enabledAnnexes, dismissAnnexeModule, addAnnexeModule],
  );

  // Auto-resize wrapping document title (ScoutRaider CarnetDocumentTitle)
  const adjustTitleHeight = useCallback(() => {
    const ta = titleTextareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight}px`;
  }, []);

  useEffect(() => {
    adjustTitleHeight();
    window.addEventListener('resize', adjustTitleHeight);
    return () => window.removeEventListener('resize', adjustTitleHeight);
  }, [doc.title, adjustTitleHeight]);

  // Alt+S shortcut to toggle Solution mode (only when not controlled externally)
  useEffect(() => {
    if (externalViewMode !== undefined) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setViewMode((prev) => (prev === 'solution' ? 'participant' : 'solution'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [externalViewMode]);

  useEffect(() => {
    if (openAnnexeDrawerSeq > 0) {
      setAnnexeOpen(true);
    }
  }, [openAnnexeDrawerSeq]);

  const updateBlock = useCallback(
    (id: string, updated: CarnetBlock) => {
      onChangeDoc({
        ...doc,
        blocks: doc.blocks.map((b) => (b.id === id ? updated : b)),
      });
    },
    [doc, onChangeDoc],
  );

  const addEmptyBlockAfter = useCallback(
    (afterId: string | null) => {
      const uid = `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const afterBlock = afterId ? doc.blocks.find((b) => b.id === afterId) : undefined;
      const newBlock: CarnetBlock = {
        id: uid,
        type: 'markdown',
        stageTag: 'Note',
        content: '',
        anchorSegmentIdx: afterBlock?.anchorSegmentIdx,
      };
      const next = [...doc.blocks];
      if (afterId) {
        const idx = next.findIndex((b) => b.id === afterId);
        if (idx >= 0) next.splice(idx + 1, 0, newBlock);
        else next.push(newBlock);
      } else {
        next.push(newBlock);
      }
      onChangeDoc({ ...doc, blocks: next });
      pendingRevealBlockIdRef.current = newBlock.id;
      setBubbleState(null);
      setInitialCipherOccIndex(null);
      setInitialCaretFromEnd(null);
      setInitialCaretEdge('start');
      setPopupBlockId(null);
      selectSingleFreeBlock(newBlock.id);
      setEditingBlockId(newBlock.id);
    },
    [doc, onChangeDoc],
  );

  const addEmptyBlockAfterGenerated = useCallback(
    (generatedId: string) => {
      const item = generatedById.get(generatedId);
      const anchor = item
        ? anchorAfterGenerated({ id: item.id, segmentIndices: item.segmentIndices })
        : null;
      const uid = `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newBlock: CarnetBlock = {
        id: uid,
        type: 'markdown',
        stageTag: 'Note',
        content: '',
        anchorSegmentIdx: anchor,
      };
      const slot = resolveAnchorSlot(anchor, generatedAnchors);
      const next = [...doc.blocks];
      const insertAt = next.findIndex(
        (block) => resolveAnchorSlot(block.anchorSegmentIdx, generatedAnchors) === slot,
      );
      if (insertAt >= 0) next.splice(insertAt, 0, newBlock);
      else next.push(newBlock);
      onChangeDoc({ ...doc, blocks: next });
      pendingRevealBlockIdRef.current = newBlock.id;
      setBubbleState(null);
      setInitialCipherOccIndex(null);
      setInitialCaretFromEnd(null);
      setInitialCaretEdge('start');
      setPopupBlockId(null);
      selectSingleFreeBlock(newBlock.id);
      setEditingBlockId(newBlock.id);
    },
    [doc, generatedAnchors, generatedById, onChangeDoc, selectSingleFreeBlock],
  );

  // Le + des étapes carte insère un vrai bloc libre, dans le flux unifié.
  useEffect(() => {
    const handler = (event: Event) => {
      const generatedId = (event as CustomEvent<{ generatedId?: string }>).detail?.generatedId;
      if (generatedId) addEmptyBlockAfterGenerated(generatedId);
    };
    window.addEventListener('scoutraider:insert-free-after-generated', handler);
    return () => window.removeEventListener('scoutraider:insert-free-after-generated', handler);
  }, [addEmptyBlockAfterGenerated]);

  const handleSplitBlock = useCallback(
    (blockId: string, beforeMd: string, extraBlocksMd: string[]) => {
      const idx = doc.blocks.findIndex((b) => b.id === blockId);
      if (idx < 0) return;
      const src = doc.blocks[idx];
      if (src.type !== 'markdown') return;

      const safeExtra = extraBlocksMd.length > 0 ? extraBlocksMd : [''];
      const ts = Date.now();
      const created: CarnetBlock[] = safeExtra.map((part, i) => ({
        id: `blk_${ts}_${i}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'markdown',
        stageTag: src.stageTag || 'Note',
        textAlign: src.textAlign,
        textColor: src.textColor,
        anchorSegmentIdx: src.anchorSegmentIdx,
        content: part,
      }));

      const next = [...doc.blocks];
      next[idx] = { ...src, content: beforeMd };
      next.splice(idx + 1, 0, ...created);
      onChangeDoc({ ...doc, blocks: next });

      setBubbleState(null);
      setInitialCipherOccIndex(null);
      setInitialCaretFromEnd(null);
      const focusTarget = created[created.length - 1];
      pendingRevealBlockIdRef.current = focusTarget.id;
      setInitialCaretEdge(created.length > 1 ? 'end' : 'start');
      selectSingleFreeBlock(focusTarget.id);
      setEditingBlockId(focusTarget.id);
    },
    [doc, onChangeDoc],
  );

  const handleBackspaceAtStart = useCallback(
    (blockId: string, currentMd: string) => {
      const idx = doc.blocks.findIndex((b) => b.id === blockId);
      if (idx <= 0) return;
      const cur = doc.blocks[idx];
      const prev = doc.blocks[idx - 1];
      if (!cur || cur.type !== 'markdown') return;

      // 1. Empty current block -> delete it and focus previous markdown block at end
      if (currentMd.trim() === '') {
        if (doc.blocks.length <= 1) return;
        const next = doc.blocks.filter((b) => b.id !== blockId);
        onChangeDoc({ ...doc, blocks: next });
        setBubbleState(null);
        setInitialCipherOccIndex(null);
        setInitialCaretFromEnd(null);
        setInitialCaretEdge('end');
        setEditingBlockId(prev && prev.type === 'markdown' ? prev.id : null);
        return;
      }

      // 2. Empty previous markdown block -> remove empty block above & keep current focused at start
      if (prev.type === 'markdown' && prev.content.trim() === '') {
        const next = doc.blocks.filter((b) => b.id !== prev.id);
        onChangeDoc({ ...doc, blocks: next });
        setBubbleState(null);
        setInitialCipherOccIndex(null);
        setInitialCaretFromEnd(null);
        setInitialCaretEdge('start');
        setEditingBlockId(cur.id);
        return;
      }

      // 3. Merge into previous single-line markdown block
      if (
        prev.type === 'markdown' &&
        !prev.content.includes('```') &&
        !prev.content.includes('\n') &&
        !currentMd.includes('```') &&
        !currentMd.includes('\n')
      ) {
        const strippedTail = currentMd.replace(/^(?:#{1,4}|[-*]|\d+\.|>)\s+/, '');
        const plainTailLen = strippedTail.replace(/\*\*|__|~~|`|<\/?u>/g, '').length;
        const merged = `${prev.content}${strippedTail}`;
        const next = doc.blocks
          .map((b) => (b.id === prev.id && b.type === 'markdown' ? { ...b, content: merged } : b))
          .filter((b) => b.id !== blockId);
        onChangeDoc({ ...doc, blocks: next });
        setBubbleState(null);
        setInitialCipherOccIndex(null);
        setInitialCaretFromEnd(plainTailLen);
        setInitialCaretEdge('end');
        setEditingBlockId(prev.id);
      }
    },
    [doc, onChangeDoc],
  );

  const prevAppendSeqRef = useRef(appendEmptyBlockSeq);
  useEffect(() => {
    if (appendEmptyBlockSeq <= 0) return;
    const shouldConsume = onConsumeAppendSeq
      ? onConsumeAppendSeq(appendEmptyBlockSeq)
      : appendEmptyBlockSeq > prevAppendSeqRef.current;
    if (shouldConsume) {
      prevAppendSeqRef.current = appendEmptyBlockSeq;
      addEmptyBlockAfter(null);
    }
  }, [appendEmptyBlockSeq, onConsumeAppendSeq, addEmptyBlockAfter]);

  useEffect(() => {
    if (!focusBlockRequest || focusBlockRequest.seq <= 0) return;
    const target = doc.blocks.find((b) => b.id === focusBlockRequest.blockId);
    if (!target) return;
    const shouldConsume = onConsumeFocusSeq ? onConsumeFocusSeq(focusBlockRequest.seq) : true;
    if (!shouldConsume) return;

    pendingRevealBlockIdRef.current = target.id;
    setBubbleState(null);
    selectSingleFreeBlock(target.id);
    setPopupBlockId(null);
    setInitialCaretFromEnd(null);
    if (target.type === 'markdown') {
      const startsWithCipher = target.content.trim().startsWith('[');
      setInitialCipherOccIndex(startsWithCipher ? 0 : null);
      setInitialCaretEdge('end');
      setEditingBlockId(target.id);
    } else {
      setInitialCipherOccIndex(null);
      setEditingBlockId(null);
    }
  }, [focusBlockRequest, onConsumeFocusSeq, doc.blocks]);

  // Smoothly scroll newly added / focused blocks into view if outside the visible viewport
  // (accounting for the sticky header and floating bottom bar), and ensure focus stays inside.
  useEffect(() => {
    const targetId = pendingRevealBlockIdRef.current;
    if (!targetId) return;
    const blockEl = blockRefs.current[targetId];
    if (!blockEl) return;

    const raf = requestAnimationFrame(() => {
      pendingRevealBlockIdRef.current = null;
      if (viewMode === 'raw') {
        const ta = rawTextareaRefs.current[targetId];
        if (ta && document.activeElement !== ta) {
          ta.focus({ preventScroll: true });
        }
      } else if (editingBlockId === targetId) {
        const activeEl = document.activeElement as HTMLElement | null;
        if (!activeEl || !blockEl.contains(activeEl)) {
          wysiwygRefs.current[targetId]?.focusEditor({ preventScroll: true });
        }
      }

      const measureEl =
        viewMode !== 'raw' &&
        editingBlockId === targetId &&
        markdownEditWrapRef.current &&
        blockEl.contains(markdownEditWrapRef.current)
          ? markdownEditWrapRef.current
          : blockEl;

      const rect = measureEl.getBoundingClientRect();
      const scrollHost = blockEl.closest<HTMLElement>('[data-sr-scroll-container="true"]');
      const hostRect = scrollHost?.getBoundingClientRect();
      const vh = hostRect ? hostRect.height : (window.innerHeight || document.documentElement.clientHeight);
      const safeTop = hostRect ? hostRect.top + 20 : 76;
      const safeBottom = hostRect
        ? Math.max(safeTop + 80, hostRect.bottom - 24)
        : Math.max(safeTop + 80, vh - 96);
      const isOutAbove = rect.top < safeTop;
      const isOutBelow = rect.bottom > safeBottom;

      if (isOutAbove || isOutBelow) {
        const isLastBlock = doc.blocks[doc.blocks.length - 1]?.id === targetId;
        if (isLastBlock && scrollHost) {
          // Nouveau bloc ajouté en fin de carnet : aller au bout pour le rendre visible.
          scrollHost.scrollTo({ top: scrollHost.scrollHeight, behavior: 'smooth' });
          return;
        }
        const desiredTop =
          rect.height >= safeBottom - safeTop
            ? safeTop + 12
            : isOutAbove
              ? safeTop + 20
              : Math.max(
                  safeTop + 20,
                  Math.min(
                    safeBottom - rect.height - 24,
                    Math.round((safeTop + safeBottom - rect.height) / 2),
                  ),
                );
        const delta = rect.top - desiredTop;
        if (Math.abs(delta) > 2) {
          // Le carnet défile dans son propre conteneur, pas dans la fenêtre.
          if (scrollHost) scrollHost.scrollBy({ top: delta, behavior: 'smooth' });
          else window.scrollBy({ top: delta, behavior: 'smooth' });
        }
      }
    });

    return () => cancelAnimationFrame(raf);
  }, [doc.blocks, editingBlockId, viewMode]);

  // Commandes de mise en forme depuis la barre du haut de l'éditeur.
  useEffect(() => {
    const onInlineFormat = (e: Event) => {
      const action = (e as CustomEvent<{ action?: InlineFormatAction }>).detail?.action;
      if (!action) return;
      const fallbackId = doc.blocks.find((b) => b.type === 'markdown')?.id;
      const targetId = editingBlockId || selectedBlockId || fallbackId;
      if (!targetId) return;
      const editor = wysiwygRefs.current[targetId];
      if (editor) {
        editor.applyInlineFormat(action);
        return;
      }
      pendingInlineFormatRef.current = { blockId: targetId, action };
      selectSingleFreeBlock(targetId);
      setEditingBlockId(targetId);
    };
    window.addEventListener('scoutraider:inline-format', onInlineFormat);
    return () => window.removeEventListener('scoutraider:inline-format', onInlineFormat);
  }, [doc.blocks, editingBlockId, selectedBlockId]);

  // Applique la mise en forme en attente dès que l'éditeur ciblé est monté.
  useEffect(() => {
    const pending = pendingInlineFormatRef.current;
    if (!pending) return;
    const editor = wysiwygRefs.current[pending.blockId];
    if (!editor) return;
    pendingInlineFormatRef.current = null;
    requestAnimationFrame(() => editor.applyInlineFormat(pending.action));
  }, [doc.blocks, editingBlockId, selectedBlockId]);

  const handleSlashSpecialBlock = (
    blockId: string,
    action: SlashInsertAction,
    replaceCurrentIfEmpty: boolean,
  ) => {
    if (action.kind === 'annexe') {
      const idx = doc.blocks.findIndex((b) => b.id === blockId);
      const nextDismissed = (doc.dismissedAnnexes ?? []).filter((id) => id !== action.moduleId);
      const existingBlock = doc.blocks.find(
        (b): b is Extract<CarnetBlock, { type: 'annexe' }> =>
          b.type === 'annexe' && b.moduleId === action.moduleId,
      );
      const annexeToInsert: Extract<CarnetBlock, { type: 'annexe' }> = existingBlock
        ? { ...existingBlock, collapsed: false, pinned: true }
        : buildAnnexeBlock(action.moduleId, { pinned: true });

      const shouldReplace = replaceCurrentIfEmpty && doc.blocks.length > 1;
      const targetAnchorIdx = idx >= 0 ? (shouldReplace ? idx : idx + 1) : doc.blocks.length;
      const beforeAnchor = doc.blocks
        .slice(0, targetAnchorIdx)
        .filter((b) => !(shouldReplace && b.id === blockId) && !(b.type === 'annexe' && b.moduleId === action.moduleId));
      const afterAnchor = doc.blocks
        .slice(targetAnchorIdx)
        .filter((b) => !(shouldReplace && b.id === blockId) && !(b.type === 'annexe' && b.moduleId === action.moduleId));

      onChangeDoc({
        ...doc,
        dismissedAnnexes: nextDismissed,
        blocks: [...beforeAnchor, annexeToInsert, ...afterAnchor],
      });
      setBubbleState(null);
      setInitialCipherOccIndex(null);
      setEditingBlockId(null);
      return;
    }

    const newBlock = buildBlockFromAction(action);
    const idx = doc.blocks.findIndex((b) => b.id === blockId);
    const inheritedAnchor =
      (idx >= 0 ? doc.blocks[idx]?.anchorSegmentIdx : undefined) ??
      doc.blocks[idx + 1]?.anchorSegmentIdx;
    newBlock.anchorSegmentIdx = inheritedAnchor;
    const next = [...doc.blocks];
    const focusAfterInsert = (targetId: string) => {
      setBubbleState(null);
      setInitialCipherOccIndex(null);
      setEditingBlockId(targetId);
    };
    if (action.kind === 'page_break') {
      const targetNext = next[idx + 1];
      const needTrailingMd = !targetNext || targetNext.type !== 'markdown';
      const trailingMd: CarnetBlock | null = needTrailingMd
        ? buildBlockFromAction({ kind: 'markdown', template: '' })
        : null;
      if (trailingMd) trailingMd.anchorSegmentIdx = inheritedAnchor;
      if (idx >= 0) {
        if (replaceCurrentIfEmpty) {
          next.splice(idx, 1, newBlock, ...(trailingMd ? [trailingMd] : []));
        } else {
          next.splice(idx + 1, 0, newBlock, ...(trailingMd ? [trailingMd] : []));
        }
      } else {
        next.push(newBlock, ...(trailingMd ? [trailingMd] : []));
      }
      onChangeDoc({ ...doc, blocks: next });
      const nextFocusId = trailingMd ? trailingMd.id : targetNext?.id;
      if (nextFocusId) focusAfterInsert(nextFocusId);
      return;
    }
    if (idx >= 0) {
      if (replaceCurrentIfEmpty) {
        next[idx] = newBlock;
      } else {
        next.splice(idx + 1, 0, newBlock);
      }
    } else {
      next.push(newBlock);
    }
    onChangeDoc({ ...doc, blocks: next });
    setBubbleState(null);
    setInitialCipherOccIndex(null);
    setEditingBlockId(null);
    if (newBlock.type !== 'markdown' && newBlock.type !== 'annexe') {
      setPopupBlockId(newBlock.id);
    }
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= doc.blocks.length) return;
    const next = [...doc.blocks];
    const [removed] = next.splice(idx, 1);
    next.splice(target, 0, removed);
    onChangeDoc({ ...doc, blocks: next });
  };

  const duplicateBlock = (idx: number) => {
    const src = doc.blocks[idx];
    if (src.type === 'annexe') return;
    const clone = JSON.parse(JSON.stringify(src)) as CarnetBlock;
    clone.id = `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const next = [...doc.blocks];
    next.splice(idx + 1, 0, clone);
    pendingRevealBlockIdRef.current = clone.id;
    onChangeDoc({ ...doc, blocks: next });
    selectSingleFreeBlock(clone.id);
  };

  const forgetBlockInSelection = useCallback((id: string) => {
    setSelectedBlockIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setSelectedBlockId((prev) => (prev === id ? null : prev));
  }, []);

  const removeBlock = useCallback(
    (id: string) => {
      const target = doc.blocks.find((b) => b.id === id);
      if (target?.type === 'annexe') {
        dismissAnnexeModule(target.moduleId);
        forgetBlockInSelection(id);
        return;
      }
      if (doc.blocks.length <= 1) {
        if (target && target.type !== 'markdown') {
          const replacement: CarnetBlock = {
            id: `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: 'markdown',
            stageTag: 'Note',
            content: '',
          };
          onChangeDoc({ ...doc, blocks: [replacement] });
        } else if (target?.type === 'markdown' && target.content) {
          onChangeDoc({
            ...doc,
            blocks: [{ ...target, content: '' }],
          });
        }
        if (editingBlockId === id) setEditingBlockId(null);
        if (popupBlockId === id) setPopupBlockId(null);
        forgetBlockInSelection(id);
        return;
      }
      onChangeDoc({ ...doc, blocks: doc.blocks.filter((b) => b.id !== id) });
      if (editingBlockId === id) setEditingBlockId(null);
      if (popupBlockId === id) setPopupBlockId(null);
      forgetBlockInSelection(id);
    },
    [doc, dismissAnnexeModule, editingBlockId, forgetBlockInSelection, onChangeDoc, popupBlockId],
  );

  const syncMultiDomSelection = useCallback(() => {
    if (viewMode === 'raw' || contextMenuState) {
      setMultiSelState(null);
      setMultiToolbarSubmenu(null);
      return;
    }

    const activeEl = document.activeElement as HTMLElement | null;
    if (activeEl?.closest('.sr-multi-selection-toolbar')) {
      return;
    }

    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      setMultiSelState((prev) => (prev ? null : prev));
      setMultiToolbarSubmenu((prev) => (prev ? null : prev));
      return;
    }

    const range = sel.getRangeAt(0);
    const startEl =
      range.startContainer.nodeType === Node.ELEMENT_NODE
        ? (range.startContainer as HTMLElement)
        : range.startContainer.parentElement;
    const endEl =
      range.endContainer.nodeType === Node.ELEMENT_NODE
        ? (range.endContainer as HTMLElement)
        : range.endContainer.parentElement;

    const isUiControl = (el: HTMLElement | null) =>
      Boolean(
        el &&
          (el.tagName === 'INPUT' ||
            el.tagName === 'TEXTAREA' ||
            el.tagName === 'SELECT' ||
            el.closest(
              'input, textarea, select, [role="menu"], [role="dialog"], .sr-block-edit-toolbar, .sr-multi-selection-toolbar',
            )),
      );
    if (isUiControl(startEl) || isUiControl(endEl)) {
      return;
    }

    const rawTouched: TouchedBlockSlice[] = [];
    for (const block of doc.blocks) {
      const contentEl = blockContentRefs.current[block.id];
      if (!contentEl || !doesRangeOverlapElement(range, contentEl)) continue;
      rawTouched.push(
        extractRenderedBlockSlice(
          contentEl,
          range,
          block.type === 'markdown' ? block.content : '',
          block.id,
          block.type,
        ),
      );
    }

    const nonAnnexeTouched = rawTouched.filter((t) => t.blockType !== 'annexe');
    const touched = nonAnnexeTouched.length > 0 ? nonAnnexeTouched : rawTouched;

    // Les étapes carte rendues dans le flux peuvent aussi être englobées par
    // un surlignage natif. On les sélectionne en bloc (pas de sélection
    // partielle à l'intérieur du texte généré).
    const touchedGenerated = generatedItems
      .filter((item) => {
        const el = generatedRefs.current[item.id];
        return Boolean(el && doesRangeOverlapElement(range, el));
      })
      .map((item) => item.id);

    if (touched.length === 0 && touchedGenerated.length === 0) {
      setMultiSelState((prev) => (prev ? null : prev));
      return;
    }

    // When selecting inside a single actively edited markdown block, let WysiwygMarkdownEditor handle it
    if (
      touched.length === 1 &&
      touchedGenerated.length === 0 &&
      touched[0].blockId === editingBlockId
    ) {
      const onlyBlock = doc.blocks.find((b) => b.id === touched[0].blockId);
      if (onlyBlock?.type === 'markdown') {
        setMultiSelState((prev) => (prev ? null : prev));
        return;
      }
    }

    let rect = range.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      const clientRects = range.getClientRects();
      if (clientRects.length > 0) {
        rect = clientRects[0];
      } else if (touched[0]) {
        const firstEl = blockContentRefs.current[touched[0].blockId];
        if (firstEl) rect = firstEl.getBoundingClientRect();
      } else if (touchedGenerated[0]) {
        const genEl = generatedRefs.current[touchedGenerated[0]];
        if (genEl) rect = genEl.getBoundingClientRect();
      }
    }

    const firstMdSlice = touched.find((t) => t.blockType === 'markdown');
    const firstMdBlock = firstMdSlice
      ? doc.blocks.find((b) => b.id === firstMdSlice.blockId)
      : undefined;
    const formatState =
      firstMdSlice && firstMdBlock?.type === 'markdown'
        ? detectMarkdownSelectionFormatState(
            firstMdBlock.content,
            firstMdSlice.mdStart,
            firstMdSlice.mdEnd,
          )
        : undefined;

    const aligns = touched.map(
      (t) => doc.blocks.find((b) => b.id === t.blockId)?.textAlign || 'left',
    );
    const commonAlign = aligns.every((a) => a === aligns[0]) ? aligns[0] : undefined;

    // Un surlignage natif multi-blocs prend la main sur la sélection par clic,
    // pour éviter de cumuler deux modes et de supprimer/dupliquer autre chose
    // que ce que l'utilisateur voit sélectionné.
    if (touched.length + touchedGenerated.length >= 2) {
      setSelectedBlockIds(new Set());
      setSelectedGeneratedIds(new Set());
      setSelectedBlockId(null);
    }

    setMultiSelState({
      touched,
      generatedIds: touchedGenerated.length > 0 ? touchedGenerated : undefined,
      rect: {
        top: rect?.top ?? 120,
        left: rect?.left ?? 80,
        width: rect?.width ?? 240,
      },
      formatState,
      commonAlign,
    });
  }, [contextMenuState, doc.blocks, editingBlockId, generatedItems, viewMode]);

  useEffect(() => {
    if (viewMode === 'raw') {
      setMultiSelState(null);
      setMultiToolbarSubmenu(null);
      return;
    }
    const onSelChange = () => syncMultiDomSelection();
    const onMouseUp = () => {
      requestAnimationFrame(syncMultiDomSelection);
    };
    document.addEventListener('selectionchange', onSelChange);
    document.addEventListener('mouseup', onMouseUp);
    return () => {
      document.removeEventListener('selectionchange', onSelChange);
      document.removeEventListener('mouseup', onMouseUp);
    };
  }, [syncMultiDomSelection, viewMode]);

  // Restore DOM selection across multi-block markdown after toolbar formatting edits
  useEffect(() => {
    const specs = pendingDomSelectionRestoreRef.current;
    if (!specs || specs.length === 0) return;
    pendingDomSelectionRestoreRef.current = null;

    const raf = requestAnimationFrame(() => {
      const domSpecs = specs
        .map((s) => {
          const contentEl = blockContentRefs.current[s.blockId];
          return contentEl ? { ...s, contentEl } : null;
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      if (domSpecs.length > 0) {
        restoreDomSelectionFromSpecs(domSpecs);
        syncMultiDomSelection();
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [doc.blocks, syncMultiDomSelection]);

  const currentBatchIds = useCallback(() => {
    const freeIds = new Set<string>(selectedBlockIds);
    if (selectedBlockId && selectedBlockIds.size === 0) freeIds.add(selectedBlockId);
    for (const slice of multiSelState?.touched ?? []) freeIds.add(slice.blockId);
    const generatedIds = new Set<string>(selectedGeneratedIds);
    for (const id of multiSelState?.generatedIds ?? []) generatedIds.add(id);
    return { freeIds, generatedIds };
  }, [multiSelState, selectedBlockId, selectedBlockIds, selectedGeneratedIds]);

  const handleMultiDelete = useCallback(() => {
    const { freeIds, generatedIds } = currentBatchIds();
    if (freeIds.size === 0 && generatedIds.size === 0) return;
    const touchedMap = new Map((multiSelState?.touched ?? []).map((t) => [t.blockId, t]));
    // Une sélection par clic supprime les blocs entiers ; un surlignage natif
    // continue de supprimer uniquement la portion sélectionnée.
    const wholeSelection = (multiSelState?.touched.length ?? 0) === 0;
    const nextBlocks: CarnetBlock[] = [];

    for (const block of doc.blocks) {
      if (!freeIds.has(block.id) && !touchedMap.has(block.id)) {
        nextBlocks.push(block);
        continue;
      }
      if (wholeSelection) continue;

      const slice = touchedMap.get(block.id);
      if (!slice) {
        nextBlocks.push(block);
        continue;
      }

      if (block.type === 'annexe') {
        nextBlocks.push(block);
        continue;
      }

      if (block.type !== 'markdown') {
        // Standalone cipher / gilwell / elevation / map / stub block touched -> delete it
        continue;
      }

      if (slice.isWholeBlockSelected) {
        continue;
      }

      const nextContent = deleteMarkdownSliceAndCiphers(
        block.content,
        slice.mdStart,
        slice.mdEnd,
        slice.touchedOccIndices,
      );
      if (nextContent !== null) {
        nextBlocks.push({ ...block, content: nextContent });
      }
    }

    const hasNonAnnexe = nextBlocks.some((b) => b.type !== 'annexe');
    const finalBlocks: CarnetBlock[] = hasNonAnnexe
      ? nextBlocks
      : [
          {
            id: `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: 'markdown',
            stageTag: 'Note',
            content: '',
          },
          ...nextBlocks,
        ];

    onChangeDoc({ ...doc, blocks: finalBlocks });
    for (const generatedId of generatedIds) {
      generatedById.get(generatedId)?.onDelete?.();
    }
    window.getSelection()?.removeAllRanges();
    setMultiSelState(null);
    setMultiToolbarSubmenu(null);
    setBubbleState(null);
    clearBlockSelection();
    setEditingBlockId(null);
    setPopupBlockId(null);
  }, [clearBlockSelection, currentBatchIds, doc, generatedById, multiSelState, onChangeDoc]);

  const handleDuplicateSelected = useCallback(() => {
    const { freeIds, generatedIds } = currentBatchIds();
    if (freeIds.size === 0 && generatedIds.size === 0) return;

    const timestamp = Date.now();
    let cloneIndex = 0;
    const clones: CarnetBlock[] = [];
    const next = doc.blocks.flatMap((block) => {
      if (!freeIds.has(block.id) || block.type === 'annexe') return [block];
      const clone = JSON.parse(JSON.stringify(block)) as CarnetBlock;
      clone.id = `blk_${timestamp}_${cloneIndex}_${Math.random().toString(36).slice(2, 6)}`;
      cloneIndex += 1;
      clones.push(clone);
      return [block, clone];
    });

    if (clones.length > 0) {
      pendingRevealBlockIdRef.current = clones[clones.length - 1].id;
      setSelectedBlockIds(new Set(clones.map((clone) => clone.id)));
      setSelectedBlockId(clones[clones.length - 1].id);
      setSelectionAnchorKey(`free:${clones[clones.length - 1].id}`);
    }
    for (const generatedId of generatedIds) {
      generatedById.get(generatedId)?.onDuplicate?.();
    }
    setSelectedGeneratedIds(new Set());
    setMultiSelState(null);
    if (clones.length > 0) onChangeDoc({ ...doc, blocks: next });
  }, [currentBatchIds, doc, generatedById, onChangeDoc]);

  /** Déplace un groupe de blocs libres d'un cran dans le flux unifié. */
  const moveBlocksWithinStream = useCallback(
    (ids: Set<string>, dir: -1 | 1) => {
      if (ids.size === 0) return;
      const selectedEntries = orderedEntries.filter(
        (entry) => entry.kind === 'free' && ids.has(entry.block.id),
      );
      if (selectedEntries.length === 0) return;

      const boundaryEntry = dir === -1
        ? orderedEntries[orderedEntries.findIndex((entry) => entry === selectedEntries[0]) - 1]
        : orderedEntries[orderedEntries.findIndex((entry) => entry === selectedEntries[selectedEntries.length - 1]) + 1];

      if (boundaryEntry?.kind === 'generated') {
        const generatedIndex = generatedAnchors.findIndex(
          (generated) => generated.id === boundaryEntry.generated.id,
        );
        const anchor = dir === -1
          ? anchorBeforeGenerated(generatedAnchors, generatedIndex)
          : anchorAfterGenerated({
              id: boundaryEntry.generated.id,
              segmentIndices: boundaryEntry.generated.segmentIndices,
            });
        onChangeDoc({
          ...doc,
          blocks: doc.blocks.map((block) =>
            ids.has(block.id) ? { ...block, anchorSegmentIdx: anchor } : block,
          ),
        });
        return;
      }

      const next = [...doc.blocks];
      const selectedIndices = next
        .map((block, index) => (ids.has(block.id) ? index : -1))
        .filter((index) => index >= 0);
      if (selectedIndices.length === 0) return;

      if (dir === -1) {
        for (const index of selectedIndices) {
          if (index <= 0) continue;
          const prev = next[index - 1];
          if (ids.has(prev.id)) continue;
          [next[index - 1], next[index]] = [next[index], next[index - 1]];
        }
      } else {
        for (const index of [...selectedIndices].reverse()) {
          if (index >= next.length - 1) continue;
          const after = next[index + 1];
          if (ids.has(after.id)) continue;
          [next[index], next[index + 1]] = [next[index + 1], next[index]];
        }
      }
      onChangeDoc({ ...doc, blocks: next });
    },
    [doc, generatedAnchors, onChangeDoc, orderedEntries],
  );

  const handleMoveSelected = useCallback(
    (dir: -1 | 1) => {
      const { freeIds, generatedIds } = currentBatchIds();
      if (freeIds.size > 0) moveBlocksWithinStream(freeIds, dir);
      // Les étapes générées suivent l'ordre de la carte : on ne les réordonne
      // pas ici, mais on peut les masquer / changer leur code.
      if (generatedIds.size > 0) {
        // no-op volontaire : l'itinéraire reste la source de vérité.
      }
    },
    [currentBatchIds, moveBlocksWithinStream],
  );

  const handleMultiTransformType = useCallback(
    (type: TextTypeTransform) => {
      if (!multiSelState && selectedBlockIds.size === 0) return;
      const touchedMap = new Map((multiSelState?.touched ?? []).map((t) => [t.blockId, t]));
      const targetIds = new Set([...touchedMap.keys(), ...selectedBlockIds]);
      const restoreSpecs: Array<{
        blockId: string;
        markdown: string;
        mdStart: number;
        mdEnd: number;
        touchedOccIndices: number[];
      }> = [];

      const nextBlocks = doc.blocks.map((block) => {
        if (!targetIds.has(block.id) || block.type !== 'markdown') return block;
        const slice = touchedMap.get(block.id);
        const mdStart = slice?.mdStart ?? 0;
        const mdEnd = slice?.mdEnd ?? block.content.length;
        const res = applyMarkdownBlockTypeTransform(
          block.content,
          mdStart,
          mdEnd,
          type,
        );
        if (slice) {
          restoreSpecs.push({
            blockId: block.id,
            markdown: res.nextContent,
            mdStart: res.nextMdStart,
            mdEnd: res.nextMdEnd,
            touchedOccIndices: slice.touchedOccIndices,
          });
        }
        return { ...block, content: res.nextContent };
      });

      if (restoreSpecs.length > 0) pendingDomSelectionRestoreRef.current = restoreSpecs;
      onChangeDoc({ ...doc, blocks: nextBlocks });
    },
    [doc, multiSelState, onChangeDoc, selectedBlockIds],
  );

  const handleMultiInlineFormat = useCallback(
    (action: InlineFormatAction) => {
      if (!multiSelState && selectedBlockIds.size === 0) return;
      const touchedMap = new Map((multiSelState?.touched ?? []).map((t) => [t.blockId, t]));
      const targetIds = new Set([...touchedMap.keys(), ...selectedBlockIds]);
      const restoreSpecs: Array<{
        blockId: string;
        markdown: string;
        mdStart: number;
        mdEnd: number;
        touchedOccIndices: number[];
      }> = [];

      const nextBlocks = doc.blocks.map((block) => {
        if (!targetIds.has(block.id) || block.type !== 'markdown') return block;
        const slice = touchedMap.get(block.id);
        const mdStart = slice?.mdStart ?? 0;
        const mdEnd = slice?.mdEnd ?? block.content.length;
        const res = applyMarkdownInlineFormatToSlice(
          block.content,
          mdStart,
          mdEnd,
          slice?.touchedOccIndices ?? [],
          action,
        );
        if (slice) {
          restoreSpecs.push({
            blockId: block.id,
            markdown: res.nextContent,
            mdStart: res.nextMdStart,
            mdEnd: res.nextMdEnd,
            touchedOccIndices: slice.touchedOccIndices,
          });
        }
        return { ...block, content: res.nextContent };
      });

      if (restoreSpecs.length > 0) pendingDomSelectionRestoreRef.current = restoreSpecs;
      onChangeDoc({ ...doc, blocks: nextBlocks });
    },
    [doc, multiSelState, onChangeDoc, selectedBlockIds],
  );

  const handleMultiWrapCipher = useCallback(
    (moduleId: ImplementedModuleId) => {
      if (!multiSelState || multiSelState.touched.length === 0) return;
      const touchedMap = new Map(multiSelState.touched.map((t) => [t.blockId, t]));
      const restoreSpecs: Array<{
        blockId: string;
        markdown: string;
        mdStart: number;
        mdEnd: number;
        touchedOccIndices: number[];
      }> = [];

      const nextBlocks = doc.blocks.map((block) => {
        const slice = touchedMap.get(block.id);
        if (!slice) return block;
        if (block.type === 'cipher') {
          return {
            ...block,
            moduleId,
            vigenereKey: moduleId === 'vigenere' ? 'MOUSTACHE' : undefined,
            caesarOffset: undefined,
          };
        }
        if (block.type === 'markdown') {
          const res = wrapMarkdownSliceWithCipher(
            block.content,
            slice.mdStart,
            slice.mdEnd,
            slice.touchedOccIndices,
            moduleId,
          );
          restoreSpecs.push({
            blockId: block.id,
            markdown: res.nextContent,
            mdStart: res.nextMdStart,
            mdEnd: res.nextMdEnd,
            touchedOccIndices: res.nextOccIndices,
          });
          return { ...block, content: res.nextContent };
        }
        return block;
      });

      pendingDomSelectionRestoreRef.current = restoreSpecs;
      setMultiToolbarSubmenu(null);
      onChangeDoc({ ...doc, blocks: nextBlocks });
    },
    [doc, multiSelState, onChangeDoc],
  );

  const handleBatchChangeCipher = useCallback(
    (moduleId: ImplementedModuleId) => {
      const { freeIds, generatedIds } = currentBatchIds();
      const hasNativeTextSelection = Boolean(multiSelState && multiSelState.touched.length >= 2);
      if (hasNativeTextSelection) {
        handleMultiWrapCipher(moduleId);
      } else if (freeIds.size > 0) {
        const nextBlocks = doc.blocks.map((block) => {
          if (!freeIds.has(block.id)) return block;
          if (block.type === 'cipher') {
            return {
              ...block,
              moduleId,
              vigenereKey: moduleId === 'vigenere' ? 'MOUSTACHE' : undefined,
              caesarOffset: undefined,
            };
          }
          if (block.type === 'markdown') {
            const occurrences = parseMarkdownCipherOccurrences(block.content);
            if (occurrences.length === 1) {
              return {
                ...block,
                content: updateMarkdownCipherOccurrence(block.content, occurrences[0].index, () => ({
                  moduleId,
                })),
              };
            }
            const stripped = block.content.trim();
            return {
              ...block,
              content: `[${moduleId}]${stripped || 'CAP AU NORD'}[/${moduleId}]`,
            };
          }
          return block;
        });
        onChangeDoc({ ...doc, blocks: nextBlocks });
      }
      for (const generatedId of generatedIds) {
        generatedById.get(generatedId)?.onChangeCipher?.(moduleId);
      }
      setMultiToolbarSubmenu(null);
    },
    [currentBatchIds, doc, generatedById, handleMultiWrapCipher, multiSelState, onChangeDoc],
  );

  const handleMultiChangeAlign = useCallback(
    (align: 'left' | 'center' | 'right') => {
      const { freeIds } = currentBatchIds();
      if (freeIds.size === 0) return;
      onChangeDoc({
        ...doc,
        blocks: doc.blocks.map((b) => (freeIds.has(b.id) ? { ...b, textAlign: align } : b)),
      });
      setMultiSelState((prev) => (prev ? { ...prev, commonAlign: align } : prev));
    },
    [currentBatchIds, doc, onChangeDoc],
  );

  const handleMultiApplyColor = useCallback(
    (color: string) => {
      const { freeIds } = currentBatchIds();
      if (freeIds.size === 0) return;
      onChangeDoc({
        ...doc,
        blocks: doc.blocks.map((b) =>
          freeIds.has(b.id) ? { ...b, textColor: color || undefined } : b,
        ),
      });
      setMultiToolbarSubmenu(null);
    },
    [currentBatchIds, doc, onChangeDoc],
  );

  // Suppr (Delete) / Backspace handles multi-block selections, partial block/cipher selections, or selected block
  useEffect(() => {
    const onDeleteKey = (e: KeyboardEvent) => {
      if (viewMode === 'raw' || contextMenuState) return;
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;

      const active = document.activeElement as HTMLElement | null;
      const target = e.target as HTMLElement | null;
      const isInputOrDialog = (el: HTMLElement | null) =>
        Boolean(
          el &&
            (el.tagName === 'INPUT' ||
              el.tagName === 'TEXTAREA' ||
              el.tagName === 'SELECT' ||
              el.closest('[role="dialog"], [role="menu"]')),
        );
      if (isInputOrDialog(active) || isInputOrDialog(target)) {
        return;
      }

      const inEditable = Boolean(
        active?.isContentEditable ||
          target?.isContentEditable ||
          active?.closest('[contenteditable="true"]') ||
          target?.closest('[contenteditable="true"]'),
      );

      // 1. Multi-block selection OR non-editing partial selection (including half-selected cipher)
      if (
        (multiSelState &&
          (multiSelState.touched.length > 0 || (multiSelState.generatedIds?.length ?? 0) > 0) &&
          ((multiSelState.touched.length + (multiSelState.generatedIds?.length ?? 0)) >= 2 ||
            !inEditable)) ||
        (selectedCount > 0 && !inEditable)
      ) {
        e.preventDefault();
        e.stopPropagation();
        handleMultiDelete();
        return;
      }

      // 2. Fallback: single focused non-editing block deletion on Delete key
      if (e.key === 'Delete' && selectedBlockId && !inEditable) {
        e.preventDefault();
        removeBlock(selectedBlockId);
      }
    };
    window.addEventListener('keydown', onDeleteKey, true);
    return () => window.removeEventListener('keydown', onDeleteKey, true);
  }, [
    contextMenuState,
    handleMultiDelete,
    multiSelState,
    removeBlock,
    selectedBlockId,
    selectedCount,
    viewMode,
  ]);

  // Ctrl+A / Cmd+A sélectionne tous les blocs du flux unifié (libres + carte).
  // Dans un champ d'édition, le comportement natif de sélection du texte est
  // conservé.
  useEffect(() => {
    const onSelectAll = (e: KeyboardEvent) => {
      if (viewMode === 'raw') return;
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.key.toLowerCase() !== 'a') return;
      if (contextMenuState || popupBlockId || exportTarget || annexeOpen) return;

      const target = e.target as HTMLElement | null;
      const active = document.activeElement as HTMLElement | null;
      const inTextControl = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable ||
            target.closest('[contenteditable="true"]') ||
            active?.isContentEditable ||
            active?.closest('[contenteditable="true"]')),
      );
      if (inTextControl) return;
      if (target?.closest('[role="dialog"], [role="menu"], .sr-multi-selection-toolbar')) return;

      e.preventDefault();
      setSelectedBlockIds(new Set(doc.blocks.map((block) => block.id)));
      setSelectedGeneratedIds(new Set(generatedItems.map((item) => item.id)));
      const first = orderedEntries[0];
      if (first) {
        setSelectionAnchorKey(
          first.kind === 'free' ? `free:${first.block.id}` : `generated:${first.generated.id}`,
        );
      }
      setSelectedBlockId(null);
      window.getSelection()?.removeAllRanges();
      setMultiSelState(null);
    };
    window.addEventListener('keydown', onSelectAll);
    return () => window.removeEventListener('keydown', onSelectAll);
  }, [
    annexeOpen,
    contextMenuState,
    doc.blocks,
    exportTarget,
    generatedItems,
    orderedEntries,
    popupBlockId,
    viewMode,
  ]);

  // Escape deselects active block (blue outline), exits active edit, and clears multi-selection
  useEffect(() => {
    const onEscapeKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (contextMenuState || popupBlockId || docColorPopoverOpen || exportTarget || annexeOpen) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target?.closest('[role="dialog"], [role="menu"], .sr-slash-menu, .sr-inline-cipher-popover')
      ) {
        return;
      }
      if (editingBlockId || selectedBlockId || selectedCount > 0 || multiSelState) {
        e.preventDefault();
        setEditingBlockId(null);
        setMultiToolbarSubmenu(null);
        clearBlockSelection();
        if (multiSelState) {
          setMultiSelState(null);
          window.getSelection()?.removeAllRanges();
        }
        const active = document.activeElement as HTMLElement | null;
        if (active?.closest('[data-block-id]')) {
          active.blur();
        }
      }
    };
    window.addEventListener('keydown', onEscapeKey);
    return () => window.removeEventListener('keydown', onEscapeKey);
  }, [
    annexeOpen,
    clearBlockSelection,
    contextMenuState,
    docColorPopoverOpen,
    editingBlockId,
    exportTarget,
    multiSelState,
    popupBlockId,
    selectedBlockId,
    selectedCount,
  ]);

  // Global Ctrl+Z / Ctrl+Y (Cmd+Z / Cmd+Shift+Z) for document & annexe parameters
  // Works even when focus is on sliders, buttons, annexes, popovers, or [data-doc-undoable="true"] inputs
  useEffect(() => {
    if (!onUndo && !onRedo) return;
    const onUndoRedoKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;

      const target = e.target as HTMLElement | null;
      const isTextControl = Boolean(
        target &&
          (target.isContentEditable ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            (target.tagName === 'INPUT' &&
              !['range', 'color', 'checkbox', 'radio', 'button', 'submit'].includes(
                (target as HTMLInputElement).type,
              ))),
      );
      if (isTextControl && !target?.closest('[data-doc-undoable="true"]')) {
        return;
      }

      if (key === 'z' && !e.shiftKey && onUndo) {
        e.preventDefault();
        onUndo();
      } else if ((key === 'y' || (key === 'z' && e.shiftKey)) && onRedo) {
        e.preventDefault();
        onRedo();
      }
    };
    window.addEventListener('keydown', onUndoRedoKey);
    return () => window.removeEventListener('keydown', onUndoRedoKey);
  }, [onUndo, onRedo]);

  const handleDropReorder = (sourceIds: string[], targetId: string) => {
    const ids = new Set(sourceIds.filter(Boolean));
    if (ids.size === 0 || ids.has(targetId)) return;
    const target = doc.blocks.find((b) => b.id === targetId);
    if (!target) return;

    const moving = doc.blocks.filter((b) => ids.has(b.id));
    if (moving.length === 0) return;
    const rest = doc.blocks.filter((b) => !ids.has(b.id));
    const targetIdx = rest.findIndex((b) => b.id === targetId);
    if (targetIdx < 0) return;

    // Le groupe reprend l'ancre de la cible, puis se place juste après elle.
    const anchored = moving.map((block) => ({
      ...block,
      anchorSegmentIdx: target.anchorSegmentIdx,
    }));
    rest.splice(targetIdx + 1, 0, ...anchored);
    onChangeDoc({ ...doc, blocks: rest });
  };

  /** Dépose un ou plusieurs blocs libres juste après une étape carte. */
  const handleDropOnGenerated = (generatedId: string) => {
    const item = generatedById.get(generatedId);
    const group = dragGroupRef.current.length > 0
      ? dragGroupRef.current
      : dragBlockId
        ? [dragBlockId]
        : [];
    const ids = new Set(group);
    if (ids.size === 0) return;

    const moving = doc.blocks.filter((b) => ids.has(b.id));
    if (moving.length === 0) return;
    const rest = doc.blocks.filter((b) => !ids.has(b.id));

    const anchor = item
      ? anchorAfterGenerated({ id: item.id, segmentIndices: item.segmentIndices })
      : null;
    const slot = resolveAnchorSlot(anchor, generatedAnchors);
    const anchored = moving.map((block) => ({ ...block, anchorSegmentIdx: anchor }));

    // Insertion avant le premier bloc déjà ancré sur le même emplacement,
    // pour que le dépôt « après cette étape » soit réellement le premier.
    const insertAt = rest.findIndex(
      (block) => resolveAnchorSlot(block.anchorSegmentIdx, generatedAnchors) === slot,
    );
    if (insertAt >= 0) rest.splice(insertAt, 0, ...anchored);
    else rest.push(...anchored);
    onChangeDoc({ ...doc, blocks: rest });
  };

  const focusInsertedCodeBlock = (block: CarnetBlock) => {
    pendingRevealBlockIdRef.current = block.id;
    setBubbleState(null);
    setPopupBlockId(null);
    selectSingleFreeBlock(block.id);
    setInitialCaretFromEnd(null);
    if (block.type === 'markdown') {
      const startsWithCipher = block.content.trim().startsWith('[');
      setInitialCipherOccIndex(startsWithCipher ? 0 : null);
      setInitialCaretEdge('end');
      setEditingBlockId(block.id);
    } else {
      setInitialCipherOccIndex(null);
      setEditingBlockId(null);
    }
  };

  const insertCodeBlockAt = (index: number, moduleId: ImplementedModuleId, sampleClear?: string) => {
    ensureModuleInstalled(moduleId);
    const newBlock = buildBlockFromAction({
      kind: 'cipher',
      moduleId,
      clearText: sampleClear ?? '',
    });
    const safeIndex = Math.max(0, Math.min(index, doc.blocks.length));
    newBlock.anchorSegmentIdx =
      doc.blocks[safeIndex]?.anchorSegmentIdx ??
      doc.blocks[safeIndex - 1]?.anchorSegmentIdx;
    const next = [...doc.blocks];
    next.splice(safeIndex, 0, newBlock);
    onChangeDoc({ ...doc, blocks: next });
    focusInsertedCodeBlock(newBlock);
  };

  const applyCodeToTextBlock = (
    block: CarnetBlock & { type: 'markdown' },
    moduleId: ImplementedModuleId,
    sampleClear?: string,
    blockIndex?: number,
    occurrenceHint?: number,
  ) => {
    ensureModuleInstalled(moduleId);
    const occurrences = parseMarkdownCipherOccurrences(block.content);

    // Un bloc déjà chiffré : on ajoute le code à la chaîne de l'occurrence
    // survolée (ou de la première occurrence), comme « + Chaîner un code ».
    if (occurrences.length > 0) {
      const occurrenceIndex =
        occurrenceHint !== undefined && occurrences[occurrenceHint]
          ? occurrenceHint
          : 0;
      const occurrence = occurrences[occurrenceIndex];
      const currentStack = getOccurrenceStack(occurrence);
      const inserted = insertCipherIntoStack(currentStack, moduleId);
      if (inserted.ok) {
        const nextContent = applyOccurrenceStackUpdate(
          block.content,
          occurrenceIndex,
          inserted.steps,
        );
        onChangeDoc({
          ...doc,
          blocks: doc.blocks.map((b) =>
            b.id === block.id ? { ...b, content: nextContent } : b,
          ),
        });
        selectSingleFreeBlock(block.id);
        pendingRevealBlockIdRef.current = block.id;
        return;
      }
      // Chaîne incompatible (ex. deux codes graphiques) : on insère un bloc
      // distinct plutôt que d'imbriquer un code dans un autre.
      insertCodeBlockAt((blockIndex ?? doc.blocks.length - 1) + 1, moduleId, sampleClear);
      return;
    }

    const clearText = block.content.trim() ? block.content : (sampleClear ?? '');
    const nextContent = `[${moduleId}]${clearText}[/${moduleId}]`;
    onChangeDoc({
      ...doc,
      blocks: doc.blocks.map((b) => (b.id === block.id ? { ...b, content: nextContent } : b)),
    });
    selectSingleFreeBlock(block.id);
    pendingRevealBlockIdRef.current = block.id;
    setEditingBlockId(block.id);
    setInitialCipherOccIndex(0);
    setInitialCaretEdge('end');
  };

  const applyCodeToCipherBlock = (
    block: CarnetBlock & { type: 'cipher' },
    moduleId: ImplementedModuleId,
    sampleClear?: string,
    blockIndex?: number,
  ) => {
    ensureModuleInstalled(moduleId);
    const seedStack = block.cipherStack && block.cipherStack.length >= 2
      ? normalizeCipherStackOrdering(block.cipherStack)
      : [
          {
            moduleId: block.moduleId,
            options: buildCipherBlockEncodeOpts(
              block,
              block.isSolutionOverride || externalViewMode === 'solution' ? 'solution' : 'participant',
            ),
          },
        ];
    const inserted = insertCipherIntoStack(seedStack, moduleId);
    if (!inserted.ok) {
      insertCodeBlockAt((blockIndex ?? doc.blocks.length - 1) + 1, moduleId, sampleClear);
      return;
    }
    const lastStep = inserted.steps[inserted.steps.length - 1];
    onChangeDoc({
      ...doc,
      blocks: doc.blocks.map((b) =>
        b.id === block.id && b.type === 'cipher'
          ? {
              ...b,
              moduleId: lastStep.moduleId,
              cipherStack: inserted.steps.length >= 2 ? inserted.steps : undefined,
            }
          : b,
      ),
    });
    selectSingleFreeBlock(block.id);
    pendingRevealBlockIdRef.current = block.id;
  };

  const resolveCodeDropTarget = (
    e: React.DragEvent<HTMLElement>,
    block: CarnetBlock,
    blockIndex: number,
  ): { kind: 'insert'; index: number; position: 'before' | 'after' } | { kind: 'apply'; blockId: string } => {
    const rect = e.currentTarget.getBoundingClientRect();
    const offsetY = e.clientY - rect.top;
    const edge = Math.min(28, Math.max(12, rect.height * 0.28));
    if (offsetY < edge) {
      return { kind: 'insert', index: blockIndex, position: 'before' };
    }
    if (offsetY > rect.height - edge) {
      return { kind: 'insert', index: blockIndex + 1, position: 'after' };
    }
    if (block.type === 'markdown' || block.type === 'cipher') {
      return { kind: 'apply', blockId: block.id };
    }
    return {
      kind: 'insert',
      index: offsetY > rect.height / 2 ? blockIndex + 1 : blockIndex,
      position: offsetY > rect.height / 2 ? 'after' : 'before',
    };
  };

  const resolveBlockBoundaryIndex = (clientY: number, container: HTMLElement): number => {
    const nodes = Array.from(
      container.querySelectorAll<HTMLElement>(':scope > [data-block-id]'),
    );
    for (let i = 0; i < nodes.length; i++) {
      const rect = nodes[i].getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) return i;
    }
    return nodes.length;
  };

  const handleExternalCodeDragOver = (
    e: React.DragEvent<HTMLElement>,
    block: CarnetBlock,
    blockIndex: number,
  ): boolean => {
    if (!isCodeDrag(e.dataTransfer)) return false;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
    setCodeDropTarget(resolveCodeDropTarget(e, block, blockIndex));
    return true;
  };

  const handleExternalCodeDrop = (
    e: React.DragEvent<HTMLElement>,
    block: CarnetBlock,
    blockIndex: number,
  ): boolean => {
    if (!isCodeDrag(e.dataTransfer)) return false;
    e.preventDefault();
    e.stopPropagation();
    const payload = readDraggedCode(e.dataTransfer);
    setCodeDropTarget(null);
    if (!payload) return true;
    const target = resolveCodeDropTarget(e, block, blockIndex);
    if (target.kind === 'apply' && block.type === 'markdown') {
      const occHost = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)
        ?.closest<HTMLElement>('[data-cipher-occ]');
      const occurrenceHint = occHost
        ? Number(occHost.getAttribute('data-cipher-occ'))
        : undefined;
      applyCodeToTextBlock(
        block,
        payload.moduleId,
        payload.sampleClear,
        blockIndex,
        Number.isFinite(occurrenceHint) ? occurrenceHint : undefined,
      );
    } else if (target.kind === 'apply' && block.type === 'cipher') {
      applyCodeToCipherBlock(block, payload.moduleId, payload.sampleClear, blockIndex);
    } else if (target.kind === 'insert') {
      insertCodeBlockAt(target.index, payload.moduleId, payload.sampleClear);
    }
    return true;
  };

  const editingStartedAtRef = useRef<number>(0);

  useEffect(() => {
    if (editingBlockId) {
      editingStartedAtRef.current = Date.now();
    }
  }, [editingBlockId]);

  useEffect(() => {
    if (!editingBlockId) return;
    const editingBlock = doc.blocks.find((b) => b.id === editingBlockId);
    if (!editingBlock || editingBlock.type !== 'markdown') return;
    const onOutside = (e: MouseEvent) => {
      if (e.detail >= 2 && Date.now() - editingStartedAtRef.current < 450) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          '[role="menu"], [role="listbox"], .sr-tag-suggest-menu, .sr-inline-cipher-popover, .sr-undo-redo-btn, .sr-add-block-btn, .sr-multi-selection-toolbar',
        )
      ) {
        return;
      }
      if (markdownEditWrapRef.current && !markdownEditWrapRef.current.contains(target as Node)) {
        setBubbleState((curr) => (curr?.blockId === editingBlockId ? null : curr));
        setInitialCipherOccIndex(null);
        setEditingBlockId((curr) => (curr === editingBlockId ? null : curr));
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [editingBlockId, doc.blocks]);

  const handleMarkdownInlineFormat = (blockId: string, action: InlineFormatAction) => {
    wysiwygRefs.current[blockId]?.applyInlineFormat(action);
  };

  const handleMarkdownWrapCipher = (blockId: string, moduleId: ImplementedModuleId) => {
    wysiwygRefs.current[blockId]?.wrapSelectionCipher(moduleId);
  };

  const handleMarkdownUnwrapCipher = (blockId: string) => {
    wysiwygRefs.current[blockId]?.unwrapSelectionCipher();
  };

  const handleMarkdownToggleCipherSolution = (blockId: string) => {
    wysiwygRefs.current[blockId]?.toggleSelectionCipherSolution();
  };

  const handleMarkdownTransformType = (blockId: string, type: TextTypeTransform) => {
    wysiwygRefs.current[blockId]?.applyBlockType(type);
  };

  const handleExportMarkdown = () => {
    const mdParts = [
      `# ${doc.title}`,
      ...doc.blocks.map((b) => {
        if (b.type === 'markdown') return b.content;
        if (b.type === 'cipher') {
          const attr =
            b.moduleId === 'vigenere'
              ? ` key="${b.vigenereKey || 'MOUSTACHE'}"`
              : '';
          return `### ${b.title}\n\n\`\`\`${b.moduleId}${attr}\n${b.clearText}\n\`\`\``;
        }
        if (b.type === 'gilwell') {
          return `### ${b.title}\n\n${b.steps
            .map((s, i) => `- Tronçon ${i + 1} (${s.label}) : ${s.azimuth}° · ${s.distanceM} m — ${s.text}`)
            .join('\n')}`;
        }
        if (b.type === 'elevation') {
          return `### ${b.title}\n\n${b.points
            .map((p) => `- ${p.distance_m} m : ${p.elevation_m} m`)
            .join('\n')}`;
        }
        if (b.type === 'map_overview') {
          return `### ${b.title}\n\n${b.zoneNote} (${b.emergencyContacts.join(' · ')})`;
        }
        if (b.type === 'annexe') {
          const def = getModuleAnnexeDefinition(
            b.moduleId,
            detectedModuleOptions[b.moduleId],
            b,
            docColorPrefs,
          );
          return `### Annexe · ${def?.title || MODULE_INFO_MAP[b.moduleId]?.label || b.moduleId}\n\n${def?.subtitle || ''}`;
        }
        if (b.type === 'page_break') {
          return '---';
        }
        if (b.type === 'map_general') {
          return `### ${b.title || 'Carte générale'}`;
        }
        if (b.type === 'map_print_zone') {
          return `### ${b.title || 'Zone d’impression'}`;
        }
        return `### [À implémenter] ${b.title}\n\nEntrée test : \`${b.sampleInput}\``;
      }),
    ];
    const blob = new Blob([mdParts.join('\n\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'carnet-scoutraider.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const activeContextBlock = useMemo(
    () =>
      contextMenuState?.kind === 'block'
        ? doc.blocks.find((b) => b.id === contextMenuState.blockId) ?? null
        : null,
    [contextMenuState, doc.blocks],
  );
  const activeContextIdx = useMemo(
    () => (activeContextBlock ? doc.blocks.findIndex((b) => b.id === activeContextBlock.id) : -1),
    [activeContextBlock, doc.blocks],
  );

  const activeMdOccurrence = useMemo(() => {
    if (contextMenuState?.kind !== 'md-cipher') return null;
    const blk = doc.blocks.find((b) => b.id === contextMenuState.blockId);
    if (!blk || blk.type !== 'markdown') return null;
    const occ = parseMarkdownCipherOccurrences(blk.content)[contextMenuState.occIndex];
    if (!occ) return null;
    return { block: blk, occ };
  }, [contextMenuState, doc.blocks]);

  const buildContextProps = (block: CarnetBlock, idx: number) => {
    const mdOccs = block.type === 'markdown' ? parseMarkdownCipherOccurrences(block.content) : [];
    const singleMdOcc =
      block.type === 'markdown' &&
      mdOccs.length === 1 &&
      !block.content
        .slice(0, mdOccs[0].start)
        .replace(/[*_`~>#\s]|<\/?u>/gi, '') &&
      !block.content
        .slice(mdOccs[0].end)
        .replace(/[*_`~>#\s]|<\/?u>/gi, '')
        ? mdOccs[0]
        : null;

    const labelMap: Record<CarnetBlock['type'], string> = {
      markdown: singleMdOcc
        ? MODULE_INFO_MAP[singleMdOcc.moduleId]?.label || singleMdOcc.tag
        : 'Texte / Markdown',
      cipher: MODULE_INFO_MAP[block.type === 'cipher' ? block.moduleId : '']?.label || 'Chiffrement',
      gilwell: 'Croquis Gilwell',
      elevation: 'Profil altimétrique',
      map_overview: 'Cartouche carte',
      map_general: 'Carte générale',
      map_print_zone: 'Zone d’impression',
      planned_stub: 'Gabarit Scout',
      annexe: `Annexe · ${MODULE_INFO_MAP[block.type === 'annexe' ? block.moduleId : '']?.label || 'Code'}`,
      page_break: 'Saut de page',
    };

    const moduleId =
      block.type === 'cipher'
        ? block.moduleId
        : singleMdOcc
          ? singleMdOcc.moduleId
          : block.type === 'gilwell'
            ? 'gilwell'
            : block.type === 'elevation'
              ? 'profil_altimetrique'
              : block.type === 'map_overview'
                ? 'apercu_carte'
                : undefined;

    const extraActions: SrContextMenuAction[] = [];
    if (block.type === 'planned_stub') {
      extraActions.push({
        id: 'open_catalog',
        label: 'Ouvrir Scaffold TS',
        icon: <BookOpen size={14} />,
        onClick: () => onOpenCatalogEntry(block.catalogId),
      });
    }
    if (block.type === 'map_general') {
      const routeVisible = block.mapPersist?.showRoute !== false;
      extraActions.push({
        id: 'toggle_general_map_route',
        label: routeVisible ? 'Masquer l’itinéraire' : 'Afficher l’itinéraire',
        icon: <MapIcon size={14} />,
        onClick: () =>
          updateBlock(block.id, {
            ...block,
            mapPersist: { ...(block.mapPersist || {}), showRoute: !routeVisible },
          }),
      });
    }

    const blockExportTarget = ((): CodeExportTarget | null => {
      if (block.type === 'gilwell') {
        return {
          kind: 'svg',
          title: block.title || 'Croquis Gilwell',
          filenameBase: `gilwell-${block.id}`,
          svg: renderGilwellSvgPreview(
            block.steps,
            block.readingDirection,
            buildGilwellPreviewOptions(block, resolvedTheme === 'dark'),
          ),
        };
      }
      if (block.type === 'elevation') {
        const { svg } = renderElevationPreview(block.points, 640, 160);
        return {
          kind: 'svg',
          title: block.title || 'Profil altimétrique',
          filenameBase: `profil-${block.id}`,
          svg,
        };
      }
      if (block.type === 'map_overview') {
        return {
          kind: 'svg',
          title: block.title || 'Cartouche synoptique',
          filenameBase: `cartouche-${block.id}`,
          svg: renderCartoucheExportSvg(block),
        };
      }
      if (block.type === 'annexe') {
        const def = getModuleAnnexeDefinition(
          block.moduleId,
          detectedModuleOptions[block.moduleId],
          {
            accentColor: block.accentColor,
            helpLevel: block.helpLevel,
            showDigits: block.showDigits,
            showLetterTable: block.showLetterTable,
            showExplanation: block.showExplanation,
            dotRadius: block.dotRadius,
            skeletonWidth: block.skeletonWidth,
            skeletonOpacity: block.skeletonOpacity,
            strokeWidth: block.strokeWidth,
            customLabels: block.customLabels,
            customColors: block.customColors,
          },
          docColorPrefs,
        );
        if (def) {
          return {
            kind: 'svg',
            title: def.title || `Annexe ${block.moduleId}`,
            filenameBase: `annexe-${block.moduleId}`,
            svg: renderAnnexeExportSvg(
              def,
              block.accentColor ?? docColorPrefs.accentColor,
            ),
          };
        }
        return null;
      }
      if (block.type === 'planned_stub') {
        return {
          kind: 'svg',
          title: block.title || 'Gabarit préparatoire',
          filenameBase: `gabarit-${block.id}`,
          svg: renderPlannedStubExportSvg(block),
        };
      }
      if (block.type === 'cipher') {
        const label = MODULE_INFO_MAP[block.moduleId]?.label || block.moduleId;
        if (block.clearText.trim()) {
          return {
            kind: 'cipher',
            title: label,
            filenameBase: `${block.moduleId}-${block.id}`,
            moduleId: block.moduleId,
            complementModuleId: block.complementModuleId || undefined,
            clearText: block.clearText,
            encodeOpts: buildCipherBlockEncodeOpts(block, viewMode === 'solution' || block.isSolutionOverride ? 'solution' : 'participant'),
          };
        }
        return {
          kind: 'svg',
          title: label,
          filenameBase: `${block.moduleId}-${block.id}`,
          svg: renderMarkdownExportSvg('', label),
        };
      }
      if (block.type === 'markdown') {
        const nonEmpty = mdOccs
          .map((occ) => ({
            occ,
            clear: occ.kind === 'fence' ? occ.inner.replace(/\n$/, '') : occ.inner,
          }))
          .filter((x) => x.clear.trim().length > 0);
        if (nonEmpty.length === 1) {
          const { occ, clear } = nonEmpty[0];
          const occStack = getOccurrenceStack(occ);
          return {
            kind: 'cipher',
            title:
              occStack.length > 1
                ? occStack
                    .map((s) => (MODULE_INFO_MAP[s.moduleId]?.label || s.moduleId).split(' (')[0])
                    .join(' → ')
                : MODULE_INFO_MAP[occ.moduleId]?.label || occ.tag,
            filenameBase: `${occ.moduleId}-${block.id}`,
            moduleId: occ.moduleId,
            complementModuleId: occ.parsedOpts.complementModuleId,
            clearText: clear,
            encodeOpts: {
              ...occ.parsedOpts,
              key:
                occ.parsedOpts.key ??
                (occ.moduleId === 'vigenere' ? 'MOUSTACHE' : undefined),
              stack: occStack.length >= 2 ? occStack : undefined,
            },
            markdownSource: block.content,
          };
        }
        if (nonEmpty.length > 1) {
          return {
            kind: 'multi',
            title: `Codes du bloc (${nonEmpty.length})`,
            filenameBase: `codes-${block.id}`,
            items: nonEmpty.map(({ occ, clear }) => {
              const occStack = getOccurrenceStack(occ);
              return {
                moduleId: occ.moduleId,
                complementModuleId: occ.parsedOpts.complementModuleId,
                clearText: clear,
                encodeOpts: {
                  ...occ.parsedOpts,
                  key:
                    occ.parsedOpts.key ??
                    (occ.moduleId === 'vigenere' ? 'MOUSTACHE' : undefined),
                  stack: occStack.length >= 2 ? occStack : undefined,
                },
              };
            }),
            markdownSource: block.content,
          };
        }
        return {
          kind: 'svg',
          title: block.title || 'Bloc texte',
          filenameBase: `texte-${block.id}`,
          svg: renderMarkdownExportSvg(block.content, block.title),
          markdownSource: block.content,
        };
      }
      return null;
    })();

    const onDownload = blockExportTarget ? () => setExportTarget(blockExportTarget) : undefined;
    const downloadTitle = blockExportTarget
      ? 'Exporter (PNG / SVG / Markdown)…'
      : 'Exporter (PNG / SVG)…';

    const annexeTargetId =
      moduleId && !isAnnexeDisabledForModule(moduleId) ? moduleId : undefined;

    const annexeBlockConfig =
      block.type === 'annexe'
        ? {
            accentColor: block.accentColor,
            helpLevel: block.helpLevel,
            showDigits: block.showDigits,
            showLetterTable: block.showLetterTable,
            showExplanation: block.showExplanation,
            dotRadius: block.dotRadius,
            skeletonWidth: block.skeletonWidth,
            skeletonOpacity: block.skeletonOpacity,
            strokeWidth: block.strokeWidth,
            customLabels: block.customLabels,
            customColors: block.customColors,
            bookText: block.bookText,
          }
        : undefined;

    const annexeBlockDef =
      block.type === 'annexe'
        ? getModuleAnnexeDefinition(
            block.moduleId,
            detectedModuleOptions[block.moduleId],
            annexeBlockConfig,
            docColorPrefs,
          )
        : null;

    return {
      blockType: singleMdOcc ? ('cipher' as const) : block.type,
      blockLabel: labelMap[block.type],
      extraContent:
        block.type === 'map_general' || block.type === 'map_print_zone' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div
              style={{
                fontSize: '9.5px',
                fontWeight: 700,
                color: 'var(--text-dim)',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                padding: '0 2px',
              }}
            >
              Paramètres de la carte
            </div>
            <MapTraceImportSection />
          </div>
        ) : undefined,
      moduleId,
      annexeConfig: annexeBlockConfig,
      annexeDef: annexeBlockDef,
      onChangeAnnexeConfig:
        block.type === 'annexe'
          ? (patch: AnnexeConfigInput) => {
              let nextBlocks = doc.blocks.map((b) =>
                b.id === block.id ? { ...b, ...patch } : b,
              );
              if (block.moduleId === 'beale_cipher' && patch.bookText !== undefined) {
                nextBlocks = syncBealeBookTextInBlocks(nextBlocks, patch.bookText);
              }
              onChangeDoc({ ...doc, blocks: nextBlocks });
            }
          : undefined,
      onApplyAnnexeColorToAll:
        block.type === 'annexe' ? handleApplyColorToAll : undefined,
      settingsValues: singleMdOcc
        ? occurrenceToSettingsValues(singleMdOcc)
        : getBlockSettingsValues(block),
      onChangeSetting: (key: string, value: string | number | boolean) => {
        if (block.type === 'markdown' && singleMdOcc) {
          const nextContent = applyOccurrenceSettingPatch(
            block.content,
            singleMdOcc.index,
            key,
            value,
          );
          let nextBlocks = doc.blocks.map((b) =>
            b.id === block.id ? { ...b, content: nextContent } : b,
          );
          if (singleMdOcc.moduleId === 'beale_cipher' && key === 'bookText') {
            nextBlocks = syncBealeBookTextInBlocks(nextBlocks, String(value));
          }
          onChangeDoc({ ...doc, blocks: nextBlocks });
          return;
        }
        const updated = applyBlockSettingsPatch(block, key, value);
        let nextBlocks = doc.blocks.map((b) => (b.id === block.id ? updated : b));
        if (moduleId === 'beale_cipher' && key === 'bookText') {
          nextBlocks = syncBealeBookTextInBlocks(nextBlocks, String(value));
        }
        onChangeDoc({ ...doc, blocks: nextBlocks });
      },
      onChangeSettingBatch: (patch: Record<string, string | number | boolean>) => {
        if (block.type === 'markdown' && singleMdOcc) {
          const nextContent = applyOccurrenceSettingsBatch(
            block.content,
            singleMdOcc.index,
            patch,
          );
          let nextBlocks = doc.blocks.map((b) =>
            b.id === block.id ? { ...b, content: nextContent } : b,
          );
          if (singleMdOcc.moduleId === 'beale_cipher' && patch.bookText !== undefined) {
            nextBlocks = syncBealeBookTextInBlocks(nextBlocks, String(patch.bookText));
          }
          onChangeDoc({ ...doc, blocks: nextBlocks });
          return;
        }
        const updated = applyBlockSettingsBatch(block, patch);
        let nextBlocks = doc.blocks.map((b) => (b.id === block.id ? updated : b));
        if (moduleId === 'beale_cipher' && patch.bookText !== undefined) {
          nextBlocks = syncBealeBookTextInBlocks(nextBlocks, String(patch.bookText));
        }
        onChangeDoc({ ...doc, blocks: nextBlocks });
      },
      onEdit:
        block.type === 'annexe' || block.type === 'map_general' || block.type === 'map_print_zone'
          ? undefined
          : () => {
              if (block.type === 'markdown' || block.type === 'cipher') {
                setInitialCipherOccIndex(singleMdOcc ? singleMdOcc.index : null);
                setEditingBlockId(block.id);
              } else {
                setPopupBlockId(block.id);
              }
            },
      onOpenPopupSettings:
        block.type !== 'markdown' &&
        block.type !== 'cipher' &&
        block.type !== 'annexe' &&
        block.type !== 'map_general' &&
        block.type !== 'map_print_zone'
          ? () => setPopupBlockId(block.id)
          : undefined,
      onDuplicate: block.type !== 'annexe' ? () => duplicateBlock(idx) : undefined,
      onMoveUp: () => moveBlock(idx, -1),
      onMoveDown: () => moveBlock(idx, 1),
      canMoveUp: idx > 0,
      canMoveDown: idx < doc.blocks.length - 1,
      onCopyTag:
        block.type === 'cipher'
          ? () => navigator.clipboard?.writeText(buildCipherTagSnippet(block))
          : block.type === 'markdown' && singleMdOcc
            ? () =>
                navigator.clipboard?.writeText(
                  block.content.slice(singleMdOcc.start, singleMdOcc.end),
                )
            : undefined,
      onDelete: () => removeBlock(block.id),
      canDelete: block.type === 'annexe' || doc.blocks.length > 1,
      textAlign: block.textAlign || 'left',
      onChangeTextAlign: (align: 'left' | 'center' | 'right') =>
        updateBlock(block.id, { ...block, textAlign: align }),
      textColor: block.textColor || '',
      onChangeTextColor: (color: string) =>
        updateBlock(block.id, { ...block, textColor: color || undefined }),
      isSolutionView:
        block.type === 'cipher'
          ? Boolean(block.isSolutionOverride)
          : singleMdOcc && block.type === 'markdown'
            ? Boolean(singleMdOcc.parsedOpts.viewSolution || block.isSolutionOverride)
            : undefined,
      onToggleSolutionView:
        block.type === 'cipher'
          ? () =>
              updateBlock(block.id, {
                ...block,
                isSolutionOverride: !block.isSolutionOverride,
              })
          : block.type === 'markdown' && singleMdOcc
            ? () => {
                const nextContent = updateMarkdownCipherOccurrence(
                  block.content,
                  singleMdOcc.index,
                  (cur) => ({
                    attrs: { view: cur.parsedOpts.viewSolution ? undefined : 'solution' },
                  }),
                );
                updateBlock(block.id, {
                  ...block,
                  isSolutionOverride: undefined,
                  content: nextContent,
                });
              }
            : undefined,
      currentCipher:
        block.type === 'cipher'
          ? block.moduleId
          : singleMdOcc
            ? singleMdOcc.moduleId
            : undefined,
      onChangeCipher:
        block.type === 'cipher' || block.type === 'markdown'
          ? (cipher: ImplementedModuleId) => {
              if (block.type === 'cipher') {
                updateBlock(block.id, {
                  ...block,
                  moduleId: cipher,
                  vigenereKey: cipher === 'vigenere' ? 'MOUSTACHE' : undefined,
                  caesarOffset: undefined,
                });
              } else if (singleMdOcc) {
                const nextContent = updateMarkdownCipherOccurrence(
                  block.content,
                  singleMdOcc.index,
                  () => ({ moduleId: cipher }),
                );
                updateBlock(block.id, { ...block, content: nextContent });
              } else if (editingBlockId === block.id && wysiwygRefs.current[block.id]?.hasSelection()) {
                wysiwygRefs.current[block.id]?.wrapSelectionCipher(cipher);
              } else {
                const stripped = block.content.replace(/^(?:#{1,3}\s+|-\s+|>\s+)/, '').trim();
                const attr = cipher === 'vigenere' ? ' key="MOUSTACHE"' : '';
                updateBlock(block.id, {
                  ...block,
                  content: `[${cipher}${attr}]${stripped || 'CAP AU NORD'}[/${cipher}]`,
                });
              }
            }
          : undefined,
      onConvertToMarkdown:
        block.type === 'cipher'
          ? () =>
              updateBlock(block.id, {
                id: block.id,
                type: 'markdown',
                content: block.clearText,
                textAlign: block.textAlign,
                textColor: block.textColor,
                anchorSegmentIdx: block.anchorSegmentIdx,
              })
          : block.type === 'markdown' && singleMdOcc
            ? () => {
                const nextContent = updateMarkdownCipherOccurrence(
                  block.content,
                  singleMdOcc.index,
                  () => ({ unwrapToPlain: true }),
                );
                updateBlock(block.id, { ...block, content: nextContent });
              }
            : undefined,
      onDownload,
      downloadTitle,
      annexeEnabled: annexeTargetId ? enabledAnnexes.includes(annexeTargetId as ImplementedModuleId) : undefined,
      onToggleAnnexe: annexeTargetId ? () => toggleAnnexeModule(annexeTargetId) : undefined,
      extraActions,
    };
  };

  const rootDocAccent =
    docColorPrefs.accentColor && docColorPrefs.accentColor !== 'currentColor'
      ? docColorPrefs.accentColor
      : undefined;

  return (
    <div
      style={{
        minHeight: embedded ? 'auto' : 'calc(100vh - 80px)',
        position: 'relative',
        paddingBottom: hideFloatingFooter ? '12px' : '88px',
        ...(rootDocAccent ? ({ ['--doc-accent' as string]: rootDocAccent } as React.CSSProperties) : {}),
      }}
    >
      {/* Centered Single-Column ScoutRaider Notion Canvas (760px maxWidth, or 100% with 0 horizontal padding in Page Mode) */}
      <div
        style={{
          maxWidth: pageMode ? '100%' : '760px',
          margin: '0 auto',
          padding: pageMode ? 0 : embedded ? '0 clamp(14px, 4vw, 40px)' : '12px clamp(8px, 3vw, 24px)',
        }}
      >
        {/* Multi-line Wrapping Document Title Only (ScoutRaider CarnetDocumentTitle standard, no subtitle) */}
        {!hideTitleHeader && (
          <header
            style={{
              paddingLeft: `${SR_GUTTER_WIDTH + 8}px`,
              marginBottom: '22px',
            }}
          >
            <textarea
              ref={titleTextareaRef}
              rows={1}
              spellCheck={false}
              value={doc.title}
              onChange={(e) => {
                const clean = e.target.value.replace(/[\r\n]+/g, ' ');
                onChangeDoc({ ...doc, title: clean });
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                  if (doc.blocks[0]) setEditingBlockId(doc.blocks[0].id);
                } else if (e.key === 'Escape') {
                  e.currentTarget.blur();
                }
              }}
              placeholder="Sans titre"
              aria-label="Titre du carnet"
              className="carnet-document-title-input"
            />
          </header>
        )}

        {/* Raw Inspection Mode */}
        {viewMode === 'raw' ? (
          <div style={{ paddingLeft: `${SR_GUTTER_WIDTH + 8}px`, display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {doc.blocks.map((block, idx) => (
              <div
                key={block.id}
                data-block-id={block.id}
                ref={(el) => {
                  blockRefs.current[block.id] = el;
                }}
                className="sr-card"
                style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}
              >
                <div className="font-mono" style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                  Bloc {idx + 1} · type={block.type}
                  {block.type === 'cipher' ? ` · module=${block.moduleId}` : ''}
                </div>
                {block.type === 'markdown' ? (
                  <textarea
                    ref={(el) => {
                      rawTextareaRefs.current[block.id] = el;
                    }}
                    rows={4}
                    value={block.content}
                    onChange={(e) => updateBlock(block.id, { ...block, content: e.target.value })}
                    className="sr-input w-full font-mono"
                    style={{ fontSize: '12px', lineHeight: 1.5 }}
                  />
                ) : (
                  <pre
                    className="font-mono"
                    style={{
                      fontSize: '11.5px',
                      color: 'var(--text-secondary)',
                      whiteSpace: 'pre-wrap',
                      overflowWrap: 'anywhere',
                      wordBreak: 'break-word',
                    }}
                  >
                    {JSON.stringify(block, null, 2)}
                  </pre>
                )}
              </div>
            ))}
          </div>
        ) : (
          /* Result-Only Notion Block Stream */
          <div
            onDragOver={(e) => {
              if (!isCodeDrag(e.dataTransfer)) return;
              e.preventDefault();
              const index = resolveBlockBoundaryIndex(e.clientY, e.currentTarget);
              setCodeDropTarget(
                index >= doc.blocks.length
                  ? { kind: 'insert', index, position: 'after' }
                  : { kind: 'insert', index, position: 'before' },
              );
            }}
            onDrop={(e) => {
              if (!isCodeDrag(e.dataTransfer)) return;
              e.preventDefault();
              const payload = readDraggedCode(e.dataTransfer);
              const index = resolveBlockBoundaryIndex(e.clientY, e.currentTarget);
              setCodeDropTarget(null);
              if (payload) insertCodeBlockAt(index, payload.moduleId, payload.sampleClear);
            }}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap:
                carnetSpacing === 'serre'
                  ? '4px'
                  : carnetSpacing === 'aere'
                    ? '24px'
                    : '12px',
            }}
          >
            {orderedEntries.map((entry) => {
              if (entry.kind === 'generated') {
                const item = generatedById.get(entry.generated.id);
                if (!item) return null;
                const generatedSelected = isGeneratedSelected(item.id);
                const generatedDropTarget =
                  Boolean(dragBlockId) && dragOverGeneratedId === item.id;
                return (
                  <div
                    key={`generated-${item.id}`}
                    data-generated-block-id={item.id}
                    ref={(el) => {
                      generatedRefs.current[item.id] = el;
                    }}
                    onClick={(event) => {
                      const targetEl = event.target as HTMLElement | null;
                      if (
                        targetEl?.closest(
                          'button, a, input, textarea, select, [role="menu"], [contenteditable="true"]',
                        )
                      ) {
                        return;
                      }
                      applyBlockSelection('generated', item.id, event);
                    }}
                    onContextMenu={() => {
                      if (!isGeneratedSelected(item.id)) selectSingleGenerated(item.id);
                    }}
                    onDragOver={(event) => {
                      if (!dragBlockId) return;
                      event.preventDefault();
                      if (dragOverGeneratedId !== item.id) setDragOverGeneratedId(item.id);
                    }}
                    onDragLeave={() => {
                      setDragOverGeneratedId((prev) => (prev === item.id ? null : prev));
                    }}
                    onDrop={(event) => {
                      if (!dragBlockId) return;
                      event.preventDefault();
                      handleDropOnGenerated(item.id);
                      setDragBlockId(null);
                      setDragOverBlockId(null);
                      setDragOverGeneratedId(null);
                      dragGroupRef.current = [];
                    }}
                    style={{
                      position: 'relative',
                      borderRadius: '8px',
                      background: generatedSelected ? 'var(--surface-tint)' : undefined,
                      boxShadow: generatedSelected
                        ? '0 0 0 1.5px var(--accent-default)'
                        : generatedDropTarget
                          ? '0 0 0 1.5px color-mix(in srgb, var(--accent-default) 55%, transparent)'
                          : undefined,
                      transition: 'background 100ms ease, box-shadow 100ms ease',
                    }}
                  >
                    {generatedDropTarget && <BlockDropIndicator position="after" leftPx={32} />}
                    {item.node}
                    <button
                      type="button"
                      data-no-export="true"
                      title="Ajouter un bloc libre après cette étape"
                      onClick={(event) => {
                        event.stopPropagation();
                        addEmptyBlockAfterGenerated(item.id);
                      }}
                      style={{
                        position: 'absolute',
                        right: '4px',
                        bottom: '2px',
                        width: '20px',
                        height: '20px',
                        borderRadius: '6px',
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--bg-elevated)',
                        color: 'var(--text-dim)',
                        cursor: 'pointer',
                        opacity: generatedSelected ? 1 : 0.45,
                        fontSize: '14px',
                        lineHeight: 1,
                        zIndex: 5,
                      }}
                    >
                      +
                    </button>
                  </div>
                );
              }

              const block = entry.block;
              const blockIndex = doc.blocks.findIndex((b) => b.id === block.id);
              const isAnnexe = block.type === 'annexe';
              const markdownOccurrences =
                block.type === 'markdown' ? parseMarkdownCipherOccurrences(block.content) : [];
              const isCodeOnlyMarkdown = (() => {
                if (block.type !== 'markdown' || markdownOccurrences.length === 0) return false;
                let plain = block.content;
                for (const occ of [...markdownOccurrences].sort((a, b) => b.start - a.start)) {
                  plain = plain.slice(0, occ.start) + plain.slice(occ.end);
                }
                return !plain.replace(/<br\s*\/?>/gi, '').trim();
              })();
              const isEditing = editingBlockId === block.id;
              const isPopup = popupBlockId === block.id;
              const isMenuOpen = contextMenuState?.blockId === block.id;
              const isSelected = isBlockSelected(block.id);
              const isMultiTouched = Boolean(
                multiSelState?.touched.some((t) => t.blockId === block.id),
              );
              const isMultiActive =
                (selectedBlockIds.size >= 2 && selectedBlockIds.has(block.id)) ||
                Boolean(isMultiTouched && (multiSelState?.touched.length ?? 0) >= 2);
              const gutterVisible =
                hoveredBlockId === block.id || isEditing || isMenuOpen || isSelected || isMultiActive;

              const isDragTarget =
                dragOverBlockId === block.id && dragBlockId && dragBlockId !== block.id;

              let hoverExportTarget: CodeExportTarget | null = null;
              // L'encodage de la cible d'export (SVG, aperçu de code, images)
              // est coûteux : on ne le calcule que pour le bloc survolé ou
              // sélectionné (ce dernier cas garde l'accès clavier au bouton).
              if (!isEditing && (hoveredBlockId === block.id || isSelected)) {
                if (block.type === 'gilwell') {
                  hoverExportTarget = {
                    kind: 'svg',
                    title: block.title || 'Croquis Gilwell',
                    filenameBase: `gilwell-${block.id}`,
                    svg: renderGilwellSvgPreview(
                      block.steps,
                      block.readingDirection,
                      buildGilwellPreviewOptions(block, resolvedTheme === 'dark'),
                    ),
                  };
                } else if (block.type === 'elevation') {
                  const { svg } = renderElevationPreview(block.points, 640, 160);
                  hoverExportTarget = {
                    kind: 'svg',
                    title: block.title || 'Profil altimétrique',
                    filenameBase: `profil-${block.id}`,
                    svg,
                  };
                } else if (block.type === 'map_overview') {
                  hoverExportTarget = {
                    kind: 'svg',
                    title: block.title || 'Cartouche synoptique',
                    filenameBase: `cartouche-${block.id}`,
                    svg: renderCartoucheExportSvg(block),
                  };
                } else if (block.type === 'annexe') {
                  const annDef = getModuleAnnexeDefinition(
                    block.moduleId,
                    detectedModuleOptions[block.moduleId],
                    {
                      accentColor: block.accentColor,
                      helpLevel: block.helpLevel,
                      showDigits: block.showDigits,
                      showLetterTable: block.showLetterTable,
                      showExplanation: block.showExplanation,
                      dotRadius: block.dotRadius,
                      skeletonWidth: block.skeletonWidth,
                      skeletonOpacity: block.skeletonOpacity,
                      strokeWidth: block.strokeWidth,
                      customLabels: block.customLabels,
                      customColors: block.customColors,
                    },
                    docColorPrefs,
                  );
                  if (annDef) {
                    hoverExportTarget = {
                      kind: 'svg',
                      title: annDef.title || `Annexe ${block.moduleId}`,
                      filenameBase: `annexe-${block.moduleId}`,
                      svg: renderAnnexeExportSvg(
                        annDef,
                        block.accentColor ?? docColorPrefs.accentColor,
                      ),
                    };
                  }
                } else if (block.type === 'planned_stub') {
                  hoverExportTarget = {
                    kind: 'svg',
                    title: block.title || 'Gabarit préparatoire',
                    filenameBase: `gabarit-${block.id}`,
                    svg: renderPlannedStubExportSvg(block),
                  };
                } else if (block.type === 'cipher') {
                  const modLabel = MODULE_INFO_MAP[block.moduleId]?.label || block.moduleId;
                  hoverExportTarget = block.clearText.trim()
                    ? {
                        kind: 'cipher',
                        title: modLabel,
                        filenameBase: `${block.moduleId}-${block.id}`,
                        moduleId: block.moduleId,
                        complementModuleId: block.complementModuleId || undefined,
                        clearText: block.clearText,
                        encodeOpts: buildCipherBlockEncodeOpts(
                          block,
                          viewMode === 'solution' || block.isSolutionOverride
                            ? 'solution'
                            : 'participant',
                        ),
                      }
                    : {
                        kind: 'svg',
                        title: modLabel,
                        filenameBase: `${block.moduleId}-${block.id}`,
                        svg: renderMarkdownExportSvg('', modLabel),
                      };
                } else if (block.type === 'markdown') {
                  const mdOccs = parseMarkdownCipherOccurrences(block.content);
                  const nonEmpty = mdOccs
                    .map((occ) => ({
                      occ,
                      clear: occ.kind === 'fence' ? occ.inner.replace(/\n$/, '') : occ.inner,
                    }))
                    .filter((x) => x.clear.trim().length > 0);
                  if (nonEmpty.length === 1) {
                    const { occ, clear } = nonEmpty[0];
                    hoverExportTarget = {
                      kind: 'cipher',
                      title: MODULE_INFO_MAP[occ.moduleId]?.label || occ.tag,
                      filenameBase: `${occ.moduleId}-${block.id}`,
                      moduleId: occ.moduleId,
                      complementModuleId: occ.parsedOpts.complementModuleId,
                      clearText: clear,
                      encodeOpts: {
                        ...occ.parsedOpts,
                        key:
                          occ.parsedOpts.key ??
                          (occ.moduleId === 'vigenere' ? 'MOUSTACHE' : undefined),
                      },
                      markdownSource: block.content,
                    };
                  } else if (nonEmpty.length > 1) {
                    hoverExportTarget = {
                      kind: 'multi',
                      title: `Codes du bloc (${nonEmpty.length})`,
                      filenameBase: `codes-${block.id}`,
                      items: nonEmpty.map(({ occ, clear }) => ({
                        moduleId: occ.moduleId,
                        complementModuleId: occ.parsedOpts.complementModuleId,
                        clearText: clear,
                        encodeOpts: {
                          ...occ.parsedOpts,
                          key:
                            occ.parsedOpts.key ??
                            (occ.moduleId === 'vigenere' ? 'MOUSTACHE' : undefined),
                        },
                      })),
                      markdownSource: block.content,
                    };
                  } else {
                    hoverExportTarget = {
                      kind: 'svg',
                      title: block.title || 'Bloc texte',
                      filenameBase: `texte-${block.id}`,
                      svg: renderMarkdownExportSvg(block.content, block.title),
                      markdownSource: block.content,
                    };
                  }
                }
              }

              return (
                <React.Fragment key={block.id}>
                <div
                  data-block-id={block.id}
                  data-sr-selected={isSelected && !isEditing ? 'true' : undefined}
                  data-sr-hovered={hoveredBlockId === block.id && !isEditing ? 'true' : undefined}
                  data-page-break={block.type === 'page_break' ? 'true' : undefined}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      e.stopPropagation();
                      handleSlashSpecialBlock(block.id, { kind: 'page_break' }, false);
                    }
                  }}
                  ref={(el) => {
                    blockRefs.current[block.id] = el;
                  }}
                  draggable={!isEditing && dragReadyBlockId === block.id}
                  onDragStart={() => {
                    const group = selectedBlockIds.has(block.id)
                      ? Array.from(selectedBlockIds)
                      : [block.id];
                    dragGroupRef.current = group;
                    setDragBlockId(block.id);
                  }}
                  onDragEnter={() => {
                    if (dragBlockId && dragBlockId !== block.id) {
                      setDragOverBlockId(block.id);
                    }
                  }}
                  onDragOver={(e) => {
                    if (handleExternalCodeDragOver(e, block, blockIndex)) return;
                    e.preventDefault();
                    if (dragBlockId && dragBlockId !== block.id && dragOverBlockId !== block.id) {
                      setDragOverBlockId(block.id);
                    }
                  }}
                  onDrop={(e) => {
                    if (handleExternalCodeDrop(e, block, blockIndex)) return;
                    if (dragBlockId) {
                      handleDropReorder(
                        dragGroupRef.current.length > 0 ? dragGroupRef.current : [dragBlockId],
                        block.id,
                      );
                    }
                    setDragBlockId(null);
                    setDragOverBlockId(null);
                    setDragOverGeneratedId(null);
                    dragGroupRef.current = [];
                  }}
                  onDragEnd={() => {
                    setDragBlockId(null);
                    setDragOverBlockId(null);
                    setDragOverGeneratedId(null);
                    dragGroupRef.current = [];
                    setCodeDropTarget(null);
                  }}
                  onMouseEnter={() => setHoveredBlockId(block.id)}
                  onMouseLeave={() => setHoveredBlockId((prev) => (prev === block.id ? null : prev))}
                  onClick={(event) => {
                    const sel = window.getSelection();
                    if (sel && !sel.isCollapsed) return;
                    applyBlockSelection('free', block.id, event);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!isBlockSelected(block.id)) selectSingleFreeBlock(block.id);
                    setContextMenuState({ kind: 'block', blockId: block.id, x: e.clientX, y: e.clientY });
                  }}
                  onTouchStart={(e) => {
                    if (e.touches.length !== 1) return;
                    cancelBlockLongPress();
                    const t = e.touches[0];
                    blockTouchOriginRef.current = { x: t.clientX, y: t.clientY };
                    blockLongPressRef.current = setTimeout(() => {
                      blockLongPressRef.current = null;
                      blockTouchOriginRef.current = null;
                      selectSingleFreeBlock(block.id);
                      setContextMenuState({ kind: 'block', blockId: block.id, x: t.clientX, y: t.clientY });
                    }, 500);
                  }}
                  onTouchMove={(e) => {
                    if (!blockLongPressRef.current || !blockTouchOriginRef.current || e.touches.length !== 1) return;
                    const dx = e.touches[0].clientX - blockTouchOriginRef.current.x;
                    const dy = e.touches[0].clientY - blockTouchOriginRef.current.y;
                    if (Math.hypot(dx, dy) > 8) cancelBlockLongPress();
                  }}
                  onTouchEnd={cancelBlockLongPress}
                  onTouchCancel={cancelBlockLongPress}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '8px',
                    position: 'relative',
                    borderRadius: '8px',
                    marginTop: isAnnexe ? '8px' : undefined,
                    marginBottom: isAnnexe ? '8px' : undefined,
                    padding:
                      carnetSpacing === 'serre'
                        ? '1px 6px 1px 0'
                        : carnetSpacing === 'aere'
                          ? '6px 6px 6px 0'
                          : '3px 6px 3px 0',
                    background:
                      isMenuOpen || isSelected || isMultiActive ? 'var(--surface-tint)' : 'transparent',
                    boxShadow:
                      codeDropTarget?.kind === 'apply' && codeDropTarget.blockId === block.id
                        ? '0 0 0 1.5px var(--accent-default)'
                        : undefined,
                    opacity: dragBlockId === block.id ? 0.55 : 1,
                    transition: 'background 100ms ease, opacity 100ms ease, box-shadow 100ms ease',
                  }}
                >
                  {(isDragTarget ||
                    (codeDropTarget?.kind === 'insert' &&
                      codeDropTarget.position === 'before' &&
                      codeDropTarget.index === blockIndex)) && (
                    <BlockDropIndicator position="before" leftPx={32} />
                  )}
                  {codeDropTarget?.kind === 'insert' &&
                    codeDropTarget.position === 'after' &&
                    codeDropTarget.index === blockIndex + 1 && (
                      <BlockDropIndicator position="after" leftPx={32} />
                    )}
                  <div
                    onMouseEnter={() => setDragReadyBlockId(block.id)}
                    onMouseLeave={() =>
                      setDragReadyBlockId((curr) => (curr === block.id ? null : curr))
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      applyBlockSelection('free', block.id, e);
                    }}
                    style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}
                  >
                    <SrBlockGutter
                      visible={gutterVisible}
                      onAddBelow={() => addEmptyBlockAfter(block.id)}
                      onOpenMenu={(pos) => {
                        if (!isBlockSelected(block.id)) selectSingleFreeBlock(block.id);
                        setContextMenuState({ kind: 'block', blockId: block.id, x: pos.x, y: pos.y });
                      }}
                    />
                  </div>

                  <div
                    data-block-content="true"
                    className={hoverExportTarget ? 'sr-export-hover-wrap' : undefined}
                    ref={(el) => {
                      blockContentRefs.current[block.id] = el;
                    }}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      position: 'relative',
                      textAlign: block.textAlign || 'left',
                      color: block.textColor || undefined,
                      boxShadow:
                        isSelected && !isEditing
                          ? '0 0 0 1.5px var(--accent-default)'
                          : isMultiActive
                            ? '0 0 0 1px color-mix(in srgb, var(--accent-default) 45%, transparent)'
                            : undefined,
                      borderRadius: isSelected || isMultiActive ? '6px' : undefined,
                      transition: 'box-shadow 100ms ease',
                      // Rendu différé des blocs hors écran en mode défilé.
                      // Jamais en mode page : la pagination doit mesurer le
                      // contenu réel de chaque bloc.
                      ...(!pageMode && !isEditing && !isSelected && !isMultiActive
                        ? ({ contentVisibility: 'auto', containIntrinsicSize: 'auto 120px' } as any)
                        : null),
                    }}
                  >
                    {block.type === 'markdown' ? (
                      isEditing && !isCodeOnlyMarkdown ? (
                        <div ref={markdownEditWrapRef} style={{ position: 'relative' }}>
                          <WysiwygMarkdownEditor
                            key={block.id}
                            ref={(el) => {
                              wysiwygRefs.current[block.id] = el;
                            }}
                            blockId={block.id}
                            content={block.content}
                            viewMode={viewMode}
                            blockSolutionOverride={Boolean(block.isSolutionOverride)}
                            textAlign={block.textAlign || 'left'}
                            textColor={block.textColor}
                            initialActiveOccIndex={initialCipherOccIndex}
                            initialCaretEdge={initialCaretEdge}
                            initialCaretFromEnd={initialCaretFromEnd}
                            installedModuleIds={installedModuleIds}
                            onChangeContent={(nextMd) => updateBlock(block.id, { ...block, content: nextMd })}
                            onSplitBlock={(beforeMd, extraMd) =>
                              handleSplitBlock(block.id, beforeMd, extraMd)
                            }
                            onBackspaceAtStart={(curMd) =>
                              handleBackspaceAtStart(block.id, curMd)
                            }
                            onOpenCipherMenu={({ occIndex, x, y }) =>
                              setContextMenuState({
                                kind: 'md-cipher',
                                blockId: block.id,
                                occIndex,
                                x,
                                y,
                              })
                            }
                            onStopEdit={() => {
                              setBubbleState(null);
                              setInitialCipherOccIndex(null);
                              setInitialCaretFromEnd(null);
                              setEditingBlockId(null);
                            }}
                            onSlashSpecialBlock={(action, replaceIfEmpty) =>
                              handleSlashSpecialBlock(block.id, action, replaceIfEmpty)
                            }
                            onInsertPageBreak={() =>
                              handleSlashSpecialBlock(
                                block.id,
                                { kind: 'page_break' },
                                block.content.trim().length === 0,
                              )
                            }
                            onUndo={onUndo}
                            onRedo={onRedo}
                            onSelectionBubble={(pos, formatState) =>
                              setBubbleState(pos ? { blockId: block.id, position: pos, formatState } : null)
                            }
                            onRequestExport={setExportTarget}
                          />
                        </div>
                      ) : (
                        <>
                          <div
                            onClick={() => {
                              const sel = window.getSelection();
                              if (sel && !sel.isCollapsed) return;
                              setInitialCipherOccIndex(null);
                              setInitialCaretFromEnd(null);
                              setInitialCaretEdge('end');
                              setEditingBlockId(block.id);
                            }}
                            style={{ cursor: 'text', minHeight: '25px', fontSize: '15px', lineHeight: 1.65 }}
                          >
                            {block.content.trim() ? (
                              <MarkdownCipherRenderer
                                content={block.content}
                                viewMode={viewMode}
                                blockSolutionOverride={Boolean(block.isSolutionOverride)}
                                onCipherClick={({ occIndex }) => {
                                  setInitialCipherOccIndex(occIndex);
                                  setInitialCaretFromEnd(null);
                                  setEditingBlockId(block.id);
                                }}
                                onCipherContextMenu={({ occIndex, x, y }) =>
                                  setContextMenuState({
                                    kind: 'md-cipher',
                                    blockId: block.id,
                                    occIndex,
                                    x,
                                    y,
                                  })
                                }
                              />
                            ) : null}
                          </div>
                          {isEditing && isCodeOnlyMarkdown && block.type === 'markdown' && (
                            <MarkdownCipherEditPopup
                              block={block}
                              occurrenceIndex={initialCipherOccIndex ?? 0}
                              installedModuleIds={installedModuleIds}
                              viewMode={viewMode}
                              onChangeContent={(content) => updateBlock(block.id, { ...block, content })}
                              onClose={() => {
                                setInitialCipherOccIndex(null);
                                setEditingBlockId(null);
                              }}
                            />
                          )}
                        </>
                      )
                    ) : block.type === 'cipher' ? (
                      <CipherBlockEditor
                        block={block}
                        viewMode={viewMode}
                        isEditing={isEditing}
                        popupOpen={isPopup}
                        installedModuleIds={installedModuleIds}
                        onStartEdit={() => setEditingBlockId(block.id)}
                        onStopEdit={() => setEditingBlockId(null)}
                        onClosePopup={() => setPopupBlockId(null)}
                        onChange={(u) => {
                          // Fusion caractère par caractère du texte clair.
                          if (
                            u.type === 'cipher' &&
                            typeof u.clearText === 'string' &&
                            u.clearText !== block.clearText &&
                            typeof window !== 'undefined'
                          ) {
                            window.dispatchEvent(new CustomEvent('scoutraider:carnet-block-text-input', {
                              detail: { blockId: block.id, field: 'clearText', text: u.clearText },
                            }));
                          }
                          if (
                            block.moduleId === 'beale_cipher' &&
                            u.type === 'cipher' &&
                            u.bookText !== block.bookText &&
                            u.bookText !== undefined
                          ) {
                            const synced = syncBealeBookTextInBlocks(
                              doc.blocks.map((b) => (b.id === block.id ? u : b)),
                              u.bookText,
                            );
                            onChangeDoc({ ...doc, blocks: synced });
                            return;
                          }
                          updateBlock(block.id, u);
                        }}
                        onConvertToPlain={() => {
                          const lines = splitMarkdownIntoBlockContents(block.clearText);
                          if (lines.length <= 1) {
                            setInitialCaretFromEnd(null);
                            setInitialCaretEdge('end');
                            setEditingBlockId(block.id);
                            updateBlock(block.id, {
                              id: block.id,
                              type: 'markdown',
                              content: lines[0] ?? block.clearText,
                              textAlign: block.textAlign,
                              textColor: block.textColor,
                              anchorSegmentIdx: block.anchorSegmentIdx,
                            });
                          } else {
                            const idx = doc.blocks.findIndex((b) => b.id === block.id);
                            const ts = Date.now();
                            const converted: CarnetBlock[] = lines.map((ln, i) => ({
                              id: i === 0 ? block.id : `blk_${ts}_${i}_${Math.random().toString(36).slice(2, 6)}`,
                              type: 'markdown',
                              content: ln,
                              textAlign: block.textAlign,
                              textColor: block.textColor,
                              anchorSegmentIdx: block.anchorSegmentIdx,
                            }));
                            const next = [...doc.blocks];
                            next.splice(idx, 1, ...converted);
                            onChangeDoc({ ...doc, blocks: next });
                            setInitialCaretFromEnd(null);
                            setInitialCaretEdge('end');
                            setEditingBlockId(block.id);
                          }
                        }}
                        onOpenMenu={(pos) =>
                          setContextMenuState({
                            kind: 'block',
                            blockId: block.id,
                            x: pos.x,
                            y: pos.y,
                          })
                        }
                        onDelete={() => removeBlock(block.id)}
                        onRequestExport={setExportTarget}
                      />
                    ) : block.type === 'gilwell' ? (
                      <GilwellBlockEditor
                        block={block}
                        viewMode={viewMode}
                        isEditing={isEditing}
                        popupOpen={isPopup}
                        onStartEdit={() => setPopupBlockId(block.id)}
                        onStopEdit={() => setEditingBlockId(null)}
                        onClosePopup={() => setPopupBlockId(null)}
                        onChange={(u) => updateBlock(block.id, u)}
                        onRequestExport={setExportTarget}
                      />
                    ) : block.type === 'elevation' ? (
                      <ElevationBlockEditor
                        block={block}
                        viewMode={viewMode}
                        isEditing={isEditing}
                        popupOpen={isPopup}
                        onStartEdit={() => setPopupBlockId(block.id)}
                        onStopEdit={() => setEditingBlockId(null)}
                        onClosePopup={() => setPopupBlockId(null)}
                        onChange={(u) => updateBlock(block.id, u)}
                        onRequestExport={setExportTarget}
                      />
                    ) : block.type === 'map_general' ? (
                      <GeneralMapBlockEditor
                        block={block}
                        viewMode={viewMode}
                        isEditing={isEditing}
                        popupOpen={isPopup}
                        onStartEdit={() => setEditingBlockId(block.id)}
                        onStopEdit={() => setEditingBlockId(null)}
                        onClosePopup={() => setPopupBlockId(null)}
                        onChange={(u) => updateBlock(block.id, u)}
                        onOpenMenu={(pos) =>
                          setContextMenuState({
                            kind: 'block',
                            blockId: block.id,
                            x: pos.x,
                            y: pos.y,
                          })
                        }
                        onDelete={() => removeBlock(block.id)}
                        onRequestExport={setExportTarget}
                      />
                    ) : block.type === 'map_print_zone' ? (
                      <PrintZoneBlockEditor
                        block={block}
                        viewMode={viewMode}
                        isEditing={isEditing}
                        popupOpen={isPopup}
                        onStartEdit={() => setEditingBlockId(block.id)}
                        onStopEdit={() => setEditingBlockId(null)}
                        onClosePopup={() => setPopupBlockId(null)}
                        onChange={(u) => updateBlock(block.id, u)}
                        onOpenMenu={(pos) =>
                          setContextMenuState({
                            kind: 'block',
                            blockId: block.id,
                            x: pos.x,
                            y: pos.y,
                          })
                        }
                        onDelete={() => removeBlock(block.id)}
                        onRequestExport={setExportTarget}
                      />
                    ) : block.type === 'map_overview' ? (
                      <MapOverviewBlockEditor
                        block={block}
                        viewMode={viewMode}
                        isEditing={isEditing}
                        popupOpen={isPopup}
                        onStartEdit={() => setPopupBlockId(block.id)}
                        onStopEdit={() => setEditingBlockId(null)}
                        onClosePopup={() => setPopupBlockId(null)}
                        onChange={(u) => updateBlock(block.id, u)}
                        onRequestExport={setExportTarget}
                      />
                    ) : block.type === 'annexe' ? (
                      <AnnexeBlockEditor
                        block={block}
                        moduleOptions={detectedModuleOptions[block.moduleId]}
                        isUsedInCarnet={detectedSet.has(block.moduleId)}
                        docColorPrefs={docColorPrefs}
                        onChangeConfig={(patch) => {
                          let nextBlocks = doc.blocks.map((b) =>
                            b.id === block.id ? { ...b, ...patch } : b,
                          );
                          if (block.moduleId === 'beale_cipher' && patch.bookText !== undefined) {
                            nextBlocks = syncBealeBookTextInBlocks(nextBlocks, patch.bookText);
                          }
                          onChangeDoc({ ...doc, blocks: nextBlocks });
                        }}
                        onApplyColorToAll={handleApplyColorToAll}
                        onDismiss={() => dismissAnnexeModule(block.moduleId)}
                      />
                    ) : block.type === 'page_break' ? (
                      <div
                        data-no-export="true"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          padding: '6px 0',
                          userSelect: 'none',
                        }}
                      >
                        <div style={{ flex: 1, height: '1px', borderTop: '1px dashed var(--border-strong)' }} />
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 600,
                            letterSpacing: '0.06em',
                            textTransform: 'uppercase',
                            color: 'var(--text-dim)',
                            padding: '2px 8px',
                            borderRadius: '9999px',
                            border: '1px dashed var(--border-default)',
                            background: 'var(--bg-surface)',
                          }}
                        >
                          Saut de page
                        </span>
                        <div style={{ flex: 1, height: '1px', borderTop: '1px dashed var(--border-strong)' }} />
                      </div>
                    ) : (
                      <PlannedStubBlockEditor
                        block={block}
                        viewMode={viewMode}
                        isEditing={isEditing}
                        popupOpen={isPopup}
                        onStartEdit={() => setPopupBlockId(block.id)}
                        onStopEdit={() => setEditingBlockId(null)}
                        onClosePopup={() => setPopupBlockId(null)}
                        onChange={(u) => updateBlock(block.id, u)}
                        onOpenCatalogEntry={onOpenCatalogEntry}
                      />
                    )}
                    {hoverExportTarget && (
                      <HoverExportButton
                        visible={hoveredBlockId === block.id}
                        copyText={resolveClassicLatinCopyText(hoverExportTarget)}
                        onClick={() => setExportTarget(hoverExportTarget)}
                      />
                    )}
                  </div>
                </div>
                </React.Fragment>
              );
            })}

            {/* Pastilles cliquables en bas pour les annexes non activées (utilisées + cellule autres non utilisées) */}
            <InactiveAnnexesPills
              activeModuleIds={enabledAnnexes}
              detectedModuleIds={detectedModuleIds}
              showUnused={showUnusedAnnexes}
              onToggleShowUnused={() => setShowUnusedAnnexes((prev) => !prev)}
              onAddAnnexe={(moduleId) => addAnnexeModule(moduleId)}
              paddingLeft={SR_GUTTER_WIDTH + 8}
            />
          </div>
        )}
      </div>

      {/* Floating Bottom Status & View Bar (omitted when hideFloatingFooter is true) */}
      {!hideFloatingFooter && (
      <div
        style={{
          position: 'fixed',
          bottom: '16px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 45,
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '8px',
          padding: '6px',
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-strong)',
          borderRadius: '14px',
          boxShadow: 'var(--shadow-lg)',
          maxWidth: 'calc(100vw - 24px)',
        }}
      >
        <div className="sr-chip-tabs">
          {(
            [
              { id: 'participant', label: 'Participant' },
              { id: 'solution', label: 'Solution (Alt+S)' },
              { id: 'raw', label: 'Markdown brut' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              data-active={viewMode === m.id}
              onClick={() => {
                if (viewMode === 'raw' && m.id !== 'raw') {
                  const normalized = normalizeDocumentLineBlocks(doc);
                  if (normalized !== doc) onChangeDoc(normalized);
                }
                setViewMode(m.id);
              }}
              className="sr-chip-tab"
              style={{ fontSize: '11.5px', padding: '4px 9px' }}
            >
              {m.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="sr-btn-secondary"
          style={{ height: '28px', fontSize: '11.5px', padding: '0 9px' }}
          onClick={() => setAnnexeOpen(true)}
        >
          <BookOpen size={12} />
          <span>Annexes{enabledAnnexes.length > 0 ? ` (${enabledAnnexes.length})` : ''}</span>
        </button>

        <div ref={docColorPopoverRef} style={{ position: 'relative' }}>
          <button
            type="button"
            className="sr-btn-secondary"
            style={{ height: '28px', fontSize: '11.5px', padding: '0 9px' }}
            title="Couleur de mise en avant du document et des annexes"
            onClick={() => setDocColorPopoverOpen((v) => !v)}
          >
            <span
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                background:
                  docColorPrefs.annexeColorMode === 'by_module'
                    ? 'conic-gradient(#c8102e, #2563EB, #059669, #D97706, #c8102e)'
                    : docColorPrefs.accentColor === 'currentColor'
                      ? 'var(--text-primary)'
                      : docColorPrefs.accentColor || DEFAULT_DOCUMENT_ACCENT_COLOR,
                border: '1px solid var(--border-strong)',
                flexShrink: 0,
              }}
            />
            <span>Couleur</span>
          </button>

          {docColorPopoverOpen && (
            <div
              className="sr-role-menu"
              style={{
                position: 'absolute',
                bottom: 'calc(100% + 10px)',
                left: '50%',
                transform: 'translateX(-50%)',
                width: '256px',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                zIndex: 99992,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  Couleur du document
                </span>
                <button
                  type="button"
                  onClick={() => setDocColorPopoverOpen(false)}
                  className="btn-icon"
                  style={{ width: '20px', height: '20px' }}
                  aria-label="Fermer"
                >
                  <X size={12} />
                </button>
              </div>

              <div className="sr-chip-tabs" style={{ padding: '2px' }}>
                <button
                  type="button"
                  data-active={(docColorPrefs.annexeColorMode ?? 'single') === 'single'}
                  onClick={() => handleChangeDocColorPrefs({ annexeColorMode: 'single' })}
                  className="sr-chip-tab"
                  style={{ flex: 1, fontSize: '11px', padding: '3px 6px' }}
                >
                  Couleur unique
                </button>
                <button
                  type="button"
                  data-active={docColorPrefs.annexeColorMode === 'by_module'}
                  onClick={() => handleChangeDocColorPrefs({ annexeColorMode: 'by_module' })}
                  className="sr-chip-tab"
                  style={{ flex: 1, fontSize: '11px', padding: '3px 6px' }}
                >
                  Par code
                </button>
              </div>

              {(docColorPrefs.annexeColorMode ?? 'single') === 'single' && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      {ANNEXE_ACCENT_SWATCHES.map((sw) => {
                        const activeCol = docColorPrefs.accentColor || DEFAULT_DOCUMENT_ACCENT_COLOR;
                        const isCur = activeCol.toLowerCase() === sw.value.toLowerCase();
                        return (
                          <button
                            key={sw.value}
                            type="button"
                            title={sw.label}
                            onClick={() => handleApplyColorToAll(sw.value)}
                            style={{
                              width: '16px',
                              height: '16px',
                              borderRadius: '50%',
                              background: sw.value === 'currentColor' ? 'var(--text-primary)' : sw.value,
                              border: isCur
                                ? '2px solid var(--accent-primary)'
                                : '1px solid var(--border-strong)',
                              cursor: 'pointer',
                              padding: 0,
                            }}
                          />
                        );
                      })}
                    </div>
                    <input
                      type="color"
                      aria-label="Couleur de mise en avant personnalisée"
                      value={
                        (docColorPrefs.accentColor || DEFAULT_DOCUMENT_ACCENT_COLOR).startsWith('#')
                          ? docColorPrefs.accentColor || DEFAULT_DOCUMENT_ACCENT_COLOR
                          : '#c8102e'
                      }
                      onChange={(e) => handleApplyColorToAll(e.target.value)}
                      style={{
                        width: '22px',
                        height: '18px',
                        padding: 0,
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '4px',
                        background: 'transparent',
                        cursor: 'pointer',
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    className="sr-btn-ghost"
                    style={{ height: '24px', fontSize: '11px', color: 'var(--accent-hover)' }}
                    onClick={() => {
                      handleApplyColorToAll(
                        docColorPrefs.accentColor || DEFAULT_DOCUMENT_ACCENT_COLOR,
                      );
                      setDocColorPopoverOpen(false);
                    }}
                  >
                    Appliquer à toutes les annexes
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <div
          className="sr-chip-tabs"
          style={{ padding: '2px' }}
          title="Espacement vertical entre les blocs du carnet"
        >
          {(
            [
              { id: 'serre', label: 'Serré' },
              { id: 'normal', label: 'Normal' },
              { id: 'aere', label: 'Aéré' },
            ] as const
          ).map((sp) => (
            <button
              key={sp.id}
              type="button"
              data-active={carnetSpacing === sp.id}
              onClick={() => {
                setCarnetSpacing(sp.id);
                try {
                  localStorage.setItem('sr-carnet-spacing', sp.id);
                } catch {
                  // Ignore storage quota errors
                }
              }}
              className="sr-chip-tab"
              style={{ fontSize: '11px', padding: '4px 7px' }}
            >
              {sp.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="sr-btn-secondary"
          style={{ height: '28px', fontSize: '11.5px', padding: '0 9px' }}
          onClick={handleExportMarkdown}
        >
          <Download size={12} />
          <span>.md</span>
        </button>

        <button
          type="button"
          className="btn-icon"
          style={{ width: '28px', height: '28px' }}
          onClick={onResetSample}
          title="Recharger le carnet d'exemple"
          aria-label="Réinitialiser le carnet"
        >
          <RotateCcw size={13} />
        </button>
      </div>
      )}

      {/* Unified Contextual Menu (role="menu", SelectionBubble style) */}
      {contextMenuState?.kind === 'block' && activeContextBlock && activeContextIdx >= 0 && (
        <SrContextMenu
          anchorPosition={contextMenuAnchor}
          onClose={handleCloseContextMenu}
          installedModuleIds={installedModuleIds}
          {...buildContextProps(activeContextBlock, activeContextIdx)}
        />
      )}

      {/* Contextual Menu for Embedded Cipher / Solution inside a Markdown Block */}
      {contextMenuState?.kind === 'md-cipher' && activeMdOccurrence && (() => {
        const occ = activeMdOccurrence.occ;
        const blk = activeMdOccurrence.block;
        const clearInner =
          occ.kind === 'fence' ? occ.inner.replace(/\n$/, '') : occ.inner;
        return (
          <SrContextMenu
            anchorPosition={contextMenuAnchor}
            onClose={handleCloseContextMenu}
            blockType="cipher"
            blockLabel={`${MODULE_INFO_MAP[occ.moduleId]?.label || occ.tag} (Markdown)`}
            moduleId={occ.moduleId}
            installedModuleIds={installedModuleIds}
            settingsValues={occurrenceToSettingsValues(occ)}
            onChangeSetting={(key, val) => {
              const nextContent = applyOccurrenceSettingPatch(
                blk.content,
                occ.index,
                key,
                val,
              );
              let nextBlocks = doc.blocks.map((b) =>
                b.id === blk.id ? { ...b, content: nextContent } : b,
              );
              if (occ.moduleId === 'beale_cipher' && key === 'bookText') {
                nextBlocks = syncBealeBookTextInBlocks(nextBlocks, String(val));
              }
              onChangeDoc({ ...doc, blocks: nextBlocks });
            }}
            onChangeSettingBatch={(patch) => {
              const nextContent = applyOccurrenceSettingsBatch(
                blk.content,
                occ.index,
                patch,
              );
              let nextBlocks = doc.blocks.map((b) =>
                b.id === blk.id ? { ...b, content: nextContent } : b,
              );
              if (occ.moduleId === 'beale_cipher' && patch.bookText !== undefined) {
                nextBlocks = syncBealeBookTextInBlocks(nextBlocks, String(patch.bookText));
              }
              onChangeDoc({ ...doc, blocks: nextBlocks });
            }}
            onDownload={
              clearInner.trim()
                ? () => {
                    const occStack = getOccurrenceStack(occ);
                    setExportTarget({
                      kind: 'cipher',
                      title:
                        occStack.length > 1
                          ? occStack
                              .map((s) => (MODULE_INFO_MAP[s.moduleId]?.label || s.moduleId).split(' (')[0])
                              .join(' → ')
                          : MODULE_INFO_MAP[occ.moduleId]?.label || occ.tag,
                      filenameBase: `${occ.moduleId}-${occ.index + 1}`,
                      moduleId: occ.moduleId,
                      complementModuleId: occ.parsedOpts.complementModuleId,
                      clearText: clearInner,
                      encodeOpts: {
                        ...occ.parsedOpts,
                        key:
                          occ.parsedOpts.key ??
                          (occ.moduleId === 'vigenere' ? 'MOUSTACHE' : undefined),
                        stack: occStack.length >= 2 ? occStack : undefined,
                      },
                    });
                  }
                : undefined
            }
            downloadTitle="Exporter (PNG / SVG)…"
            annexeEnabled={enabledAnnexes.includes(occ.moduleId)}
            onToggleAnnexe={() => toggleAnnexeModule(occ.moduleId)}
            isSolutionView={Boolean(occ.parsedOpts.viewSolution)}
            onToggleSolutionView={() => {
              const nextContent = updateMarkdownCipherOccurrence(
                blk.content,
                occ.index,
                (cur) => ({
                  attrs: { view: cur.parsedOpts.viewSolution ? undefined : 'solution' },
                }),
              );
              updateBlock(blk.id, { ...blk, content: nextContent });
            }}
            currentCipher={occ.moduleId}
            onChangeCipher={(cipher) => {
              const nextContent = updateMarkdownCipherOccurrence(
                blk.content,
                occ.index,
                () => ({ moduleId: cipher }),
              );
              updateBlock(blk.id, { ...blk, content: nextContent });
            }}
            onConvertToMarkdown={() => {
              const nextContent = updateMarkdownCipherOccurrence(
                blk.content,
                occ.index,
                () => ({ unwrapToPlain: true }),
              );
              updateBlock(blk.id, { ...blk, content: nextContent });
              setContextMenuState(null);
            }}
            onEdit={() => {
              setContextMenuState(null);
              setEditingBlockId(blk.id);
            }}
            onCopyTag={() => {
              navigator.clipboard?.writeText(blk.content.slice(occ.start, occ.end));
            }}
          />
        );
      })()}

      {/* Multi-Block Selection Floating Top Toolbar (strictly >= 2 blocks) */}
      {(() => {
        const touchedFreeIds = new Set((multiSelState?.touched ?? []).map((t) => t.blockId));
        const batchFreeIds = new Set([...selectedBlockIds, ...touchedFreeIds]);
        if (selectedBlockId) batchFreeIds.add(selectedBlockId);
        const batchGeneratedIds = new Set([
          ...selectedGeneratedIds,
          ...(multiSelState?.generatedIds ?? []),
        ]);
        const batchCount = batchFreeIds.size + batchGeneratedIds.size;
        if (batchCount < 2 || typeof document === 'undefined') return null;
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
        const firstEntry = orderedEntries.find((entry) =>
          entry.kind === 'free'
            ? batchFreeIds.has(entry.block.id)
            : batchGeneratedIds.has(entry.generated.id),
        );
        const anchorEl = firstEntry
          ? firstEntry.kind === 'free'
            ? blockRefs.current[firstEntry.block.id]
            : generatedRefs.current[firstEntry.generated.id]
          : null;
        const anchorRect = anchorEl?.getBoundingClientRect();
        const rect = multiSelState?.rect ?? {
          top: anchorRect?.top ?? 120,
          left: anchorRect?.left ?? 80,
          width: anchorRect?.width ?? 240,
        };
        const barTop = Math.max(66, rect.top - 42);
        const barLeft = Math.max(12, Math.min(rect.left, vw - 460));
        const hasMdBlock =
          doc.blocks.some((block) => batchFreeIds.has(block.id) && block.type === 'markdown');
        const hasCipherCapable =
          batchGeneratedIds.size > 0 ||
          doc.blocks.some(
            (block) =>
              batchFreeIds.has(block.id) &&
              (block.type === 'markdown' || block.type === 'cipher'),
          );
        const hasMovableBlocks = batchFreeIds.size > 0;
        return createPortal(
          <div
            className="sr-multi-selection-toolbar sr-block-edit-toolbar"
            onMouseDown={(e) => {
              if ((e.target as HTMLElement | null)?.tagName !== 'INPUT') {
                e.preventDefault();
              }
            }}
            style={{
              position: 'fixed',
              top: `${barTop}px`,
              left: `${barLeft}px`,
              zIndex: 60,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '2px',
              padding: '3px 6px',
              borderRadius: '8px',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              boxShadow: 'var(--shadow-md)',
              maxWidth: 'calc(100vw - 24px)',
            }}
          >
            {batchCount >= 2 && (
              <span
                className="font-mono"
                style={{
                  fontSize: '10px',
                  fontWeight: 600,
                  color: 'var(--accent-hover)',
                  padding: '0 5px',
                }}
              >
                {batchCount} blocs
              </span>
            )}
            {hasMdBlock && (
              <>
                <button
                  type="button"
                  title="Titre 1 (#)"
                  data-active={multiSelState?.formatState?.blockType === 'h1' || undefined}
                  className="sr-role-iconbtn"
                  style={{ width: '24px', height: '24px' }}
                  onClick={() => handleMultiTransformType('h1')}
                >
                  <Heading1 size={13} />
                </button>
                <button
                  type="button"
                  title="Titre 2 (##)"
                  data-active={multiSelState?.formatState?.blockType === 'h2' || undefined}
                  className="sr-role-iconbtn"
                  style={{ width: '24px', height: '24px' }}
                  onClick={() => handleMultiTransformType('h2')}
                >
                  <Heading2 size={13} />
                </button>
                <button
                  type="button"
                  title="Liste (- )"
                  data-active={multiSelState?.formatState?.blockType === 'bullet' || undefined}
                  className="sr-role-iconbtn"
                  style={{ width: '24px', height: '24px' }}
                  onClick={() => handleMultiTransformType('bullet')}
                >
                  <List size={13} />
                </button>
                <button
                  type="button"
                  title="Citation (> )"
                  data-active={multiSelState?.formatState?.blockType === 'quote' || undefined}
                  className="sr-role-iconbtn"
                  style={{ width: '24px', height: '24px' }}
                  onClick={() => handleMultiTransformType('quote')}
                >
                  <Quote size={13} />
                </button>
                <button
                  type="button"
                  title="Bloc de code (```)"
                  data-active={multiSelState?.formatState?.blockType === 'codeblock' || undefined}
                  className="sr-role-iconbtn"
                  style={{ width: '24px', height: '24px' }}
                  onClick={() => handleMultiTransformType('codeblock')}
                >
                  <Code2 size={13} />
                </button>
                <button
                  type="button"
                  title="Gras"
                  data-active={multiSelState?.formatState?.bold || undefined}
                  className="sr-role-iconbtn"
                  style={{ width: '24px', height: '24px' }}
                  onClick={() => handleMultiInlineFormat('bold')}
                >
                  <Bold size={13} />
                </button>
                <button
                  type="button"
                  title="Italique"
                  data-active={multiSelState?.formatState?.italic || undefined}
                  className="sr-role-iconbtn"
                  style={{ width: '24px', height: '24px' }}
                  onClick={() => handleMultiInlineFormat('italic')}
                >
                  <Italic size={13} />
                </button>
                <button
                  type="button"
                  title="Souligné"
                  data-active={multiSelState?.formatState?.underline || undefined}
                  className="sr-role-iconbtn"
                  style={{ width: '24px', height: '24px' }}
                  onClick={() => handleMultiInlineFormat('underline')}
                >
                  <Underline size={13} />
                </button>
                <button
                  type="button"
                  title="Code en ligne"
                  data-active={multiSelState?.formatState?.code || undefined}
                  className="sr-role-iconbtn"
                  style={{ width: '24px', height: '24px' }}
                  onClick={() => handleMultiInlineFormat('code')}
                >
                  <Code size={13} />
                </button>
                <span style={{ width: '1px', height: '14px', background: 'var(--border-subtle)', margin: '0 3px' }} />
              </>
            )}

            <button
              type="button"
              title="Aligner à gauche"
              data-active={multiSelState?.commonAlign === 'left' || undefined}
              className="sr-role-iconbtn"
              style={{ width: '24px', height: '24px' }}
              onClick={() => handleMultiChangeAlign('left')}
            >
              <AlignLeft size={12.5} />
            </button>
            <button
              type="button"
              title="Centrer"
              data-active={multiSelState?.commonAlign === 'center' || undefined}
              className="sr-role-iconbtn"
              style={{ width: '24px', height: '24px' }}
              onClick={() => handleMultiChangeAlign('center')}
            >
              <AlignCenter size={12.5} />
            </button>
            <button
              type="button"
              title="Aligner à droite"
              data-active={multiSelState?.commonAlign === 'right' || undefined}
              className="sr-role-iconbtn"
              style={{ width: '24px', height: '24px' }}
              onClick={() => handleMultiChangeAlign('right')}
            >
              <AlignRight size={12.5} />
            </button>

            <div style={{ position: 'relative' }}>
              <button
                type="button"
                title="Couleur du texte"
                data-active={multiToolbarSubmenu === 'color' || undefined}
                className="sr-role-iconbtn"
                style={{ width: '24px', height: '24px' }}
                onClick={() => setMultiToolbarSubmenu((s) => (s === 'color' ? null : 'color'))}
              >
                <Palette size={12.5} />
              </button>
              {multiToolbarSubmenu === 'color' && (
                <SrMenuSubmenu
                  ariaLabel="Couleur des blocs sélectionnés"
                  placement="bottom-left"
                  minWidth={154}
                  padding={5}
                >
                  {SR_TEXT_COLORS.map((c) => (
                    <button
                      key={c.id}
                      role="menuitem"
                      type="button"
                      className="sr-role-menuitem"
                      style={{ minHeight: '28px', fontSize: '12.5px' }}
                      onClick={() => handleMultiApplyColor(c.color)}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            width: '12px',
                            height: '12px',
                            borderRadius: '50%',
                            background: c.id === 'default' ? 'var(--text-primary)' : c.color,
                            border: '1px solid var(--border-subtle)',
                          }}
                        />
                        <span>{c.label}</span>
                      </span>
                    </button>
                  ))}
                </SrMenuSubmenu>
              )}
            </div>

            {hasCipherCapable && (
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  title="Chiffrer la sélection"
                  data-active={multiToolbarSubmenu === 'cipher' || undefined}
                  className="sr-role-iconbtn"
                  style={{ width: '24px', height: '24px' }}
                  onClick={() => setMultiToolbarSubmenu((s) => (s === 'cipher' ? null : 'cipher'))}
                >
                  <Lock size={12.5} />
                </button>
                {multiToolbarSubmenu === 'cipher' && (
                  <CipherPickerSubmenu
                    placement="bottom-left"
                    installedModuleIds={installedModuleIds}
                    onSelectCipher={(cId) => handleBatchChangeCipher(cId)}
                  />
                )}
              </div>
            )}

            {hasMovableBlocks && (
              <>
                <button
                  type="button"
                  title="Monter la sélection"
                  className="sr-role-iconbtn"
                  style={{ width: '24px', height: '24px' }}
                  onClick={() => handleMoveSelected(-1)}
                >
                  <MoveUp size={13} />
                </button>
                <button
                  type="button"
                  title="Descendre la sélection"
                  className="sr-role-iconbtn"
                  style={{ width: '24px', height: '24px' }}
                  onClick={() => handleMoveSelected(1)}
                >
                  <MoveDown size={13} />
                </button>
                <button
                  type="button"
                  title="Dupliquer la sélection"
                  className="sr-role-iconbtn"
                  style={{ width: '24px', height: '24px' }}
                  onClick={handleDuplicateSelected}
                >
                  <Copy size={13} />
                </button>
              </>
            )}

            <span style={{ width: '1px', height: '14px', background: 'var(--border-subtle)', margin: '0 3px' }} />

            <button
              type="button"
              title="Supprimer la sélection (Suppr)"
              data-danger="true"
              className="sr-role-iconbtn"
              style={{ width: '24px', height: '24px', color: '#EF4444' }}
              onClick={handleMultiDelete}
            >
              <Trash2 size={13} />
            </button>

            <button
              type="button"
              title="Fermer la barre"
              className="sr-role-iconbtn"
              style={{ width: '22px', height: '24px' }}
              onClick={() => {
                window.getSelection()?.removeAllRanges();
                setMultiSelState(null);
                setMultiToolbarSubmenu(null);
                clearBlockSelection();
              }}
            >
              <X size={12} />
            </button>
          </div>,
          document.body,
        );
      })()}

      {/* Unified Notion Selection Bubble (role="menu" Actions sur le texte sélectionné) */}
      <SrSelectionBubble
        visible={Boolean(bubbleState) && !hasBatchSelection}
        position={bubbleState?.position ?? null}
        formatState={bubbleState?.formatState}
        installedModuleIds={installedModuleIds}
        currentAlign={
          bubbleState
            ? doc.blocks.find((blk) => blk.id === bubbleState.blockId)?.textAlign || 'left'
            : 'left'
        }
        onClose={() => setBubbleState(null)}
        onFormat={(action) => {
          if (bubbleState) handleMarkdownInlineFormat(bubbleState.blockId, action);
        }}
        onTransformTextType={(type) => {
          if (bubbleState) handleMarkdownTransformType(bubbleState.blockId, type);
        }}
        onWrapInlineCipher={(moduleId) => {
          if (bubbleState) handleMarkdownWrapCipher(bubbleState.blockId, moduleId);
        }}
        onUnwrapCipher={() => {
          if (bubbleState) handleMarkdownUnwrapCipher(bubbleState.blockId);
        }}
        onToggleCipherSolution={() => {
          if (bubbleState) handleMarkdownToggleCipherSolution(bubbleState.blockId);
        }}
        onChangeAlign={(align) => {
          if (!bubbleState) return;
          const b = doc.blocks.find((blk) => blk.id === bubbleState.blockId);
          if (b) updateBlock(b.id, { ...b, textAlign: align });
        }}
      />


      <AnnexeDrawer
        isOpen={annexeOpen}
        onClose={() => setAnnexeOpen(false)}
        enabledAnnexes={enabledAnnexes}
        detectedModuleIds={detectedModuleIds}
        detectedModuleOptions={detectedModuleOptions}
        docColorPrefs={docColorPrefs}
        onChangeDocColorPrefs={handleChangeDocColorPrefs}
        onApplyColorToAll={handleApplyColorToAll}
        annexeBlocksMap={annexeBlocksMap}
        onChangeAnnexeConfig={handleChangeAnnexeConfigByModule}
        onToggleAnnexe={toggleAnnexeModule}
        onEnableDetected={() => {
          const existingSet = new Set<string>(enabledAnnexes);
          const missing = detectedModuleIds.filter((id) => !existingSet.has(id));
          const added = missing.map((id) => buildAnnexeBlock(id, { pinned: false }));
          onChangeDoc({
            ...doc,
            dismissedAnnexes: [],
            blocks: [...doc.blocks, ...added],
          });
        }}
        onClearAll={() => {
          const nonAnnexe = doc.blocks.filter((b) => b.type !== 'annexe');
          const nextBlocks: CarnetBlock[] =
            nonAnnexe.length > 0
              ? nonAnnexe
              : [
                  {
                    id: `blk_${Date.now()}`,
                    type: 'markdown',
                    stageTag: 'Note',
                    content: '',
                  },
                ];
            onChangeDoc({
            ...doc,
            dismissedAnnexes: Array.from(
              new Set([...(doc.dismissedAnnexes ?? []), ...detectedModuleIds]),
            ),
            blocks: nextBlocks,
          });
        }}
      />

      <CodeExportModal
        target={exportTarget}
        onClose={() => setExportTarget(null)}
      />
    </div>
  );
}
