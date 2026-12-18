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
import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  GripVertical,
  Info,
  Lock,
  Maximize2,
  Minimize2,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  X,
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
import { ensureModuleInstalled, isCodeDrag, readDraggedCode } from '../../logic/codeDrag';
import { useViewport, useBottomSheetDrag } from '../../hooks';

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
  /** Rendu intégré dans le flux (ex. démonstration vitrine) sans portail ni overlay fixe. */
  inline?: boolean;
}

/** Description courte (1–2 phrases) issue du catalogue des modules. */
function getCipherHelpText(moduleId: string): string {
  const raw = (MODULE_INFO_MAP[moduleId]?.shortDesc || '').trim();
  if (!raw) return '';
  const firstParagraph = raw.split(/\n+/)[0].trim();
  const sentences = firstParagraph.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) ?? [firstParagraph];
  let text = sentences.slice(0, 2).join(' ').replace(/\s+/g, ' ').trim();
  if (text.length > 170) {
    const cut = text.slice(0, 167);
    const lastSpace = cut.lastIndexOf(' ');
    text = `${cut.slice(0, lastSpace > 90 ? lastSpace : 167).trim()}…`;
  }
  return text;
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
  inline = false,
}: CipherEditPopupProps) {
  const stackWrapRef = useRef<HTMLDivElement>(null);
  const scrollListRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const didFocusOnOpenRef = useRef(false);
  const undoTimerRef = useRef<number | null>(null);
  const { isMobile } = useViewport();
  const sheetDrag = useBottomSheetDrag(onClose);
  // Mémorise l'étape réellement dépliée pour la conserver après un ajout,
  // une suppression ou un réordonnancement de la chaîne.
  const expandedStepRef = useRef<CipherStackStepInput | null>(null);

  const [cardWidths, setCardWidths] = useState<number[]>([]);
  const [expandedCardIdx, setExpandedCardIdx] = useState<number>(0);
  const [hasPositioned, setHasPositioned] = useState(false);
  const [userActiveTextHeight, setUserActiveTextHeight] = useState<number | null>(null);
  const resizeDragRef = useRef<{ startY: number; startHeight: number } | null>(null);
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

  // Micro-aide contextuelle : affichée uniquement à la demande, dans la popup
  // d'édition du code (jamais en permanence sur les blocs chiffrés).
  const [helpPopup, setHelpPopup] = useState<{
    idx: number;
    left: number;
    top?: number;
    bottom?: number;
  } | null>(null);
  const helpPopupRef = useRef<HTMLDivElement | null>(null);
  const helpRegionId = useId();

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
    handleAtTop: boolean;
  }>({
    left: 24,
    top: 110,
    width: 660,
    maxHeight: 620,
    isPlacedBelow: true,
    handleAtTop: false,
  });

  const normalizedStack = useMemo<CipherStackStepInput[]>(() => {
    if (cipherStack && cipherStack.length >= 2) {
      return normalizeCipherStackOrdering(cipherStack);
    }
    return [{ moduleId, options: encodeOpts }];
  }, [cipherStack, moduleId, encodeOpts]);

  const isStacked = normalizedStack.length > 1;

  // L'index déplié est dérivé de l'étape mémorisée : si la chaîne est réordonnée,
  // complétée ou amputée, la même carte reste dépliée (et non une autre par erreur).
  const resolvedExpandedIdx = (() => {
    if (expandedCardIdx === -1) return -1;
    const tracked = expandedStepRef.current;
    if (tracked) {
      const found = normalizedStack.indexOf(tracked);
      if (found >= 0) return found;
    }
    return Math.max(0, Math.min(expandedCardIdx, normalizedStack.length - 1));
  })();

  const expandCard = (idx: number) => {
    expandedStepRef.current = idx >= 0 ? normalizedStack[idx] ?? null : null;
    setExpandedCardIdx(idx);
    setUserActiveTextHeight(null);
  };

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
    resolvedExpandedIdx === 0
      ? clearText
      : resolvedExpandedIdx > 0
        ? (intermediateOutputs[resolvedExpandedIdx - 1] ?? '')
        : '';
  const estimatedActiveLines = Math.max(
    1,
    activeRawText ? activeRawText.split('\n').length : 1,
    Math.ceil(activeRawText.length / 68),
  );
  const estimatedActiveCardH = Math.max(48, estimatedActiveLines * 22 + 28);
  const condensedRowCount = isStacked ? normalizedStack.length - 1 : 0;
  const connectorOverhead = isStacked ? (normalizedStack.length - 1) * 14 : 0;
  const pillOverhead = 40 + (onAddStackStep ? 40 : 0);
  // Réserve la place des cartes repliées compactes pour qu'elles restent visibles
  // sous (ou au-dessus) la carte active.
  const activeCardMaxHeight = Math.max(
    96,
    pos.maxHeight -
      condensedRowCount * 52 -
      connectorOverhead -
      pillOverhead -
      20,
  );
  const effectiveActiveTextHeight = userActiveTextHeight ?? activeCardMaxHeight;

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      expandedStepRef.current = null;
      setExpandedCardIdx(0);
      setHasPositioned(false);
      setUserActiveTextHeight(null);
      setHelpPopup(null);
    }
  }, [isOpen]);

  useEffect(() => {
    setUserActiveTextHeight(null);
  }, [resolvedExpandedIdx]);

  // Resynchronise la référence et l'index dès que la chaîne change (ajout, retrait, tri).
  useEffect(() => {
    if (!isOpen) return;
    expandedStepRef.current =
      resolvedExpandedIdx >= 0 ? normalizedStack[resolvedExpandedIdx] ?? null : null;
    if (resolvedExpandedIdx !== expandedCardIdx) {
      setExpandedCardIdx(resolvedExpandedIdx);
    }
  }, [isOpen, resolvedExpandedIdx, normalizedStack, expandedCardIdx]);

  // Mesure la largeur réelle de chaque carte pour centrer les flèches
  // sur le plus petit des deux blocs qu'elles relient.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const list = scrollListRef.current;
    if (!list) return;
    const measure = () => {
      const widths = Array.from(
        list.querySelectorAll<HTMLElement>('[data-cipher-card="true"]'),
      ).map((el) => el.getBoundingClientRect().width);
      setCardWidths((prev) =>
        prev.length === widths.length && prev.every((w, i) => Math.abs(w - widths[i]) < 0.5)
          ? prev
          : widths,
      );
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    list
      .querySelectorAll<HTMLElement>('[data-cipher-card="true"]')
      .forEach((el) => ro?.observe(el));
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [isOpen, normalizedStack, resolvedExpandedIdx, pos.width, pos.isPlacedBelow]);

  // À l'ouverture, le champ « Texte en clair… » prend le focus une fois la
  // popup réellement positionnée et visible (sinon le focus échoue en silence).
  // On ne le reprend jamais ensuite : ni à la fermeture, ni si l'utilisateur
  // travaille déjà dans un autre champ.
  useEffect(() => {
    if (!isOpen || inline) {
      didFocusOnOpenRef.current = false;
      return;
    }
    if (!hasPositioned || renderClearEditor || resolvedExpandedIdx !== 0) return;
    if (didFocusOnOpenRef.current) return;
    const ta = textareaRef.current;
    if (!ta) return;
    didFocusOnOpenRef.current = true;
    const raf = window.requestAnimationFrame(() => {
      const field = textareaRef.current;
      if (!field) return;
      const active = document.activeElement as HTMLElement | null;
      const isEditableOutsidePopup =
        active !== null &&
        active !== document.body &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          active.isContentEditable) &&
        !stackWrapRef.current?.contains(active);
      if (isEditableOutsidePopup || stackWrapRef.current?.contains(active)) return;
      field.focus({ preventScroll: true });
      const len = field.value.length;
      field.setSelectionRange(len, len);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [isOpen, hasPositioned, renderClearEditor, resolvedExpandedIdx]);

  useEffect(() => {
    if (!isOpen || renderClearEditor) return;
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight}px`;
  }, [isOpen, clearText, renderClearEditor, resolvedExpandedIdx]);

  useLayoutEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const recompute = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (isMobile) {
        // Sur mobile, la chaîne devient une feuille remontante plein écran :
        // plus de contrainte à mi-hauteur ni de largeur de bloc.
        setPos({
          left: 0,
          width: vw,
          maxHeight: Math.max(320, Math.round(vh * 0.84)),
          isPlacedBelow: true,
          handleAtTop: false,
        });
        return;
      }
      const r = anchorEl?.getBoundingClientRect();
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

      // La barre de contrôles du mode page (format, zoom, « Sans pages »,
      // agrandir le carnet) flotte en haut du panneau : le popup doit rester
      // sous elle pour ne jamais bloquer ces boutons.
      const paneEl =
        document.querySelector<HTMLElement>('[data-textual-pane="true"]') ??
        (scrollEl && scrollEl !== document.body ? scrollEl : null);
      const toolbarBottom = paneEl
        ? Array.from(paneEl.querySelectorAll<HTMLElement>('.sr-editor-pill')).reduce(
            (maxBottom, el) => Math.max(maxBottom, el.getBoundingClientRect().bottom),
            0,
          )
        : 0;
      const minTop = Math.max(
        72,
        Math.round((paneRect?.top ?? 60) + 12),
        toolbarBottom > 0 ? Math.round(toolbarBottom + 8) : 0,
      );
      const safeBottom = Math.min(vh - 20, Math.round((paneRect?.bottom ?? vh) - 12));
      const maxViewportH = Math.max(220, safeBottom - minTop);
      const max50H = Math.round(maxViewportH * 0.5);

      // Un code long peut dépasser l'écran : on se base sur sa portion visible
      // pour éviter que la chaîne se place au milieu du bloc.
      const anchorTop = r ? Math.max(minTop, Math.min(r.top, safeBottom)) : minTop;
      const anchorBottom = r ? Math.max(minTop, Math.min(r.bottom, safeBottom)) : safeBottom;
      const spaceBelow = r ? safeBottom - anchorBottom - 8 : maxViewportH * 0.5;
      const spaceAbove = r ? anchorTop - minTop - 8 : maxViewportH * 0.5;
      // La poignée se place en bas sauf si le bloc touche déjà le bas de la page
      // (pas de place pour tirer vers le bas). Ce n'est pas lié au sens de lecture.
      const handleAtTop = spaceBelow < 120;
      const hasRoomBelow = spaceBelow >= 160;
      const hasRoomAbove = spaceAbove >= 160;
      const estimatedPopupH =
        estimatedActiveCardH +
        (isStacked ? Math.min(normalizedStack.length - 1, 2) * 90 + 24 : 0) +
        84;
      const activeNeedsHalfScreen = estimatedPopupH > Math.max(spaceBelow, spaceAbove);

      if (hasRoomBelow && spaceBelow >= spaceAbove) {
        const neededH = activeNeedsHalfScreen
          ? max50H
          : Math.min(max50H, Math.max(spaceBelow, isStacked ? 320 : 220));
        const maxHeight = Math.min(max50H, Math.max(160, neededH));
        const idealTop = anchorBottom + 8;
        const clampedTop = Math.max(minTop, Math.min(idealTop, safeBottom - maxHeight));
        setPos({ left, top: clampedTop, width, maxHeight, isPlacedBelow: true, handleAtTop });
      } else if (hasRoomAbove) {
        const neededH = activeNeedsHalfScreen
          ? max50H
          : Math.min(max50H, Math.max(spaceAbove, isStacked ? 320 : 220));
        const maxHeight = Math.min(max50H, Math.max(160, neededH));
        const idealBottom = vh - anchorTop + 8;
        const minBottom = Math.max(20, vh - safeBottom);
        const maxBottom = Math.max(minBottom, vh - minTop - maxHeight);
        const clampedBottom = Math.max(minBottom, Math.min(idealBottom, maxBottom));
        setPos({ left, bottom: clampedBottom, width, maxHeight, isPlacedBelow: false, handleAtTop });
      } else {
        // Bloc très grand : prendre au max la moitié (50%), aligné en haut s'il y a plus de place au-dessus de la moitié, sinon en bas
        const maxHeight = Math.max(180, max50H);
        const preferTop = spaceAbove >= spaceBelow || (r ? anchorTop - minTop > maxViewportH * 0.5 : true);
        if (preferTop) {
          setPos({ left, top: minTop, width, maxHeight, isPlacedBelow: false, handleAtTop });
        } else {
          const minBottom = Math.max(20, vh - safeBottom);
          setPos({ left, bottom: minBottom, width, maxHeight, isPlacedBelow: true, handleAtTop });
        }
      }
    };
    recompute();
    setHasPositioned(true);
    window.addEventListener('resize', recompute);
    window.addEventListener('scroll', recompute, true);
    return () => {
      window.removeEventListener('resize', recompute);
      window.removeEventListener('scroll', recompute, true);
    };
  }, [isOpen, isMobile, anchorEl, clearText, normalizedStack.length, resolvedExpandedIdx, estimatedActiveCardH]);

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
    if (!helpPopup) return;
    const onOutsideHelp = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (helpPopupRef.current?.contains(target as Node)) return;
      if (target?.closest('[data-sr-cipher-help-trigger="true"]')) return;
      setHelpPopup(null);
    };
    document.addEventListener('mousedown', onOutsideHelp, true);
    return () => document.removeEventListener('mousedown', onOutsideHelp, true);
  }, [helpPopup]);

  useEffect(() => {
    if (!isOpen || inline) return;
    // Fermeture au clic (phase capture) : on intercepte avant le handler du
    // bloc de code pour qu'un deuxième clic sur le code ne rouvre pas la chaîne.
    const onOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          '[role="menu"], [role="listbox"], [data-sr-font-picker-menu="true"], [data-sr-cipher-edit-portal="true"], .sr-popup-backdrop, .sr-export-modal',
        )
      ) {
        return;
      }
      if (stackWrapRef.current && stackWrapRef.current.contains(target as Node)) {
        return;
      }
      const targetInAnchor = Boolean(anchorEl && target && anchorEl.contains(target));
      if (targetInAnchor) {
        // Empêche le clic de relancer l'édition du même bloc juste après la fermeture.
        e.preventDefault();
        e.stopPropagation();
      }
      onClose();
    };
    document.addEventListener('click', onOutsideClick, true);
    return () => document.removeEventListener('click', onOutsideClick, true);
  }, [isOpen, anchorEl, onClose]);

  // Échap ferme d'abord le sous-menu éventuel (sélecteur de code / paramètres),
  // puis la chaîne des codes elle-même.
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (helpPopup) {
        e.preventDefault();
        e.stopPropagation();
        setHelpPopup(null);
        return;
      }
      if (pickerState || paramsPopupState) {
        e.preventDefault();
        e.stopPropagation();
        setPickerState(null);
        setParamsPopupState(null);
        return;
      }
      if (!inline) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, inline, helpPopup, pickerState, paramsPopupState, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const isPlacedBelow = inline ? false : pos.isPlacedBelow;
  const handleAtTop = inline ? false : pos.handleAtTop;
  const marginGutterPx = inline ? 0 : 30;
  const showMobileSheet = isMobile && !inline;

  // Quand la poignée agrandit la zone de texte au-delà de la demi-page, la
  // popup entière doit grandir avec la chaîne pour ne pas la couper.
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 900;
  const popupMaxHeight =
    userActiveTextHeight !== null
      ? Math.max(
          pos.maxHeight,
          Math.min(viewportH - 138, userActiveTextHeight + 200),
        )
      : pos.maxHeight;
  const effectiveTop =
    pos.top !== undefined
      ? Math.max(118, Math.min(pos.top, viewportH - 20 - popupMaxHeight))
      : undefined;
  const effectiveBottom =
    pos.bottom !== undefined
      ? Math.max(20, Math.min(pos.bottom, viewportH - 118 - popupMaxHeight))
      : undefined;

  const startTextResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const zone = e.currentTarget.parentElement as HTMLElement | null;
    const measured = zone?.getBoundingClientRect().height;
    resizeDragRef.current = {
      startY: e.clientY,
      // Mesure réelle pour éviter un saut si le contenu est plus court que la limite.
      startHeight: measured && measured > 0 ? measured : userActiveTextHeight ?? activeCardMaxHeight,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const moveTextResize = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = resizeDragRef.current;
    if (!drag) return;
    const delta = e.clientY - drag.startY;
    // Languette en haut (bloc au bas de la page) : tirer vers le haut agrandit.
    // Languette en bas (bloc non aligné au bas) : tirer vers le bas agrandit.
    const next = handleAtTop ? drag.startHeight - delta : drag.startHeight + delta;
    // La poignée n'est pas limitée par la règle des 1/2 page : on autorise
    // la zone de texte à grandir jusqu'à la hauteur utile de l'écran.
    const maxAllowed = Math.max(320, window.innerHeight - 80);
    setUserActiveTextHeight(Math.max(96, Math.min(next, maxAllowed)));
  };

  const endTextResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizeDragRef.current) return;
    resizeDragRef.current = null;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const renderTextResizeHandle = () => (
    <div
      data-sr-card-controls="true"
      role="separator"
      aria-orientation="horizontal"
      aria-label="Redimensionner la zone de texte"
      title="Glisser pour agrandir la zone de texte"
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={startTextResize}
      onPointerMove={moveTextResize}
      onPointerUp={endTextResize}
      onPointerCancel={endTextResize}
      style={{
        flexShrink: 0,
        height: '12px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'ns-resize',
        touchAction: 'none',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          width: '44px',
          height: '4px',
          borderRadius: '9999px',
          background: 'var(--border-strong)',
          opacity: 0.95,
        }}
      />
    </div>
  );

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
      if (resolvedExpandedIdx !== -1) {
        const nextLen = Math.max(1, normalizedStack.length - 1);
        const nextIdx =
          resolvedExpandedIdx === idx
            ? Math.min(idx, nextLen - 1)
            : resolvedExpandedIdx > idx
              ? resolvedExpandedIdx - 1
              : resolvedExpandedIdx;
        setExpandedCardIdx(nextIdx);
      }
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
    // L'étape dépliée est suivie par référence : son index est recalculé automatiquement.
  };

  const btnH = isMobile ? '32px' : '28px';
  const btnR = 'var(--sr-cipher-btn-r, 7px)';
  const cardR = 'var(--sr-cipher-card-r, 13px)';

  const cardStyle: React.CSSProperties = {
    position: 'relative',
    borderRadius: cardR,
    background: 'var(--bg-elevated)',
    border: 'none',
    boxShadow: 'none',
    padding: '6px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  };

  const renderCodeButton = (
    idx: number,
    stLabel: string,
    fullWidth = false,
  ) => {
    const isActiveCode = resolvedExpandedIdx === idx;
    const isPrimary = idx === 0;
    return (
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
        aria-current={isActiveCode ? 'true' : undefined}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: fullWidth ? 'space-between' : 'center',
          gap: '5px',
          height: btnH,
          padding: '0 10px',
          borderRadius: btnR,
          boxSizing: 'border-box',
          // Le premier code (celui appliqué au texte en clair) reste vert ;
          // les étapes chaînées utilisent une surface neutre cohérente (ou teintée si dépliée).
          background: isPrimary
            ? 'var(--accent-default)'
            : isActiveCode
              ? 'rgba(171, 241, 186, 0.16)'
              : 'var(--bg-hover)',
          border: 'none',
          color: isPrimary
            ? 'var(--accent-primary-text)'
            : isActiveCode
              ? 'var(--accent-hover)'
              : 'var(--text-primary)',
          boxShadow: 'none',
          fontSize: '12px',
          fontWeight: isPrimary || isActiveCode ? 650 : 600,
          cursor: 'pointer',
          whiteSpace: 'nowrap',
          transition: 'background-color 120ms ease, color 120ms ease',
          ...(fullWidth ? { flex: 1, minWidth: 0 } : {}),
        }}
      >
        <span style={fullWidth ? { overflow: 'hidden', textOverflow: 'ellipsis' } : undefined}>
          {stLabel}
        </span>
        <ChevronDown size={12} style={{ flexShrink: 0, opacity: 0.8 }} />
      </button>
    );
  };

  const renderHelpButton = (idx: number, stLabel: string) => {
    const desc = getCipherHelpText(normalizedStack[idx]?.moduleId ?? moduleId);
    if (!desc) return null;
    const isHelpOpen = helpPopup?.idx === idx;
    return (
      <button
        type="button"
        data-sr-cipher-help-trigger="true"
        aria-expanded={isHelpOpen}
        aria-controls={`${helpRegionId}-${idx}`}
        aria-label={isHelpOpen ? `Masquer l'aide sur ${stLabel}` : `Afficher l'aide sur ${stLabel}`}
        title={`À propos de ${stLabel}`}
        onClick={(e) => {
          e.stopPropagation();
          if (isHelpOpen) {
            setHelpPopup(null);
            return;
          }
          setPickerState(null);
          setParamsPopupState(null);
          const r = e.currentTarget.getBoundingClientRect();
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const popW = Math.min(300, vw - 24);
          const left = Math.max(12, Math.min(r.left, vw - popW - 12));
          const openAbove = vh - r.bottom - 16 < 130 && r.top - 16 > vh - r.bottom - 16;
          setHelpPopup({
            idx,
            left,
            ...(openAbove
              ? { bottom: Math.max(12, vh - r.top + 6) }
              : { top: Math.min(vh - 140, r.bottom + 6) }),
          });
        }}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: btnH,
          height: btnH,
          padding: 0,
          borderRadius: btnR,
          border: 'none',
          background: isHelpOpen ? 'var(--accent-transparent)' : 'rgba(255, 255, 255, 0.05)',
          color: isHelpOpen ? 'var(--accent-hover)' : 'var(--text-secondary)',
          cursor: 'pointer',
          boxShadow: 'none',
          flexShrink: 0,
          transition: 'background-color 120ms ease, color 120ms ease',
        }}
      >
        <Info size={13} aria-hidden="true" />
      </button>
    );
  };

  const renderParamsButton = (
    idx: number,
    schema: ReturnType<typeof getModuleSettingsSchema>,
  ) =>
    schema.length > 0 ? (
      <button
        type="button"
        onClick={(e) => {
          setPickerState(null);
          setHelpPopup(null);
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
          height: btnH,
          padding: '0 10px',
          borderRadius: btnR,
          border: 'none',
          background: paramsPopupState?.idx === idx ? 'var(--accent-transparent)' : 'rgba(255, 255, 255, 0.05)',
          color: paramsPopupState?.idx === idx ? 'var(--accent-hover)' : 'var(--text-secondary)',
          fontSize: '12px',
          fontWeight: 500,
          cursor: 'pointer',
          whiteSpace: 'nowrap',
          transition: 'background-color 120ms ease, color 120ms ease',
        }}
      >
        <SlidersHorizontal size={12.5} />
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
          width: btnH,
          height: btnH,
          padding: 0,
          borderRadius: btnR,
          border: 'none',
          background:
            hoveredDeleteIdx === idx ? 'var(--semantic-danger-bg)' : 'rgba(255, 255, 255, 0.05)',
          color: hoveredDeleteIdx === idx ? 'var(--semantic-red)' : 'var(--text-secondary)',
          cursor: 'pointer',
          flexShrink: 0,
          transition: 'background-color 120ms ease, color 120ms ease',
        }}
      >
        <Trash2 size={13} />
      </button>
    ) : null;

  const renderExpandButton = (idx: number) => (
    <button
      type="button"
      onClick={() => expandCard(idx)}
      title="Déplier ce bloc"
      aria-label="Déplier ce bloc"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: btnH,
        height: btnH,
        padding: 0,
        borderRadius: btnR,
        border: 'none',
        background: 'rgba(255, 255, 255, 0.05)',
        color: 'var(--text-secondary)',
        cursor: 'pointer',
        flexShrink: 0,
        transition: 'background-color 120ms ease, color 120ms ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.10)';
        e.currentTarget.style.color = 'var(--text-primary)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
        e.currentTarget.style.color = 'var(--text-secondary)';
      }}
    >
      <Maximize2 size={12.5} />
    </button>
  );

  const renderGrip = (idx: number, canDragStep: boolean) => (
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
        width: isMobile ? '26px' : '22px',
        height: btnH,
        borderRadius: btnR,
        background: 'transparent',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--text-dim)',
        cursor: canDragStep ? 'grab' : 'default',
        flexShrink: 0,
        transition: 'background-color 120ms ease, color 120ms ease',
      }}
    >
      <GripVertical size={13} />
    </div>
  );

  const moveStep = (idx: number, direction: -1 | 1) => {
    if (!onReorderStack) return;
    const target = idx + direction;
    if (target < 0 || target >= normalizedStack.length) return;
    const next = [...normalizedStack];
    [next[idx], next[target]] = [next[target], next[idx]];
    onReorderStack(normalizeCipherStackOrdering(next));
  };

  // Sur mobile, le glisser-déposer HTML5 est peu fiable : deux boutons
  // explicites permettent de réordonner la chaîne au doigt.
  const renderMoveButtons = (idx: number, canMove: boolean) => {
    if (!isMobile || !canMove) return null;
    return (
      <>
        <button
          type="button"
          onClick={() => moveStep(idx, -1)}
          disabled={idx === 0}
          title="Monter ce code"
          aria-label="Monter ce code dans la chaîne"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: btnH,
            height: btnH,
            padding: 0,
            borderRadius: btnR,
            border: 'none',
            background: 'rgba(255, 255, 255, 0.05)',
            color: idx === 0 ? 'var(--text-dim)' : 'var(--text-secondary)',
            opacity: idx === 0 ? 0.4 : 1,
            cursor: idx === 0 ? 'default' : 'pointer',
          }}
        >
          <ArrowUp size={13} />
        </button>
        <button
          type="button"
          onClick={() => moveStep(idx, 1)}
          disabled={idx === normalizedStack.length - 1}
          title="Descendre ce code"
          aria-label="Descendre ce code dans la chaîne"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: btnH,
            height: btnH,
            padding: 0,
            borderRadius: btnR,
            border: 'none',
            background: 'rgba(255, 255, 255, 0.05)',
            color: idx === normalizedStack.length - 1 ? 'var(--text-dim)' : 'var(--text-secondary)',
            opacity: idx === normalizedStack.length - 1 ? 0.4 : 1,
            cursor: idx === normalizedStack.length - 1 ? 'default' : 'pointer',
          }}
        >
          <ArrowDown size={13} />
        </button>
      </>
    );
  };

  const renderStepControls = (
    idx: number,
    stLabel: string,
    schema: ReturnType<typeof getModuleSettingsSchema>,
    canDragStep: boolean,
    isStepGraphic: boolean,
    expanded: boolean,
  ) => (
    <div
      data-sr-card-controls="true"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: '4px',
        width: '100%',
      }}
    >
      {!isStepGraphic && (isMobile ? renderMoveButtons(idx, canDragStep) : renderGrip(idx, canDragStep))}
      {renderCodeButton(idx, stLabel, false)}
      {renderHelpButton(idx, stLabel)}
      {renderParamsButton(idx, schema)}
      {renderDeleteButton(idx, stLabel)}
      {isStacked && (
        expanded ? (
          <button
            type="button"
            onClick={() => expandCard(-1)}
            title="Replier ce bloc"
            aria-label="Replier ce bloc"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: btnH,
              height: btnH,
              padding: 0,
              borderRadius: btnR,
              border: 'none',
              background: 'rgba(255, 255, 255, 0.05)',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              flexShrink: 0,
              marginLeft: 'auto',
              transition: 'background-color 120ms ease, color 120ms ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.10)';
              e.currentTarget.style.color = 'var(--text-primary)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
              e.currentTarget.style.color = 'var(--text-secondary)';
            }}
          >
            <Minimize2 size={12.5} />
          </button>
        ) : (
          renderExpandButton(idx)
        )
      )}
    </div>
  );

  const handleStackCodeDragOver = (e: React.DragEvent<HTMLElement>) => {
    if (!isCodeDrag(e.dataTransfer) || !onAddStackStep) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleStackCodeDrop = (e: React.DragEvent<HTMLElement>, insertAfterIdx?: number) => {
    if (!isCodeDrag(e.dataTransfer) || !onAddStackStep) return;
    e.preventDefault();
    e.stopPropagation();
    const payload = readDraggedCode(e.dataTransfer);
    if (!payload) return;
    ensureModuleInstalled(payload.moduleId);
    onAddStackStep(payload.moduleId, insertAfterIdx);
  };

  // Bouton « + Chaîner un code » : même surface et même rayon que les
  // contrôles de la chaîne, en bas du bloc ou en haut selon le sens de lecture.
  const renderAddStackButton = () => (
    <div
      onDragOver={handleStackCodeDragOver}
      onDrop={(e) => handleStackCodeDrop(e, normalizedStack.length - 1)}
      style={{
        flexShrink: 0,
        display: 'flex',
        justifyContent: 'flex-start',
        padding: isMobile
          ? '0 0 8px'
          : isPlacedBelow
            ? `0 0 8px ${marginGutterPx}px`
            : `8px 0 0 ${marginGutterPx}px`,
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
        title="Chaîner un code à la fin de la chaîne"
        onDragOver={handleStackCodeDragOver}
        onDrop={(e) => handleStackCodeDrop(e, normalizedStack.length - 1)}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'var(--bg-hover)';
          e.currentTarget.style.color = 'var(--text-primary)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'var(--bg-elevated)';
          e.currentTarget.style.color = 'var(--text-secondary)';
        }}
        style={{
          height: isMobile ? '34px' : '30px',
          padding: '0 12px',
          borderRadius: btnR,
          border: 'none',
          background: 'var(--bg-elevated)',
          color: 'var(--text-secondary)',
          fontSize: '12px',
          fontWeight: 500,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          cursor: 'pointer',
          boxShadow: 'none',
          transition: 'background-color 120ms ease, color 120ms ease',
        }}
      >
        <Plus size={13} />
        <span>Chaîner un code</span>
      </button>
    </div>
  );

  const popupTree = (
    <>
      {showMobileSheet && (
        <div
          className="bottom-sheet-backdrop"
          style={{ zIndex: 4400 }}
          onClick={onClose}
          aria-hidden="true"
        />
      )}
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
        style={inline ? {
          position: 'relative',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: 0,
          padding: 0,
          boxSizing: 'border-box',
        } : isMobile ? {
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 'var(--sr-vv-bottom, 0px)',
          top: 'auto',
          width: '100%',
          maxHeight: 'min(88dvh, calc(var(--sr-vvh, 100dvh) - 12px))',
          zIndex: 4500,
          display: 'flex',
          flexDirection: 'column',
          gap: 0,
          padding: '0 12px calc(12px + env(safe-area-inset-bottom, 0px))',
          boxSizing: 'border-box',
          visibility: hasPositioned ? 'visible' : 'hidden',
          animation: 'slideUpSheet 220ms cubic-bezier(0.16, 1, 0.3, 1)',
          ...sheetDrag.sheetStyle,
        } : {
          position: 'fixed',
          visibility: hasPositioned ? 'visible' : 'hidden',
          left: `${pos.left - marginGutterPx}px`,
          ...(effectiveTop !== undefined ? { top: `${effectiveTop}px` } : {}),
          ...(effectiveBottom !== undefined ? { bottom: `${effectiveBottom}px` } : {}),
          width: `${pos.width + marginGutterPx}px`,
          maxHeight: `${popupMaxHeight}px`,
          zIndex: 4500,
          display: 'flex',
          flexDirection: 'column',
          gap: 0,
          padding: '2px',
          boxSizing: 'border-box',
          animation: 'islandPopoverIn 110ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {showMobileSheet && (
          <div className="sr-cipher-sheet-header">
            <button
              type="button"
              className="bottom-sheet-handle-zone"
              onClick={onClose}
              aria-label="Fermer l'édition du code"
              style={{ width: '100%', background: 'transparent', border: 'none' }}
              {...sheetDrag.handleProps}
            >
              <div className="bottom-sheet-handle-bar" aria-hidden="true" />
            </button>
            <div className="sr-cipher-sheet-title-row">
              <span className="sr-cipher-sheet-title">
                {isStacked ? `Chaîne de ${normalizedStack.length} codes` : 'Modifier le code'}
              </span>
              <button
                type="button"
                className="sr-cipher-sheet-close"
                onClick={onClose}
                aria-label="Fermer l'édition du code"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        )}
        {isPlacedBelow && onAddStackStep && renderAddStackButton()}

        <div
          ref={scrollListRef}
          style={{
            flex: '1 1 auto',
            minHeight: 0,
            display: 'flex',
            flexDirection: isPlacedBelow ? 'column-reverse' : 'column',
            alignItems: 'flex-start',
            gap: 0,
            overflowY: inline ? 'visible' : 'auto',
            overflowX: 'hidden',
            scrollbarWidth: 'none',
            padding: (isMobile || inline) ? 0 : `0 2px 0 ${marginGutterPx}px`,
            boxSizing: 'border-box',
          }}
        >
        {(() => {
          const renderConnector = (idx: number) => {
            const leftWidth = cardWidths[idx] ?? 0;
            const rightWidth = cardWidths[idx + 1] ?? 0;
            const knownWidths = leftWidth > 0 && rightWidth > 0;
            // Centre la flèche sur la largeur du plus petit des deux blocs reliés.
            const centerPx = knownWidths ? Math.min(leftWidth, rightWidth) / 2 : null;
            const centerLeft = centerPx === null ? '50%' : `${centerPx}px`;
            const getOffset = (r: DOMRect, clientX: number) => {
              const anchorX = centerPx === null ? r.left + r.width / 2 : r.left + centerPx;
              const minOff = centerPx === null ? -(r.width / 2) + 64 : -centerPx + 64;
              const maxOff = centerPx === null ? r.width / 2 - 64 : r.width - centerPx - 64;
              return Math.max(minOff, Math.min(maxOff, clientX - anchorX));
            };
            return (
              <div
                onMouseEnter={(e) => {
                  setHoveredConnector({
                    idx,
                    offsetX: getOffset(e.currentTarget.getBoundingClientRect(), e.clientX),
                  });
                }}
                onMouseMove={(e) => {
                  setHoveredConnector({
                    idx,
                    offsetX: getOffset(e.currentTarget.getBoundingClientRect(), e.clientX),
                  });
                }}
                onMouseLeave={() => setHoveredConnector((c) => (c?.idx === idx ? null : c))}
                onDragOver={handleStackCodeDragOver}
                onDrop={(e) => handleStackCodeDrop(e, idx)}
                onClick={(e) => {
                  if (!onAddStackStep) return;
                  openPickerFromRect('stack', idx, e.currentTarget.getBoundingClientRect(), false);
                }}
                title={onAddStackStep ? 'Chaîner un autre code ici' : undefined}
                style={{
                  width: '100%',
                  height: isMobile ? '28px' : '16px',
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
                  const showConnLabel = (isConnHover || isMobile) && Boolean(onAddStackStep);
                  const tx = isConnHover ? hoveredConnector!.offsetX : 0;
                  return (
                    <span
                      style={{
                        position: 'absolute',
                        left: centerLeft,
                        top: '50%',
                        transform: `translate(calc(-50% + ${tx}px), -50%)`,
                        height: showConnLabel ? (isMobile ? '28px' : '24px') : '22px',
                        minWidth: showConnLabel ? undefined : '22px',
                        padding: showConnLabel ? '0 10px' : '0',
                        borderRadius: btnR,
                        background: showConnLabel ? 'var(--accent-default)' : 'var(--bg-surface)',
                        border: 'none',
                        color: showConnLabel ? 'var(--accent-primary-text)' : 'var(--text-secondary)',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: showConnLabel ? '5px' : '0px',
                        whiteSpace: 'nowrap',
                        pointerEvents: 'none',
                        transition:
                          'transform 160ms cubic-bezier(0.16, 1, 0.3, 1), padding 160ms ease, background 140ms ease, color 140ms ease',
                      }}
                    >
                      {showConnLabel ? (
                        <>
                          <Plus size={13} />
                          <span>Chaîner un code</span>
                        </>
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
          };

          const renderStepCard = (step: CipherStackStepInput, idx: number) => {
            const isFirst = idx === 0;
            const stInfo = MODULE_INFO_MAP[step.moduleId];
            const stLabel = (stInfo?.label || step.moduleId).split(' (')[0];
            const schema = getModuleSettingsSchema(step.moduleId);
            const isStepGraphic = getCipherNature(step.moduleId, step.options) === 'graphic';
            const canDragStep = isStacked && !isStepGraphic && Boolean(onReorderStack);
            const showDropBefore = dragOverInfo?.idx === idx && dragOverInfo.pos === 'before' && !isStepGraphic;
            const showDropAfter = dragOverInfo?.idx === idx && dragOverInfo.pos === 'after' && !isStepGraphic;
            const isCondensed = isStacked && resolvedExpandedIdx !== idx;
            const isActiveExpanded = !isCondensed;

            const cardElement = (
              <div
                data-cipher-card="true"
                onClick={(e) => {
                  if (!isStacked || !isCondensed) return;
                  const target = e.target as HTMLElement | null;
                  if (target?.closest('textarea, input, [contenteditable="true"], [data-sr-card-controls="true"]')) {
                    return;
                  }
                  expandCard(idx);
                }}
                style={{
                  ...cardStyle,
                  width: 'fit-content',
                  minWidth: !isCondensed && renderClearEditor ? 'min(100%, 340px)' : undefined,
                  maxWidth: '100%',
                  margin: 0,
                  alignSelf: 'flex-start',
                  flexShrink: 0,
                  boxSizing: 'border-box',
                  ...(isCondensed ? { gap: 0 } : {}),
                  opacity: dragIdx === idx ? 0.55 : 1,
                  cursor: isStacked && isCondensed ? 'pointer' : undefined,
                }}
                onDragOver={(e) => {
                  if (isCodeDrag(e.dataTransfer)) {
                    handleStackCodeDragOver(e);
                    return;
                  }
                  if (!canDragStep || dragIdx === null || dragIdx === idx) return;
                  e.preventDefault();
                  const r = e.currentTarget.getBoundingClientRect();
                  const isBefore = e.clientY < r.top + r.height / 2;
                  setDragOverInfo({ idx, pos: isBefore ? 'before' : 'after' });
                }}
                onDragLeave={() => {
                  if (dragOverInfo?.idx === idx) setDragOverInfo(null);
                }}
                onDrop={(e) => {
                  if (isCodeDrag(e.dataTransfer)) {
                    handleStackCodeDrop(e, idx);
                    return;
                  }
                  e.preventDefault();
                  if (dragIdx !== null && canDragStep && dragOverInfo?.idx === idx) {
                    const logicalPos = isPlacedBelow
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
                {showDropBefore && <BlockDropIndicator position="before" leftPx={0} />}
                {showDropAfter && <BlockDropIndicator position="after" leftPx={0} />}

                {renderStepControls(idx, stLabel, schema, canDragStep, isStepGraphic, isActiveExpanded)}

                {isCondensed ? null : isFirst ? (
                  <div
                    style={{
                      position: 'relative',
                      display: 'flex',
                      flexDirection: 'column',
                      padding: '4px 6px 4px',
                      maxHeight: `${effectiveActiveTextHeight}px`,
                      ...(userActiveTextHeight !== null ? { height: `${effectiveActiveTextHeight}px` } : {}),
                      overflow: 'hidden',
                    }}
                  >
                    {handleAtTop && renderTextResizeHandle()}
                    <div style={{ overflowY: 'auto', minHeight: 0, flex: '1 1 auto' }}>
                      {renderClearEditor ? (
                        <div style={{ width: '100%' }}>{renderClearEditor()}</div>
                      ) : (
                        <div
                          style={{
                            display: 'inline-grid',
                            width: '100%',
                            maxWidth: '100%',
                            minWidth: 'min(100%, 16ch)',
                          }}
                        >
                          <span
                            aria-hidden="true"
                            style={{
                              gridArea: '1 / 1',
                              visibility: 'hidden',
                              pointerEvents: 'none',
                              whiteSpace: 'pre-wrap',
                              overflowWrap: 'anywhere',
                              wordBreak: 'break-word',
                              fontFamily: 'var(--font-ui)',
                              fontSize: '14.5px',
                              lineHeight: 1.5,
                              textAlign,
                              minHeight: '24px',
                              paddingRight: '1ch',
                              boxSizing: 'border-box',
                            }}
                          >
                            {(clearText || 'Texte en clair…') + (clearText.endsWith('\n') ? ' ' : '')}
                          </span>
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
                              gridArea: '1 / 1',
                              width: '100%',
                              minWidth: 0,
                              minHeight: '24px',
                              fontSize: '14.5px',
                              lineHeight: 1.5,
                              textAlign,
                              color: 'var(--text-primary)',
                              background: 'transparent',
                              border: 'none',
                              borderRadius: 0,
                              padding: 0,
                              paddingRight: '1ch',
                              boxSizing: 'border-box',
                              outline: 'none',
                            }}
                          />
                        </div>
                      )}
                    </div>
                    {!handleAtTop && renderTextResizeHandle()}
                  </div>
                ) : (
                  <div
                    onMouseEnter={() => setHoveredLockedIdx(idx)}
                    onMouseLeave={() => setHoveredLockedIdx((c) => (c === idx ? null : c))}
                    style={{
                      position: 'relative',
                      display: 'flex',
                      flexDirection: 'column',
                      padding: '4px 6px 4px',
                      maxHeight: `${effectiveActiveTextHeight}px`,
                      ...(userActiveTextHeight !== null ? { height: `${effectiveActiveTextHeight}px` } : {}),
                      overflow: 'hidden',
                    }}
                  >
                    {handleAtTop && renderTextResizeHandle()}
                    <div style={{ overflowY: 'auto', minHeight: 0, flex: '1 1 auto' }}>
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
                              borderRadius: 'var(--sr-nested-pill-r, 9999px)',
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
                    {!handleAtTop && renderTextResizeHandle()}
                  </div>
                )}

                {isFirst && !isCondensed && extraSection}
              </div>
            );

            return cardElement;
          };

          return normalizedStack.map((step, idx) => (
            <React.Fragment key={`${step.moduleId}-${idx}`}>
              {renderStepCard(step, idx)}
              {isStacked && idx < normalizedStack.length - 1 && renderConnector(idx)}
            </React.Fragment>
          ));
        })()}

        </div>

        {!isPlacedBelow && onAddStackStep && renderAddStackButton()}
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
                ...(isMobile
                  ? {
                      left: '12px',
                      right: '12px',
                      bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
                      maxHeight: '72dvh',
                    }
                  : {
                      left: `${paramsPopupState.left}px`,
                      ...(paramsPopupState.top !== undefined ? { top: `${paramsPopupState.top}px` } : {}),
                      ...(paramsPopupState.bottom !== undefined ? { bottom: `${paramsPopupState.bottom}px` } : {}),
                      maxHeight: '380px',
                    }),
                minWidth: isMobile ? 0 : '305px',
                maxWidth: isMobile ? 'none' : '420px',
                overflowY: 'auto',
                zIndex: 5500,
                borderRadius: isMobile ? '22px' : cardR,
                background: 'var(--bg-elevated)',
                border: 'none',
                boxShadow: isMobile ? 'var(--shadow-lg)' : 'none',
                padding: '12px',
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

      {helpPopup &&
        (() => {
          const hStep = normalizedStack[helpPopup.idx];
          if (!hStep) return null;
          const hInfo = MODULE_INFO_MAP[hStep.moduleId];
          const hLabel = (hInfo?.label || hStep.moduleId).split(' (')[0];
          const hDesc = getCipherHelpText(hStep.moduleId);
          if (!hDesc) return null;
          return createPortal(
            <div
              ref={helpPopupRef}
              id={`${helpRegionId}-${helpPopup.idx}`}
              data-sr-cipher-edit-portal="true"
              data-sr-cipher-help="true"
              data-no-export="true"
              role="region"
              aria-label={`Aide sur ${hLabel}`}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'fixed',
                left: `${helpPopup.left}px`,
                ...(helpPopup.top !== undefined ? { top: `${helpPopup.top}px` } : {}),
                ...(helpPopup.bottom !== undefined ? { bottom: `${helpPopup.bottom}px` } : {}),
                width: `min(300px, calc(100vw - 24px))`,
                boxSizing: 'border-box',
                padding: '8px 10px',
                borderRadius: '9px',
                border: 'none',
                background: 'var(--bg-hover)',
                color: 'var(--text-secondary)',
                fontSize: '12px',
                lineHeight: 1.45,
                zIndex: 5600,
                boxShadow: 'none',
                overflowWrap: 'anywhere',
              }}
            >
              <span
                style={{
                  display: 'block',
                  marginBottom: '2px',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                }}
              >
                {hLabel}
              </span>
              <span style={{ display: 'block' }}>{hDesc}</span>
            </div>,
            document.body,
          );
        })()}

      {pickerState &&
        createPortal(
          <>
            {showMobileSheet && (
              <div
                className="bottom-sheet-backdrop"
                style={{ zIndex: 5450 }}
                onClick={() => setPickerState(null)}
                aria-hidden="true"
              />
            )}
            <div
              data-sr-cipher-edit-portal="true"
              data-no-export="true"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'fixed',
                ...(isMobile
                  ? {
                      left: '12px',
                      right: '12px',
                      bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
                    }
                  : {
                      left: `${pickerState.left}px`,
                      ...(pickerState.top !== undefined ? { top: `${pickerState.top}px` } : {}),
                      ...(pickerState.bottom !== undefined ? { bottom: `${pickerState.bottom}px` } : {}),
                    }),
                zIndex: 5500,
              }}
            >
              <CipherPickerSubmenu
                placement="bottom-left"
                maxHeight={isMobile ? Math.round((typeof window !== 'undefined' ? window.innerHeight : 800) * 0.64) : pickerState.maxHeight}
                width={isMobile ? Math.max(240, (typeof window !== 'undefined' ? window.innerWidth : 360) - 24) : undefined}
                openAbove={isMobile ? false : pickerState.openAbove}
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
                  } else {
                    onChangeStepModule?.(idx, nextModId);
                  }
                }}
                onConvertToMarkdown={
                  pickerState.mode === 'change' && !isStacked ? onConvertToPlain : undefined
                }
              />
            </div>
          </>,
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
              padding: '6px 6px 6px 12px',
              borderRadius: cardR,
              background: 'var(--bg-elevated)',
              border: 'none',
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
                padding: '0 10px',
                height: '28px',
                borderRadius: btnR,
                border: 'none',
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
    </>
  );

  return inline ? popupTree : createPortal(popupTree, document.body);
}
