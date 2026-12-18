import React, { useState, useRef, useEffect } from 'react';
import MapWorkspace from '../map/MapWorkspace';
import TextualView from '../textual/TextualView';
import ErrorBoundary from '../common/ErrorBoundary';
import { useViewport, usePersistentState } from '../../hooks';
import { usePanelDock } from '../../hooks/usePanelDock';
import type { ViewMode } from '../../App';

interface ProjectWorkspaceProps {
    onExport?: () => void;
    viewMode?: ViewMode;
    onViewModeChange?: (mode: ViewMode) => void;
    onToggleSidebar?: (side: 'left' | 'right') => void;
    rightSidebarOpen?: boolean;
}

export default function ProjectWorkspace({ onExport, viewMode = 'map', onViewModeChange, onToggleSidebar, rightSidebarOpen }: ProjectWorkspaceProps) {
    const [mapWidthRatio, setMapWidthRatio] = usePersistentState<number>('sr-split-ratio-v1', 50);
    const [isResizing, setIsResizing] = useState(false);
    const { isMobile } = useViewport();
    const resizing = useRef(false);
    const rafRef = useRef<number | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const { leftColOpen, leftColWidth } = usePanelDock();

    const MIN_PANE_PX = 360;
    // Deux panneaux lisibles côte à côte : on ne referme automatiquement la
    // vue scindée que sous 2 × MIN_PANE_PX (ex. 1280 px avec ressources 460 px
    // laisse ~816 px, donc carte + texte + ressources restent visibles).
    const MIN_SPLIT_WIDTH = MIN_PANE_PX * 2;

    const clampRatio = (ratio: number) => {
        const width = containerRef.current?.clientWidth || window.innerWidth || 1200;
        const min = Math.max(20, Math.min(50, (MIN_PANE_PX / Math.max(1, width)) * 100));
        const max = Math.min(80, 100 - min);
        return Math.max(min, Math.min(max, ratio));
    };

    useEffect(() => {
        const clamped = clampRatio(mapWidthRatio);
        if (clamped !== mapWidthRatio) setMapWidthRatio(clamped);
    }, [mapWidthRatio, setMapWidthRatio]);

    // Si la zone centrale devient trop étroite pour deux panneaux lisibles,
    // on ferme automatiquement le plus petit des deux.
    useEffect(() => {
        if (viewMode !== 'split' || !onViewModeChange) return;
        const el = containerRef.current;
        if (!el) return;
        const check = () => {
            const width = el.clientWidth;
            if (width > 0 && width < MIN_SPLIT_WIDTH) {
                onViewModeChange(mapWidthRatio > 50 ? 'map' : 'text');
            }
        };
        check();
        if (typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', check);
            return () => window.removeEventListener('resize', check);
        }
        const ro = new ResizeObserver(check);
        ro.observe(el);
        return () => ro.disconnect();
    }, [viewMode, mapWidthRatio, onViewModeChange]);

    // When the left column is docked and split mode is active, give the map
    // more of the total width so the column doesn't shrink the actual map zone.
    // We shift the split handle by half the column width (capped at 15 pp).
    const colBonus = (!isMobile && leftColOpen && viewMode === 'split')
        ? Math.min(15, Math.round((leftColWidth / 2) / 10))
        : 0;
    const effectiveMapRatio = Math.min(80, mapWidthRatio + colBonus);

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!resizing.current) return;
            const container = document.getElementById('project-workspace-container');
            if (!container) return;

            const rect = container.getBoundingClientRect();
            const rawRatio = isMobile
                ? ((e.clientY - rect.top) / rect.height) * 100
                : ((e.clientX - rect.left) / rect.width) * 100;
            const clamped = clampRatio(rawRatio);
            const nextRatio = isMobile ? clamped : clampRatio(clamped - colBonus);

            if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
            rafRef.current = requestAnimationFrame(() => {
                setMapWidthRatio(nextRatio);
                window.dispatchEvent(new Event('resize'));
                rafRef.current = null;
            });
        };
        const handleMouseUp = () => {
            if (resizing.current) {
                resizing.current = false;
                setIsResizing(false);
                document.body.style.cursor = '';
                document.body.style.userSelect = '';
                if (rafRef.current !== null) {
                    cancelAnimationFrame(rafRef.current);
                    rafRef.current = null;
                }
                window.dispatchEvent(new Event('resize'));
            }
        };
        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
            if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
        };
    }, [isMobile, colBonus]);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', overflow: 'hidden' }}>
            <div 
                id="project-workspace-container" 
                ref={containerRef}
                style={{ 
                    flex: 1, 
                    display: 'flex', 
                    flexDirection: (isMobile && viewMode === 'split') ? 'column' : 'row',
                    minHeight: 0, 
                    position: 'relative' 
                }}
            >
                {(viewMode === 'map' || viewMode === 'split') && (
                    <div style={{ 
                        width: (isMobile && viewMode === 'split') ? '100%' : (viewMode === 'split' ? `${effectiveMapRatio}%` : '100%'), 
                        height: (isMobile && viewMode === 'split') ? `${mapWidthRatio}%` : '100%', 
                        position: 'relative', 
                        flexShrink: 0,
                        transition: (!isMobile && viewMode === 'split' && !isResizing) ? 'width 200ms ease' : 'none',
                    }}>
                        <ErrorBoundary fallbackTitle="Erreur dans l'espace cartographique">
                            <MapWorkspace 
                                isSplitMode={viewMode === 'split'} 
                                onViewModeChange={onViewModeChange}
                                onToggleSidebar={onToggleSidebar} 
                            />
                        </ErrorBoundary>
                    </div>
                )}
                
                {viewMode === 'split' && (
                    <div
                        role="separator"
                        aria-orientation={isMobile ? 'horizontal' : 'vertical'}
                        aria-label="Redimensionner la vue scindée"
                        aria-valuenow={Math.round(mapWidthRatio)}
                        aria-valuemin={20}
                        aria-valuemax={80}
                        tabIndex={0}
                        onMouseDown={(e) => { 
                            e.preventDefault(); 
                            resizing.current = true;
                            setIsResizing(true);
                            document.body.style.cursor = isMobile ? 'row-resize' : 'col-resize';
                            document.body.style.userSelect = 'none';
                        }}
                        onKeyDown={(e) => {
                            const dec = isMobile ? 'ArrowUp' : 'ArrowLeft';
                            const inc = isMobile ? 'ArrowDown' : 'ArrowRight';
                            if (e.key === dec) {
                                e.preventDefault();
                                setMapWidthRatio(r => clampRatio(r - 5));
                                window.dispatchEvent(new Event('resize'));
                            } else if (e.key === inc) {
                                e.preventDefault();
                                setMapWidthRatio(r => clampRatio(r + 5));
                                window.dispatchEvent(new Event('resize'));
                            }
                        }}
                        className="sr-split-resizer"
                        style={{ 
                            width: isMobile ? '100%' : '4px', 
                            height: isMobile ? '4px' : '100%',
                            cursor: isMobile ? 'row-resize' : 'col-resize', 
                            zIndex: 50, 
                            margin: isMobile ? '-2px 0' : '0 -2px' 
                        }} 
                    />
                )}

                {(viewMode === 'text' || viewMode === 'split') && (
                    <div style={{ 
                        flex: viewMode === 'split' ? 1 : undefined,
                        width: viewMode === 'text' ? '100%' : undefined,
                        height: '100%', 
                        background: 'var(--bg-dark)',
                        borderLeft: (!isMobile && viewMode === 'split') ? '1px solid var(--border-subtle)' : 'none',
                        borderTop: (isMobile && viewMode === 'split') ? '1px solid var(--border-subtle)' : 'none',
                        minWidth: 0,
                        minHeight: 0,
                        overflow: 'hidden'
                    }}>
                        <ErrorBoundary fallbackTitle="Erreur dans l'éditeur de carnet">
                            <TextualView 
                                onExport={onExport} 
                                viewMode={viewMode} 
                                onViewModeChange={onViewModeChange}
                                onToggleSidebar={onToggleSidebar} 
                                rightSidebarOpen={rightSidebarOpen} 
                            />
                        </ErrorBoundary>
                    </div>
                )}
            </div>
        </div>
    );
}
