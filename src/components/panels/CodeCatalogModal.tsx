import React, { useEffect, useState } from 'react';
import { BookOpen, FlaskConical } from 'lucide-react';
import Modal from '../common/Modal';
import { useViewport } from '../../hooks';
import CodeCatalogView from '../catalog/CodeCatalogView';
import ModuleTestWorkbench from '../workbench/ModuleTestWorkbench';
import type { CatalogEntry } from '../../modules/plannedCatalog';
import type { ImplementedModuleId } from '../../logic/ModuleEngine';

interface CodeCatalogModalProps {
  onClose: () => void;
  initialEntryId?: string | null;
  initialTab?: 'catalog' | 'workbench';
}

export default function CodeCatalogModal({
  onClose,
  initialEntryId = null,
  initialTab = 'catalog',
}: CodeCatalogModalProps) {
  const { isMobile } = useViewport();
  const [activeTab, setActiveTab] = useState<'catalog' | 'workbench'>(initialTab);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(initialEntryId);

  useEffect(() => {
    if (initialEntryId) {
      setSelectedEntryId(initialEntryId);
      setActiveTab('catalog');
    }
  }, [initialEntryId]);

  const handleInsertCatalogEntry = (entry: CatalogEntry) => {
    window.dispatchEvent(
      new CustomEvent('scoutraider:insert-carnet-block', {
        detail: { kind: 'catalog_entry', entry },
      }),
    );
    onClose();
  };

  const handleSendFromWorkbench = (
    moduleId: ImplementedModuleId,
    sampleText: string,
    vigenereKey: string,
  ) => {
    window.dispatchEvent(
      new CustomEvent('scoutraider:insert-carnet-block', {
        detail: { kind: 'cipher', moduleId, sampleText, vigenereKey },
      }),
    );
    onClose();
  };

  return (
    <Modal
      title={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <BookOpen size={16} color="var(--accent-hover)" aria-hidden="true" />
          Documentation &amp; Référentiel des codes
        </span>
      }
      onClose={onClose}
      width="1180px"
      maxWidth="96vw"
      height="88dvh"
      maxHeight="92dvh"
      fullScreenMobile
      isMobile={isMobile}
    >
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '10px 18px',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'var(--bg-dark)',
            flexShrink: 0,
            flexWrap: 'wrap',
          }}
        >
          <div className="sr-chip-tabs">
            <button
              type="button"
              data-active={activeTab === 'catalog'}
              onClick={() => setActiveTab('catalog')}
              className="sr-chip-tab"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <BookOpen size={13} />
              <span>Documentation &amp; Catalogue</span>
            </button>
            <button
              type="button"
              data-active={activeTab === 'workbench'}
              onClick={() => setActiveTab('workbench')}
              className="sr-chip-tab"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <FlaskConical size={13} />
              <span>Banc de test en direct</span>
            </button>
          </div>
          <span style={{ fontSize: '11.5px', color: 'var(--text-dim)' }}>
            Origines, règles pédagogiques, annexes et insertion directe dans le carnet
          </span>
        </div>

        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            padding: '18px 20px',
            overscrollBehavior: 'contain',
          }}
        >
          {activeTab === 'catalog' ? (
            <CodeCatalogView
              selectedEntryId={selectedEntryId}
              onSelectEntry={setSelectedEntryId}
              onInsertIntoEditor={handleInsertCatalogEntry}
            />
          ) : (
            <ModuleTestWorkbench onSendToEditor={handleSendFromWorkbench} />
          )}
        </div>
      </div>
    </Modal>
  );
}
