import React from 'react';
import UnifiedResourceHub, { UnifiedCategory } from './UnifiedResourceHub';
import Modal from '../common/Modal';
import { useViewport } from '../../hooks';
import MarketplaceLogoIcon from '../marketplace/MarketplaceLogoIcon';

interface MarketplaceModalProps {
  onClose: () => void;
  initialCategory?: string;
}

export default function MarketplaceModal({ onClose, initialCategory }: MarketplaceModalProps) {
  const { isMobile } = useViewport();
  const cat: UnifiedCategory | undefined =
    initialCategory === 'maps'
      ? 'maps'
      : initialCategory === 'routing'
        ? 'routing'
        : initialCategory === 'code'
          ? 'code'
          : initialCategory === 'orchestration'
            ? 'orchestration'
            : initialCategory === 'theme'
              ? 'theme'
              : initialCategory === 'all' || initialCategory === 'my_library'
                ? 'all'
                : undefined;

  return (
    <Modal
      title="Marketplace"
      hideHeader={true}
      onClose={onClose}
      width="1260px"
      maxWidth="96vw"
      height="90dvh"
      maxHeight="94dvh"
      fullScreenMobile
      isMobile={isMobile}
    >
      <div style={{ flex: 1, minHeight: 0, height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <UnifiedResourceHub
          initialCategory={cat}
          disposition="modal"
          isCompact={false}
          modalTitle={
            <>
              <MarketplaceLogoIcon size={18} />
              <span style={{ lineHeight: 1, display: 'inline-flex', alignItems: 'center' }}>
                Marketplace
              </span>
            </>
          }
          onCloseModal={onClose}
          onItemInserted={onClose}
        />
      </div>
    </Modal>
  );
}
