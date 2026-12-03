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
    <footer className="app-footer" style={style}>
      <div className="app-footer-brand">
        <MarketplaceLogoIcon size={18} />
        <span className="app-footer-name">ScoutRaider</span>
        <span className="app-footer-version font-mono tabular-nums">v{version}</span>
        <span className="app-footer-tagline">— Créateur d'énigmes & carnets de raid</span>
      </div>

      <nav className="app-footer-nav" aria-label="Liens utiles">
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
