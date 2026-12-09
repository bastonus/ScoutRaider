import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  Check,
  Maximize2,
  Bookmark,
  X,
  ExternalLink,
  Cloud,
  ArrowLeft,
  ArrowRight,
  Play,
  Lock,
  Info,
  Filter,
  LayoutGrid,
  Trophy,
  Drama,
  Map as MapIcon,
  Route,
  Compass,
  FileText,
  Sparkles,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp, type MarketplaceNavState } from '../../AppContext';
import { useAuth } from '../../AuthContext';
import { useMapLayers } from '../../hooks';
import CustomMapLayerModal from '../map/CustomMapLayerModal';
import { CloudAuthService, MarketplaceModule, UserLibraryItem } from '../../logic/CloudAuthService';
import {
  CUSTOM_PROVIDER,
  MAP_CATEGORIES,
  MAP_HIKING_PRIORITY,
  PROVIDERS,
  getMapLayerCategories,
  removeCustomMapLayer,
  type MapCategoryId,
} from '../../logic/MapConfig';
import { ALL_MODULE_IDS } from '../../logic/ModuleRegistry';
import { ModuleManagementService } from '../../logic/ModuleManagementService';
import { IMPLEMENTED_MODULES, type EncodeOptions, type ImplementedModuleId } from '../../logic/ModuleEngine';
import {
  MODULE_HISTORY_CATALOG,
  getModuleChronologyYear,
  parseEraToYear,
} from '../../logic/moduleHistoryCatalog';
import { COMPANION_FAMILIES, type ManifestFamilyId } from '../../logic/manifestAffinity';
import {
  ALL_IMPLEMENTED_MODULE_IDS,
  loadInstalledModuleIds,
  saveInstalledModuleIds,
} from '../../logic/installedModules';
import CipherMarketplaceView, {
  CipherDetailView,
  CipherModuleCard,
  type MarketplaceSortMode,
} from '../marketplace/CipherMarketplaceView';
import MarketplaceLogoIcon from '../marketplace/MarketplaceLogoIcon';
import {
  PresetPreviewMedia,
  RoutingPreviewMedia,
  ThemePreviewMedia,
} from '../marketplace/MarketplaceResourcePreview';
import FamiliesOverflowBar from '../marketplace/FamiliesOverflowBar';
import CategoryOverflowBar from '../marketplace/CategoryOverflowBar';
import ScrollFadeRow from '../common/ScrollFadeRow';
import {
  CardGridSkeleton,
  LazyPreviewSlot,
  PreviewSkeletonPlaceholder,
  useProgressiveBatch,
} from '../common/LazyPreviewSlot';
import { CipherEncodedOutput } from '../editor/UnifiedCipherEditor';
import { useResolvedTheme } from '../ui/ContextMenuLibrary';
import { presetsManager } from '../../logic/PresetsManager';
import { themeManager } from '../../logic/ThemeManager';
import { resolveThemePreviewUrl } from '../../logic/themePreview';
import type { PresetData, ThemeData } from '../../logic/types';

import PresetEditorModal from './PresetEditorModal';
import ThemeEditorModal from './ThemeEditorModal';
import ModuleEditorModal from './ModuleEditorModal';
import PreferencesModal from './PreferencesModal';

export type UnifiedCategory =
  | 'all'
  | 'maps'
  | 'routing'
  | 'code'
  | 'orchestration'
  | 'theme';
export type MarketplaceDisposition = 'page' | 'modal' | 'sidebar' | 'panel' | 'embedded';

export interface UnifiedResourceItem {
  id: string;
  name: string;
  category: 'maps' | 'routing' | 'code' | 'orchestration' | 'theme';
  categoryLabel: string;
  description: string;
  subtitle?: string;
  /** Valid real image only (never generated cover placeholder or fake decorative SVG). */
  previewImage?: string;
  websiteUrl?: string;
  isActive: boolean;
  isBuiltIn: boolean;
  isInLibrary: boolean;
  needsKey?: boolean;
  hasKey?: boolean;
  keyLabel?: string;
  author?: string;
  version?: string;
  s3_download_url?: string;
  rawModule?: MarketplaceModule;
  detailLines?: Array<{ label: string; value: string }>;
  themeData?: ThemeData;
  presetData?: PresetData;
  mapData?: {
    providerName: string;
    providerDesc: string;
    url: string;
    attribution: string;
    maxZoom: number;
    category: string;
    mapCategories?: Exclude<MapCategoryId, 'all'>[];
    isSatellite?: boolean;
    needsKey?: boolean;
    hasKey?: boolean;
  };
  routingData?: {
    network: string;
    mode: string;
    formats: string[];
    features: string[];
  };
  onApply: () => void;
  onEdit?: () => void;
  onRemove?: () => void;
  onDragStart?: (e: React.DragEvent) => void;
}

interface UnifiedResourceHubProps {
  initialCategory?: UnifiedCategory;
  lockedCategory?: UnifiedCategory;
  disposition?: MarketplaceDisposition;
  isCompact?: boolean;
  modalTitle?: React.ReactNode;
  headerLeftSlot?: React.ReactNode;
  headerRightSlot?: React.ReactNode;
  onExpandFullscreen?: () => void;
  onCloseModal?: () => void;
  onPreferencesOpen?: () => void;
  onItemInserted?: () => void;
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function resolveActionLabel(item: UnifiedResourceItem): { label: string; icon: React.ReactNode } {
  if (item.isActive) {
    return { label: 'Actif', icon: <Check size={12} strokeWidth={2.4} aria-hidden="true" /> };
  }
  if (item.needsKey && !item.hasKey) {
    return { label: 'Configurer', icon: <Lock size={11} aria-hidden="true" /> };
  }
  if (item.category === 'code') {
    return { label: 'Tester', icon: <Play size={11} aria-hidden="true" /> };
  }
  if (item.category === 'maps') {
    return { label: 'Activer', icon: null };
  }
  if (item.category === 'routing') {
    return { label: 'Choisir', icon: null };
  }
  return { label: 'Appliquer', icon: null };
}

function ResourcePreviewFallback({
  item,
  detailed = false,
}: {
  item: UnifiedResourceItem;
  detailed?: boolean;
}) {
  if (item.themeData) {
    return <ThemePreviewMedia theme={item.themeData} description={item.description} detailed={detailed} />;
  }
  if (item.routingData) {
    return (
      <RoutingPreviewMedia
        id={item.id}
        routing={item.routingData}
        description={item.description}
        detailed={detailed}
      />
    );
  }
  if (item.presetData) {
    return <PresetPreviewMedia preset={item.presetData} compact={!detailed} />;
  }
  return (
    <div style={{ width: '100%', height: '100%', paddingTop: detailed ? 0 : '24px' }}>
      <ResourceSpecPreview item={item} detailed={detailed} />
    </div>
  );
}

function ResourceSpecPreview({
  item,
  detailed = false,
}: {
  item: UnifiedResourceItem;
  detailed?: boolean;
}) {
  if (item.themeData) {
    const t = item.themeData;
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          padding: detailed ? '20px 22px' : '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '8px',
          position: 'relative',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: detailed ? '11.5px' : '10.5px',
              color: 'var(--text-dim)',
              fontWeight: 500,
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '3px',
                background: t.accent || 'var(--text-secondary)',
                flexShrink: 0,
              }}
            />
            <span>Clé {t.vigenere_key || '—'}</span>
          </span>
          <span className="font-mono tabular-nums" style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>
            {t.intros?.length ?? 0} amorce{(t.intros?.length ?? 0) > 1 ? 's' : ''}
          </span>
        </div>

        <p
          className={detailed ? undefined : 'sr-mkt-clamp-2'}
          style={{
            margin: 0,
            fontFamily: 'var(--font-serif)',
            fontSize: detailed ? '15px' : '12.5px',
            lineHeight: 1.5,
            color: 'var(--text-primary)',
            fontStyle: 'italic',
          }}
        >
          « {t.intros?.[0] || item.description} »
        </p>

        <div
          aria-hidden="true"
          style={{
            height: '3px',
            width: '48px',
            borderRadius: '999px',
            background: t.accent || 'var(--border-strong)',
            opacity: 0.85,
          }}
        />
      </div>
    );
  }

  if (item.presetData) {
    const p = item.presetData;
    const count = Math.min(9, Math.max(2, p.stagesCount ?? 5));
    const horsPiste = Boolean(p.polygonalisation?.hors_piste);
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          padding: detailed ? '20px 22px' : '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '10px',
        }}
      >
        <div
          className="font-mono tabular-nums"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: detailed ? '12px' : '11px',
            color: 'var(--text-secondary)',
          }}
        >
          <span>{p.stagesCount ?? 5} étapes</span>
          <span>{p.maxDistanceKm ?? 15} km max</span>
        </div>

        <div
          aria-hidden="true"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '4px',
            width: '100%',
          }}
        >
          {Array.from({ length: count }).map((_, idx) => (
            <React.Fragment key={idx}>
              <span
                className="font-mono tabular-nums"
                style={{
                  width: detailed ? '24px' : '20px',
                  height: detailed ? '24px' : '20px',
                  borderRadius: '999px',
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  fontSize: detailed ? '11px' : '10px',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {idx + 1}
              </span>
              {idx < count - 1 && (
                <span
                  style={{
                    flex: 1,
                    minWidth: '6px',
                    maxWidth: '24px',
                    height: '1px',
                    borderTop: horsPiste ? '1.5px dashed var(--text-dim)' : '1.5px solid var(--border-strong)',
                  }}
                />
              )}
            </React.Fragment>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: detailed ? '11.5px' : '10.5px',
            color: 'var(--text-dim)',
          }}
        >
          <span>{horsPiste ? 'Hors-piste / Azimut' : 'Sentiers balisés'}</span>
          <span>{p.alternatingCiphers ? 'Codes alternés' : 'Code continu'}</span>
        </div>
      </div>
    );
  }

  if (item.mapData) {
    const m = item.mapData;
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          padding: detailed ? '20px 22px' : '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <span style={{ fontSize: detailed ? '12px' : '11px', fontWeight: 600, color: 'var(--text-secondary)' }}>
            {m.providerName}
          </span>
          <span className="font-mono tabular-nums" style={{ fontSize: detailed ? '12px' : '11px', color: 'var(--text-dim)' }}>
            Z0–Z{m.maxZoom}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span
            className="font-mono"
            style={{
              fontSize: detailed ? '17px' : '14px',
              fontWeight: 700,
              color: 'var(--text-primary)',
              letterSpacing: '-0.02em',
            }}
          >
            {item.name}
          </span>
          <span style={{ fontSize: detailed ? '12px' : '11px', color: 'var(--text-dim)' }}>
            {m.category} · {m.isSatellite ? 'Imagerie aérienne' : 'Plan / Topographie'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '10.5px', color: 'var(--text-dim)' }}>
          <span>{m.attribution}</span>
          <span>{m.needsKey ? (m.hasKey ? 'Clé active' : 'Clé requise') : 'Accès libre'}</span>
        </div>
      </div>
    );
  }

  if (item.routingData) {
    const r = item.routingData;
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          padding: detailed ? '20px 22px' : '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <span style={{ fontSize: detailed ? '12px' : '11px', fontWeight: 600, color: 'var(--text-secondary)' }}>
            {r.network}
          </span>
          <span className="font-mono" style={{ fontSize: detailed ? '11.5px' : '10.5px', color: 'var(--text-dim)' }}>
            {r.formats.join(' · ')}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            color: 'var(--text-primary)',
            fontSize: detailed ? '14px' : '12.5px',
            fontWeight: 600,
          }}
        >
          <Route size={detailed ? 18 : 15} aria-hidden="true" style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
          <span>{r.mode}</span>
        </div>

        <div style={{ fontSize: detailed ? '11.5px' : '10.5px', color: 'var(--text-dim)' }}>
          {r.features.slice(0, 2).join(' · ')}
        </div>
      </div>
    );
  }

  return null;
}

function AdvancedGroup({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <h4
          style={{
            margin: 0,
            fontSize: '12px',
            fontWeight: 700,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            color: 'var(--text-secondary)',
          }}
        >
          {title}
        </h4>
        {description && (
          <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.5, color: 'var(--text-dim)' }}>
            {description}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}

function AdvancedStat({
  label,
  value,
  mono = false,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  tone?: string;
}) {
  return (
    <div
      style={{
        padding: '11px 13px',
        borderRadius: '10px',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        minWidth: 0,
      }}
    >
      <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginBottom: '4px' }}>{label}</div>
      <div
        className={mono ? 'font-mono' : undefined}
        style={{
          fontSize: '13.5px',
          fontWeight: 650,
          color: tone || 'var(--text-primary)',
          lineHeight: 1.35,
          overflowWrap: 'anywhere',
        }}
      >
        {value}
      </div>
    </div>
  );
}

function AdvancedKeyValue({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(110px, 0.28fr) minmax(0, 1fr)',
        gap: '10px',
        padding: '10px 12px',
        borderRadius: '8px',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        alignItems: 'baseline',
      }}
    >
      <span style={{ fontSize: '11.5px', color: 'var(--text-dim)' }}>{label}</span>
      <span
        className={mono ? 'font-mono' : undefined}
        style={{
          fontSize: '12.5px',
          color: 'var(--text-primary)',
          overflowWrap: 'anywhere',
          lineHeight: 1.5,
        }}
      >
        {value}
      </span>
    </div>
  );
}

function AdvancedPillList({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))',
        gap: '8px',
      }}
    >
      {items.map((entry, index) => (
        <div
          key={`${entry}-${index}`}
          style={{
            padding: '9px 11px',
            borderRadius: '8px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            fontSize: '12.5px',
            color: 'var(--text-primary)',
            lineHeight: 1.5,
          }}
        >
          {entry}
        </div>
      ))}
    </div>
  );
}

function AdvancedDisclosure({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <details
      style={{
        borderRadius: '10px',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        overflow: 'hidden',
      }}
    >
      <summary
        style={{
          cursor: 'pointer',
          padding: '10px 13px',
          fontSize: '12px',
          fontWeight: 600,
          color: 'var(--text-secondary)',
          userSelect: 'none',
        }}
      >
        {label}
      </summary>
      <div
        style={{
          padding: '0 13px 13px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        {children}
      </div>
    </details>
  );
}

function ResourceAdvancedDetails({ item }: { item: UnifiedResourceItem }) {
  const theme = item.themeData;
  const preset = item.presetData;
  const map = item.mapData;
  const routing = item.routingData;
  const poiList = theme ? (Array.isArray(theme.poi) ? theme.poi : theme.poi ? [theme.poi] : []) : [];
  const hasContent =
    Boolean(theme || preset || map || routing || item.rawModule) || Boolean(item.detailLines?.length);

  if (!hasContent) return null;

  return (
    <section
      style={{
        paddingTop: '22px',
        borderTop: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: '22px',
      }}
    >
      <header style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '8px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-secondary)',
            flexShrink: 0,
          }}
        >
          <Sparkles size={14} aria-hidden="true" />
        </span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', minWidth: 0 }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, letterSpacing: '-0.015em', color: 'var(--text-primary)' }}>
            Informations avancées
          </h3>
          <span style={{ fontSize: '11.5px', color: 'var(--text-dim)' }}>
            {item.categoryLabel} · contenu complet de la ressource
          </span>
        </div>
      </header>

      {map && (
        <AdvancedGroup
          title="Fond de carte"
          description="Caractéristiques techniques de la couche cartographique et de son accès."
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 170px), 1fr))', gap: '10px' }}>
            <AdvancedStat label="Fournisseur" value={map.providerName} />
            <AdvancedStat label="Type de fond" value={map.isSatellite ? 'Imagerie aérienne' : 'Plan / Topographie'} />
            <AdvancedStat label="Zoom maximal" value={`Niveau ${map.maxZoom}`} mono />
            <AdvancedStat
              label="Accès"
              value={map.needsKey ? (map.hasKey ? 'Clé API configurée' : 'Clé API requise') : 'Accès libre (public)'}
              tone={map.needsKey && !map.hasKey ? 'var(--semantic-orange)' : undefined}
            />
          </div>
          <AdvancedKeyValue label="Catégorie" value={map.category} />
          <AdvancedKeyValue label="Attribution" value={map.attribution} />
          <AdvancedKeyValue label="Identifiant de couche" value={item.id} mono />
          <AdvancedKeyValue label="Source cartographique (WMTS / XYZ / WMS)" value={map.url} mono />
        </AdvancedGroup>
      )}

      {routing && (
        <AdvancedGroup
          title="Moteur de routage"
          description="Réseau utilisé, mode de calcul et capacité d’export de la trace."
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: '10px' }}>
            <AdvancedStat label="Réseau de référence" value={routing.network} />
            <AdvancedStat label="Mode de calcul" value={routing.mode} />
            <AdvancedStat label="Formats d’export" value={routing.formats.join(' · ')} mono />
            <AdvancedStat label="Fonctionnalités" value={`${routing.features.length} atout${routing.features.length > 1 ? 's' : ''}`} mono />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-dim)' }}>Fonctionnalités</span>
            <AdvancedPillList items={routing.features} />
          </div>
          <AdvancedKeyValue label="Identifiant moteur" value={item.id} mono />
        </AdvancedGroup>
      )}

      {theme && (
        <AdvancedGroup
          title="Identité narrative"
          description="Tout l’habillage du thème : clé, accent, amorces et champs de récit."
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: '10px' }}>
            <AdvancedStat label="Clé Vigenère associée" value={theme.vigenere_key || 'MOUSTACHE'} mono />
            <AdvancedStat
              label="Couleur d’accent"
              value={
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '13px',
                      height: '13px',
                      borderRadius: '4px',
                      background: theme.accent || 'var(--text-secondary)',
                      border: '1px solid var(--border-strong)',
                      flexShrink: 0,
                    }}
                  />
                  <span className="font-mono">{theme.accent || '—'}</span>
                </span>
              }
            />
            <AdvancedStat label="Amorces narratives" value={theme.intros?.length ?? 0} mono />
            <AdvancedStat label="Actions / POI" value={`${theme.actions?.length ?? 0} / ${poiList.length}`} mono />
          </div>

          {theme.intros && theme.intros.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-dim)' }}>Amorces narratives</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {theme.intros.map((intro, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '11px 13px',
                      borderRadius: '10px',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: '12px',
                    }}
                  >
                    <span className="font-mono tabular-nums" style={{ fontSize: '11px', color: 'var(--text-dim)', flexShrink: 0 }}>
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.6, color: 'var(--text-primary)', fontFamily: 'var(--font-serif)', fontStyle: 'italic' }}>
                      « {intro} »
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <AdvancedDisclosure label="Voir tous les champs narratifs">
            {theme.actions && theme.actions.length > 0 && (
              <AdvancedKeyValue label="Actions" value={theme.actions.join(' · ')} />
            )}
            {poiList.length > 0 && <AdvancedKeyValue label="Points d’intérêt" value={poiList.join(' · ')} />}
            {theme.drapeaux_intros && theme.drapeaux_intros.length > 0 && (
              <AdvancedKeyValue label="Fanions — intro" value={theme.drapeaux_intros.join(' · ')} />
            )}
            {theme.drapeaux_real && theme.drapeaux_real.length > 0 && (
              <AdvancedKeyValue label="Fanions — réels" value={theme.drapeaux_real.join(' · ')} />
            )}
            {theme.drapeaux_fake && theme.drapeaux_fake.length > 0 && (
              <AdvancedKeyValue label="Fanions — leurres" value={theme.drapeaux_fake.join(' · ')} />
            )}
            {theme.drapeaux_outro && theme.drapeaux_outro.length > 0 && (
              <AdvancedKeyValue label="Fanions — sortie" value={theme.drapeaux_outro.join(' · ')} />
            )}
            {theme.labels && Object.keys(theme.labels).length > 0 && (
              <AdvancedKeyValue label="Libellés personnalisés" value={`${Object.keys(theme.labels).length} entrée(s)`} />
            )}
          </AdvancedDisclosure>
        </AdvancedGroup>
      )}

      {preset && (
        <AdvancedGroup
          title="Profil de trame"
          description="Structure des étapes, contraintes de progression et pondérations des modules."
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 170px), 1fr))', gap: '10px' }}>
            <AdvancedStat label="Nombre d’étapes" value={preset.stagesCount ?? '—'} mono />
            <AdvancedStat label="Distance max" value={preset.maxDistanceKm ? `${preset.maxDistanceKm} km` : '—'} mono />
            <AdvancedStat label="Progression" value={preset.polygonalisation?.hors_piste ? 'Hors-piste / Azimut direct' : 'Sentiers balisés'} />
            <AdvancedStat label="Alternance des codes" value={preset.alternatingCiphers ? 'Automatique entre étapes' : 'Code unique'} />
          </div>

          {preset.constraints && preset.constraints.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-dim)' }}>Contraintes & modules recommandés</span>
              <AdvancedPillList items={preset.constraints} />
            </div>
          )}

          <AdvancedDisclosure label="Voir les pondérations et surcharges">
            {Object.entries(preset.weights || {}).map(([key, weight]) => (
              <AdvancedKeyValue key={`w-${key}`} label={`Poids · ${key}`} value={String(weight)} mono />
            ))}
            {Object.entries(preset.overrides || {}).map(([key, override]) => (
              <AdvancedKeyValue
                key={`o-${key}`}
                label={`Surcharge · ${key}`}
                value={
                  Object.entries(override)
                    .map(([k, v]) => `${k} = ${String(v)}`)
                    .join(' · ') || '—'
                }
                mono
              />
            ))}
          </AdvancedDisclosure>
        </AdvancedGroup>
      )}

      {item.rawModule && (
        <AdvancedGroup title="Publication" description="Métadonnées de la ressource partagée sur la Marketplace.">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: '10px' }}>
            <AdvancedStat label="Auteur" value={item.author ? `@${item.author}` : '—'} />
            <AdvancedStat label="Version" value={item.version || '—'} mono />
            <AdvancedStat label="Catégorie" value={item.rawModule.category || item.category} />
            <AdvancedStat label="Origine" value={item.isBuiltIn ? 'Intégrée' : 'Communauté'} />
          </div>
          {item.s3_download_url && (
            <AdvancedKeyValue label="Archive S3" value={item.s3_download_url} mono />
          )}
        </AdvancedGroup>
      )}

      {item.detailLines && item.detailLines.length > 0 && (
        <AdvancedDisclosure label="Métadonnées de référence">
          {item.detailLines.map((row) => (
            <AdvancedKeyValue key={`${row.label}-${row.value}`} label={row.label} value={row.value} />
          ))}
        </AdvancedDisclosure>
      )}
    </section>
  );
}

// ── Standardized Flat Card (Page, Modal & Sidebar) ────────────────────────────
// Matches CipherModuleCard geometry: always reserves the 136px dark preview slot.
function ResourceGridCard({
  item,
  onSelect,
  onToggleLibrary,
}: {
  item: UnifiedResourceItem;
  onSelect: () => void;
  onToggleLibrary?: () => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const justDraggedRef = useRef(false);
  const action = resolveActionLabel(item);
  const hasValidImage = Boolean(item.previewImage && !imageFailed);

  return (
    <article
      role="button"
      tabIndex={0}
      className="sr-marketplace-card"
      data-active={item.isActive ? 'true' : 'false'}
      draggable={!!item.onDragStart}
      onDragStart={(e) => {
        if (!item.onDragStart) return;
        setIsDragging(true);
        justDraggedRef.current = true;
        item.onDragStart(e);
        try {
          e.dataTransfer.setDragImage(e.currentTarget, 24, 24);
        } catch {}
      }}
      onDragEnd={() => {
        setIsDragging(false);
        requestAnimationFrame(() => {
          justDraggedRef.current = false;
        });
      }}
      onClick={() => {
        if (justDraggedRef.current) return;
        onSelect();
      }}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect();
        }
      }}
      style={{
        cursor: item.onDragStart ? (isDragging ? 'grabbing' : 'grab') : 'pointer',
        opacity: isDragging ? 0.62 : 1,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Reserved Preview Slot (uniform with CipherModuleCard) */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '136px',
          flexShrink: 0,
          overflow: 'hidden',
          background: 'var(--bg-dark)',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: '8px',
            right: '8px',
            zIndex: 3,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sr-card-hover-actions">
            <button
              type="button"
              onClick={item.onApply}
              className={item.isActive ? 'sr-btn-secondary' : 'sr-btn-primary'}
              style={
                item.isActive
                  ? {
                      height: '26px',
                      fontSize: '11px',
                      padding: '0 8px',
                      borderRadius: '6px',
                      background: 'var(--bg-hover)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                      fontWeight: 600,
                    }
                  : {
                      height: '26px',
                      fontSize: '11px',
                      padding: '0 8px',
                      borderRadius: '6px',
                    }
              }
            >
              {action.icon}
              <span>{action.label}</span>
            </button>

            {onToggleLibrary && !item.isInLibrary && (
              <button
                type="button"
                onClick={onToggleLibrary}
                aria-pressed={false}
                aria-label={`Enregistrer ${item.name}`}
                title={`Enregistrer ${item.name}`}
                className="sr-card-bookmark-btn"
                data-saved="false"
              >
                <Bookmark size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          {onToggleLibrary && item.isInLibrary && (
            <button
              type="button"
              onClick={onToggleLibrary}
              aria-pressed={true}
              aria-label={`Retirer ${item.name} des enregistrés`}
              title="Enregistré — cliquer pour retirer"
              className="sr-card-bookmark-btn"
              data-saved="true"
            >
              <Bookmark size={13} fill="currentColor" aria-hidden="true" />
            </button>
          )}

          {item.onRemove && (
            <button
              type="button"
              onClick={item.onRemove}
              aria-label={`Supprimer ${item.name}`}
              title="Supprimer ce fond de carte"
              className="sr-card-bookmark-btn"
              style={{ color: 'var(--semantic-danger)' }}
            >
              <Trash2 size={13} aria-hidden="true" />
            </button>
          )}
        </div>

        <LazyPreviewSlot>
          {hasValidImage ? (
            <div style={{ position: 'relative', width: '100%', height: '100%' }}>
              {!imageLoaded && (
                <div style={{ position: 'absolute', inset: 0 }}>
                  <PreviewSkeletonPlaceholder />
                </div>
              )}
              <img
                src={item.previewImage}
                alt={item.name}
                loading="lazy"
                decoding="async"
                onLoad={() => setImageLoaded(true)}
                onError={() => setImageFailed(true)}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: 'block',
                  opacity: imageLoaded ? 1 : 0,
                  transition: 'opacity 160ms ease',
                }}
              />
            </div>
          ) : (
            <ResourcePreviewFallback item={item} />
          )}
        </LazyPreviewSlot>
      </div>

      <div
        style={{
          padding: '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          flex: 1,
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: '16px',
            fontWeight: 700,
            letterSpacing: '-0.02em',
            lineHeight: 1.25,
            color: 'var(--text-primary)',
          }}
        >
          {item.name}
        </h3>

        {item.subtitle && (
          <div style={{ fontSize: '11.5px', color: 'var(--text-dim)' }}>
            {item.subtitle}
          </div>
        )}

        <p
          className="sr-mkt-clamp-2"
          style={{
            margin: 0,
            fontSize: '12.5px',
            lineHeight: 1.5,
            color: 'var(--text-secondary)',
          }}
        >
          {item.description}
        </p>
      </div>
    </article>
  );
}

// ── Standardized Detail Sheet (Maps, Routing, Trames, Themes) ────────────────
function ResourceDetailSheet({
  item,
  relatedItems,
  onSelectRelated,
  onToggleLibraryItem,
  onClose,
  onToggleLibrary,
  onCloseModal,
}: {
  item: UnifiedResourceItem;
  relatedItems: UnifiedResourceItem[];
  onSelectRelated: (nextItem: UnifiedResourceItem) => void;
  onToggleLibraryItem: (nextItem: UnifiedResourceItem) => void;
  isCompact?: boolean;
  onClose: () => void;
  onToggleLibrary?: () => void;
  onCloseModal?: () => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [infoPos, setInfoPos] = useState<{ top: number; left: number; width: number }>({
    top: 80,
    left: 24,
    width: 320,
  });
  const [heroTitleVisible, setHeroTitleVisible] = useState(true);
  const infoButtonRef = useRef<HTMLButtonElement | null>(null);
  const infoDialogRef = useRef<HTMLDivElement | null>(null);
  const detailScrollRef = useRef<HTMLDivElement | null>(null);
  const heroTitleRef = useRef<HTMLHeadingElement | null>(null);
  const action = resolveActionLabel(item);
  const hasValidImage = Boolean(item.previewImage && !imageFailed);

  useEffect(() => {
    setInfoOpen(false);
    setImageFailed(false);
    setHeroTitleVisible(true);
    if (detailScrollRef.current) {
      detailScrollRef.current.scrollTop = 0;
    }
  }, [item.id, item.category]);

  useEffect(() => {
    const rootEl = detailScrollRef.current;
    const titleEl = heroTitleRef.current;
    if (!rootEl || !titleEl) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setHeroTitleVisible(entry.isIntersecting);
        }
      },
      {
        root: rootEl,
        threshold: 0,
      },
    );
    observer.observe(titleEl);
    return () => observer.disconnect();
  }, [item.id, item.category]);

  const repositionInfoPopover = useCallback(() => {
    const btn = infoButtonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const popWidth = Math.min(320, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - popWidth - 12));
    const estHeight = 190;
    const top =
      rect.bottom + 8 + estHeight > window.innerHeight && rect.top - estHeight - 8 > 12
        ? rect.top - estHeight - 8
        : rect.bottom + 6;
    setInfoPos({ top, left, width: popWidth });
  }, []);

  useEffect(() => {
    if (!infoOpen) return;
    repositionInfoPopover();
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        infoButtonRef.current &&
        !infoButtonRef.current.contains(target) &&
        infoDialogRef.current &&
        !infoDialogRef.current.contains(target)
      ) {
        setInfoOpen(false);
      }
    };
    const handleReposition = () => repositionInfoPopover();
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [infoOpen, repositionInfoPopover]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (infoOpen) {
          setInfoOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [infoOpen, onClose]);

  const infoTrigger = (
    <div style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
      <button
        ref={infoButtonRef}
        type="button"
        onClick={() => {
          if (!infoOpen) repositionInfoPopover();
          setInfoOpen((p) => !p);
        }}
        className="btn-icon"
        aria-expanded={infoOpen}
        aria-label="Informations techniques"
        title="Informations techniques"
        style={{
          width: '24px',
          height: '24px',
          borderRadius: '999px',
          border: '1px solid var(--border-subtle)',
          color: infoOpen ? 'var(--text-primary)' : 'var(--text-dim)',
          background: infoOpen ? 'var(--bg-hover)' : 'transparent',
        }}
      >
        <Info size={13} aria-hidden="true" />
      </button>

      {infoOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={infoDialogRef}
            role="dialog"
            aria-label="Informations techniques"
            style={{
              position: 'fixed',
              top: `${infoPos.top}px`,
              left: `${infoPos.left}px`,
              width: `${infoPos.width}px`,
              padding: '12px',
              borderRadius: '10px',
              background: 'var(--bg-elevated, var(--bg-panel))',
              border: '1px solid var(--border-strong)',
              boxShadow: 'var(--shadow-lg)',
              zIndex: 10000000,
            }}
          >
            <dl
              style={{
                margin: 0,
                display: 'grid',
                gridTemplateColumns: 'auto 1fr',
                gap: '6px 12px',
                fontSize: '12px',
              }}
            >
              <dt style={{ color: 'var(--text-dim)' }}>Identifiant</dt>
              <dd className="font-mono" style={{ margin: 0, color: 'var(--text-primary)', overflowWrap: 'anywhere' }}>
                {item.id}
              </dd>
              {item.detailLines?.map((row) => (
                <React.Fragment key={row.label}>
                  <dt style={{ color: 'var(--text-dim)' }}>{row.label}</dt>
                  <dd style={{ margin: 0, color: 'var(--text-primary)' }}>{row.value}</dd>
                </React.Fragment>
              ))}
              {item.needsKey && (
                <>
                  <dt style={{ color: 'var(--text-dim)' }}>Clé API</dt>
                  <dd style={{ margin: 0, color: item.hasKey ? 'var(--semantic-green)' : 'var(--semantic-orange)' }}>
                    {item.hasKey ? 'Configurée' : `${item.keyLabel || 'Requise'} (non configurée)`}
                  </dd>
                </>
              )}
            </dl>
          </div>,
          document.body,
        )}
    </div>
  );

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        animation: 'popIn 150ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* Fixed Window-Aligned Top Bar aligned with centered 1360px grid */}
      <div
        style={{
          padding: '12px clamp(16px, 3vw, 28px)',
          background: 'var(--bg-base)',
          borderBottom: heroTitleVisible ? '1px solid transparent' : '1px solid var(--border-subtle)',
          flexShrink: 0,
          transition: 'border-color 140ms ease',
        }}
      >
        <div
          style={{
            maxWidth: '1360px',
            width: '100%',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
            <button
              type="button"
              onClick={onClose}
              className="btn-icon"
              aria-label="Retour"
              title="Retour"
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '8px',
                flexShrink: 0,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
              }}
            >
              <ArrowLeft size={14} aria-hidden="true" />
            </button>

            {!heroTitleVisible && (
              <span
                className="sr-mkt-clamp-1"
                style={{ fontSize: '14px', fontWeight: 650, color: 'var(--text-primary)', minWidth: 0 }}
              >
                {item.name}
              </span>
            )}
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
            {onToggleLibrary && (
              <button
                type="button"
                onClick={onToggleLibrary}
                aria-pressed={item.isInLibrary}
                aria-label={item.isInLibrary ? `Retirer ${item.name} des enregistrés` : `Enregistrer ${item.name}`}
                data-installed={item.isInLibrary ? 'true' : 'false'}
                className={item.isInLibrary ? 'sr-install-btn' : 'sr-btn-secondary'}
                style={{ height: '30px', fontSize: '12px', padding: '0 10px' }}
              >
                {item.isInLibrary ? (
                  <>
                    <span className="sr-install-idle">
                      <Bookmark size={14} fill="currentColor" aria-hidden="true" />
                      <span>Enregistré</span>
                    </span>
                    <span className="sr-install-hover" aria-hidden="true">
                      <span>Retirer</span>
                    </span>
                  </>
                ) : (
                  <>
                    <Bookmark size={14} aria-hidden="true" />
                    <span>Enregistrer</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={item.onApply}
              className={item.isActive ? 'sr-btn-secondary' : 'sr-btn-primary'}
              style={
                item.isActive
                  ? {
                      height: '30px',
                      fontSize: '12px',
                      padding: '0 12px',
                      background: 'var(--bg-hover)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                      fontWeight: 600,
                    }
                  : {
                      height: '30px',
                      fontSize: '12px',
                      padding: '0 12px',
                    }
              }
            >
              {action.icon}
              <span>{item.isActive ? 'Actif' : action.label}</span>
            </button>
            {onCloseModal && (
              <button
                type="button"
                className="btn-icon"
                onClick={onCloseModal}
                title="Fermer (Échap)"
                aria-label="Fermer la fenêtre"
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface)',
                }}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Body */}
      <div
        ref={detailScrollRef}
        className="sr-mkt-scroll"
        style={{
          padding: '24px clamp(16px, 3vw, 28px) 44px',
        }}
      >
        <div
          style={{
            maxWidth: '1360px',
            width: '100%',
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
          }}
        >
          {/* Hero: 3:2 preview frame on left + Title & (i), description, bottom links on right */}
          <section
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
              gap: '28px',
              alignItems: 'stretch',
            }}
          >
            <div
              style={{
                width: '100%',
                aspectRatio: '3 / 2',
                minHeight: '250px',
                borderRadius: '10px',
                background: 'var(--bg-dark)',
                border: '1px solid var(--border-subtle)',
                overflow: 'hidden',
              }}
            >
              {hasValidImage ? (
                <img
                  src={item.previewImage}
                  alt={item.name}
                  onError={() => setImageFailed(true)}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              ) : (
                <ResourcePreviewFallback item={item} detailed />
              )}
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                minWidth: 0,
                height: '100%',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  marginBottom: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <h2
                    ref={heroTitleRef}
                    style={{
                      margin: 0,
                      fontSize: '26px',
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      letterSpacing: '-0.025em',
                      lineHeight: 1.15,
                    }}
                  >
                    {item.name}
                  </h2>
                  {infoTrigger}
                </div>
                {item.subtitle && (
                  <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>{item.subtitle}</div>
                )}
              </div>

              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  gap: '10px',
                }}
              >
                <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.65, color: 'var(--text-secondary)' }}>
                  {item.description}
                </p>
                {item.mapData?.providerDesc && item.mapData.providerDesc !== item.description && (
                  <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: 'var(--text-dim)' }}>
                    {item.mapData.providerDesc}
                  </p>
                )}
              </div>

              {(item.websiteUrl || item.s3_download_url) && (
                <div
                  style={{
                    marginTop: 'auto',
                    paddingTop: '12px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '12px',
                    fontSize: '12.5px',
                  }}
                >
                  {item.websiteUrl && (
                    <a
                      href={item.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:underline"
                      style={{ color: 'var(--cta-green-bg)', textDecoration: 'none', fontWeight: 500 }}
                    >
                      <span>Documentation fournisseur</span>
                      <ExternalLink size={11} aria-hidden="true" />
                    </a>
                  )}
                  {item.s3_download_url && (
                    <a
                      href={item.s3_download_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:underline"
                      style={{ color: 'var(--cta-green-bg)', textDecoration: 'none', fontWeight: 500 }}
                    >
                      <Cloud size={12} aria-hidden="true" />
                      <span>Archive</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* ── Advanced technical content (maps, routing, themes, presets, cloud) ── */}
          <ResourceAdvancedDetails item={item} />

          {relatedItems.length > 0 && (
            <section
              style={{
                paddingTop: '20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
                Dans la même catégorie
              </h3>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))',
                  gap: '14px',
                }}
              >
                {relatedItems.map((rel) => (
                  <ResourceGridCard
                    key={`${rel.category}-${rel.id}`}
                    item={rel}
                    onSelect={() => onSelectRelated(rel)}
                    onToggleLibrary={() => onToggleLibraryItem(rel)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function UnifiedResourceHub({
  initialCategory,
  lockedCategory,
  disposition,
  isCompact = false,
  modalTitle,
  headerLeftSlot,
  headerRightSlot,
  onExpandFullscreen,
  onCloseModal,
  onPreferencesOpen,
  onItemInserted,
}: UnifiedResourceHubProps) {
  const { state, dispatch } = useApp();
  const { isGuest, setAuthModalOpen } = useAuth();
  const mapLayers = useMapLayers();
  const [showCustomMapModal, setShowCustomMapModal] = useState(false);
  const resolvedTheme = useResolvedTheme();
  const isDark = resolvedTheme === 'dark';

  const effectiveDisposition: MarketplaceDisposition =
    disposition ?? (lockedCategory ? 'panel' : isCompact ? 'sidebar' : 'page');
  const isDockedDisposition =
    effectiveDisposition === 'sidebar' || effectiveDisposition === 'panel' || effectiveDisposition === 'embedded';
  const compactMode = false;
  const managedModuleOverrides = useMemo(
    () => new Map(ModuleManagementService.getAllModules().map((m) => [m.id, m])),
    [],
  );

  const dockedDefaultTitle =
    lockedCategory === 'code'
      ? 'Codes'
      : lockedCategory === 'maps'
        ? 'Cartes'
        : lockedCategory === 'theme'
          ? 'Thèmes'
          : lockedCategory === 'orchestration'
            ? 'Trames'
            : 'Marketplace';

  const [familyFilter, setFamilyFilter] = useState<ManifestFamilyId | 'all'>('all');
  const [mapCategoryFilter, setMapCategoryFilter] = useState<MapCategoryId>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortMode, setSortMode] = useState<MarketplaceSortMode>('default');
  const filterBtnRef = useRef<HTMLButtonElement | null>(null);
  const filterPopoverRef = useRef<HTMLDivElement | null>(null);
  const [filterPopoverPos, setFilterPopoverPos] = useState<{ top: number; left: number }>({
    top: 56,
    left: 16,
  });
  const [isNarrowViewport, setIsNarrowViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );
  const dockedTabsWrapRef = useRef<HTMLDivElement | null>(null);
  const [dockedIconOnlyTabs, setDockedIconOnlyTabs] = useState<boolean>(true);
  const [dockedTabTooltip, setDockedTabTooltip] = useState<{
    label: string;
    description: string;
    rect: DOMRect;
  } | null>(null);

  useEffect(() => {
    const onResize = () => setIsNarrowViewport(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const el = dockedTabsWrapRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setDockedIconOnlyTabs(w < 450);
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isDockedDisposition, lockedCategory]);

  // Theme and preset configs are fetched asynchronously by AppContext. Without
  // this flag the resource lists memoize an empty theme catalogue and never
  // refresh once the JSON files finish loading.
  const [staticConfigReady, setStaticConfigReady] = useState<boolean>(
    () => themeManager.isLoaded && presetsManager.isLoaded,
  );

  useEffect(() => {
    if (staticConfigReady) return;
    let cancelled = false;
    const check = () => {
      if (cancelled) return;
      if (themeManager.isLoaded && presetsManager.isLoaded) {
        setStaticConfigReady(true);
        return;
      }
      window.setTimeout(check, 120);
    };
    check();
    return () => {
      cancelled = true;
    };
  }, [staticConfigReady]);

  const [installedModuleIds, setInstalledModuleIds] = useState<ImplementedModuleId[]>(() =>
    loadInstalledModuleIds(),
  );

  useEffect(() => {
    saveInstalledModuleIds(installedModuleIds);
    window.dispatchEvent(new CustomEvent('scoutraider:installed-modules-changed'));
  }, [installedModuleIds]);

  const installedModuleIdsRef = useRef<ImplementedModuleId[]>(installedModuleIds);
  installedModuleIdsRef.current = installedModuleIds;

  const handleToggleInstallModule = useCallback(
    (moduleId: ImplementedModuleId) => {
      const wasInstalled = installedModuleIdsRef.current.includes(moduleId);
      setInstalledModuleIds((prev) =>
        prev.includes(moduleId) ? prev.filter((id) => id !== moduleId) : [...prev, moduleId],
      );
      if (wasInstalled) {
        const modLabel =
          IMPLEMENTED_MODULES.find((m) => m.id === moduleId)?.label ?? moduleId;
        dispatch({
          type: 'ADD_NOTIFICATION',
          message: `« ${modLabel} » retiré des enregistrés.`,
          notifType: 'info',
          actionLabel: 'Annuler',
          onAction: () => {
            setInstalledModuleIds((prev) =>
              prev.includes(moduleId) ? prev : [...prev, moduleId],
            );
          },
        });
      }
    },
    [dispatch],
  );

  const handleInstallAllModules = useCallback(() => {
    setInstalledModuleIds(ALL_IMPLEMENTED_MODULE_IDS);
  }, []);

  const handleSendToEditorFromMarketplace = useCallback(
    (moduleId: ImplementedModuleId, sampleText: string, vigenereKey: string) => {
      setInstalledModuleIds((prev) => (prev.includes(moduleId) ? prev : [...prev, moduleId]));
      window.dispatchEvent(
        new CustomEvent('scoutraider:insert-carnet-block', {
          detail: { kind: 'cipher', moduleId, sampleText, vigenereKey },
        }),
      );
      onItemInserted?.();
    },
    [onItemInserted],
  );

  const handleInsertToolFromMarketplace = useCallback(
    (moduleId: ImplementedModuleId, sampleText?: string) => {
      setInstalledModuleIds((prev) => (prev.includes(moduleId) ? prev : [...prev, moduleId]));
      window.dispatchEvent(
        new CustomEvent('scoutraider:insert-carnet-block', {
          detail: { kind: 'tool', moduleId, sampleText },
        }),
      );
      onItemInserted?.();
    },
    [onItemInserted],
  );

  // Isolated state for locked single-category panels, shared AppContext state across dispositions otherwise
  const [localNav, setLocalNav] = useState<MarketplaceNavState>(() => ({
    activeCategory: lockedCategory ?? initialCategory ?? 'all',
    savedOnly: false,
    selectedCodeId: null,
    selectedResourceKey: null,
    searchQuery: '',
    proximityRefId: '',
  }));

  useEffect(() => {
    if (lockedCategory) {
      setLocalNav({
        activeCategory: lockedCategory,
        savedOnly: false,
        selectedCodeId: null,
        selectedResourceKey: null,
        searchQuery: '',
        proximityRefId: '',
      });
    } else if (initialCategory) {
      dispatch({
        type: 'SET_MARKETPLACE_NAV',
        patch: {
          activeCategory: initialCategory,
          selectedCodeId: null,
          selectedResourceKey: null,
        },
      });
    }
  }, [lockedCategory, initialCategory, dispatch]);

  const navState = lockedCategory ? localNav : state.marketplace_nav;
  const activeCategory = lockedCategory ?? navState.activeCategory;
  const savedOnly = state.marketplace_nav.savedOnly;
  const searchQuery = navState.searchQuery;
  const selectedResourceKey = navState.selectedResourceKey;
  const selectedCodeId = (navState.selectedCodeId as ImplementedModuleId | null) ?? null;
  const proximityRefId = (navState.proximityRefId as ImplementedModuleId | '') ?? '';

  const updateNav = useCallback(
    (patch: Partial<MarketplaceNavState>) => {
      if (lockedCategory) {
        setLocalNav((prev: MarketplaceNavState) => ({ ...prev, ...patch }));
      } else {
        dispatch({ type: 'SET_MARKETPLACE_NAV', patch });
      }
    },
    [lockedCategory, dispatch],
  );

  const toggleSavedOnly = useCallback(() => {
    dispatch({ type: 'SET_MARKETPLACE_NAV', patch: { savedOnly: !savedOnly } });
  }, [dispatch, savedOnly]);

  useEffect(() => {
    if (proximityRefId) {
      setSortMode('affinity');
      setFamilyFilter('all');
    }
  }, [proximityRefId]);

  const [cloudModules, setCloudModules] = useState<MarketplaceModule[]>([]);
  const [userLibrary, setUserLibrary] = useState<UserLibraryItem[]>([]);
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);

  // Sub-modals
  const [presetEditorOpen, setPresetEditorOpen] = useState(false);
  const [themeEditorOpen, setThemeEditorOpen] = useState(false);
  const [moduleEditorOpen, setModuleEditorOpen] = useState(false);
  const [activeEditingId, setActiveEditingId] = useState<string>('');
  const [localPrefModalOpen, setLocalPrefModalOpen] = useState(false);

  // Quick code tester drawer (compact dispositions)
  const [previewTestModule, setPreviewTestModule] = useState<{ id: string; name: string } | null>(null);
  const [testInput, setTestInput] = useState('CAP AU NORD');
  const quickTestEncodeOpts = useMemo<EncodeOptions>(
    () => ({
      maritimeMode: 'svg',
      templierMode: 'svg',
      drapeauxMode: 'svg',
      semaphoreMode: 'svg',
      dancingMenMode: 'svg',
      dorabellaMode: 'svg',
      mandalorianMode: 'svg',
      hexahueMode: 'svg',
      klingonMode: 'svg',
      aurebeshMode: 'svg',
      sheikahMode: 'svg',
      diceRenderStyle: 'svg',
      fontanaRenderStyle: 'svg',
      cipherFont: 'mono',
      decodeGuide: 'none',
    }),
    [],
  );

  const galleryRef = useRef<HTMLDivElement>(null);
  const savedScrollTopRef = useRef<number>(0);

  const openResourceDetail = (item: UnifiedResourceItem) => {
    if (galleryRef.current) {
      savedScrollTopRef.current = galleryRef.current.scrollTop;
    }
    if (item.category === 'code' && item.isBuiltIn) {
      updateNav({ selectedCodeId: item.id, selectedResourceKey: null });
      return;
    }
    updateNav({ selectedResourceKey: `${item.category}:${item.id}`, selectedCodeId: null });
  };

  const openCodeDetail = (moduleId: ImplementedModuleId) => {
    if (galleryRef.current) {
      savedScrollTopRef.current = galleryRef.current.scrollTop;
    }
    updateNav({ selectedCodeId: moduleId, selectedResourceKey: null });
  };

  const closeDetailView = () => {
    updateNav({ selectedResourceKey: null, selectedCodeId: null });
    const targetTop = savedScrollTopRef.current;
    requestAnimationFrame(() => {
      if (galleryRef.current) {
        galleryRef.current.scrollTop = targetTop;
      }
    });
  };

  const handleCategoryChange = (cat: UnifiedCategory) => {
    if (lockedCategory) return;
    updateNav({ activeCategory: cat, selectedResourceKey: null, selectedCodeId: null });
    if (galleryRef.current) {
      galleryRef.current.scrollTop = 0;
    }
  };

  const loadCloudData = useCallback(async () => {
    setIsLoadingCloud(true);
    try {
      const [mList, uLib] = await Promise.all([
        CloudAuthService.listMarketplaceModules(
          activeCategory === 'all' ? undefined : activeCategory,
        ),
        CloudAuthService.getUserLibrary(),
      ]);
      setCloudModules(mList);
      setUserLibrary(uLib);
    } catch {
      // Offline fallback
    } finally {
      setIsLoadingCloud(false);
    }
  }, [activeCategory]);

  useEffect(() => {
    loadCloudData();
  }, [loadCloudData]);

  const isInLibrary = useCallback(
    (moduleId: string) => userLibrary.some((item) => item.module_id === moduleId),
    [userLibrary],
  );

  const handleToggleLibrary = useCallback(
    async (mod: MarketplaceModule) => {
      if (isGuest) {
        setAuthModalOpen(true);
        return;
      }
      const already = isInLibrary(mod.id);
      try {
        if (already) {
          await CloudAuthService.removeFromUserLibrary(mod.id);
          setUserLibrary((prev) => prev.filter((item) => item.module_id !== mod.id));
        } else {
          await CloudAuthService.addToUserLibrary(mod.id, mod.name, mod.category);
          const updated = await CloudAuthService.getUserLibrary();
          setUserLibrary(updated);
        }
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Erreur inconnue';
        dispatch({ type: 'ADD_NOTIFICATION', message: `Erreur : ${msg}`, notifType: 'error' });
      }
    },
    [isGuest, isInLibrary, setAuthModalOpen, dispatch],
  );

  const [disabledLibraryIds, setDisabledLibraryIds] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem('scoutraider_hub_disabled_ids');
      if (stored) return new Set(JSON.parse(stored));
    } catch {}
    return new Set();
  });

  const handleToggleLocalLibrary = useCallback(
    (item: UnifiedResourceItem) => {
      if (item.rawModule && !item.isBuiltIn) {
        handleToggleLibrary(item.rawModule);
        return;
      }
      const id = item.id;
      const wasInLibrary = item.isInLibrary;
      setDisabledLibraryIds((prev) => {
        const next = new Set(prev);
        if (wasInLibrary) {
          next.add(id);
        } else {
          next.delete(id);
        }
        try {
          localStorage.setItem('scoutraider_hub_disabled_ids', JSON.stringify(Array.from(next)));
        } catch {}
        return next;
      });
      if (wasInLibrary) {
        dispatch({
          type: 'ADD_NOTIFICATION',
          message: `« ${item.name} » retiré des enregistrés.`,
          notifType: 'info',
          actionLabel: 'Annuler',
          onAction: () => {
            setDisabledLibraryIds((prev) => {
              const next = new Set(prev);
              next.delete(id);
              try {
                localStorage.setItem('scoutraider_hub_disabled_ids', JSON.stringify(Array.from(next)));
              } catch {}
              return next;
            });
          },
        });
      }
    },
    [handleToggleLibrary, dispatch],
  );

  const openQuickTester = useCallback((id: string, name: string, sample?: string) => {
    const startText = sample?.trim() || 'CAP AU NORD';
    setPreviewTestModule({ id, name });
    setTestInput(startText);
  }, []);

  // ── 1. Map Layers (no fake SVG drawings — clean card, image only if valid) ─
  const mapItems = useMemo<UnifiedResourceItem[]>(() => {
    const activeMapId = state.active_ign_layer || 'PLAN.IGN';
    return Object.entries(mapLayers).map(([id, data]) => {
      const provider = PROVIDERS[data.provider] || CUSTOM_PROVIDER;
      const hasKey =
        data.provider === 'IGN'
          ? !!state.ign_api_key
          : data.provider === 'Mapy.cz'
            ? !!state.mapy_api_key
            : true;
      const isActive = activeMapId === id;
      const isPrivate = data.needsKey && !hasKey;
      const inLib = !isPrivate && !disabledLibraryIds.has(id);

      return {
        id,
        name: data.label || id,
        category: 'maps',
        categoryLabel: data.category || 'Cartographie',
        subtitle: `${provider.name}${isPrivate ? ' · Clé requise' : ''}`,
        description: data.isCustom ? data.attribution : (provider.description || data.attribution),
        previewImage: data.preview || provider.preview || undefined,
        websiteUrl: provider.website,
        isActive,
        isBuiltIn: !data.isCustom,
        isInLibrary: inLib,
        needsKey: data.needsKey,
        hasKey,
        keyLabel: `Clé ${provider.name}`,
        detailLines: [
          { label: 'Fournisseur', value: provider.name },
          { label: 'Attribution', value: data.attribution },
          { label: 'Zoom max', value: String(data.maxZoom) },
        ],
        mapData: {
          providerName: provider.name,
          providerDesc: provider.description || '',
          url: data.url,
          attribution: data.attribution,
          maxZoom: data.maxZoom,
          category: data.category,
          mapCategories: getMapLayerCategories(id, data),
          isSatellite: data.isSatellite,
          needsKey: data.needsKey,
          hasKey,
        },
        onApply: () => {
          if (data.needsKey && !hasKey) {
            if (onPreferencesOpen) onPreferencesOpen();
            else setLocalPrefModalOpen(true);
            dispatch({
              type: 'ADD_NOTIFICATION',
              message: `Clé API ${data.provider} requise pour activer ${id}.`,
              notifType: 'info',
            });
            return;
          }
          dispatch({ type: 'SET_IGN_LAYER', layer: id });
          dispatch({
            type: 'ADD_NOTIFICATION',
            message: `Fond de carte activé : ${data.label || id}`,
            notifType: 'info',
          });
        },
        onEdit: () => {
          if (onPreferencesOpen) onPreferencesOpen();
          else setLocalPrefModalOpen(true);
        },
        ...(data.isCustom ? {
          onRemove: () => {
            const label = data.label || id;
            if (!removeCustomMapLayer(id)) return;
            if (activeMapId === id) {
              dispatch({ type: 'SET_IGN_LAYER', layer: 'PLAN.IGN' });
            }
            dispatch({
              type: 'ADD_NOTIFICATION',
              message: `Fond de carte supprimé : ${label}`,
              notifType: 'info',
            });
          },
        } : {}),
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.setData(
            'application/x-scoutraider-resource',
            JSON.stringify({ kind: 'maps', id, name: data.label || id }),
          );
          e.dataTransfer.setData('text/plain', id);
          e.dataTransfer.effectAllowed = 'copy';
        },
      };
    });
  }, [state.active_ign_layer, state.ign_api_key, state.mapy_api_key, disabledLibraryIds, mapLayers, dispatch, onPreferencesOpen]);

  const handleCustomMapAdded = useCallback(({ id, label }: { id: string; label: string }) => {
    dispatch({ type: 'SET_IGN_LAYER', layer: id });
    dispatch({
      type: 'ADD_NOTIFICATION',
      message: `Fond de carte ajouté : ${label}`,
      notifType: 'info',
    });
  }, [dispatch]);

  // ── 2. Codes & Énigmes (no generated cover .jpgs) ──────────────────────────
  const codeItems = useMemo<UnifiedResourceItem[]>(() => {
    const installedSet = new Set<string>(installedModuleIds);
    return IMPLEMENTED_MODULES.map((mod) => {
      const mId = mod.id;
      const profile = MODULE_HISTORY_CATALOG[mId];
      const custom = managedModuleOverrides.get(mId);
      const label = custom?.name || mod.label;
      return {
        id: mId,
        name: label,
        category: 'code',
        categoryLabel: 'Codes & énigmes',
        subtitle: profile?.era.split('·')[0].trim(),
        description: custom?.description || profile?.shortHistory || mod.shortDesc || 'Module de chiffrement ou d’énigme.',
        isActive: installedSet.has(mId),
        isBuiltIn: true,
        isInLibrary: !disabledLibraryIds.has(mId) && installedSet.has(mId),
        onApply: () => openQuickTester(mId, label, profile?.sampleClear),
        onEdit: ALL_MODULE_IDS.includes(mId as (typeof ALL_MODULE_IDS)[number])
          ? () => {
              setActiveEditingId(mId);
              setModuleEditorOpen(true);
            }
          : undefined,
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.setData('application/x-scoutraider-module', mId);
          e.dataTransfer.setData(
            'application/x-scoutraider-resource',
            JSON.stringify({
              kind: 'code',
              id: mId,
              name: label,
              sampleClear: profile?.sampleClear || 'SCOUT',
            }),
          );
          e.dataTransfer.setData('text/plain', label);
          e.dataTransfer.effectAllowed = 'copy';
        },
      };
    });
  }, [disabledLibraryIds, installedModuleIds, openQuickTester, managedModuleOverrides]);

  // ── 3. Routage & Traces (no fake SVG drawings) ─────────────────────────────
  const [activeRoutingEngine, setActiveRoutingEngine] = useState<string>(() => {
    return localStorage.getItem('scoutraider_active_routing_engine') || 'routing_brouter';
  });

  const routingItems = useMemo<UnifiedResourceItem[]>(() => {
    return [
      {
        id: 'routing_brouter',
        name: 'BRouter Randonnée',
        category: 'routing',
        categoryLabel: 'Routage pédestre',
        subtitle: 'Sentiers GR / PR · OpenStreetMap',
        description: 'Calcul d’itinéraires optimisé pour les sentiers GR et PR en évitant les axes routiers.',
        isActive: activeRoutingEngine === 'routing_brouter',
        isBuiltIn: true,
        isInLibrary: !disabledLibraryIds.has('routing_brouter'),
        detailLines: [{ label: 'Usage', value: 'Sentiers balisés et chemins ruraux' }],
        routingData: {
          network: 'OpenStreetMap (GR / PR)',
          mode: 'Calcul pédestre sur graphe',
          formats: ['GPX', 'GeoJSON', 'KML'],
          features: [
            'Évite les routes nationales et départementales passantes',
            'Priorise les sentiers balisés GR, GRP et PR',
            'Calcul du dénivelé positif et négatif intégré',
          ],
        },
        onApply: () => {
          setActiveRoutingEngine('routing_brouter');
          localStorage.setItem('scoutraider_active_routing_engine', 'routing_brouter');
          dispatch({ type: 'ADD_NOTIFICATION', message: 'Moteur BRouter sélectionné.', notifType: 'info' });
        },
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.setData(
            'application/x-scoutraider-resource',
            JSON.stringify({ kind: 'routing', id: 'routing_brouter', name: 'BRouter Randonnée' }),
          );
          e.dataTransfer.setData('text/plain', 'BRouter Randonnée');
          e.dataTransfer.effectAllowed = 'copy';
        },
      },
      {
        id: 'routing_valhalla_ign',
        name: 'Valhalla BD TOPO IGN',
        category: 'routing',
        categoryLabel: 'Géoplateforme IGN',
        subtitle: 'Réseau IGN France',
        description: 'Calcul d’itinéraires sur le réseau officiel des sentiers balisés IGN BD TOPO.',
        isActive: activeRoutingEngine === 'routing_valhalla_ign',
        isBuiltIn: true,
        isInLibrary: !disabledLibraryIds.has('routing_valhalla_ign'),
        detailLines: [{ label: 'Réseau', value: 'IGN BD TOPO officiel' }],
        routingData: {
          network: 'BD TOPO IGN France',
          mode: 'Routage officiel IGN',
          formats: ['GPX', 'GeoJSON'],
          features: [
            'Couverture forestière et rurale haute précision en France',
            'Chemins forestiers ONF et servitudes pédestres',
            'Isochrones et profils altimétriques RGE ALTI',
          ],
        },
        onApply: () => {
          setActiveRoutingEngine('routing_valhalla_ign');
          localStorage.setItem('scoutraider_active_routing_engine', 'routing_valhalla_ign');
          dispatch({ type: 'ADD_NOTIFICATION', message: 'Moteur Valhalla IGN sélectionné.', notifType: 'info' });
        },
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.setData(
            'application/x-scoutraider-resource',
            JSON.stringify({ kind: 'routing', id: 'routing_valhalla_ign', name: 'Valhalla BD TOPO IGN' }),
          );
          e.dataTransfer.setData('text/plain', 'Valhalla BD TOPO IGN');
          e.dataTransfer.effectAllowed = 'copy';
        },
      },
      {
        id: 'routing_direct',
        name: 'Azimut direct',
        category: 'routing',
        categoryLabel: 'Hors-piste & boussole',
        subtitle: 'Hors-ligne · Vol d’oiseau',
        description: 'Tracés directs à vol d’oiseau pour progression à la boussole hors sentiers.',
        isActive: activeRoutingEngine === 'routing_direct',
        isBuiltIn: true,
        isInLibrary: !disabledLibraryIds.has('routing_direct'),
        detailLines: [{ label: 'Mode', value: 'Calcul géométrique hors-ligne' }],
        routingData: {
          network: 'Hors-sentiers (orthodromie / loxodromie)',
          mode: 'Calcul géométrique hors-ligne',
          formats: ['Azimut °', 'Gilwell', 'GPX'],
          features: [
            'Fonctionne sans connexion réseau sur le terrain',
            'Calcul automatique des caps aller et retour (azimuts)',
            'Compatible avec l’export en tableau de Gilwell',
          ],
        },
        onApply: () => {
          setActiveRoutingEngine('routing_direct');
          localStorage.setItem('scoutraider_active_routing_engine', 'routing_direct');
          dispatch({ type: 'ADD_NOTIFICATION', message: 'Mode azimut direct sélectionné.', notifType: 'info' });
        },
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.setData(
            'application/x-scoutraider-resource',
            JSON.stringify({ kind: 'routing', id: 'routing_direct', name: 'Azimut direct' }),
          );
          e.dataTransfer.setData('text/plain', 'Azimut direct');
          e.dataTransfer.effectAllowed = 'copy';
        },
      },
      {
        id: 'loader_gpx',
        name: 'Chargeur GPX',
        category: 'routing',
        categoryLabel: 'Import de traces',
        subtitle: 'GPX 1.0 / 1.1',
        description: 'Importateur de traces GPS GPX avec altitudes, chronos et waypoints.',
        isActive: false,
        isBuiltIn: true,
        isInLibrary: !disabledLibraryIds.has('loader_gpx'),
        routingData: {
          network: 'Import de fichier local',
          mode: 'Analyseur XML GPX',
          formats: ['GPX 1.0', 'GPX 1.1'],
          features: [
            'Extraction des traces (trk), routes (rte) et points de passage (wpt)',
            'Conservation des altitudes et horodatages GPS',
            'Conversion directe en étapes d’itinéraire',
          ],
        },
        onApply: () => {
          dispatch({ type: 'ADD_NOTIFICATION', message: 'Chargeur GPX prêt.', notifType: 'info' });
        },
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.setData(
            'application/x-scoutraider-resource',
            JSON.stringify({ kind: 'routing', id: 'loader_gpx', name: 'Chargeur GPX' }),
          );
          e.dataTransfer.setData('text/plain', 'Chargeur GPX');
          e.dataTransfer.effectAllowed = 'copy';
        },
      },
      {
        id: 'loader_geojson',
        name: 'Chargeur GeoJSON',
        category: 'routing',
        categoryLabel: 'Données vectorielles',
        subtitle: 'GeoJSON · KML',
        description: 'Importateur de tracés vectoriels GeoJSON et KML compatible QGIS et OSM.',
        isActive: false,
        isBuiltIn: true,
        isInLibrary: !disabledLibraryIds.has('loader_geojson'),
        routingData: {
          network: 'Import SIG vectoriel',
          mode: 'Analyseur GeoJSON / KML',
          formats: ['GeoJSON', 'KML', 'KMZ'],
          features: [
            'Prise en charge des LineString, MultiLineString et Point',
            'Compatible avec les exports QGIS, uMap et Google Earth',
            'Extraction automatique des propriétés et libellés d’étapes',
          ],
        },
        onApply: () => {
          dispatch({ type: 'ADD_NOTIFICATION', message: 'Chargeur GeoJSON prêt.', notifType: 'info' });
        },
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.setData(
            'application/x-scoutraider-resource',
            JSON.stringify({ kind: 'routing', id: 'loader_geojson', name: 'Chargeur GeoJSON' }),
          );
          e.dataTransfer.setData('text/plain', 'Chargeur GeoJSON');
          e.dataTransfer.effectAllowed = 'copy';
        },
      },
    ];
  }, [activeRoutingEngine, disabledLibraryIds, dispatch]);

  // ── 4. Trames de raid (no fake banners — show real stages & constraints) ───
  const orchestrationItems = useMemo<UnifiedResourceItem[]>(() => {
    const rawPresets = presetsManager.getAllPresets();
    return rawPresets.map((p) => {
      const isActive = state.active_preset_id === p.id;
      const horsPiste = Boolean(p.polygonalisation?.hors_piste);
      const specs = [
        p.stagesCount ? `${p.stagesCount} étapes` : null,
        p.maxDistanceKm ? `${p.maxDistanceKm} km` : null,
        horsPiste ? 'Hors-piste' : 'Sentiers',
      ]
        .filter(Boolean)
        .join(' · ');

      return {
        id: p.id,
        name: p.name,
        category: 'orchestration',
        categoryLabel: p.isCustom ? 'Trame personnalisée' : 'Trame officielle',
        subtitle: specs,
        description: p.constraints?.length
          ? p.constraints.join(' · ')
          : 'Paramètres de progression et d’alternance des étapes.',
        isActive,
        isBuiltIn: !p.isCustom,
        isInLibrary: !disabledLibraryIds.has(p.id),
        detailLines: [
          { label: 'Profil', value: specs },
          ...(p.constraints?.length ? [{ label: 'Règles', value: p.constraints.join(' · ') }] : []),
        ],
        presetData: p,
        onApply: () => {
          dispatch({ type: 'SET_PRESET', presetId: p.id });
          dispatch({ type: 'ADD_NOTIFICATION', message: `Trame appliquée : ${p.name}`, notifType: 'info' });
        },
        onEdit: () => {
          setActiveEditingId(p.id);
          setPresetEditorOpen(true);
        },
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.setData(
            'application/x-scoutraider-resource',
            JSON.stringify({ kind: 'orchestration', id: p.id, name: p.name }),
          );
          e.dataTransfer.setData('text/plain', p.name);
          e.dataTransfer.effectAllowed = 'copy';
        },
      };
    });
  }, [state.active_preset_id, disabledLibraryIds, dispatch, staticConfigReady]);

  // ── 5. Thèmes narratifs (exposes all intros, Vigenère key, accent) ─────────
  const themeItems = useMemo<UnifiedResourceItem[]>(() => {
    const ids = themeManager.getThemeIds();
    return ids.map((id) => {
      const data: ThemeData = themeManager.getTheme(id);
      const isActive = state.theme_id === id;
      const introSample = data.intros?.[0] ? `« ${data.intros[0]} »` : 'Habillage narratif complet.';

      return {
        id,
        name: id,
        category: 'theme',
        categoryLabel: 'Thème narratif',
        subtitle: data.vigenere_key ? `Clé Vigenère : ${data.vigenere_key}` : undefined,
        description: introSample,
        previewImage: resolveThemePreviewUrl(data.preview_image),
        isActive,
        isBuiltIn: true,
        isInLibrary: !disabledLibraryIds.has(id),
        detailLines: [
          ...(data.vigenere_key ? [{ label: 'Clé Vigenère', value: data.vigenere_key }] : []),
          { label: 'Amorce narrative', value: introSample },
        ],
        themeData: data,
        onApply: () => {
          dispatch({ type: 'SET_THEME', themeId: id });
          dispatch({ type: 'ADD_NOTIFICATION', message: `Thème activé : ${id}`, notifType: 'info' });
        },
        onEdit: () => {
          setActiveEditingId(id);
          setThemeEditorOpen(true);
        },
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.setData(
            'application/x-scoutraider-resource',
            JSON.stringify({ kind: 'theme', id, name: id }),
          );
          e.dataTransfer.setData('text/plain', id);
          e.dataTransfer.effectAllowed = 'copy';
        },
      };
    });
  }, [state.theme_id, disabledLibraryIds, dispatch, staticConfigReady]);

  // ── 6. Cloud Items ─────────────────────────────────────────────────────────
  const cloudItems = useMemo<UnifiedResourceItem[]>(() => {
    return cloudModules.map((mod) => {
      const category: 'code' | 'orchestration' | 'theme' =
        mod.category === 'orchestration'
          ? 'orchestration'
          : mod.category === 'theme'
            ? 'theme'
            : 'code';
      const inLib = isInLibrary(mod.id);

      return {
        id: mod.id,
        name: mod.name,
        category,
        categoryLabel: 'Communauté',
        subtitle: mod.author_username ? `@${mod.author_username}` : undefined,
        description: mod.description || 'Ressource partagée sur la Marketplace.',
        previewImage: mod.preview_image || undefined,
        isActive: false,
        isBuiltIn: false,
        isInLibrary: inLib,
        author: mod.author_username,
        version: mod.version,
        rawModule: mod,
        onApply: () => {
          handleToggleLibrary(mod);
        },
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.setData(
            'application/x-scoutraider-resource',
            JSON.stringify({ kind: category, id: mod.id, name: mod.name, cloud: true }),
          );
          e.dataTransfer.setData('text/plain', mod.name);
          e.dataTransfer.effectAllowed = 'copy';
        },
      };
    });
  }, [cloudModules, isInLibrary, handleToggleLibrary, dispatch]);

  const allItems = useMemo<UnifiedResourceItem[]>(
    () => [...mapItems, ...routingItems, ...codeItems, ...orchestrationItems, ...themeItems, ...cloudItems],
    [mapItems, routingItems, codeItems, orchestrationItems, themeItems, cloudItems],
  );

  const filteredItems = useMemo(() => {
    const isMapsTab = activeCategory === 'maps' || lockedCategory === 'maps';
    const list = allItems.filter((item) => {
      if (savedOnly && !item.isInLibrary && !item.isActive) return false;
      if (activeCategory !== 'all' && item.category !== activeCategory) {
        return false;
      }
      if (isMapsTab && mapCategoryFilter !== 'all' && item.category === 'maps') {
        if (!item.mapData?.mapCategories?.includes(mapCategoryFilter)) {
          return false;
        }
      }

      if (searchQuery.trim()) {
        const q = normalizeSearch(searchQuery.trim());
        if (
          !normalizeSearch(item.name).includes(q) &&
          !normalizeSearch(item.description).includes(q) &&
          !(item.subtitle ? normalizeSearch(item.subtitle).includes(q) : false) &&
          !normalizeSearch(item.categoryLabel).includes(q) &&
          !normalizeSearch(item.id).includes(q)
        ) {
          return false;
        }
      }
      return true;
    });

    if (sortMode === 'alpha') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    }

    if (sortMode === 'date_asc' || sortMode === 'date_desc') {
      const getItemYear = (item: UnifiedResourceItem): number | null => {
        if (item.category === 'code' && item.isBuiltIn) {
          return getModuleChronologyYear(item.id as ImplementedModuleId);
        }
        return parseEraToYear(item.subtitle ?? item.description);
      };
      return [...list].sort((a, b) => {
        const yA = getItemYear(a);
        const yB = getItemYear(b);
        if (yA !== null && yB === null) return -1;
        if (yA === null && yB !== null) return 1;
        if (yA !== null && yB !== null && yA !== yB) {
          return sortMode === 'date_asc' ? yA - yB : yB - yA;
        }
        return a.name.localeCompare(b.name, 'fr');
      });
    }

    if (isMapsTab && mapCategoryFilter === 'hiking') {
      return [...list].sort((a, b) => {
        const idxA = MAP_HIKING_PRIORITY.indexOf(a.id);
        const idxB = MAP_HIKING_PRIORITY.indexOf(b.id);
        const rankA = idxA === -1 ? Number.MAX_SAFE_INTEGER : idxA;
        const rankB = idxB === -1 ? Number.MAX_SAFE_INTEGER : idxB;
        if (rankA !== rankB) return rankA - rankB;
        return a.name.localeCompare(b.name, 'fr');
      });
    }

    return list;
  }, [allItems, activeCategory, lockedCategory, mapCategoryFilter, savedOnly, searchQuery, sortMode]);

  const {
    visibleCount: visibleItemsCount,
    hasMore: hasMoreItems,
    sentinelRef: itemsSentinelRef,
  } = useProgressiveBatch(
    filteredItems.length,
    `${activeCategory}|${mapCategoryFilter}|${savedOnly}|${searchQuery}|${sortMode}`,
    24,
  );

  const visibleFilteredItems = useMemo(
    () => filteredItems.slice(0, visibleItemsCount),
    [filteredItems, visibleItemsCount],
  );

  const selectedResourceItem = useMemo(() => {
    if (!selectedResourceKey) return null;
    return allItems.find((it) => `${it.category}:${it.id}` === selectedResourceKey) ?? null;
  }, [allItems, selectedResourceKey]);

  const selectedCodeModule = useMemo(() => {
    if (!selectedCodeId) return null;
    return IMPLEMENTED_MODULES.find((m) => m.id === selectedCodeId) ?? null;
  }, [selectedCodeId]);

  const installedModuleSet = useMemo(
    () => new Set<string>(installedModuleIds),
    [installedModuleIds],
  );

  const implementedModuleMap = useMemo(() => {
    const map = new Map(IMPLEMENTED_MODULES.map((m) => [m.id, m]));
    for (const [id, custom] of managedModuleOverrides) {
      const base = map.get(id);
      if (!base) continue;
      const manifest = (custom.manifest || {}) as Record<string, any>;
      const renderType: typeof base.renderType = ['text', 'grid', 'svg', 'map'].includes(manifest.render_type)
        ? manifest.render_type
        : base.renderType;
      map.set(id, {
        ...base,
        label: custom.name || base.label,
        shortDesc: custom.description || base.shortDesc,
        accentColor: custom.color || base.accentColor,
        renderType,
        ...(typeof manifest.fontClass === 'string' ? { fontClass: manifest.fontClass } : {}),
        ...(typeof manifest.hasCustomFont === 'boolean' ? { hasCustomFont: manifest.hasCustomFont } : {}),
      });
    }
    return map;
  }, [managedModuleOverrides]);

  const categories = useMemo(
    () => [
      {
        id: 'all' as UnifiedCategory,
        label: 'Tout',
        tooltip: 'Toutes les ressources de la Marketplace',
        icon: <LayoutGrid size={14} aria-hidden="true" />,
      },
      {
        id: 'code' as UnifiedCategory,
        label: 'Codes',
        tooltip: 'Codes, chiffrements et énigmes',
        icon: <Lock size={14} aria-hidden="true" />,
      },
      {
        id: 'maps' as UnifiedCategory,
        label: 'Cartes',
        tooltip: 'Fonds de carte et couches IGN / OSM',
        icon: <MapIcon size={14} aria-hidden="true" />,
      },
      {
        id: 'routing' as UnifiedCategory,
        label: 'Routage',
        tooltip: 'Moteurs de tracé et chargeurs GPX / GeoJSON',
        icon: <Route size={14} aria-hidden="true" />,
      },
      {
        id: 'orchestration' as UnifiedCategory,
        label: 'Trames',
        tooltip: 'Trames de raid et profils d’étapes',
        icon: <Trophy size={14} aria-hidden="true" />,
      },
      {
        id: 'theme' as UnifiedCategory,
        label: 'Thèmes',
        tooltip: 'Thèmes narratifs et amorces d’écriture',
        icon: <Drama size={14} aria-hidden="true" />,
      },
    ],
    [],
  );

  const isDetailOpen = Boolean(selectedResourceItem || selectedCodeModule);
  const showCipherStudio = activeCategory === 'code' && !isDetailOpen;
  const showMapCategoriesBar = (activeCategory === 'maps' || lockedCategory === 'maps') && !isDetailOpen;
  const hasHubTopBar = !isDetailOpen;
  const hasProximityFilter = showCipherStudio && Boolean(proximityRefId);
  const activeFilterCount =
    (hasProximityFilter ? 1 : 0) +
    (!hasProximityFilter && sortMode !== 'default' ? 1 : 0);
  const usePopoverFilterPanel = isDockedDisposition || isNarrowViewport;

  useEffect(() => {
    if (!filtersOpen || !usePopoverFilterPanel) return;

    const updatePos = () => {
      const btn = filterBtnRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const popW = 264;
      const clampedLeft = Math.max(8, Math.min(rect.right - popW, window.innerWidth - popW - 8));
      setFilterPopoverPos({
        top: rect.bottom + 8,
        left: clampedLeft,
      });
    };

    updatePos();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setFiltersOpen(false);
        filterBtnRef.current?.focus();
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        filterPopoverRef.current?.contains(target) ||
        filterBtnRef.current?.contains(target)
      ) {
        return;
      }
      setFiltersOpen(false);
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('mousedown', onPointerDown, true);
    window.addEventListener('resize', updatePos);
    window.addEventListener('scroll', updatePos, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('mousedown', onPointerDown, true);
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', updatePos, true);
    };
  }, [filtersOpen, usePopoverFilterPanel]);

  const sortedProximityModules = useMemo(
    () => [...IMPLEMENTED_MODULES].sort((a, b) => a.label.localeCompare(b.label, 'fr')),
    [],
  );

  const clearAllFilters = useCallback(() => {
    updateNav({ proximityRefId: '' });
    setSortMode('default');
  }, [updateNav]);

  const renderFilterTriggerButton = () => (
    <button
      ref={filterBtnRef}
      type="button"
      className="sr-mkt-filter-btn"
      onClick={() => setFiltersOpen((prev) => !prev)}
      aria-expanded={filtersOpen}
      aria-label={
        activeFilterCount > 0
          ? `Filtres et tri (${activeFilterCount} actif${activeFilterCount > 1 ? 's' : ''})`
          : 'Filtres et tri'
      }
      title={
        activeFilterCount > 0
          ? `Filtres et tri (${activeFilterCount} actif${activeFilterCount > 1 ? 's' : ''})`
          : 'Filtres et tri'
      }
      style={{
        position: 'relative',
        width: '22px',
        height: '22px',
        borderRadius: '6px',
        border: 'none',
        background: 'transparent',
        color: filtersOpen || activeFilterCount > 0 ? 'var(--text-primary)' : 'var(--text-dim)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        flexShrink: 0,
        transition: 'color 140ms ease',
      }}
    >
      <Filter
        size={13}
        fill={filtersOpen || activeFilterCount > 0 ? 'currentColor' : 'none'}
        aria-hidden="true"
      />
      {activeFilterCount > 0 && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '-6px',
            right: '-7px',
            minWidth: '15px',
            height: '15px',
            padding: '0 4px',
            borderRadius: '999px',
            background: 'var(--neutral-active-bg)',
            color: 'var(--neutral-active-text)',
            fontSize: '9.5px',
            fontWeight: 700,
            lineHeight: 1,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 0 1.5px var(--bg-panel)',
            pointerEvents: 'none',
          }}
        >
          {activeFilterCount}
        </span>
      )}
    </button>
  );

  const savedCount = useMemo(() => {
    if (activeCategory === 'code') {
      return installedModuleIds.length;
    }
    return allItems.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      return item.isInLibrary || item.isActive;
    }).length;
  }, [allItems, activeCategory, installedModuleIds.length]);

  const renderSavedOnlyButton = () => (
    <button
      type="button"
      onClick={toggleSavedOnly}
      aria-pressed={savedOnly}
      aria-label={`Enregistrés (${savedCount})`}
      title={
        savedOnly
          ? `Enregistrés (${savedCount}) — Afficher toutes les ressources`
          : `Enregistrés (${savedCount}) — Filtrer les éléments enregistrés`
      }
      className="sr-mkt-saved-toggle"
    >
      <Bookmark
        size={13}
        fill={savedOnly ? 'currentColor' : 'none'}
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      />
      <span>{savedCount}</span>
    </button>
  );

  const renderFamiliesBar = () => (
    <div
      style={{
        background: 'var(--bg-dark)',
        borderBottom: '1px solid var(--border-subtle)',
        padding: compactMode
          ? '7px 10px'
          : isDockedDisposition
            ? '7px 12px'
            : '7px clamp(16px, 3vw, 28px)',
        flexShrink: 0,
      }}
    >
      <FamiliesOverflowBar
        families={COMPANION_FAMILIES}
        activeFamily={familyFilter}
        onSelectFamily={setFamilyFilter}
        tabClassName="sr-mkt-tab sr-mkt-subtab"
        tabHeight={30}
        gap={4}
        maxWidth={compactMode || isDockedDisposition ? undefined : 1360}
      />
    </div>
  );

  const renderMapCategoriesBar = () => (
    <div
      style={{
        background: 'var(--bg-dark)',
        borderBottom: '1px solid var(--border-subtle)',
        padding: compactMode
          ? '7px 10px'
          : isDockedDisposition
            ? '7px 12px'
            : '7px clamp(16px, 3vw, 28px)',
        flexShrink: 0,
      }}
    >
      <FamiliesOverflowBar<MapCategoryId>
        families={MAP_CATEGORIES}
        activeFamily={mapCategoryFilter}
        onSelectFamily={setMapCategoryFilter}
        tabClassName="sr-mkt-tab sr-mkt-subtab"
        tabHeight={30}
        gap={4}
        maxWidth={compactMode || isDockedDisposition ? undefined : 1360}
      />
    </div>
  );

  const overviewSections: Array<{ id: UnifiedCategory; title: string }> = [
    { id: 'code', title: 'Codes & Énigmes' },
    { id: 'maps', title: 'Fonds de carte' },
    { id: 'routing', title: 'Routage & Traces' },
    { id: 'orchestration', title: 'Trames de raid' },
    { id: 'theme', title: 'Thèmes narratifs' },
  ];

  const renderUniformItemCard = (item: UnifiedResourceItem) => {
    if (item.category === 'code' && item.isBuiltIn) {
      const mod = implementedModuleMap.get(item.id as ImplementedModuleId);
      if (mod) {
        return (
          <CipherModuleCard
            key={`${item.category}-${item.id}`}
            mod={mod}
            isInstalled={installedModuleSet.has(mod.id)}
            isDark={isDark}
            showEraSubtitle={sortMode === 'date_asc' || sortMode === 'date_desc'}
            onOpen={() => openCodeDetail(mod.id)}
            onToggleInstall={() => handleToggleInstallModule(mod.id)}
            onInsert={(sample) => handleInsertToolFromMarketplace(mod.id, sample)}
          />
        );
      }
    }

    return (
      <ResourceGridCard
        key={`${item.category}-${item.id}`}
        item={item}
        onSelect={() => openResourceDetail(item)}
        onToggleLibrary={() => handleToggleLocalLibrary(item)}
      />
    );
  };

  return (
    <div className="sr-mkt-shell">
      {/* ── STANDARDIZED TOP HEADER BAR (Docked Sidebar/Panel vs Modal/Page) ── */}
      {hasHubTopBar && isDockedDisposition && (
        <div
          className="sr-mkt-docked-head"
          data-disposition={effectiveDisposition}
          style={{
            padding: effectiveDisposition === 'embedded' ? '6px 14px 8px' : '12px',
            borderBottom: effectiveDisposition === 'embedded' ? 'none' : '1px solid var(--border-subtle)',
            background: effectiveDisposition === 'embedded' ? 'transparent' : 'var(--bg-dark)',
            flexShrink: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: effectiveDisposition === 'embedded' ? '8px' : '8px',
          }}
        >
          {/* Titre en contenu pour la vue intégrée à l'éditeur (sans barre d'en-tête). */}
          {effectiveDisposition === 'embedded' && (
            <div className="sr-mkt-embedded-title">
              <MarketplaceLogoIcon size={18} />
              <span>Marketplace</span>
            </div>
          )}

          {/* Docked Row 1: Title + Maximize / Close aligned top-right */}
          {effectiveDisposition !== 'embedded' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            {headerLeftSlot ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                {headerLeftSlot}
              </div>
            ) : (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                <MarketplaceLogoIcon size={18} />
                <span
                  style={{
                    fontSize: '13.5px',
                    fontWeight: 650,
                    lineHeight: 1,
                    color: 'var(--text-primary)',
                    whiteSpace: 'nowrap',
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                >
                  {dockedDefaultTitle}
                </span>
              </div>
            )}

            {(onExpandFullscreen || onCloseModal) && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                {onExpandFullscreen && (
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={onExpandFullscreen}
                    title="Agrandir"
                    aria-label="Agrandir la Marketplace"
                    style={{
                      height: '30px',
                      width: '30px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-surface)',
                    }}
                  >
                    <Maximize2 size={14} aria-hidden="true" />
                  </button>
                )}

                {onCloseModal && (
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={onCloseModal}
                    title="Fermer (Échap)"
                    aria-label="Fermer le panneau"
                    style={{
                      height: '30px',
                      width: '30px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-surface)',
                    }}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>
          )}

          {/* Docked Row 2: Category tabs on left + Enregistrés checkbox on right */}
          {!lockedCategory && (
            <div
              ref={dockedTabsWrapRef}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: dockedIconOnlyTabs ? '8px' : '12px',
                minWidth: 0,
              }}
            >
              <ScrollFadeRow
                role="tablist"
                aria-label="Catégories de la Marketplace"
                style={{ flex: '1 1 0%', minWidth: 0 }}
              >
                {categories.map((cat) => {
                  const isActive = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={cat.label}
                      title={!dockedIconOnlyTabs ? cat.tooltip : undefined}
                      onMouseEnter={(e) => {
                        if (dockedIconOnlyTabs) {
                          setDockedTabTooltip({
                            label: cat.label,
                            description: cat.tooltip,
                            rect: e.currentTarget.getBoundingClientRect(),
                          });
                        }
                      }}
                      onMouseLeave={() => setDockedTabTooltip(null)}
                      onFocus={(e) => {
                        if (dockedIconOnlyTabs) {
                          setDockedTabTooltip({
                            label: cat.label,
                            description: cat.tooltip,
                            rect: e.currentTarget.getBoundingClientRect(),
                          });
                        }
                      }}
                      onBlur={() => setDockedTabTooltip(null)}
                      onClick={() => handleCategoryChange(cat.id)}
                      className="sr-mkt-tab"
                      style={
                        dockedIconOnlyTabs
                          ? isActive
                            ? {
                                flex: '0 0 auto',
                                padding: '0 9px',
                              }
                            : {
                                flex: '1 1 0%',
                                minWidth: '28px',
                                padding: '0 4px',
                                justifyContent: 'center',
                              }
                          : undefined
                      }
                    >
                      {cat.icon}
                      {(!dockedIconOnlyTabs || isActive) && <span>{cat.label}</span>}
                    </button>
                  );
                })}
              </ScrollFadeRow>

              {dockedTabTooltip &&
                dockedIconOnlyTabs &&
                typeof document !== 'undefined' &&
                createPortal(
                  <div
                    role="tooltip"
                    style={{
                      position: 'fixed',
                      top: `${Math.min(window.innerHeight - 44, dockedTabTooltip.rect.bottom + 6)}px`,
                      left: `${Math.max(
                        8,
                        Math.min(dockedTabTooltip.rect.left, window.innerWidth - 230),
                      )}px`,
                      maxWidth: '220px',
                      padding: '5px 8px',
                      borderRadius: '6px',
                      background: 'var(--tooltip-bg)',
                      border: '1px solid var(--tooltip-border)',
                      color: 'var(--tooltip-text)',
                      fontSize: '11px',
                      lineHeight: 1.35,
                      boxShadow: 'var(--shadow-md)',
                      pointerEvents: 'none',
                      zIndex: 10000010,
                    }}
                  >
                    <div style={{ fontWeight: 600 }}>{dockedTabTooltip.label}</div>
                    <div style={{ opacity: 0.78, fontSize: '10.5px' }}>{dockedTabTooltip.description}</div>
                  </div>,
                  document.body,
                )}

              <div style={{ flexShrink: 0 }}>
                {renderSavedOnlyButton()}
              </div>
            </div>
          )}

          {/* Docked Row 3: Search bar (+ Enregistrés checkbox on right when single-category panel has no Row 2) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'nowrap',
            }}
          >

            <div
              className="sr-mkt-search"
              style={{
                flex: '1 1 0%',
                minWidth: 0,
                paddingRight: '5px',
              }}
            >
              <Search size={14} color="var(--text-dim)" aria-hidden="true" style={{ flexShrink: 0 }} />
              <input
                type="text"
                aria-label="Rechercher dans la marketplace"
                value={searchQuery}
                onChange={(e) => updateNav({ searchQuery: e.target.value })}
                placeholder={
                  lockedCategory === 'maps'
                    ? 'Rechercher un fond de carte…'
                    : lockedCategory === 'theme'
                      ? 'Rechercher un thème…'
                      : lockedCategory === 'orchestration'
                        ? 'Rechercher une trame…'
                        : 'Rechercher…'
                }
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Effacer la recherche"
                  onClick={() => updateNav({ searchQuery: '' })}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-dim)',
                    cursor: 'pointer',
                    padding: '2px',
                    display: 'flex',
                    alignItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}

              {renderFilterTriggerButton()}
            </div>

            {lockedCategory && renderSavedOnlyButton()}
          </div>
        </div>
      )}

      {hasHubTopBar && !isDockedDisposition && (
        <div
          className="sr-mkt-header-bar"
          data-disposition={effectiveDisposition}
          style={{
            height: '52px',
            padding: '0 clamp(16px, 3vw, 28px)',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'var(--bg-dark)',
            display: 'flex',
            alignItems: 'center',
            flexShrink: 0,
            ...(effectiveDisposition === 'page' ? { WebkitAppRegion: 'drag' } : {}),
          } as React.CSSProperties}
        >
          <div className="sr-mkt-header-row" style={{ maxWidth: '1360px', margin: '0 auto', height: '100%' }}>
            {headerLeftSlot}

            {effectiveDisposition === 'modal' && modalTitle && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  fontSize: '13.5px',
                  fontWeight: 650,
                  color: 'var(--text-primary)',
                  paddingRight: '10px',
                  borderRight: '1px solid var(--border-subtle)',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                {modalTitle}
              </div>
            )}

            {!lockedCategory && (
              <div className="sr-mkt-header-tabs" role="navigation" aria-label="Filtres et catégories de la Marketplace" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
                <CategoryOverflowBar
                  categories={categories}
                  activeCategory={activeCategory}
                  onSelectCategory={handleCategoryChange}
                  trailingSlot={renderSavedOnlyButton()}
                />
              </div>
            )}

            {/* Centered Search Bar in remaining space between tabs and theme/account/close */}
            <div className="sr-mkt-header-search" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
              <div
                className="sr-mkt-search"
                style={{
                  paddingRight: '5px',
                }}
              >
                <Search size={14} color="var(--text-dim)" aria-hidden="true" style={{ flexShrink: 0 }} />
                <input
                  type="text"
                  aria-label="Rechercher dans la marketplace"
                  value={searchQuery}
                  onChange={(e) => updateNav({ searchQuery: e.target.value })}
                  placeholder={
                    lockedCategory === 'maps'
                      ? 'Rechercher un fond de carte…'
                      : lockedCategory === 'theme'
                        ? 'Rechercher un thème…'
                        : lockedCategory === 'orchestration'
                          ? 'Rechercher une trame…'
                          : 'Rechercher…'
                  }
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Effacer la recherche"
                    onClick={() => updateNav({ searchQuery: '' })}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-dim)',
                      cursor: 'pointer',
                      padding: '2px',
                      display: 'flex',
                      alignItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}

                {renderFilterTriggerButton()}
              </div>
            </div>

            {/* Right-aligned controls: Theme toggle, Connexion CTA, Expand/Close */}
            {(headerRightSlot || onExpandFullscreen || onCloseModal) && (
              <div
                className="sr-mkt-header-actions"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  flexShrink: 0,
                  justifyContent: 'flex-end',
                  flexWrap: 'nowrap',
                  WebkitAppRegion: 'no-drag',
                } as React.CSSProperties}
              >
                {headerRightSlot}

                {onExpandFullscreen && (
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={onExpandFullscreen}
                    title="Agrandir"
                    aria-label="Agrandir la Marketplace"
                    style={{
                      height: '30px',
                      width: '30px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-surface)',
                    }}
                  >
                    <Maximize2 size={14} aria-hidden="true" />
                  </button>
                )}

                {onCloseModal && (
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={onCloseModal}
                    title="Fermer (Échap)"
                    aria-label="Fermer la fenêtre"
                    style={{
                      height: '30px',
                      width: '30px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-surface)',
                    }}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── FILTER PANEL (Inline on wide viewports, Popover in narrow docked/mobile panels) ── */}
      {!isDetailOpen && filtersOpen && !usePopoverFilterPanel && (
        <div
          style={{
            padding: '8px clamp(16px, 3vw, 28px)',
            background: 'var(--bg-dark)',
            borderBottom: '1px solid var(--border-subtle)',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              maxWidth: '1360px',
              width: '100%',
              margin: '0 auto',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '10px',
            }}
          >
            {showCipherStudio && (
              <label
                title="Classe les codes par ressemblance avec le code de référence"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '11.5px',
                  color: 'var(--text-dim)',
                }}
              >
                <span style={{ whiteSpace: 'nowrap' }}>Proche de</span>
                <select
                  value={proximityRefId}
                  onChange={(e) => {
                    const val = e.target.value as ImplementedModuleId | '';
                    updateNav({ proximityRefId: val });
                    if (val) {
                      setSortMode('affinity');
                      setFamilyFilter('all');
                    } else if (sortMode === 'affinity') {
                      setSortMode('default');
                    }
                  }}
                  className="sr-input"
                  style={{ fontSize: '11.5px', padding: '3px 8px', height: '30px', maxWidth: '180px' }}
                >
                  <option value="">Désactivé</option>
                  {sortedProximityModules.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {(!showCipherStudio || !proximityRefId) && (
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '11.5px',
                  color: 'var(--text-dim)',
                }}
              >
                <span style={{ whiteSpace: 'nowrap' }}>Tri</span>
                <select
                  value={sortMode === 'affinity' ? 'default' : sortMode}
                  onChange={(e) => setSortMode(e.target.value as MarketplaceSortMode)}
                  className="sr-input"
                  style={{ fontSize: '11.5px', padding: '3px 8px', height: '30px' }}
                >
                  <option value="default">Par défaut</option>
                  <option value="alpha">Alphabétique A–Z</option>
                  <option value="date_asc">Date (ancien → récent)</option>
                  <option value="date_desc">Date (récent → ancien)</option>
                </select>
              </label>
            )}

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: '0 4px',
                  height: '30px',
                  fontSize: '11.5px',
                  fontWeight: 500,
                  color: 'var(--text-dim)',
                  textDecoration: 'underline',
                  textUnderlineOffset: '3px',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                Tout effacer
              </button>
            )}
          </div>
        </div>
      )}

      {!isDetailOpen &&
        filtersOpen &&
        usePopoverFilterPanel &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={filterPopoverRef}
            role="dialog"
            aria-label="Filtres et tri"
            style={{
              position: 'fixed',
              top: `${filterPopoverPos.top}px`,
              left: `${filterPopoverPos.left}px`,
              width: '264px',
              zIndex: 9999,
              background: 'var(--bg-elevated, var(--bg-panel))',
              border: '1px solid var(--border-strong)',
              borderRadius: '10px',
              padding: '12px',
              boxShadow: 'var(--shadow-lg, 0 12px 32px rgba(0,0,0,0.22))',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
                Tri & ressemblance
              </span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    fontSize: '11.5px',
                    fontWeight: 500,
                    color: 'var(--text-dim)',
                    textDecoration: 'underline',
                    textUnderlineOffset: '3px',
                    cursor: 'pointer',
                  }}
                >
                  Tout effacer
                </button>
              )}
            </div>

            {showCipherStudio && (
              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span style={{ fontSize: '11.5px', color: 'var(--text-dim)' }}>
                  Proche de
                </span>
                <select
                  value={proximityRefId}
                  onChange={(e) => {
                    const val = e.target.value as ImplementedModuleId | '';
                    updateNav({ proximityRefId: val });
                    if (val) {
                      setSortMode('affinity');
                      setFamilyFilter('all');
                    } else if (sortMode === 'affinity') {
                      setSortMode('default');
                    }
                  }}
                  className="sr-input"
                  style={{ fontSize: '12px', padding: '3px 8px', height: '30px', width: '100%' }}
                >
                  <option value="">Désactivé</option>
                  {sortedProximityModules.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <span style={{ fontSize: '11px', color: 'var(--text-dim)', lineHeight: 1.35 }}>
                  Classe les codes par affinité avec un code choisi.
                </span>
              </label>
            )}

            {(!showCipherStudio || !proximityRefId) && (
              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span style={{ fontSize: '11.5px', color: 'var(--text-dim)' }}>
                  Tri
                </span>
                <select
                  value={sortMode === 'affinity' ? 'default' : sortMode}
                  onChange={(e) => setSortMode(e.target.value as MarketplaceSortMode)}
                  className="sr-input"
                  style={{ fontSize: '12px', padding: '3px 8px', height: '30px', width: '100%' }}
                >
                  <option value="default">Par défaut</option>
                  <option value="alpha">Alphabétique A–Z</option>
                  <option value="date_asc">Date (ancien → récent)</option>
                  <option value="date_desc">Date (récent → ancien)</option>
                </select>
              </label>
            )}
          </div>,
          document.body,
        )}

      {/* ── SECOND FIXED HEADER: FAMILLES / CATÉGORIES (Never scrolls vertically) ── */}
      {showCipherStudio && renderFamiliesBar()}
      {showMapCategoriesBar && renderMapCategoriesBar()}

      {/* ── DETAIL VIEWS (Own their top bar outside scroll area for exact corner alignment) ── */}
      {selectedCodeModule ? (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <CipherDetailView
            key={selectedCodeModule.id}
            mod={selectedCodeModule}
            isInstalled={installedModuleSet.has(selectedCodeModule.id)}
            installedIds={installedModuleSet}
            isDark={isDark}
            compact={compactMode}
            onClose={closeDetailView}
            onToggleInstall={() => handleToggleInstallModule(selectedCodeModule.id)}
            onToggleInstallModuleById={handleToggleInstallModule}
            onInsertIntoEditor={(sample) => handleInsertToolFromMarketplace(selectedCodeModule.id, sample)}
            onInsertRelatedModule={(relId, sample) => handleInsertToolFromMarketplace(relId, sample)}
            onSelectModule={(nextId) => openCodeDetail(nextId)}
            onExploreProximity={(refId) => {
              updateNav({
                activeCategory: 'code',
                selectedCodeId: null,
                selectedResourceKey: null,
                proximityRefId: refId,
              });
              if (!usePopoverFilterPanel) {
                setFiltersOpen(true);
              }
            }}
            onCloseModal={onCloseModal}
          />
        </div>
      ) : selectedResourceItem ? (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <ResourceDetailSheet
            item={selectedResourceItem}
            relatedItems={allItems
              .filter(
                (other) =>
                  other.category === selectedResourceItem.category &&
                  other.id !== selectedResourceItem.id,
              )
              .slice(0, 6)}
            onSelectRelated={(nextItem) => openResourceDetail(nextItem)}
            onToggleLibraryItem={handleToggleLocalLibrary}
            isCompact={compactMode}
            onClose={closeDetailView}
            onToggleLibrary={() => handleToggleLocalLibrary(selectedResourceItem)}
            onCloseModal={onCloseModal}
          />
        </div>
      ) : (
        /* ── MAIN SCROLLABLE GALLERY BODY ──────────────────────────────────── */
        <div
          ref={galleryRef}
          className="sr-mkt-scroll"
          style={{
            background: 'var(--bg-base)',
          }}
        >
          <div
            style={{
              padding: compactMode
                ? '12px'
                : 'clamp(16px, 2.2vw, 24px) clamp(16px, 3vw, 28px)',
            }}
          >
            <div
              style={{
                maxWidth: compactMode ? 'none' : '1360px',
                width: '100%',
                margin: '0 auto',
              }}
            >
              {showCipherStudio ? (
                <CipherMarketplaceView
                  installedModuleIds={installedModuleIds}
                  onToggleInstallModule={handleToggleInstallModule}
                  onInstallAllModules={handleInstallAllModules}
                  onSendToEditor={handleSendToEditorFromMarketplace}
                  onInsertToolIntoEditor={handleInsertToolFromMarketplace}
                  embeddedHeader={true}
                  hideEmbeddedControls={true}
                  compact={compactMode}
                  scrollContainerRef={galleryRef}
                  selectedModuleId={selectedCodeId}
                  onOpenModuleDetail={openCodeDetail}
                  onCloseModuleDetail={closeDetailView}
                  externalReferenceModuleId={proximityRefId}
                  onExternalReferenceChange={(refId) => updateNav({ proximityRefId: refId })}
                  externalSearchQuery={searchQuery}
                  onExternalSearchChange={(q) => updateNav({ searchQuery: q })}
                  externalFamilyFilter={familyFilter}
                  onExternalFamilyChange={setFamilyFilter}
                  externalSortMode={sortMode}
                  onExternalSortModeChange={setSortMode}
                  externalInstalledOnly={savedOnly}
                  onCloseModal={onCloseModal}
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: compactMode ? '16px' : '22px' }}>
                  {(activeCategory === 'maps' || lockedCategory === 'maps') && (
                    <button
                      type="button"
                      onClick={() => setShowCustomMapModal(true)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '11px',
                        width: '100%',
                        padding: compactMode ? '12px' : '14px 16px',
                        borderRadius: '12px',
                        border: '1px dashed var(--border-strong)',
                        background: 'var(--bg-surface)',
                        color: 'var(--text-secondary)',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '8px',
                          background: 'var(--accent-transparent)',
                          color: 'var(--accent-hover)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Plus size={15} />
                      </span>
                      <span style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                        <span style={{ fontSize: '13px', fontWeight: 650, color: 'var(--text-primary)' }}>
                          Ajouter un fond de carte
                        </span>
                        <span style={{ fontSize: '11.5px', fontWeight: 500, color: 'var(--text-dim)' }}>
                          WMTS/XYZ ou WMS personnalisé (URL + nom du calque)
                        </span>
                      </span>
                    </button>
                  )}

                  {isLoadingCloud && filteredItems.length === 0 ? (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))',
                        gap: compactMode ? '12px' : '16px',
                      }}
                    >
                      {[0, 1, 2].map((idx) => (
                        <div
                          key={idx}
                          style={{
                            height: '240px',
                            borderRadius: '12px',
                            background: 'var(--bg-surface)',
                            border: '1px solid var(--border-subtle)',
                            opacity: 0.65,
                          }}
                        />
                      ))}
                    </div>
                  ) : filteredItems.length === 0 ? (
                    <div
                      className="sr-card"
                      style={{
                        padding: '40px 16px',
                        textAlign: 'center',
                        color: 'var(--text-secondary)',
                        fontSize: '13px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '10px',
                      }}
                    >
                      <span>
                        {searchQuery
                          ? `Aucun résultat pour « ${searchQuery} ».`
                          : savedOnly
                            ? 'Aucun élément enregistré dans cette catégorie.'
                            : 'Aucune ressource disponible.'}
                      </span>
                      {savedOnly && (
                        <button
                          type="button"
                          onClick={toggleSavedOnly}
                          className="sr-btn-secondary"
                          style={{ height: '30px', fontSize: '12px', padding: '0 12px' }}
                        >
                          Afficher toute la bibliothèque
                        </button>
                      )}
                    </div>
                  ) : activeCategory === 'all' && !searchQuery.trim() && sortMode === 'default' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: compactMode ? '20px' : '26px' }}>
                      {overviewSections.map((sec) => {
                        const sectionItems = filteredItems.filter((i) => i.category === sec.id);
                        if (sectionItems.length === 0) return null;
                        const previewLimit = compactMode ? 3 : 4;
                        const visibleSlice = sectionItems.slice(0, previewLimit);

                        return (
                          <section key={sec.id} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                              <h2
                                style={{
                                  margin: 0,
                                  fontSize: compactMode ? '14px' : '15px',
                                  fontWeight: 650,
                                  color: 'var(--text-primary)',
                                }}
                              >
                                {sec.title}
                              </h2>

                              <button
                                type="button"
                                onClick={() => handleCategoryChange(sec.id)}
                                className="sr-btn-ghost"
                                style={{ height: '24px', fontSize: '11.5px', padding: '0 6px', color: 'var(--text-secondary)' }}
                              >
                                <span>Tout voir</span>
                                <ArrowRight size={11} aria-hidden="true" />
                              </button>
                            </div>

                            <div
                              style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))',
                                gap: compactMode ? '12px' : '16px',
                              }}
                            >
                              {visibleSlice.map(renderUniformItemCard)}
                            </div>
                          </section>
                        );
                      })}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))',
                          gap: compactMode ? '12px' : '16px',
                          alignItems: 'stretch',
                        }}
                      >
                        {visibleFilteredItems.map(renderUniformItemCard)}

                        {hasMoreItems &&
                          [0, 1, 2].map((idx) => <CardGridSkeleton key={`hub-skel-${idx}`} />)}
                      </div>

                      {hasMoreItems && (
                        <div
                          ref={itemsSentinelRef}
                          aria-hidden="true"
                          style={{ height: '1px', width: '100%' }}
                        />
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── INLINE LIVE TESTER DRAWER (Compact Sidebar / Panel Mode) ────────── */}
      {previewTestModule && (
        <div
          style={{
            padding: '10px 12px',
            borderTop: '1px solid var(--border-subtle)',
            background: 'var(--bg-panel)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
              Test rapide · {previewTestModule.name}
            </span>
            <button
              type="button"
              aria-label="Fermer le test rapide"
              onClick={() => setPreviewTestModule(null)}
              className="btn-icon"
              style={{ width: '22px', height: '22px' }}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
          <input
            type="text"
            aria-label="Texte à chiffrer"
            value={testInput}
            onChange={(e) => setTestInput(e.target.value)}
            placeholder="Texte à tester…"
            style={{
              width: '100%',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '7px',
              padding: '5px 9px',
              color: 'var(--text-primary)',
              fontSize: '12px',
            }}
          />
          <div
            className="sr-mkt-scroll"
            style={{
              padding: '8px 9px',
              background: 'var(--bg-dark)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '7px',
              maxHeight: '84px',
              minHeight: '38px',
            }}
          >
            {previewTestModule.id === 'carte_ign' || previewTestModule.id === 'carte_simple' || previewTestModule.id === 'apercu_carte' ? (
              <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                Module cartographique : utilisez « Insérer » pour l’ajouter au carnet.
              </span>
            ) : (
              <CipherEncodedOutput
                moduleId={previewTestModule.id}
                clearText={testInput}
                encodeOpts={quickTestEncodeOpts}
                effectiveView="participant"
                textAlign="left"
                textColor="var(--text-primary)"
              />
            )}
          </div>
        </div>
      )}

      {/* ── SUB-MODALS ──────────────────────────────────────────────────────── */}
      {presetEditorOpen && (
        <PresetEditorModal
          activePresetId={activeEditingId || state.active_preset_id || 'seconde_classe_1'}
          onClose={() => setPresetEditorOpen(false)}
          onSelectPreset={(id) => dispatch({ type: 'SET_PRESET', presetId: id })}
        />
      )}

      {themeEditorOpen && (
        <ThemeEditorModal
          activeThemeId={activeEditingId || state.theme_id || 'Neutre'}
          onClose={() => setThemeEditorOpen(false)}
          onSelectTheme={(id) => dispatch({ type: 'SET_THEME', themeId: id })}
        />
      )}

      {moduleEditorOpen && (
        <ModuleEditorModal
          activeModuleId={activeEditingId || ALL_MODULE_IDS[0]}
          onClose={() => setModuleEditorOpen(false)}
        />
      )}

      {localPrefModalOpen && <PreferencesModal onClose={() => setLocalPrefModalOpen(false)} />}

      {showCustomMapModal && (
        <CustomMapLayerModal
          onClose={() => setShowCustomMapModal(false)}
          onAdded={handleCustomMapAdded}
        />
      )}
    </div>
  );
}
