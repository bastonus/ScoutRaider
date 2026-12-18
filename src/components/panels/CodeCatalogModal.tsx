import React, { useEffect, useState } from 'react';
import { BookOpen, Lock } from 'lucide-react';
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
  const isWorkbench = activeTab === 'workbench';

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
          {isWorkbench ? (
            <Lock size={16} color="var(--accent-hover)" aria-hidden="true" />
          ) : (
            <BookOpen size={16} color="var(--accent-hover)" aria-hidden="true" />
          )}
          {isWorkbench ? 'Chiffrer un message' : 'Documentation & catalogue des codes'}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div className="sr-chip-tabs">
              <button
                type="button"
                data-active={!isWorkbench}
                onClick={() => setActiveTab('catalog')}
                className="sr-chip-tab"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <BookOpen size={13} />
                <span>Documentation &amp; catalogue</span>
              </button>
            </div>
            <span
              aria-hidden="true"
              style={{ width: '1px', height: '20px', background: 'var(--border-subtle)' }}
            />
            <button
              type="button"
              onClick={() => setActiveTab('workbench')}
              className={isWorkbench ? 'sr-btn-primary' : 'sr-btn-secondary'}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', height: '32px' }}
              aria-pressed={isWorkbench}
            >
              <Lock size={13} />
              <span>Chiffrer un message</span>
            </button>
          </div>
          <span style={{ fontSize: '11.5px', color: 'var(--text-dim)' }}>
            {isWorkbench
              ? 'Message seul · export SVG ou PNG'
              : 'Références, usages et aides-mémoire des codes'}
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
