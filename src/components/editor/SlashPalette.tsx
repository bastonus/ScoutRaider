import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Compass, FolderGit2, KeyRound, Map, Mountain, Search, Type, X } from 'lucide-react';
import { IMPLEMENTED_MODULES, type ImplementedModuleId } from '../../logic/ModuleEngine';
import { isAnnexeDisabledForModule } from '../../logic/annexeRegistry';
import { SCOUT_CODES_CATALOG, type CatalogEntry } from '../../modules/plannedCatalog';

export type SlashBlockTransform =
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bullet'
  | 'numbered'
  | 'quote'
  | 'codeblock'
  | 'divider';

export type SlashInsertAction =
  | { kind: 'markdown'; template: string; transform?: SlashBlockTransform }
  | { kind: 'cipher'; moduleId: ImplementedModuleId; clearText?: string; vigenereKey?: string }
  | { kind: 'annexe'; moduleId: ImplementedModuleId }
  | { kind: 'gilwell' }
  | { kind: 'elevation' }
  | { kind: 'map_overview' }
  | { kind: 'map_general' }
  | { kind: 'map_print_zone' }
  | { kind: 'page_break' }
  | { kind: 'planned_stub'; entry: CatalogEntry };

export type SlashGroup =
  | 'Blocs de base'
  | 'Topographie & Carte'
  | 'Codes & Chiffrements'
  | 'Annexes de déchiffrage'
  | 'À implémenter (Liste Scout)';

export interface SlashMenuItem {
  id: string;
  group: SlashGroup;
  label: string;
  description: string;
  shortcut?: string;
  keywords: string;
  action: SlashInsertAction;
}

export function buildSlashMenuItems(installedModuleIds?: ImplementedModuleId[]): SlashMenuItem[] {
  const installedSet = installedModuleIds ? new Set<string>(installedModuleIds) : null;

  const prose: SlashMenuItem[] = [
    {
      id: 'p_para',
      group: 'Blocs de base',
      label: 'Texte',
      description: 'Paragraphe simple en écriture directe',
      keywords: 'texte paragraphe markdown normal p',
      action: { kind: 'markdown', template: '', transform: 'paragraph' },
    },
    {
      id: 'p_h1',
      group: 'Blocs de base',
      label: 'Titre 1',
      description: 'Grand titre de chapitre ou d’étape',
      shortcut: '#',
      keywords: 'h1 titre 1 grand chapitre',
      action: { kind: 'markdown', template: '# ', transform: 'h1' },
    },
    {
      id: 'p_h2',
      group: 'Blocs de base',
      label: 'Titre 2',
      description: 'Sous-titre de section éditoriale',
      shortcut: '##',
      keywords: 'h2 titre 2 section etape sous-titre',
      action: { kind: 'markdown', template: '## ', transform: 'h2' },
    },
    {
      id: 'p_h3',
      group: 'Blocs de base',
      label: 'Titre 3',
      description: 'Intertitre léger',
      shortcut: '###',
      keywords: 'h3 titre 3 petit intertitre',
      action: { kind: 'markdown', template: '### ', transform: 'h3' },
    },
    {
      id: 'p_bullet',
      group: 'Blocs de base',
      label: 'Liste à puces',
      description: 'Liste simple à puces',
      shortcut: '-',
      keywords: 'liste puces bullet ul - *',
      action: { kind: 'markdown', template: '* ', transform: 'bullet' },
    },
    {
      id: 'p_numbered',
      group: 'Blocs de base',
      label: 'Liste numérotée',
      description: 'Liste ordonnée par étapes',
      shortcut: '1.',
      keywords: 'liste numerotee ordonnee ol 1.',
      action: { kind: 'markdown', template: '1. ', transform: 'numbered' },
    },
    {
      id: 'p_quote',
      group: 'Blocs de base',
      label: 'Citation',
      description: 'Point de vigilance ou mot d’ordre',
      shortcut: '>',
      keywords: 'citation quote alerte consigne note >',
      action: { kind: 'markdown', template: '> ', transform: 'quote' },
    },
    {
      id: 'p_codeblock',
      group: 'Blocs de base',
      label: 'Bloc de code',
      description: 'Bloc monospace multi-lignes',
      shortcut: '```',
      keywords: 'code bloc pre monospace ```',
      action: { kind: 'markdown', template: '```\n\n```', transform: 'codeblock' },
    },
    {
      id: 'p_divider',
      group: 'Blocs de base',
      label: 'Séparateur',
      description: 'Ligne horizontale de séparation',
      shortcut: '---',
      keywords: 'separateur ligne hr diviseur ---',
      action: { kind: 'markdown', template: '---', transform: 'divider' },
    },
    {
      id: 'p_page_break',
      group: 'Blocs de base',
      label: 'Saut de page',
      description: 'Passe à la page suivante après ce bloc',
      shortcut: 'Ctrl+Entrée',
      keywords: 'saut de page page break sauter page suivante ctrl enter',
      action: { kind: 'page_break' },
    },
  ];

  const topo: SlashMenuItem[] = [
    ...(!installedSet || installedSet.has('gilwell')
      ? [
          {
            id: 'v_gilwell',
            group: 'Topographie & Carte' as const,
            label: 'Croquis Gilwell (SVG)',
            description: 'Ruban d’azimuts et distances rendu par GilwellEngine',
            keywords: 'gilwell azimut ruban route svg',
            action: { kind: 'gilwell' as const },
          },
        ]
      : []),
    ...(!installedSet || installedSet.has('profil_altimetrique')
      ? [
          {
            id: 'v_elevation',
            group: 'Topographie & Carte' as const,
            label: 'Profil Altimétrique (SVG)',
            description: 'Courbe de dénivelé D+ / D- vectorielle',
            keywords: 'profil altimetrique denivele altitude svg',
            action: { kind: 'elevation' as const },
          },
        ]
      : []),
    ...(!installedSet || installedSet.has('apercu_carte')
      ? [
          {
            id: 'v_overview',
            group: 'Topographie & Carte' as const,
            label: 'Aperçu Synoptique Carte',
            description: 'Cartouche de sécurité, rose des vents et échelle',
            keywords: 'carte apercu cartouche securite',
            action: { kind: 'map_overview' as const },
          },
        ]
      : []),
    {
      id: 'v_general_map',
      group: 'Topographie & Carte' as const,
      label: 'Carte générale',
      description: 'Carte pleine largeur cadrée sur tout l’itinéraire',
      keywords: 'carte generale itineraire trace pleine page overview',
      action: { kind: 'map_general' as const },
    },
    {
      id: 'v_print_zone',
      group: 'Topographie & Carte' as const,
      label: 'Zone d’impression (multi-pages)',
      description: 'Choisir ou dessiner une zone sur la carte et la découper en pages selon l’échelle',
      keywords: 'zone impression carte decoupage pages echelle imprimer',
      action: { kind: 'map_print_zone' as const },
    },
  ];

  const ciphers: SlashMenuItem[] = IMPLEMENTED_MODULES.filter(
    (m) =>
      !['gilwell', 'profil_altimetrique', 'apercu_carte', 'carte_simple'].includes(m.id) &&
      (!installedSet || installedSet.has(m.id)),
  ).map((m) => ({
    id: `imp_${m.id}`,
    group: 'Codes & Chiffrements',
    label: m.label,
    description: m.shortDesc,
    shortcut: `[${m.id}]`,
    keywords: `${m.id} ${m.label} ${m.dataCapability} code chiffrement`,
    action: { kind: 'cipher', moduleId: m.id },
  }));

  const annexes: SlashMenuItem[] = IMPLEMENTED_MODULES.filter(
    (m) => !isAnnexeDisabledForModule(m.id) && (!installedSet || installedSet.has(m.id)),
  ).map((m) => ({
    id: `ann_${m.id}`,
    group: 'Annexes de déchiffrage',
    label: `Annexe · ${m.label}`,
    description: `Table ou fiche de déchiffrage pour ${m.label}`,
    keywords: `annexe table dechiffrage ${m.id} ${m.label}`,
    action: { kind: 'annexe', moduleId: m.id },
  }));

  const planned: SlashMenuItem[] = SCOUT_CODES_CATALOG.filter(
    (c) => c.status !== 'implemented',
  ).map((c) => ({
    id: `plan_${c.id}`,
    group: 'À implémenter (Liste Scout)',
    label: c.name,
    description: `${c.section} · ${c.dataCapability} (${c.status === 'partial' ? 'Partiel' : 'À implémenter'})`,
    keywords: `${c.id} ${c.name} ${c.section} ${c.subsection} ${c.dataCapability}`,
    action: { kind: 'planned_stub', entry: c },
  }));

  return [...prose, ...topo, ...ciphers, ...annexes, ...planned];
}

interface SlashPaletteProps {
  isOpen: boolean;
  initialQuery?: string;
  installedModuleIds?: ImplementedModuleId[];
  onClose: () => void;
  onSelect: (action: SlashInsertAction) => void;
}

export default function SlashPalette({
  isOpen,
  initialQuery = '',
  installedModuleIds,
  onClose,
  onSelect,
}: SlashPaletteProps) {
  const [query, setQuery] = useState(initialQuery);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery(initialQuery);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen, initialQuery]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const allItems = useMemo<SlashMenuItem[]>(
    () => buildSlashMenuItems(installedModuleIds),
    [installedModuleIds],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 70);
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q),
    );
  }, [allItems, query]);

  if (!isOpen || typeof document === 'undefined') return null;

  const groups = Array.from(new Set(filtered.map((i) => i.group)));

  const renderGroupIcon = (group: SlashMenuItem['group']) => {
    switch (group) {
      case 'Blocs de base':
        return <Type size={13} style={{ color: 'var(--text-secondary)' }} />;
      case 'Codes & Chiffrements':
        return <KeyRound size={13} style={{ color: 'var(--accent-hover)' }} />;
      case 'Topographie & Carte':
        return <Compass size={13} style={{ color: 'var(--semantic-green)' }} />;
      case 'Annexes de déchiffrage':
        return <BookOpen size={13} style={{ color: 'var(--accent-hover)' }} />;
      default:
        return <FolderGit2 size={13} style={{ color: 'var(--semantic-orange)' }} />;
    }
  };

  return createPortal(
    <div
      className="sr-popup-backdrop"
      style={{ alignItems: 'flex-start', paddingTop: '72px' }}
      onClick={onClose}
    >
      <div
        className="sr-popup-modal"
        style={{ maxWidth: '580px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 14px',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'var(--bg-dark)',
          }}
        >
          <Search size={15} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Insérer un bloc (Titre #/##, Morse, Wizpen, Gilwell, Cistercien…)…"
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-primary)',
              fontSize: '13px',
            }}
          />
          <button
            type="button"
            onClick={onClose}
            className="btn-icon"
            aria-label="Fermer la palette"
          >
            <X size={15} />
          </button>
        </div>

        <div
          className="sr-dialog-scroll"
          style={{
            maxHeight: '420px',
            overflowY: 'auto',
            padding: '8px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          {filtered.length === 0 ? (
            <div style={{ padding: '36px 16px', textAlign: 'center', fontSize: '13px', color: 'var(--text-secondary)' }}>
              Aucun bloc ou code ne correspond à « {query} ».
            </div>
          ) : (
            groups.map((groupName) => (
              <div key={groupName}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '4px 10px',
                    fontSize: '11px',
                    fontWeight: 600,
                    color: 'var(--text-dim)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.03em',
                  }}
                >
                  {renderGroupIcon(groupName)}
                  <span>{groupName}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  {filtered
                    .filter((i) => i.group === groupName)
                    .map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelect(item.action);
                          onClose();
                        }}
                        className="sr-menu-item"
                        style={{ padding: '7px 10px' }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '12.5px', fontWeight: 500, color: 'var(--text-primary)' }}>
                            {item.label}
                          </div>
                          <div
                            style={{
                              fontSize: '11.5px',
                              color: 'var(--text-secondary)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {item.description}
                          </div>
                        </div>
                        <span style={{ fontSize: '11px', color: 'var(--text-dim)', flexShrink: 0 }}>
                          {item.action.kind === 'gilwell' || item.action.kind === 'elevation' ? (
                            <Mountain size={13} />
                          ) : item.action.kind === 'map_overview' ? (
                            <Map size={13} />
                          ) : (
                            'Insérer'
                          )}
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
