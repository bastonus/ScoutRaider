/**
 * CipherEditPopup.tsx — Popup d'édition minimaliste et unifiée pour TOUS les blocs chiffrés
 * (blocs chiffrés dédiés, pastilles/blocs Markdown inline, et phrases générées par la carte).
 *
 * - Poignée 6 points dans un carré arrondi en marge gauche (absente sur codes graphiques).
 * - Textes longs : les boutons [Code ▼] [Paramètres] [Trash] flottent à droite pour que le texte
 *   occupe toute la largeur dès la deuxième ligne.
 * - Condensation automatique avec dégradé sur les cartes non actives (y compris le texte en clair
 *   lorsqu'une étape intermédiaire est ouverte) ; un clic déplie la carte et replie les autres.
 * - Entre deux cartes : flèche visible qui se transforme au survol en bouton "+ Chaîner un code".
 * - Code unique non-graphique : bouton permanent "+ Chaîner avec un autre code" sous la carte.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  GripHorizontal,
  GripVertical,
  Lock,
  Maximize2,
  Minimize2,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  MODULE_INFO_MAP,
  encodeCipherStack,
  getCipherNature,
  getDefaultOptionsForStackStep,
  getModuleSettingsSchema,
  normalizeCipherStackOrdering,
  type CipherStackStepInput,
  type EncodeOptions,
  type ImplementedModuleId,
  type ModuleSettingsValues,
} from '../../logic/ModuleEngine';
import type { CarnetViewMode } from '../../logic/carnetTypes';
import { CipherPickerSubmenu, SrModuleSettingsForm } from '../ui/ContextMenuLibrary';
import { BlockDropIndicator } from '../textual/BlockGutter';

export interface CipherEditPopupAction {
  label: string;
  onClick: () => void;
  title?: string;
}

export interface CipherEditPopupProps {
  isOpen: boolean;
  anchorEl: HTMLElement | null;
  moduleId: ImplementedModuleId;
  complementModuleId?: ImplementedModuleId;
  cipherStack?: CipherStackStepInput[];
  installedModuleIds?: ImplementedModuleId[];
  clearText: string;
  onChangeClearText?: (next: string) => void;
  encodeOpts: EncodeOptions;
  settingsValues: ModuleSettingsValues;
  effectiveView: Exclude<CarnetViewMode, 'raw'>;
  textAlign?: 'left' | 'center' | 'right';
  textColor?: string;
  defaultParamsOpen?: boolean;
  renderClearEditor?: () => React.ReactNode;
  extraSection?: React.ReactNode;
  headerActions?: CipherEditPopupAction[];
  onChangeSetting: (key: string, value: string | number | boolean) => void;
  onChangeSettingBatch?: (patch: Record<string, string | number | boolean>) => void;
  onAddStackStep?: (moduleId: ImplementedModuleId, insertAfterIdx?: number) => void;
  onChangeStepModule?: (idx: number, moduleId: ImplementedModuleId) => void;
  onUpdateStackStep?: (idx: number, patch: Record<string, string | number | boolean>) => void;
  onRemoveStackStep?: (idx: number) => void;
  onReorderStack?: (nextStack: CipherStackStepInput[]) => void;
  onOpenMenu?: (pos: { x: number; y: number }) => void;
  onConvertToPlain?: () => void;
  onDownloadSvg?: () => void;
  onDelete?: () => void;
  onClose: () => void;
}

function buildStepValues(
  step: CipherStackStepInput,
  blockValues: ModuleSettingsValues,
  isSingle: boolean,
): ModuleSettingsValues {
  const defaults = getDefaultOptionsForStackStep(step.moduleId);
  const raw = isSingle
    ? { ...defaults, ...blockValues, ...(step.options ?? {}) }
    : { ...defaults, ...(step.options ?? {}) };
  const out: ModuleSettingsValues = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      out[k] = v;
    }
  }
  return out;
}

function HorizontalScrollRow({ children }: { children: React.ReactNode }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const autoScrollTimerRef = useRef<number | null>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const stopAutoScroll = () => {
    if (autoScrollTimerRef.current !== null) {
      window.clearInterval(autoScrollTimerRef.current);
      autoScrollTimerRef.current = null;
    }
  };

  const updateScrollEdges = () => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 2);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  };

  useEffect(() => {
    updateScrollEdges();
    const raf = requestAnimationFrame(updateScrollEdges);
    const el = scrollerRef.current;
    const ro = typeof ResizeObserver !== 'undefined' && el ? new ResizeObserver(updateScrollEdges) : null;
    if (el && ro) ro.observe(el);
    window.addEventListener('resize', updateScrollEdges);
    window.addEventListener('dragend', stopAutoScroll);
    return () => {
      cancelAnimationFrame(raf);
      stopAutoScroll();
      ro?.disconnect();
      window.removeEventListener('resize', updateScrollEdges);
      window.removeEventListener('dragend', stopAutoScroll);
    };
  }, [children]);

  return (
    <div
      onDragOver={(e) => {
        const el = scrollerRef.current;
        if (!el) return;
        e.preventDefault();
        const r = el.getBoundingClientRect();
        const edgeZone = 44;
        const dir =
          e.clientX < r.left + edgeZone ? -1 : e.clientX > r.right - edgeZone ? 1 : 0;
        if (dir === 0) {
          stopAutoScroll();
          return;
        }
        if (autoScrollTimerRef.current === null) {
          el.scrollLeft += dir * 10;
          autoScrollTimerRef.current = window.setInterval(() => {
            if (scrollerRef.current) scrollerRef.current.scrollLeft += dir * 10;
          }, 24);
        }
      }}
      onDragLeave={stopAutoScroll}
      onDrop={stopAutoScroll}
      style={{
        position: 'relative',
        borderRadius: '11px',
        overflow: 'hidden',
      }}
    >
      <div
        ref={scrollerRef}
        onScroll={updateScrollEdges}
        className="sr-no-scrollbar"
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'stretch',
          gap: 0,
          overflowX: 'auto',
          overflowY: 'hidden',
          flexWrap: 'nowrap',
          scrollbarWidth: 'none',
        }}
      >
        {children}
      </div>
      {canLeft && (
        <>
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              bottom: 0,
              width: '36px',
              background: 'linear-gradient(to right, rgba(0, 0, 0, 0.62), transparent)',
              pointerEvents: 'none',
              zIndex: 8,
            }}
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              scrollerRef.current?.scrollBy({ left: -180, behavior: 'smooth' });
            }}
            title="Faire défiler vers la gauche"
            aria-label="Faire défiler vers la gauche"
            style={{
              position: 'absolute',
              left: '6px',
              top: '50%',
              transform: 'translateY(-50%)',
              width: '22px',
              height: '22px',
              borderRadius: '9999px',
              border: 'none',
              background: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              zIndex: 10,
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.35)',
            }}
          >
            <ArrowLeft size={12} />
          </button>
        </>
      )}
      {canRight && (
        <>
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              right: 0,
              top: 0,
              bottom: 0,
              width: '36px',
              background: 'linear-gradient(to left, rgba(0, 0, 0, 0.62), transparent)',
              pointerEvents: 'none',
              zIndex: 8,
            }}
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              scrollerRef.current?.scrollBy({ left: 180, behavior: 'smooth' });
            }}
            title="Faire défiler vers la droite"
            aria-label="Faire défiler vers la droite"
            style={{
              position: 'absolute',
              right: '6px',
              top: '50%',
              transform: 'translateY(-50%)',
              width: '22px',
              height: '22px',
              borderRadius: '9999px',
              border: 'none',
              background: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              zIndex: 10,
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.35)',
            }}
          >
            <ArrowRight size={12} />
          </button>
        </>
      )}
    </div>
  );
}

function VerticalScrollColumn({
  children,
  maxHeight,
  fillHeight = false,
}: {
  children: React.ReactNode;
  maxHeight: number;
  fillHeight?: boolean;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const autoScrollTimerRef = useRef<number | null>(null);
  const [canUp, setCanUp] = useState(false);
  const [canDown, setCanDown] = useState(false);

  const stopAutoScroll = () => {
    if (autoScrollTimerRef.current !== null) {
      window.clearInterval(autoScrollTimerRef.current);
      autoScrollTimerRef.current = null;
    }
  };

  const updateScrollEdges = () => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanUp(el.scrollTop > 2);
    setCanDown(el.scrollTop + el.clientHeight < el.scrollHeight - 2);
  };

  useEffect(() => {
    updateScrollEdges();
    const raf = requestAnimationFrame(updateScrollEdges);
    const el = scrollerRef.current;
    const ro = typeof ResizeObserver !== 'undefined' && el ? new ResizeObserver(updateScrollEdges) : null;
    if (el && ro) ro.observe(el);
    window.addEventListener('resize', updateScrollEdges);
    window.addEventListener('dragend', stopAutoScroll);
    return () => {
      cancelAnimationFrame(raf);
      stopAutoScroll();
      ro?.disconnect();
      window.removeEventListener('resize', updateScrollEdges);
      window.removeEventListener('dragend', stopAutoScroll);
    };
  }, [children]);

  return (
    <div
      onDragOver={(e) => {
        const el = scrollerRef.current;
        if (!el) return;
        e.preventDefault();
        const r = el.getBoundingClientRect();
        const edgeZone = 36;
        const dir =
          e.clientY < r.top + edgeZone ? -1 : e.clientY > r.bottom - edgeZone ? 1 : 0;
        if (dir === 0) {
          stopAutoScroll();
          return;
        }
        if (autoScrollTimerRef.current === null) {
          el.scrollTop += dir * 8;
          autoScrollTimerRef.current = window.setInterval(() => {
            if (scrollerRef.current) scrollerRef.current.scrollTop += dir * 8;
          }, 24);
        }
      }}
      onDragLeave={stopAutoScroll}
      onDrop={stopAutoScroll}
      style={{
        position: 'relative',
        borderRadius: '11px',
        overflow: 'hidden',
        maxHeight: `${maxHeight}px`,
        ...(fillHeight ? { height: '100%' } : {}),
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        ref={scrollerRef}
        onScroll={updateScrollEdges}
        className="sr-no-scrollbar"
        style={{
          display: 'flex',
          flexDirection: 'column',
          overflowY: 'auto',
          overflowX: 'hidden',
          scrollbarWidth: 'none',
        }}
      >
        {children}
      </div>
      {canUp && (
        <>
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: '32px',
              background: 'linear-gradient(to bottom, rgba(0, 0, 0, 0.62), transparent)',
              pointerEvents: 'none',
              zIndex: 8,
            }}
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              scrollerRef.current?.scrollBy({ top: -120, behavior: 'smooth' });
            }}
            title="Faire défiler vers le haut"
            aria-label="Faire défiler vers le haut"
            style={{
              position: 'absolute',
              top: '6px',
              left: '50%',
              transform: 'translateX(-50%)',
              width: '22px',
              height: '22px',
              borderRadius: '9999px',
              border: 'none',
              background: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              zIndex: 10,
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.35)',
            }}
          >
            <ArrowUp size={12} />
          </button>
        </>
      )}
      {canDown && (
        <>
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: '32px',
              background: 'linear-gradient(to top, rgba(0, 0, 0, 0.62), transparent)',
              pointerEvents: 'none',
              zIndex: 8,
            }}
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              scrollerRef.current?.scrollBy({ top: 120, behavior: 'smooth' });
            }}
            title="Faire défiler vers le bas"
            aria-label="Faire défiler vers le bas"
            style={{
              position: 'absolute',
              bottom: '6px',
              left: '50%',
              transform: 'translateX(-50%)',
              width: '22px',
              height: '22px',
              borderRadius: '9999px',
              border: 'none',
              background: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              zIndex: 10,
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.35)',
            }}
          >
            <ArrowDown size={12} />
          </button>
        </>
      )}
    </div>
  );
}

export default function CipherEditPopup({
  isOpen,
  anchorEl,
  moduleId,
  cipherStack,
  installedModuleIds,
  clearText,
  onChangeClearText,
  encodeOpts,
  settingsValues,
  textAlign = 'left',
  renderClearEditor,
  extraSection,
  onChangeSetting,
  onChangeSettingBatch,
  onAddStackStep,
  onChangeStepModule,
  onUpdateStackStep,
  onRemoveStackStep,
  onReorderStack,
  onOpenMenu,
  onConvertToPlain,
  onDelete,
  onClose,
}: CipherEditPopupProps) {
  const stackWrapRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const undoTimerRef = useRef<number | null>(null);

  const [expandedCardIdx, setExpandedCardIdx] = useState<number>(0);
  const [hoveredDeleteIdx, setHoveredDeleteIdx] = useState<number | null>(null);
  const [hoveredLockedIdx, setHoveredLockedIdx] = useState<number | null>(null);
  const [hoveredConnector, setHoveredConnector] = useState<{ idx: number; offsetX: number } | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverInfo, setDragOverInfo] = useState<{ idx: number; pos: 'before' | 'after' } | null>(null);
  const [undoToast, setUndoToast] = useState<{
    prevStack: CipherStackStepInput[];
    label: string;
  } | null>(null);

  const [paramsPopupState, setParamsPopupState] = useState<{
    idx: number;
    left: number;
    top?: number;
    bottom?: number;
  } | null>(null);

  const [pickerState, setPickerState] = useState<{
    mode: 'change' | 'stack';
    idx: number;
    left: number;
    top?: number;
    bottom?: number;
    maxHeight: number;
    openAbove: boolean;
  } | null>(null);

  const [pos, setPos] = useState<{
    left: number;
    top?: number;
    bottom?: number;
    width: number;
    maxHeight: number;
    isPlacedBelow: boolean;
  }>({
    left: 24,
    top: 110,
    width: 660,
    maxHeight: 620,
    isPlacedBelow: true,
  });

  const normalizedStack = useMemo<CipherStackStepInput[]>(() => {
    if (cipherStack && cipherStack.length >= 2) {
      return normalizeCipherStackOrdering(cipherStack);
    }
    return [{ moduleId, options: encodeOpts }];
  }, [cipherStack, moduleId, encodeOpts]);

  const isStacked = normalizedStack.length > 1;
  const lastStep = normalizedStack[normalizedStack.length - 1];
  const isLastGraphic =
    getCipherNature(lastStep.moduleId, lastStep.options) === 'graphic';

  const intermediateOutputs = useMemo(() => {
    if (!isStacked) return [];
    const outs: string[] = [];
    for (let i = 0; i < normalizedStack.length - 1; i++) {
      if (!clearText) {
        outs.push('');
      } else {
        const res = encodeCipherStack(clearText, normalizedStack.slice(0, i + 1));
        outs.push(res.hybrid.textOutput);
      }
    }
    return outs;
  }, [isStacked, normalizedStack, clearText]);

  const activeRawText =
    expandedCardIdx === 0
      ? clearText
      : expandedCardIdx > 0
        ? (intermediateOutputs[expandedCardIdx - 1] ?? '')
        : '';
  const estimatedActiveLines = Math.max(
    1,
    activeRawText ? activeRawText.split('\n').length : 1,
    Math.ceil(activeRawText.length / 68),
  );
  const estimatedActiveCardH = Math.max(48, estimatedActiveLines * 22 + 28);
  // Empiler les autres cartes horizontalement avant d'introduire un scroll interne si le texte actif est grand
  const verticalCardsNeeded =
    estimatedActiveCardH + (normalizedStack.length - 1) * 80 + (normalizedStack.length - 1) * 14 + 80;
  const useHorizontalIntermediates =
    normalizedStack.length >= 3 && pos.maxHeight < verticalCardsNeeded;
  const condensedRowCount = isStacked
    ? useHorizontalIntermediates
      ? 1
      : normalizedStack.length - 1
    : 0;
  const connectorOverhead = isStacked
    ? (useHorizontalIntermediates ? 1 : normalizedStack.length - 1) * 14
    : 0;
  const pillOverhead = 40 + (!isLastGraphic && onAddStackStep ? 36 : 0);
  const activeCardMaxHeight = Math.max(
    84,
    pos.maxHeight -
      condensedRowCount * (useHorizontalIntermediates ? 104 : 80) -
      connectorOverhead -
      pillOverhead -
      16,
  );

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setExpandedCardIdx(0);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || renderClearEditor || expandedCardIdx !== 0) return;
    const ta = textareaRef.current;
    if (!ta) return;
    ta.focus();
    const len = ta.value.length;
    ta.setSelectionRange(len, len);
  }, [isOpen, renderClearEditor, expandedCardIdx]);

  useEffect(() => {
    if (!isOpen || renderClearEditor) return;
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight}px`;
  }, [isOpen, clearText, renderClearEditor, expandedCardIdx]);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const recompute = () => {
      const r = anchorEl?.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const baseWidth = r ? Math.max(r.width, 660) : 660;
      const width = Math.min(baseWidth, 880, vw - 48);
      const left = Math.max(36, Math.min(r ? r.left : 48, vw - width - 12));
      // Trouver le conteneur scrollable du document (déjà situé sous PageModeToolbar et au-dessus de Solutions Alt+S)
      let scrollEl: HTMLElement | null = anchorEl?.parentElement ?? null;
      while (scrollEl && scrollEl !== document.body) {
        const ov = window.getComputedStyle(scrollEl).overflowY;
        if (ov === 'auto' || ov === 'scroll') break;
        scrollEl = scrollEl.parentElement;
      }
      const paneRect =
        scrollEl && scrollEl !== document.body
          ? scrollEl.getBoundingClientRect()
          : document.querySelector<HTMLElement>('[data-textual-pane="true"]')?.getBoundingClientRect();

  const minTop = Math.max(72, Math.round((paneRect?.top ?? 60) + 12));
      const safeBottom = Math.min(vh - 20, Math.round((paneRect?.bottom ?? vh) - 12));
      const maxViewportH = Math.max(220, safeBottom - minTop);
      const max50H = Math.round(maxViewportH * 0.5);

      const spaceBelow = r ? safeBottom - r.bottom - 8 : maxViewportH * 0.5;
      const spaceAbove = r ? r.top - minTop - 8 : maxViewportH * 0.5;
      const hasRoomBelow = spaceBelow >= 160;
      const hasRoomAbove = spaceAbove >= 160;
      const estimatedPopupH =
        estimatedActiveCardH +
        (isStacked ? Math.min(normalizedStack.length - 1, 2) * 90 + 24 : 0) +
        84;
      const activeNeedsHalfScreen = estimatedPopupH > Math.max(spaceBelow, spaceAbove);

      if (hasRoomBelow && (spaceBelow >= spaceAbove || spaceBelow >= 220)) {
        const neededH = activeNeedsHalfScreen
          ? max50H
          : Math.min(max50H, Math.max(spaceBelow, isStacked ? 320 : 220));
        const maxHeight = Math.min(max50H, Math.max(160, neededH));
        const idealTop = (r?.bottom ?? minTop) + 8;
        const clampedTop = Math.max(minTop, Math.min(idealTop, safeBottom - maxHeight));
        setPos({ left, top: clampedTop, width, maxHeight, isPlacedBelow: true });
      } else if (hasRoomAbove) {
        const neededH = activeNeedsHalfScreen
          ? max50H
          : Math.min(max50H, Math.max(spaceAbove, isStacked ? 320 : 220));
        const maxHeight = Math.min(max50H, Math.max(160, neededH));
        const idealBottom = vh - (r?.top ?? 240) + 8;
        const minBottom = Math.max(20, vh - safeBottom);
        const maxBottom = Math.max(minBottom, vh - minTop - maxHeight);
        const clampedBottom = Math.max(minBottom, Math.min(idealBottom, maxBottom));
        setPos({ left, bottom: clampedBottom, width, maxHeight, isPlacedBelow: false });
      } else {
        // Bloc très grand : prendre au max la moitié (50%), aligné en haut s'il y a plus de place au-dessus de la moitié, sinon en bas
        const maxHeight = Math.max(180, max50H);
        const preferTop = spaceAbove >= spaceBelow || (r ? r.top - minTop > maxViewportH * 0.5 : true);
        if (preferTop) {
          setPos({ left, top: minTop, width, maxHeight, isPlacedBelow: false });
        } else {
          const minBottom = Math.max(20, vh - safeBottom);
          setPos({ left, bottom: minBottom, width, maxHeight, isPlacedBelow: false });
        }
      }
    };
    recompute();
    const raf = requestAnimationFrame(recompute);
    window.addEventListener('resize', recompute);
    window.addEventListener('scroll', recompute, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', recompute);
      window.removeEventListener('scroll', recompute, true);
    };
  }, [isOpen, anchorEl, clearText, normalizedStack.length, expandedCardIdx, estimatedActiveCardH]);

  useEffect(() => {
    if (!pickerState && !paramsPopupState) return;
    const onOutsideSubPopup = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          '[data-sr-cipher-edit-portal="true"], [data-sr-card-controls="true"], [role="menu"], [role="listbox"], [data-sr-font-picker-menu="true"]',
        )
      ) {
        return;
      }
      setPickerState(null);
      setParamsPopupState(null);
    };
    document.addEventListener('mousedown', onOutsideSubPopup, true);
    return () => document.removeEventListener('mousedown', onOutsideSubPopup, true);
  }, [pickerState, paramsPopupState]);

  useEffect(() => {
    if (!isOpen) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          '[role="menu"], [role="listbox"], [data-sr-font-picker-menu="true"], [data-sr-cipher-edit-portal="true"], .sr-popup-backdrop, .sr-export-modal',
        )
      ) {
        return;
      }
      if (
        (anchorEl && anchorEl.contains(target as Node)) ||
        (stackWrapRef.current && stackWrapRef.current.contains(target as Node))
      ) {
        return;
      }
      onClose();
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [isOpen, anchorEl, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const isPlacedBelow = pos.isPlacedBelow;
  const marginGutterPx = 30;

  const openPickerFromRect = (
    mode: 'change' | 'stack',
    idx: number,
    r: DOMRect,
    alignRight = false,
  ) => {
    setParamsPopupState(null);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pickerW = 305;
    const left = alignRight
      ? Math.max(12, Math.min(r.right - pickerW, vw - pickerW - 12))
      : Math.max(12, Math.min(r.left, vw - pickerW - 12));
    const spaceBelow = vh - r.bottom - 16;
    const spaceAbove = r.top - 16;
    const openAbove = spaceBelow < 300 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(160, Math.min(380, (openAbove ? spaceAbove : spaceBelow) - 16));
    setPickerState((curr) =>
      curr?.mode === mode && curr.idx === idx
        ? null
        : {
            mode,
            idx,
            left,
            maxHeight,
            openAbove,
            ...(openAbove ? { bottom: Math.max(12, vh - r.top + 6) } : { top: r.bottom + 6 }),
          },
    );
  };

  const triggerRemoveWithUndo = (idx: number, stepLabel: string) => {
    const snapshot = normalizedStack.map((s) => ({
      moduleId: s.moduleId,
      options: s.options ? { ...s.options } : undefined,
    }));
    setPickerState(null);
    setParamsPopupState(null);
    if (isStacked && onRemoveStackStep) {
      onRemoveStackStep(idx);
      setExpandedCardIdx((curr) => {
        if (curr === -1) return -1;
        const nextLen = Math.max(1, normalizedStack.length - 1);
        if (curr === idx) return Math.min(idx, nextLen - 1);
        if (curr > idx) return curr - 1;
        return curr;
      });
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      setUndoToast({ prevStack: snapshot, label: stepLabel });
      undoTimerRef.current = window.setTimeout(() => setUndoToast(null), 5000);
    } else if (onConvertToPlain) {
      onConvertToPlain();
    } else {
      onDelete?.();
    }
  };

  const handleCardDrop = (fromIdx: number, targetIdx: number, dropPos: 'before' | 'after') => {
    if (!onReorderStack) return;
    const fromIsGraphic =
      getCipherNature(normalizedStack[fromIdx].moduleId, normalizedStack[fromIdx].options) === 'graphic';
    const targetIsGraphic =
      getCipherNature(normalizedStack[targetIdx].moduleId, normalizedStack[targetIdx].options) === 'graphic';
    if (fromIsGraphic || targetIsGraphic) return;

    let insertIdx = dropPos === 'before' ? targetIdx : targetIdx + 1;
    if (fromIdx < insertIdx) insertIdx -= 1;
    if (insertIdx === fromIdx) return;

    const next = [...normalizedStack];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(insertIdx, 0, moved);
    onReorderStack(normalizeCipherStackOrdering(next));
    setExpandedCardIdx((curr) => {
      if (curr < 0) return curr;
      if (curr === fromIdx) return insertIdx;
      if (fromIdx < curr && insertIdx >= curr) return curr - 1;
      if (fromIdx > curr && insertIdx <= curr) return curr + 1;
      return curr;
    });
  };

  const cardStyle: React.CSSProperties = {
    position: 'relative',
    borderRadius: '11px',
    background: 'var(--bg-elevated)',
    border: '1px solid var(--border-strong)',
    boxShadow: 'none',
    padding: '8px 10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  };

  const renderCodeButton = (
    idx: number,
    stLabel: string,
    fullWidth = false,
  ) => (
    <button
      type="button"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        if (onChangeStepModule) {
          openPickerFromRect('change', idx, r, true);
        } else {
          onOpenMenu?.({ x: r.left, y: r.bottom + 4 });
        }
      }}
      title="Changer de code"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: fullWidth ? 'space-between' : 'center',
        gap: '4px',
        height: '24px',
        padding: '0 10px',
        borderRadius: '9999px',
        background: idx === 0 ? '#2563eb' : '#ffffff',
        border: 'none',
        color: idx === 0 ? '#ffffff' : '#111827',
        fontSize: '11.5px',
        fontWeight: 600,
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        ...(fullWidth ? { flex: 1, minWidth: 0 } : {}),
      }}
    >
      <span style={fullWidth ? { overflow: 'hidden', textOverflow: 'ellipsis' } : undefined}>
        {stLabel}
      </span>
      <ChevronDown size={12} style={{ flexShrink: 0 }} />
    </button>
  );

  const renderParamsButton = (
    idx: number,
    schema: ReturnType<typeof getModuleSettingsSchema>,
  ) =>
    schema.length > 0 ? (
      <button
        type="button"
        onClick={(e) => {
          setPickerState(null);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('textual:close-menus', { detail: { except: 'cipher-edit-params' } }),
            );
          }
          const r = e.currentTarget.getBoundingClientRect();
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const popW = 340;
          const left = Math.max(12, Math.min(r.right - popW, vw - popW - 12));
          const openAbove = vh - r.bottom - 16 < 300 && r.top - 16 > vh - r.bottom - 16;
          setParamsPopupState((curr) =>
            curr?.idx === idx
              ? null
              : {
                  idx,
                  left,
                  ...(openAbove
                    ? { bottom: Math.max(12, vh - r.top + 6) }
                    : { top: r.bottom + 6 }),
                },
          );
        }}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          height: '24px',
          padding: '0 9px',
          borderRadius: '9999px',
          border: 'none',
          background: paramsPopupState?.idx === idx ? 'var(--bg-hover)' : 'var(--bg-surface)',
          color: paramsPopupState?.idx === idx ? 'var(--text-primary)' : 'var(--text-secondary)',
          fontSize: '11.5px',
          fontWeight: 500,
          cursor: 'pointer',
          whiteSpace: 'nowrap',
        }}
      >
        <SlidersHorizontal size={12} />
        <span>Paramètres</span>
      </button>
    ) : null;

  const renderDeleteButton = (idx: number, stLabel: string) =>
    (isStacked ? Boolean(onRemoveStackStep) : Boolean(onConvertToPlain || onDelete)) ? (
      <button
        type="button"
        onMouseEnter={() => setHoveredDeleteIdx(idx)}
        onMouseLeave={() => setHoveredDeleteIdx((c) => (c === idx ? null : c))}
        onClick={() => triggerRemoveWithUndo(idx, stLabel)}
        title={isStacked ? 'Supprimer cette étape' : 'Supprimer le chiffrement'}
        aria-label={isStacked ? 'Supprimer cette étape' : 'Supprimer le chiffrement'}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '24px',
          height: '24px',
          padding: 0,
          borderRadius: '9999px',
          border: 'none',
          background:
            hoveredDeleteIdx === idx ? 'rgba(239, 68, 68, 0.22)' : 'var(--bg-surface)',
          color: hoveredDeleteIdx === idx ? '#ef4444' : 'var(--text-secondary)',
          cursor: 'pointer',
          transition: 'background 100ms ease, color 100ms ease',
        }}
      >
        <Trash2 size={12.5} />
      </button>
    ) : null;

  const renderExpandButton = (idx: number) => (
    <button
      type="button"
      onClick={() => setExpandedCardIdx(idx)}
      title="Déplier ce bloc"
      aria-label="Déplier ce bloc"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '24px',
        height: '24px',
        padding: 0,
        borderRadius: '9999px',
        border: 'none',
        background: '#ffffff',
        color: '#111827',
        cursor: 'pointer',
        flexShrink: 0,
      }}
    >
      <Maximize2 size={12} />
    </button>
  );

  const renderActivePillControls = (
    idx: number,
    stLabel: string,
    schema: ReturnType<typeof getModuleSettingsSchema>,
  ) => (
    <div
      data-sr-card-controls="true"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        display: 'flex',
        justifyContent: 'flex-start',
        marginBottom: '6px',
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '4px',
          minHeight: '30px',
          padding: '3px 4px',
          borderRadius: '9999px',
          border: '1px solid var(--border-strong)',
          background: 'var(--bg-elevated)',
        }}
      >
        {renderCodeButton(idx, stLabel, false)}
        {renderParamsButton(idx, schema)}
        {renderDeleteButton(idx, stLabel)}
        {isStacked && (
          <button
            type="button"
            onClick={() => setExpandedCardIdx(-1)}
            title="Replier ce bloc"
            aria-label="Replier ce bloc"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '24px',
              height: '24px',
              padding: 0,
              borderRadius: '9999px',
              border: 'none',
              background: '#ffffff',
              color: '#111827',
              cursor: 'pointer',
            }}
          >
            <Minimize2 size={12} />
          </button>
        )}
      </div>
    </div>
  );

  const renderCompactControls = (
    idx: number,
    stLabel: string,
    schema: ReturnType<typeof getModuleSettingsSchema>,
    canDragStep: boolean,
    isStepGraphic: boolean,
    compactVertical = false,
  ) => (
    <div
      data-sr-card-controls="true"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '5px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
        {!isStepGraphic && (
          <div
            draggable={canDragStep}
            onDragStart={(e) => {
              if (!canDragStep) return;
              setDragIdx(idx);
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', String(idx));
            }}
            onDragEnd={() => {
              setDragIdx(null);
              setDragOverInfo(null);
            }}
            title={canDragStep ? 'Glisser pour réordonner' : 'Étape'}
            style={{
              width: '22px',
              height: '24px',
              borderRadius: '9999px',
              background: 'var(--bg-surface)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-dim)',
              cursor: canDragStep ? 'grab' : 'default',
              flexShrink: 0,
            }}
          >
            {compactVertical ? <GripVertical size={12} /> : <GripHorizontal size={12} />}
          </div>
        )}
        {renderCodeButton(idx, stLabel, true)}
        {renderExpandButton(idx)}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '4px',
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          {renderParamsButton(idx, schema)}
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          {renderDeleteButton(idx, stLabel)}
        </div>
      </div>
    </div>
  );

  const renderRightControls = (
    idx: number,
    stLabel: string,
    schema: ReturnType<typeof getModuleSettingsSchema>,
    canDragStep: boolean,
    isStepGraphic: boolean,
  ) => (
    <div
      data-sr-card-controls="true"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        display: 'inline-flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '5px',
      }}
    >
      {!isStepGraphic && (
        <div
          draggable={canDragStep}
          onDragStart={(e) => {
            if (!canDragStep) return;
            setDragIdx(idx);
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(idx));
          }}
          onDragEnd={() => {
            setDragIdx(null);
            setDragOverInfo(null);
          }}
          title={canDragStep ? 'Glisser pour réordonner' : 'Étape'}
          style={{
            width: '22px',
            height: '24px',
            borderRadius: '9999px',
            background: 'var(--bg-surface)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-dim)',
            cursor: canDragStep ? 'grab' : 'default',
            flexShrink: 0,
          }}
        >
          <GripHorizontal size={12} />
        </div>
      )}
      {renderCodeButton(idx, stLabel, false)}
      {renderParamsButton(idx, schema)}
      {renderDeleteButton(idx, stLabel)}
      {isStacked && renderExpandButton(idx)}
    </div>
  );

  return createPortal(
    <>
      <div
        ref={stackWrapRef}
        data-no-export="true"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => {
          e.stopPropagation();
          const target = e.target as HTMLElement | null;
          if (!target?.closest('[data-sr-card-controls="true"]')) {
            setPickerState(null);
            setParamsPopupState(null);
          }
        }}
        style={{
          position: 'fixed',
          left: `${pos.left - marginGutterPx}px`,
          ...(pos.top !== undefined ? { top: `${pos.top}px` } : {}),
          ...(pos.bottom !== undefined ? { bottom: `${pos.bottom}px` } : {}),
          width: `${pos.width + marginGutterPx}px`,
          maxHeight: `${pos.maxHeight}px`,
          zIndex: 4500,
          display: 'flex',
          flexDirection: 'column',
          gap: 0,
          padding: `2px 2px 2px ${marginGutterPx}px`,
          boxSizing: 'border-box',
          animation: 'islandPopoverIn 110ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: isPlacedBelow ? 'column-reverse' : 'column',
            gap: 0,
            overflow: 'visible',
          }}
        >
        {(() => {
          const renderConnector = (idx: number, horizontal = false, leftPct = 50) => (
            <div
              onMouseEnter={(e) => {
                if (horizontal) {
                  setHoveredConnector({ idx, offsetX: 0 });
                  return;
                }
                const r = e.currentTarget.getBoundingClientRect();
                const anchorX = r.left + (r.width * leftPct) / 100;
                const minOff = -(r.width * leftPct) / 100 + 64;
                const maxOff = (r.width * (100 - leftPct)) / 100 - 64;
                const offsetX = Math.max(minOff, Math.min(maxOff, e.clientX - anchorX));
                setHoveredConnector({ idx, offsetX });
              }}
              onMouseMove={(e) => {
                if (horizontal) return;
                const r = e.currentTarget.getBoundingClientRect();
                const anchorX = r.left + (r.width * leftPct) / 100;
                const minOff = -(r.width * leftPct) / 100 + 64;
                const maxOff = (r.width * (100 - leftPct)) / 100 - 64;
                const offsetX = Math.max(minOff, Math.min(maxOff, e.clientX - anchorX));
                setHoveredConnector({ idx, offsetX });
              }}
              onMouseLeave={() => setHoveredConnector((c) => (c?.idx === idx ? null : c))}
              onClick={(e) => {
                if (!onAddStackStep) return;
                openPickerFromRect('stack', idx, e.currentTarget.getBoundingClientRect(), false);
              }}
              title={onAddStackStep ? 'Chaîner un autre code ici' : undefined}
              style={{
                ...(horizontal ? { width: '16px', flexShrink: 0 } : { height: '14px' }),
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: onAddStackStep ? 'pointer' : 'default',
                zIndex: hoveredConnector?.idx === idx ? 20 : 5,
              }}
            >
              {(() => {
                const isConnHover = hoveredConnector?.idx === idx && Boolean(onAddStackStep);
                const tx = isConnHover && !horizontal ? hoveredConnector!.offsetX : 0;
                return (
                  <span
                    style={{
                      position: 'absolute',
                      left: horizontal ? '50%' : `${leftPct}%`,
                      top: '50%',
                      transform: `translate(calc(-50% + ${tx}px), -50%)`,
                      height: '22px',
                      minWidth: '22px',
                      padding: isConnHover ? '0 10px' : '0',
                      borderRadius: '9999px',
                      background: isConnHover ? 'var(--accent-default)' : 'var(--bg-elevated)',
                      border: isConnHover ? '1px solid var(--accent-default)' : '1px solid var(--border-strong)',
                      color: isConnHover ? '#ffffff' : 'var(--text-secondary)',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: isConnHover ? '5px' : '0px',
                      whiteSpace: 'nowrap',
                      pointerEvents: 'none',
                      transition:
                        'transform 160ms cubic-bezier(0.16, 1, 0.3, 1), padding 160ms ease, background 140ms ease, border-color 140ms ease, color 140ms ease',
                    }}
                  >
                    {isConnHover ? (
                      <>
                        <Plus size={13} />
                        <span>{horizontal ? 'Chaîner' : 'Chaîner un code'}</span>
                      </>
                    ) : horizontal ? (
                      <ArrowRight size={13} />
                    ) : isPlacedBelow ? (
                      <ArrowUp size={13} />
                    ) : (
                      <ArrowDown size={13} />
                    )}
                  </span>
                );
              })()}
            </div>
          );

          const renderStepCard = (
            step: CipherStackStepInput,
            idx: number,
            compactCard = false,
            omitExternalPill = false,
            compactVertical = false,
          ) => {
            const isFirst = idx === 0;
            const stInfo = MODULE_INFO_MAP[step.moduleId];
            const stLabel = (stInfo?.label || step.moduleId).split(' (')[0];
            const schema = getModuleSettingsSchema(step.moduleId);
            const isStepGraphic = getCipherNature(step.moduleId, step.options) === 'graphic';
            const canDragStep = isStacked && !isStepGraphic && Boolean(onReorderStack);
            const showDropBefore = dragOverInfo?.idx === idx && dragOverInfo.pos === 'before' && !isStepGraphic;
            const showDropAfter = dragOverInfo?.idx === idx && dragOverInfo.pos === 'after' && !isStepGraphic;
            const isCondensed = isStacked && expandedCardIdx !== idx;
            const isActiveExpanded = !isCondensed && !compactCard;

            const cardElement = (
              <div
                onClick={(e) => {
                  if (!isStacked || !isCondensed) return;
                  const target = e.target as HTMLElement | null;
                  if (target?.closest('textarea, input, [contenteditable="true"], [data-sr-card-controls="true"]')) {
                    return;
                  }
                  setExpandedCardIdx(idx);
                }}
                style={{
                  ...cardStyle,
                  ...(compactCard
                    ? compactVertical
                      ? { width: '100%', flexShrink: 0, boxSizing: 'border-box' }
                      : { flex: '1 0 165px', minWidth: '165px', minHeight: '44px' }
                    : isCondensed
                      ? { width: 'fit-content', maxWidth: '100%', margin: '0 auto' }
                      : { flex: 1 }),
                  opacity: dragIdx === idx ? 0.55 : 1,
                  cursor: isStacked && isCondensed ? 'pointer' : undefined,
                }}
                onDragOver={(e) => {
                  if (!canDragStep || dragIdx === null || dragIdx === idx) return;
                  e.preventDefault();
                  const r = e.currentTarget.getBoundingClientRect();
                  const isBefore =
                    compactCard && !compactVertical
                      ? e.clientX < r.left + r.width / 2
                      : e.clientY < r.top + r.height / 2;
                  setDragOverInfo({ idx, pos: isBefore ? 'before' : 'after' });
                }}
                onDragLeave={() => {
                  if (dragOverInfo?.idx === idx) setDragOverInfo(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIdx !== null && canDragStep && dragOverInfo?.idx === idx) {
                    const logicalPos =
                      (!compactCard || compactVertical) && isPlacedBelow
                        ? dragOverInfo.pos === 'before'
                          ? 'after'
                          : 'before'
                        : dragOverInfo.pos;
                    handleCardDrop(dragIdx, idx, logicalPos);
                  }
                  setDragIdx(null);
                  setDragOverInfo(null);
                }}
              >
                {showDropBefore &&
                  (compactCard && !compactVertical ? (
                    <div
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        left: '-2px',
                        top: '4px',
                        bottom: '4px',
                        width: '3px',
                        borderRadius: '9999px',
                        background: 'var(--accent-default, #ABF1BA)',
                        pointerEvents: 'none',
                        zIndex: 20,
                      }}
                    />
                  ) : (
                    <BlockDropIndicator position="before" leftPx={0} />
                  ))}
                {showDropAfter &&
                  (compactCard && !compactVertical ? (
                    <div
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        right: '-2px',
                        top: '4px',
                        bottom: '4px',
                        width: '3px',
                        borderRadius: '9999px',
                        background: 'var(--accent-default, #ABF1BA)',
                        pointerEvents: 'none',
                        zIndex: 20,
                      }}
                    />
                  ) : (
                    <BlockDropIndicator position="after" leftPx={0} />
                  ))}

                {!isStepGraphic && !compactCard && !isCondensed && (
                  <div
                    draggable={canDragStep}
                    onDragStart={(e) => {
                      if (!canDragStep) return;
                      setDragIdx(idx);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', String(idx));
                    }}
                    onDragEnd={() => {
                      setDragIdx(null);
                      setDragOverInfo(null);
                    }}
                    title={canDragStep ? 'Glisser pour réordonner' : 'Étape'}
                    style={{
                      position: 'absolute',
                      left: '-28px',
                      top: '8px',
                      width: '22px',
                      height: '22px',
                      borderRadius: '6px',
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-strong)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--text-dim)',
                      cursor: canDragStep ? 'grab' : 'default',
                    }}
                  >
                    <GripVertical size={13} />
                  </div>
                )}

                {isFirst ? (
                  compactCard ? (
                    <div style={{ position: 'relative' }}>
                      {renderCompactControls(idx, stLabel, schema, canDragStep, isStepGraphic, compactVertical)}
                    </div>
                  ) : isCondensed ? (
                    <div style={{ position: 'relative' }}>
                      {renderRightControls(idx, stLabel, schema, canDragStep, isStepGraphic)}
                    </div>
                  ) : (
                  <div
                    style={{
                      position: 'relative',
                      maxHeight: `${activeCardMaxHeight}px`,
                      overflowY: 'auto',
                    }}
                  >
                    {renderClearEditor ? (
                      <div style={{ width: '100%' }}>{renderClearEditor()}</div>
                    ) : (
                      <textarea
                        ref={textareaRef}
                        rows={1}
                        value={clearText}
                        placeholder="Texte en clair…"
                        onChange={(e) => {
                          e.target.style.height = 'auto';
                          e.target.style.height = `${e.target.scrollHeight}px`;
                          onChangeClearText?.(e.target.value);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            onClose();
                          } else if (
                            e.key === 'Delete' &&
                            onDelete &&
                            (e.ctrlKey || e.metaKey || clearText.length === 0)
                          ) {
                            e.preventDefault();
                            onDelete();
                          }
                        }}
                        className="sr-notion-textarea"
                        style={{
                          width: '100%',
                          minHeight: '24px',
                          fontSize: '14.5px',
                          lineHeight: 1.5,
                          textAlign,
                          color: 'var(--text-primary)',
                          background: 'transparent',
                          border: 'none',
                          borderRadius: 0,
                          padding: 0,
                          boxSizing: 'border-box',
                          outline: 'none',
                        }}
                      />
                    )}
                  </div>
                  )
                ) : compactCard ? (
                  <div style={{ position: 'relative' }}>
                    {renderCompactControls(idx, stLabel, schema, canDragStep, isStepGraphic, compactVertical)}
                  </div>
                ) : isCondensed ? (
                  <div style={{ position: 'relative' }}>
                    {renderRightControls(idx, stLabel, schema, canDragStep, isStepGraphic)}
                  </div>
                ) : (
                  <div
                    onMouseEnter={() => setHoveredLockedIdx(idx)}
                    onMouseLeave={() => setHoveredLockedIdx((c) => (c === idx ? null : c))}
                    style={{
                      position: 'relative',
                      maxHeight: `${activeCardMaxHeight}px`,
                      overflowY: 'auto',
                    }}
                  >
                    <div
                      style={{
                        fontFamily: 'var(--font-ui)',
                        fontSize: '13.5px',
                        lineHeight: 1.5,
                        color: 'var(--text-dim)',
                        opacity: 0.78,
                        wordBreak: 'break-word',
                        userSelect: 'text',
                        minHeight: '22px',
                      }}
                    >
                      <Lock
                        size={13}
                        style={{
                          display: 'inline-block',
                          verticalAlign: '-2px',
                          marginRight: '6px',
                          color: 'var(--text-dim)',
                          opacity: 0.85,
                        }}
                      />
                      <span>{intermediateOutputs[idx - 1] || '…'}</span>
                    </div>
                    {hoveredLockedIdx === idx && (
                      <div
                        style={{
                          position: 'sticky',
                          bottom: '2px',
                          marginTop: '6px',
                          display: 'flex',
                          justifyContent: 'center',
                          pointerEvents: 'none',
                        }}
                      >
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '4px 12px',
                            borderRadius: '9999px',
                            background: 'rgba(171, 241, 186, 0.92)',
                            color: 'var(--accent-primary-text)',
                            fontSize: '11px',
                            fontWeight: 500,
                            textAlign: 'center',
                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.28)',
                          }}
                        >
                          <Lock size={11} />
                          <span>Sortie calculée automatiquement — modifiez l'étape précédente</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {isFirst && !isCondensed && extraSection}
              </div>
            );

            if (isActiveExpanded && !omitExternalPill) {
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                  {renderActivePillControls(idx, stLabel, schema)}
                  {cardElement}
                </div>
              );
            }
            return cardElement;
          };

          if (useHorizontalIntermediates || expandedCardIdx === -1) {
            if (expandedCardIdx === -1) {
              const firstStep = normalizedStack[0];
              const restSteps = normalizedStack.slice(1);
              return (
                <>
                  {renderStepCard(firstStep, 0, false)}
                  {restSteps.length > 0 && (
                    <>
                      {renderConnector(0, false)}
                      <HorizontalScrollRow>
                        {restSteps.map((st, sIdx) => {
                          const realIdx = sIdx + 1;
                          return (
                            <React.Fragment key={`${st.moduleId}-${realIdx}`}>
                              {renderStepCard(st, realIdx, true)}
                              {sIdx < restSteps.length - 1 && renderConnector(realIdx, true)}
                            </React.Fragment>
                          );
                        })}
                      </HorizontalScrollRow>
                    </>
                  )}
                </>
              );
            }
            const safeActiveIdx = Math.max(0, Math.min(expandedCardIdx, normalizedStack.length - 1));
            const beforeSteps = normalizedStack.slice(0, safeActiveIdx);
            const activeStep = normalizedStack[safeActiveIdx];
            const afterSteps = normalizedStack.slice(safeActiveIdx + 1);

            const renderHorizontalRow = (stepsSlice: CipherStackStepInput[], startIdx: number) => (
              <HorizontalScrollRow>
                {stepsSlice.map((st, sIdx) => {
                  const realIdx = startIdx + sIdx;
                  return (
                    <React.Fragment key={`${st.moduleId}-${realIdx}`}>
                      {renderStepCard(st, realIdx, true)}
                      {sIdx < stepsSlice.length - 1 && renderConnector(realIdx, true)}
                    </React.Fragment>
                  );
                })}
              </HorizontalScrollRow>
            );

            if (safeActiveIdx === 0) {
              const firstBlockCenterPct =
                afterSteps.length >= 2 ? Math.round(100 / (2 * Math.min(afterSteps.length, 3))) : 50;
              return (
                <>
                  {renderStepCard(activeStep, 0, false)}
                  {renderConnector(0, false, firstBlockCenterPct)}
                  {renderHorizontalRow(afterSteps, 1)}
                </>
              );
            }

            const beforeCipherSteps = beforeSteps.slice(1);
            const activeLabel = (MODULE_INFO_MAP[activeStep.moduleId]?.label || activeStep.moduleId).split(' (')[0];
            const activeSchema = getModuleSettingsSchema(activeStep.moduleId);
            return (
              <>
                {renderStepCard(beforeSteps[0], 0, false)}
                {beforeCipherSteps.length > 0 && (
                  <>
                    {renderConnector(0, false)}
                    {beforeCipherSteps.length === 1
                      ? renderStepCard(beforeCipherSteps[0], 1, false)
                      : renderHorizontalRow(beforeCipherSteps, 1)}
                  </>
                )}
                {renderConnector(safeActiveIdx - 1, false)}
                {afterSteps.length > 0 && renderActivePillControls(safeActiveIdx, activeLabel, activeSchema)}
                <div
                  style={{
                    display: 'flex',
                    alignItems: afterSteps.length >= 3 ? 'stretch' : 'flex-end',
                    gap: 0,
                  }}
                >
                  <div style={{ flex: '1 1 0', minWidth: 0, display: 'flex' }}>
                    {renderStepCard(activeStep, safeActiveIdx, false, afterSteps.length > 0)}
                  </div>
                  {afterSteps.length > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: afterSteps.length === 1 ? 'center' : 'flex-start',
                        alignSelf: afterSteps.length >= 3 ? 'stretch' : undefined,
                        flexShrink: 0,
                      }}
                    >
                      <div style={{ marginTop: afterSteps.length >= 2 ? '24px' : 0 }}>
                        {renderConnector(safeActiveIdx, true)}
                      </div>
                      <div
                        style={{
                          width: '170px',
                          flexShrink: 0,
                          ...(afterSteps.length >= 3
                            ? { position: 'relative', alignSelf: 'stretch' }
                            : {}),
                        }}
                      >
                        <VerticalScrollColumn
                          maxHeight={activeCardMaxHeight}
                          fillHeight={afterSteps.length >= 3}
                        >
                          {afterSteps.map((st, sIdx) => {
                            const realIdx = safeActiveIdx + 1 + sIdx;
                            return (
                              <React.Fragment key={`${st.moduleId}-${realIdx}`}>
                                {renderStepCard(st, realIdx, true, false, true)}
                                {sIdx < afterSteps.length - 1 && renderConnector(realIdx, false)}
                              </React.Fragment>
                            );
                          })}
                        </VerticalScrollColumn>
                      </div>
                    </div>
                  )}
                </div>
              </>
            );
          }

          return normalizedStack.map((step, idx) => (
            <React.Fragment key={`${step.moduleId}-${idx}`}>
              {renderStepCard(step, idx, false)}
              {isStacked && idx < normalizedStack.length - 1 && renderConnector(idx, false)}
            </React.Fragment>
          ));
        })()}

        </div>

        {/* Bouton "+" permanent aligné à gauche toujours affiché en bas */}
        {!isLastGraphic && onAddStackStep && (
          <div
            style={{
              flexShrink: 0,
              display: 'flex',
              justifyContent: 'flex-start',
              marginTop: '8px',
              marginBottom: '0px',
            }}
          >
            <button
              type="button"
              onClick={(e) =>
                openPickerFromRect(
                  'stack',
                  normalizedStack.length - 1,
                  e.currentTarget.getBoundingClientRect(),
                  false,
                )
              }
              style={{
                height: '28px',
                padding: '0 12px',
                borderRadius: '9999px',
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                fontSize: '12px',
                fontWeight: 500,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <Plus size={13} />
              <span>Chaîner un code</span>
            </button>
          </div>
        )}
      </div>

      {paramsPopupState &&
        (() => {
          const pIdx = paramsPopupState.idx;
          const pStep = normalizedStack[pIdx];
          if (!pStep) return null;
          const pSchema = getModuleSettingsSchema(pStep.moduleId);
          if (pSchema.length === 0) return null;
          const pValues = buildStepValues(pStep, settingsValues, !isStacked);
          const pLabel = (MODULE_INFO_MAP[pStep.moduleId]?.label || pStep.moduleId).split(' (')[0];
          return createPortal(
            <div
              data-sr-cipher-edit-portal="true"
              data-no-export="true"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'fixed',
                left: `${paramsPopupState.left}px`,
                ...(paramsPopupState.top !== undefined ? { top: `${paramsPopupState.top}px` } : {}),
                ...(paramsPopupState.bottom !== undefined ? { bottom: `${paramsPopupState.bottom}px` } : {}),
                minWidth: '305px',
                maxWidth: '420px',
                maxHeight: '380px',
                overflowY: 'auto',
                zIndex: 5500,
                borderRadius: '11px',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-strong)',
                boxShadow: 'none',
                padding: '10px 12px',
              }}
            >
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  color: 'var(--text-dim)',
                  paddingBottom: '7px',
                  marginBottom: '8px',
                  borderBottom: '1px solid var(--border-subtle)',
                }}
              >
                Paramètres · {pLabel}
              </div>
              <SrModuleSettingsForm
                schema={pSchema}
                values={pValues}
                onChange={(key, val) => {
                  if (isStacked && onUpdateStackStep) {
                    onUpdateStackStep(pIdx, { [key]: val });
                  } else {
                    onChangeSetting(key, val);
                  }
                }}
                onBatchChange={
                  !isStacked && onChangeSettingBatch
                    ? (patch) => onChangeSettingBatch(patch)
                    : isStacked && onUpdateStackStep
                      ? (patch) => onUpdateStackStep(pIdx, patch)
                      : undefined
                }
              />
            </div>,
            document.body,
          );
        })()}

      {pickerState &&
        createPortal(
          <div
            data-sr-cipher-edit-portal="true"
            data-no-export="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: `${pickerState.left}px`,
              ...(pickerState.top !== undefined ? { top: `${pickerState.top}px` } : {}),
              ...(pickerState.bottom !== undefined ? { bottom: `${pickerState.bottom}px` } : {}),
              zIndex: 5500,
            }}
          >
            <CipherPickerSubmenu
              placement="bottom-left"
              maxHeight={pickerState.maxHeight}
              openAbove={pickerState.openAbove}
              currentCipher={
                pickerState.mode === 'change'
                  ? normalizedStack[pickerState.idx]?.moduleId
                  : undefined
              }
              activeStack={
                pickerState.mode === 'stack'
                  ? normalizedStack
                  : isStacked
                    ? normalizedStack.filter((_, i) => i !== pickerState.idx)
                    : undefined
              }
              installedModuleIds={installedModuleIds}
              onSelectCipher={(nextModId) => {
                const { mode, idx } = pickerState;
                setPickerState(null);
                if (mode === 'stack') {
                  onAddStackStep?.(nextModId, idx);
                  setExpandedCardIdx((curr) => (curr >= 0 && idx < curr ? curr + 1 : curr));
                } else {
                  onChangeStepModule?.(idx, nextModId);
                }
              }}
              onConvertToMarkdown={
                pickerState.mode === 'change' && !isStacked ? onConvertToPlain : undefined
              }
            />
          </div>,
          document.body,
        )}

      {undoToast &&
        createPortal(
          <div
            data-sr-cipher-edit-portal="true"
            data-no-export="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              bottom: '20px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 6000,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              padding: '7px 12px',
              borderRadius: '8px',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-strong)',
              color: 'var(--text-primary)',
              fontSize: '12px',
            }}
          >
            <span>Étape « {undoToast.label} » supprimée</span>
            <button
              type="button"
              onClick={() => {
                if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
                const snap = undoToast.prevStack;
                setUndoToast(null);
                onReorderStack?.(snap);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '3px 8px',
                borderRadius: '6px',
                border: '1px solid rgba(171, 241, 186, 0.45)',
                background: 'rgba(171, 241, 186, 0.16)',
                color: 'var(--accent-hover)',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <RotateCcw size={12} />
              <span>Annuler</span>
            </button>
          </div>,
          document.body,
        )}
    </>,
    document.body,
  );
}
