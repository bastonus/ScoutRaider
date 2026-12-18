/**
 * TextualView.tsx — Carnet de route en mode texte.
 * Intègre le nouvel éditeur Notion résultat-seul (TextVisualEditor + 370+ modules),
 * tout en conservant l'en-tête titre/couverture/altimétrie, les quick actions,
 * les étapes cartographiques calculées (si tracé actif), les badges d'étapes,
 * le bouton plein écran, et la barre d'état basse (erreurs + toggle Solutions Alt+S).
 */
import React, { useCallback, useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { ModuleId, NavLanguage } from '../../logic/types';
import { useApp } from '../../AppContext';
import { useViewport } from '../../hooks';
import { MODULE_META, ALL_MODULE_IDS } from '../../logic/ModuleRegistry';
import CarnetStepBlock, { StageHeaderBlock } from './CarnetStepBlock';
import CodeBlockPicker from './CodeBlockPicker';
import CarnetElevationBlock from './CarnetElevationBlock';
import { SR_GUTTER_WIDTH } from '../ui/ContextMenuLibrary';
import TextVisualEditor, { buildBlockFromAction } from '../editor/TextVisualEditor';
import { collabClient } from '../../collab/collabClient';

const EDITOR_GUTTER_OFFSET = SR_GUTTER_WIDTH + 8;
import SlashPalette, { type SlashInsertAction } from '../editor/SlashPalette';
import { syncAnnexeBlocks } from '../../logic/annexeRegistry';
import { normalizeDocumentLineBlocks } from '../../logic/blockSplit';
import {
    loadInstalledModuleIds,
    saveInstalledModuleIds,
} from '../../logic/installedModules';
import type { CarnetBlock, CarnetDocument, CarnetPageLayout } from '../../logic/carnetTypes';
import {
    DEFAULT_CARNET_PAGE_LAYOUT,
    DEFAULT_PAGE_FOOTER,
    DEFAULT_PAGE_HEADER,
    resolveDefaultPageMode,
} from '../../logic/carnetTypes';
import {
    MM_TO_PX,
    clearPageModeDomMutations,
    computeLivePagePagination,
    getPageDimensions,
    resolveHeaderFooterTokens,
    resolvePageGapPx,
    type LiveSplitHighlightBox,
} from '../../logic/PageExportEngine';
import PageModeToolbar from './PageModeToolbar';
import type { ImplementedModuleId } from '../../logic/ModuleEngine';
import type { CatalogEntry } from '../../modules/plannedCatalog';

/** Champ texte d'un bloc qui fusionne caractère par caractère via Y.Text. */
function collaborativeBlockText(block: CarnetBlock): { field: string; value: string } | null {
    if (block.type === 'markdown') return { field: 'content', value: block.content };
    if (block.type === 'cipher') return { field: 'clearText', value: block.clearText };
    return null;
}
import { mapRef } from '../map/MapComponent';
import L from 'leaflet';
import type { ViewMode } from '../../App';
import {
    AlertTriangle,
    KeyRound,
    CheckSquare, X, ChevronDown, Globe, Code2,
    ZoomIn, ZoomOut,
    Lightbulb, ArrowRight,
    Smile, Image as ImageIcon, Mountain, FileText, MoreHorizontal, Sparkles,
    Map as MapIcon,
    LayoutGrid,
} from 'lucide-react';

/** Nom par défaut unique du carnet, utilisé pour le placeholder et les titres de secours. */
const DEFAULT_DOCUMENT_TITLE = 'Carnet sans titre';
/** Reconnaît l'ancien libellé par défaut encore présent dans les états persistés. */
const DEFAULT_DOCUMENT_TITLE_RE = /^(document|carnet)\s+sans\s+titre$/i;

/** Renvoie le titre saisi, ou une chaîne vide s'il s'agit du titre par défaut. */
function normalizeDocumentTitle(raw: string | null | undefined): string {
    const value = raw || '';
    if (!value.trim() || DEFAULT_DOCUMENT_TITLE_RE.test(value.trim())) return '';
    return value;
}
function createBlankCarnetDocument(title = ''): CarnetDocument {
    return {
        title,
        blocks: [
            {
                id: `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                type: 'markdown',
                stageTag: 'Note',
                content: '',
            },
        ],
    };
}

function MultiSelectBatchBar({
    selectedCount,
    onBatchModule,
    onBatchLanguage,
    onDeselectAll
}: {
    selectedCount: number;
    onBatchModule: (moduleId: ModuleId) => void;
    onBatchLanguage: (lang?: NavLanguage) => void;
    onDeselectAll: () => void;
}) {
    const [moduleMenuOpen, setModuleMenuOpen] = useState(false);
    const [langMenuOpen, setLangMenuOpen] = useState(false);
    const moduleMenuRef = useRef<HTMLDivElement>(null);
    const langMenuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent | TouchEvent) => {
            if (moduleMenuRef.current && !moduleMenuRef.current.contains(e.target as Node)) {
                setModuleMenuOpen(false);
            }
            if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
                setLangMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('touchstart', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('touchstart', handleClickOutside);
        };
    }, []);

    const languages: { id?: NavLanguage; label: string }[] = [
        { id: undefined, label: 'Auto (Par défaut)' },
        { id: 'Horaire', label: 'Horaire (ex: 2h)' },
        { id: 'Cardinaux', label: 'Cardinaux (ex: N-NE)' },
        { id: 'Azimut', label: 'Azimut (ex: 60°)' },
        { id: 'Tournant', label: 'Tournant (ex: à droite)' },
    ];

    return (
        <div
            data-textual-pane="true"
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: '3px',
                height: '40px',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--sr-ed-tb-outer-r, 14px)',
                padding: '4px',
                boxShadow: 'var(--shadow-md)',
                pointerEvents: 'all',
                position: 'relative',
                animation: 'toolbarSwapIn 160ms cubic-bezier(0.16, 1, 0.3, 1)',
                maxWidth: 'calc(100vw - 32px)',
                boxSizing: 'border-box'
            }}
        >
            <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '0 10px',
                height: '32px',
                borderRadius: 'var(--sr-ed-tb-inner-r, 9px)',
                background: 'rgba(171, 241, 186, 0.15)',
                color: 'var(--accent-hover)',
                fontSize: '11px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                flexShrink: 0
            }}>
                <CheckSquare size={13} strokeWidth={2.4} />
                <span>{selectedCount} tronçon{selectedCount > 1 ? 's' : ''}</span>
            </div>

            <div style={{ position: 'relative' }} ref={moduleMenuRef}>
                <button
                    type="button"
                    onClick={() => { setModuleMenuOpen(v => !v); setLangMenuOpen(false); }}
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        height: '32px',
                        padding: '0 10px',
                        borderRadius: 'var(--sr-ed-tb-inner-r, 9px)',
                        border: `1px solid ${moduleMenuOpen ? 'var(--accent-default)' : 'transparent'}`,
                        background: moduleMenuOpen ? 'var(--bg-hover)' : 'transparent',
                        color: 'var(--text-primary)',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 100ms ease'
                    }}
                >
                    <Code2 size={12} color="var(--accent-hover)" />
                    <span>Changer de code</span>
                    <ChevronDown size={11} style={{ opacity: 0.6, transform: moduleMenuOpen ? 'rotate(180deg)' : 'none', transition: 'transform 120ms ease' }} />
                </button>

                {moduleMenuOpen && (
                    <div style={{
                        position: 'absolute',
                        top: 'calc(100% + 8px)',
                        left: 0,
                        zIndex: 1600,
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-strong)',
                        borderRadius: '12px',
                        boxShadow: 'var(--shadow-lg)',
                        padding: '6px',
                        minWidth: '200px',
                        maxHeight: '280px',
                        overflowY: 'auto',
                    }}>
                        <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-dim)', padding: '4px 6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            Appliquer aux {selectedCount} tronçons
                        </div>
                        {ALL_MODULE_IDS.map(mId => {
                            const meta = MODULE_META[mId];
                            return (
                                <button
                                    key={mId}
                                    type="button"
                                    onClick={() => {
                                        onBatchModule(mId);
                                        setModuleMenuOpen(false);
                                    }}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '7px',
                                        width: '100%',
                                        padding: '6px 8px',
                                        borderRadius: '8px',
                                        border: 'none',
                                        background: 'transparent',
                                        color: 'var(--text-primary)',
                                        fontSize: '11px',
                                        textAlign: 'left',
                                        cursor: 'pointer'
                                    }}
                                    onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                >
                                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: meta?.color || '#94a3b8', flexShrink: 0 }} />
                                    <span>{meta?.label || mId}</span>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            <div style={{ position: 'relative' }} ref={langMenuRef}>
                <button
                    type="button"
                    onClick={() => { setLangMenuOpen(v => !v); setModuleMenuOpen(false); }}
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        height: '32px',
                        padding: '0 10px',
                        borderRadius: 'var(--sr-ed-tb-inner-r, 9px)',
                        border: `1px solid ${langMenuOpen ? 'var(--accent-default)' : 'transparent'}`,
                        background: langMenuOpen ? 'var(--bg-hover)' : 'transparent',
                        color: 'var(--text-primary)',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 100ms ease'
                    }}
                >
                    <Globe size={12} color="var(--accent-hover)" />
                    <span>Guidage</span>
                    <ChevronDown size={11} style={{ opacity: 0.6, transform: langMenuOpen ? 'rotate(180deg)' : 'none', transition: 'transform 120ms ease' }} />
                </button>

                {langMenuOpen && (
                    <div style={{
                        position: 'absolute',
                        top: 'calc(100% + 8px)',
                        left: 0,
                        zIndex: 1600,
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-strong)',
                        borderRadius: '12px',
                        boxShadow: 'var(--shadow-lg)',
                        padding: '6px',
                        minWidth: '180px',
                    }}>
                        <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-dim)', padding: '4px 6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            Langue de guidage
                        </div>
                        {languages.map((l, i) => (
                            <button
                                key={i}
                                type="button"
                                onClick={() => {
                                    onBatchLanguage(l.id);
                                    setLangMenuOpen(false);
                                }}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    width: '100%',
                                    padding: '6px 8px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    background: 'transparent',
                                    color: 'var(--text-primary)',
                                    fontSize: '11px',
                                    textAlign: 'left',
                                    cursor: 'pointer'
                                }}
                                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                            >
                                <span>{l.label}</span>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <button
                type="button"
                onClick={onDeselectAll}
                title="Désélectionner tout (Échap)"
                style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    height: '32px',
                    padding: '0 10px',
                    borderRadius: 'var(--sr-ed-tb-inner-r, 10px)',
                    border: '1px solid transparent',
                    background: 'transparent',
                    color: 'var(--text-dim)',
                    fontSize: '11px',
                    cursor: 'pointer',
                    transition: 'all 100ms ease'
                }}
                onMouseEnter={e => {
                    e.currentTarget.style.background = 'var(--bg-hover)';
                    e.currentTarget.style.color = 'var(--text-primary)';
                }}
                onMouseLeave={e => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = 'var(--text-dim)';
                }}
            >
                <X size={12} />
                <span>Désélectionner</span>
            </button>
        </div>
    );
}

// ─── Barre d'état discrète en bas de l'éditeur (erreurs à gauche + Solutions à droite) ───
function TextualStatusBar({
    isSolution,
    onToggleSolution,
    errorItems,
    hasErrors,
    isPageMode,
    effectiveZoom,
    pageCount,
    currentPage,
    onZoomIn,
    onZoomOut,
    onZoomReset,
    onGoToPage,
    canZoomIn = true,
    canZoomOut = true,
}: {
    isSolution: boolean;
    onToggleSolution: () => void;
    errorItems: Array<{ stepId: string; stepLabel: string; message: string; severity: 'error' | 'warning' }>;
    hasErrors: boolean;
    isPageMode: boolean;
    effectiveZoom: number;
    pageCount: number;
    currentPage: number;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onZoomReset: () => void;
    onGoToPage: (page: number) => void;
    canZoomIn?: boolean;
    canZoomOut?: boolean;
}) {
    const errorCount = errorItems.length;
    const [pageDraft, setPageDraft] = useState(String(currentPage));

    useEffect(() => {
        setPageDraft(String(currentPage));
    }, [currentPage]);

    const commitPage = () => {
        const parsed = Number.parseInt(pageDraft, 10);
        if (Number.isFinite(parsed)) onGoToPage(parsed);
        else setPageDraft(String(currentPage));
    };

    const iconBtn: React.CSSProperties = {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '22px',
        height: '22px',
        padding: 0,
        border: 'none',
        borderRadius: '5px',
        background: 'transparent',
        color: 'var(--text-dim)',
        cursor: 'pointer',
        transition: 'background 100ms ease, color 100ms ease',
    };

    return (
        <div
            data-textual-pane="true"
            style={{
                height: '28px',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                padding: '0 14px',
                borderTop: '1px solid var(--border-subtle)',
                background: 'var(--bg-base)',
                fontSize: '12px',
                color: 'var(--text-dim)',
                userSelect: 'none',
                position: 'relative',
                zIndex: 100,
            }}
        >
            {/* Gauche : erreurs / anomalies détectées dans le carnet */}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', minWidth: 0 }}>
                {errorCount > 0 && (
                    <>
                        <button
                            type="button"
                            onClick={() => window.dispatchEvent(new CustomEvent('textual:open-errors'))}
                            title={`${errorCount} anomalie${errorCount > 1 ? 's' : ''} détectée${errorCount > 1 ? 's' : ''} — Cliquer pour voir`}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '2px 7px',
                                borderRadius: '4px',
                                border: 'none',
                                background: hasErrors ? 'rgba(239, 68, 68, 0.14)' : 'rgba(245, 158, 11, 0.14)',
                                color: hasErrors ? 'var(--semantic-red)' : 'var(--semantic-orange)',
                                fontSize: '11.5px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            <AlertTriangle size={12} />
                            <span>{errorCount} anomalie{errorCount > 1 ? 's' : ''}</span>
                        </button>
                        <ErrorBottomSheet errorItems={errorItems} />
                    </>
                )}
            </div>

            {/* Centre : zoom + pagination (mode page uniquement) */}
            {isPageMode && (
                <div
                    role="group"
                    aria-label="Zoom et pagination"
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '2px',
                        flexShrink: 0,
                        marginLeft: 'auto',
                    }}
                >
                    <button
                        type="button"
                        style={{ ...iconBtn, opacity: canZoomOut ? 1 : 0.4, cursor: canZoomOut ? 'pointer' : 'default' }}
                        title="Zoom arrière"
                        aria-label="Zoom arrière"
                        disabled={!canZoomOut}
                        onClick={onZoomOut}
                        onMouseEnter={(e) => { if (canZoomOut) { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text-primary)'; } }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-dim)'; }}
                    >
                        <ZoomOut size={13} />
                    </button>
                    <button
                        type="button"
                        title="Réinitialiser le zoom (ajusté à la largeur)"
                        onClick={onZoomReset}
                        style={{
                            minWidth: '44px',
                            height: '22px',
                            padding: '0 4px',
                            border: 'none',
                            borderRadius: '5px',
                            background: 'transparent',
                            color: 'var(--text-secondary)',
                            fontFamily: 'inherit',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            fontVariantNumeric: 'tabular-nums',
                            cursor: 'pointer',
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-hover)'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                    >
                        {Math.round(effectiveZoom * 100)}%
                    </button>
                    <button
                        type="button"
                        style={{ ...iconBtn, opacity: canZoomIn ? 1 : 0.4, cursor: canZoomIn ? 'pointer' : 'default' }}
                        title={canZoomIn ? 'Zoom avant' : 'Zoom maximum : la page est ajustée à la largeur'}
                        aria-label="Zoom avant"
                        disabled={!canZoomIn}
                        onClick={onZoomIn}
                        onMouseEnter={(e) => { if (canZoomIn) { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text-primary)'; } }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-dim)'; }}
                    >
                        <ZoomIn size={13} />
                    </button>

                    <span aria-hidden="true" style={{ width: '1px', height: '14px', background: 'var(--border-subtle)', margin: '0 6px' }} />

                    <input
                        type="text"
                        inputMode="numeric"
                        aria-label="Page courante"
                        value={pageDraft}
                        onChange={(e) => setPageDraft(e.target.value.replace(/[^0-9]/g, ''))}
                        onBlur={commitPage}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
                            else if (e.key === 'Escape') { setPageDraft(String(currentPage)); e.currentTarget.blur(); }
                        }}
                        style={{
                            width: '30px',
                            height: '22px',
                            padding: '0 4px',
                            boxSizing: 'border-box',
                            border: '1px solid transparent',
                            borderRadius: '5px',
                            background: 'transparent',
                            color: 'var(--text-primary)',
                            fontFamily: 'inherit',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            fontVariantNumeric: 'tabular-nums',
                            textAlign: 'center',
                            outline: 'none',
                        }}
                        onFocus={(e) => { e.currentTarget.style.borderColor = 'var(--accent-default)'; e.currentTarget.style.background = 'var(--bg-surface)'; }}
                        onBlurCapture={(e) => { e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.background = 'transparent'; }}
                    />
                    <span style={{ fontSize: '11.5px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        / {Math.max(pageCount, 1)}
                    </span>
                </div>
            )}

            {/* Droite : toggle Solutions discret */}
            <button
                type="button"
                role="switch"
                aria-checked={isSolution}
                onClick={onToggleSolution}
                title={isSolution ? 'Masquer les solutions (Alt+S)' : 'Afficher les solutions (Alt+S)'}
                style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    border: 'none',
                    background: isSolution ? 'rgba(245, 158, 11, 0.14)' : 'transparent',
                    color: isSolution ? 'var(--semantic-orange)' : 'var(--text-dim)',
                    fontSize: '12px',
                    fontWeight: isSolution ? 600 : 400,
                    cursor: 'pointer',
                    transition: 'background 100ms ease, color 100ms ease',
                    flexShrink: 0,
                    marginLeft: isPageMode ? '8px' : 'auto',
                }}
                onMouseEnter={e => { if (!isSolution) e.currentTarget.style.background = 'var(--bg-hover)'; }}
                onMouseLeave={e => { if (!isSolution) e.currentTarget.style.background = 'transparent'; }}
            >
                <Lightbulb size={12} />
                <span className="sr-status-solutions-label">Solutions</span>
                <span className="sr-status-solutions-label" style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', opacity: 0.65 }}>Alt+S</span>
            </button>
        </div>
    );
}

// Bottom sheet pour les erreurs (s'ouvre vers le haut depuis le bas-gauche)
function ErrorBottomSheet({ errorItems }: { errorItems: Array<{ stepId: string; stepLabel: string; message: string; severity: 'error' | 'warning' }> }) {
    const [isOpen, setIsOpen] = useState(false);
    const sheetRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleOpen = () => setIsOpen(prev => !prev);
        window.addEventListener('textual:open-errors', handleOpen);
        const handleClickOutside = (e: MouseEvent) => {
            if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) setIsOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            window.removeEventListener('textual:open-errors', handleOpen);
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    const handleJumpToError = (stepId: string) => {
        setIsOpen(false);
        const el = document.getElementById(`carnet-step-${stepId}`);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.style.transition = 'box-shadow 0.2s';
            el.style.boxShadow = '0 0 0 2px #ef4444';
            setTimeout(() => { el.style.boxShadow = 'none'; }, 2000);
        }
    };

    if (!isOpen) return null;

    return (
        <div
            ref={sheetRef}
            style={{
                position: 'absolute',
                bottom: 'calc(100% + 8px)',
                left: 0,
                zIndex: 1600,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-strong)',
                borderRadius: '12px',
                boxShadow: 'var(--shadow-lg)',
                padding: '6px',
                minWidth: '260px',
                maxWidth: '340px',
                maxHeight: '380px',
                overflowY: 'auto',
                transformOrigin: 'bottom left',
            }}
        >
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-dim)', padding: '4px 8px 6px', textTransform: 'uppercase', letterSpacing: '0.04em', borderBottom: '1px solid var(--border-subtle)', marginBottom: '4px' }}>
                Anomalies & Contraintes ({errorItems.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                {errorItems.map((item, idx) => (
                    <div
                        key={idx}
                        onClick={() => handleJumpToError(item.stepId)}
                        style={{
                            display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px',
                            padding: '6px 8px', borderRadius: '8px', background: 'transparent', cursor: 'pointer',
                            transition: 'all 80ms ease'
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    >
                        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                            <span style={{ fontSize: '11px', fontWeight: 700, color: item.severity === 'error' ? '#ef4444' : '#f59e0b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: item.severity === 'error' ? '#ef4444' : '#f59e0b' }} />
                                {item.stepLabel}
                            </span>
                            <span style={{ fontSize: '10.5px', color: 'var(--text-default)', lineHeight: 1.3, marginTop: '2px' }}>
                                {item.message}
                            </span>
                        </div>
                        <ArrowRight size={12} color="var(--text-dim)" style={{ marginTop: '3px', flexShrink: 0 }} />
                    </div>
                ))}
            </div>
        </div>
    );
}

const PAGE_ICONS = ['🧭', '🏕️', '🗺️', '🥾', '🌲', '🔥'];

function CarnetDocumentTitle({
    onEnterToBody,
    hasGeneralMap = false,
    onToggleGeneralMap,
}: {
    onEnterToBody?: () => void;
    hasGeneralMap?: boolean;
    onToggleGeneralMap?: () => void;
}) {
    const { state, dispatch } = useApp();
    const { isMobile } = useViewport();
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const [title, setTitle] = useState(normalizeDocumentTitle(state.document_title));
    const [hovered, setHovered] = useState(false);
    const [iconIdx, setIconIdx] = useState<number | null>(null);
    const [showCover, setShowCover] = useState(false);

    useEffect(() => {
        setTitle(normalizeDocumentTitle(state.document_title));
    }, [state.document_title]);

    const adjustHeight = () => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
        }
    };

    useEffect(() => {
        adjustHeight();
    }, [title]);

    // Recalcule la hauteur quand la largeur change (zoom, format, mode page).
    useEffect(() => {
        const el = textareaRef.current;
        const parent = el?.parentElement;
        if (!el || !parent) return;
        const ro = typeof ResizeObserver !== 'undefined'
            ? new ResizeObserver(() => adjustHeight())
            : null;
        ro?.observe(parent);
        window.addEventListener('resize', adjustHeight);
        document.fonts?.ready.then(() => adjustHeight()).catch(() => undefined);
        return () => {
            ro?.disconnect();
            window.removeEventListener('resize', adjustHeight);
        };
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const val = e.target.value.replace(/[\r\n]+/g, ' ');
        setTitle(val);
        dispatch({ type: 'SET_DOCUMENT_TITLE', title: val });
    };

    const handleBlur = () => {
        const clean = title.trim();
        if (clean !== title) {
            setTitle(clean);
            dispatch({ type: 'SET_DOCUMENT_TITLE', title: clean });
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            textareaRef.current?.blur();
            onEnterToBody?.();
        }
        if (e.key === 'Escape') {
            textareaRef.current?.blur();
        }
    };

    return (
        <div
            className="carnet-document-title-wrapper"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            style={{
                display: 'flex',
                flexDirection: 'column',
                width: '100%',
                marginBottom: '12px',
                marginTop: '4px',
                boxSizing: 'border-box',
            }}
        >
            {showCover && (
                <div style={{
                    marginLeft: `${EDITOR_GUTTER_OFFSET}px`,
                    height: '96px',
                    borderRadius: 0,
                    marginBottom: '16px',
                    background: 'linear-gradient(135deg, rgba(171, 241, 186, 0.22), rgba(15, 23, 42, 0.85))',
                    border: '1px solid var(--border-subtle)',
                    position: 'relative',
                }}>
                    {(hovered || isMobile) && (
                        <button
                            type="button"
                            onClick={() => setShowCover(false)}
                            style={{
                                position: 'absolute', right: '8px', bottom: '8px',
                                padding: '3px 8px', borderRadius: '5px', border: 'none',
                                background: 'rgba(0,0,0,0.55)', color: 'var(--text-secondary)',
                                fontSize: '12px', cursor: 'pointer',
                            }}
                        >
                            Retirer la couverture
                        </button>
                    )}
                </div>
            )}

            <div
                data-no-export="true"
                className="sr-doc-title-quick-actions"
                style={{
                paddingLeft: `${EDITOR_GUTTER_OFFSET}px`,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                height: '24px',
                marginBottom: '4px',
                opacity: (hovered || isMobile) ? 1 : 0,
                pointerEvents: (hovered || isMobile) ? 'auto' : 'none',
                transition: 'opacity 120ms ease',
            }}>
                <button
                    type="button"
                    onClick={() => setIconIdx(i => (i === null ? 0 : (i + 1 >= PAGE_ICONS.length ? null : i + 1)))}
                    style={{
                        display: 'inline-flex', alignItems: 'center', gap: '5px',
                        background: 'transparent', border: 'none', borderRadius: '5px',
                        padding: '2px 6px', color: 'var(--text-dim)', fontSize: '12px', cursor: 'pointer',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-dim)'; }}
                >
                    <Smile size={13} />
                    <span>{iconIdx === null ? 'Ajouter une icône' : 'Changer l\'icône'}</span>
                </button>
                <button
                    type="button"
                    onClick={() => setShowCover(c => !c)}
                    style={{
                        display: 'inline-flex', alignItems: 'center', gap: '5px',
                        background: 'transparent', border: 'none', borderRadius: '5px',
                        padding: '2px 6px', color: 'var(--text-dim)', fontSize: '12px', cursor: 'pointer',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-dim)'; }}
                >
                    <ImageIcon size={13} />
                    <span>{showCover ? 'Masquer la couverture' : 'Ajouter une couverture'}</span>
                </button>
                <button
                    type="button"
                    onClick={() => dispatch({ type: 'TOGGLE_ELEVATION_PROFILE' })}
                    style={{
                        display: 'inline-flex', alignItems: 'center', gap: '5px',
                        background: 'transparent', border: 'none', borderRadius: '5px',
                        padding: '2px 6px',
                        color: state.carnet_include_elevation_profile ? 'var(--accent-hover)' : 'var(--text-dim)',
                        fontSize: '12px', cursor: 'pointer',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; if (!state.carnet_include_elevation_profile) e.currentTarget.style.color = 'var(--text-primary)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = state.carnet_include_elevation_profile ? 'var(--accent-hover)' : 'var(--text-dim)'; }}
                >
                    <Mountain size={13} />
                    <span>{state.carnet_include_elevation_profile ? 'Masquer le profil' : 'Profil altimétrique'}</span>
                </button>
                <button
                    type="button"
                    onClick={onToggleGeneralMap}
                    style={{
                        display: 'inline-flex', alignItems: 'center', gap: '5px',
                        background: 'transparent', border: 'none', borderRadius: '5px',
                        padding: '2px 6px',
                        color: hasGeneralMap ? 'var(--accent-hover)' : 'var(--text-dim)',
                        fontSize: '12px', cursor: 'pointer',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; if (!hasGeneralMap) e.currentTarget.style.color = 'var(--text-primary)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = hasGeneralMap ? 'var(--accent-hover)' : 'var(--text-dim)'; }}
                >
                    <MapIcon size={13} />
                    <span>{hasGeneralMap ? 'Retirer la carte générale' : 'Carte générale'}</span>
                </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', width: '100%' }}>
                <div style={{ width: `${EDITOR_GUTTER_OFFSET}px`, minWidth: `${EDITOR_GUTTER_OFFSET}px`, flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {iconIdx !== null && (
                        <button
                            type="button"
                            onClick={() => setIconIdx(i => (i === null ? 0 : (i + 1) % PAGE_ICONS.length))}
                            title="Cliquer pour changer d'icône"
                            style={{
                                width: '44px', height: '44px', fontSize: '34px', lineHeight: 1,
                                background: 'transparent', border: 'none', borderRadius: '8px',
                                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                padding: 0,
                            }}
                            onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-hover)')}
                            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                        >
                            {PAGE_ICONS[iconIdx]}
                        </button>
                    )}
                    <style>{`.carnet-document-title-input::placeholder { color: var(--text-dim); opacity: 0.45; font-weight: 700; }`}</style>
                    <textarea
                        ref={textareaRef}
                        className="carnet-document-title-input"
                        value={title}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        onKeyDown={handleKeyDown}
                        placeholder={DEFAULT_DOCUMENT_TITLE}
                        aria-label="Titre du document"
                        rows={1}
                        spellCheck={false}
                        style={{
                            width: '100%',
                            background: 'transparent',
                            border: 'none',
                            borderRadius: 0,
                            outline: 'none',
                            resize: 'none',
                            overflow: 'hidden',
                            fontSize: 'clamp(32px, 4vw, 42px)',
                            fontWeight: 700,
                            letterSpacing: '-0.03em',
                            color: 'var(--text-primary)',
                            fontFamily: 'var(--font-heading, "Adwaita Sans", Cantarell, system-ui, sans-serif)',
                            lineHeight: 1.15,
                            padding: 0,
                            margin: 0,
                            boxSizing: 'border-box',
                        }}
                    />
                </div>
            </div>
        </div>
    );
}

export interface TextualViewProps {
    onExport?: () => void;
    viewMode?: ViewMode;
    onViewModeChange?: (mode: ViewMode) => void;
    onToggleSidebar?: (side: 'left' | 'right') => void;
    rightSidebarOpen?: boolean;
    /**
     * Rendu hors écran utilisé comme source d'export. Il ne doit jamais
     * intercepter les interactions ni modifier le document persistant.
     */
    headless?: boolean;
    /** Force la mise en page paginée, même si le document est en mode flux. */
    forcePageMode?: boolean;
    /** Mise en page imposée par l'export (format, orientation, marges…). */
    layoutOverride?: CarnetPageLayout;
    /** Clé globale où exposer le flux paginé (les exports lisent ce nœud). */
    exportRootKey?: string;
    /** Appelé dès que le flux paginé est monté. */
    onExportRootReady?: (root: HTMLElement, layout: CarnetPageLayout) => void;
}

interface DocHistoryState {
    past: CarnetDocument[];
    present: CarnetDocument;
    future: CarnetDocument[];
}

export default function TextualView({
    viewMode = 'split',
    onViewModeChange,
    onToggleSidebar,
    rightSidebarOpen,
    headless = false,
    forcePageMode = false,
    layoutOverride,
    exportRootKey = '__srCarnetExportRoot',
    onExportRootReady,
}: TextualViewProps) {
    const { state, dispatch } = useApp();
    const steps = state.carnet_steps || [];
    const computedSteps = useMemo(() => steps.filter(s => !s.isManual), [steps]);
    const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth < 768 : false);
    const [viewportWidth, setViewportWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1280);
    const [paneWidth, setPaneWidth] = useState<number | undefined>(undefined);

    useEffect(() => {
        const handleResize = () => {
            setIsMobile(window.innerWidth < 768);
            setViewportWidth(window.innerWidth);
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // ─── État du document TextVisualEditor (persisté par projet) ────────────────
    const storageKey = useMemo(() => {
        const docKey = state.cloud_project_id || state.current_filepath || 'default';
        return `scoutraider_carnet_doc_v1_${docKey}`;
    }, [state.cloud_project_id, state.current_filepath]);

    const generatedStepModuleIds = useMemo(() => {
        const ids = new Set<string>();
        for (const s of state.carnet_steps) {
            if (s.moduleId) ids.add(s.moduleId);
            if (s.cipherStack) {
                for (const st of s.cipherStack) {
                    if (st.moduleId) ids.add(st.moduleId);
                }
            }
        }
        return Array.from(ids);
    }, [state.carnet_steps]);
    const generatedStepModuleIdsRef = useRef<string[]>(generatedStepModuleIds);
    generatedStepModuleIdsRef.current = generatedStepModuleIds;

    const loadDocForKey = useCallback((key: string, fallbackTitle: string): CarnetDocument => {
        try {
            const saved = localStorage.getItem(key);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed && Array.isArray(parsed.blocks) && parsed.blocks.length > 0) {
                    return syncAnnexeBlocks(
                        normalizeDocumentLineBlocks(parsed),
                        generatedStepModuleIdsRef.current,
                    );
                }
            }
        } catch {
            // ignore
        }
        return syncAnnexeBlocks(
            createBlankCarnetDocument(normalizeDocumentTitle(fallbackTitle)),
            generatedStepModuleIdsRef.current,
        );
    }, []);

    const [history, setHistory] = useState<DocHistoryState>(() => ({
        past: [],
        present: loadDocForKey(storageKey, state.document_title || ''),
        future: [],
    }));

    const prevStorageKeyRef = useRef(storageKey);
    useEffect(() => {
        if (prevStorageKeyRef.current !== storageKey) {
            const previousKey = prevStorageKeyRef.current;
            prevStorageKeyRef.current = storageKey;
            // Un document invité non enregistré passe de la clé « default » à
            // l'identifiant cloud après connexion : on migre le brouillon pour
            // ne pas recharger un document vide.
            if (previousKey === 'scoutraider_carnet_doc_v1_default') {
                try {
                    const currentDraft = localStorage.getItem(previousKey);
                    if (currentDraft && !localStorage.getItem(storageKey)) {
                        localStorage.setItem(storageKey, currentDraft);
                    }
                } catch {
                    /* stockage indisponible */
                }
            }
            setHistory({
                past: [],
                present: loadDocForKey(storageKey, state.document_title || ''),
                future: [],
            });
        }
    }, [storageKey, loadDocForKey, state.document_title]);

    const doc = history.present;
    const hasGeneralMap = useMemo(
        () => doc.blocks.some((block) => block.type === 'map_general'),
        [doc.blocks],
    );
    const generatedStepModuleKey = generatedStepModuleIds.join(',');
    /** Dernière valeur texte connue de Yjs, pour ne pas renvoyer les échos. */
    const collaborativeTextRef = useRef<Map<string, string>>(new Map());

    // ─── Synchro temps réel du carnet (blocs libres) ────────────────────────
    // Le carnet vit dans localStorage, hors AppState : on signale chaque
    // modification pour que useCollabSync la pousse dans Yjs.
    useEffect(() => {
        if (headless) return;
        if (typeof window === 'undefined') return;
        window.dispatchEvent(new CustomEvent('scoutraider:carnet-doc-changed', { detail: { doc } }));
    }, [doc, headless]);

    // Pousse immédiatement les champs texte locaux dans leur Y.Text.
    useEffect(() => {
        if (headless) return;
        if (!collabClient.active) return;
        for (const block of doc.blocks) {
            const entry = collaborativeBlockText(block);
            if (!entry) continue;
            const key = `${block.id}:${entry.field}`;
            if (collaborativeTextRef.current.get(key) === entry.value) continue;
            collaborativeTextRef.current.set(key, entry.value);
            collabClient.applyLocalCarnetText(block.id, entry.field, entry.value);
        }
    }, [doc, headless]);

    useEffect(() => {
        if (headless) return;
        const onRemoteDoc = (event: Event) => {
            const incoming = (event as CustomEvent)?.detail?.doc as CarnetDocument | undefined;
            if (!incoming || !Array.isArray(incoming.blocks)) return;
            // Les textes arrivent déjà fusionnés par Yjs : on les mémorise pour
            // que l'effet local ne les renvoie pas en écho.
            for (const block of incoming.blocks) {
                const entry = collaborativeBlockText(block);
                if (entry) collaborativeTextRef.current.set(`${block.id}:${entry.field}`, entry.value);
            }
            setHistory((prev) => {
                if (JSON.stringify(prev.present) === JSON.stringify(incoming)) return prev;
                // Mise à jour distante : on ne l'ajoute pas à l'historique undo.
                return { past: prev.past, present: incoming, future: [] };
            });
        };
        window.addEventListener('scoutraider:remote-carnet-doc', onRemoteDoc);
        return () => window.removeEventListener('scoutraider:remote-carnet-doc', onRemoteDoc);
    }, [headless]);

    // Fusion caractère par caractère d'un bloc en cours d'édition.
    useEffect(() => {
        if (headless) return;
        const onRemoteText = (event: Event) => {
            const detail = (event as CustomEvent<{ blockId?: string; field?: string; text?: string }>)?.detail;
            const blockId = detail?.blockId;
            const text = detail?.text;
            if (!blockId || typeof text !== 'string') return;
            const field = detail?.field === 'clearText' ? 'clearText' : 'content';
            collaborativeTextRef.current.set(`${blockId}:${field}`, text);
            setHistory((prev) => {
                const index = prev.present.blocks.findIndex((block) => block.id === blockId);
                if (index < 0) return prev;
                const current = prev.present.blocks[index];
                const blocks = prev.present.blocks.slice();
                if (field === 'content' && current.type === 'markdown') {
                    if (current.content === text) return prev;
                    blocks[index] = { ...current, content: text };
                } else if (field === 'clearText' && current.type === 'cipher') {
                    if (current.clearText === text) return prev;
                    blocks[index] = { ...current, clearText: text };
                } else {
                    return prev;
                }
                return { past: prev.past, present: { ...prev.present, blocks }, future: [] };
            });
        };
        window.addEventListener('scoutraider:remote-carnet-text', onRemoteText);
        return () => window.removeEventListener('scoutraider:remote-carnet-text', onRemoteText);
    }, [headless]);

    useEffect(() => {
        setHistory((prevHist) => {
            const next = syncAnnexeBlocks(prevHist.present, generatedStepModuleIdsRef.current);
            if (JSON.stringify(prevHist.present) === JSON.stringify(next)) {
                return prevHist;
            }
            return { ...prevHist, present: next };
        });
    }, [generatedStepModuleKey]);
    const lastBurstRef = useRef<{ time: number; key: string }>({ time: 0, key: '' });

    const commitDocUpdate = useCallback(
        (updater: CarnetDocument | ((prev: CarnetDocument) => CarnetDocument), forceNewStep = false) => {
            const now = Date.now();
            setHistory((prevHist) => {
                const rawNext = typeof updater === 'function' ? updater(prevHist.present) : updater;
                const next = syncAnnexeBlocks(rawNext, generatedStepModuleIdsRef.current);
                if (JSON.stringify(prevHist.present) === JSON.stringify(next)) {
                    return prevHist;
                }

                let burstKey = '';
                if (!forceNewStep && prevHist.present.blocks.length === next.blocks.length) {
                    if (prevHist.present.title !== next.title && JSON.stringify(prevHist.present.blocks) === JSON.stringify(next.blocks)) {
                        burstKey = 'doc:title';
                    } else {
                        const changed = next.blocks.filter(
                            (b, i) => JSON.stringify(b) !== JSON.stringify(prevHist.present.blocks[i]),
                        );
                        if (
                            changed.length === 1 &&
                            (changed[0].type === 'markdown' ||
                                changed[0].type === 'cipher' ||
                                changed[0].type === 'annexe')
                        ) {
                            burstKey = `blk:${changed[0].id}`;
                        } else if (
                            changed.length > 1 &&
                            changed.every(
                                (b) => b.type === 'annexe' || b.type === 'cipher' || b.type === 'markdown',
                            )
                        ) {
                            burstKey = `sync:${changed.map((b) => b.id).join(',')}`;
                        }
                    }
                }

                const shouldCoalesce =
                    Boolean(burstKey) &&
                    prevHist.past.length > 0 &&
                    lastBurstRef.current.key === burstKey &&
                    now - lastBurstRef.current.time < 700;

                lastBurstRef.current = { time: now, key: burstKey };

                if (shouldCoalesce) {
                    return { past: prevHist.past, present: next, future: [] };
                }

                return {
                    past: [...prevHist.past, prevHist.present].slice(-80),
                    present: next,
                    future: [],
                };
            });
            window.dispatchEvent(new CustomEvent('scoutraider:document-edited'));
        },
        [],
    );

    const toggleGeneralMap = useCallback(() => {
        commitDocUpdate((prev) => {
            const existing = prev.blocks.find((block) => block.type === 'map_general');
            if (existing) {
                return {
                    ...prev,
                    blocks: prev.blocks.filter((block) => block.id !== existing.id),
                };
            }
            const block = buildBlockFromAction({ kind: 'map_general' });
            block.anchorSegmentIdx = -1;
            return {
                ...prev,
                blocks: [block, ...prev.blocks],
            };
        });
    }, [commitDocUpdate]);

    const handleUndo = useCallback(() => {        lastBurstRef.current = { time: 0, key: '' };
        setHistory((prevHist) => {
            if (prevHist.past.length === 0) return prevHist;
            const previous = prevHist.past[prevHist.past.length - 1];
            return {
                past: prevHist.past.slice(0, -1),
                present: previous,
                future: [prevHist.present, ...prevHist.future].slice(0, 80),
            };
        });
    }, []);

    const handleRedo = useCallback(() => {
        lastBurstRef.current = { time: 0, key: '' };
        setHistory((prevHist) => {
            if (prevHist.future.length === 0) return prevHist;
            const [next, ...restFuture] = prevHist.future;
            return {
                past: [...prevHist.past, prevHist.present].slice(-80),
                present: next,
                future: restFuture,
            };
        });
    }, []);

    // Persist doc to localStorage
    useEffect(() => {
        if (headless) return;
        try {
            localStorage.setItem(storageKey, JSON.stringify(doc));
        } catch {
            // ignore quota errors
        }
    }, [headless, storageKey, doc]);

    // Sync state.document_title -> doc.title
    useEffect(() => {
        const cleanTitle = normalizeDocumentTitle(state.document_title);
        if (cleanTitle !== doc.title) {
            setHistory((prev) => ({
                ...prev,
                present: { ...prev.present, title: cleanTitle },
            }));
        }
    }, [state.document_title]);

    // Installed modules state (synced with Marketplace via storage + custom event)
    const [installedModuleIds, setInstalledModuleIds] = useState<ImplementedModuleId[]>(() => loadInstalledModuleIds());
    useEffect(() => {
        saveInstalledModuleIds(installedModuleIds);
    }, [installedModuleIds]);

    useEffect(() => {
        const syncInstalled = () => setInstalledModuleIds(loadInstalledModuleIds());
        window.addEventListener('scoutraider:installed-modules-changed', syncInstalled);
        window.addEventListener('storage', syncInstalled);
        return () => {
            window.removeEventListener('scoutraider:installed-modules-changed', syncInstalled);
            window.removeEventListener('storage', syncInstalled);
        };
    }, []);

    const [focusBlockRequest, setFocusBlockRequest] = useState<{ blockId: string; seq: number } | null>(null);
    const focusBlockSeqRef = useRef(0);
    const consumedFocusSeqRef = useRef(0);
    const consumeFocusSeq = useCallback((seq: number) => {
        if (seq <= consumedFocusSeqRef.current) return false;
        consumedFocusSeqRef.current = seq;
        return true;
    }, []);

    const insertActionIntoDoc = useCallback((action: SlashInsertAction) => {
        const newBlock = buildBlockFromAction(action);
        commitDocUpdate((prev) => {
            const isSingleEmpty =
                prev.blocks.length === 1 &&
                prev.blocks[0].type === 'markdown' &&
                !prev.blocks[0].content.trim();
            if (isSingleEmpty && newBlock.type !== 'annexe') {
                return { ...prev, blocks: [newBlock] };
            }
            return { ...prev, blocks: [...prev.blocks, newBlock] };
        }, true);
        focusBlockSeqRef.current += 1;
        setFocusBlockRequest({ blockId: newBlock.id, seq: focusBlockSeqRef.current });
    }, [commitDocUpdate]);

    // Listen to global insert events from Marketplace / CodeCatalogModal / Workbench
    useEffect(() => {
        const onInsertEvent = (e: Event) => {
            const detail = (e as CustomEvent)?.detail;
            if (!detail) return;

            if (detail.kind === 'catalog_entry' && detail.entry) {
                const entry = detail.entry as CatalogEntry;
                if (entry.status === 'implemented' && entry.implementedModuleId) {
                    const modId = entry.implementedModuleId as ImplementedModuleId;
                    setInstalledModuleIds((prev) => (prev.includes(modId) ? prev : [...prev, modId]));
                    if (modId === 'gilwell') insertActionIntoDoc({ kind: 'gilwell' });
                    else if (modId === 'profil_altimetrique') insertActionIntoDoc({ kind: 'elevation' });
                    else if (modId === 'apercu_carte' || modId === 'carte_simple') insertActionIntoDoc({ kind: 'map_overview' });
                    else insertActionIntoDoc({ kind: 'cipher', moduleId: modId });
                } else {
                    insertActionIntoDoc({ kind: 'planned_stub', entry });
                }
                return;
            }

            if (detail.kind === 'tool' && detail.moduleId) {
                const moduleId = detail.moduleId as ImplementedModuleId;
                setInstalledModuleIds((prev) => (prev.includes(moduleId) ? prev : [...prev, moduleId]));
                if (moduleId === 'gilwell') insertActionIntoDoc({ kind: 'gilwell' });
                else if (moduleId === 'profil_altimetrique') insertActionIntoDoc({ kind: 'elevation' });
                else if (moduleId === 'apercu_carte' || moduleId === 'carte_simple') insertActionIntoDoc({ kind: 'map_overview' });
                else if (moduleId === 'texte_clair') {
                    insertActionIntoDoc({
                        kind: 'markdown',
                        template: detail.sampleText || 'Rendez-vous au point de rassemblement.',
                    });
                } else {
                    insertActionIntoDoc({ kind: 'cipher', moduleId, clearText: detail.sampleText });
                }
                return;
            }

            if (detail.kind === 'cipher' && detail.moduleId) {
                const moduleId = detail.moduleId as ImplementedModuleId;
                setInstalledModuleIds((prev) => (prev.includes(moduleId) ? prev : [...prev, moduleId]));
                insertActionIntoDoc({
                    kind: 'cipher',
                    moduleId,
                    clearText: detail.sampleText,
                    vigenereKey: moduleId === 'vigenere' ? detail.vigenereKey || 'MOUSTACHE' : undefined,
                });
            }
        };

        window.addEventListener('scoutraider:insert-carnet-block', onInsertEvent);
        return () => window.removeEventListener('scoutraider:insert-carnet-block', onInsertEvent);
    }, [insertActionIntoDoc]);

    // Quick Actions SlashPalette state
    const [quickSlashState, setQuickSlashState] = useState<{
        open: boolean;
        pos: { x: number; y: number };
    }>({ open: false, pos: { x: 160, y: 240 } });

    // Computed route step handlers (when route is drawn on the map)
    const [pickingCodeFor, setPickingCodeFor] = useState<{ stepId: string; anchorSegmentIdx?: number } | null>(null);
    const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
    const [lastSelectedKey, setLastSelectedKey] = useState<string | null>(null);
    const [hiddenToastStepId, setHiddenToastStepId] = useState<string | null>(null);

    useEffect(() => {
        const onHidden = (e: Event) => {
            const detail = (e as CustomEvent).detail;
            if (detail?.stepId) {
                setHiddenToastStepId(detail.stepId);
                setTimeout(() => setHiddenToastStepId(prev => (prev === detail.stepId ? null : prev)), 5000);
            }
        };
        window.addEventListener('textual:block-hidden', onHidden);
        return () => window.removeEventListener('textual:block-hidden', onHidden);
    }, []);

    const flatItems = useMemo(() => {
        const list: Array<{ key: string; stepId: string; segIdx?: number; stepIndex: number; lineIdx: number }> = [];
        computedSteps.forEach((step, sIdx) => {
            const segIndices = (step.stepIndices && step.stepIndices.length > 0)
                ? step.stepIndices
                : (step.originalSegmentIndex !== undefined ? [step.originalSegmentIndex] : [0]);
            segIndices.forEach((segIdx: number, lIdx: number) => {
                list.push({ key: `seg-${segIdx}`, stepId: step.id, segIdx, stepIndex: sIdx, lineIdx: lIdx });
            });
        });
        return list;
    }, [computedSteps]);

    const stageLabelMap = useMemo(() => {
        const map = new Map<string, string>();
        const assignedStages = new Set<string>();
        if (state.stages.length > 0 && computedSteps.length > 0) {
            const firstStep = computedSteps[0];
            const firstSegIdx = (firstStep.stepIndices && firstStep.stepIndices.length > 0)
                ? firstStep.stepIndices[0]
                : (firstStep.segmentIndices && firstStep.segmentIndices.length > 0)
                    ? firstStep.segmentIndices[0]
                    : (firstStep.originalSegmentIndex !== undefined ? firstStep.originalSegmentIndex : undefined);
            const firstKey = firstSegIdx !== undefined ? `seg-${firstSegIdx}` : `step-${firstStep.id}`;
            const firstLabel = state.stages[0]?.label || 'A';
            map.set(firstKey, firstLabel);
            assignedStages.add(firstLabel);
        }

        const intermediateStages = state.stages.slice(1, -1);
        for (const st of intermediateStages) {
            if (!st.coords || assignedStages.has(st.label)) continue;
            let foundKey: string | null = null;
            for (const step of computedSteps) {
                const segIndices = (step.stepIndices && step.stepIndices.length > 0)
                    ? step.stepIndices
                    : (step.segmentIndices && step.segmentIndices.length > 0)
                        ? step.segmentIndices
                        : (step.originalSegmentIndex !== undefined ? [step.originalSegmentIndex] : []);
                for (const segIdx of segIndices) {
                    const seg = state.polygonal_steps[segIdx];
                    if (seg && seg.coords && seg.coords.length > 0) {
                        const cStart = seg.coords[0];
                        const distLat = Math.abs(st.coords[0] - cStart[1]);
                        const distLon = Math.abs(st.coords[1] - cStart[0]);
                        if (distLat < 0.0015 && distLon < 0.0015) {
                            foundKey = `seg-${segIdx}`;
                            break;
                        }
                    }
                }
                if (foundKey) break;
                if (step.fromLabel === st.label) {
                    foundKey = (step.stepIndices && step.stepIndices.length > 0)
                        ? `seg-${step.stepIndices[0]}`
                        : `step-${step.id}`;
                    break;
                }
            }
            if (foundKey) {
                map.set(foundKey, st.label);
                assignedStages.add(st.label);
            }
        }
        return map;
    }, [state.stages, state.polygonal_steps, computedSteps]);

    const handleItemSelect = useCallback((key: string, e: React.MouseEvent) => {
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            e.stopPropagation();
            setSelectedKeys(prev => {
                const next = new Set(prev);
                if (next.has(key)) next.delete(key);
                else next.add(key);
                return next;
            });
            setLastSelectedKey(key);
        } else if (e.shiftKey && lastSelectedKey) {
            e.preventDefault();
            e.stopPropagation();
            const startIdx = flatItems.findIndex(it => it.key === lastSelectedKey);
            const endIdx = flatItems.findIndex(it => it.key === key);
            if (startIdx !== -1 && endIdx !== -1) {
                const [min, max] = [Math.min(startIdx, endIdx), Math.max(startIdx, endIdx)];
                setSelectedKeys(prev => {
                    const next = new Set(prev);
                    for (let i = min; i <= max; i++) next.add(flatItems[i].key);
                    return next;
                });
            }
            setLastSelectedKey(key);
        } else {
            if (selectedKeys.size > 1) {
                setSelectedKeys(new Set([key]));
                setLastSelectedKey(key);
            } else {
                setLastSelectedKey(key);
            }
        }
    }, [flatItems, lastSelectedKey, selectedKeys.size]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && selectedKeys.size > 0) {
                setSelectedKeys(new Set());
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedKeys.size]);

    const handleBatchAssignModule = useCallback((moduleId: ModuleId) => {
        const newAssignments = { ...(state.custom_assignments || {}) };
        selectedKeys.forEach(k => {
            const item = flatItems.find(it => it.key === k);
            if (item) {
                if (item.segIdx !== undefined) {
                    newAssignments[item.segIdx.toString()] = moduleId;
                } else if (item.stepId) {
                    dispatch({ type: 'MANUAL_MODULE_ASSIGNMENT', stepId: item.stepId, moduleId });
                }
            }
        });
        dispatch({ type: 'SET_CUSTOM_ASSIGNMENTS', assignments: newAssignments });
        dispatch({ type: 'REBUILD_CARNET' });
    }, [dispatch, flatItems, selectedKeys, state.custom_assignments]);

    const handleBatchAssignLanguage = useCallback((lang?: NavLanguage) => {
        selectedKeys.forEach(k => {
            const item = flatItems.find(it => it.key === k);
            if (item) {
                if (item.segIdx !== undefined) {
                    dispatch({ type: 'SET_NAV_LANGUAGE', segIdx: item.segIdx, lang });
                } else if (item.stepId) {
                    dispatch({ type: 'SET_NAV_LANGUAGE', stepId: item.stepId, lang });
                }
            }
        });
        dispatch({ type: 'REBUILD_CARNET' });
    }, [dispatch, flatItems, selectedKeys]);

    const handleModuleChange = useCallback((stepId: string, moduleId: ModuleId) => {
        dispatch({ type: 'MANUAL_MODULE_ASSIGNMENT', stepId, moduleId });
        dispatch({ type: 'REBUILD_CARNET' });
    }, [dispatch]);

    const handleNavLanguageChange = useCallback((stepId: string, lang?: NavLanguage) => {
        dispatch({ type: 'SET_NAV_LANGUAGE', stepId, lang });
    }, [dispatch]);

    const handlePoiToggle = useCallback((stepId?: string, segIdx?: number, poiId?: string) => {
        const pId = poiId || (typeof segIdx === 'string' ? (segIdx as any) : undefined);
        if (pId) {
            dispatch({ type: 'TOGGLE_POI', stepId: stepId || '', poiId: pId });
        }
    }, [dispatch]);

    const handleLineClick = useCallback((step: any, segIdx?: number) => {
        if (viewMode === 'split' && mapRef.current) {
            if (segIdx !== undefined) {
                const seg = state.polygonal_steps[segIdx];
                if (seg && seg.coords && seg.coords.length > 0) {
                    const latLngs = seg.coords.map((c: any) => [c[1], c[0]] as [number, number]);
                    mapRef.current.flyToBounds(L.latLngBounds(latLngs), { padding: [50, 50], duration: 0.5 });
                }
            } else if (step.coords && step.coords.length > 0) {
                const latLngs = step.coords.map((c: any) => [c[1], c[0]] as [number, number]);
                mapRef.current.flyToBounds(L.latLngBounds(latLngs), { padding: [50, 50], duration: 0.5 });
            }
        }
    }, [viewMode, state.polygonal_steps]);

    const handleStageClick = useCallback((stageLabel: string) => {
        const stage = state.stages.find(s => s.label === stageLabel);
        if (!stage || !stage.coords) return;
        if (viewMode === 'text') {
            onViewModeChange?.('split');
        }
        setTimeout(() => {
            if (mapRef.current) {
                mapRef.current.flyTo(stage.coords, Math.max(mapRef.current.getZoom(), 16), { duration: 0.8 });
            }
        }, viewMode === 'text' ? 120 : 0);
    }, [state.stages, viewMode, onViewModeChange]);

    const errorItems = useMemo(() => {
        const items: { stepId: string; stepLabel: string; message: string; severity: 'error' | 'warning' }[] = [];
        for (const step of steps) {
            if (step.warnings && step.warnings.length > 0 && !step.isEdited && !step.isHidden) {
                for (const w of step.warnings) {
                    if (w.message) {
                        items.push({
                            stepId: step.id,
                            stepLabel: step.fromLabel || 'Étape',
                            message: w.message,
                            severity: w.severity === 'error' ? 'error' : 'warning'
                        });
                    }
                }
            }
        }
        return items;
    }, [steps]);
    const hasErrors = useMemo(() => errorItems.some(i => i.severity === 'error'), [errorItems]);

    const isSolution = state.carnet_view === 'solution';
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const pageContentRef = useRef<HTMLDivElement>(null);

    // Largeur réellement disponible pour le carnet : sert à choisir le mode
    // « avec pages » par défaut uniquement quand la place le permet.
    useEffect(() => {
        if (headless) return;
        const el = scrollContainerRef.current;
        if (!el) return;
        const measure = () => setPaneWidth(el.clientWidth > 0 ? el.clientWidth : undefined);
        measure();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
        ro?.observe(el);
        window.addEventListener('resize', measure);
        return () => {
            ro?.disconnect();
            window.removeEventListener('resize', measure);
        };
    }, [headless]);

    const storedPageLayout: CarnetPageLayout = useMemo(() => {
        // Préférence explicite mémorisée dans le document : toujours respectée.
        if (doc.pageLayout) return doc.pageLayout;
        return {
            ...DEFAULT_CARNET_PAGE_LAYOUT,
            mode: resolveDefaultPageMode(viewportWidth, paneWidth),
        };
    }, [doc.pageLayout, viewportWidth, paneWidth]);
    const pageLayout: CarnetPageLayout = useMemo(
        () =>
            layoutOverride
                ? { ...layoutOverride, mode: forcePageMode ? 'page' : layoutOverride.mode }
                : storedPageLayout,
        [layoutOverride, forcePageMode, storedPageLayout],
    );
    const isPageMode = forcePageMode || pageLayout.mode === 'page';
    const pageDims = useMemo(() => getPageDimensions(pageLayout), [pageLayout]);

    const [autoZoom, setAutoZoom] = useState(1);
    const [pageCount, setPageCount] = useState(1);
    const [paginationNudge, setPaginationNudge] = useState(0);
    const [splitHighlightBoxes, setSplitHighlightBoxes] = useState<LiveSplitHighlightBox[]>([]);
    // Pendant l'édition d'un bloc, on gèle la pagination : le document ne doit
    // pas se recalculer sous les yeux de l'utilisateur et décaler sa page.
    const carnetEditingRef = useRef(false);

    const handleChangePageLayout = useCallback(
        (nextLayout: CarnetPageLayout) => {
            // Une instance d'export ne doit jamais écrire dans le document.
            if (headless) return;
            commitDocUpdate({ ...doc, pageLayout: nextLayout });
        },
        [headless, doc, commitDocUpdate],
    );

    useEffect(() => {
        if (headless) return;
        const onUpdateLayout = (e: Event) => {
            const next = (e as CustomEvent<CarnetPageLayout>).detail;
            if (next) commitDocUpdate({ ...doc, pageLayout: next });
        };
        window.addEventListener('scoutraider:update-page-layout', onUpdateLayout);
        return () => window.removeEventListener('scoutraider:update-page-layout', onUpdateLayout);
    }, [headless, doc, commitDocUpdate]);

    // Pont avec la barre principale : mode « Avec pages / Sans pages ».
    useEffect(() => {
        if (headless) return;
        const onSetMode = (e: Event) => {
            const mode = (e as CustomEvent<{ mode?: string }>).detail?.mode;
            if (mode !== 'page' && mode !== 'scroll') return;
            if (pageLayout.mode === mode) return;
            handleChangePageLayout({ ...pageLayout, mode });
        };
        window.addEventListener('scoutraider:set-page-mode', onSetMode);
        return () => window.removeEventListener('scoutraider:set-page-mode', onSetMode);
    }, [headless, pageLayout, handleChangePageLayout]);

    const effectiveZoom = pageLayout.zoom != null
        ? Math.min(pageLayout.zoom, autoZoom)
        : autoZoom;

    // L'écart de page est calculé dans les coordonnées non zoomées du document.
    // On le compense pour garder un espace visuel constant même à faible zoom.
    const paginationLayout = useMemo(
        () => ({ ...pageLayout, pageGapPx: resolvePageGapPx(pageLayout, effectiveZoom) }),
        [pageLayout, effectiveZoom],
    );

    // ── Pagination : page courante, navigation et zoom ──────────────────────
    const [currentPage, setCurrentPage] = useState(1);

    const pageStepPx = pageDims.heightPx + resolvePageGapPx(pageLayout, effectiveZoom);

    const handleScrollPage = useCallback(() => {
        if (!isPageMode) return;
        const el = scrollContainerRef.current;
        if (!el) return;
        const raw = (el.scrollTop - 24) / Math.max(1, pageStepPx * effectiveZoom);
        const next = Math.max(1, Math.min(pageCount, Math.floor(raw + 0.5) + 1));
        setCurrentPage((prev) => (prev === next ? prev : next));
    }, [isPageMode, pageStepPx, effectiveZoom, pageCount]);

    useEffect(() => {
        const el = scrollContainerRef.current;
        if (!el || !isPageMode) return;
        el.addEventListener('scroll', handleScrollPage, { passive: true });
        return () => el.removeEventListener('scroll', handleScrollPage);
    }, [isPageMode, handleScrollPage]);

    useEffect(() => {
        if (currentPage > pageCount) setCurrentPage(pageCount);
    }, [pageCount, currentPage]);

    const goToPage = useCallback((page: number) => {
        const el = scrollContainerRef.current;
        if (!el) return;
        const target = Math.max(1, Math.min(pageCount, Math.trunc(page) || 1));
        const top = 24 + (target - 1) * pageStepPx * effectiveZoom;
        el.scrollTo({ top, behavior: 'smooth' });
        setCurrentPage(target);
    }, [pageCount, pageStepPx, effectiveZoom]);

    const changeZoom = useCallback((delta: number) => {
        const base = pageLayout.zoom ?? effectiveZoom;
        const next = Math.max(0.1, Math.min(autoZoom, Number((base + delta).toFixed(2))));
        handleChangePageLayout({ ...pageLayout, zoom: next });
    }, [pageLayout, effectiveZoom, autoZoom, handleChangePageLayout]);

    const resetZoom = useCallback(() => {
        handleChangePageLayout({ ...pageLayout, zoom: undefined });
    }, [pageLayout, handleChangePageLayout]);

    useEffect(() => {
        if (!isPageMode) return;
        const container = scrollContainerRef.current;
        if (!container) return;
        const recomputeZoom = () => {
            // Ajuste toujours la page à la largeur réellement disponible :
            // le zoom manuel ne peut jamais dépasser ce qui tient à l'écran.
            const avail = Math.max(120, container.clientWidth - (isMobile ? 24 : 48));
            const fit = Math.min(1, avail / pageDims.widthPx);
            setAutoZoom(Math.max(0.1, Number(fit.toFixed(3))));
        };
        recomputeZoom();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(recomputeZoom) : null;
        ro?.observe(container);
        window.addEventListener('resize', recomputeZoom);
        return () => {
            ro?.disconnect();
            window.removeEventListener('resize', recomputeZoom);
        };
    }, [isPageMode, pageDims.widthPx, isMobile]);

    useEffect(() => {
        const root = pageContentRef.current;
        if (!root) return;
        // Expose le flux paginé : l'export réutilise exactement ce DOM au lieu
        // de recalculer une mise en page divergente.
        (window as any)[exportRootKey] = root;
        // Une instance hors écran ne doit pas écraser la mise en page globale.
        if (!headless) (window as any).__srCarnetPageLayout = pageLayout;
        window.dispatchEvent(
            new CustomEvent('scoutraider:carnet-export-root-ready', {
                detail: { key: exportRootKey, root, layout: pageLayout },
            }),
        );
        onExportRootReady?.(root, pageLayout);
        return () => {
            if ((window as any)[exportRootKey] === root) {
                delete (window as any)[exportRootKey];
            }
        };
    }, [exportRootKey, headless, pageLayout, onExportRootReady]);

    useEffect(() => {
        if (!isPageMode) return;
        // Relance la pagination après le montage : le premier rendu peut arriver
        // avant que la feuille et son contenu soient mesurables.
        const t = window.setTimeout(() => setPaginationNudge((n) => n + 1), 300);
        return () => window.clearTimeout(t);
    }, [isPageMode]);

    useEffect(() => {
        const root = pageContentRef.current;
        if (!root) return;
        // Le contenu ou la mise en page a réellement changé : on autorise un
        // nouveau passage de remplissage des cartes. Le verrou sera reposé par
        // ce passage, ce qui empêche les recalculs en boucle déclenchés par le
        // redimensionnement lui-même.
        delete root.dataset.mapFillLocked;
        delete root.dataset.mapFillNaturalKey;
        if (!isPageMode) {
            // Le mode « sans pages » doit retrouver exactement le flux normal :
            // aucune fragmentation, aucun décalage de pagination, aucun wrapper
            // de lignes/lignes de code ajouté pour le mode page.
            clearPageModeDomMutations(root);
            setSplitHighlightBoxes([]);
            return;
        }
        let raf = 0;
        let idleHandle: number | undefined;
        let debounceHandle: number | undefined;
        let running = false;
        let pending = false;
        let alive = true;

        const compute = () => {
            if (!alive || carnetEditingRef.current) return;
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => {
                if (!alive) return;
                if (running) {
                    // Une mutation est arrivée pendant un calcul : relancer un
                    // passage dès qu'il se termine pour ne rien perdre.
                    pending = true;
                    return;
                }
                running = true;
                try {
                    const res = computeLivePagePagination(root, paginationLayout);
                    setPageCount(res.pageCount);
                    setSplitHighlightBoxes((prev) =>
                        JSON.stringify(prev) === JSON.stringify(res.splitHighlightBoxes)
                            ? prev
                            : res.splitHighlightBoxes,
                    );
                } finally {
                    running = false;
                    if (pending) {
                        pending = false;
                        schedule(0);
                    }
                }
            });
        };

        // Mise en page différée : on laisse passer la frappe avant de mesurer
        // tout le document, puis on profite d'un créneau d'inactivité.
        const schedule = (delay = 110) => {
            if (!alive || carnetEditingRef.current) return;
            window.clearTimeout(debounceHandle);
            debounceHandle = window.setTimeout(() => {
                if (!alive) return;
                const ric = (window as any).requestIdleCallback;
                if (typeof ric === 'function') {
                    if (idleHandle !== undefined) (window as any).cancelIdleCallback?.(idleHandle);
                    idleHandle = ric(() => compute(), { timeout: 700 });
                } else {
                    compute();
                }
            }, delay);
        };

        // Premier passage rapide pour afficher le bon nombre de pages.
        if (!carnetEditingRef.current) compute();
        const onEditingChanged = (event: Event) => {
            const editing = Boolean(
                (event as CustomEvent<{ editing?: boolean }>).detail?.editing,
            );
            carnetEditingRef.current = editing;
            if (editing) {
                // Gèle immédiatement les calculs en attente.
                window.clearTimeout(debounceHandle);
                if (idleHandle !== undefined) (window as any).cancelIdleCallback?.(idleHandle);
                cancelAnimationFrame(raf);
                return;
            }
            // Fin d'édition : on autorise un nouveau remplissage puis on
            // recalcule une seule fois, après la fermeture de l'éditeur.
            delete root.dataset.mapFillLocked;
            delete root.dataset.mapFillNaturalKey;
            schedule(0);
        };
        window.addEventListener('scoutraider:carnet-editing-changed', onEditingChanged);

        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => schedule(70)) : null;
        ro?.observe(root);
        root.querySelectorAll<HTMLElement>('[data-sr-page-item="true"], [data-block-id], .sr-computed-line-group').forEach((el) => {
            ro?.observe(el);
        });
        const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(() => {
            if (ro) {
                root.querySelectorAll<HTMLElement>('[data-sr-page-item="true"], [data-block-id], .sr-computed-line-group').forEach((el) => {
                    ro.observe(el);
                });
            }
            // On n'écoute que les changements de contenu : les attributs de
            // survol/sélection ne doivent jamais relancer la pagination.
            schedule(140);
        }) : null;
        mo?.observe(root, {
            childList: true,
            subtree: true,
            characterData: true,
            // La sélection peut changer le cadre des blocs découpés entre
            // plusieurs pages. Le survol, lui, ne doit jamais relancer la
            // pagination (c'était le principal coût sur les longs pavés).
            attributes: true,
            attributeFilter: ['data-sr-selected'],
        });
        const t1 = window.setTimeout(() => schedule(0), 180);
        const t2 = window.setTimeout(() => schedule(0), 500);
        return () => {
            alive = false;
            window.removeEventListener('scoutraider:carnet-editing-changed', onEditingChanged);
            cancelAnimationFrame(raf);
            if (idleHandle !== undefined) (window as any).cancelIdleCallback?.(idleHandle);
            window.clearTimeout(debounceHandle);
            window.clearTimeout(t1);
            window.clearTimeout(t2);
            ro?.disconnect();
            mo?.disconnect();
        };
    }, [isPageMode, paginationLayout, doc.blocks, computedSteps.length, isSolution, paginationNudge]);

    const hasFilledEditorBlock = useMemo(() => {
        return doc.blocks.some((b) => {
            if (b.type === 'markdown') return b.content.trim().length > 0;
            if (b.type === 'annexe') return false;
            return true;
        });
    }, [doc.blocks]);

    // Un bloc en cours d'édition masque les actions rapides, même encore vide.
    const [isEditingBlock, setIsEditingBlock] = useState(false);
    useEffect(() => {
        if (headless) return;
        const onEditing = (event: Event) => {
            const editing = Boolean(
                (event as CustomEvent<{ editing?: boolean }>).detail?.editing,
            );
            setIsEditingBlock(editing);
        };
        window.addEventListener('scoutraider:carnet-editing-changed', onEditing);
        return () => window.removeEventListener('scoutraider:carnet-editing-changed', onEditing);
    }, [headless]);

    const showQuickActions = !hasFilledEditorBlock && computedSteps.length === 0 && !isEditingBlock;

    const handleEnterFromTitle = useCallback(() => {
        const firstBlk = doc.blocks[0];
        if (firstBlk) {
            focusBlockSeqRef.current += 1;
            setFocusBlockRequest({ blockId: firstBlk.id, seq: focusBlockSeqRef.current });
        }
    }, [doc.blocks]);

    const colStyle: React.CSSProperties = isPageMode
        ? {
              width: '100%',
              margin: '0 auto',
              padding: 0,
              boxSizing: 'border-box',
          }
        : {
              maxWidth: '760px',
              width: '100%',
              margin: '0 auto',
              padding: '0 clamp(14px, 4vw, 40px)',
              boxSizing: 'border-box',
          };

    const triggerQuickCode = useCallback((cipher: ImplementedModuleId) => {
        setInstalledModuleIds((prev) => (prev.includes(cipher) ? prev : [...prev, cipher]));
        // Les raccourcis du début doivent créer un bloc vide, comme la commande
        // « /morse » : pas de texte d'exemple prérempli.
        insertActionIntoDoc({ kind: 'cipher', moduleId: cipher, clearText: '' });
    }, [insertActionIntoDoc]);

    const triggerQuickText = useCallback(() => {
        const emptyMd = doc.blocks.find((b) => b.type === 'markdown' && !b.content.trim());
        if (emptyMd) {
            focusBlockSeqRef.current += 1;
            setFocusBlockRequest({ blockId: emptyMd.id, seq: focusBlockSeqRef.current });
        } else {
            insertActionIntoDoc({ kind: 'markdown', template: '' });
        }
    }, [doc.blocks, insertActionIntoDoc]);

    const handleTraceOnMap = useCallback(() => {
        if (viewMode !== 'split') {
            onViewModeChange?.('split');
        }
        // Laisse la carte se monter / se redimensionner avant de lui donner le focus.
        window.setTimeout(() => {
            mapRef.current?.invalidateSize?.();
            const mapEl = document.querySelector<HTMLElement>('.leaflet-container');
            if (mapEl) {
                if (!mapEl.hasAttribute('tabindex')) mapEl.setAttribute('tabindex', '-1');
                mapEl.focus({ preventScroll: true });
            }
        }, viewMode === 'split' ? 0 : 180);
    }, [viewMode, onViewModeChange]);

    // Un clic dans la zone vide sous le titre (hors boutons) ouvre directement la saisie.
    const handleQuickAreaClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
        e.stopPropagation();
        const target = e.target as HTMLElement | null;
        if (
            target?.closest(
                'button, a, input, textarea, select, [role="button"], [role="menu"], [role="listbox"], [contenteditable="true"]',
            )
        ) {
            return;
        }
        triggerQuickText();
    }, [triggerQuickText]);

    // Zone vide de la page (sous les actions rapides) : même comportement de saisie directe.
    const handleEmptySurfaceClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
        if (!showQuickActions) return;
        const target = e.target as HTMLElement | null;
        if (!target) return;
        if (
            target.closest(
                'button, a, input, textarea, select, [role="button"], [role="menu"], [role="listbox"], [contenteditable="true"], [data-block-id], .sr-computed-line-group, .block-gutter, [data-sr-quick-actions="true"]',
            )
        ) {
            return;
        }
        triggerQuickText();
    }, [showQuickActions, triggerQuickText]);

    return (
        <div
            data-textual-pane="true"
            tabIndex={-1}
            onMouseDown={(e) => {
                const target = e.target as HTMLElement | null;
                if (!target) return;
                if (
                    target.closest(
                        '[data-block-id], .sr-computed-line-group, .block-gutter, [role="menu"], [role="listbox"], [data-sr-cipher-edit-portal="true"], [data-sr-font-picker-menu="true"], .sr-popup-backdrop, .sr-export-modal, .sr-selection-bubble',
                    )
                ) {
                    return;
                }
                if (selectedKeys.size > 0) setSelectedKeys(new Set());
                window.dispatchEvent(new CustomEvent('scoutraider:clear-block-selection'));
            }}
            className="sr-textual-pane"
            style={{
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                background: isPageMode ? 'var(--bg-dark)' : 'var(--bg-base)',
                overflow: 'hidden',
                position: 'relative',
                outline: 'none',
            }}
        >
            {!headless && (
                <PageModeToolbar
                    layout={pageLayout}
                    onChangeLayout={handleChangePageLayout}
                    viewMode={viewMode}
                    onViewModeChange={onViewModeChange}
                    showExpand={!!onViewModeChange && !isMobile}
                    onToggleSidebar={onToggleSidebar}
                    rightSidebarOpen={rightSidebarOpen}
                />
            )}

            {/* ── Corps défilable ── */}
            <div
                ref={scrollContainerRef}
                data-sr-scroll-container="true"
                onClick={handleEmptySurfaceClick}
                style={{
                    flex: 1,
                    overflowY: 'auto',
                    overflowX: 'hidden',
                    paddingTop: '24px',
                    paddingBottom: '48px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isPageMode ? 'center' : undefined,
                    boxSizing: 'border-box'
                }}
            >
                {(() => {
                    const separate = pageLayout.separatePages !== false;
                    const gapPx = isPageMode ? resolvePageGapPx(pageLayout, effectiveZoom) : 0;
                    const totalStackHeightPx = isPageMode
                        ? pageCount * pageDims.heightPx + Math.max(0, pageCount - 1) * gapPx
                        : undefined;
                    const docTitleForTokens =
                        normalizeDocumentTitle(state.document_title) ||
                        normalizeDocumentTitle(doc.title) ||
                        DEFAULT_DOCUMENT_TITLE;
                    const headerCfg = pageLayout.header ?? DEFAULT_PAGE_HEADER;
                    const footerCfg = pageLayout.footer ?? DEFAULT_PAGE_FOOTER;
                    const footerEnabled = pageLayout.footer ? footerCfg.enabled : pageLayout.showPageNumbers !== false;

                    return (
                        <div
                            style={
                                isPageMode
                                    ? {
                                          width: `${pageDims.widthPx}px`,
                                          height: `${totalStackHeightPx}px`,
                                          position: 'relative',
                                          transform: effectiveZoom !== 1 ? `scale(${effectiveZoom})` : undefined,
                                          transformOrigin: 'top center',
                                          flexShrink: 0,
                                          marginBottom:
                                              effectiveZoom < 1 && totalStackHeightPx
                                                  ? `-${Math.round(totalStackHeightPx * (1 - effectiveZoom))}px`
                                                  : undefined,
                                      }
                                    : {
                                          width: '100%',
                                          flex: 1,
                                          display: 'flex',
                                          flexDirection: 'column',
                                          boxSizing: 'border-box',
                                      }
                            }
                        >
                            {/* Feuilles visuelles séparées en Mode Page (avec marges, en-têtes et pieds de page) */}
                            {isPageMode &&
                                Array.from({ length: pageCount }, (_, pIdx) => {
                                    const topPx = pIdx * (pageDims.heightPx + gapPx);
                                    const pageNum = pIdx + 1;
                                    const ctx = {
                                        title: docTitleForTokens,
                                        subtitle: doc.subtitle,
                                        page: pageNum,
                                        pages: pageCount,
                                    };
                                    const showHeader =
                                        headerCfg.enabled && (pageNum > 1 || headerCfg.showOnFirstPage !== false);
                                    const showFooter =
                                        footerEnabled && (pageNum > 1 || footerCfg.showOnFirstPage !== false);
                                    const headerTopPx = Math.max(
                                        12,
                                        Math.min(pageDims.marginTopPx - 24, pageDims.marginTopPx * 0.45),
                                    );
                                    const footerBottomPx = Math.max(
                                        12,
                                        Math.min(pageDims.marginBottomPx - 24, pageDims.marginBottomPx * 0.45),
                                    );

                                    return (
                                        <div
                                            key={pIdx}
                                            data-no-export="true"
                                            className="sr-page-sheet sr-page-sheet-live"
                                            data-paper-theme={pageLayout.paperTheme}
                                            style={{
                                                position: 'absolute',
                                                top: `${topPx}px`,
                                                left: 0,
                                                width: `${pageDims.widthPx}px`,
                                                height: `${pageDims.heightPx}px`,
                                                pointerEvents: 'none',
                                                zIndex: 0,
                                                borderBottom:
                                                    !separate && pIdx < pageCount - 1
                                                        ? '1px dashed rgba(171, 241, 186, 0.45)'
                                                        : undefined,
                                            }}
                                        >
                                            {showHeader && (
                                                <div
                                                    style={{
                                                        position: 'absolute',
                                                        top: `${headerTopPx}px`,
                                                        left: `${pageDims.marginLeftPx}px`,
                                                        right: `${pageDims.marginRightPx}px`,
                                                        display: 'grid',
                                                        gridTemplateColumns: '1fr auto 1fr',
                                                        alignItems: 'center',
                                                        gap: '8px',
                                                        fontSize: `${headerCfg.fontSizePt ?? 8.5}pt`,
                                                        fontFamily: 'var(--font-ui)',
                                                        color: headerCfg.color || 'var(--text-dim)',
                                                        borderBottom: headerCfg.showBorder
                                                            ? '1px solid var(--border-subtle)'
                                                            : undefined,
                                                        paddingBottom: headerCfg.showBorder ? '4px' : undefined,
                                                    }}
                                                >
                                                    <span style={{ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {resolveHeaderFooterTokens(headerCfg.left, ctx)}
                                                    </span>
                                                    <span style={{ textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {resolveHeaderFooterTokens(headerCfg.center, ctx)}
                                                    </span>
                                                    <span style={{ textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {resolveHeaderFooterTokens(headerCfg.right, ctx)}
                                                    </span>
                                                </div>
                                            )}

                                            {showFooter && (
                                                <div
                                                    style={{
                                                        position: 'absolute',
                                                        bottom: `${footerBottomPx}px`,
                                                        left: `${pageDims.marginLeftPx}px`,
                                                        right: `${pageDims.marginRightPx}px`,
                                                        display: 'grid',
                                                        gridTemplateColumns: '1fr auto 1fr',
                                                        alignItems: 'center',
                                                        gap: '8px',
                                                        fontSize: `${footerCfg.fontSizePt ?? 8.5}pt`,
                                                        fontFamily: 'var(--font-ui)',
                                                        color: footerCfg.color || 'var(--text-dim)',
                                                        borderTop: footerCfg.showBorder
                                                            ? '1px solid var(--border-subtle)'
                                                            : undefined,
                                                        paddingTop: footerCfg.showBorder ? '4px' : undefined,
                                                    }}
                                                >
                                                    <span style={{ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {resolveHeaderFooterTokens(footerCfg.left, ctx)}
                                                    </span>
                                                    <span style={{ textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {resolveHeaderFooterTokens(footerCfg.center, ctx)}
                                                    </span>
                                                    <span style={{ textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {resolveHeaderFooterTokens(footerCfg.right, ctx)}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}

                            {/* Flux éditable unique superposé avec alignement exact sur les marges */}
                            <div
                                ref={pageContentRef}
                                className={isPageMode ? 'sr-page-sheet' : undefined}
                                data-paper-theme={isPageMode ? pageLayout.paperTheme : undefined}
                                data-show-stage-badges={isPageMode && pageLayout.showStageBadgesInExport ? 'true' : 'false'}
                                data-gutter-shift={isPageMode ? `${EDITOR_GUTTER_OFFSET}px` : '0px'}
                                style={
                                    isPageMode
                                        ? ({
                                              position: 'relative',
                                              zIndex: 1,
                                              width: `${pageDims.widthPx}px`,
                                              paddingTop: `${pageDims.marginTopPx}px`,
                                              paddingRight: `${pageDims.marginRightPx}px`,
                                              paddingBottom: `${pageDims.marginBottomPx}px`,
                                              paddingLeft: `${pageDims.marginLeftPx}px`,
                                              ['--sr-page-margin-left' as string]: `${pageDims.marginLeftPx}px`,
                                              ['--sr-page-margin-right' as string]: `${pageDims.marginRightPx}px`,
                                              ['--sr-gutter-offset' as string]: `${EDITOR_GUTTER_OFFSET}px`,
                                              background: 'transparent',
                                              display: 'flex',
                                              flexDirection: 'column',
                                              boxSizing: 'border-box',
                                          } as React.CSSProperties)
                                        : {
                                              width: '100%',
                                              flex: 1,
                                              display: 'flex',
                                              flexDirection: 'column',
                                              boxSizing: 'border-box',
                                          }
                                }
                            >
                                {isPageMode &&
                                    splitHighlightBoxes.map((box) => (
                                        <div
                                            key={box.key}
                                            data-no-export="true"
                                            className="sr-split-highlight"
                                            style={{
                                                position: 'absolute',
                                                left: `${box.left}px`,
                                                top: `${box.top}px`,
                                                width: `${box.width}px`,
                                                height: `${box.height}px`,
                                                borderRadius: '6px',
                                                boxShadow: '0 0 0 1.5px var(--accent-default)',
                                                pointerEvents: 'none',
                                                zIndex: 2,
                                            }}
                                        />
                                    ))}
                                <div
                                    style={
                                        isPageMode
                                            ? {
                                                  marginLeft: `-${EDITOR_GUTTER_OFFSET}px`,
                                                  width: `calc(100% + ${EDITOR_GUTTER_OFFSET}px)`,
                                                  display: 'flex',
                                                  flexDirection: 'column',
                                                  boxSizing: 'border-box',
                                              }
                                            : {
                                                  width: '100%',
                                                  flex: 1,
                                                  display: 'flex',
                                                  flexDirection: 'column',
                                                  boxSizing: 'border-box',
                                              }
                                    }
                                >

                    {/* ── Titre principal du document style Notion ── */}
                    <div style={colStyle} data-sr-page-item="true">
                        <CarnetDocumentTitle
                            onEnterToBody={handleEnterFromTitle}
                            hasGeneralMap={hasGeneralMap}
                            onToggleGeneralMap={toggleGeneralMap}
                        />
                    </div>

                    {/* ── Profil altimétrique (si activé) ── */}
                    <div style={colStyle} data-sr-page-item="true">
                        <div style={{ paddingLeft: `${EDITOR_GUTTER_OFFSET}px` }}>
                            <CarnetElevationBlock />
                        </div>
                    </div>

                    {/* ── Étapes calculées depuis le tracé + blocs libres : un seul flux unifié ── */}
                    {state.polygonal_steps.length > 0 && computedSteps.length === 0 && (
                        <div data-no-export="true" style={{ textAlign: 'center', margin: '12px 0 20px' }}>
                            <button
                                type="button"
                                onClick={() => dispatch({ type: 'REBUILD_CARNET' })}
                                className="sr-btn-primary"
                            >
                                <Sparkles size={13} />
                                <span>Compiler les tronçons du carnet</span>
                            </button>
                        </div>
                    )}

                    {/* ── Nouvel éditeur carnet Notion résultat-seul (remplace le reste de la page, sans header ni footer) ── */}
                    <TextVisualEditor
                        doc={doc}
                        onChangeDoc={(next) => commitDocUpdate(next)}
                        onResetSample={() => commitDocUpdate(createBlankCarnetDocument(normalizeDocumentTitle(state.document_title)), true)}
                        onUndo={handleUndo}
                        onRedo={handleRedo}
                        onOpenCatalogEntry={(catalogId) =>
                            window.dispatchEvent(new CustomEvent('scoutraider:open-catalog', { detail: { catalogId } }))
                        }
                        focusBlockRequest={focusBlockRequest}
                        onConsumeFocusSeq={consumeFocusSeq}
                        installedModuleIds={installedModuleIds}
                        extraDetectedModuleIds={generatedStepModuleIds as ImplementedModuleId[]}
                        externalViewMode={isSolution ? 'solution' : 'participant'}
                        hideTitleHeader={true}
                        hideFloatingFooter={true}
                        embedded={true}
                        pageMode={isPageMode}
                        generatedItems={(() => {
                            const visibleSteps = computedSteps.filter(s => !s.isHidden);
                            return visibleSteps.map((step, idx) => {
                                const visiblePrev = visibleSteps[idx - 1];
                                const visibleNext = visibleSteps[idx + 1];
                                return {
                                    id: step.id,
                                    segmentIndices: step.segmentIndices,
                                    node: (
                                        <div>
                                            <CarnetStepBlock
                                                step={step}
                                                stepIndex={idx}
                                                view={state.carnet_view}
                                                onModuleChange={handleModuleChange}
                                                onNavLanguageChange={handleNavLanguageChange}
                                                onPoiToggle={handlePoiToggle}
                                                onLineClick={handleLineClick}
                                                onAddInlineCode={(segIdx: number) => setPickingCodeFor({ stepId: step.id, anchorSegmentIdx: segIdx })}
                                                onInsertBelow={() => {
                                                    window.dispatchEvent(new CustomEvent('scoutraider:insert-free-after-generated', {
                                                        detail: { generatedId: step.id },
                                                    }));
                                                }}
                                                selectedKeys={selectedKeys}
                                                onItemSelect={handleItemSelect}
                                                stageLabelMap={stageLabelMap}
                                                onStageClick={handleStageClick}
                                                isPrevGenerated={Boolean(visiblePrev)}
                                                isNextGenerated={Boolean(visibleNext)}
                                                splitMode={viewMode === 'split' && !isMobile && !isPageMode}
                                            />
                                            {pickingCodeFor?.stepId === step.id && (
                                                <div data-no-export="true">
                                                    <CodeBlockPicker
                                                        afterStepId={step.id}
                                                        anchorSegmentIdx={pickingCodeFor.anchorSegmentIdx}
                                                        onClose={() => setPickingCodeFor(null)}
                                                        onInsertBlock={({ content, moduleId, anchorSegmentIdx }) => {
                                                            const block = buildBlockFromAction({
                                                                kind: 'cipher',
                                                                moduleId: moduleId as ImplementedModuleId,
                                                                clearText: content,
                                                            });
                                                            block.anchorSegmentIdx = anchorSegmentIdx ?? null;
                                                            commitDocUpdate((prev) => ({
                                                                ...prev,
                                                                blocks: [...prev.blocks, block],
                                                            }));
                                                        }}
                                                    />
                                                </div>
                                            )}
                                            {idx === visibleSteps.length - 1 && step.toLabel && (
                                                <div data-sr-page-item="true">
                                                    <StageHeaderBlock
                                                        stageLabel={step.toLabel}
                                                        dotColor="var(--semantic-red)"
                                                        isArrival={true}
                                                        splitMode={viewMode === 'split' && !isMobile && !isPageMode}
                                                        onStageClick={handleStageClick}
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    ),
                                    onDelete: () => dispatch({ type: 'HIDE_COMPUTED_STEP', stepId: step.id }),
                                    onDuplicate: () => {
                                        const isSpatial = ['carte_ign', 'carte_simple', 'drapeaux', 'gilwell'].includes(step.moduleId);
                                        const clone = buildBlockFromAction(
                                            isSpatial || step.moduleId === 'texte_clair'
                                                ? { kind: 'markdown', template: step.solutionText }
                                                : {
                                                    kind: 'cipher',
                                                    moduleId: step.moduleId as ImplementedModuleId,
                                                    clearText: step.solutionText,
                                                },
                                        );
                                        clone.anchorSegmentIdx = step.segmentIndices?.length
                                            ? step.segmentIndices[step.segmentIndices.length - 1]
                                            : null;
                                        commitDocUpdate((prev) => ({
                                            ...prev,
                                            blocks: [...prev.blocks, clone],
                                        }));
                                    },
                                    onChangeCipher: (cipher: ImplementedModuleId) => {
                                        dispatch({
                                            type: 'MANUAL_MODULE_ASSIGNMENT',
                                            stepId: step.id,
                                            moduleId: cipher,
                                        });
                                    },
                                    onToggleSolution: () => dispatch({
                                        type: 'SET_CARNET_VIEW',
                                        view: isSolution ? 'participant' : 'solution',
                                    }),
                                };
                            });
                        })()}
                    />

                    {/* ── État vide utile : tracer sur la carte d'un côté, écrire ou chiffrer de l'autre ── */}
                    {showQuickActions && (
                        <div
                            data-no-export="true"
                            data-sr-quick-actions="true"
                            style={
                                isPageMode
                                    ? {
                                          width: '100%',
                                          marginLeft: 'auto',
                                          marginRight: 'auto',
                                          marginTop: '4px',
                                          paddingTop: '8px',
                                          paddingBottom: '24px',
                                          boxSizing: 'border-box',
                                          cursor: 'text',
                                      }
                                    : {
                                          maxWidth: '760px',
                                          width: '100%',
                                          marginLeft: 'auto',
                                          marginRight: 'auto',
                                          marginTop: '4px',
                                          paddingLeft: 'clamp(14px, 4vw, 40px)',
                                          paddingRight: 'clamp(14px, 4vw, 40px)',
                                          paddingTop: '8px',
                                          paddingBottom: '24px',
                                          boxSizing: 'border-box',
                                          cursor: 'text',
                                      }
                            }
                            onClick={handleQuickAreaClick}
                        >
                            <div style={{ paddingLeft: `${EDITOR_GUTTER_OFFSET}px`, display: 'flex', flexDirection: 'column', gap: '18px' }}>
                                {onViewModeChange && (
                                    <div
                                        role="group"
                                        aria-label="Tracer sur la carte"
                                        style={{
                                            display: 'flex',
                                            flexWrap: 'wrap',
                                            alignItems: 'center',
                                            gap: '8px',
                                            width: '100%',
                                        }}
                                    >
                                        <button
                                            type="button"
                                            onClick={handleTraceOnMap}
                                            aria-label="Tracer sur la carte"
                                            title="Ouvrir la carte à côté du carnet pour tracer"
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '8px',
                                                height: isMobile ? '44px' : '40px',
                                                maxWidth: '100%',
                                                padding: '0 16px',
                                                borderRadius: '10px',
                                                border: 'none',
                                                background: 'var(--accent-primary)',
                                                color: 'var(--accent-primary-text)',
                                                fontSize: '13.5px',
                                                fontWeight: 600,
                                                cursor: 'pointer',
                                                boxShadow: 'none',
                                                transition: 'background 120ms ease',
                                            }}
                                            onMouseEnter={e => (e.currentTarget.style.background = 'var(--accent-primary-hover)')}
                                            onMouseLeave={e => (e.currentTarget.style.background = 'var(--accent-primary)')}
                                        >
                                            <MapIcon size={16} aria-hidden="true" />
                                            <span>Tracer sur la carte</span>
                                        </button>
                                    </div>
                                )}

                                <div
                                    role="group"
                                    aria-label="Écrire ou chiffrer du texte"
                                    style={{
                                        display: 'flex',
                                        flexWrap: 'wrap',
                                        alignItems: 'center',
                                        gap: '8px',
                                        width: '100%',
                                    }}
                                >
                                    <button
                                        type="button"
                                        onClick={() => triggerQuickCode('morse')}
                                        aria-label="Ajouter un message à chiffrer"
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            minHeight: isMobile ? '44px' : '38px',
                                            maxWidth: '100%',
                                            padding: isMobile ? '6px 14px' : '0 14px',
                                            borderRadius: '10px',
                                            border: 'none',
                                            background: 'var(--accent-transparent)',
                                            color: 'var(--accent-hover)',
                                            fontSize: '13px',
                                            fontWeight: 600,
                                            lineHeight: 1.25,
                                            textAlign: 'left',
                                            cursor: 'pointer',
                                            boxShadow: 'none',
                                            transition: 'background 120ms ease',
                                        }}
                                        onMouseEnter={e => (e.currentTarget.style.background = 'var(--accent-transparent-hover)')}
                                        onMouseLeave={e => (e.currentTarget.style.background = 'var(--accent-transparent)')}
                                    >
                                        <KeyRound size={15} aria-hidden="true" />
                                        <span>Ajouter un message à chiffrer</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={triggerQuickText}
                                        aria-label="Ajouter un bloc de texte libre"
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            height: isMobile ? '44px' : '38px',
                                            maxWidth: '100%',
                                            padding: '0 13px',
                                            borderRadius: '10px',
                                            border: 'none',
                                            background: 'var(--bg-surface)',
                                            color: 'var(--text-primary)',
                                            fontSize: '13px',
                                            fontWeight: 500,
                                            cursor: 'pointer',
                                            boxShadow: 'none',
                                            transition: 'background 120ms ease',
                                        }}
                                        onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-hover)')}
                                        onMouseLeave={e => (e.currentTarget.style.background = 'var(--bg-surface)')}
                                    >
                                        <FileText size={14} aria-hidden="true" color="var(--text-dim)" />
                                        <span>Texte libre</span>
                                    </button>

                                    {onToggleSidebar && (
                                        <button
                                            type="button"
                                            onClick={() => onToggleSidebar('right')}
                                            aria-label="Voir plus de codes dans les ressources"
                                            title="Codes, trames et éléments réutilisables"
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '8px',
                                                height: isMobile ? '44px' : '38px',
                                                maxWidth: '100%',
                                                padding: '0 13px',
                                                borderRadius: '10px',
                                                border: 'none',
                                                background: 'var(--bg-surface)',
                                                color: 'var(--text-primary)',
                                                fontSize: '13px',
                                                fontWeight: 500,
                                                cursor: 'pointer',
                                                boxShadow: 'none',
                                                transition: 'background 120ms ease',
                                            }}
                                            onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-hover)')}
                                            onMouseLeave={e => (e.currentTarget.style.background = 'var(--bg-surface)')}
                                        >
                                            <LayoutGrid size={14} aria-hidden="true" color="var(--text-dim)" />
                                            <span>Voir plus de codes</span>
                                        </button>
                                    )}

                                    <button
                                        type="button"
                                        aria-label="Plus de blocs et codes"
                                        aria-expanded={quickSlashState.open}
                                        title="Tous les blocs et codes avancés (/)"
                                        onClick={(e) => {
                                            const rect = e.currentTarget.getBoundingClientRect();
                                            setQuickSlashState({
                                                open: true,
                                                pos: { x: rect.left, y: rect.bottom + 6 },
                                            });
                                        }}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '7px',
                                            height: isMobile ? '44px' : '38px',
                                            maxWidth: '100%',
                                            padding: '0 13px',
                                            borderRadius: '10px',
                                            border: 'none',
                                            background: 'var(--bg-surface)',
                                            color: 'var(--text-secondary)',
                                            fontSize: '13px',
                                            fontWeight: 500,
                                            cursor: 'pointer',
                                            boxShadow: 'none',
                                            transition: 'background 120ms ease',
                                        }}
                                        onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-hover)')}
                                        onMouseLeave={e => (e.currentTarget.style.background = 'var(--bg-surface)')}
                                    >
                                        <MoreHorizontal size={15} aria-hidden="true" />
                                        <span>Plus</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                                </div>
                            </div>
                        </div>
                    );
                })()}
            </div>

            {/* Barre d'actions par lot lors d'une multi-sélection sur tronçons carte */}
            {selectedKeys.size > 1 && (
                <div
                    id="textual-floating-bar-container"
                    style={{
                        position: 'absolute',
                        top: isMobile ? '12px' : '16px',
                        left: isMobile ? '12px' : '16px',
                        zIndex: 1100,
                        pointerEvents: 'none',
                        display: 'flex',
                        alignItems: 'center',
                    }}
                >
                    <MultiSelectBatchBar
                        selectedCount={selectedKeys.size}
                        onBatchModule={handleBatchAssignModule}
                        onBatchLanguage={handleBatchAssignLanguage}
                        onDeselectAll={() => setSelectedKeys(new Set())}
                    />
                </div>
            )}

            {/* Toast Annuler lors du masquage d'un bloc généré */}
            {hiddenToastStepId && (
                <div style={{
                    position: 'absolute',
                    bottom: '40px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    zIndex: 1200,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '6px 12px',
                    borderRadius: '8px',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
                    fontSize: '12.5px',
                    color: 'var(--text-primary)',
                }}>
                    <span>Bloc masqué</span>
                    <button
                        type="button"
                        onClick={() => {
                            dispatch({ type: 'UNHIDE_COMPUTED_STEP', stepId: hiddenToastStepId });
                            setHiddenToastStepId(null);
                        }}
                        style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--accent-hover)',
                            fontWeight: 600,
                            fontSize: '12.5px',
                            cursor: 'pointer',
                            padding: '2px 4px',
                        }}
                    >
                        Annuler
                    </button>
                </div>
            )}

            {/* ── Barre d'état discrète en bas : erreurs à gauche & Solutions Alt+S à droite ── */}
            {!headless && (
                <TextualStatusBar
                    isSolution={isSolution}
                    onToggleSolution={() => dispatch({ type: 'SET_CARNET_VIEW', view: isSolution ? 'participant' : 'solution' })}
                    errorItems={errorItems}
                    hasErrors={hasErrors}
                    isPageMode={isPageMode}
                    effectiveZoom={effectiveZoom}
                    pageCount={pageCount}
                    currentPage={currentPage}
                    onZoomIn={() => changeZoom(0.1)}
                    onZoomOut={() => changeZoom(-0.1)}
                    onZoomReset={resetZoom}
                    onGoToPage={goToPage}
                    canZoomIn={effectiveZoom < autoZoom - 0.005}
                    canZoomOut={effectiveZoom > 0.1 + 0.005}
                />
            )}

            {/* Palette Slash pour le bouton "..." des Quick Actions */}
            <SlashPalette
                isOpen={quickSlashState.open}
                initialQuery=""
                installedModuleIds={installedModuleIds}
                onSelect={(action) => {
                    setQuickSlashState((prev) => ({ ...prev, open: false }));
                    insertActionIntoDoc(action);
                }}
                onClose={() => setQuickSlashState((prev) => ({ ...prev, open: false }))}
            />

            {viewMode === 'split' && !isMobile && !isPageMode && (
                <SplitStageBadgesOverlay
                    scrollContainerRef={scrollContainerRef}
                    onStageClick={handleStageClick}
                    depsKey={computedSteps.length}
                />
            )}
        </div>
    );
}

interface StageBadgePosition {
    label: string;
    color: string;
    title: string;
    top: number;
    left: number;
}

function SplitStageBadgesOverlay({
    scrollContainerRef,
    onStageClick,
    depsKey,
}: {
    scrollContainerRef: React.RefObject<HTMLDivElement | null>;
    onStageClick: (label: string) => void;
    depsKey: number;
}) {
    const [badges, setBadges] = useState<StageBadgePosition[]>([]);
    const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

    const recompute = useCallback(() => {
        const container = scrollContainerRef.current;
        if (!container) {
            setBadges([]);
            return;
        }
        const paneRect = container.getBoundingClientRect();
        const anchors = container.querySelectorAll<HTMLElement>('[data-stage-anchor]');
        const next: StageBadgePosition[] = [];
        anchors.forEach((el) => {
            const label = el.getAttribute('data-stage-anchor') || '';
            const color = el.getAttribute('data-stage-color') || '#94A3B8';
            const title = el.getAttribute('data-stage-title') || `Étape ${label}`;
            const offset = Number(el.getAttribute('data-stage-offset') ?? 4);
            const rect = el.getBoundingClientRect();
            const top = Math.round(rect.top + (Number.isFinite(offset) ? offset : 4));
            if (top < paneRect.top + 4 || top > paneRect.bottom - 26) return;
            next.push({
                label,
                color,
                title,
                top,
                left: Math.round(paneRect.left - 11),
            });
        });
        setBadges(next);
    }, [scrollContainerRef]);

    useEffect(() => {
        const container = scrollContainerRef.current;
        if (!container) return;
        let raf = 0;
        const schedule = () => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(recompute);
        };
        schedule();
        container.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
        ro?.observe(container);
        return () => {
            cancelAnimationFrame(raf);
            container.removeEventListener('scroll', schedule);
            window.removeEventListener('resize', schedule);
            ro?.disconnect();
        };
    }, [scrollContainerRef, recompute, depsKey]);

    if (typeof document === 'undefined' || badges.length === 0) return null;

    return createPortal(
        <div
            aria-hidden={false}
            style={{
                position: 'fixed',
                inset: 0,
                pointerEvents: 'none',
                zIndex: 1200,
            }}
        >
            {badges.map((b, idx) => {
                const isHovered = hoveredIdx === idx;
                return (
                    <button
                        key={`${b.label}-${idx}`}
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onStageClick(b.label); }}
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        title={b.title}
                        aria-label={b.title}
                        style={{
                            position: 'fixed',
                            left: `${b.left}px`,
                            top: `${b.top}px`,
                            width: '22px',
                            height: '22px',
                            borderRadius: '6px',
                            background: isHovered ? 'var(--bg-elevated)' : 'var(--bg-base)',
                            border: `1.5px solid ${b.color}`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '10.5px',
                            fontWeight: 700,
                            color: b.color,
                            fontFamily: 'var(--font-mono)',
                            cursor: 'pointer',
                            padding: 0,
                            pointerEvents: 'all',
                            boxShadow: isHovered ? `0 0 8px ${b.color}66` : '0 1px 4px rgba(0, 0, 0, 0.35)',
                            transform: isHovered ? 'scale(1.1)' : 'scale(1)',
                            transition: 'transform 120ms ease, box-shadow 120ms ease',
                        }}
                    >
                        {b.label}
                    </button>
                );
            })}
        </div>,
        document.body
    );
}
