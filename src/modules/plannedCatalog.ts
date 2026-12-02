import { DCODE_PLANNED_CATALOG_ENTRIES } from './dcodeCatalogExtension';

export type CatalogSection =
  | 'Cartographiques'
  | 'Uniquement numériques'
  | 'Uniquement alphabétiques'
  | 'Alphanumériques'
  | 'Ajouts proposés';

export type ImplementationStatus = 'implemented' | 'partial' | 'planned';

export type HubResourceType =
  | 'crypto_module'
  | 'map_provider'
  | 'routing_engine'
  | 'path_provider'
  | 'syntax_extension';

export type DataCapability =
  | 'map_path'
  | 'elevation_profile'
  | 'map_overview'
  | 'panoramic_sketch'
  | 'numeric'
  | 'alphabetic'
  | 'alphanumeric'
  | 'symbolic_visual';

export type RenderType = 'text' | 'svg' | 'grid' | 'map' | 'image' | 'canvas';

export type RequestedResourceKind = 'font' | 'github_repo' | 'online_file' | 'api_or_dict';

export interface RequestedResource {
  kind: RequestedResourceKind;
  label: string;
  hint: string;
}

export interface CatalogLink {
  label: string;
  url: string;
}

export interface CatalogEntry {
  id: string;
  name: string;
  section: CatalogSection;
  subsection: string;
  status: ImplementationStatus;
  implementedModuleId?: string;
  implementationNote: string;
  hubResourceType: HubResourceType;
  dataCapability: DataCapability;
  renderType: RenderType;
  pedagogyLevels: string[];
  links: CatalogLink[];
  requestedResource?: RequestedResource;
}

const rawModuleManifestFiles = import.meta.glob('./*/manifest.json', {
  eager: true,
}) as Record<string, { default?: Record<string, any> } & Record<string, any>>;

const DISCOVERED_MANIFEST_MAP = new Map<string, Record<string, any>>();

for (const [globPath, rawMod] of Object.entries(rawModuleManifestFiles)) {
  const folderMatch = globPath.match(/\.\/([^/]+)\/manifest\.json$/);
  if (!folderMatch) continue;
  const folderId = folderMatch[1];
  const data = rawMod?.default ?? rawMod;
  if (!data || typeof data !== 'object') continue;
  if (data.resource_type === 'routing_engine' || data.resource_type === 'path_provider') continue;
  const id = String(data.id || folderId);
  DISCOVERED_MANIFEST_MAP.set(folderId, data);
  if (id !== folderId) DISCOVERED_MANIFEST_MAP.set(id, data);
}

const BASE_SCOUT_CODES_CATALOG: CatalogEntry[] = [
  // ── Cartographiques · Représentations graphiques ──────────────────────────
  {
    id: 'carte_simple',
    name: 'Carte simple (extrait IGN / OSM)',
    section: 'Cartographiques',
    subsection: 'Représentations graphiques',
    status: 'partial',
    implementedModuleId: 'carte_simple',
    implementationNote:
      'Déclaré dans ModuleRegistry (carte_simple / carte_ign) et apercu_carte. Le rendu de tuiles GIS complet est hors éditeur textuel ; le cartouche synoptique est testable ici.',
    hubResourceType: 'map_provider',
    dataCapability: 'map_overview',
    renderType: 'map',
    pedagogyLevels: ['louveteaux', 'seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://www.geoportail.gouv.fr' },
      { label: 'Outil', url: 'https://opentopomap.org' },
    ],
  },
  {
    id: 'gilwell',
    name: 'Croquis Gilwell (ruban de route)',
    section: 'Cartographiques',
    subsection: 'Représentations graphiques',
    status: 'implemented',
    implementedModuleId: 'gilwell',
    implementationNote:
      'Entièrement implémenté dans src/modules/gilwell (GilwellEngine SVG, pagination multi-colonnes, export SVG/PNG 300 DPI).',
    hubResourceType: 'crypto_module',
    dataCapability: 'map_path',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Signes_de_piste' },
      { label: 'Outil', url: 'https://www.openorienteering.org' },
    ],
  },
  {
    id: 'carte_muette',
    name: 'Carte muette ou aveugle',
    section: 'Cartographiques',
    subsection: 'Représentations graphiques',
    status: 'planned',
    implementationNote: 'À implémenter : filtre de suppression de toponymes/légendes sur extrait de carte.',
    hubResourceType: 'map_provider',
    dataCapability: 'map_overview',
    renderType: 'map',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Carte_topographique' },
      { label: 'Outil', url: 'https://qgis.org' },
    ],
  },
  {
    id: 'carte_decoupee',
    name: 'Carte découpée (puzzle / timbres-poste)',
    section: 'Cartographiques',
    subsection: 'Représentations graphiques',
    status: 'planned',
    implementationNote: 'À implémenter : découpage d’emprise cartographique en vignettes mélangées ou rotatives.',
    hubResourceType: 'crypto_module',
    dataCapability: 'map_overview',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://www.geoportail.gouv.fr' },
      { label: 'Outil', url: 'https://caltopo.com' },
    ],
  },
  {
    id: 'carte_miroir',
    name: 'Carte miroir / inversée',
    section: 'Cartographiques',
    subsection: 'Représentations graphiques',
    status: 'planned',
    implementationNote: 'À implémenter : symétrie axiale ou rotation 180° d’un extrait vectoriel ou raster.',
    hubResourceType: 'crypto_module',
    dataCapability: 'map_overview',
    renderType: 'canvas',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Sym%C3%A9trie_axiale' },
      { label: 'Outil', url: 'https://qgis.org' },
    ],
  },
  {
    id: 'profil_altimetrique',
    name: 'Profil altimétrique',
    section: 'Cartographiques',
    subsection: 'Représentations graphiques',
    status: 'implemented',
    implementedModuleId: 'profil_altimetrique',
    implementationNote:
      'Implémenté dans src/modules/profil_altimetrique (calcul D+/D-/min/max et rendu SVG vectoriel).',
    hubResourceType: 'crypto_module',
    dataCapability: 'elevation_profile',
    renderType: 'svg',
    pedagogyLevels: ['louveteaux', 'seconde_classe', 'premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Profil_en_long' },
      { label: 'Outil', url: 'https://gpx.studio' },
    ],
  },

  // ── Cartographiques · Directionnelles et vectorielles ─────────────────────
  {
    id: 'tableau_azimuts_distances',
    name: "Tableau d'azimuts et distances (roadbook vectoriel)",
    section: 'Cartographiques',
    subsection: 'Directionnelles et vectorielles',
    status: 'implemented',
    implementedModuleId: 'tableau_azimuts_distances',
    implementationNote:
      'Implémenté dans src/modules/tableau_azimuts_distances : conversion d’étapes « Azimut / Distance / Repère » en roadbook vectoriel tabulaire et réversible.',
    hubResourceType: 'crypto_module',
    dataCapability: 'map_path',
    renderType: 'grid',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Azimut' },
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
    ],
  },
  {
    id: 'triangulation',
    name: 'Triangulation',
    section: 'Cartographiques',
    subsection: 'Directionnelles et vectorielles',
    status: 'implemented',
    implementedModuleId: 'triangulation',
    implementationNote:
      'Implémenté dans src/modules/triangulation : calcul du point moyen d’intersection de 2–3 relèvements azimutaux depuis des amers visibles avec tracé SVG du chapeau et décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'map_path',
    renderType: 'svg',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Triangulation' },
      { label: 'Outil', url: 'https://caltopo.com' },
    ],
  },
  {
    id: 'navigation_estime',
    name: "Navigation à l'estime pure",
    section: 'Cartographiques',
    subsection: 'Directionnelles et vectorielles',
    status: 'implemented',
    implementedModuleId: 'navigation_estime',
    implementationNote:
      'Implémenté dans src/modules/navigation_estime : calcul de double-pas, durée et cap inversé avec longueur de pas et vitesse configurables.',
    hubResourceType: 'crypto_module',
    dataCapability: 'map_path',
    renderType: 'text',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://en.wikipedia.org/wiki/Dead_reckoning' },
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
    ],
  },
  {
    id: 'systeme_coordonnees_grille',
    name: 'Système de coordonnées (grille / carroyage)',
    section: 'Cartographiques',
    subsection: 'Directionnelles et vectorielles',
    status: 'implemented',
    implementedModuleId: 'systeme_coordonnees_grille',
    implementationNote:
      'Implémenté dans src/modules/systeme_coordonnees_grille : carroyage alphanumérique / métrique A1–F6, rendu SVG de grille avec balises marquées et décodage.',
    hubResourceType: 'crypto_module',
    dataCapability: 'numeric',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Projection_conique_conforme_de_Lambert' },
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
    ],
  },

  // ── Cartographiques · Balisage terrain ────────────────────────────────────
  {
    id: 'parcours_fanions',
    name: 'Parcours à fanions / rubalises',
    section: 'Cartographiques',
    subsection: 'Balisage terrain',
    status: 'implemented',
    implementedModuleId: 'drapeaux',
    implementationNote:
      'Implémenté dans src/modules/drapeaux : fanions colorés vectoriels (SVG) et mode texte avec décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Jeu_de_piste' },
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
    ],
  },
  {
    id: 'piste_froide_signes',
    name: 'Piste froide / signes de piste',
    section: 'Cartographiques',
    subsection: 'Balisage terrain',
    status: 'planned',
    implementationNote: 'À implémenter : bibliothèque SVG des signes de piste traditionnels (suivre, danger, eau, lettre cachée).',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Signes_de_piste' },
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
    ],
  },
  {
    id: 'balisage_reflexe_nocturne',
    name: 'Balisage réflexe / nocturne',
    section: 'Cartographiques',
    subsection: 'Balisage terrain',
    status: 'implemented',
    implementedModuleId: 'balisage_reflexe_nocturne',
    implementationNote:
      'Implémenté dans src/modules/balisage_reflexe_nocturne : codage des lettres en catadioptres nocturnes (4 couleurs × 1 à 9 pastilles) avec mode compact B/R/V/O et décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'text',
    pedagogyLevels: ['seconde_classe', 'premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Jeu_de_piste' },
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
    ],
  },

  // ── Cartographiques · Textuelles et déductives ────────────────────────────
  {
    id: 'roadbook_litteraire',
    name: 'Roadbook littéraire',
    section: 'Cartographiques',
    subsection: 'Textuelles et déductives',
    status: 'implemented',
    implementedModuleId: 'texte_clair',
    implementationNote: 'Implémenté via texte_clair et le moteur narratif de l’éditeur Carnet.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Roadbook' },
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
    ],
  },
  {
    id: 'enigmes_topographiques',
    name: 'Énigmes topographiques simples',
    section: 'Cartographiques',
    subsection: 'Textuelles et déductives',
    status: 'implemented',
    implementedModuleId: 'enigmes_topographiques',
    implementationNote:
      'Implémenté dans src/modules/enigmes_topographiques : fiches structurées toponyme IGN / altitude / cap codant les lettres en acrostiche (1re à 3e lettre) avec décodeur.',
    hubResourceType: 'syntax_extension',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Toponymie' },
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
    ],
  },
  {
    id: 'logigramme_terrain',
    name: "Itinéraire par contraintes d'exclusion (logigramme terrain)",
    section: 'Cartographiques',
    subsection: 'Textuelles et déductives',
    status: 'implemented',
    implementedModuleId: 'logigramme_terrain',
    implementationNote:
      'Implémenté dans src/modules/logigramme_terrain : génération d’indices d’exclusion logiques, matrice SVG [✓ / ✗] et décodeur de déduction.',
    hubResourceType: 'syntax_extension',
    dataCapability: 'alphanumeric',
    renderType: 'svg',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Organigramme_de_programmation' },
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
    ],
  },
  {
    id: 'croquis_panoramique',
    name: "Croquis panoramique (tour d'horizon)",
    section: 'Cartographiques',
    subsection: 'Textuelles et déductives',
    status: 'planned',
    implementationNote:
      'Capacité `panoramic_sketch` déjà prévue dans schema.py du Hub v2 ; module de génération à implémenter.',
    hubResourceType: 'crypto_module',
    dataCapability: 'panoramic_sketch',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Panorama' },
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
    ],
  },

  // ── Cartographiques · Géométriques et mathématiques ───────────────────────
  {
    id: 'trilateration',
    name: 'Trilatération',
    section: 'Cartographiques',
    subsection: 'Géométriques et mathématiques',
    status: 'implemented',
    implementedModuleId: 'trilateration',
    implementationNote:
      'Implémenté dans src/modules/trilateration : intersection géométrique de 3 cercles de distances depuis des amers nommés avec schéma SVG et décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'map_path',
    renderType: 'svg',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Trilat%C3%A9ration' },
      { label: 'Outil', url: 'https://caltopo.com' },
    ],
  },
  {
    id: 'itineraire_polaire',
    name: 'Itinéraire polaire / coordonnées relatives',
    section: 'Cartographiques',
    subsection: 'Géométriques et mathématiques',
    status: 'implemented',
    implementedModuleId: 'itineraire_polaire',
    implementationNote:
      'Implémenté dans src/modules/itineraire_polaire : conversion de couples cartésiens/relatifs en coordonnées polaires (r m, θ°) avec rose polaire SVG et décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'map_path',
    renderType: 'svg',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Coordonn%C3%A9es_polaires' },
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
    ],
  },
  {
    id: 'methode_point_reference',
    name: 'Méthode du point de référence',
    section: 'Cartographiques',
    subsection: 'Géométriques et mathématiques',
    status: 'implemented',
    implementedModuleId: 'methode_point_reference',
    implementationNote:
      'Implémenté dans src/modules/methode_point_reference : encodage et décodage de vecteurs relatifs (ΔX Est, ΔY Nord) par rapport à un point de repère nommé.',
    hubResourceType: 'crypto_module',
    dataCapability: 'map_path',
    renderType: 'text',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
      { label: 'Outil 2', url: 'https://caltopo.com' },
    ],
  },
  {
    id: 'trace_gisement_xy',
    name: 'Tracé par gisement / coordonnées orthogonales (X, Y)',
    section: 'Cartographiques',
    subsection: 'Géométriques et mathématiques',
    status: 'implemented',
    implementedModuleId: 'trace_gisement_xy',
    implementationNote:
      'Implémenté dans src/modules/trace_gisement_xy : projection orthogonale (ΔX Est, ΔY Nord et cumul X/Y) depuis des segments azimut/distance avec décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'map_path',
    renderType: 'grid',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Coordonn%C3%A9es_cart%C3%A9siennes' },
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
    ],
  },
  {
    id: 'croquis_angles_internes',
    name: "Croquis d'itinéraire par angles internes (polygone ouvert)",
    section: 'Cartographiques',
    subsection: 'Géométriques et mathématiques',
    status: 'implemented',
    implementedModuleId: 'croquis_angles_internes',
    implementationNote:
      'Implémenté dans src/modules/croquis_angles_internes : conversion de caps en déflexions relatives Gauche/Droite (polygone ouvert sans boussole), schéma SVG et décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'map_path',
    renderType: 'svg',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Polygone' },
      { label: 'Outil', url: 'https://caltopo.com' },
    ],
  },

  // ── Cartographiques · Cartes altérées ou filtrées ─────────────────────────
  {
    id: 'carte_calques_separes',
    name: 'Carte par calques séparés',
    section: 'Cartographiques',
    subsection: 'Cartes altérées ou filtrées',
    status: 'planned',
    implementationNote: 'À implémenter : séparation hydrographie / courbes de niveau / chemins sur feuilles calques.',
    hubResourceType: 'map_provider',
    dataCapability: 'map_overview',
    renderType: 'svg',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Syst%C3%A8me_d%27information_g%C3%A9ographique' },
      { label: 'Outil', url: 'https://qgis.org' },
    ],
  },
  {
    id: 'carte_negatif',
    name: 'Carte en négatif / noir et blanc haut contraste',
    section: 'Cartographiques',
    subsection: 'Cartes altérées ou filtrées',
    status: 'planned',
    implementationNote: 'À implémenter : filtre de rendu haut contraste / inversion chromatique sur extrait.',
    hubResourceType: 'map_provider',
    dataCapability: 'map_overview',
    renderType: 'canvas',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Carte_topographique' },
      { label: 'Outil', url: 'https://qgis.org' },
    ],
  },
  {
    id: 'grille_occupation_pixel_map',
    name: "Grille d'occupation / matrice binaire (pixel map)",
    section: 'Cartographiques',
    subsection: 'Cartes altérées ou filtrées',
    status: 'implemented',
    implementedModuleId: 'grille_occupation_pixel_map',
    implementationNote:
      'Implémenté dans src/modules/grille_occupation_pixel_map : matrice binaire d’occupation (# dense / . libre) codée par grille 5 colonnes, rendu SVG et décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'map_overview',
    renderType: 'svg',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Pixel' },
      { label: 'Outil', url: 'https://qgis.org' },
    ],
  },
  {
    id: 'carte_anamorphosee',
    name: 'Carte anamorphosée (schéma topologique)',
    section: 'Cartographiques',
    subsection: 'Cartes altérées ou filtrées',
    status: 'implemented',
    implementedModuleId: 'carte_anamorphosee',
    implementationNote:
      'Implémenté dans src/modules/carte_anamorphosee : schéma topologique octilinéaire à 45° type plan de métro préservant les correspondances entre carrefours et décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'map_path',
    renderType: 'svg',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Anamorphose_cartographique' },
      { label: 'Outil', url: 'https://qgis.org' },
    ],
  },

  // ── Cartographiques · Sensorielles et d'observation ───────────────────────
  {
    id: 'roadbook_photographique',
    name: 'Roadbook photographique',
    section: 'Cartographiques',
    subsection: 'Sensorielles et d’observation',
    status: 'planned',
    implementationNote: 'À implémenter : séquence de vignettes photo géolocalisées aux carrefours.',
    hubResourceType: 'syntax_extension',
    dataCapability: 'symbolic_visual',
    renderType: 'image',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Roadbook' },
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
    ],
  },
  {
    id: 'profil_vegetal_pedologique',
    name: 'Itinéraire par profil végétal et pédologique',
    section: 'Cartographiques',
    subsection: 'Sensorielles et d’observation',
    status: 'implemented',
    implementedModuleId: 'profil_vegetal_pedologique',
    implementationNote:
      'Implémenté dans src/modules/profil_vegetal_pedologique : succession de formations végétales (Aulnaie…Zostéraie) et d’horizons pédologiques en fiches texte réversibles ou coupe stratigraphique SVG.',
    hubResourceType: 'syntax_extension',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/P%C3%A9dologie' },
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
    ],
  },
  {
    id: 'navigation_astronomique_solaire',
    name: "Navigation astronomique / solaire (cadran d'ombres)",
    section: 'Cartographiques',
    subsection: 'Sensorielles et d’observation',
    status: 'implemented',
    implementedModuleId: 'navigation_astronomique_solaire',
    implementationNote:
      'Implémenté dans src/modules/navigation_astronomique_solaire : calcul d’azimut solaire et d’ombre portée (+180°) selon fuseau et hémisphère, cadran SVG et décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'map_path',
    renderType: 'svg',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Orientation_(g%C3%A9ographie)' },
      { label: 'Outil', url: 'https://stellarium-web.org' },
    ],
  },
  {
    id: 'itineraire_chronometre',
    name: 'Itinéraire chronométré (tableau de marche)',
    section: 'Cartographiques',
    subsection: 'Sensorielles et d’observation',
    status: 'implemented',
    implementedModuleId: 'itineraire_chronometre',
    implementationNote:
      'Implémenté dans src/modules/itineraire_chronometre : calcul d’horaires de passage via la règle de Naismith (vitesse de marche et heure de départ configurables) avec décodage.',
    hubResourceType: 'crypto_module',
    dataCapability: 'elevation_profile',
    renderType: 'grid',
    pedagogyLevels: ['seconde_classe', 'premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: "https://en.wikipedia.org/wiki/Naismith's_rule" },
      { label: 'Outil', url: 'https://gpx.studio' },
    ],
  },

  // ── Cartographiques · Interactives et conditionnelles ─────────────────────
  {
    id: 'arbre_decision',
    name: 'Arbre de décision',
    section: 'Cartographiques',
    subsection: 'Interactives et conditionnelles',
    status: 'implemented',
    implementedModuleId: 'arbre_decision',
    implementationNote:
      'Implémenté dans src/modules/arbre_decision : codage binaire Gauche/Droite (Oui/Non) en embranchements conditionnels avec arbre SVG et décodeur.',
    hubResourceType: 'syntax_extension',
    dataCapability: 'alphabetic',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Livre-jeu' },
      { label: 'Outil', url: 'https://twinery.org' },
    ],
  },
  {
    id: 'parcours_balises_miroirs',
    name: 'Parcours à balises miroirs',
    section: 'Cartographiques',
    subsection: 'Interactives et conditionnelles',
    status: 'implemented',
    implementedModuleId: 'parcours_balises_miroirs',
    implementationNote:
      'Implémenté dans src/modules/parcours_balises_miroirs : transformation et décodage de vecteurs sous symétrie N-S, E-O ou centrale avec tracé SVG comparatif.',
    hubResourceType: 'crypto_module',
    dataCapability: 'map_path',
    renderType: 'svg',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: "https://fr.wikipedia.org/wiki/Course_d'orientation" },
      { label: 'Outil', url: 'https://www.openorienteering.org' },
    ],
  },
  {
    id: 'itineraire_boucle_fermee',
    name: 'Itinéraire en boucle fermée (cheminement aveugle)',
    section: 'Cartographiques',
    subsection: 'Interactives et conditionnelles',
    status: 'implemented',
    implementedModuleId: 'itineraire_boucle_fermee',
    implementationNote:
      'Implémenté dans src/modules/itineraire_boucle_fermee : contrôle de fermeture vectorielle, calcul de l’écart résiduel / cap de retour et tracé SVG.',
    hubResourceType: 'crypto_module',
    dataCapability: 'map_path',
    renderType: 'svg',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: "https://fr.wikipedia.org/wiki/Course_d'orientation" },
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
    ],
  },

  // ── Uniquement numériques ─────────────────────────────────────────────────
  {
    id: 'cesar_numerique',
    name: 'César numérique',
    section: 'Uniquement numériques',
    subsection: 'Chiffrement numérique',
    status: 'implemented',
    implementedModuleId: 'cesar_numerique',
    implementationNote: 'Implémenté dans src/modules/cesar_numerique : décalage modulo 10 configurable avec encodage et décodage.',
    hubResourceType: 'crypto_module',
    dataCapability: 'numeric',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Chiffrement_par_d%C3%A9calage' },
      { label: 'Outil', url: 'https://www.dcode.fr/caesar-cipher' },
    ],
  },
  {
    id: 'substitution_mot_cle_10',
    name: 'Substitution par mot-clé (10 lettres)',
    section: 'Uniquement numériques',
    subsection: 'Chiffrement numérique',
    status: 'implemented',
    implementedModuleId: 'substitution_mot_cle_10',
    implementationNote: 'Implémenté dans src/modules/substitution_mot_cle_10 : associe 10 lettres uniques d’un mot-clé (CHARLESTON) aux chiffres 0–9 avec décodage.',
    hubResourceType: 'crypto_module',
    dataCapability: 'numeric',
    renderType: 'text',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Chiffrement_par_substitution' },
      { label: 'Outil', url: 'https://www.dcode.fr/monoalphabetic-substitution' },
    ],
  },
  {
    id: 'complement_a_9',
    name: 'Complément à 9',
    section: 'Uniquement numériques',
    subsection: 'Chiffrement numérique',
    status: 'implemented',
    implementedModuleId: 'complement_a_9',
    implementationNote: 'Implémenté dans src/modules/complement_a_9 : transformation involutive d → 9 - d sur chaque chiffre.',
    hubResourceType: 'crypto_module',
    dataCapability: 'numeric',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://en.wikipedia.org/wiki/Method_of_complements' },
      { label: 'Outil', url: 'https://www.dcode.fr/monoalphabetic-substitution' },
    ],
  },
  {
    id: 'code_telephone_t9',
    name: 'Téléphone (T9 / multi-tap)',
    section: 'Uniquement numériques',
    subsection: 'Chiffrement numérique',
    status: 'implemented',
    implementedModuleId: 'code_telephone_t9',
    implementationNote: 'Implémenté dans src/modules/telephone_t9 : frappes clavier téléphonique (A=2, B=22...) préservant chiffres [0-9] et ponctuation avec décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://en.wikipedia.org/wiki/Multi-tap' },
      { label: 'Outil', url: 'https://www.dcode.fr/t9-cipher' },
      { label: 'Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  {
    id: 'systeme_majeur',
    name: 'Système Majeur',
    section: 'Uniquement numériques',
    subsection: 'Chiffrement numérique',
    status: 'implemented',
    implementedModuleId: 'systeme_majeur',
    implementationNote: 'Implémenté dans src/modules/systeme_majeur : analyseur phonétique français des consonnes (ch/sh→6, ph→8, gn→2, c/g doux, qu, x) et décodage chiffres ↔ consonnes.',
    hubResourceType: 'crypto_module',
    dataCapability: 'numeric',
    renderType: 'text',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://en.wikipedia.org/wiki/Mnemonic_major_system' },
      { label: 'Outil', url: 'https://apps.apple.com/sc/app/numzi/id1036895529' },
    ],
  },
  {
    id: 'cistercien',
    name: 'Numération cistercienne',
    section: 'Uniquement numériques',
    subsection: 'Chiffrement numérique',
    status: 'implemented',
    implementedModuleId: 'cistercien',
    implementationNote:
      'Implémenté dans src/modules/cistercien via la police FRBCistercian (PUA U+100002..U+100026) avec rendu SVG vectoriel et décodeur 0–9999.',
    hubResourceType: 'crypto_module',
    dataCapability: 'numeric',
    renderType: 'svg',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://en.wikipedia.org/wiki/Cistercian_numerals' },
      { label: 'Outil', url: 'https://www.dcode.fr/cistercian-numbers' },
      { label: 'Repo FRBCistercian', url: 'https://github.com/ctrlcctrlv/FRBCistercian' },
      { label: 'Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
    ],
  },

  // ── Uniquement alphabétiques ──────────────────────────────────────────────
  {
    id: 'cesar_rot13',
    name: 'César & ROT13',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'cesar_rot13',
    implementationNote:
      'Implémenté dans src/modules/cesar_rot13 avec décalage configurable (ROT13 = +13 par défaut) et décodage, en complément d’avocat (+10) et cassis (+21).',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Chiffrement_par_d%C3%A9calage' },
      { label: 'Outil', url: 'https://www.dcode.fr/rot-13-cipher' },
      { label: 'Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  {
    id: 'avocat',
    name: 'Avocat (A = K, +10)',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'avocat',
    implementationNote:
      'Module ScoutRaider d’origine (src/modules/avocat) : chiffrement de César avec décalage par défaut +10 (A → K) et décodage.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Chiffrement_par_d%C3%A9calage' },
      { label: 'Outil', url: 'https://www.dcode.fr/caesar-cipher' },
    ],
  },
  {
    id: 'cassis',
    name: 'Cassis (K = 6, +21)',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'cassis',
    implementationNote:
      'Module ScoutRaider d’origine (src/modules/cassis) : chiffrement de César avec décalage par défaut +21 (K → F / 6) et décodage.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Chiffrement_par_d%C3%A9calage' },
      { label: 'Outil', url: 'https://www.dcode.fr/caesar-cipher' },
    ],
  },
  {
    id: 'vigenere',
    name: 'Vigenère',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'vigenere',
    implementationNote: 'Implémenté dans src/modules/vigenere avec encodage, décodage et table annexe (couvre également le principe polyalphabétique de Best Codes 2).',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'grid',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Chiffre_de_Vigen%C3%A8re' },
      { label: 'Outil', url: 'https://www.dcode.fr/vigenere-cipher' },
      { label: 'Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
      { label: 'Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
    ],
  },
  {
    id: 'playfair',
    name: 'Playfair',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'playfair',
    implementationNote: 'Implémenté dans src/modules/playfair : chiffrement/déchiffrement par digrammes sur grille 5×5 à mot-clé.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'grid',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Chiffre_de_Playfair' },
      { label: 'Outil', url: 'https://www.dcode.fr/playfair-cipher' },
    ],
  },
  {
    id: 'templier',
    name: 'Chiffre des Templiers (croix de Malte)',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'templier',
    implementationNote: 'Implémenté dans src/modules/templier : croix de Malte en SVG vectoriel par défaut (+ police TemplarsCipherPlus) et décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://www.dcode.fr/templars-cipher' },
      { label: 'Police', url: 'https://www.dafont.com/search.php?q=templar' },
      { label: 'Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
    ],
  },
  {
    id: 'sceau_templiers',
    name: 'Sceau des Templiers (Pigpen)',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'sceau_templiers',
    implementationNote: 'Implémenté dans src/modules/sceau_templiers : trois grilles 2×3 (sans repère, ○, △), croix S–V et symboles W–Z / α en SVG.',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://www.dcode.fr/chiffre-templiers' },
    ],
  },
  {
    id: 'pigpen',
    name: 'Chiffre des francs-maçons (Pigpen)',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'pigpen',
    implementationNote:
      'Implémenté dans src/modules/pigpen en SVG vectoriel : deux grilles # (A–I, J–R à point) et deux croix × (S–V, W–Z à point).',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Chiffre_des_francs-ma%C3%A7ons' },
      { label: 'Police', url: 'https://www.dafont.com/search.php?q=pigpen' },
      { label: 'Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  {
    id: 'wizpen',
    name: 'Chiffre Wizpen (Morgan Jones)',
    section: 'Alphanumériques',
    subsection: 'Chiffres symboliques & polices dédiées',
    status: 'implemented',
    implementedModuleId: 'wizpen',
    implementationNote:
      'Implémenté dans src/modules/wizpen : forme compacte collée (ou espacée), 1/2 points (a–r / A–R), S–Z diagonales et chiffres 0–9 en négatif (SVG & police OTF/TTF).',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Repo Wizpen', url: 'https://github.com/numinit/wizpen' },
    ],
  },
  {
    id: 'polybe_5x5',
    name: 'Carré de Polybe',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'polybe',
    implementationNote: 'Implémenté dans src/modules/polybe (grilles 5×5 et étendue 6×6, couvrant aussi The Grid Code).',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'grid',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Carr%C3%A9_de_Polybe' },
      { label: 'Outil', url: 'https://www.dcode.fr/polybius-cipher' },
      { label: 'Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
    ],
  },
  {
    id: 'affine',
    name: 'Affine',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'affine',
    implementationNote: 'Implémenté dans src/modules/affine : E(x) = (ax + b) mod 26 avec validation pgcd(a, 26) = 1 et inverse modulaire.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Chiffre_affine' },
      { label: 'Outil', url: 'https://www.dcode.fr/affine-cipher' },
    ],
  },
  {
    id: 'atbash',
    name: 'Atbash',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'atbash',
    implementationNote: 'Implémenté dans src/modules/atbash : miroir alphabétique involutif A↔Z, B↔Y, C↔X.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Atbash' },
      { label: 'Outil', url: 'https://www.dcode.fr/atbash-cipher' },
      { label: 'Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  {
    id: 'semaphore',
    name: 'Sémaphore',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'semaphore',
    implementationNote:
      'Implémenté dans src/modules/semaphore : postures vectorielles SVG + les 15 fontes OpenType CTAN semaphor (pilier, point central, bonhomme × 5 styles), chiffres 0–9 ($ … #) et signaux de contrôle (~ . *).',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'CTAN · semaphor (Vít Zýka)', url: 'https://ctan.org/pkg/semaphor' },
      { label: 'Explication', url: 'https://scoutresources.org.uk/codes/codes_semaphore.html' },
      { label: 'Outil', url: 'https://www.dcode.fr/semaphore-flag' },
    ],
  },
  {
    id: 'rosicrucien',
    name: 'Rosicrucien',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'rosicrucien',
    implementationNote: 'Implémenté dans src/modules/rosicrucien : grille unique 3×3 à 3 lettres par case identifiées par la position du point (gauche/centre/droite) en SVG.',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://www.dcode.fr/rosicrucian-cipher' },
      { label: 'Police', url: 'https://www.dafont.com/search.php?q=rosicrucian' },
      { label: 'Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  {
    id: 'bacon',
    name: 'Bilitère de Francis Bacon',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'bacon',
    implementationNote: 'Implémenté dans src/modules/bacon : encodage/décodage binaire sur 5 bits A/B par lettre.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: "https://en.wikipedia.org/wiki/Bacon's_cipher" },
      { label: 'Outil', url: 'https://www.dcode.fr/bacon-cipher' },
      { label: 'Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  {
    id: 'dancing_men',
    name: 'Dancing Men (hommes dansants)',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'dancing_men',
    implementationNote:
      'Implémenté dans src/modules/dancing_men : glyphes vectoriels SVG (extraits de GL-DancingMen) et police OTF/TTF, convention des drapeaux de fin de mot (Sherlock Holmes) et chiffres 0–9.',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Police · GL-DancingMen (FontSpace)', url: 'https://www.fontspace.com/gl-dancing-men-font-f4024' },
      { label: 'Explication', url: 'https://www.boxentriq.com/code-breaking/dancing-men-cipher' },
    ],
  },
  {
    id: 'runes_futhark',
    name: 'Runes (Futhark)',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'runes_futhark',
    implementationNote: 'Implémenté dans src/modules/runes_futhark : Elder Futhark authentique (24 runes ᚠ–ᛟ, digrammes th/ng/ei/qu/x) et mode réversible 1:1 avec décodeur (couvre les runes germaniques / The Hobbit).',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'text',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://www.boxentriq.com/code-breaking/elder-futhark' },
      { label: 'Police', url: 'https://www.dafont.com/search.php?q=futhark' },
      { label: 'Movie Codes', url: 'https://www.instructables.com/Movie-Codes/' },
    ],
  },
  {
    id: 'ogham',
    name: 'Ogham',
    section: 'Uniquement alphabétiques',
    subsection: 'Substitution & transposition alphabétique',
    status: 'implemented',
    implementedModuleId: 'ogham',
    implementationNote: 'Implémenté dans src/modules/ogham : Unicode Ogham (ᚁ–᚜), modes réversible et phonétique Forfeda avec plumes optionnelles.',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'text',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Ogam' },
      { label: 'Police', url: 'https://www.dafont.com/search.php?q=ogham' },
    ],
  },

  // ── Alphanumériques ───────────────────────────────────────────────────────
  {
    id: 'morse',
    name: 'Morse',
    section: 'Alphanumériques',
    subsection: 'Codes alphanumériques',
    status: 'implemented',
    implementedModuleId: 'morse',
    implementationNote:
      'Implémenté dans src/modules/morse : rendu Unicode natif (· −) par défaut, option ASCII (. -) et police morse.ttf, ponctuation internationale et décodeur bidirectionnel.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe', 'premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Code_Morse' },
      { label: 'Outil', url: 'https://www.dcode.fr/morse-code' },
      { label: 'Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  {
    id: 'polybe',
    name: 'Carré de Polybe étendu 6×6',
    section: 'Alphanumériques',
    subsection: 'Codes alphanumériques',
    status: 'implemented',
    implementedModuleId: 'polybe',
    implementationNote: 'Implémenté dans src/modules/polybe : grilles 6×6 (A–Z, 0–9) et 5×5 (I=J) avec séparateur de mots et décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'grid',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Carr%C3%A9_de_Polybe' },
      { label: 'Outil', url: 'https://www.dcode.fr/polybius-cipher' },
    ],
  },
  {
    id: 'adfgvx',
    name: 'ADFGVX',
    section: 'Alphanumériques',
    subsection: 'Codes alphanumériques',
    status: 'implemented',
    implementedModuleId: 'adfgvx',
    implementationNote: 'Implémenté dans src/modules/adfgvx : substitution 6×6 (A,D,F,G,V,X) suivie d’une transposition par mot-clé avec décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'grid',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Chiffre_ADFGVX' },
      { label: 'Outil', url: 'https://www.dcode.fr/adfgvx-cipher' },
    ],
  },
  {
    id: 'braille',
    name: 'Alphabet Braille',
    section: 'Alphanumériques',
    subsection: 'Codes alphanumériques',
    status: 'implemented',
    implementedModuleId: 'braille',
    implementationNote: 'Implémenté dans src/modules/braille : Unicode Braille (⠁–⠿), préfixe numérique ⠼, indicateur de lettre ⠰ et accents français officiels.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Braille' },
      { label: 'Outil', url: 'https://www.boxentriq.com/code-breaking/braille' },
      { label: 'Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  {
    id: 'tap_code',
    name: 'Tap (Knock)',
    section: 'Alphanumériques',
    subsection: 'Codes alphanumériques',
    status: 'implemented',
    implementedModuleId: 'tap_code',
    implementationNote: 'Implémenté dans src/modules/tap : couples de coups (· ·) ou coordonnées numériques sur carré 5×5 avec chiffres et ponctuation préservés.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://www.boxentriq.com/code-breaking/tap-code' },
      { label: 'Outil', url: 'https://www.dcode.fr/tap-code-cipher' },
      { label: 'Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  {
    id: 'base32_base64',
    name: 'Base32 / Base64',
    section: 'Alphanumériques',
    subsection: 'Codes alphanumériques',
    status: 'implemented',
    implementedModuleId: 'base32_base64',
    implementationNote: 'Implémenté dans src/modules/base32_base64 : encodeur et décodeur UTF-8 ↔ Base64 et RFC 4648 Base32.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'text',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Base64' },
      { label: 'Outil Base64', url: 'https://www.dcode.fr/base-64-encoding' },
      { label: 'Outil Base32', url: 'https://www.dcode.fr/base-32-encoding' },
    ],
  },
  {
    id: 'alphabet_nato',
    name: 'Alphabet phonétique OTAN',
    section: 'Alphanumériques',
    subsection: 'Codes alphanumériques',
    status: 'implemented',
    implementedModuleId: 'maritime',
    implementationNote:
      'Implémenté dans src/modules/maritime via NATO_MAP et encodeMaritime().nato_tokens (Alpha, Bravo, Nadazero...) avec décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Alphabet_radiot%C3%A9l%C3%A9phonique_international' },
      { label: 'Outil', url: 'https://www.dcode.fr/nato-phonetic-alphabet' },
    ],
  },
  {
    id: 'maritime',
    name: 'Pavillons maritimes (ICS)',
    section: 'Alphanumériques',
    subsection: 'Codes alphanumériques',
    status: 'implemented',
    implementedModuleId: 'maritime',
    implementationNote: 'Implémenté dans src/modules/maritime : 36 pavillons ICS en SVG couleur vectoriel par défaut (+ mode OTAN et police mari-01.ttf).',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://www.boxentriq.com/code-breaking/international-code-of-signals' },
      { label: 'Outil', url: 'https://www.dcode.fr/maritime-signals-code' },
    ],
  },

  // ── Ajouts proposés · Cartographiques ─────────────────────────────────────
  {
    id: 'plus_codes',
    name: 'Plus Codes (Open Location Code)',
    section: 'Ajouts proposés',
    subsection: 'Cartographiques',
    status: 'implemented',
    implementedModuleId: 'plus_codes',
    implementationNote:
      'Implémenté dans src/modules/plus_codes : encodeur/décodeur Open Location Code pur (base 20, précision 10 ou 11 caractères) pour coordonnées lat/lon.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'text',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://en.wikipedia.org/wiki/Open_Location_Code' },
      { label: 'Outil', url: 'https://plus.codes' },
    ],
  },
  {
    id: 'grille_mgrs_utm',
    name: 'Grille MGRS / UTM',
    section: 'Ajouts proposés',
    subsection: 'Cartographiques',
    status: 'implemented',
    implementedModuleId: 'grille_mgrs_utm',
    implementationNote:
      'Implémenté dans src/modules/grille_mgrs_utm : projection WGS84 ↔ UTM et grille militaire MGRS (précision configurable) avec décodeur inverse.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'text',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Syst%C3%A8me_de_r%C3%A9f%C3%A9rence_de_la_grille_militaire' },
      { label: 'Outil', url: 'https://www.geoportail.gouv.fr' },
    ],
  },
  {
    id: 'what3words',
    name: 'what3words',
    section: 'Ajouts proposés',
    subsection: 'Cartographiques',
    status: 'planned',
    implementationNote: 'En attente de ressource : liste de mots officielle / fichier en ligne ou dépôt GitHub de résolution what3words.',
    hubResourceType: 'path_provider',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/What3words' },
      { label: 'Outil', url: 'https://what3words.com' },
    ],
    requestedResource: {
      kind: 'api_or_dict',
      label: 'Fichier de mots / repo',
      hint: 'Fournir un fichier en ligne de lexique what3words ou un lien GitHub compatible.',
    },
  },

  // ── Ajouts proposés · Numériques ──────────────────────────────────────────
  {
    id: 'binaire',
    name: 'Binaire',
    section: 'Ajouts proposés',
    subsection: 'Numériques',
    status: 'implemented',
    implementedModuleId: 'binaire',
    implementationNote: 'Implémenté dans src/modules/binaire : encodage et décodage UTF-8 sur octets 8 bits.',
    hubResourceType: 'crypto_module',
    dataCapability: 'numeric',
    renderType: 'text',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Syst%C3%A8me_binaire' },
      { label: 'Outil', url: 'https://www.dcode.fr/binary-code' },
      { label: 'Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  {
    id: 'chiffres_romains',
    name: 'Chiffres romains',
    section: 'Ajouts proposés',
    subsection: 'Numériques',
    status: 'implemented',
    implementedModuleId: 'chiffres_romains',
    implementationNote: 'Implémenté dans src/modules/chiffres_romains : conversion bidirectionnelle nombres 1–3999 ↔ notation romaine avec validation canonique (préserve les mots comme IL/MIDI).',
    hubResourceType: 'crypto_module',
    dataCapability: 'numeric',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Num%C3%A9ration_romaine' },
      { label: 'Outil', url: 'https://www.dcode.fr/roman-numerals' },
    ],
  },
  {
    id: 'maya',
    name: 'Numération maya',
    section: 'Ajouts proposés',
    subsection: 'Numériques',
    status: 'implemented',
    implementedModuleId: 'maya',
    implementationNote:
      'Implémenté dans src/modules/maya en base 20 via Noto Sans Mayan Numerals (U+1D2E0..U+1D2F3), rendu SVG vertical empilé et décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'numeric',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Num%C3%A9ration_maya' },
      { label: 'Outil', url: 'https://www.dcode.fr/mayan-numerals' },
      { label: 'Police Noto', url: 'https://fonts.google.com/noto/specimen/Noto+Sans+Mayan+Numerals' },
    ],
  },

  // ── Ajouts proposés · Alphabétiques ───────────────────────────────────────
  {
    id: 'scytale',
    name: 'Scytale',
    section: 'Ajouts proposés',
    subsection: 'Alphabétiques',
    status: 'implemented',
    implementedModuleId: 'scytale',
    implementationNote: 'Implémenté dans src/modules/scytale : transposition en colonnes selon le nombre de faces du bâton (avec décodeur).',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'grid',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Scytale' },
      { label: 'Outil', url: 'https://www.dcode.fr/scytale-cipher' },
      { label: 'Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  {
    id: 'rail_fence',
    name: 'Zigzag (Rail Fence)',
    section: 'Ajouts proposés',
    subsection: 'Alphabétiques',
    status: 'implemented',
    implementedModuleId: 'rail_fence',
    implementationNote: 'Implémenté dans src/modules/rail_fence : transposition en dents de scie sur N rails configurables (avec décodeur).',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Chiffre_par_transposition' },
      { label: 'Outil', url: 'https://www.dcode.fr/rail-fence-cipher' },
      { label: 'Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
    ],
  },
  {
    id: 'bifide',
    name: 'Bifide',
    section: 'Ajouts proposés',
    subsection: 'Alphabétiques',
    status: 'implemented',
    implementedModuleId: 'bifide',
    implementationNote: 'Implémenté dans src/modules/bifide : chiffre de Delastelle combinant carré de Polybe 5×5 et fractionnement par période.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'grid',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Chiffre_bifide' },
      { label: 'Outil', url: 'https://www.dcode.fr/bifid-cipher' },
      { label: 'Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
    ],
  },
  {
    id: 'hexahue',
    name: 'Alphabet Hexahue',
    section: 'Ajouts proposés',
    subsection: 'Alphabétiques',
    status: 'implemented',
    implementedModuleId: 'hexahue',
    implementationNote:
      'Implémenté dans src/modules/hexahue : blocs chromatiques 2×3 à 6 couleurs (A–Z, 0–9, ., ,, espace noir _ ou blanc) extraits de hexahue.colr.ttf (COLR/CPAL) en SVG couleur et mode police.',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Explication', url: 'https://www.boxentriq.com/code-breaking/hexahue' },
      { label: 'Outil', url: 'https://www.dcode.fr/hexahue-cipher' },
    ],
  },
  {
    id: 'alphabet_grec',
    name: 'Alphabet grec',
    section: 'Ajouts proposés',
    subsection: 'Alphabétiques',
    status: 'implemented',
    implementedModuleId: 'alphabet_grec',
    implementationNote: 'Implémenté dans src/modules/alphabet_grec : grec Unicode authentique (Α–Ω, ς final, digrammes θ/φ/ψ/χ/ξ en mode phonétique et table 1:1 réversible).',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://www.boxentriq.com/code-breaking/greek-alphabet' },
      { label: 'Police', url: 'https://fonts.google.com/?subset=greek' },
    ],
  },

  // ── Ajouts proposés · Alphanumériques ─────────────────────────────────────
  {
    id: 'a1z26',
    name: 'A1Z26 (lettres ↔ numéros)',
    section: 'Ajouts proposés',
    subsection: 'Alphanumériques',
    status: 'implemented',
    implementedModuleId: 'a1z26',
    implementationNote: 'Implémenté dans src/modules/a1z26 : rang alphabétique A=1..Z=26 avec encodage et décodage.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Chiffrement_par_substitution' },
      { label: 'Outil', url: 'https://www.dcode.fr/letter-number-cipher' },
      { label: 'Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  {
    id: 'code_horloge',
    name: 'Horloge (Clock)',
    section: 'Ajouts proposés',
    subsection: 'Alphanumériques',
    status: 'implemented',
    implementedModuleId: 'code_horloge',
    implementationNote: 'Implémenté dans src/modules/horloge : correspondance 01h–24h et 00h15/00h30 ↔ lettres avec décodage.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'text',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [{ label: 'Outil', url: 'https://www.dcode.fr/clock-cipher' }],
  },
  {
    id: 'hexadecimal_ascii',
    name: 'Hexadécimal / ASCII',
    section: 'Ajouts proposés',
    subsection: 'Alphanumériques',
    status: 'implemented',
    implementedModuleId: 'hexadecimal_ascii',
    implementationNote: 'Implémenté dans src/modules/hexadecimal_ascii : conversion bidirectionnelle texte UTF-8 ↔ octets hexadécimaux (base 16 ; couvre ASCII hexadécimal).',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'text',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/American_Standard_Code_for_Information_Interchange' },
      { label: 'Outil', url: 'https://www.dcode.fr/ascii-code' },
      { label: 'Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },

  // ── Ajouts proposés · Best Codes (Instructables) ──────────────────────────
  {
    id: 'transposition_colonnes',
    name: 'Transposition par colonnes',
    section: 'Ajouts proposés',
    subsection: 'Best Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'transposition_colonnes',
    implementationNote:
      'Implémenté dans src/modules/transposition_colonnes : écriture en lignes sous mot-clé configurable et lecture par ordre alphabétique des colonnes avec décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'grid',
    pedagogyLevels: ['seconde_classe', 'premiere_classe', 'raider'],
    links: [
      { label: 'Instructables · Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
      { label: 'Outil', url: 'https://www.dcode.fr/columnar-transposition-cipher' },
    ],
  },
  {
    id: 'combination_cipher',
    name: 'Sur-chiffrement combiné multi-couches',
    section: 'Ajouts proposés',
    subsection: 'Best Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'combination_cipher',
    implementationNote:
      'Implémenté dans src/modules/combination : pipeline séquentiel configurable (ex. cesar > atbash > a1z26) avec chiffrement et déchiffrement dans l’ordre inverse.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'text',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Instructables · Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
      { label: 'Explication', url: 'https://fr.wikipedia.org/wiki/Suriffrement' },
    ],
  },
  {
    id: 'dice_cipher',
    name: 'Dés (Dice / 2d6)',
    section: 'Ajouts proposés',
    subsection: 'Best Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'dice_cipher',
    implementationNote:
      'Implémenté dans src/modules/dice : Origin Matrix complète à 7 776 lignes (CipherAcademy, CC0 1.0) par lancer de 5 dés / mot Diceware / code 3 car., dérivation OTP 12 lignes (RRCC) et mode classique 2 dés 6×6 en SVG.',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['louveteaux', 'seconde_classe', 'premiere_classe', 'raider'],
    links: [
      { label: 'GitHub · Origin Matrix (CC0)', url: 'https://github.com/CipherAcademy/dice-cipher-list-official' },
      { label: 'DiceCipher · Site officiel', url: 'https://dicecipher.com/' },
      { label: 'Instructables · Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  {
    id: 'digraph_cipher',
    name: 'Quatre carrés (Digrammes)',
    section: 'Ajouts proposés',
    subsection: 'Best Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'digraph_cipher',
    implementationNote:
      'Implémenté dans src/modules/digraph : chiffrement par paires de lettres sur grille 5×5 à mot-clé (bourrage X) avec décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'grid',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Instructables · Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
      { label: 'Outil', url: 'https://www.dcode.fr/four-square-cipher' },
    ],
  },
  {
    id: 'dorabella',
    name: 'Dorabella (Edward Elgar)',
    section: 'Ajouts proposés',
    subsection: 'Best Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'dorabella',
    implementationNote:
      'Implémenté dans src/modules/dorabella : 24 symboles orientés d’Edward Elgar (1–3 demi-cercles × 8 directions, I=J, U=V) en SVG vectoriel + police elgar.ttf (ShadowWolf387/DorabellaCipher) et mode clé de substitution.',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'GitHub · DorabellaCipher (elgar.ttf)', url: 'https://github.com/ShadowWolf387/DorabellaCipher' },
      { label: 'Explication', url: 'https://en.wikipedia.org/wiki/Dorabella_Cipher' },
      { label: 'Instructables · Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  {
    id: 'grid_transposition',
    name: 'Transposition sur grille',
    section: 'Ajouts proposés',
    subsection: 'Best Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'grid_transposition',
    implementationNote:
      'Implémenté dans src/modules/grid_transposition : grille rectangulaire à largeur et parcours configurables (colonnes, boustrophédon, diagonale) avec décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'grid',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Instructables · Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  {
    id: 'keyboard_code',
    name: 'Clavier (AZERTY / QWERTY)',
    section: 'Ajouts proposés',
    subsection: 'Best Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'keyboard_code',
    implementationNote:
      'Implémenté dans src/modules/keyboard : décalage cyclique sur rangées physiques AZERTY ou QWERTY configurable avec décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Instructables · Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
      { label: 'Outil', url: 'https://www.dcode.fr/keyboard-shift-cipher' },
    ],
  },
  {
    id: 'route_cipher',
    name: 'Parcours en route',
    section: 'Ajouts proposés',
    subsection: 'Best Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'route_cipher',
    implementationNote:
      'Implémenté dans src/modules/route : lecture matricielle en spirale horaire, serpentin vertical ou diagonale nord-est avec décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'grid',
    pedagogyLevels: ['seconde_classe', 'premiere_classe', 'raider'],
    links: [
      { label: 'Instructables · Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
      { label: 'Outil', url: 'https://www.dcode.fr/route-cipher' },
    ],
  },
  {
    id: 'transposition_simple',
    name: 'Transposition simple / inversion',
    section: 'Ajouts proposés',
    subsection: 'Best Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'transposition_simple',
    implementationNote:
      'Implémenté dans src/modules/transposition_simple : inversion par mot, inversion globale ou échange par paires réversible.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Instructables · Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
      { label: 'Outil', url: 'https://www.dcode.fr/reverse-writing' },
    ],
  },
  {
    id: 'wig_wag',
    name: 'Signalisation Wig-Wag (Wig Wag)',
    section: 'Ajouts proposés',
    subsection: 'Best Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'wig_wag',
    implementationNote:
      'Implémenté dans src/modules/wig_wag : signalisation historique par pavillon unique à 3 mouvements (1 Gauche / 2 Droite / 3 Devant) en SVG vectoriel et mode séquences 1/2/3 réversible.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Instructables · Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
      { label: 'Explication', url: 'https://en.wikipedia.org/wiki/Wig-wag_(flag_signals)' },
    ],
  },

  // ── Ajouts proposés · Best Codes 2 (Instructables) ────────────────────────
  {
    id: 'beale_cipher',
    name: 'Beale',
    section: 'Ajouts proposés',
    subsection: 'Best Codes 2 (Instructables)',
    status: 'implemented',
    implementedModuleId: 'beale_cipher',
    implementationNote:
      'Implémenté dans src/modules/beale : indexation par initiale des mots d’un texte de référence configurable avec décodage.',
    hubResourceType: 'crypto_module',
    dataCapability: 'numeric',
    renderType: 'text',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Instructables · Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
      { label: 'Explication', url: 'https://en.wikipedia.org/wiki/Beale_ciphers' },
    ],
  },
  {
    id: 'book_cipher',
    name: 'Ottendorf (Livre)',
    section: 'Ajouts proposés',
    subsection: 'Best Codes 2 (Instructables)',
    status: 'implemented',
    implementedModuleId: 'book_cipher',
    implementationNote:
      'Implémenté dans src/modules/book : triplets ligne.mot.lettre calculés depuis un texte partagé configurable avec décodage.',
    hubResourceType: 'crypto_module',
    dataCapability: 'numeric',
    renderType: 'text',
    pedagogyLevels: ['seconde_classe', 'premiere_classe', 'raider'],
    links: [
      { label: 'Instructables · Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
      { label: 'Outil', url: 'https://www.dcode.fr/book-cipher' },
    ],
  },
  {
    id: 'fontana_cipher',
    name: 'Giovanni Fontana',
    section: 'Ajouts proposés',
    subsection: 'Best Codes 2 (Instructables)',
    status: 'implemented',
    implementedModuleId: 'fontana_cipher',
    implementationNote:
      'Implémenté dans src/modules/fontana : 22 glyphes géométriques vectoriels SVG issus du manuscrit de Giovanni Fontana (~1420) avec équivalences latines XVe s. (I=J/Y, U=V, C=K, W=UU).',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Instructables · Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
      { label: 'Explication', url: 'https://en.wikipedia.org/wiki/Giovanni_Fontana_(engineer)' },
    ],
  },
  {
    id: 'map_cipher',
    name: 'Flèches 5×6 (Grille)',
    section: 'Ajouts proposés',
    subsection: 'Best Codes 2 (Instructables)',
    status: 'implemented',
    implementedModuleId: 'map_cipher',
    implementationNote:
      'Implémenté dans src/modules/map_arrows : grille 5×6 (lignes 1–5 × colonnes 1–6) représentée en SVG vectoriel par des flèches verticales à barbes gauche/droite (et mode coordonnées 11–52).',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Instructables · Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
    ],
  },
  {
    id: 'code_chinois',
    name: 'Code Chinois / Variante Samouraï',
    section: 'Ajouts proposés',
    subsection: 'Codes Scouts Classiques',
    status: 'implemented',
    implementedModuleId: 'code_chinois',
    implementationNote:
      'Implémenté dans src/modules/code_chinois : croisillons de barres à la main (6 voyelles A E I O U Y × 20 consonnes), sens classique ou samouraï cohérent partout, rotation globale −90° et chiffres optionnels 0–9 cerclés.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'svg',
    pedagogyLevels: ['louveteaux', 'seconde_classe', 'premiere_classe'],
    links: [
      { label: 'dCode · Code Chinois', url: 'https://www.dcode.fr/code-chinois' },
    ],
  },
  {
    id: 'null_cipher',
    name: 'Acrostiche (Nul)',
    section: 'Ajouts proposés',
    subsection: 'Best Codes 2 (Instructables)',
    status: 'implemented',
    implementedModuleId: 'null_cipher',
    implementationNote:
      'Implémenté dans src/modules/acrostiche_nul : stéganographie acrostiche générant ou extrayant un texte innocent par N-ième lettre configurable.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Instructables · Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
      { label: 'Outil', url: 'https://www.dcode.fr/null-cipher' },
    ],
  },
  {
    id: 'one_time_pad',
    name: 'Masque jetable (One-Time Pad / Vernam)',
    section: 'Ajouts proposés',
    subsection: 'Best Codes 2 (Instructables)',
    status: 'implemented',
    implementedModuleId: 'one_time_pad',
    implementationNote:
      'Implémenté dans src/modules/one_time_pad : addition modulaire A=0..Z=25 (Vernam) avec clé cyclique/aléatoire configurable et décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Instructables · Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
      { label: 'Outil', url: 'https://www.dcode.fr/one-time-pad-cipher' },
    ],
  },
  {
    id: 'polygraphia',
    name: 'Polygraphie de Trithème (Polygraphia)',
    section: 'Ajouts proposés',
    subsection: 'Best Codes 2 (Instructables)',
    status: 'implemented',
    implementedModuleId: 'polygraphia',
    implementationNote:
      'Implémenté dans src/modules/polygraphia : table de substitution stéganographique latine (1 mot latin crédible par lettre A–Z) avec décodage.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Instructables · Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
      { label: 'Explication', url: 'https://en.wikipedia.org/wiki/Polygraphia' },
    ],
  },
  {
    id: 'spiral_cipher',
    name: 'Spirale',
    section: 'Ajouts proposés',
    subsection: 'Best Codes 2 (Instructables)',
    status: 'implemented',
    implementedModuleId: 'spiral_cipher',
    implementationNote:
      'Implémenté dans src/modules/spiral : écriture et lecture matricielle en spirale (vers l’intérieur ou l’extérieur) avec décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphanumeric',
    renderType: 'grid',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'Instructables · Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
    ],
  },
  {
    id: 'western_university_code',
    name: 'Western University (Dewey)',
    section: 'Ajouts proposés',
    subsection: 'Best Codes 2 (Instructables)',
    status: 'implemented',
    implementedModuleId: 'western_university_code',
    implementationNote:
      'Implémenté dans src/modules/western_university : encodage par cotes documentaires Dewey (catégorie.sous-indice) réversible avec décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'numeric',
    renderType: 'text',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Instructables · Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
    ],
  },
  {
    id: 'trifid',
    name: 'Trifide (Delastelle)',
    section: 'Ajouts proposés',
    subsection: 'Best Codes 2 (Instructables)',
    status: 'implemented',
    implementedModuleId: 'trifid',
    implementationNote:
      'Implémenté dans src/modules/trifid : fractionnement 3D de Delastelle sur cube 3×3×3 (26 lettres + +) avec période et clé configurables.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'grid',
    pedagogyLevels: ['premiere_classe', 'raider'],
    links: [
      { label: 'Instructables · Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
      { label: 'Outil', url: 'https://www.dcode.fr/trifid-cipher' },
    ],
  },

  // ── Ajouts proposés · Movie Codes (Instructables) ─────────────────────────
  {
    id: 'klingon_piqad',
    name: 'Klingon (pIqaD — Star Trek)',
    section: 'Ajouts proposés',
    subsection: 'Movie Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'klingon_piqad',
    implementationNote:
      'Implémenté dans src/modules/klingon_piqad : 26 phonèmes pIqaD CSUR (U+F8D0–U+F8FE) + chiffres 0–9 en 3 styles authentiques (HaSta, Mandel, vaHbo) issus de ChewKeanHo/visuals-fonts-klingon (SVG vectoriel + TTF).',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Instructables · Movie Codes', url: 'https://www.instructables.com/Movie-Codes/' },
      { label: 'Outil', url: 'https://www.dcode.fr/klingon-alphabet' },
      { label: 'GitHub · Fonts', url: 'https://github.com/ChewKeanHo/visuals-fonts-klingon' },
    ],
  },
  {
    id: 'huttese',
    name: 'Huttese (Star Wars)',
    section: 'Ajouts proposés',
    subsection: 'Movie Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'huttese',
    implementationNote:
      'Implémenté dans src/modules/huttese : chiffrement par substitution syllabique et lexique phonétique Huttese avec décodeur.',
    hubResourceType: 'crypto_module',
    dataCapability: 'alphabetic',
    renderType: 'text',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Instructables · Movie Codes', url: 'https://www.instructables.com/Movie-Codes/' },
    ],
  },
  {
    id: 'aurebesh',
    name: 'Aurebesh (Star Wars)',
    section: 'Ajouts proposés',
    subsection: 'Movie Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'aurebesh',
    implementationNote:
      'Implémenté dans src/modules/aurebesh : 8 polices OTF (Standard & Condensed, Regular/Bold/Italic/BoldItalic), glyphes SVG vectoriels, chiffres 0–9 et 8 digrammes canoniques (AE, CH, EO, KH, NG, OO, SH, TH).',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Instructables · Movie Codes', url: 'https://www.instructables.com/Movie-Codes/' },
      { label: 'Outil', url: 'https://www.dcode.fr/aurebesh-alphabet' },
    ],
  },
  {
    id: 'star_wars_trade_code',
    name: 'Star Wars Trade Code (Neimoidien / TF Gunray)',
    section: 'Ajouts proposés',
    subsection: 'Movie Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'star_wars_trade_code',
    implementationNote:
      'Implémenté dans src/modules/star_wars_trade_code : glyphes vectoriels SVG extraits de TFGunray-Bold.otf (Ender Smith, CC-0) et mode police dédiée (A–Z, 0–9, parenthèses).',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Instructables · Movie Codes', url: 'https://www.instructables.com/Movie-Codes/' },
    ],
  },
  {
    id: 'mandalorian_mandoa',
    name: 'Mandalorien (Mando’a — Star Wars)',
    section: 'Ajouts proposés',
    subsection: 'Movie Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'mandalorian_mandoa',
    implementationNote:
      'Implémenté dans src/modules/mandalorian_mandoa : glyphes vectoriels SVG extraits de mandalor.ttf (Erikstormtrooper) et mode police dédiée (A–Z, 0–9, ponctuation).',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Instructables · Movie Codes', url: 'https://www.instructables.com/Movie-Codes/' },
      { label: 'Outil', url: 'https://www.dcode.fr/mandalorian-alphabet' },
    ],
  },
  {
    id: 'gnommish',
    name: 'Gnommish (Artemis Fowl)',
    section: 'Ajouts proposés',
    subsection: 'Movie Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'gnommish',
    implementationNote:
      'Implémenté dans src/modules/gnommish : glyphes vectoriels SVG extraits de Gnommish.ttf et mode police dédiée (A–Z et point final).',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Instructables · Movie Codes', url: 'https://www.instructables.com/Movie-Codes/' },
      { label: 'Outil', url: 'https://www.dcode.fr/gnommish-alphabet' },
    ],
  },
  {
    id: 'deadspace',
    name: 'Dead Space (Unitologie)',
    section: 'Ajouts proposés',
    subsection: 'Movie & Game Codes',
    status: 'implemented',
    implementedModuleId: 'deadspace',
    implementationNote:
      'Implémenté dans src/modules/deadspace : glyphes vectoriels SVG extraits de DeadSpace_Unitology_V2.2.ttf (Kira Polyarush) et mode police dédiée (A–Z, 0–9, ?, !, @=DBL LTR, $=SS, %=TH).',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe', 'routiers'],
    links: [
      { label: 'Dead Space Wiki · Unitology', url: 'https://deadspace.fandom.com/wiki/Unitology_script' },
    ],
  },
  {
    id: 'centaurian',
    name: 'Centaurian (Artemis Fowl)',
    section: 'Ajouts proposés',
    subsection: 'Movie Codes (Instructables)',
    status: 'planned',
    implementationNote: 'En attente de ressource : nom de police Centaurian ou fichier SVG / dépôt GitHub des glyphes de Foaly.',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['louveteaux', 'seconde_classe'],
    links: [
      { label: 'Instructables · Movie Codes', url: 'https://www.instructables.com/Movie-Codes/' },
    ],
    requestedResource: {
      kind: 'font',
      label: 'Police ou fichier SVG',
      hint: 'Fournir le nom d’une police Centaurian ou un lien vers les glyphes SVG.',
    },
  },
  {
    id: 'cirth_dwarf_runes',
    name: 'Runes naines / Cirth (Le Seigneur des Anneaux)',
    section: 'Ajouts proposés',
    subsection: 'Movie Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'cirth',
    implementationNote:
      'Implémenté dans src/modules/cirth : modes Angerthas Erebor, Moria, Daeron et Cirth Núrlâm, rendu vectoriel SVG et 5 polices dédiées (Erebor, Angerthas, Constructium).',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'BSSScribe · Transcriber', url: 'https://blackspeech.de/transcriber' },
      { label: 'Instructables · Movie Codes', url: 'https://www.instructables.com/Movie-Codes/' },
      { label: 'Explication', url: 'https://en.wikipedia.org/wiki/Cirth' },
    ],
  },
  {
    id: 'tengwar_elvish',
    name: 'Tengwar / Elfique (Tecendil)',
    section: 'Ajouts proposés',
    subsection: 'Movie Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'tengwar',
    implementationNote:
      'Implémenté dans src/modules/tengwar : moteur de transcription Tecendil (Français général, Sindarin, Quenya, Beleriand, Anglais) et rendu calligraphique SVG.',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe', 'raider'],
    links: [
      { label: 'Tecendil JS', url: 'https://github.com/arnog/tecendil-js' },
      { label: 'Outil', url: 'https://www.tecendil.com' },
      { label: 'Instructables · Movie Codes', url: 'https://www.instructables.com/Movie-Codes/' },
    ],
  },
  {
    id: 'elvish_ring_script',
    name: 'Inscription de l’Anneau / Noir Parler (Elvish Ring)',
    section: 'Ajouts proposés',
    subsection: 'Movie Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'noir_parler',
    implementationNote:
      'Implémenté dans src/modules/noir_parler : transcription phonétique Noir Parler et français général, rendu calligraphique SVG annulaire et polices Tengwar Annatar / Telcontar.',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'svg',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'BSSScribe · Black Speech', url: 'https://blackspeech.de/transcriber' },
      { label: 'Instructables · Movie Codes', url: 'https://www.instructables.com/Movie-Codes/' },
      { label: 'Explication', url: 'https://en.wikipedia.org/wiki/One_Ring' },
    ],
  },
  {
    id: 'moon_runes_futhorc',
    name: 'Runes lunaires / Futhorc anglo-saxon (Le Hobbit)',
    section: 'Ajouts proposés',
    subsection: 'Movie Codes (Instructables)',
    status: 'implemented',
    implementedModuleId: 'moon_runes',
    implementationNote:
      'Implémenté dans src/modules/moon_runes : runes anglo-saxonnes Futhorc (Unicode Runic ᚠ–ᛠ), mode phonétique Hobbit ou 1:1 réversible, avec polices BabelStone Runic / Noto Sans Runic.',
    hubResourceType: 'crypto_module',
    dataCapability: 'symbolic_visual',
    renderType: 'text',
    pedagogyLevels: ['seconde_classe', 'premiere_classe'],
    links: [
      { label: 'BSSScribe · Moon Runes', url: 'https://blackspeech.de/transcriber' },
      { label: 'Instructables · Movie Codes', url: 'https://www.instructables.com/Movie-Codes/' },
      { label: 'Explication', url: 'https://en.wikipedia.org/wiki/Anglo-Saxon_runes' },
    ],
  },
  ...DCODE_PLANNED_CATALOG_ENTRIES,
];

function mapManifestToCatalogSection(manifest: Record<string, any>): CatalogSection {
  const family = String(manifest.family || '').toLowerCase();
  const category = String(manifest.category || '').toLowerCase();
  const cap = String(manifest.data_capability || '').toLowerCase();
  if (
    family === 'cartography' ||
    category === 'cartographie' ||
    cap === 'map_path' ||
    cap === 'elevation_profile' ||
    cap === 'map_overview'
  ) {
    return 'Cartographiques';
  }
  if (cap === 'numeric') return 'Uniquement numériques';
  if (cap === 'alphabetic') return 'Uniquement alphabétiques';
  return 'Alphanumériques';
}

function buildDynamicCatalog(): CatalogEntry[] {
  const representedModuleIds = new Set<string>();
  const representedEntryIds = new Set<string>();

  const synced: CatalogEntry[] = BASE_SCOUT_CODES_CATALOG.map((entry) => {
    representedEntryIds.add(entry.id);
    const modId = entry.implementedModuleId || entry.id;
    const discovered =
      DISCOVERED_MANIFEST_MAP.get(modId) ?? DISCOVERED_MANIFEST_MAP.get(entry.id);

    if (discovered) {
      const resolvedModId = String(discovered.id || modId);
      representedModuleIds.add(resolvedModId);
      if (entry.status !== 'implemented') {
        return {
          ...entry,
          status: 'implemented',
          implementedModuleId: resolvedModId,
          implementationNote:
            String(discovered.shortDesc || discovered.description || entry.implementationNote),
          requestedResource: undefined,
        };
      }
      return entry;
    }

    if (entry.status === 'implemented') {
      return {
        ...entry,
        status: 'planned',
        implementedModuleId: undefined,
        implementationNote: `Dossier src/modules/${modId} absent — prêt à être réinstallé par copier-coller.`,
      };
    }

    return entry;
  });

  const seenExtra = new Set<string>();
  for (const manifest of DISCOVERED_MANIFEST_MAP.values()) {
    const id = String(manifest?.id || '');
    if (!id || seenExtra.has(id)) continue;
    seenExtra.add(id);
    if (representedModuleIds.has(id) || representedEntryIds.has(id)) continue;

    const section = mapManifestToCatalogSection(manifest);
    const dataCapability = (manifest.data_capability || 'alphanumeric') as DataCapability;
    const renderType = (manifest.render_type || (manifest.hasCustomFont ? 'svg' : 'text')) as RenderType;
    const pedagogyLevels = Array.isArray(manifest.pedagogy?.recommended_levels)
      ? manifest.pedagogy.recommended_levels
      : ['seconde_classe', 'premiere_classe'];
    const links: CatalogLink[] = Array.isArray(manifest.links) ? manifest.links : [];

    synced.push({
      id,
      name: String(manifest.label || manifest.name || id),
      section,
      subsection: 'Modules autonomes importés',
      status: 'implemented',
      implementedModuleId: id,
      implementationNote: String(
        manifest.shortDesc ||
          manifest.description ||
          `Implémenté dans src/modules/${id} (découvert automatiquement).`,
      ),
      hubResourceType: (manifest.resource_type || 'crypto_module') as HubResourceType,
      dataCapability,
      renderType,
      pedagogyLevels,
      links,
    });
  }

  return synced;
}

export const SCOUT_CODES_CATALOG: CatalogEntry[] = buildDynamicCatalog();

export const CATALOG_MAP: Record<string, CatalogEntry> = Object.fromEntries(
  SCOUT_CODES_CATALOG.map((item) => [item.id, item]),
);

export const RESOURCE_NEEDED_CATALOG_ENTRIES: CatalogEntry[] =
  SCOUT_CODES_CATALOG.filter((entry) => Boolean(entry.requestedResource));

export const LEGACY_IMPLEMENTED_IDS = new Set<string>([
  'morse',
  'vigenere',
  'polybe',
  'avocat',
  'cassis',
  'templier',
  'maritime',
  'alphabet_nato',
  'drapeaux',
  'texte_clair',
  'gilwell',
  'profil_altimetrique',
  'apercu_carte',
  'carte_simple',
]);

export type CatalogOrigin = 'legacy' | 'new' | 'backlog';

export function getCatalogOrigin(entry: CatalogEntry): CatalogOrigin {
  if (entry.status !== 'implemented') return 'backlog';
  const modId = entry.implementedModuleId || entry.id;
  return LEGACY_IMPLEMENTED_IDS.has(modId) || LEGACY_IMPLEMENTED_IDS.has(entry.id)
    ? 'legacy'
    : 'new';
}

export function getModuleOrigin(moduleId: string): 'legacy' | 'new' {
  return LEGACY_IMPLEMENTED_IDS.has(moduleId) ? 'legacy' : 'new';
}

const UNICODE_MODULE_IDS = new Set<string>([
  'runes_futhark',
  'moon_runes',
  'ogham',
  'braille',
  'alphabet_grec',
]);

export function getModuleSourceAttribution(moduleId?: string, status?: ImplementationStatus): string {
  if (status && status !== 'implemented') {
    return status === 'partial' ? 'Partiel (base ScoutRaider)' : 'Feuille de route Scout';
  }
  if (!moduleId) return 'Feuille de route Scout';
  if (LEGACY_IMPLEMENTED_IDS.has(moduleId)) return 'ScoutRaider d’origine (github.com/bastonus/ScoutRaider)';
  if (moduleId === 'cistercien') return 'FRBCistercian (github.com/ctrlcctrlv/FRBCistercian)';
  if (moduleId === 'maya') return 'Google Fonts · Noto Sans Mayan Numerals';
  if (moduleId === 'wizpen') return 'Wizpen (github.com/numinit/wizpen)';
  if (moduleId === 'tengwar') return 'Tecendil (github.com/arnog/tecendil-js)';
  if (moduleId === 'noir_parler') return 'BSSScribe (blackspeech.de/transcriber) · Tengwar Annatar / Tecendil';
  if (moduleId === 'cirth') return 'BSSScribe (blackspeech.de/transcriber) · Cirth Erebor & Angerthas';
  if (moduleId === 'moon_runes') return 'BSSScribe · Futhorc anglo-saxon (BabelStone / Noto Runic)';
  if (moduleId === 'semaphore') return 'CTAN semaphor (Vít Zýka · 15 fontes OTF & postures SVG)';
  if (moduleId === 'dancing_men') return 'GL-DancingMen (Freeware) · Arthur Conan Doyle';
  if (moduleId === 'dice_cipher') return 'CipherAcademy · Origin Matrix (CC0 1.0 Public Domain)';
  if (moduleId === 'dorabella') return 'ShadowWolf387/DorabellaCipher (elgar.ttf) · Edward Elgar (1897)';
  if (moduleId === 'fontana_cipher') return 'Giovanni Fontana (~1420) · Bellicorum instrumentorum liber (SVG)';
  if (moduleId === 'mandalorian_mandoa') return 'Erikstormtrooper (mandalor.ttf) · Alphabet Mando’a';
  if (moduleId === 'hexahue') return 'Josh Cramer · Bryndan W. Meyerholt (hexahue.colr.ttf)';
  if (moduleId === 'klingon_piqad') return 'ChewKeanHo/visuals-fonts-klingon · pIqaD (HaSta, Mandel, vaHbo)';
  if (moduleId === 'codage_vertical') return 'Codage vertical Courbes & Droit · Carré → rotation → rectangle (SVG & TTF)';
  if (moduleId === 'pigpen' || moduleId === 'rosicrucien' || moduleId === 'sceau_templiers') {
    return 'Grilles géométriques historiques (SVG vectoriel)';
  }
  if (UNICODE_MODULE_IDS.has(moduleId)) return 'Unicode natif (sans police externe)';

  const manifest = DISCOVERED_MANIFEST_MAP.get(moduleId);
  if (manifest?.source && typeof manifest.source === 'string') return manifest.source;
  if (
    manifest?.author &&
    typeof manifest.author === 'string' &&
    manifest.author !== 'ScoutRaider Contributor'
  ) {
    return manifest.author;
  }
  if (manifest && !BASE_SCOUT_CODES_CATALOG.some((c) => c.id === moduleId || c.implementedModuleId === moduleId)) {
    return 'Module autonome importé (src/modules/)';
  }

  return 'Nouveau · Algorithmique alphanumérique / numérique';
}

export function getCatalogLinksForModule(moduleId: string): CatalogLink[] {
  const direct = CATALOG_MAP[moduleId];
  if (direct?.links.length) return direct.links;
  const matched = SCOUT_CODES_CATALOG.find((c) => c.implementedModuleId === moduleId);
  return matched?.links ?? [];
}

export function generateHubV2Manifest(entry: CatalogEntry): string {
  const modId = entry.implementedModuleId || entry.id;
  const liveManifest = DISCOVERED_MANIFEST_MAP.get(modId) ?? DISCOVERED_MANIFEST_MAP.get(entry.id);
  if (entry.status === 'implemented' && liveManifest) {
    return JSON.stringify(liveManifest, null, 2);
  }

  const manifest = {
    $schema: 'https://scoutraider.org/schemas/v2/module.schema.json',
    schema_version: '2.0',
    id: entry.id,
    name: entry.name,
    version: '2.0.0',
    resource_type: entry.hubResourceType,
    author: 'ScoutRaider Contributor',
    license: 'MIT',
    description: entry.implementationNote,
    data_capability: entry.dataCapability,
    supported_inputs:
      entry.dataCapability === 'map_path'
        ? ['poly_segments', 'azimut_distance_list']
        : entry.dataCapability === 'elevation_profile'
          ? ['elevation_points']
          : ['raw_text'],
    render_type: entry.renderType,
    entrypoint: 'index.ts',
    pedagogy: {
      recommended_levels: entry.pedagogyLevels,
      difficulty_weight: entry.pedagogyLevels.includes('raider') ? 3.5 : 2.0,
    },
    constraints: {
      min_distance_m: 0.0,
      max_distance_m: null,
      allow_consecutive: false,
      max_proportion: 0.25,
    },
    tags: [entry.section.toLowerCase(), entry.dataCapability],
  };
  return JSON.stringify(manifest, null, 2);
}

export function generateModuleScaffoldTs(entry: CatalogEntry): string {
  const pascal = entry.id
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .join('');

  return `/**
 * ${entry.name} — ScoutRaider Hub v2.0 Module Scaffold
 * Section : ${entry.section} · ${entry.subsection}
 * Capability : ${entry.dataCapability} (${entry.renderType})
 */
import { normalizeAccents } from '../utils';

export interface ${pascal}Options {
  key?: string;
  offset?: number;
  decode?: boolean;
}

export interface ${pascal}Result {
  encoded_text: string;
  svg?: string;
  metadata?: Record<string, unknown>;
}

export function encode${pascal}(
  input: string,
  _options: ${pascal}Options = {},
): ${pascal}Result {
  const normalized = normalizeAccents(input).trim();
  // TODO: Implémenter la logique de "${entry.name}"
  return {
    encoded_text: normalized,
  };
}

export default {
  id: '${entry.id}',
  name: '${entry.name.replace(/'/g, "\\'")}',
  capability: '${entry.dataCapability}',
  transform: (text: string, options?: ${pascal}Options) =>
    encode${pascal}(text, options).encoded_text,
  encode: encode${pascal},
};
`;
}
