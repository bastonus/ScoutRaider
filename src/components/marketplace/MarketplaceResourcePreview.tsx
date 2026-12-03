import React, { useState } from 'react';
import type { PresetData, ThemeData } from '../../logic/types';

export interface RoutingPreviewData {
  network: string;
  mode: string;
  formats: string[];
  features: string[];
}

/**
 * Sober routing preview: no decorative backdrop or route drawing, just the
 * information that helps someone choose an engine.
 */
export function RoutingPreviewMedia({
  id,
  routing,
  description,
  detailed = false,
  compact = false,
}: {
  id: string;
  routing: RoutingPreviewData;
  description: string;
  detailed?: boolean;
  compact?: boolean;
}) {
  const padding = compact ? '8px 9px' : detailed ? '20px 22px' : '14px 16px';

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        padding,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: compact ? '4px' : '8px',
        background: 'var(--bg-surface)',
        overflow: 'hidden',
      }}
      aria-hidden="true"
    >
      {!compact && (
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: '8px',
            paddingRight: detailed ? 0 : '86px',
          }}
        >
          <span
            className="sr-mkt-clamp-1"
            style={{
              fontSize: detailed ? '11.5px' : '10.5px',
              fontWeight: 600,
              color: 'var(--text-dim)',
              minWidth: 0,
            }}
          >
            {routing.network}
          </span>
          {detailed && (
            <span
              className="font-mono"
              style={{ fontSize: '10.5px', color: 'var(--text-dim)', flexShrink: 0 }}
            >
              {routing.formats.slice(0, 2).join(' · ')}
            </span>
          )}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
        <span
          className="sr-mkt-clamp-1"
          style={{
            fontSize: compact ? '10px' : detailed ? '15px' : '12.5px',
            fontWeight: 700,
            color: 'var(--text-primary)',
            lineHeight: 1.3,
          }}
        >
          {routing.mode}
        </span>
        {detailed && (
          <span style={{ fontSize: '12px', lineHeight: 1.5, color: 'var(--text-secondary)' }}>
            {routing.features[0] || description}
          </span>
        )}
      </div>

      <div
        className="font-mono"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          fontSize: compact ? '9px' : '10.5px',
          color: 'var(--text-dim)',
        }}
      >
        <span className="sr-mkt-clamp-1">{compact ? routing.network : id.replace(/^routing_/, '')}</span>
        {!compact && <span style={{ flexShrink: 0 }}>{routing.formats[0]}</span>}
      </div>
    </div>
  );
}

/**
 * Theme preview fallback: a quiet typographic card. Real preview images are
 * stored on S3 and rendered directly by the marketplace cards.
 */
export function ThemePreviewMedia({
  theme,
  description,
  detailed = false,
  compact = false,
}: {
  theme: ThemeData;
  description: string;
  detailed?: boolean;
  compact?: boolean;
}) {
  const accent = theme.accent || 'var(--accent-default, #ABF1BA)';
  const intro = theme.intros?.[0] || description;
  const introCount = theme.intros?.length ?? 0;
  const poiCount = Array.isArray(theme.poi) ? theme.poi.length : theme.poi ? 1 : 0;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        padding: compact ? '8px 9px' : detailed ? '20px 22px' : '14px 16px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: compact ? '3px' : '8px',
        background: 'var(--bg-surface)',
        overflow: 'hidden',
      }}
      aria-hidden="true"
    >
      {!compact && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            paddingRight: detailed ? 0 : '86px',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: detailed ? '11.5px' : '10.5px',
              color: 'var(--text-dim)',
              fontWeight: 550,
              minWidth: 0,
            }}
          >
            <span
              style={{
                width: detailed ? '10px' : '9px',
                height: detailed ? '10px' : '9px',
                borderRadius: '2px',
                background: accent,
                flexShrink: 0,
              }}
            />
            <span className="sr-mkt-clamp-1">Clé {theme.vigenere_key || '—'}</span>
          </span>
          {detailed && (
            <span
              className="font-mono tabular-nums"
              style={{ fontSize: '10.5px', color: 'var(--text-dim)', flexShrink: 0 }}
            >
              {introCount} amorce{introCount > 1 ? 's' : ''}
            </span>
          )}
        </div>
      )}

      <p
        className={detailed ? undefined : compact ? 'sr-mkt-clamp-1' : 'sr-mkt-clamp-2'}
        style={{
          margin: 0,
          fontFamily: 'var(--font-serif)',
          fontSize: compact ? '11px' : detailed ? '16px' : '12.5px',
          lineHeight: compact ? 1.35 : 1.5,
          color: 'var(--text-primary)',
          fontStyle: 'italic',
        }}
      >
        « {intro} »
      </p>

      <div
        className="font-mono tabular-nums"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '6px',
          fontSize: compact ? '9px' : '10px',
          color: 'var(--text-dim)',
        }}
      >
        <span className="sr-mkt-clamp-1">Clé {theme.vigenere_key || '—'}</span>
        <span style={{ flexShrink: 0 }}>
          {compact ? introCount : `${theme.actions?.length ?? 0} actions · ${poiCount} POI`}
        </span>
      </div>
    </div>
  );
}

/**
 * Sober trame preview: the useful figures only, no decorative geometry.
 */
export function PresetPreviewMedia({
  preset,
  compact = false,
}: {
  preset: PresetData;
  compact?: boolean;
}) {
  const distance = preset.maxDistanceKm ? `${preset.maxDistanceKm} km` : 'Distance libre';

  if (compact) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          padding: '8px 9px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          gap: '2px',
          background: 'var(--bg-surface)',
        }}
        aria-hidden="true"
      >
        <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-primary)' }}>
          {preset.stagesCount ?? 5} étapes · {distance}
        </span>
        <span className="font-mono" style={{ fontSize: '9px', color: 'var(--text-dim)' }}>
          {preset.polygonalisation?.hors_piste ? 'Hors-piste' : 'Sentiers balisés'}
        </span>
      </div>
    );
  }

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        padding: '14px 16px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '8px',
        background: 'var(--bg-surface)',
      }}
      aria-hidden="true"
    >
      <div
        className="font-mono tabular-nums"
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: '8px',
          fontSize: '11px',
          color: 'var(--text-secondary)',
        }}
      >
        <span>{preset.stagesCount ?? 5} étapes</span>
        <span>{distance}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
          {preset.name}
        </span>
        <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
          {preset.polygonalisation?.hors_piste ? 'Hors-piste / Azimut' : 'Sentiers balisés'}
        </span>
      </div>
      <div
        className="font-mono"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          fontSize: '10.5px',
          color: 'var(--text-dim)',
        }}
      >
        <span>{preset.alternatingCiphers ? 'Codes alternés' : 'Code continu'}</span>
        <span>{preset.constraints?.length ?? 0} contrainte{(preset.constraints?.length ?? 0) > 1 ? 's' : ''}</span>
      </div>
    </div>
  );
}

/**
 * Compact thumbnail used by the Marketplace selection on the home page.
 * Prefers a linked image and falls back to sober theme/routing/trame text.
 */
export function MarketplaceThumbPreview({
  previewImage,
  theme,
  routing,
  preset,
  routeId,
  description,
  name,
}: {
  previewImage?: string;
  theme?: ThemeData;
  routing?: RoutingPreviewData;
  preset?: PresetData;
  routeId?: string;
  description: string;
  name: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  if (previewImage && !imageFailed) {
    return (
      <img
        src={previewImage}
        alt={name}
        loading="lazy"
        onError={() => setImageFailed(true)}
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
      />
    );
  }

  if (theme) {
    return <ThemePreviewMedia theme={theme} description={description} compact />;
  }

  if (routing && routeId) {
    return <RoutingPreviewMedia id={routeId} routing={routing} description={description} compact />;
  }

  if (preset) {
    return <PresetPreviewMedia preset={preset} compact />;
  }

  return null;
}
