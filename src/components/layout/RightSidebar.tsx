import React from 'react';
import UnifiedResourceHub, { UnifiedCategory } from '../panels/UnifiedResourceHub';
import MarketplaceLogoIcon from '../marketplace/MarketplaceLogoIcon';

export type SectionId = 'layers' | 'orchestration' | 'themes' | 'modules' | 'maps' | 'export' | 'hub';

interface RightSidebarProps {
  activeSection?: SectionId;
  initialCategory?: UnifiedCategory;
  onSectionChange?: (id: SectionId) => void;
  onPreferencesOpen?: () => void;
  /** Ouvre la pop-up Ressources (grande modale plein écran du hub). */
  onMarketplaceOpen?: () => void;
  onClose?: () => void;
  width: number | string;
}

export default function RightSidebar({
  width,
  initialCategory,
  onClose,
  onMarketplaceOpen,
  onPreferencesOpen,
}: RightSidebarProps) {
  const isFull = width === '100%' || width === 'auto';

  const sidebarTitleSlot = (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '7px',
        flexShrink: 0,
      }}
    >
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
        Ressources
      </span>
    </div>
  );

  return (
    <aside
      aria-label="Ressources à insérer dans le carnet"
      data-sr-resources-panel={isFull ? 'sheet' : 'docked'}
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        borderLeft: isFull ? 'none' : '1px solid var(--border-subtle)',
        background: 'var(--bg-base)',
        height: '100%',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <UnifiedResourceHub
          initialCategory={initialCategory}
          disposition={isFull ? 'modal' : 'sidebar'}
          isCompact={false}
          headerLeftSlot={sidebarTitleSlot}
          onExpandFullscreen={onMarketplaceOpen}
          onCloseModal={onClose}
          onPreferencesOpen={onPreferencesOpen}
        />
      </div>
    </aside>
  );
}
