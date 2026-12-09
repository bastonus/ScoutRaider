import React, { useMemo } from 'react';
import { Printer, Plus } from 'lucide-react';
import { useApp } from '../../AppContext';
import MiniMap, { type MiniMapPersist } from './MiniMap';
import {
  computePrintZonePages,
  normalizeToLonLat,
  type PrintOrientation,
} from '../../logic/PrintZoneUtils';

interface PrintZonePagesViewProps {
  stepId: string;
  fallbackCoords?: [number, number][];
  initialPersist?: MiniMapPersist;
  persist?: (patch: Partial<MiniMapPersist>) => void;
  onOpenContextMenu?: (pos: { x: number; y: number }) => void;
}

const SCALE_OPTIONS = [
  { value: '1:5000', label: '1 : 5 000' },
  { value: '1:10000', label: '1 : 10 000' },
  { value: '1:25000', label: '1 : 25 000' },
  { value: '1:50000', label: '1 : 50 000' },
  { value: '1:100000', label: '1 : 100 000' },
];

export default function PrintZonePagesView({
  stepId,
  fallbackCoords,
  initialPersist,
  persist,
  onOpenContextMenu,
}: PrintZonePagesViewProps) {
  const { state, dispatch } = useApp();
  const areas = state.area_annotations || [];
  const selectedZoneId = initialPersist?.printZoneId || '';
  const scaleName = initialPersist?.scaleName || state.map_defaults?.scaleName || '1:25000';
  const orientation: PrintOrientation = initialPersist?.printOrientation || 'portrait';

  const selectedArea = useMemo(
    () => areas.find((a) => a.id === selectedZoneId) ?? areas[0] ?? null,
    [areas, selectedZoneId],
  );

  const rawCoords = useMemo<[number, number][]>(() => {
    if (selectedArea && selectedArea.coords && selectedArea.coords.length >= 2) {
      return selectedArea.coords as [number, number][];
    }
    return fallbackCoords || [];
  }, [selectedArea, fallbackCoords]);

  const miniMapCoords = useMemo<[number, number][]>(
    () => rawCoords.map(normalizeToLonLat),
    [rawCoords],
  );

  const pages = useMemo(
    () => computePrintZonePages(rawCoords, scaleName, orientation),
    [rawCoords, scaleName, orientation],
  );

  const persistPatch = (patch: Partial<MiniMapPersist>) => {
    if (persist) {
      persist(patch);
      return;
    }
    dispatch({
      type: 'PERSIST_MAP_STATE',
      stepId,
      ...patch,
    } as any);
  };

  const handleCreatePrintZoneOnMap = () => {
    const id = `area-print-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const count = areas.filter((a) => /impression/i.test(a.title)).length + 1;
    dispatch({
      type: 'ADD_AREA_ANNOTATION',
      area: {
        id,
        type: 'area',
        title: `Zone d'impression ${count}`,
        text: 'Zone découpée pour impression',
        layerId: 'layer-areas',
        coords: [],
        fillOpacity: 0.18,
        visible: true,
        followRoads: false,
        edgeRoutes: [],
        color: '#059669',
      } as any,
    });
    dispatch({ type: 'SET_ACTIVE_TOOL', tool: 'annotate_area' });
    dispatch({ type: 'SET_SELECTED_LAYER', id });
    persistPatch({ printZoneId: id });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
      {/* Contrôles de la zone d'impression */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
          padding: '8px 10px',
          borderRadius: '8px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          fontSize: '12px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 700, color: 'var(--text-primary)' }}>
          <Printer size={13} aria-hidden="true" />
          Zone d&apos;impression
        </span>

        <select
          value={selectedArea?.id || ''}
          aria-label="Choisir la zone d'impression"
          onChange={(e) => persistPatch({ printZoneId: e.target.value || undefined })}
          style={{
            height: '26px',
            padding: '0 8px',
            borderRadius: '6px',
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)',
            fontSize: '11.5px',
          }}
        >
          {areas.length === 0 ? (
            <option value="">Emprise de l&apos;étape</option>
          ) : (
            areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title} ({a.coords?.length || 0} pts)
              </option>
            ))
          )}
        </select>

        <select
          value={scaleName}
          aria-label="Échelle d'impression"
          onChange={(e) => persistPatch({ scaleName: e.target.value })}
          style={{
            height: '26px',
            padding: '0 8px',
            borderRadius: '6px',
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)',
            fontSize: '11.5px',
          }}
        >
          {SCALE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          value={orientation}
          aria-label="Orientation de page"
          onChange={(e) =>
            persistPatch({ printOrientation: e.target.value as PrintOrientation })
          }
          style={{
            height: '26px',
            padding: '0 8px',
            borderRadius: '6px',
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)',
            fontSize: '11.5px',
          }}
        >
          <option value="portrait">A4 Portrait</option>
          <option value="landscape">A4 Paysage</option>
        </select>

        <button
          type="button"
          onClick={handleCreatePrintZoneOnMap}
          style={{
            height: '26px',
            padding: '0 8px',
            borderRadius: '6px',
            border: '1px solid var(--border-subtle)',
            background: 'rgba(110, 201, 126, 0.12)',
            color: 'var(--text-primary)',
            fontSize: '11px',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          <Plus size={12} aria-hidden="true" />
          Nouvelle zone sur la carte
        </button>

        <span
          style={{
            marginLeft: 'auto',
            fontSize: '11px',
            fontWeight: 700,
            color: 'var(--accent-default)',
          }}
        >
          {pages.length > 0
            ? `${pages.length} page${pages.length > 1 ? 's' : ''} (${pages[0].cols}×${pages[0].rows})`
            : 'Aucune emprise'}
        </span>
      </div>

      {/* Pages découpées */}
      {pages.length === 0 ? (
        <div
          style={{
            padding: '20px',
            borderRadius: '8px',
            border: '1px dashed var(--border-subtle)',
            color: 'var(--text-dim)',
            fontSize: '12px',
            textAlign: 'center',
          }}
        >
          Dessinez une zone sur la carte (bouton « Nouvelle zone sur la carte ») pour découper automatiquement les pages selon l&apos;échelle.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {pages.map((page, idx) => (
            <div
              key={`${stepId}-p-${page.index}-${page.scaleName}-${orientation}`}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                pageBreakAfter: idx < pages.length - 1 ? 'always' : 'auto',
                breakAfter: idx < pages.length - 1 ? 'page' : 'auto',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: 'var(--text-dim)',
                }}
              >
                <span>
                  Page {page.index + 1} / {page.total} · L{page.row + 1}·C{page.col + 1}
                </span>
                <span>
                  {page.scaleName} · A4 {orientation === 'landscape' ? 'Paysage' : 'Portrait'}
                </span>
              </div>
              <MiniMap
                stepId={`${stepId}-page-${page.index}`}
                moduleId="carte_ign"
                coords={miniMapCoords}
                initialPersist={{
                  ...(initialPersist || {}),
                  center: page.center,
                  bounds: page.bounds,
                  scaleName: page.scaleName,
                  autoFrame: false,
                  splitMode: 'single',
                  isLocked: true,
                }}
                fitToPage
                onOpenContextMenu={onOpenContextMenu}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
