import React from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Bug, ExternalLink, Github, Store, FolderOpen } from 'lucide-react';
import MarketplaceLogoIcon from '../marketplace/MarketplaceLogoIcon';
import { version } from '../../../package.json';

interface AppFooterProps {
  style?: React.CSSProperties;
}

/** Pied de page commun aux pages hors éditeur. */
export default function AppFooter({ style }: AppFooterProps) {
  const navigate = useNavigate();

  return (
    <footer
      style={{
        flexShrink: 0,
        marginTop: 'auto',
        background: 'var(--bg-dark)',
        color: 'var(--text-dim)',
        padding: '12px clamp(16px, 3vw, 28px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '10px 18px',
        fontFamily: 'var(--font-ui)',
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
        <MarketplaceLogoIcon size={18} />
        <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-secondary)' }}>
          ScoutRaider
        </span>
        <span className="font-mono tabular-nums" style={{ fontSize: '10px', opacity: 0.7 }}>
          v{version}
        </span>
        <span style={{ fontSize: '10.5px', opacity: 0.65 }}>
          — Suite de cartographie tactique
        </span>
      </div>

      <nav aria-label="Liens utiles" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
        <button type="button" className="app-footer-link" onClick={() => navigate('/projects')}>
          <FolderOpen size={12} aria-hidden="true" /> Projets
        </button>
        <button type="button" className="app-footer-link" onClick={() => navigate('/marketplace')}>
          <Store size={12} aria-hidden="true" /> Marketplace
        </button>
        <a
          className="app-footer-link"
          href="https://github.com/bastonus/ScoutRaider/wiki"
          target="_blank"
          rel="noopener noreferrer"
        >
          <BookOpen size={12} aria-hidden="true" /> Documentation
        </a>
        <a
          className="app-footer-link"
          href="https://github.com/bastonus/ScoutRaider"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Github size={12} aria-hidden="true" /> GitHub <ExternalLink size={10} aria-hidden="true" />
        </a>
        <a
          className="app-footer-link"
          href="https://github.com/bastonus/ScoutRaider/issues/new"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Bug size={12} aria-hidden="true" /> Signaler un bug
        </a>
      </nav>
    </footer>
  );
}
