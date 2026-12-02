import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Code2, Copy, ExternalLink, Plus, Search, X } from 'lucide-react';
import {
  CATALOG_MAP,
  SCOUT_CODES_CATALOG,
  generateHubV2Manifest,
  generateModuleScaffoldTs,
  getCatalogOrigin,
  getModuleSourceAttribution,
  type CatalogEntry,
  type CatalogSection,
} from '../../modules/plannedCatalog';
import { getCipherNature, getDiscoveredModuleFolder, type CipherNature } from '../../logic/ModuleEngine';
import { getMissingGraphicAnnexeSpec, hasMissingGraphicAnnexe } from '../../logic/annexeRegistry';
import {
  NATURE_FILTERS,
  formatNatureLabel,
  type NatureFilterId,
} from '../../logic/manifestAffinity';

interface CodeCatalogViewProps {
  selectedEntryId: string | null;
  onSelectEntry: (id: string | null) => void;
  onInsertIntoEditor: (entry: CatalogEntry) => void;
}

const SECTIONS: ('Toutes' | CatalogSection)[] = [
  'Toutes',
  'Cartographiques',
  'Uniquement numériques',
  'Uniquement alphabétiques',
  'Alphanumériques',
  'Ajouts proposés',
];

type OriginStatusFilter = 'all' | 'new' | 'legacy' | 'partial' | 'planned' | 'resources' | 'missing_graphic';

const ORIGIN_DOCUMENTATION = [
  {
    source: 'ScoutRaider d’origine (modernisé Unicode & SVG)',
    originUrl: 'https://github.com/bastonus/ScoutRaider',
    originLabel: 'github.com/bastonus/ScoutRaider',
    done: 'Morse Unicode natif (· −) et ASCII avec ponctuation complète, Vigenère (clé MOUSTACHE en paramètre contextuel du module), Carré de Polybe 6×6 & 5×5 avec décodeur, Avocat (+10), Cassis (+21), Templiers en croix de Malte SVG (+ TemplarsCipherPlus), 36 Pavillons Maritimes ICS couleur SVG (+ OTAN), Fanions SVG, Croquis Gilwell (SVG + pagination), Profil altimétrique SVG, Cartouche synoptique.',
  },
  {
    source: 'FRBCistercian',
    originUrl: 'https://github.com/ctrlcctrlv/FRBCistercian',
    originLabel: 'github.com/ctrlcctrlv/FRBCistercian',
    done: 'Numération cistercienne complète 0–9999 : encodage OpenType PUA (U+100002..U+100026 avec FRBCistercian.woff2/.otf), rendu SVG géométrique exact (make_font.py) sensible au thème, et décodeur inverse.',
  },
  {
    source: 'Google Noto Sans Mayan Numerals',
    originUrl: 'https://fonts.google.com/noto/specimen/Noto+Sans+Mayan+Numerals',
    originLabel: 'Google Fonts · Noto Mayan',
    done: 'Numération maya vigésimale (base 20) : caractères Unicode U+1D2E0..U+1D2F3 avec police NotoSansMayanNumerals-Regular.ttf, empilement vertical SVG point/barre/coquillage, et décodeur inverse.',
  },
  {
    source: 'Wizpen (Morgan Jones)',
    originUrl: 'https://github.com/numinit/wizpen',
    originLabel: 'github.com/numinit/wizpen',
    done: 'Wizpen autonome : forme compacte collée par défaut (ou espacée), gestion de casse 1/2 points (a–r / A–R), S–Z diagonales, chiffres 0–9 en négatif (SVG & police OTF/TTF), séparé de Pigpen, Rosicrucien et Sceau des Templiers.',
  },
  {
    source: 'Tengwar / Tecendil',
    originUrl: 'https://github.com/arnog/tecendil-js',
    originLabel: 'github.com/arnog/tecendil-js',
    done: 'Transcripteur Tengwar fidèle aux modes Tecendil (Français général, Sindarin, Quenya, Beleriand, Anglais) avec rendu calligraphique SVG complet (tengwar, tehtar, porteurs et annexe des 4 Témar).',
  },
  {
    source: 'Alphanumériques & numériques classiques (21 modules)',
    originUrl: 'https://www.dcode.fr',
    originLabel: 'Algorithmique pure sans police',
    done: 'César numérique, Substitution mot-clé 10 lettres, Complément à 9, Téléphone T9 (avec chiffres [0–9] et ponctuation), Système Majeur (phonétique française ch/ph/gn/c/g), César & ROT13, Playfair, Affine, Atbash, Bacon (séparation des mots), ADFGVX, Tap (chiffres préservés), Base32/Base64, Binaire ASCII, Chiffres romains (validation canonique), Scytale, Rail Fence, Bifide, A1Z26, Horloge, Hexadécimal ASCII.',
  },
  {
    source: 'Modules Unicode natifs (4 modules)',
    originUrl: 'https://unicode.org/charts/',
    originLabel: 'Standard Unicode (sans police externe)',
    done: 'Runes Elder Futhark (24 runes authentiques U+16A0..U+16DF, modes réversible et phonétique), Ogham (U+1680..U+169C avec digrammes Forfeda et plumes), Braille Unicode (U+2800..U+28FF avec préfixe numérique ⠼, sortie lettre ⠰ et accents français é à è ç…), Alphabet grec authentique (Α–Ω, ς final, digrammes phonétiques) — tous avec décodeur inverse vérifié.',
  },
] as const;

function getCatalogEntryNature(entry: CatalogEntry): CipherNature {
  if (entry.implementedModuleId) {
    return getCipherNature(entry.implementedModuleId);
  }
  if (
    entry.dataCapability === 'map_path' ||
    entry.dataCapability === 'elevation_profile' ||
    entry.dataCapability === 'map_overview'
  ) {
    return 'tool';
  }
  if (entry.dataCapability === 'symbolic_visual' || entry.renderType === 'svg') {
    return 'graphic';
  }
  return 'algorithmic';
}

export default function CodeCatalogView({
  selectedEntryId,
  onSelectEntry,
  onInsertIntoEditor,
}: CodeCatalogViewProps) {
  const [sectionFilter, setSectionFilter] = useState<'Toutes' | CatalogSection>('Toutes');
  const [natureFilter, setNatureFilter] = useState<NatureFilterId>('all');
  const [statusFilter, setStatusFilter] = useState<OriginStatusFilter>('all');
  const [query, setQuery] = useState('');
  const [copiedTab, setCopiedTab] = useState<'manifest' | 'ts' | null>(null);
  const [scaffoldTab, setScaffoldTab] = useState<'manifest' | 'ts'>('manifest');
  const [showOriginDocs, setShowOriginDocs] = useState(true);

  const counts = useMemo(() => {
    const total = SCOUT_CODES_CATALOG.length;
    const newlyAdded = SCOUT_CODES_CATALOG.filter(
      (c) => getCatalogOrigin(c) === 'new',
    ).length;
    const legacy = SCOUT_CODES_CATALOG.filter(
      (c) => getCatalogOrigin(c) === 'legacy',
    ).length;
    const partial = SCOUT_CODES_CATALOG.filter((c) => c.status === 'partial').length;
    const planned = SCOUT_CODES_CATALOG.filter((c) => c.status === 'planned').length;
    const resourcesNeeded = SCOUT_CODES_CATALOG.filter((c) => Boolean(c.requestedResource)).length;
    const missingGraphic = SCOUT_CODES_CATALOG.filter(
      (c) => Boolean(c.implementedModuleId && hasMissingGraphicAnnexe(c.implementedModuleId)),
    ).length;
    return { total, newlyAdded, legacy, remaining: partial + planned, resourcesNeeded, missingGraphic };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SCOUT_CODES_CATALOG.filter((item) => {
      if (sectionFilter !== 'Toutes' && item.section !== sectionFilter) return false;
      if (natureFilter !== 'all' && getCatalogEntryNature(item) !== natureFilter) return false;
      const origin = getCatalogOrigin(item);
      if (statusFilter === 'new' && origin !== 'new') return false;
      if (statusFilter === 'legacy' && origin !== 'legacy') return false;
      if (statusFilter === 'partial' && item.status !== 'partial') return false;
      if (statusFilter === 'planned' && item.status !== 'planned') return false;
      if (statusFilter === 'resources' && !item.requestedResource) return false;
      if (
        statusFilter === 'missing_graphic' &&
        (!item.implementedModuleId || !hasMissingGraphicAnnexe(item.implementedModuleId))
      ) {
        return false;
      }

      if (q) {
        const linksMatch = item.links.some(
          (l) =>
            l.label.toLowerCase().includes(q) || l.url.toLowerCase().includes(q),
        );
        const attribution = getModuleSourceAttribution(item.implementedModuleId, item.status).toLowerCase();
        const resourceMatch = item.requestedResource
          ? `${item.requestedResource.label} ${item.requestedResource.hint}`.toLowerCase().includes(q)
          : false;
        return (
          item.name.toLowerCase().includes(q) ||
          item.subsection.toLowerCase().includes(q) ||
          item.section.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q) ||
          item.dataCapability.toLowerCase().includes(q) ||
          item.implementationNote.toLowerCase().includes(q) ||
          attribution.includes(q) ||
          resourceMatch ||
          linksMatch
        );
      }
      return true;
    });
  }, [sectionFilter, natureFilter, statusFilter, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, CatalogEntry[]>();
    for (const item of filtered) {
      const key = `${item.section} · ${item.subsection}`;
      const list = map.get(key) || [];
      list.push(item);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const selectedEntry = selectedEntryId ? CATALOG_MAP[selectedEntryId] : null;
  const manifestCode = useMemo(
    () => (selectedEntry ? generateHubV2Manifest(selectedEntry) : ''),
    [selectedEntry],
  );
  const tsCode = useMemo(
    () => (selectedEntry ? generateModuleScaffoldTs(selectedEntry) : ''),
    [selectedEntry],
  );

  const handleCopy = (tab: 'manifest' | 'ts') => {
    navigator.clipboard?.writeText(tab === 'manifest' ? manifestCode : tsCode);
    setCopiedTab(tab);
    setTimeout(() => setCopiedTab(null), 1500);
  };

  const statusText = (entry: CatalogEntry) => {
    const origin = getCatalogOrigin(entry);
    if (origin === 'new') return 'Nouveau implémenté';
    if (origin === 'legacy') return 'Ancien ScoutRaider';
    if (entry.status === 'partial') return 'Partiel (reste à compléter)';
    return 'Reste à implémenter';
  };

  const statusColorStyle = (entry: CatalogEntry): React.CSSProperties => {
    const origin = getCatalogOrigin(entry);
    if (origin === 'new') return { color: 'var(--semantic-green)', fontWeight: 600 };
    if (origin === 'legacy') return { color: 'var(--accent-hover)', fontWeight: 600 };
    if (entry.status === 'partial') return { color: 'var(--semantic-orange)', fontWeight: 600 };
    return { color: 'var(--text-dim)' };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header & Summary Counts */}
      <div className="sr-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div style={{ maxWidth: '700px' }}>
            <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: 'var(--text-primary)' }}>
              Documentation &amp; Feuille de route — Codes et cartes scouts
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Référentiel complet classant l’origine exacte de chaque module, ce qui a été implémenté ({counts.newlyAdded + counts.legacy} entrées actives, éditeur visuel Notion résultat-seul, bibliothèque de menus unifiée), ce qu’il reste à coder et les ressources à fournir.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm tabular-nums shrink-0">
            <div>
              <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>Total catalogue</div>
              <div className="font-mono" style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)' }}>
                {counts.total}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>Nouveaux</div>
              <div className="font-mono" style={{ fontSize: '20px', fontWeight: 700, color: 'var(--semantic-green)' }}>
                {counts.newlyAdded}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>Anciens ScoutRaider</div>
              <div className="font-mono" style={{ fontSize: '20px', fontWeight: 700, color: 'var(--accent-hover)' }}>
                {counts.legacy}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>Ce qu’il reste</div>
              <div className="font-mono" style={{ fontSize: '20px', fontWeight: 700, color: 'var(--semantic-orange)' }}>
                {counts.remaining}
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div
          className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-4"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <div className="sr-chip-tabs">
            {SECTIONS.map((sec) => (
              <button
                key={sec}
                type="button"
                data-active={sectionFilter === sec}
                onClick={() => setSectionFilter(sec)}
                className="sr-chip-tab"
              >
                {sec}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="sr-chip-tabs">
              {NATURE_FILTERS.map((nf) => (
                <button
                  key={nf.id}
                  type="button"
                  data-active={natureFilter === nf.id}
                  onClick={() => setNatureFilter(nf.id)}
                  className="sr-chip-tab"
                >
                  {nf.label}
                </button>
              ))}
            </div>

            <div className="sr-chip-tabs">
              {(
                [
                  { id: 'all', label: 'Tous' },
                  { id: 'new', label: 'Nouveaux' },
                  { id: 'legacy', label: 'Anciens' },
                  { id: 'partial', label: 'Partiels' },
                  { id: 'planned', label: 'Restants' },
                  { id: 'resources', label: `À fournir (${counts.resourcesNeeded})` },
                  { id: 'missing_graphic', label: `Dessin annexe manquant (${counts.missingGraphic})` },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  data-active={statusFilter === st.id}
                  onClick={() => setStatusFilter(st.id)}
                  className="sr-chip-tab"
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="search-bar" style={{ minWidth: '220px', maxWidth: '260px' }}>
              <Search size={14} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher code, origine, ressource…"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Origine & Journal des implémentations */}
      <section className="sr-card" style={{ overflow: 'hidden' }}>
        <div
          style={{
            padding: '12px 18px',
            background: 'var(--bg-dark)',
            borderBottom: showOriginDocs ? '1px solid var(--border-subtle)' : 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
              Origine des modules &amp; Ce qui a été réalisé
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
              Traçabilité des sources intégrées (ScoutRaider, FRBCistercian, Noto Mayan, Wizpen, Algorithmique, Unicode) et état d’avancement de l’architecture.
            </p>
          </div>
          <button
            type="button"
            className="sr-btn-secondary"
            style={{ height: '28px', fontSize: '11.5px' }}
            onClick={() => setShowOriginDocs((v) => !v)}
          >
            {showOriginDocs ? 'Réduire' : 'Afficher le bilan'}
          </button>
        </div>

        {showOriginDocs && (
          <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ORIGIN_DOCUMENTATION.map((row) => (
                <div
                  key={row.source}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: 'var(--bg-dark)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {row.source}
                    </span>
                    <a
                      href={row.originUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:underline text-[11px]"
                      style={{ color: 'var(--accent-hover)' }}
                    >
                      <span>{row.originLabel}</span>
                      <ExternalLink size={10} />
                    </a>
                  </div>
                  <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {row.done}
                  </p>
                </div>
              ))}
            </div>

            <div
              className="grid grid-cols-1 md:grid-cols-2 gap-3"
              style={{ paddingTop: '6px', borderTop: '1px solid var(--border-subtle)' }}
            >
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: 'var(--surface-tint)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--semantic-green)', marginBottom: '4px' }}>
                  Éditeur &amp; Bibliothèque UI réalisés
                </div>
                <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  Éditeur Notion résultat-seul avec titre multi-lignes (sans sous-titre), infobulle au survol affichant la solution en mode Participant, menus unifiés sur le standard <code className="font-mono">div[role=&quot;menu&quot;]</code> (« Actions sur le texte sélectionné ») avec sous-menus en cascade et paramètres adaptatifs par module (dont la clé <code className="font-mono">MOUSTACHE</code> isolée sur Vigenère), et support complet des thèmes Clair / Sombre / Système.
                </p>
              </div>
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: 'var(--surface-tint)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--semantic-orange)', marginBottom: '4px' }}>
                  Ce qu’il reste à implémenter
                </div>
                <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  Les modules dépendant d’un moteur cartographique GIS complet (tuiles IGN/OSM, calques séparés, carte muette/découpée/miroir, triangulation/trilatération sur carte) et les {counts.resourcesNeeded} alphabets encore en attente de ressource externe (ex. Centaurian, Futurama, Kryptonien…).
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Grouped Documentation List */}
      {grouped.length === 0 ? (
        <div className="sr-card" style={{ padding: '48px 16px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          Aucune entrée ne correspond aux filtres sélectionnés.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {grouped.map(([groupTitle, items]) => (
            <section
              key={groupTitle}
              className="sr-card"
              style={{ overflow: 'hidden' }}
            >
              <div
                style={{
                  padding: '10px 18px',
                  background: 'var(--bg-dark)',
                  borderBottom: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <h2 style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {groupTitle}
                </h2>
                <span className="font-mono tabular-nums" style={{ fontSize: '11.5px', color: 'var(--text-dim)' }}>
                  {items.length} {items.length > 1 ? 'éléments' : 'élément'}
                </span>
              </div>

              <div>
                {items.map((item, itemIdx) => {
                  const sourceAttribution = getModuleSourceAttribution(
                    item.implementedModuleId,
                    item.status,
                  );
                  const entryNature = getCatalogEntryNature(item);
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                      style={{
                        padding: '14px 18px',
                        borderTop: itemIdx > 0 ? '1px solid var(--border-subtle)' : 'none',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                            {item.name}
                          </span>
                          <span style={{ color: 'var(--text-dim)' }} aria-hidden="true">·</span>
                          <span
                            style={{
                              fontSize: '11.5px',
                              fontWeight: 600,
                              color:
                                entryNature === 'algorithmic'
                                  ? 'var(--accent-hover)'
                                  : entryNature === 'graphic'
                                    ? 'var(--semantic-green)'
                                    : 'var(--text-dim)',
                            }}
                          >
                            {formatNatureLabel(entryNature)}
                          </span>
                          <span style={{ color: 'var(--text-dim)' }} aria-hidden="true">·</span>
                          <span style={{ fontSize: '12px', ...statusColorStyle(item) }}>
                            {statusText(item)}
                          </span>
                          <span style={{ color: 'var(--text-dim)' }} aria-hidden="true">·</span>
                          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                            Origine : {sourceAttribution}
                          </span>
                          <span style={{ color: 'var(--text-dim)' }} aria-hidden="true">·</span>
                          <span className="font-mono" style={{ fontSize: '11.5px', color: 'var(--text-dim)' }}>
                            {item.hubResourceType} / {item.dataCapability} / {item.renderType}
                          </span>
                          {item.implementedModuleId && (
                            <>
                              <span style={{ color: 'var(--text-dim)' }} aria-hidden="true">·</span>
                              <span className="font-mono" style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                                [{item.implementedModuleId}]
                              </span>
                            </>
                          )}
                        </div>

                        <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                          {item.implementationNote}
                        </p>

                        {item.requestedResource && (
                          <div
                            style={{
                              marginTop: '4px',
                              padding: '7px 10px',
                              borderRadius: '8px',
                              background: 'var(--surface-tint)',
                              border: '1px solid var(--border-subtle)',
                              fontSize: '11.5px',
                              color: 'var(--text-primary)',
                              display: 'flex',
                              flexWrap: 'wrap',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                          >
                            <span style={{ color: 'var(--semantic-orange)', fontWeight: 700 }}>
                              À fournir · {item.requestedResource.label} :
                            </span>
                            <span style={{ color: 'var(--text-secondary)' }}>
                              {item.requestedResource.hint}
                            </span>
                          </div>
                        )}

                        {item.implementedModuleId &&
                          (() => {
                            const missingSpec = getMissingGraphicAnnexeSpec(item.implementedModuleId);
                            if (!missingSpec) return null;
                            return (
                              <div
                                style={{
                                  marginTop: '4px',
                                  padding: '6px 10px',
                                  borderRadius: '8px',
                                  background: 'var(--bg-dark)',
                                  border: '1px dashed var(--semantic-orange)',
                                  fontSize: '11.5px',
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  alignItems: 'center',
                                  gap: '6px',
                                }}
                              >
                                <span style={{ color: 'var(--semantic-orange)', fontWeight: 700 }}>
                                  Annexe graphique manquante · {missingSpec.expectedDrawing} :
                                </span>
                                <span style={{ color: 'var(--text-secondary)' }}>
                                  {missingSpec.hint}
                                </span>
                              </div>
                            );
                          })()}

                        {item.links.length > 0 && (
                          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                            {item.links.map((lnk) => (
                              <a
                                key={lnk.url + lnk.label}
                                href={lnk.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 hover:underline"
                                style={{ color: 'var(--accent-hover)' }}
                              >
                                <span>{lnk.label}</span>
                                <ExternalLink size={11} />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelectEntry(item.id)}
                          className="sr-btn-secondary"
                        >
                          <Code2 size={13} />
                          <span>Doc &amp; Scaffold</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onInsertIntoEditor(item)}
                          className="sr-btn-primary"
                        >
                          <Plus size={13} />
                          <span>Tester dans l’éditeur</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Hub v2 Documentation & Scaffold Drawer */}
      {selectedEntry &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="sr-popup-backdrop"
            style={{ justifyContent: 'flex-end', padding: 0 }}
            onClick={() => onSelectEntry(null)}
          >
            <aside
              className="sr-dialog-scroll"
              style={{
                width: '100%',
                maxWidth: '620px',
                height: '100%',
                background: 'var(--bg-panel)',
                borderLeft: '1px solid var(--border-strong)',
                overflowY: 'auto',
                padding: '22px',
                display: 'flex',
                flexDirection: 'column',
                gap: '18px',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: '16px',
                  borderBottom: '1px solid var(--border-subtle)',
                  paddingBottom: '14px',
                }}
              >
                <div>
                  <div className="font-mono" style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                    Module Hub v2.0 · src/modules/{getDiscoveredModuleFolder(selectedEntry.implementedModuleId || selectedEntry.id)}/
                  </div>
                  <h2 style={{ margin: '4px 0 0', fontSize: '17px', fontWeight: 600, color: 'var(--text-primary)' }}>
                    {selectedEntry.name}
                  </h2>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    {selectedEntry.section} · {selectedEntry.subsection} ·{' '}
                    <span style={statusColorStyle(selectedEntry)}>
                      {statusText(selectedEntry)}
                    </span>
                    {' · '}
                    <span>{getModuleSourceAttribution(selectedEntry.implementedModuleId, selectedEntry.status)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectEntry(null)}
                  className="btn-icon"
                  aria-label="Fermer"
                >
                  <X size={16} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  {selectedEntry.implementationNote}
                </p>
                {selectedEntry.requestedResource && (
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: 'var(--surface-tint)',
                      border: '1px solid var(--border-subtle)',
                      fontSize: '12px',
                      lineHeight: 1.5,
                    }}
                  >
                    <div style={{ color: 'var(--semantic-orange)', fontWeight: 700, marginBottom: '2px' }}>
                      Ressource à fournir · {selectedEntry.requestedResource.label}
                    </div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      {selectedEntry.requestedResource.hint}
                    </div>
                  </div>
                )}
                {selectedEntry.implementedModuleId &&
                  (() => {
                    const missingSpec = getMissingGraphicAnnexeSpec(selectedEntry.implementedModuleId);
                    if (!missingSpec) return null;
                    return (
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: '8px',
                          background: 'var(--bg-dark)',
                          border: '1px dashed var(--semantic-orange)',
                          fontSize: '12px',
                          lineHeight: 1.5,
                        }}
                      >
                        <div style={{ color: 'var(--semantic-orange)', fontWeight: 700, marginBottom: '2px' }}>
                          Annexe graphique manquante · {missingSpec.expectedDrawing}
                        </div>
                        <div style={{ color: 'var(--text-secondary)' }}>{missingSpec.hint}</div>
                      </div>
                    );
                  })()}
                {selectedEntry.implementedModuleId && (
                  <div
                    className="font-mono"
                    style={{
                      fontSize: '12px',
                      color: 'var(--text-primary)',
                      background: 'var(--bg-dark)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '8px',
                      padding: '8px 12px',
                    }}
                  >
                    Syntaxe éditeur : [{selectedEntry.implementedModuleId}]TEXTE[/
                    {selectedEntry.implementedModuleId}]
                  </div>
                )}
                {selectedEntry.links.length > 0 && (
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                    <span style={{ color: 'var(--text-dim)' }}>Ressources en ligne :</span>
                    {selectedEntry.links.map((lnk) => (
                      <a
                        key={lnk.url + lnk.label}
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:underline"
                        style={{ color: 'var(--accent-hover)' }}
                      >
                        <span>{lnk.label}</span>
                        <ExternalLink size={11} />
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="sr-chip-tabs">
                  <button
                    type="button"
                    data-active={scaffoldTab === 'manifest'}
                    onClick={() => setScaffoldTab('manifest')}
                    className="sr-chip-tab"
                  >
                    manifest.json
                  </button>
                  <button
                    type="button"
                    data-active={scaffoldTab === 'ts'}
                    onClick={() => setScaffoldTab('ts')}
                    className="sr-chip-tab"
                  >
                    index.ts (Scaffold)
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(scaffoldTab)}
                    className="sr-btn-secondary"
                  >
                    {copiedTab === scaffoldTab ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedTab === scaffoldTab ? 'Copié' : 'Copier'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onInsertIntoEditor(selectedEntry);
                      onSelectEntry(null);
                    }}
                    className="sr-btn-primary"
                  >
                    <Plus size={13} />
                    <span>Insérer dans l’éditeur</span>
                  </button>
                </div>
              </div>

              <pre
                className="font-mono"
                style={{
                  fontSize: '12px',
                  background: 'var(--bg-dark)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '10px',
                  padding: '14px',
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                  wordBreak: 'break-word',
                  color: 'var(--text-default)',
                  lineHeight: 1.55,
                }}
              >
                {scaffoldTab === 'manifest' ? manifestCode : tsCode}
              </pre>
            </aside>
          </div>,
          document.body,
        )}
    </div>
  );
}
