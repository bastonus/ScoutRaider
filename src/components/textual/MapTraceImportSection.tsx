import React, { useCallback, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Route, Upload } from 'lucide-react';
import { useApp } from '../../AppContext';
import { parseTraceFile, formatTraceFormatLabel } from '../../logic/traceImport';

interface MapTraceImportSectionProps {
  isMobile?: boolean;
}

interface TraceImportStatus {
  kind: 'success' | 'error';
  text: string;
}

export default function MapTraceImportSection({ isMobile = false }: MapTraceImportSectionProps) {
  const { state, dispatch } = useApp();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [status, setStatus] = useState<TraceImportStatus | null>(null);

  const traceRoutes = useMemo(() => {
    const seen = new Map<string, { id: string; name: string }>();
    const collect = (routes: unknown) => {
      if (!Array.isArray(routes)) return;
      for (const route of routes) {
        if (!route || typeof route !== 'object') continue;
        const r = route as any;
        if (!r.id || !r.geojson?.properties?.traceImport) continue;
        seen.set(r.id, {
          id: r.id,
          name: r.name || r.geojson?.properties?.traceName || 'Trace',
        });
      }
    };
    collect(state.routes);
    (state.itineraries || []).forEach((itinerary) => collect(itinerary.routes));
    return Array.from(seen.values());
  }, [state.routes, state.itineraries]);

  const handleFileChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const input = event.currentTarget;
      const file = input.files?.[0];
      if (!file) return;

      setIsImporting(true);
      setStatus(null);
      try {
        const content = await file.text();
        const { format, tracks } = await parseTraceFile(file.name, content);
        dispatch({ type: 'IMPORT_TRACES', tracks });

        const formatLabel = formatTraceFormatLabel(format);
        const first = tracks[0];
        const message =
          tracks.length === 1
            ? `Trace ${formatLabel} importée : ${first.name} · ${first.coordinates.length} points`
            : `Traces ${formatLabel} importées : ${tracks.length} · ${first.name} · ${first.coordinates.length} points`;

        setStatus({ kind: 'success', text: message });
        dispatch({
          type: 'ADD_NOTIFICATION',
          message,
          notifType: 'success',
          duration: 6000,
        });
      } catch (err) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Import impossible : fichier illisible.';
        setStatus({ kind: 'error', text: message });
        dispatch({
          type: 'ADD_NOTIFICATION',
          message,
          notifType: 'error',
          duration: 7000,
        });
      } finally {
        setIsImporting(false);
        input.value = '';
      }
    },
    [dispatch],
  );

  const lastTrace = traceRoutes[traceRoutes.length - 1];
  const stateText = status
    ? status.text
    : traceRoutes.length > 0
      ? `${traceRoutes.length} trace${traceRoutes.length > 1 ? 's' : ''} importée${traceRoutes.length > 1 ? 's' : ''} · ${lastTrace?.name || 'Trace'}`
      : 'Aucune trace importée.';

  return (
    <section
      className="sr-trace-import-section"
      aria-label="Traces"
      data-testid="map-traces-section"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        padding: '2px',
        position: 'relative',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          padding: '0 2px',
          minWidth: 0,
        }}
      >
        <Route size={13} aria-hidden="true" style={{ color: 'var(--accent-hover)', flexShrink: 0 }} />
        <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-primary)' }}>
          Traces
        </span>
        <span
          style={{
            marginLeft: 'auto',
            fontSize: '10px',
            color: 'var(--text-dim)',
            whiteSpace: 'nowrap',
          }}
        >
          {traceRoutes.length > 0 ? `${traceRoutes.length} active${traceRoutes.length > 1 ? 's' : ''}` : 'GPX · GeoJSON · KML'}
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".gpx,.geojson,.json,.kml,application/gpx+xml,application/geo+json,application/json,application/vnd.google-earth.kml+xml"
        onChange={handleFileChange}
        aria-label="Choisir un fichier de trace GPX, GeoJSON ou KML"
        tabIndex={-1}
        style={{
          position: 'absolute',
          width: '1px',
          height: '1px',
          padding: 0,
          margin: '-1px',
          overflow: 'hidden',
          clip: 'rect(0 0 0 0)',
          whiteSpace: 'nowrap',
          border: 0,
          opacity: 0,
        }}
      />

      <button
        type="button"
        className="sr-trace-import-btn"
        onClick={() => inputRef.current?.click()}
        disabled={isImporting}
        aria-label="Importer une trace GPX, GeoJSON ou KML"
        aria-busy={isImporting}
        style={{
          width: '100%',
          minHeight: isMobile ? '44px' : '36px',
          padding: '0 10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '7px',
          borderRadius: '8px',
          border: '1px solid var(--accent-default)',
          background: 'var(--accent-transparent)',
          color: 'var(--accent-hover)',
          fontSize: '12px',
          fontWeight: 600,
          fontFamily: 'inherit',
          cursor: isImporting ? 'progress' : 'pointer',
          boxSizing: 'border-box',
          transition: 'background-color 100ms ease, border-color 100ms ease, opacity 100ms ease',
        }}
      >
        <Upload size={14} aria-hidden="true" />
        <span>{isImporting ? 'Import en cours…' : 'Importer une trace'}</span>
      </button>

      <div
        role="status"
        aria-live="polite"
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '5px',
          minHeight: '15px',
          padding: '0 2px',
          fontSize: '10.5px',
          lineHeight: 1.4,
          color:
            status?.kind === 'error'
              ? 'var(--semantic-red)'
              : status?.kind === 'success'
                ? 'var(--semantic-green)'
                : 'var(--text-dim)',
          wordBreak: 'break-word',
        }}
      >
        {status?.kind === 'error' && (
          <AlertTriangle size={12} aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px' }} />
        )}
        {status?.kind === 'success' && (
          <CheckCircle2 size={12} aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px' }} />
        )}
        <span>{stateText}</span>
      </div>
    </section>
  );
}
