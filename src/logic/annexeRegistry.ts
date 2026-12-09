import type {
  AnnexeColorMode,
  AnnexeHelpLevel,
  AnnexeVisibility,
  CarnetBlock,
  CarnetDocument,
} from './carnetTypes';
import {
  AFFINE_VALID_A,
  FLAG_COLORS,
  IMPLEMENTED_MODULES,
  MODULE_SETTINGS_MAP,
  POLYBE_GRID_5X5,
  encodeWithModule,
  getModuleTables,
  renderCistercianKeySVG,
  renderCistercianSequenceSVG,
  renderMaritimeFlagsSVG,
  renderMasonicPigpenFiguresSVG,
  renderMorseTreeDiagramSVG,
  renderTabulaRectaDiagramSVG,
  renderBaconAnnexeFiguresSVG,
  renderMayanKeySVG,
  renderMayanSequenceSVG,
  renderScytaleAnnexeDiagramSVG,
  renderPigpenSVG,
  renderRosicrucienSVG,
  renderRosicrucianFiguresSVG,
  renderSceauTempliersSVG,
  renderSceauTempliersFiguresSVG,
  renderTemplierCrossFiguresSVG,
  renderTemplierSVG,
  renderWizpenSVG,
  renderWizpenAnnexeFiguresSVG,
  WIZPEN_REFERENCE_GROUPS,
  renderTengwarAnnexeFiguresSVG,
  renderNoirParlerAnnexeFiguresSVG,
  renderCirthAnnexeFiguresSVG,
  CIRTH_FONT_CLASS_MAP,
  renderSemaphoreSVG,
  renderSemaphoreAnnexeFiguresSVG,
  getSemaphoreFontClass,
  SEMAPHORE_SPECIAL_SIGNALS,
  renderDancingMenSVG,
  renderDancingMenAnnexeFiguresSVG,
  renderDiceKeyStripSVG,
  renderSingleDieSvg,
  getOriginMatrixRow,
  resolveDiceMatrixRows,
  buildClassic2d6Grid,
  renderDorabellaSVG,
  buildDorabellaSubstitutionKey,
  renderFontanaSVG,
  FONTANA_CANONICAL_LETTERS,
  renderMandalorianSVG,
  renderHexahueSVG,
  renderKlingonSVG,
  getKlingonFontClass,
  KLINGON_CANONICAL_TOKENS,
  renderAurebeshSVG,
  getAurebeshFontClass,
  AUREBESH_DIGRAPHS,
  renderTradeCodeSVG,
  renderGnommishSVG,
  renderMapCipherSVG,
  renderMapCipherGridSVG,
  renderCodageVerticalSingleGlyphSVG,
  renderCodageVerticalKeySVG,
  renderDeadspaceSVG,
  renderCodeChinoisSingleGlyphSVG,
  renderCodeChinoisAnnexeFiguresSVG,
  getTengwarFontCssClass,
  isTengwarSvgFont,
  getPolygraphiaColumns,
  getHutteseLexicon,
  getDiscoveredManifest,
  getDiscoveredModule,
  MODULE_INFO_MAP,
  renderModuleSvg,
  resolvePluginFontClass,
  type EncodeOptions,
  type ImplementedModuleId,
  type ImplementedModuleInfo,
} from './ModuleEngine';
import { ROMAN_DIGIT_TOKENS } from '../modules/utils';
import { DEFAULT_BEALE_TEXT, extractBealeDisplayWords } from '../modules/beale';
import { parseMarkdownCipherOccurrences } from '../components/editor/MarkdownCipherRenderer';
import { buildCipherTagSnippet } from '../components/editor/VisualBlockEditors';

export interface AnnexePair {
  key: string;
  value: string;
  valueClass?: string;
}

export interface AnnexeSvgTile {
  key: string;
  svg: string;
}

export interface AnnexeDiagramFigure {
  id: string;
  label?: string;
  svg: string;
}

export interface AnnexeEditableField {
  key: string;
  label: string;
  defaultValue: string;
}

export interface AnnexeColorField {
  key: string;
  label: string;
  defaultValue: string;
}

export interface AnnexeDefinition {
  moduleId: ImplementedModuleId;
  title: string;
  subtitle: string;
  explanation?: string;
  diagramSvg?: string;
  diagramSvgs?: AnnexeDiagramFigure[];
  svgItems?: AnnexeSvgTile[];
  svgHtml?: string;
  pairs?: AnnexePair[];
  digitsPairs?: AnnexePair[];
  digitsSvgItems?: AnnexeSvgTile[];
  extraGroups?: Array<{
    label: string;
    pairs: AnnexePair[];
  }>;
  gridRows?: string[][];
  crossTable?: boolean;
  notes?: string[];
  valueClass?: string;
  templierMode?: 'svg' | 'font';
  wizpenMode?: 'svg' | 'font';
  supportsHelpLevel?: boolean;
  supportsDigitsToggle?: boolean;
  defaultShowDigits?: boolean;
  supportsLetterTableToggle?: boolean;
  supportsAccentColor?: boolean;
  supportsSizing?: boolean;
  supportsConstructionLines?: boolean;
  defaultHelpLevel?: AnnexeHelpLevel;
  supportsSchemasOnly?: boolean;
  moduleManifestAccentColor?: string;
  defaultAccentColor?: string;
  defaultDotRadius?: number;
  defaultSkeletonWidth?: number;
  defaultSkeletonOpacity?: number;
  defaultStrokeWidth?: number;
  editableFields?: AnnexeEditableField[];
  colorFields?: AnnexeColorField[];
  bookText?: string;
  missingGraphicAnnexe?: MissingGraphicAnnexeSpec;
}

export interface MissingGraphicAnnexeSpec {
  expectedDrawing: string;
  hint: string;
}

export const MISSING_GRAPHIC_ANNEXE_SPECS: Record<string, MissingGraphicAnnexeSpec> = {
  // Disques, cadrans, cylindres & machines mécaniques
  cadran_chiffrant_armee_mexicaine: {
    expectedDrawing: 'Cadran concentrique à 4 anneaux chiffrés',
    hint: 'Un schéma SVG des 4 disques concentriques rotatifs faciliterait la lecture directe des groupes numériques.',
  },
  disque_chiffrant: {
    expectedDrawing: 'Disque chiffrant à double couronne (A–Z)',
    hint: 'Une couronne extérieure fixe et une couronne intérieure mobile montreraient visuellement le décalage.',
  },
  chiffre_alberti: {
    expectedDrawing: 'Disque d’Alberti (couronne fixe + disque mobile)',
    hint: 'Un schéma du disque polyalphabétique de 1467 illustrerait le changement d’index en cours de message.',
  },
  cylindre_jefferson: {
    expectedDrawing: 'Cylindre de Jefferson à 36 disques rotatifs',
    hint: 'Un schéma cylindrique montrerait l’alignement des rangées chiffrées sur la génératrice.',
  },
  chiffre_bazeries: {
    expectedDrawing: 'Cylindre et tableau de Bazeries',
    hint: 'Un dessin du cylindre à disques chiffrés rendrait le mécanisme immédiatement lisible.',
  },
  chiffre_machine_enigma: {
    expectedDrawing: 'Schéma rotors, réflecteur et tableau de connexions',
    hint: 'Un diagramme du trajet aller-retour à travers les 3 rotors et le réflecteur illustrerait la réversibilité.',
  },
  chiffre_chaocipher: {
    expectedDrawing: 'Deux roues crantées à permutation dynamique',
    hint: 'Un schéma des deux disques gauche/droite montrerait la rotation après chaque lettre.',
  },
  chiffre_solitaire_schneier: {
    expectedDrawing: 'Schéma du paquet de cartes et jokers A / B',
    hint: 'Un diagramme des 4 étapes de déplacement des jokers et de coupe faciliterait la mise en œuvre manuelle.',
  },
  code_horloge: {
    expectedDrawing: 'Cadran d’horloge 12h / 24h gradué A–Z',
    hint: 'Un cadran vectoriel avec les heures associées aux lettres éviterait de consulter la table ligne par ligne.',
  },

  // Transpositions, parcours géométriques & grilles/cubes
  rail_fence: {
    expectedDrawing: 'Tracé en zigzag sur N rails',
    hint: 'Un schéma en dents de scie avec les rails horizontaux montrerait l’ordre d’écriture et de lecture.',
  },
  route_cipher: {
    expectedDrawing: 'Matrice et flèches de parcours (spirale / serpentin)',
    hint: 'Un diagramme fléché du cheminement dans la grille clarifierait les variantes de lecture.',
  },
  spiral_cipher: {
    expectedDrawing: 'Grille à cheminement en spirale',
    hint: 'Une grille fléchée montrerait l’enroulement horaire ou anti-horaire depuis le centre ou un coin.',
  },
  grid_transposition: {
    expectedDrawing: 'Grille rectangulaire avec parcours fléché',
    hint: 'Un schéma montrant l’écriture par lignes et la lecture par colonnes/boustrophédon manque ici.',
  },
  transposition_colonnes: {
    expectedDrawing: 'Tableau sous mot-clé numéroté et flèches de colonnes',
    hint: 'Un tableau illustré avec le rang alphabétique du mot-clé faciliterait le découpage des colonnes.',
  },
  transposition_simple: {
    expectedDrawing: 'Schéma d’inversion par blocs ou par paires',
    hint: 'Des flèches symétriques montreraient l’inversion des lettres ou des mots.',
  },
  playfair: {
    expectedDrawing: 'Grille 5×5 avec les 3 cas géométriques (rectangle / ligne / colonne)',
    hint: 'Trois mini-schémas sur carré 5×5 expliqueraient immédiatement le décalage des digrammes.',
  },
  digraph_cipher: {
    expectedDrawing: 'Grille 5×5 / Quatre-Carrés pour digrammes',
    hint: 'Un schéma des paires croisées sur grille faciliterait le repérage des sommets du rectangle.',
  },
  adfgvx: {
    expectedDrawing: 'Grille 6×6 ADFGVX + tableau de transposition',
    hint: 'Un diagramme en deux temps (substitution 6×6 puis réordonnancement par colonnes) manque.',
  },
  bifide: {
    expectedDrawing: 'Carré 5×5 + schéma de fractionnement par période',
    hint: 'Un schéma vertical des coordonnées ligne/colonne regroupées par blocs rendrait l’algorithme intuitif.',
  },
  trifid: {
    expectedDrawing: 'Cube 3×3×3 en perspective (3 tranches)',
    hint: 'Un dessin des trois grilles 3×3 superposées illustrerait les coordonnées à 3 chiffres.',
  },
  tap_code: {
    expectedDrawing: 'Carré 5×5 avec illustration des coups frappés (ligne · colonne)',
    hint: 'Un schéma visuel des séries de points (· ·  · · ·) accompagnerait utilement la grille.',
  },
  polybe: {
    expectedDrawing: 'Carré de Polybe illustré avec axes fléchés (Ligne, Colonne)',
    hint: 'Une grille graphique avec axes numérotés et exemple de lecture croisée enrichirait l’annexe.',
  },
  code_d3_detroit: {
    expectedDrawing: 'Grille / cadran à 3 secteurs D3 Detroit',
    hint: 'Un schéma des 3 zones de regroupement faciliterait la lecture sans calcul mental.',
  },
  chiffre_nihiliste: {
    expectedDrawing: 'Carré 5×5 + schéma d’addition avec la clé',
    hint: 'Un diagramme montrant l’addition chiffre à chiffre des coordonnées Polybe clarifierait la méthode.',
  },
  chiffre_phillips: {
    expectedDrawing: 'Séquence des 8 grilles 5×5 décalées de Phillips',
    hint: 'Un schéma montrant le glissement progressif des lignes du carré 5×5 manque.',
  },
  chiffre_porta: {
    expectedDrawing: 'Tableau de Porta à 13 paires réciproques',
    hint: 'Un tableau graphique à double entrée mettrait en valeur l’involutivité des deux demi-alphabets.',
  },
  chiffre_grandpre: {
    expectedDrawing: 'Grille 10×10 de Grandpré à 10 mots-clés',
    hint: 'Un schéma matriciel 10×10 montrerait l’initiale verticale formant le mot-clé maître.',
  },
  chiffre_slidefair: {
    expectedDrawing: 'Tableau de Vigenère avec glissement diagonal de digrammes',
    hint: 'Un schéma visuel du croisement de deux lignes du tableau clarifierait le chiffrement par paires.',
  },
  chiffre_vic: {
    expectedDrawing: 'Damier strié (Straddling Checkerboard) + transposition double',
    hint: 'Un diagramme du damier asymétrique à 8/2 colonnes et de la double transposition manque.',
  },

  // Claviers & Signaux physiques / électriques
  keyboard_code: {
    expectedDrawing: 'Plan du clavier AZERTY / QWERTY avec correspondances',
    hint: 'Un clavier dessiné avec les touches source/cible montrerait immédiatement le décalage.',
  },
  coordonnees_clavier: {
    expectedDrawing: 'Plan du clavier annoté par rangée et colonne',
    hint: 'Un dessin des touches numérotées par ligne (1–4) et colonne faciliterait le repérage.',
  },
  chiffre_changement_clavier: {
    expectedDrawing: 'Clavier avec flèches de décalage gauche/droite',
    hint: 'Un schéma du glissement horizontal sur les touches du clavier manque.',
  },
  clavier_jis_mikaka: {
    expectedDrawing: 'Plan du clavier japonais JIS (Kana / Romaji)',
    hint: 'Un dessin du clavier JIS montrerait la correspondance physique entre caractères latins et kana.',
  },
  code_touche_option_mac: {
    expectedDrawing: 'Clavier Mac avec symboles Option (⌥) sur chaque touche',
    hint: 'Une vue clavier annotée des glyphes secondaires sous Option rendrait l’annexe autonome.',
  },
  code_telephone_t9: {
    expectedDrawing: 'Pavé téléphonique 3×4 (touches 2–9 avec ABC..WXYZ)',
    hint: 'Un dessin du clavier téléphonique à touches multiples serait plus parlant qu’une simple liste.',
  },
  code_clavier_telephone: {
    expectedDrawing: 'Pavé téléphonique numérique 1–9 / * / #',
    hint: 'Un schéma du pavé 3×4 faciliterait le repérage géométrique des touches.',
  },
  code_morse_fractionne: {
    expectedDrawing: 'Tableau tri-graphique Morse (· − /)',
    hint: 'Un schéma du découpage en triplets de symboles Morse clarifierait l’étape de fractionnement.',
  },
  code_manchester: {
    expectedDrawing: 'Chronogramme des fronts montants (0→1) et descendants (1→0)',
    hint: 'Un graphe en créneaux du signal électrique illustrerait le principe des transitions.',
  },
  code_alternate_mark_inversion: {
    expectedDrawing: 'Chronogramme bipolaire à 3 niveaux (−1 / 0 / +1)',
    hint: 'Un graphe d’impulsions alternées montrerait visuellement l’alternance des bits 1.',
  },
  code_chuck_norris: {
    expectedDrawing: 'Schéma de découpage binaire en blocs unaires (0 / 00)',
    hint: 'Un diagramme reliant chaque octet binaire aux séries de zéros faciliterait la lecture.',
  },

  // Topographie, Balisage & Cartographie (annexes sans schéma)
  braille: {
    expectedDrawing: 'Cellule Braille 2×3 avec numérotation des 6 points (1–6)',
    hint: 'Un schéma agrandi de la matrice 2×3 montrerait l’ordre conventionnel des points.',
  },
  balisage_reflexe_nocturne: {
    expectedDrawing: 'Planche des pastilles catadioptres (4 couleurs × 1–9 points)',
    hint: 'Un dessin des pastilles colorées reflétant la lampe sur les arbres rendrait l’annexe terrain prête.',
  },
  navigation_estime: {
    expectedDrawing: 'Schéma du double-pas, cap boussole et triangle d’estime',
    hint: 'Un croquis de comptage des pas et d’écart latéral illustrerait la méthode de terrain.',
  },
  itineraire_chronometre: {
    expectedDrawing: 'Courbe / abaque de la règle de Naismith (+1 min / 10 m D+)',
    hint: 'Un petit graphique pente / pénalité horaire faciliterait le calcul sur le terrain.',
  },
  methode_point_reference: {
    expectedDrawing: 'Repère cartographique (ΔX Est, ΔY Nord) depuis l’amer origine',
    hint: 'Un schéma d’axes centrés sur l’amer de référence montrerait le report des décalages.',
  },
  trace_gisement_xy: {
    expectedDrawing: 'Triangle trigonométrique (Distance, Azimut, ΔX, ΔY)',
    hint: 'Un schéma vectoriel montrant sin(az) et cos(az) éviterait les inversions Est/Nord.',
  },
  tableau_azimuts_distances: {
    expectedDrawing: 'Roadbook schématisé avec flèches de gisement',
    hint: 'Un modèle dessiné d’étape (cap, distance, repère) compléterait le tableau.',
  },
  grille_mgrs_utm: {
    expectedDrawing: 'Carré kilométrique UTM / MGRS avec lecture Est puis Nord',
    hint: 'Un carré quadrillé illustrant la règle « à droite puis en haut » éviterait les confusions.',
  },
  plus_codes: {
    expectedDrawing: 'Découpage hiérarchique en grille 20×20 Open Location Code',
    hint: 'Un schéma des emboîtements de mailles (20° → 1° → 3′ → 14 m) clarifierait la précision.',
  },
  triangulation: {
    expectedDrawing: 'Schéma des 2–3 visées azimutales et triangle d’erreur (« chapeau »)',
    hint: 'Un diagramme illustrant le report des visées et le centre du chapeau manque en annexe.',
  },
  trilateration: {
    expectedDrawing: 'Schéma d’intersection de 3 cercles autour des amers',
    hint: 'Un diagramme montrant le compas sur carte avec 3 rayons connus enrichirait l’annexe.',
  },
  itineraire_polaire: {
    expectedDrawing: 'Rose polaire graduée (rayon r, angle θ°)',
    hint: 'Un schéma d’origine polaire et de coordonnées (r, θ°) aiderait à lire la fiche.',
  },
  croquis_angles_internes: {
    expectedDrawing: 'Schéma de déflexions Droite / Gauche en polygone ouvert',
    hint: 'Un croquis montrant la ligne de prolongement et l’angle de déflexion relative manque.',
  },
  itineraire_boucle_fermee: {
    expectedDrawing: 'Schéma d’écart de fermeture vectorielle et cap de retour',
    hint: 'Un polygone presque fermé montrant le vecteur d’erreur Δ illustrerait la vérification.',
  },
  systeme_coordonnees_grille: {
    expectedDrawing: 'Grille carroyée annotée (colonne A–F, ligne 1–6 / métrique)',
    hint: 'Un exemple visuel de lecture de maille sur carroyage faciliterait l’autonomie.',
  },
  grille_occupation_pixel_map: {
    expectedDrawing: 'Légende matricielle pixel terrain (# dense / . libre)',
    hint: 'Un mini-croquis comparant terrain et matrice binaire 5 colonnes clarifierait le codage.',
  },
  parcours_balises_miroirs: {
    expectedDrawing: 'Schéma des symétries miroir (axe N-S, axe E-O, centrale)',
    hint: 'Un diagramme comparant un vecteur réel et son symétrique miroir manque en annexe.',
  },
  carte_anamorphosee: {
    expectedDrawing: 'Schéma comparatif tracé réel vs graphe octilinéaire à 45°',
    hint: 'Un exemple illustré du redressement façon plan de métro faciliterait la lecture.',
  },
  arbre_decision: {
    expectedDrawing: 'Schéma générique d’embranchement Oui/Non et Gauche/Droite',
    hint: 'Un arbre binaire annoté montrerait la correspondance chemin ↔ lettre.',
  },
  logigramme_terrain: {
    expectedDrawing: 'Grille d’exclusion logique [✓ / ✗] commentée',
    hint: 'Un exemple visuel de croisement d’indices par élimination manque en annexe.',
  },
  systeme_majeur: {
    expectedDrawing: 'Planche mnémotechnique phonétique 0–9',
    hint: 'Des repères visuels associant chaque chiffre à la forme de sa consonne (1=t/d barre, 2=n deux jambes…) aideraient à mémoriser.',
  },
  substitution_numero_atomique: {
    expectedDrawing: 'Miniature du tableau périodique (Z, symbole chimique)',
    hint: 'Un tableau périodique condensé permettrait de retrouver les numéros atomiques sans calcul.',
  },
  lspk90_h_leet_speak_90_degres_horaire: {
    expectedDrawing: 'Schéma de rotation horaire à 90° des glyphes',
    hint: 'Un dessin montrant le pivotement à 90° pour lire les caractères ASCII orientés manque.',
  },

  // Réglettes coulissantes, miroirs & décalages alphabétiques/numériques
  avocat: {
    expectedDrawing: 'Réglette coulissante A–Z décalée de +10 (A ↔ K)',
    hint: 'Une double réglette ou couronne alignant l’alphabet clair sur l’alphabet décalé faciliterait la lecture immédiate.',
  },
  cassis: {
    expectedDrawing: 'Réglette coulissante A–Z décalée de +21 (K ↔ F / 6)',
    hint: 'Une double réglette avec repère sur K = 6 montrerait directement le sens du décalage.',
  },
  code_k6_cassis: {
    expectedDrawing: 'Schéma du pivot K = 6 et des deux alphabets alignés',
    hint: 'Une réglette annotant la correspondance K → 6 / +21 illustrerait la variante scoute.',
  },
  cesar_rot13: {
    expectedDrawing: 'Double couronne ou réglette symétrique à décalage +N',
    hint: 'Un cadran à deux anneaux rotatifs (dont la position symétrique ROT13) rendrait le chiffrement visuel.',
  },
  cesar_numerique: {
    expectedDrawing: 'Cadran circulaire des 10 chiffres (0–9) avec index de rotation',
    hint: 'Une roue graduée 0–9 montrerait visuellement le rebouclage modulo 10.',
  },
  atbash: {
    expectedDrawing: 'Miroir alphabétique A–M face à Z–N',
    hint: 'Un schéma en deux lignes inversées avec axe de symétrie central montrerait l’involutivité d’Atbash.',
  },
  affine: {
    expectedDrawing: 'Roue mod 26 annotée de la transformation (a·x + b) mod 26',
    hint: 'Un schéma reliant les multiplicateurs premiers avec 26 à la roue A–Z faciliterait la compréhension.',
  },
  a1z26: {
    expectedDrawing: 'Réglette graduée A=1 … Z=26 avec repères 5/10/15/20',
    hint: 'Une règle graduée bicolore A–Z / 1–26 accélérerait le repérage de rang sans compter.',
  },
  complement_a_9: {
    expectedDrawing: 'Schéma en paires miroirs (0↔9, 1↔8, 2↔7, 3↔6, 4↔5)',
    hint: 'Un arc reliant les cinq paires complémentaires illustrerait immédiatement le principe.',
  },
  substitution_mot_cle_10: {
    expectedDrawing: 'Réglette à 10 cases alignant le mot-clé sur 0–9',
    hint: 'Un bandeau à 10 alvéoles face aux chiffres 0–9 clarifierait l’encodage numérique.',
  },
  chiffre_rot: {
    expectedDrawing: 'Double réglette alphabétique coulissante (+N)',
    hint: 'Un schéma de règle à glissière illustrerait la translation d’alphabet.',
  },
  chiffre_rot1: {
    expectedDrawing: 'Réglette alphabétique à cran unique (+1)',
    hint: 'Une flèche montrant le décalage d’un rang vers la droite résumerait la règle.',
  },
  chiffre_rot5: {
    expectedDrawing: 'Cadran circulaire 0–9 à demi-tour opposé (+5)',
    hint: 'Un cercle à 10 graduations où chaque chiffre fait face à son opposé +5 serait immédiat.',
  },
  chiffre_rot18: {
    expectedDrawing: 'Double cadran concentré : couronne ROT13 + anneau ROT5',
    hint: 'Deux anneaux concentriques séparant lettres et chiffres clarifieraient ROT-18.',
  },
  chiffre_rot_47: {
    expectedDrawing: 'Cercle des 94 caractères ASCII imprimables (diamètre +47)',
    hint: 'Un cadran à 94 pas montrerait la symétrie entre symboles, chiffres et lettres.',
  },
  chiffre_rot8000: {
    expectedDrawing: 'Diagramme des plages Unicode sautées par +8000',
    hint: 'Un schéma des blocs de points de code montrerait le basculement ASCII ↔ idéogrammes CJK.',
  },
  chiffre_cesar_progressif: {
    expectedDrawing: 'Diagramme en escalier des décalages croissants (+1, +2, +3…)',
    hint: 'Un graphe d’incrémentation pas à pas montrerait l’augmentation du décalage à chaque lettre.',
  },
  chiffre_decalage_mot_cle: {
    expectedDrawing: 'Bandelette montrant le mot-clé dédoublonné suivi du reste de A–Z',
    hint: 'Un schéma comparant l’alphabet standard et l’alphabet réordonné rendrait la construction intuitive.',
  },

  // Tables polyalphabétiques, matrices & systèmes à clé
  chiffre_tritheme: {
    expectedDrawing: 'Tableau de Trithème avec tracé diagonal de progression',
    hint: 'Une grille illustrant le glissement d’une ligne à chaque position clarifierait l’usage sans mot-clé.',
  },
  chiffre_bellaso: {
    expectedDrawing: 'Double réglette à demi-alphabets coulissants de Bellaso',
    hint: 'Un dessin des deux bandes de 13 lettres glissant selon l’indicateur de clé manque.',
  },
  chiffre_gronsfeld: {
    expectedDrawing: 'Extrait de table à 10 lignes (0–9) + clé numérique répétée',
    hint: 'Un schéma montrant le choix des lignes 0 à 9 sous chaque chiffre de la clé clarifierait la méthode.',
  },
  chiffre_autoclave: {
    expectedDrawing: 'Schéma en chaîne montrant la réinjection du clair comme suite de clé',
    hint: 'Un diagramme fléché reliant la clé initiale puis le texte clair décalé illustrerait l’autoclave.',
  },
  chiffre_gromark: {
    expectedDrawing: 'Registre à décalage additif (Fibonacci mod 10) de Gromark',
    hint: 'Un schéma avec flèches d’addition de deux chiffres consécutifs montrerait la génération infinie de la clé.',
  },
  chiffre_quagmire: {
    expectedDrawing: 'Réglettes parallèles Quagmire à alphabets mélangés',
    hint: 'Un schéma d’alignement d’indicateur sur réglettes coulissantes illustrerait la famille Quagmire.',
  },
  chiffre_quagmire_1: {
    expectedDrawing: 'Réglette claire à mot-clé face aux alphabets ordonnés alignés',
    hint: 'Un diagramme comparant l’alphabet clair mélangé et la colonne d’indicateur faciliterait l’usage.',
  },
  chiffre_quagmire_2: {
    expectedDrawing: 'Réglette claire ordonnée face aux bandes chiffrées mélangées',
    hint: 'Un schéma montrant le glissement d’une bande mélangée sous A–Z rendrait Quagmire II clair.',
  },
  chiffre_quagmire_3: {
    expectedDrawing: 'Double bande utilisant le même alphabet mélangé décalé',
    hint: 'Un dessin des deux réglettes identiques coulissant l’une sous l’autre manque.',
  },
  chiffre_quagmire_4: {
    expectedDrawing: 'Trois bandes distinctes (clair, chiffré, indicateur vertical)',
    hint: 'Un diagramme à trois réglettes illustrerait la séparation complète des alphabets de Quagmire IV.',
  },
  chiffre_rozier: {
    expectedDrawing: 'Schéma de différence entre deux lettres de clé sur Tabula Recta',
    hint: 'Un diagramme montrant l’écart entre deux lettres clés consécutives éclairerait la méthode Rozier.',
  },
  chiffre_arnold: {
    expectedDrawing: 'Grille de repérage de lettres dans le texte clé d’Arnold',
    hint: 'Un schéma annotant les positions extraites dans un paragraphe modèle aiderait à visualiser le principe.',
  },
  chiffre_hill: {
    expectedDrawing: 'Schéma matriciel 2×2 multipliant un digramme [x, y] mod 26',
    hint: 'Un diagramme produit-matrice avec exemples numériques rendrait le calcul algébrique lisible.',
  },
  chiffre_monome_binome: {
    expectedDrawing: 'Damier 3×10 avec 8 monômes (0–7) et 2 lignes préfixées',
    hint: 'Une grille montrant pourquoi les cases vides de la 1re ligne deviennent préfixes des suivantes manque.',
  },
  chiffre_mccormick: {
    expectedDrawing: 'Schéma matriciel de substitution McCormick',
    hint: 'Un diagramme illustrant le repérage par tableau à coordonnées clarifierait la méthode.',
  },
  chiffre_homophonique: {
    expectedDrawing: 'Planche à fréquences pondérées (plusieurs nombres par lettre fréquente)',
    hint: 'Un schéma en colonnes proportionnelles à la fréquence (E, A, S, T…) montrerait l’équilibrage statistique.',
  },
  chiffre_nomenclature: {
    expectedDrawing: 'Planche de répertoire chiffré (mots entiers, syllabes, alphabet)',
    hint: 'Un fac-similé structuré de table de nomenclature diplomatique faciliterait la prise en main.',
  },
  chiffre_ragbaby: {
    expectedDrawing: 'Réglette à 24 lettres avec progression par rang dans le mot',
    hint: 'Un diagramme montrant l’incrément de position mot après mot sur l’alphabet de 24 cases manque.',
  },
  chiffre_trilitere: {
    expectedDrawing: 'Cube 3×3×3 à triplets ternaires (111–333)',
    hint: 'Une vue éclatée en 3 tranches 3×3 avec axes (1, 2, 3) faciliterait la lecture des trilitères.',
  },
  chiffre_wolseley: {
    expectedDrawing: 'Double réglette à 25 lettres en ordre opposé (Wolseley)',
    hint: 'Un schéma montrant l’alphabet clé écrit de gauche à droite puis de droite à gauche manque.',
  },
  sculpture_kryptos: {
    expectedDrawing: 'Schéma du panneau perforé et des 4 sections K1–K4 de Kryptos',
    hint: 'Un diagramme situant le tableau à mots-clés KRYPTOS / PALIMPSEST / ABSCISSA illustrerait le monument.',
  },

  // Binaire, signaux, claviers, livres & stéganographie
  binaire: {
    expectedDrawing: 'Réglette des poids binaires 128 · 64 · 32 · 16 · 8 · 4 · 2 · 1',
    hint: 'Une grille de 8 bits avec cases allumées/éteintes et valeurs de puissance de 2 faciliterait la conversion.',
  },
  code_gray: {
    expectedDrawing: 'Disque codeur optique binaire réfléchi (1 seul bit modifié par pas)',
    hint: 'Une roue concentrique à secteurs noirs/blancs montrerait l’avantage anti-ambiguïté du code Gray.',
  },
  code_excess_3: {
    expectedDrawing: 'Tableau visuel d’auto-complémentation (+3 sur quartet BCD)',
    hint: 'Un schéma en paires symétriques binaire 0↔9 montrerait l’inversion bit-à-bit d’Excess-3.',
  },
  code_wabun: {
    expectedDrawing: 'Planche télégraphique Kana / Morse Wabun',
    hint: 'Un diagramme classant les 46 syllabes Kana par colonnes a-i-u-e-o avec durées point/trait manque.',
  },
  code_indienne: {
    expectedDrawing: 'Planche symbolique du code Indienne',
    hint: 'Un schéma visuel regroupant les correspondances de l’alphabet simplifierait la lecture sur le terrain.',
  },
  code_touches_javascript: {
    expectedDrawing: 'Plan du clavier annoté avec les codes numériques JavaScript',
    hint: 'Un dessin des touches principales avec leur numéro keyCode JS éviterait de chercher dans une longue table.',
  },
  code_kenny_southpark: {
    expectedDrawing: 'Grille 3×3×3 des triplets m / p / f du code Kenny',
    hint: 'Un tableau matriciel ordonné par premier caractère (M, P, F) accélérerait le déchiffrement manuel.',
  },
  beale_cipher: {
    expectedDrawing: 'Texte de référence numéroté mot à mot avec initiales entourées',
    hint: 'Un extrait annoté montrant la numérotation 1, 2, 3… des mots rendrait le principe immédiat.',
  },
  book_cipher: {
    expectedDrawing: 'Page type annotée (Ligne : Mot : Lettre)',
    hint: 'Un croquis de page de livre avec repères de ligne, de rang de mot et de caractère manque.',
  },
  null_cipher: {
    expectedDrawing: 'Phrase porteuse annotée avec la N-ième lettre cerclée par mot',
    hint: 'Un exemple visuel soulignant l’acrostiche caché dans un texte innocent clarifierait la règle.',
  },
  one_time_pad: {
    expectedDrawing: 'Carnet de grille aléatoire avec addition modulaire chiffre par chiffre',
    hint: 'Un schéma vertical Clair + Masque = Chiffré montrerait l’opération lettre à lettre.',
  },
  polygraphia: {
    expectedDrawing: 'Tableau en colonnes parallèles de mots latins (Ave Maria)',
    hint: 'Une mise en page schématique montrant comment choisir librement une colonne par lettre manque.',
  },
  enigmes_topographiques: {
    expectedDrawing: 'Extrait schématique de carte IGN (sommets, cotes d’altitude, azimuts)',
    hint: 'Un croquis topographique montrant comment relier les toponymes relevés sur le fond de carte manque.',
  },
  ogham: {
    expectedDrawing: 'Pierre levée verticale montrant la lecture d’Ogham de bas en haut',
    hint: 'Un schéma de tige dressée avec les 4 familles d’encoches (droite, gauche, obliques, croisées) enrichirait l’annexe.',
  },
};

export function getMissingGraphicAnnexeSpec(
  moduleId: string,
  def?: AnnexeDefinition | null,
): MissingGraphicAnnexeSpec | null {
  if (
    def &&
    (def.diagramSvg ||
      (def.diagramSvgs && def.diagramSvgs.length > 0) ||
      (def.svgItems && def.svgItems.length > 0))
  ) {
    return null;
  }
  return MISSING_GRAPHIC_ANNEXE_SPECS[moduleId] ?? null;
}

export function hasMissingGraphicAnnexe(moduleId: string): boolean {
  return Boolean(MISSING_GRAPHIC_ANNEXE_SPECS[moduleId]);
}

export const DEFAULT_DOCUMENT_ACCENT_COLOR = '#c8102e';

export interface DocumentAnnexeColorPrefs {
  annexeColorMode?: AnnexeColorMode;
  accentColor?: string;
}

export interface ModuleAnnexePolicy {
  visibility: AnnexeVisibility;
  defaultHelpLevel: AnnexeHelpLevel;
  manifestAccentColor: string;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const DIGITS = '0123456789'.split('');

export const NON_ANNEXE_MODULE_IDS = new Set<string>([
  'texte_clair',
  'gilwell',
  'profil_altimetrique',
  'apercu_carte',
  'carte_simple',
  'codage_vertical',
]);

export function getModuleAnnexePolicy(moduleId: string): ModuleAnnexePolicy {
  const info = MODULE_INFO_MAP[moduleId];
  const manifest = getDiscoveredManifest(moduleId);

  const rawVis = info?.annexeVisibility ?? manifest?.annexeVisibility;
  let visibility: AnnexeVisibility = 'auto';
  if (NON_ANNEXE_MODULE_IDS.has(moduleId) || rawVis === 'none') {
    visibility = 'none';
  } else if (rawVis === 'optional') {
    visibility = 'optional';
  }

  const rawLvl = info?.defaultAnnexeHelpLevel ?? manifest?.defaultAnnexeHelpLevel;
  const defaultHelpLevel: AnnexeHelpLevel =
    rawLvl === 'schemas' || rawLvl === 'half' || rawLvl === 'all' ? rawLvl : 'all';

  const manifestAccentColor =
    info?.accentColor ||
    (typeof manifest?.accentColor === 'string' && manifest.accentColor ? manifest.accentColor : '') ||
    DEFAULT_DOCUMENT_ACCENT_COLOR;

  return {
    visibility,
    defaultHelpLevel,
    manifestAccentColor,
  };
}

export function isAnnexeDisabledForModule(moduleId: string): boolean {
  return getModuleAnnexePolicy(moduleId).visibility === 'none';
}

export function resolveDefaultAnnexeAccentColor(
  moduleId: string,
  docColorPrefs?: DocumentAnnexeColorPrefs,
): string {
  const mode: AnnexeColorMode = docColorPrefs?.annexeColorMode ?? 'single';
  if (mode === 'by_module') {
    return getModuleAnnexePolicy(moduleId).manifestAccentColor;
  }
  return docColorPrefs?.accentColor || DEFAULT_DOCUMENT_ACCENT_COLOR;
}

export const ANNEXE_ELIGIBLE_MODULES: ImplementedModuleInfo[] = IMPLEMENTED_MODULES.filter(
  (m) => !isAnnexeDisabledForModule(m.id),
);

export const ANNEXE_ELIGIBLE_SET = new Set<string>(ANNEXE_ELIGIBLE_MODULES.map((m) => m.id));

export function detectCarnetModuleIds(
  doc: CarnetDocument,
  extraModuleIds?: readonly string[],
): ImplementedModuleId[] {
  const found = new Set<ImplementedModuleId>();
  if (extraModuleIds) {
    for (const id of extraModuleIds) {
      if (id && !isAnnexeDisabledForModule(id) && ANNEXE_ELIGIBLE_SET.has(id)) {
        found.add(id as ImplementedModuleId);
      }
    }
  }
  for (const block of doc.blocks) {
    if (block.type === 'cipher') {
      if (!isAnnexeDisabledForModule(block.moduleId) && ANNEXE_ELIGIBLE_SET.has(block.moduleId)) {
        found.add(block.moduleId);
      }
      if (block.cipherStack) {
        for (const st of block.cipherStack) {
          if (
            st.moduleId &&
            !isAnnexeDisabledForModule(st.moduleId) &&
            ANNEXE_ELIGIBLE_SET.has(st.moduleId)
          ) {
            found.add(st.moduleId);
          }
        }
      }
      if (
        block.complementModuleId &&
        !isAnnexeDisabledForModule(block.complementModuleId) &&
        ANNEXE_ELIGIBLE_SET.has(block.complementModuleId)
      ) {
        found.add(block.complementModuleId);
      }
    } else if (block.type === 'markdown') {
      const occs = parseMarkdownCipherOccurrences(block.content);
      for (const occ of occs) {
        if (!isAnnexeDisabledForModule(occ.moduleId) && ANNEXE_ELIGIBLE_SET.has(occ.moduleId)) {
          found.add(occ.moduleId);
        }
        if (occ.parsedOpts.stack) {
          for (const st of occ.parsedOpts.stack) {
            if (
              st.moduleId &&
              !isAnnexeDisabledForModule(st.moduleId) &&
              ANNEXE_ELIGIBLE_SET.has(st.moduleId)
            ) {
              found.add(st.moduleId);
            }
          }
        }
        const compId = occ.parsedOpts.complementModuleId;
        if (
          compId &&
          !isAnnexeDisabledForModule(compId) &&
          ANNEXE_ELIGIBLE_SET.has(compId)
        ) {
          found.add(compId as ImplementedModuleId);
        }
      }
    }
  }
  return Array.from(found);
}

export function detectAutoAnnexeModuleIds(
  doc: CarnetDocument,
  extraModuleIds?: readonly string[],
): ImplementedModuleId[] {
  return detectCarnetModuleIds(doc, extraModuleIds).filter(
    (id) => getModuleAnnexePolicy(id).visibility === 'auto',
  );
}

function mergeDefinedOptions(
  target: EncodeOptions | undefined,
  incoming: EncodeOptions,
): EncodeOptions {
  const next: EncodeOptions = { ...(target || {}) };
  for (const [k, v] of Object.entries(incoming)) {
    if (v !== undefined && v !== '' && next[k as keyof EncodeOptions] === undefined) {
      (next as Record<string, unknown>)[k] = v;
    }
  }
  return next;
}

/**
 * Extracts active per-module encoding options used across all blocks and markdown
 * cipher tags in the carnet so each annexe matches the exact encoding representation.
 */
export function detectCarnetModuleOptions(
  doc: CarnetDocument,
): Record<string, EncodeOptions> {
  const map: Record<string, EncodeOptions> = {};

  for (const block of doc.blocks) {
    if (block.type === 'cipher') {
      const mMode = block.morseMode === 'symbols' ? 'unicode' : block.morseMode;
      const blockOpts: EncodeOptions = {
        key: block.vigenereKey,
        offset: block.caesarOffset,
        morseMode: mMode,
        morseSeparatorMode: block.morseSeparatorMode,
        morseDot: block.morseDot,
        morseDash: block.morseDash,
        morseLetterSep: block.morseLetterSep,
        morseWordSep: block.morseWordSep,
        polybeVariant: block.polybeVariant,
        maritimeMode: block.maritimeMode ?? 'svg',
        templierMode: block.templierMode ?? 'svg',
        drapeauxMode: block.drapeauxMode ?? 'svg',
        semaphoreMode: block.semaphoreMode ?? 'svg',
        semaphoreBase: block.semaphoreBase ?? 'person',
        semaphoreStyle: block.semaphoreStyle ?? 'regular',
        semaphoreNumeralMarkers: block.semaphoreNumeralMarkers ?? true,
        dancingMenMode: block.dancingMenMode ?? 'svg',
        dancingMenFlagMode: block.dancingMenFlagMode ?? 'word_end',
        diceCipherMode: block.diceCipherMode ?? 'origin_single',
        diceKey: block.diceKey ?? '1,1,1,1,1',
        diceRenderStyle: block.diceRenderStyle ?? 'svg',
        dorabellaMode: block.dorabellaMode ?? 'svg',
        dorabellaVariant: block.dorabellaVariant ?? 'direct',
        dorabellaKey: block.dorabellaKey ?? 'DORABELLA',
        fontanaMode: block.fontanaMode ?? 'svg',
        fontanaLatinEquiv: block.fontanaLatinEquiv ?? true,
        mandalorianMode: block.mandalorianMode ?? 'svg',
        hexahueMode: block.hexahueMode ?? 'svg',
        hexahueSpaceStyle: block.hexahueSpaceStyle ?? 'black',
        klingonMode: block.klingonMode ?? 'svg',
        klingonStyle: block.klingonStyle ?? 'hasta',
        aurebeshMode: block.aurebeshMode ?? 'svg',
        aurebeshStyle: block.aurebeshStyle ?? 'standard',
        aurebeshDigraphs: block.aurebeshDigraphs ?? true,
        tradeCodeMode: block.tradeCodeMode ?? 'svg',
        gnommishMode: block.gnommishMode ?? 'svg',
        deadspaceMode: block.deadspaceMode ?? 'svg',
        gerudoMode: block.gerudoMode ?? 'svg',
        sheikahMode: block.sheikahMode ?? 'svg',
        sheikahStyle: block.sheikahStyle ?? 'regular',
        hylianBotwMode: block.hylianBotwMode ?? 'svg',
        hylianSsMode: block.hylianSsMode ?? 'svg',
        ...(block.pluginOptions ?? {}),
        hylianTpMode: block.hylianTpMode ?? 'svg',
        hylianTpStyle: block.hylianTpStyle ?? 'gcn_regular',
        hylianWwMode: block.hylianWwMode ?? 'svg',
        hylian64Mode: block.hylian64Mode ?? 'svg',
        chineseVariant: block.chineseVariant ?? 'classic',
        chineseDigits: block.chineseDigits ?? false,
        chineseRotate90: block.chineseRotate90 ?? false,
        mapCipherMode: block.mapCipherMode ?? 'svg',
        verticalStyle: block.verticalStyle ?? 'courbes',
        verticalDirection: block.verticalDirection ?? 'rows_bottom_up',
        verticalRotationMode: block.verticalRotationMode,
        verticalVariableRotation: block.verticalVariableRotation,
        verticalStrokeWidth: block.verticalStrokeWidth ?? 2.0,
        verticalHandwritten: block.verticalHandwritten ?? 65,
        verticalCurveRadius: block.verticalCurveRadius ?? 75,
        verticalWearGaps: block.verticalWearGaps ?? 35,
        verticalMaxRows: block.verticalMaxRows ?? 0,
        verticalRuledLines: block.verticalRuledLines ?? false,
        verticalMode: block.verticalMode ?? 'svg',
        wizpenCase: block.wizpenCase ?? 'lowercase',
        wizpenSpacing: block.wizpenSpacing ?? 'compact',
        wizpenMode: block.wizpenMode ?? 'svg',
        pigpenMode: block.pigpenMode ?? 'svg',
        variant: block.baseVariant,
        t9WordSeparator: block.t9WordSeparator,
        tapFormat: block.tapFormat,
        faces: block.faces,
        rails: block.rails,
        period: block.period,
        preserveSpaces: block.preserveSpaces,
        affineA: block.affineA,
        affineB: block.affineB,
        runesMode: block.runesMode,
        runeSeparator: block.runeSeparator,
        oghamMode: block.oghamMode,
        oghamFeathers: block.oghamFeathers,
        brailleNumericPrefix: block.brailleNumericPrefix,
        brailleFrenchAccents: block.brailleFrenchAccents,
        greekMode: block.greekMode,
        greekCase: block.greekCase,
        greekFont: block.greekFont,
        tengwarMode: block.tengwarMode,
        tengwarFont: block.tengwarFont as EncodeOptions['tengwarFont'],
        noirParlerMode: block.noirParlerMode,
        cirthMode: block.cirthMode,
        cirthFont: block.cirthFont,
        cirthSeparator: block.cirthSeparator,
        moonRuneMode: block.moonRuneMode,
        moonRunesFont: block.moonRunesFont,
        runesFont: block.runesFont,
        oghamFont: block.oghamFont,
        brailleFont: block.brailleFont,
        cipherFont: block.cipherFont,
        romanDigits: block.romanDigits,
        transpositionMode: block.transpositionMode,
        routePattern: block.routePattern,
        spiralMode: block.spiralMode,
        keyboardLayout: block.keyboardLayout,
        pipeline: block.pipeline,
        bookText: block.bookText,
        precision: block.precision,
        utmFormat: block.utmFormat,
        paceLengthCm: block.paceLengthCm,
        walkSpeedKmh: block.walkSpeedKmh,
        startTime: block.startTime,
        refPoint: block.refPoint,
      };
      map[block.moduleId] = mergeDefinedOptions(map[block.moduleId], blockOpts);

      if (block.cipherStack && block.cipherStack.length > 0) {
        for (const st of block.cipherStack) {
          if (st.moduleId && st.options) {
            map[st.moduleId] = mergeDefinedOptions(map[st.moduleId], st.options);
          }
        }
      }

      if (block.complementModuleId) {
        const primarySchemaKeys = new Set(
          (MODULE_SETTINGS_MAP[block.moduleId] || []).map((f) => f.key),
        );
        const compOpts: EncodeOptions = {
          ...blockOpts,
          ...(primarySchemaKeys.has('offset') ? { offset: undefined } : {}),
          ...(primarySchemaKeys.has('key') ? { key: undefined } : {}),
        };
        map[block.complementModuleId] = mergeDefinedOptions(
          map[block.complementModuleId],
          compOpts,
        );
      }
    } else if (block.type === 'markdown') {
      const occs = parseMarkdownCipherOccurrences(block.content);
      for (const occ of occs) {
        const occOpts: EncodeOptions = { ...occ.parsedOpts };
        if (occ.moduleId === 'maritime' && !occOpts.maritimeMode) {
          occOpts.maritimeMode = 'svg';
        }
        if (occ.moduleId === 'templier' && !occOpts.templierMode) {
          occOpts.templierMode = 'svg';
        }
        if (occ.moduleId === 'drapeaux' && !occOpts.drapeauxMode) {
          occOpts.drapeauxMode = 'svg';
        }
        if (occ.moduleId === 'semaphore' && !occOpts.semaphoreMode) {
          occOpts.semaphoreMode = 'svg';
        }
        if (occ.moduleId === 'dancing_men' && !occOpts.dancingMenMode) {
          occOpts.dancingMenMode = 'svg';
        }
        if (occ.moduleId === 'dice_cipher') {
          if (!occOpts.diceCipherMode) occOpts.diceCipherMode = 'origin_single';
          if (!occOpts.diceRenderStyle) occOpts.diceRenderStyle = 'svg';
        }
        if (occ.moduleId === 'dorabella' && !occOpts.dorabellaMode) {
          occOpts.dorabellaMode = 'svg';
        }
        if (occ.moduleId === 'fontana_cipher' && !occOpts.fontanaMode) {
          occOpts.fontanaMode = 'svg';
        }
        if (occ.moduleId === 'mandalorian_mandoa' && !occOpts.mandalorianMode) {
          occOpts.mandalorianMode = 'svg';
        }
        if (occ.moduleId === 'hexahue' && !occOpts.hexahueMode) {
          occOpts.hexahueMode = 'svg';
        }
        if (occ.moduleId === 'klingon_piqad') {
          if (!occOpts.klingonMode) occOpts.klingonMode = 'svg';
          if (!occOpts.klingonStyle) occOpts.klingonStyle = 'hasta';
        }
        if (occ.moduleId === 'aurebesh') {
          if (!occOpts.aurebeshMode) occOpts.aurebeshMode = 'svg';
          if (!occOpts.aurebeshStyle) occOpts.aurebeshStyle = 'standard';
        }
        if (occ.moduleId === 'star_wars_trade_code' && !occOpts.tradeCodeMode) {
          occOpts.tradeCodeMode = 'svg';
        }
        if (occ.moduleId === 'gnommish' && !occOpts.gnommishMode) {
          occOpts.gnommishMode = 'svg';
        }
        if (occ.moduleId === 'deadspace' && !occOpts.deadspaceMode) {
          occOpts.deadspaceMode = 'svg';
        }
        if (occ.moduleId === 'gerudo' && !occOpts.gerudoMode) {
          occOpts.gerudoMode = 'svg';
        }
        if (occ.moduleId === 'sheikah_botw') {
          if (!occOpts.sheikahMode) occOpts.sheikahMode = 'svg';
          if (!occOpts.sheikahStyle) occOpts.sheikahStyle = 'regular';
        }
        if (occ.moduleId === 'hylian_botw' && !occOpts.hylianBotwMode) {
          occOpts.hylianBotwMode = 'svg';
        }
        if (occ.moduleId === 'hylian_ss' && !occOpts.hylianSsMode) {
          occOpts.hylianSsMode = 'svg';
        }
        if (occ.moduleId === 'hylian_tp') {
          if (!occOpts.hylianTpMode) occOpts.hylianTpMode = 'svg';
          if (!occOpts.hylianTpStyle) occOpts.hylianTpStyle = 'gcn_regular';
        }
        if (occ.moduleId === 'hylian_ww' && !occOpts.hylianWwMode) {
          occOpts.hylianWwMode = 'svg';
        }
        if (occ.moduleId === 'hylian_64' && !occOpts.hylian64Mode) {
          occOpts.hylian64Mode = 'svg';
        }
        if (occ.moduleId === 'code_chinois') {
          if (!occOpts.chineseVariant) occOpts.chineseVariant = 'classic';
          if (occOpts.chineseDigits === undefined) occOpts.chineseDigits = false;
          if (occOpts.chineseRotate90 === undefined) occOpts.chineseRotate90 = false;
        }
        if (occ.moduleId === 'map_cipher' && !occOpts.mapCipherMode) {
          occOpts.mapCipherMode = 'svg';
        }
        if (occ.moduleId === 'codage_vertical') {
          if (!occOpts.verticalStyle) occOpts.verticalStyle = 'courbes';
          if (!occOpts.verticalDirection) occOpts.verticalDirection = 'rows_bottom_up';
          if (!occOpts.verticalMode) occOpts.verticalMode = 'svg';
          if (occOpts.verticalRuledLines === undefined) occOpts.verticalRuledLines = false;
        }
        if (occ.moduleId === 'noir_parler' && !occOpts.tengwarFont) {
          occOpts.tengwarFont = 'svg_ring';
        }
        if (occ.moduleId === 'langues_sennaar' && !occOpts.sennaarLanguage) {
          occOpts.sennaarLanguage = 'devotees';
        }
        map[occ.moduleId] = mergeDefinedOptions(map[occ.moduleId], occOpts);

        if (occ.parsedOpts.stack && occ.parsedOpts.stack.length > 0) {
          for (const st of occ.parsedOpts.stack) {
            if (st.moduleId && st.options) {
              map[st.moduleId] = mergeDefinedOptions(map[st.moduleId], st.options);
            }
          }
        }

        if (occ.parsedOpts.complementModuleId) {
          const compId = occ.parsedOpts.complementModuleId;
          const primarySchemaKeys = new Set(
            (MODULE_SETTINGS_MAP[occ.moduleId] || []).map((f) => f.key),
          );
          const compOpts: EncodeOptions = {
            ...occOpts,
            ...(primarySchemaKeys.has('offset') ? { offset: undefined } : {}),
            ...(primarySchemaKeys.has('key') ? { key: undefined } : {}),
          };
          map[compId] = mergeDefinedOptions(map[compId], compOpts);
        }
      }
    }
  }

  return map;
}

export function buildAnnexeBlock(
  moduleId: ImplementedModuleId,
  opts?: { pinned?: boolean; showExplanation?: boolean },
): Extract<CarnetBlock, { type: 'annexe' }> {
  return {
    id: `ann_${moduleId}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    type: 'annexe',
    moduleId,
    collapsed: false,
    pinned: opts?.pinned ?? false,
    showExplanation: opts?.showExplanation ?? true,
  };
}

export function getActiveAnnexeModuleIds(doc: CarnetDocument): ImplementedModuleId[] {
  return doc.blocks
    .filter((b): b is Extract<CarnetBlock, { type: 'annexe' }> => b.type === 'annexe')
    .map((b) => b.moduleId);
}

export function getDefaultEnabledAnnexes(doc: CarnetDocument): string[] {
  const fromBlocks = getActiveAnnexeModuleIds(doc);
  if (fromBlocks.length > 0 || doc.dismissedAnnexes !== undefined) {
    return fromBlocks;
  }
  if (doc.enabledAnnexes) {
    return doc.enabledAnnexes.filter((id) => ANNEXE_ELIGIBLE_SET.has(id));
  }
  return detectAutoAnnexeModuleIds(doc);
}

export function migrateLegacyCipherBlocks(doc: CarnetDocument): CarnetDocument {
  let changed = false;
  const blocks = doc.blocks.map((b): CarnetBlock => {
    if (b.type !== 'cipher') return b;
    changed = true;
    return {
      id: b.id,
      type: 'markdown',
      title: b.title,
      stageTag: b.stageTag,
      content: buildCipherTagSnippet(b),
      textAlign: b.textAlign,
      textColor: b.textColor,
      fontScale: b.fontScale,
      isSolutionOverride: b.isSolutionOverride,
    };
  });
  return changed ? { ...doc, blocks } : doc;
}

export function syncAnnexeBlocks(
  rawDoc: CarnetDocument,
  extraModuleIds?: readonly string[],
): CarnetDocument {
  const doc = migrateLegacyCipherBlocks(rawDoc);
  const detectedIds = detectCarnetModuleIds(doc, extraModuleIds);
  const autoDetectedIds = detectAutoAnnexeModuleIds(doc, extraModuleIds);
  const detectedSet = new Set<string>(detectedIds);
  const autoDetectedSet = new Set<string>(autoDetectedIds);

  const hasAnnexeBlocks = doc.blocks.some((b) => b.type === 'annexe');
  const isLegacyMigration = doc.dismissedAnnexes === undefined && !hasAnnexeBlocks;

  if (isLegacyMigration) {
    const legacyEnabled = doc.enabledAnnexes
      ? Array.from(new Set(doc.enabledAnnexes.filter((id) => ANNEXE_ELIGIBLE_SET.has(id))))
      : autoDetectedIds;
    const nextDismissed = autoDetectedIds.filter((id) => !legacyEnabled.includes(id));
    const addedBlocks = legacyEnabled.map((id) =>
      buildAnnexeBlock(id as ImplementedModuleId, {
        pinned: !autoDetectedSet.has(id),
      }),
    );
    return {
      ...doc,
      enabledAnnexes: undefined,
      dismissedAnnexes: nextDismissed,
      blocks: [...doc.blocks, ...addedBlocks],
    };
  }

  const seenAnnexeModules = new Set<string>();
  let blocksChanged = false;
  const filteredBlocks: CarnetBlock[] = [];

  for (const b of doc.blocks) {
    if (b.type === 'annexe') {
      if (!ANNEXE_ELIGIBLE_SET.has(b.moduleId) || seenAnnexeModules.has(b.moduleId)) {
        blocksChanged = true;
        continue;
      }
      if (!b.pinned && !autoDetectedSet.has(b.moduleId)) {
        blocksChanged = true;
        continue;
      }
      seenAnnexeModules.add(b.moduleId);
      if (b.collapsed) {
        blocksChanged = true;
        filteredBlocks.push({ ...b, collapsed: false });
        continue;
      }
    }
    filteredBlocks.push(b);
  }

  const rawDismissed = doc.dismissedAnnexes ?? [];
  const nextDismissed = rawDismissed.filter(
    (id) =>
      ANNEXE_ELIGIBLE_SET.has(id) &&
      (autoDetectedSet.has(id) || detectedSet.has(id)) &&
      !seenAnnexeModules.has(id),
  );
  const dismissedSet = new Set(nextDismissed);

  const newAnnexeBlocks: CarnetBlock[] = [];
  for (const id of autoDetectedIds) {
    if (!seenAnnexeModules.has(id) && !dismissedSet.has(id)) {
      newAnnexeBlocks.push(buildAnnexeBlock(id, { pinned: false }));
      seenAnnexeModules.add(id);
      blocksChanged = true;
    }
  }

  const dismissedChanged =
    nextDismissed.length !== rawDismissed.length ||
    nextDismissed.some((id, idx) => id !== rawDismissed[idx]) ||
    doc.dismissedAnnexes === undefined;

  if (!blocksChanged && !dismissedChanged && doc.enabledAnnexes === undefined) {
    return doc;
  }

  return {
    ...doc,
    enabledAnnexes: undefined,
    dismissedAnnexes: nextDismissed,
    blocks: blocksChanged ? [...filteredBlocks, ...newAnnexeBlocks] : doc.blocks,
  };
}

function buildFlagTileSvg(hex: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 26 26"><line x1="4" y1="2" x2="4" y2="24" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><polygon points="5,3 23,9 5,15" fill="${hex}" stroke="rgba(128,128,128,0.45)" stroke-width="0.8"/></svg>`;
}

export interface AnnexeConfigInput {
  accentColor?: string;
  helpLevel?: AnnexeHelpLevel;
  showDigits?: boolean;
  showLetterTable?: boolean;
  showExplanation?: boolean;
  dotRadius?: number;
  skeletonWidth?: number;
  skeletonOpacity?: number;
  strokeWidth?: number;
  customLabels?: Record<string, string>;
  customColors?: Record<string, string>;
  bookText?: string;
}

function applyAnnexeOverrides(
  def: AnnexeDefinition,
  cfg: AnnexeConfigInput,
  policy: ModuleAnnexePolicy,
  resolvedDefaultAccentColor: string,
): AnnexeDefinition {
  const custom = cfg.customLabels || {};
  const helpLevel: AnnexeHelpLevel =
    cfg.helpLevel ?? policy.defaultHelpLevel ?? def.defaultHelpLevel ?? 'all';
  const showHalf = helpLevel === 'half';
  const hasDiagrams = Boolean(
    def.diagramSvg || (def.diagramSvgs && def.diagramSvgs.length > 0),
  );
  const schemasOnly = helpLevel === 'schemas' && hasDiagrams;

  const nextPairs = schemasOnly
    ? undefined
    : showHalf && def.pairs && def.pairs.length > 8 && !def.diagramSvgs
      ? def.pairs.slice(0, Math.ceil(def.pairs.length / 2))
      : def.pairs;

  const nextSvgItems = schemasOnly
    ? undefined
    : showHalf && def.svgItems && def.svgItems.length > 6 && !def.diagramSvgs
      ? def.svgItems.slice(0, Math.ceil(def.svgItems.length / 2))
      : def.svgItems;

  const cleanAnnexeText = (raw: string): string =>
    raw
      .replace(/\s*·\s*/g, ', ')
      .replace(/\s*—\s*/g, ' - ')
      .replace(/\s*↔\s*/g, ' / ')
      .replace(/\s*→\s*/g, ' vers ')
      .replace(/\\/g, ' / ');

  const hasGraphicVisual = Boolean(
    hasDiagrams || (nextSvgItems && nextSvgItems.length > 0),
  );

  return {
    ...def,
    title:
      custom.title !== undefined && custom.title !== ''
        ? custom.title
        : cleanAnnexeText(def.title),
    subtitle:
      custom.subtitle !== undefined && custom.subtitle !== ''
        ? custom.subtitle
        : cleanAnnexeText(def.subtitle),
    explanation:
      cfg.showExplanation === false
        ? undefined
        : custom.explanation !== undefined && custom.explanation !== ''
          ? custom.explanation
          : def.explanation,
    pairs: nextPairs,
    svgItems: nextSvgItems,
    gridRows: schemasOnly ? undefined : def.gridRows,
    digitsPairs: schemasOnly ? undefined : def.digitsPairs,
    digitsSvgItems: schemasOnly ? undefined : def.digitsSvgItems,
    extraGroups: schemasOnly ? undefined : def.extraGroups,
    supportsHelpLevel:
      def.supportsHelpLevel ??
      Boolean(
        hasDiagrams ||
          (def.pairs && def.pairs.length > 8) ||
          (def.svgItems && def.svgItems.length > 6),
      ),
    supportsAccentColor: def.supportsAccentColor ?? true,
    defaultAccentColor: def.defaultAccentColor ?? resolvedDefaultAccentColor,
    moduleManifestAccentColor: policy.manifestAccentColor,
    defaultHelpLevel: policy.defaultHelpLevel,
    supportsSchemasOnly: hasDiagrams,
    missingGraphicAnnexe: hasGraphicVisual
      ? undefined
      : MISSING_GRAPHIC_ANNEXE_SPECS[def.moduleId],
  };
}

export function getModuleAnnexeDefinition(
  moduleId: string,
  options: EncodeOptions = {},
  annexeConfig: AnnexeConfigInput = {},
  docColorPrefs?: DocumentAnnexeColorPrefs,
): AnnexeDefinition | null {
  if (isAnnexeDisabledForModule(moduleId)) return null;
  const policy = getModuleAnnexePolicy(moduleId);
  const { morseTable, polybeRows, natoMap } = getModuleTables();
  const helpLevel: AnnexeHelpLevel = annexeConfig.helpLevel ?? policy.defaultHelpLevel ?? 'all';
  const diagramHelpLevel: 'all' | 'half' = helpLevel === 'half' ? 'half' : 'all';
  const customLabels = annexeConfig.customLabels || {};
  const customColors = annexeConfig.customColors || {};
  const showDigits = Boolean(annexeConfig.showDigits);
  const showLetterTable =
    helpLevel !== 'schemas' && (annexeConfig.showLetterTable ?? (helpLevel === 'all'));
  const resolvedDefaultAccentColor = resolveDefaultAnnexeAccentColor(moduleId, docColorPrefs);
  const resolvedAccentColor = annexeConfig.accentColor || resolvedDefaultAccentColor;
  const cipherFontClass =
    options.cipherFont === 'mono'
      ? 'font-mono'
      : options.cipherFont === 'serif'
        ? 'font-editorial'
        : 'font-ui-clean';

  const finalize = (def: AnnexeDefinition): AnnexeDefinition =>
    applyAnnexeOverrides(def, annexeConfig, policy, resolvedDefaultAccentColor);

  switch (moduleId as ImplementedModuleId) {
    case 'morse': {
      const rawMode = options.morseMode === 'symbols' ? 'unicode' : (options.morseMode ?? 'unicode');
      const isFont = rawMode === 'font';
      const isHalf = helpLevel === 'half';
      const dotRadius = annexeConfig.dotRadius ?? 6.2;
      const strokeWidth = annexeConfig.strokeWidth ?? 3.0;
      const defaultDot = rawMode === 'ascii' ? '.' : '·';
      const defaultDash = rawMode === 'ascii' ? '-' : '−';
      const dotSym = options.morseDot || defaultDot;
      const dashSym = options.morseDash || defaultDash;
      const sepMode = options.morseSeparatorMode ?? 'slash_double';
      const letterSep =
        options.morseLetterSep ?? (sepMode === 'space_slash' ? ' ' : ' / ');
      const wordSep =
        options.morseWordSep ?? (sepMode === 'space_slash' ? ' / ' : ' // ');

      const subtitle = isFont
        ? 'Rendu par police Morse (morse.ttf) identique au texte'
        : `Point ${dotSym} · Trait ${dashSym} · Lettres «${letterSep}» · Mots «${wordSep}»`;

      const encodeMorseChar = (ch: string) =>
        encodeWithModule('morse', ch, {
          ...options,
          morseMode: rawMode,
          morseDot: dotSym,
          morseDash: dashSym,
        });

      const letterPairs = Object.keys(morseTable)
        .filter((k) => /^[a-z]$/.test(k))
        .map((ch) => ({
          key: ch.toUpperCase(),
          value: encodeMorseChar(ch),
          valueClass: isFont ? 'font-morse' : (cipherFontClass || 'font-mono'),
        }));

      const digitsPairs = showDigits
        ? Object.keys(morseTable)
            .filter((k) => /^[0-9]$/.test(k))
            .map((d) => ({
              key: d,
              value: encodeMorseChar(d),
              valueClass: isFont ? 'font-morse' : (cipherFontClass || 'font-mono'),
            }))
        : undefined;

      return finalize({
        moduleId: 'morse',
        title: 'Morse International',
        subtitle,
        explanation:
          'Partez de DÉPART au centre de l’arbre : suivez un point (●) vers la gauche/bas ou un trait (▬) vers la droite/bas jusqu’à la lettre voulue.',
        valueClass: isFont ? 'font-morse' : (cipherFontClass || 'font-mono'),
        diagramSvg: renderMorseTreeDiagramSVG({
          accentColor: resolvedAccentColor,
          dotRadius,
          strokeWidth,
          customLabels,
        }),
        pairs: showLetterTable && !isHalf ? letterPairs : undefined,
        digitsPairs,
        supportsHelpLevel: true,
        supportsDigitsToggle: true,
        supportsLetterTableToggle: true,
        supportsAccentColor: true,
        supportsSizing: true,
        defaultAccentColor: resolvedDefaultAccentColor,
        defaultDotRadius: 6.2,
        defaultStrokeWidth: 3.0,
        editableFields: [
          { key: 'morse_start', label: 'Départ', defaultValue: 'DÉPART' },
          {
            key: 'morse_credit',
            label: 'Crédit',
            defaultValue: 'Schéma d’après Dave Nathanson KG6ZJO (copyleft 2010)',
          },
          { key: 'morse_legend_dot', label: 'Légende point', defaultValue: 'Point (court)' },
          { key: 'morse_legend_dash', label: 'Légende trait', defaultValue: 'Trait (long)' },
        ],
      });
    }

    case 'vigenere': {
      const activeKey = ((options.key || 'MOUSTACHE').toUpperCase().replace(/[^A-Z]/g, '') || 'MOUSTACHE');
      const isHalf = helpLevel === 'half';
      const strokeWidth = annexeConfig.strokeWidth ?? 2.3;
      const colColor = customColors.tr_col || '#2563EB';
      const rowColor = customColors.tr_row || '#16A34A';
      const zebraRowColor = customColors.tr_zebra_row || '#64748B';
      const zebraColColor = customColors.tr_zebra_col || '#3B82F6';
      const uniqueKeyLetters = Array.from(new Set(activeKey.split('')));

      return finalize({
        moduleId: 'vigenere',
        title: 'Vigenère (Tabula Recta)',
        subtitle: `Clé ${activeKey} · Ligne clé × Colonne clair = Chiffré`,
        explanation:
          'Répétez le mot-clé au-dessus du message. Pour chiffrer, repérez la lettre de la clé sur l’axe gauche et la lettre en clair en haut : leur intersection donne la lettre chiffrée. Pour déchiffrer, cherchez la lettre chiffrée sur la ligne de la clé, puis remontez lire le clair en haut.',
        diagramSvg: renderTabulaRectaDiagramSVG({
          variant: 'vigenere',
          accentColor: resolvedAccentColor,
          colColor,
          rowColor,
          zebraRowColor,
          zebraColColor,
          strokeWidth,
          showExample: !isHalf,
          customLabels,
        }),
        pairs:
          showLetterTable && !isHalf
            ? uniqueKeyLetters.map((kCh) => {
                const shift = kCh.charCodeAt(0) - 65;
                return {
                  key: `Clé ${kCh}`,
                  value: `+${shift} (A→${kCh})`,
                };
              })
            : undefined,
        notes: [
          'Chiffrement : Ligne Clé (C) × Colonne Clair (M) = Chiffré (O).',
          'Déchiffrement : sur la ligne Clé (C), trouver (O) puis remonter à la colonne Clair (M).',
          `Clé active : ${activeKey}`,
        ],
        supportsHelpLevel: true,
        supportsLetterTableToggle: true,
        supportsAccentColor: true,
        defaultAccentColor: resolvedDefaultAccentColor,
        editableFields: [
          { key: 'tr_title', label: 'Titre', defaultValue: 'Règle de lecture croisée sur Tabula Recta' },
          { key: 'tr_top_label', label: 'Axe haut', defaultValue: 'Alphabet clair (Texte en clair)' },
          { key: 'tr_left_label', label: 'Axe gauche', defaultValue: 'Alphabet de la clé' },
          { key: 'tr_formula', label: 'Formule', defaultValue: 'Clé (C) × Clair (M) = Chiffré (O)' },
        ],
        colorFields: [
          { key: 'tr_col', label: 'Colonne & flèche', defaultValue: '#2563EB' },
          { key: 'tr_row', label: 'Ligne & flèche', defaultValue: '#16A34A' },
          { key: 'tr_zebra_row', label: 'Alternance lignes', defaultValue: '#64748B' },
          { key: 'tr_zebra_col', label: 'Alternance colonnes', defaultValue: '#3B82F6' },
        ],
      });
    }

    case 'chiffre_beaufort': {
      const isVariante = options.beaufortVariant === 'variante';
      const activeKey = ((options.key || 'MOUSTACHE').toUpperCase().replace(/[^A-Z]/g, '') || 'MOUSTACHE');
      const isHalf = helpLevel === 'half';
      const strokeWidth = annexeConfig.strokeWidth ?? 2.3;
      const colColor = customColors.tr_col || '#2563EB';
      const rowColor = customColors.tr_row || '#16A34A';
      const zebraRowColor = customColors.tr_zebra_row || '#64748B';
      const zebraColColor = customColors.tr_zebra_col || '#3B82F6';
      const uniqueKeyLetters = Array.from(new Set(activeKey.split('')));

      return finalize({
        moduleId: 'chiffre_beaufort',
        title: isVariante
          ? 'Variante de Beaufort (Tabula Recta)'
          : 'Beaufort (Tabula Recta)',
        subtitle: isVariante
          ? `Clé ${activeKey} · Décalage inversé : Clair − Clé mod 26`
          : `Clé ${activeKey} · Réciproque : Clé − Clair mod 26`,
        explanation: isVariante
          ? 'Cherchez la lettre de la clé sur l’axe gauche, avancez sur sa ligne jusqu’à trouver la lettre en clair dans la grille, puis remontez lire la lettre chiffrée en haut. Pour déchiffrer, croisez Ligne Clé × Colonne Chiffré comme en Vigenère.'
          : 'Partez de la lettre en clair sur l’axe du haut, descendez dans sa colonne jusqu’à trouver la lettre de la clé dans la grille, puis lisez le résultat sur l’axe de gauche. L’opération est réciproque : chiffrer et déchiffrer suivent exactement le même chemin.',
        diagramSvg: renderTabulaRectaDiagramSVG({
          variant: isVariante ? 'beaufort_variante' : 'beaufort_standard',
          accentColor: resolvedAccentColor,
          colColor,
          rowColor,
          zebraRowColor,
          zebraColColor,
          strokeWidth,
          showExample: !isHalf,
          customLabels,
        }),
        pairs:
          showLetterTable && !isHalf
            ? uniqueKeyLetters.map((kCh) => {
                const shift = kCh.charCodeAt(0) - 65;
                return {
                  key: `Clé ${kCh}`,
                  value: isVariante ? `−${shift} (C=P−${shift})` : `${shift}−P (A→${kCh})`,
                };
              })
            : undefined,
        notes: isVariante
          ? [
              'Chiffrement : Ligne Clé (C) → trouver Clair (O) → remonter en colonne = Chiffré (M).',
              'Déchiffrement : Ligne Clé (C) × Colonne Chiffré (M) = Clair (O).',
              `Clé active : ${activeKey}`,
            ]
          : [
              'Chiffrement & Déchiffrement (réciproque) : Colonne Clair (M) ↓ trouver Clé (O) ← lire à gauche = Chiffré (C).',
              `Clé active : ${activeKey}`,
            ],
        supportsHelpLevel: true,
        supportsLetterTableToggle: true,
        supportsAccentColor: true,
        defaultAccentColor: resolvedDefaultAccentColor,
        editableFields: isVariante
          ? [
              { key: 'tr_title', label: 'Titre', defaultValue: 'Règle de lecture Variante Beaufort sur Tabula Recta' },
              { key: 'tr_top_label', label: 'Axe haut', defaultValue: 'Alphabet chiffré (Résultat)' },
              { key: 'tr_left_label', label: 'Axe gauche', defaultValue: 'Alphabet de la clé' },
              { key: 'tr_formula', label: 'Formule', defaultValue: 'Clair (O) − Clé (C) = Chiffré (M)' },
            ]
          : [
              { key: 'tr_title', label: 'Titre', defaultValue: 'Règle de lecture Beaufort sur Tabula Recta' },
              { key: 'tr_top_label', label: 'Axe haut', defaultValue: 'Alphabet clair / chiffré (Entrée)' },
              { key: 'tr_left_label', label: 'Axe gauche', defaultValue: 'Alphabet résultant (Chiffré / Clair)' },
              { key: 'tr_formula', label: 'Formule', defaultValue: 'Clé (O) − Clair (M) = Chiffré (C) · (réciproque)' },
            ],
        colorFields: [
          { key: 'tr_col', label: 'Colonne & flèche', defaultValue: '#2563EB' },
          { key: 'tr_row', label: 'Ligne & flèche', defaultValue: '#16A34A' },
          { key: 'tr_zebra_row', label: 'Alternance lignes', defaultValue: '#64748B' },
          { key: 'tr_zebra_col', label: 'Alternance colonnes', defaultValue: '#3B82F6' },
        ],
      });
    }

    case 'chiffre_variante_beaufort': {
      const activeKey = ((options.key || 'BEAUFORT').toUpperCase().replace(/[^A-Z]/g, '') || 'BEAUFORT');
      const isHalf = helpLevel === 'half';
      const strokeWidth = annexeConfig.strokeWidth ?? 2.3;
      const colColor = customColors.tr_col || '#2563EB';
      const rowColor = customColors.tr_row || '#16A34A';
      const zebraRowColor = customColors.tr_zebra_row || '#64748B';
      const zebraColColor = customColors.tr_zebra_col || '#3B82F6';
      const uniqueKeyLetters = Array.from(new Set(activeKey.split('')));

      return finalize({
        moduleId: 'chiffre_variante_beaufort',
        title: 'Variante de Beaufort (Tabula Recta)',
        subtitle: `Clé ${activeKey} · Décalage inversé : Clair − Clé mod 26`,
        explanation:
          'Cherchez la lettre de la clé sur l’axe gauche, avancez sur sa ligne jusqu’à trouver la lettre en clair dans la grille, puis remontez lire la lettre chiffrée en haut. Pour déchiffrer, croisez Ligne Clé × Colonne Chiffré comme en Vigenère.',
        diagramSvg: renderTabulaRectaDiagramSVG({
          variant: 'beaufort_variante',
          accentColor: resolvedAccentColor,
          colColor,
          rowColor,
          zebraRowColor,
          zebraColColor,
          strokeWidth,
          showExample: !isHalf,
          customLabels,
        }),
        pairs:
          showLetterTable && !isHalf
            ? uniqueKeyLetters.map((kCh) => {
                const shift = kCh.charCodeAt(0) - 65;
                return {
                  key: `Clé ${kCh}`,
                  value: `−${shift} (C=P−${shift})`,
                };
              })
            : undefined,
        notes: [
          'Chiffrement : Ligne Clé (C) → trouver Clair (O) → remonter en colonne = Chiffré (M).',
          'Déchiffrement : Ligne Clé (C) × Colonne Chiffré (M) = Clair (O).',
          `Clé active : ${activeKey}`,
        ],
        supportsHelpLevel: true,
        supportsLetterTableToggle: true,
        supportsAccentColor: true,
        defaultAccentColor: resolvedDefaultAccentColor,
        editableFields: [
          { key: 'tr_title', label: 'Titre', defaultValue: 'Règle de lecture Variante Beaufort sur Tabula Recta' },
          { key: 'tr_top_label', label: 'Axe haut', defaultValue: 'Alphabet chiffré (Résultat)' },
          { key: 'tr_left_label', label: 'Axe gauche', defaultValue: 'Alphabet de la clé' },
          { key: 'tr_formula', label: 'Formule', defaultValue: 'Clair (O) − Clé (C) = Chiffré (M)' },
        ],
        colorFields: [
          { key: 'tr_col', label: 'Colonne & flèche', defaultValue: '#2563EB' },
          { key: 'tr_row', label: 'Ligne & flèche', defaultValue: '#16A34A' },
          { key: 'tr_zebra_row', label: 'Alternance lignes', defaultValue: '#64748B' },
          { key: 'tr_zebra_col', label: 'Alternance colonnes', defaultValue: '#3B82F6' },
        ],
      });
    }

    case 'polybe': {
      const variant = options.polybeVariant ?? '6x6';
      if (variant === '5x5') {
        const rows5: string[][] = [['L / C', '1', '2', '3', '4', '5']];
        for (let r = 0; r < 5; r++) {
          const cells = [String(r + 1)];
          for (let c = 0; c < 5; c++) {
            const ch = POLYBE_GRID_5X5[r * 5 + c];
            cells.push(ch === 'I' ? 'I/J' : ch);
          }
          rows5.push(cells);
        }
        return finalize({
          moduleId: 'polybe',
          title: 'Carré de Polybe classique 5×5',
          subtitle: 'Lecture Ligne (orange) puis Colonne (bleue) · I = J',
          explanation:
            'Chaque lettre est représentée par un nombre à deux chiffres : le numéro de sa ligne suivi de celui de sa colonne.',
          crossTable: true,
          gridRows: rows5,
        });
      }
      return finalize({
        moduleId: 'polybe',
        title: 'Carré de Polybe étendu 6×6',
        subtitle: 'Lecture Ligne (orange) puis Colonne (bleue) — ex. A = 11, 0 = 61',
        explanation:
          'Chaque caractère (A–Z et 0–9) est repéré par ses coordonnées (Ligne, Colonne) dans la grille 6×6.',
        valueClass: cipherFontClass,
        crossTable: true,
        gridRows: [
          ['L\\C', '1', '2', '3', '4', '5', '6'],
          ...polybeRows.map((row, idx) => [String(idx + 1), ...row.map((c) => c.char)]),
        ],
      });
    }

    case 'avocat': {
      const off = options.offset ?? 10;
      const targetA = encodeWithModule('avocat', 'A', { offset: off });
      const digitsPairs =
        options.romanDigits || showDigits
          ? DIGITS.map((d) => ({
              key: d,
              value: encodeWithModule('avocat', ROMAN_DIGIT_TOKENS[d], { offset: off }),
              valueClass: cipherFontClass,
            }))
          : undefined;
      return finalize({
        moduleId: 'avocat',
        title: `Avocat (A = ${targetA} · +${off})`,
        subtitle: `Décalage alphabétique simple de +${off} lettres`,
        explanation:
          'Décalez chaque lettre de 10 rangs dans l’alphabet (A devient K) ; pour déchiffrer, reculez de 10 rangs.',
        valueClass: cipherFontClass,
        pairs: ALPHABET.map((ch) => ({
          key: ch,
          value: encodeWithModule('avocat', ch, { offset: off }),
          valueClass: cipherFontClass,
        })),
        digitsPairs,
        supportsDigitsToggle: true,
      });
    }

    case 'cassis': {
      const off = options.offset ?? 21;
      const targetK = encodeWithModule('cassis', 'K', { offset: off });
      const digitsPairs =
        options.romanDigits || showDigits
          ? DIGITS.map((d) => ({
              key: d,
              value: encodeWithModule('cassis', ROMAN_DIGIT_TOKENS[d], { offset: off }),
              valueClass: cipherFontClass,
            }))
          : undefined;
      return finalize({
        moduleId: 'cassis',
        title: `Cassis (K = ${targetK} · +${off})`,
        subtitle: `Décalage alphabétique de +${off} lettres`,
        explanation:
          'Chaque lettre avance de 21 positions (soit −5 en sens inverse) : K vaut F (6e lettre).',
        valueClass: cipherFontClass,
        pairs: ALPHABET.map((ch) => ({
          key: ch,
          value: encodeWithModule('cassis', ch, { offset: off }),
          valueClass: cipherFontClass,
        })),
        digitsPairs,
        supportsDigitsToggle: true,
      });
    }

    case 'cesar_rot13': {
      const off = options.offset ?? 13;
      const digitsPairs =
        options.romanDigits || showDigits
          ? DIGITS.map((d) => ({
              key: d,
              value: encodeWithModule('cesar_rot13', ROMAN_DIGIT_TOKENS[d], { offset: off }),
              valueClass: cipherFontClass,
            }))
          : undefined;
      return finalize({
        moduleId: 'cesar_rot13',
        title: `César (+${off})`,
        subtitle: `Décalage cyclique de +${off} sur les 26 lettres de l’alphabet`,
        explanation:
          'Faites glisser l’alphabet du décalage indiqué ; avec +13 (ROT13), le codage et le décodage sont identiques.',
        valueClass: cipherFontClass,
        pairs: ALPHABET.map((ch) => ({
          key: ch,
          value: encodeWithModule('cesar_rot13', ch, { offset: off }),
          valueClass: cipherFontClass,
        })),
        digitsPairs,
        supportsDigitsToggle: true,
      });
    }

    case 'atbash': {
      const digitsPairs =
        options.romanDigits || showDigits
          ? DIGITS.map((d) => ({
              key: d,
              value: encodeWithModule('atbash', ROMAN_DIGIT_TOKENS[d]),
              valueClass: cipherFontClass,
            }))
          : undefined;
      return finalize({
        moduleId: 'atbash',
        title: 'Atbash (Alphabet inversé)',
        subtitle: 'Miroir symétrique : A↔Z, B↔Y, …, M↔N',
        explanation:
          'L’alphabet est renversé en miroir : la première lettre s’échange avec la dernière (A↔Z).',
        valueClass: cipherFontClass,
        pairs: ALPHABET.map((ch) => ({
          key: ch,
          value: encodeWithModule('atbash', ch),
          valueClass: cipherFontClass,
        })),
        digitsPairs,
        supportsDigitsToggle: true,
      });
    }

    case 'affine': {
      const a = options.affineA ?? 5;
      const b = options.affineB ?? 8;
      const digitsPairs =
        options.romanDigits || showDigits
          ? DIGITS.map((d) => ({
              key: d,
              value: encodeWithModule('affine', ROMAN_DIGIT_TOKENS[d], { affineA: a, affineB: b }),
              valueClass: cipherFontClass,
            }))
          : undefined;
      return finalize({
        moduleId: 'affine',
        title: `Affine (a=${a}, b=${b})`,
        subtitle: `E(x) = (${a}·x + ${b}) mod 26 avec A=0 … Z=25`,
        explanation:
          'Convertissez la lettre en rang 0–25, appliquez ax + b modulo 26 puis reconvertissez en lettre.',
        valueClass: cipherFontClass,
        pairs: ALPHABET.map((ch) => ({
          key: ch,
          value: encodeWithModule('affine', ch, { affineA: a, affineB: b }),
          valueClass: cipherFontClass,
        })),
        digitsPairs,
        supportsDigitsToggle: true,
        notes: [`Valeurs de « a » valides : ${AFFINE_VALID_A.join(', ')}`],
      });
    }

    case 'playfair': {
      const key = (options.key || 'SCOUT').toUpperCase();
      return finalize({
        moduleId: 'playfair',
        title: `Playfair (clé ${key})`,
        subtitle: 'Grille 5×5 (I = J) chiffrée par digrammes',
        explanation:
          'Découpez le texte par paires de lettres puis lisez chaque paire dans la grille 5×5 bâtie autour du mot-clé.',
        notes: [
          'Même ligne → décalage à droite · Même colonne → en bas · Rectangle → coins opposés de chaque ligne.',
        ],
      });
    }

    case 'bacon': {
      const isHalf = helpLevel === 'half';
      const dotRadius = annexeConfig.dotRadius ?? 3.6;
      const strokeWidth = annexeConfig.strokeWidth ?? 2.2;
      return finalize({
        moduleId: 'bacon',
        title: 'Bilitère de Bacon (arbre a / b)',
        subtitle: '5 lettres a/b par lettre · I = J et U = V · a en romain, b en italique',
        explanation:
          'Partez du bloc Entrée pour choisir le préfixe à 2 lettres (aa…, ab… ou ba…), puis suivez les niveaux 3, 4 et 5 dans le sous-arbre correspondant.',
        diagramSvgs: renderBaconAnnexeFiguresSVG({
          accentColor: resolvedAccentColor,
          helpLevel: diagramHelpLevel,
          dotRadius,
          strokeWidth,
          customLabels,
        }),
        pairs:
          showLetterTable && !isHalf
            ? ALPHABET.map((ch) => ({
                key: ch,
                value: encodeWithModule('bacon', ch),
              }))
            : undefined,
        notes: [
          'Branche bb… : non utilisée (alphabet classique à 24 codes avec I = J et U = V).',
          'Exemple : FUGE → aabab baabb aabba aabaa (la table complète A–Z encode 26 indices 0–25).',
        ],
        supportsHelpLevel: true,
        supportsLetterTableToggle: true,
        supportsAccentColor: true,
        supportsSizing: true,
        defaultAccentColor: resolvedDefaultAccentColor,
        defaultDotRadius: 3.6,
        defaultStrokeWidth: 2.2,
        editableFields: [
          { key: 'bacon_entry', label: 'Bloc Entrée', defaultValue: 'Entrée · niveaux 1–2' },
          { key: 'bacon_aa', label: 'Plage aa…', defaultValue: 'A – H' },
          { key: 'bacon_ab', label: 'Plage ab…', defaultValue: 'I/J – Q' },
          { key: 'bacon_ba', label: 'Plage ba…', defaultValue: 'R – Z' },
        ],
      });
    }

    case 'scytale': {
      const faces = Math.max(2, Math.min(12, Math.floor(options.faces ?? 4)));
      const accentColor = resolvedAccentColor;
      return finalize({
        moduleId: 'scytale',
        title: `Scytale (${faces} faces)`,
        subtitle: `Transposition par enroulement sur ${faces} faces`,
        explanation:
          `Écrivez le texte le long des ${faces} faces d’un bâton puis lisez colonne par colonne.`,
        diagramSvg: renderScytaleAnnexeDiagramSVG({ faces, accentColor }),
        notes: [
          `Pour décoder : répartir les lettres en ${faces} colonnes égales et lire ligne par ligne.`,
        ],
        supportsAccentColor: true,
        defaultAccentColor: resolvedDefaultAccentColor,
      });
    }

    case 'rail_fence': {
      const rails = options.rails ?? 3;
      return finalize({
        moduleId: 'rail_fence',
        title: `Zigzag (${rails} rails)`,
        subtitle: `Écriture en diagonales sur ${rails} rails`,
        explanation:
          `Tracez les lettres en montant et descendant sur ${rails} lignes, puis relevez chaque ligne de haut en bas.`,
        notes: [
          'Les lettres du rail supérieur, puis des rails intermédiaires, puis du rail inférieur sont lues successivement.',
        ],
      });
    }

    case 'bifide': {
      const period = options.period ?? 5;
      const key = (options.key || 'SCOUT').toUpperCase();
      return finalize({
        moduleId: 'bifide',
        title: `Bifide (période ${period}${key ? `, clé ${key}` : ''})`,
        subtitle: `Coordonnées Polybe 5×5 fractionnées par blocs de ${period} lettres`,
        explanation:
          'Notez les lignes puis les colonnes d’un carré de Polybe 5×5, regroupez-les par paires et relisez les nouvelles lettres.',
        notes: [
          'Relever (ligne, colonne), aligner toutes les lignes puis toutes les colonnes par bloc, puis relire par paires.',
        ],
      });
    }

    case 'adfgvx': {
      const key = (options.key || 'RAID').toUpperCase();
      return finalize({
        moduleId: 'adfgvx',
        title: `ADFGVX (clé ${key})`,
        subtitle: 'Grille 6×6 (A, D, F, G, V, X) suivie d’une transposition par mot-clé',
        explanation:
          'Chaque caractère donne deux lettres parmi A, D, F, G, V, X, ensuite mélangées par colonnes selon l’ordre alphabétique de la clé.',
        notes: [
          'En-têtes des lignes et colonnes : A, D, F, G, V, X (lettres A–Z et chiffres 0–9).',
        ],
      });
    }

    case 'tap_code': {
      const fmt = options.tapFormat ?? 'dots';
      return finalize({
        moduleId: 'tap_code',
        title: 'Tap (Knock 5×5)',
        subtitle:
          fmt === 'numbers'
            ? 'Grille 5×5 (C = K) : coordonnées numériques Ligne / Colonne'
            : 'Grille 5×5 (C = K) : nombre de coups (·) Ligne puis Colonne',
        explanation:
          'Frappez ou notez d’abord le numéro de ligne puis le numéro de colonne dans la grille 5×5 (C et K partagent la case 1,3).',
        crossTable: true,
        gridRows: [
          ['L\\C', '1', '2', '3', '4', '5'],
          ['1', 'A', 'B', 'C/K', 'D', 'E'],
          ['2', 'F', 'G', 'H', 'I', 'J'],
          ['3', 'L', 'M', 'N', 'O', 'P'],
          ['4', 'Q', 'R', 'S', 'T', 'U'],
          ['5', 'V', 'W', 'X', 'Y', 'Z'],
        ],
      });
    }

    case 'a1z26':
      return finalize({
        moduleId: 'a1z26',
        title: 'A1Z26 (Rang alphabétique)',
        subtitle: 'Position de chaque lettre de 1 à 26',
        explanation: 'Remplacez simplement chaque lettre par son rang dans l’alphabet (A = 1 jusqu’à Z = 26).',
        pairs: ALPHABET.map((ch, idx) => ({
          key: ch,
          value: String(idx + 1),
        })),
      });

    case 'code_horloge':
      return finalize({
        moduleId: 'code_horloge',
        title: 'Horloge',
        subtitle: 'A–X = 01h–24h · Y = 00h15 · Z = 00h30',
        explanation: 'Associez les heures pleines 01h à 24h aux lettres A–X, puis 00h15 à Y et 00h30 à Z.',
        pairs: ALPHABET.map((ch) => ({
          key: ch,
          value: encodeWithModule('code_horloge', ch),
        })),
      });

    case 'base32_base64': {
      const variant = options.variant ?? 'base64';
      return finalize({
        moduleId: 'base32_base64',
        title: `Encodage ${variant.toUpperCase()}`,
        subtitle: 'Encodage standard RFC 4648 d’octets UTF-8',
        explanation:
          variant === 'base32'
            ? 'Convertit les octets UTF-8 par groupes de 5 bits sur l’alphabet A–Z et 2–7.'
            : 'Convertit les octets UTF-8 par groupes de 6 bits sur 64 caractères imprimables.',
        notes: [
          variant === 'base32'
            ? 'Base32 : alphabet A–Z et 2–7 (rembourrage =).'
            : 'Base64 : alphabet A–Z, a–z, 0–9, +, / (rembourrage =).',
        ],
      });
    }

    case 'hexadecimal_ascii':
      return finalize({
        moduleId: 'hexadecimal_ascii',
        title: 'Hexadécimal / ASCII (base 16)',
        subtitle: 'A = 41 … Z = 5A · 0 = 30 … 9 = 39 · Espace = 20',
        explanation: 'Chaque caractère est écrit par son code ASCII en base 16 (deux symboles parmi 0–9 et A–F).',
        pairs: [
          ...ALPHABET.map((ch) => ({
            key: ch,
            value: encodeWithModule('hexadecimal_ascii', ch),
          })),
          ...DIGITS.map((d) => ({
            key: d,
            value: encodeWithModule('hexadecimal_ascii', d),
          })),
        ],
      });

    case 'binaire':
      return finalize({
        moduleId: 'binaire',
        title: 'Binaire ASCII (8 bits)',
        subtitle: 'Octet binaire de chaque caractère (A = 01000001)',
        explanation: 'Chaque lettre est traduite en 8 bits (0 et 1) correspondant à son code ASCII.',
        pairs: ALPHABET.map((ch) => ({
          key: ch,
          value: encodeWithModule('binaire', ch),
        })),
      });

    case 'code_telephone_t9': {
      const sep = options.t9WordSeparator === 'slash' ? '/' : '0';
      return finalize({
        moduleId: 'code_telephone_t9',
        title: 'Clavier Téléphone (T9 / Multi-tap)',
        subtitle: `Répétition de la touche selon la position de la lettre (espace = ${sep})`,
        explanation:
          'Appuyez autant de fois sur la touche que le rang de la lettre souhaitée (ex. 2 = A, 22 = B, 222 = C).',
        pairs: [
          { key: '1', value: '. , ? ! \' -' },
          { key: '2', value: 'A (2) · B (22) · C (222)' },
          { key: '3', value: 'D (3) · E (33) · F (333)' },
          { key: '4', value: 'G (4) · H (44) · I (444)' },
          { key: '5', value: 'J (5) · K (55) · L (555)' },
          { key: '6', value: 'M (6) · N (66) · O (666)' },
          { key: '7', value: 'P · Q · R · S' },
          { key: '8', value: 'T · U · V' },
          { key: '9', value: 'W · X · Y · Z' },
          { key: sep, value: 'Espace' },
        ],
      });
    }

    case 'cesar_numerique': {
      const off = options.offset ?? 3;
      return finalize({
        moduleId: 'cesar_numerique',
        title: `César Numérique (+${off} mod 10)`,
        subtitle: `Décalage de +${off} sur les chiffres 0–9`,
        explanation: `Ajoutez ${off} à chaque chiffre modulo 10 (après 9 on repart à 0).`,
        pairs: DIGITS.map((d) => ({
          key: d,
          value: encodeWithModule('cesar_numerique', d, { offset: off }),
        })),
      });
    }

    case 'substitution_mot_cle_10': {
      const key = (options.key || 'CHARLESTON').toUpperCase();
      return finalize({
        moduleId: 'substitution_mot_cle_10',
        title: `Substitution Mot-Clé (${key})`,
        subtitle: 'Mot de 10 lettres associé aux chiffres 0–9',
        explanation: 'Les 10 lettres distinctes du mot-clé remplacent dans l’ordre les chiffres de 0 à 9.',
        pairs: key.slice(0, 10).split('').map((letter, idx) => ({
          key: String(idx),
          value: letter,
        })),
      });
    }

    case 'complement_a_9':
      return finalize({
        moduleId: 'complement_a_9',
        title: 'Complément à 9',
        subtitle: 'Chaque chiffre d est remplacé par 9 − d',
        explanation: 'Soustrayez simplement chaque chiffre à 9 (0↔9, 1↔8, 2↔7, 3↔6, 4↔5).',
        pairs: DIGITS.map((d) => ({
          key: d,
          value: String(9 - Number(d)),
        })),
      });

    case 'systeme_majeur':
      return finalize({
        moduleId: 'systeme_majeur',
        title: 'Système Majeur (Chiffres-Consonnes)',
        subtitle: 'Voyelles et H muet ignorés · Double consonne = 1 chiffre',
        explanation:
          'Seuls les sons de consonnes comptent pour former des nombres faciles à retenir ; ignorez les voyelles.',
        pairs: [
          { key: '0', value: 'S, Z, C doux (ce/ci), Ç' },
          { key: '1', value: 'T, D' },
          { key: '2', value: 'N, GN' },
          { key: '3', value: 'M' },
          { key: '4', value: 'R' },
          { key: '5', value: 'L' },
          { key: '6', value: 'J, CH, SH, G doux (ge/gi)' },
          { key: '7', value: 'K, QU, C dur, G dur' },
          { key: '8', value: 'F, V, PH' },
          { key: '9', value: 'P, B' },
        ],
      });

    case 'chiffres_romains':
      return finalize({
        moduleId: 'chiffres_romains',
        title: 'Chiffres Romains',
        subtitle: 'Notation additive et soustractive (1–3999)',
        explanation:
          'Additionnez les symboles de gauche à droite ; un symbole plus petit placé avant un plus grand se soustrait (ex. IV = 4).',
        pairs: [
          { key: 'I', value: '1' },
          { key: 'IV', value: '4' },
          { key: 'V', value: '5' },
          { key: 'IX', value: '9' },
          { key: 'X', value: '10' },
          { key: 'XL', value: '40' },
          { key: 'L', value: '50' },
          { key: 'XC', value: '90' },
          { key: 'C', value: '100' },
          { key: 'CD', value: '400' },
          { key: 'D', value: '500' },
          { key: 'CM', value: '900' },
          { key: 'M', value: '1000' },
        ],
      });

    case 'templier': {
      const templierMode = options.templierMode ?? 'svg';
      const accentColor = resolvedAccentColor;
      const isHalf = helpLevel === 'half';
      const dotRadius = annexeConfig.dotRadius ?? 6.2;
      const skeletonWidth = annexeConfig.skeletonWidth ?? 1.85;
      const skeletonOpacity = annexeConfig.skeletonOpacity ?? 0.58;
      const strokeWidth = annexeConfig.strokeWidth ?? 3.4;

      const diagramSvgs = renderTemplierCrossFiguresSVG({
        accentColor,
        helpLevel: diagramHelpLevel,
        dotRadius,
        skeletonWidth,
        skeletonOpacity,
        strokeWidth,
        customLabels,
      });

      const inlineLetters = isHalf ? 'ABCDEFGHIJKLMN'.split('') : ALPHABET;
      const inlinePairs =
        showLetterTable && !isHalf && templierMode === 'font'
          ? inlineLetters.map((ch) => ({
              key: ch,
              value: ch.toLowerCase(),
              valueClass: 'font-templier',
            }))
          : undefined;
      const inlineSvgItems =
        showLetterTable && !isHalf && templierMode !== 'font'
          ? inlineLetters.map((ch) => ({
              key: ch,
              svg: renderTemplierSVG(ch, { showLabels: false }),
            }))
          : undefined;
      const showTemplarDigits = showDigits || Boolean(options.romanDigits);
      const digitsPairs =
        showTemplarDigits && templierMode === 'font'
          ? DIGITS.map((d) => ({
              key: d,
              value: d,
              valueClass: 'font-templier',
            }))
          : undefined;
      const digitsSvgItems =
        showTemplarDigits && templierMode !== 'font'
          ? DIGITS.map((d) => ({
              key: `${d} (${ROMAN_DIGIT_TOKENS[d]})`,
              svg: renderTemplierSVG(d, { showLabels: false, romanDigits: true }),
            }))
          : undefined;

      return finalize({
        moduleId: 'templier',
        title: 'Chiffre des Templiers (croix de Malte)',
        subtitle: isHalf
          ? 'Figures I à V (A–N sans point)'
          : '8 figures géométriques I–VIII de la croix pattée (VI–VIII avec point)',
        explanation:
          'Chaque lettre reprend un chevron (A–D), un triangle fermé (E–H), une pointe de croix (I/J–M) ou le grand X (N) ; un point ajoute O–Z.',
        templierMode,
        diagramSvgs,
        svgItems: inlineSvgItems,
        pairs: inlinePairs,
        digitsPairs,
        digitsSvgItems,
        supportsHelpLevel: true,
        supportsDigitsToggle: true,
        supportsLetterTableToggle: true,
        supportsAccentColor: true,
        supportsSizing: true,
        supportsConstructionLines: true,
        defaultAccentColor: resolvedDefaultAccentColor,
        defaultDotRadius: 6.2,
        defaultSkeletonWidth: 1.85,
        defaultSkeletonOpacity: 0.58,
        defaultStrokeWidth: 3.4,
        editableFields: [
          { key: 'fig_1', label: 'Figure I', defaultValue: 'I.' },
          { key: 'fig_2', label: 'Figure II', defaultValue: 'II.' },
          { key: 'fig_3', label: 'Figure III', defaultValue: 'III.' },
          { key: 'fig_4', label: 'Figure IV', defaultValue: 'IV.' },
          { key: 'fig_5', label: 'Figure V', defaultValue: 'V.' },
          { key: 'fig_6', label: 'Figure VI', defaultValue: 'VI.' },
          { key: 'fig_7', label: 'Figure VII', defaultValue: 'VII.' },
          { key: 'fig_8', label: 'Figure VIII', defaultValue: 'VIII.' },
        ],
      });
    }

    case 'sceau_templiers': {
      const accentColor = resolvedAccentColor;
      const isHalf = helpLevel === 'half';
      const dotRadius = annexeConfig.dotRadius ?? 3.4;
      const strokeWidth = annexeConfig.strokeWidth ?? 2.2;
      const digitsPairs = showDigits ? DIGITS.map((d) => ({ key: d, value: d })) : undefined;

      return finalize({
        moduleId: 'sceau_templiers',
        title: 'Sceau des Templiers (Pigpen)',
        subtitle: isHalf
          ? 'Première grille A–F et croix S–V'
          : 'Grilles 2×3 (○ / △), croix S–V et symboles W–Z (· / Z / α)',
        explanation:
          'Trois grilles de 6 lettres (sans repère, cercle ○, triangle △) complétées par la croix S–V, les points W–X et les symboles Z / α.',
        diagramSvgs: renderSceauTempliersFiguresSVG({
          accentColor,
          helpLevel: diagramHelpLevel,
          dotRadius,
          strokeWidth,
          customLabels,
        }),
        svgItems:
          showLetterTable && !isHalf
            ? ALPHABET.map((ch) => ({
                key: ch,
                svg: renderSceauTempliersSVG(ch, { showLabels: false }),
              }))
            : undefined,
        digitsPairs,
        supportsHelpLevel: true,
        supportsDigitsToggle: true,
        supportsLetterTableToggle: true,
        supportsAccentColor: true,
        supportsSizing: true,
        defaultAccentColor: resolvedDefaultAccentColor,
        defaultDotRadius: 3.4,
        defaultStrokeWidth: 2.2,
        editableFields: [
          { key: 'tp_af', label: 'Légende A–F', defaultValue: 'A–F' },
          { key: 'tp_gl', label: 'Légende G–L', defaultValue: 'G–L (○)' },
          { key: 'tp_mr', label: 'Légende M–R', defaultValue: 'M–R (△)' },
          { key: 'tp_cross', label: 'Légende S–V', defaultValue: 'Croix S–V' },
          { key: 'tp_extra', label: 'Légende W–Z', defaultValue: 'W–Z (· / Z / α)' },
        ],
      });
    }

    case 'pigpen': {
      const accentColor = resolvedAccentColor;
      const isHalf = helpLevel === 'half';
      const dotRadius = annexeConfig.dotRadius ?? 3.4;
      const strokeWidth = annexeConfig.strokeWidth ?? 2.6;
      const isFontMasonic = options.pigpenMode === 'font_masonic';
      const digitsPairs = showDigits ? DIGITS.map((d) => ({ key: d, value: d })) : undefined;

      return finalize({
        moduleId: 'pigpen',
        title: isFontMasonic
          ? 'Chiffre des francs-maçons (Police MasonicCipher)'
          : 'Chiffre des francs-maçons (Pigpen)',
        subtitle: isHalf
          ? 'Première grille A–I et croix S–V'
          : '2 grilles # (A–I, J–R à point) et 2 croix en × (S–V, W–Z à point)',
        explanation:
          'Relevez la forme des murs autour de la lettre dans la grille # ou la croix en × ; les deuxièmes figures (J–R et W–Z) ajoutent un point.',
        diagramSvgs: renderMasonicPigpenFiguresSVG({
          accentColor,
          helpLevel: diagramHelpLevel,
          dotRadius,
          strokeWidth,
          customLabels,
        }),
        pairs:
          showLetterTable && !isHalf && isFontMasonic
            ? ALPHABET.map((ch) => ({
                key: ch,
                value: ch,
                valueClass: 'font-pigpen-masonic',
              }))
            : undefined,
        svgItems:
          showLetterTable && !isHalf && !isFontMasonic
            ? ALPHABET.map((ch) => ({
                key: ch,
                svg: renderPigpenSVG(ch, { showLabels: false }),
              }))
            : undefined,
        digitsPairs,
        supportsHelpLevel: true,
        supportsDigitsToggle: true,
        supportsLetterTableToggle: true,
        supportsAccentColor: true,
        supportsSizing: true,
        defaultAccentColor: resolvedDefaultAccentColor,
        defaultDotRadius: 3.4,
        defaultStrokeWidth: 2.6,
        editableFields: [
          { key: 'mp_grid1', label: 'Grille A–I', defaultValue: 'Grille A–I' },
          { key: 'mp_grid2', label: 'Grille J–R', defaultValue: 'J–R (point)' },
          { key: 'mp_cross1', label: 'Croix S–V', defaultValue: 'Croix S–V' },
          { key: 'mp_cross2', label: 'Croix W–Z', defaultValue: 'W–Z (point)' },
        ],
      });
    }

    case 'rosicrucien': {
      const accentColor = resolvedAccentColor;
      const isHalf = helpLevel === 'half';
      const dotRadius = annexeConfig.dotRadius ?? 3.1;
      const strokeWidth = annexeConfig.strokeWidth ?? 2.6;
      const digitsPairs = showDigits ? DIGITS.map((d) => ({ key: d, value: d })) : undefined;

      return finalize({
        moduleId: 'rosicrucien',
        title: 'Rosicrucien',
        subtitle: isHalf
          ? 'Grille 3×3 (3 lettres par case selon la position du point)'
          : 'Grille 3×3 complète (position du point) et exemples',
        explanation:
          'Une seule grille # contient 3 lettres par compartiment : le point à gauche, au centre ou à droite indique la 1re, 2e ou 3e lettre.',
        diagramSvgs: renderRosicrucianFiguresSVG({
          accentColor,
          helpLevel: diagramHelpLevel,
          dotRadius,
          strokeWidth,
          customLabels,
        }),
        svgItems:
          showLetterTable && !isHalf
            ? ALPHABET.map((ch) => ({
                key: ch,
                svg: renderRosicrucienSVG(ch, { showLabels: false }),
              }))
            : undefined,
        digitsPairs,
        supportsHelpLevel: true,
        supportsDigitsToggle: true,
        supportsLetterTableToggle: true,
        supportsAccentColor: true,
        supportsSizing: true,
        defaultAccentColor: resolvedDefaultAccentColor,
        defaultDotRadius: 3.1,
        defaultStrokeWidth: 2.6,
        editableFields: [
          {
            key: 'rc_grid',
            label: 'Légende grille',
            defaultValue: 'Grille rosicrucienne (position du point)',
          },
        ],
      });
    }

    case 'wizpen': {
      const wizpenCase = options.wizpenCase ?? 'lowercase';
      const wizpenMode = options.wizpenMode ?? 'svg';
      const accentColor = resolvedAccentColor;
      const isHalf = helpLevel === 'half';
      const dotRadius = annexeConfig.dotRadius ?? 3.4;
      const strokeWidth = annexeConfig.strokeWidth ?? 3;
      const isUpper = wizpenCase === 'uppercase';
      const dotText =
        wizpenCase === 'uppercase'
          ? '2 points (A–R)'
          : wizpenCase === 'preserve'
            ? '1 pt (minuscules) / 2 pts (majuscules)'
            : '1 point (a–r)';
      const showWizpenDigits = annexeConfig.showDigits ?? !isHalf;
      const wizpenDigits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
      const digitsPairs =
        showWizpenDigits && wizpenMode === 'font'
          ? wizpenDigits.map((d) => ({
              key: d,
              value: d,
              valueClass: 'font-wizpen',
            }))
          : undefined;
      const digitsSvgItems =
        showWizpenDigits && wizpenMode !== 'font'
          ? wizpenDigits.map((d) => ({
              key: d,
              svg: renderWizpenSVG(d, {
                spacing: 'expanded',
                showLabels: false,
              }),
            }))
          : undefined;

      const svgItems =
        showLetterTable && !isHalf && wizpenMode === 'svg'
          ? ALPHABET.map((ch) => ({
              key: ch,
              svg: renderWizpenSVG(ch, {
                caseMode: wizpenCase === 'preserve' ? 'lowercase' : wizpenCase,
                spacing: 'expanded',
                showLabels: false,
              }),
            }))
          : undefined;

      const extraGroups =
        showLetterTable && !isHalf && wizpenMode === 'font'
          ? WIZPEN_REFERENCE_GROUPS.filter((grp) => !grp.label.startsWith('Chiffres')).map((grp) => ({
              label: grp.label,
              pairs: grp.chars.map((ch) => ({
                key: ch,
                value: isUpper ? ch.toUpperCase() : ch.toLowerCase(),
                valueClass: 'font-wizpen',
              })),
            }))
          : undefined;

      return finalize({
        moduleId: 'wizpen',
        title: 'Wizpen',
        subtitle: `Grilles & croix : ${dotText} · S–Z en diagonales · 0–9 en négatif`,
        explanation:
          'Wizpen utilise deux grilles (coins ouverts A–I, triangles remplis J–R) à 1 ou 2 points, deux croix diagonales (S–V ouverts, W–Z remplis) et les chiffres 1–9 / 0 en espace négatif de la grille A–I.',
        wizpenMode,
        diagramSvgs: renderWizpenAnnexeFiguresSVG(wizpenCase, {
          accentColor,
          helpLevel: diagramHelpLevel,
          dotRadius,
          strokeWidth,
          customLabels,
        }),
        svgItems,
        extraGroups,
        digitsPairs,
        digitsSvgItems,
        supportsHelpLevel: true,
        supportsDigitsToggle: true,
        defaultShowDigits: !isHalf,
        supportsLetterTableToggle: true,
        supportsAccentColor: true,
        supportsSizing: true,
        defaultAccentColor: resolvedDefaultAccentColor,
        defaultDotRadius: 3.4,
        defaultStrokeWidth: 3,
        editableFields: [
          { key: 'wz_grid1', label: 'Grille A–I', defaultValue: 'Grille A–I' },
          { key: 'wz_grid2', label: 'Grille J–R', defaultValue: 'Grille J–R (rempli)' },
          { key: 'wz_cross1', label: 'Croix S–V', defaultValue: 'Croix S–V' },
          { key: 'wz_cross2', label: 'Croix W–Z', defaultValue: 'Croix W–Z (rempli)' },
          { key: 'wz_digits', label: 'Chiffres 0–9', defaultValue: 'Chiffres 1–9 & 0 (négatif)' },
        ],
      });
    }

    case 'maritime': {
      const mMode = options.maritimeMode ?? 'svg';
      if (mMode === 'nato') {
        return finalize({
          moduleId: 'maritime',
          title: 'Pavillons Maritimes — Épellation OTAN',
          subtitle: 'Correspondance phonétique OTAN (A–Z et 0–9) identique au texte',
          explanation: 'Chaque lettre est épelée par son mot radio international (Alpha, Bravo, Charlie…).',
          pairs: [...ALPHABET, ...DIGITS].map((letter) => ({
            key: letter,
            value: natoMap[letter],
          })),
        });
      }
      if (mMode === 'font') {
        return finalize({
          moduleId: 'maritime',
          title: 'Pavillons Maritimes (Police mari-01.ttf)',
          subtitle: 'Glyphes monochromes A–Z et 0–9 identiques au texte',
          explanation: 'Chaque lettre correspond à un pavillon maritime monochrome.',
          pairs: [...ALPHABET, ...DIGITS].map((ch) => ({
            key: ch,
            value: ch,
            valueClass: 'font-maritime',
          })),
        });
      }
      return finalize({
        moduleId: 'maritime',
        title: 'Pavillons Maritimes (ICS couleur)',
        subtitle: 'Pavillons internationaux en couleur A–Z et flammes 0–9 identiques au texte',
        explanation: 'Lisez chaque pavillon coloré selon les motifs du Code International des Signaux (ICS).',
        svgItems: [...ALPHABET, ...DIGITS].map((ch) => ({
          key: ch,
          svg: renderMaritimeFlagsSVG(ch, { showLabels: false }),
        })),
      });
    }

    case 'cistercien': {
      const accentColor = resolvedAccentColor;
      const isHalf = helpLevel === 'half';
      return finalize({
        moduleId: 'cistercien',
        title: 'Numération Cistercienne (0–9999)',
        subtitle: '4 quadrants : ×1 haut droite · ×10 haut gauche · ×100 bas droite · ×1000 bas gauche',
        explanation:
          'Un seul glyphe code jusqu’à 4 chiffres : unités en haut à droite, dizaines en haut à gauche, centaines en bas à droite, milliers en bas à gauche.',
        diagramSvg: renderCistercianKeySVG({ accentColor }),
        svgItems: isHalf
          ? undefined
          : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 100, 1000].map((n) => ({
              key: String(n),
              svg: renderCistercianSequenceSVG([n], { showLabels: false }),
            })),
        supportsHelpLevel: true,
        supportsAccentColor: true,
        defaultAccentColor: resolvedDefaultAccentColor,
      });
    }

    case 'maya': {
      const accentColor = resolvedAccentColor;
      const isHalf = helpLevel === 'half';
      return finalize({
        moduleId: 'maya',
        title: 'Numération Maya (Base 20)',
        subtitle: 'Coquillage = 0 · Point = 1 · Barre = 5 · Empilement vertical (×400 / ×20 / ×1)',
        explanation:
          'Additionnez points (1) et barres (5) dans chaque étage (0 à 19) ; chaque étage supérieur multiplie sa valeur par 20.',
        diagramSvg: renderMayanKeySVG({ accentColor }),
        svgItems: isHalf
          ? undefined
          : Array.from({ length: 20 }, (_, n) => ({
              key: String(n),
              svg: renderMayanSequenceSVG([n], { showLabels: false }),
            })),
        supportsHelpLevel: true,
        supportsAccentColor: true,
        defaultAccentColor: resolvedDefaultAccentColor,
      });
    }

    case 'runes_futhark': {
      const mode = options.runesMode ?? 'reversible';
      const rFont = options.runesFont ?? 'noto_runic';
      const rCls =
        rFont === 'babelstone_runic'
          ? 'font-runes-babelstone'
          : rFont === 'runic_alt'
            ? 'font-runes-alt'
            : rFont === 'system_mono'
              ? 'font-mono'
              : 'font-runes-noto';
      return finalize({
        moduleId: 'runes_futhark',
        title: 'Runes (Elder Futhark)',
        subtitle:
          rFont === 'runic_alt'
            ? 'Police RunicAlt gravée (alphabet complet A–Z & 0–9)'
            : mode === 'phonetic'
              ? 'Mode phonétique (TH → ᚦ, NG → ᛜ, EI → ᛇ, X → ᚲᛊ) · Séparateur ᛫'
              : 'Correspondance 1:1 (mode réversible) · Séparateur de mots ᛫',
        explanation: 'Remplacez chaque rune de l’Elder Futhark par sa lettre latine correspondante.',
        pairs: ALPHABET.map((ch) => ({
          key: ch,
          value: encodeWithModule('runes_futhark', ch, { runesMode: mode, runesFont: rFont }),
          valueClass: rCls,
        })),
      });
    }

    case 'ogham': {
      const mode = options.oghamMode ?? 'reversible';
      const oCls = options.oghamFont === 'system_mono' ? 'font-mono' : 'font-ogham';
      const digitsPairs =
        options.romanDigits || showDigits
          ? DIGITS.map((d) => ({
              key: d,
              value: encodeWithModule('ogham', ROMAN_DIGIT_TOKENS[d], {
                oghamMode: mode,
                oghamFeathers: false,
              }),
              valueClass: oCls,
            }))
          : undefined;
      return finalize({
        moduleId: 'ogham',
        title: 'Ogham (Écriture celtique)',
        subtitle:
          mode === 'phonetic'
            ? 'Mode phonétique Forfeda (NG → ᚍ, EA → ᚕ, OI → ᚖ, UI → ᚗ, IA → ᚘ, AE → ᚙ)'
            : 'Encoches le long de la ligne médiane (plumes ᚛ … ᚜)',
        explanation: 'Comptez le nombre et l’orientation des encoches le long de l’axe central entre les plumes.',
        pairs: ALPHABET.map((ch) => ({
          key: ch,
          value: encodeWithModule('ogham', ch, { oghamMode: mode, oghamFeathers: false }),
          valueClass: oCls,
        })),
        digitsPairs,
        supportsDigitsToggle: true,
      });
    }

    case 'braille': {
      const numPrefix = options.brailleNumericPrefix ?? true;
      const bCls = options.brailleFont === 'system_mono' ? 'font-mono' : 'font-braille-symbols2';
      return finalize({
        moduleId: 'braille',
        title: 'Alphabet Braille (Unicode)',
        subtitle: numPrefix
          ? 'Préfixe numérique ⠼ avant les chiffres (0–9 = J, A–I)'
          : 'Alphabet Braille Unicode (sans préfixe numérique)',
        explanation:
          'Chaque cellule de 6 points correspond à une lettre ; le signe ⠼ annonce que les cellules suivantes (A–J) sont des chiffres.',
        pairs: [
          ...ALPHABET.map((ch) => ({
            key: ch,
            value: encodeWithModule('braille', ch, options),
            valueClass: bCls,
          })),
          ...['É', 'À', 'È', 'Ù', 'Ç', ...(numPrefix ? ['⠼', '⠰'] : [])].map((ch) => ({
            key: ch === '⠼' ? '# (num)' : ch === '⠰' ? 'Lettre' : ch,
            value: ch === '⠼' || ch === '⠰' ? ch : encodeWithModule('braille', ch, options),
            valueClass: bCls,
          })),
        ],
      });
    }

    case 'alphabet_grec': {
      const gMode = options.greekMode ?? 'reversible';
      const gCase = options.greekCase ?? 'upper';
      const gCls =
        options.greekFont === 'serif'
          ? 'font-editorial'
          : options.greekFont === 'mono'
            ? 'font-mono'
            : 'font-ui-clean';
      const digitsPairs =
        options.romanDigits || showDigits
          ? DIGITS.map((d) => ({
              key: d,
              value: encodeWithModule('alphabet_grec', ROMAN_DIGIT_TOKENS[d], {
                greekMode: gMode,
                greekCase: gCase,
              }),
              valueClass: gCls,
            }))
          : undefined;
      return finalize({
        moduleId: 'alphabet_grec',
        title: 'Alphabet Grec',
        subtitle:
          gMode === 'phonetic'
            ? 'Correspondance phonétique A–Z ↔ grec (avec ς final)'
            : 'Correspondance réversible A–Z ↔ grec (avec ς en fin de mot)',
        explanation: 'Convertissez chaque lettre grecque vers l’alphabet latin selon la table ci-dessous.',
        pairs: ALPHABET.map((ch) => ({
          key: ch,
          value: encodeWithModule('alphabet_grec', ch, { greekMode: gMode, greekCase: gCase }),
          valueClass: gCls,
        })),
        digitsPairs,
        supportsDigitsToggle: true,
      });
    }

    case 'tengwar': {
      const twMode = options.tengwarMode ?? 'french_general';
      const twFont = options.tengwarFont ?? 'svg';
      const accentColor = resolvedAccentColor;
      const isHalf = helpLevel === 'half';
      if (!isTengwarSvgFont(twFont)) {
        const fontCls = getTengwarFontCssClass(twFont) || 'font-mono';
        const consonants = [
          'p', 'b', 't', 'd', 'k', 'g',
          'f', 'v', 'th', 'dh', 'ch', 'sh',
          'kh', 'gh', 'm', 'n', 'ng', 'r',
          'l', 's', 'z', 'h',
        ];
        const vowels = ['a', 'e', 'i', 'o', 'u'];
        return finalize({
          moduleId: 'tengwar',
          title: 'Tengwar / Elfique (Police active)',
          subtitle: `Mode ${twMode} · Police synchronisée avec vos blocs Tengwar`,
          explanation:
            'Table de correspondance générée avec la même police Tengwar et le même mode linguistique que le bloc du carnet.',
          valueClass: fontCls,
          pairs: consonants.map((tok) => ({
            key: tok,
            value: encodeWithModule('tengwar', tok, { tengwarMode: twMode, tengwarFont: twFont }),
            valueClass: fontCls,
          })),
          extraGroups: [
            {
              label: 'Voyelles / Tehtar sur porteur court',
              pairs: vowels.map((v) => ({
                key: v.toUpperCase(),
                value: encodeWithModule('tengwar', v, { tengwarMode: twMode, tengwarFont: twFont }),
                valueClass: fontCls,
              })),
            },
          ],
          supportsHelpLevel: true,
        });
      }
      return finalize({
        moduleId: 'tengwar',
        title: 'Tengwar / Elfique (Tecendil)',
        subtitle: isHalf
          ? 'Tableau des 4 Témar et tehtar vocaliques essentiels'
          : '4 Témar (consonnes), tehtar vocaliques / porteurs et lettres supplémentaires',
        explanation:
          'L’écriture Tengwar organise les consonnes par série (Tincotéma, Parmatéma, Calmatéma, Quessetéma) et ajoute les voyelles en diacritiques (tehtar) ou en lettres pleines (mode Beleriand).',
        diagramSvgs: renderTengwarAnnexeFiguresSVG({
          mode: twMode,
          accentColor,
          helpLevel: diagramHelpLevel,
          customLabels,
        }),
        supportsHelpLevel: true,
        supportsAccentColor: true,
        defaultAccentColor: resolvedDefaultAccentColor,
        editableFields: [
          { key: 'tw_table', label: 'Tableau Témar', defaultValue: 'Tableau des 4 Témar (consonnes principales)' },
          { key: 'tw_vowels', label: 'Voyelles / Tehtar', defaultValue: twMode === 'beleriand' ? 'Voyelles pleines (Beleriand)' : 'Tehtar vocaliques & porteurs' },
          { key: 'tw_extra', label: 'Supplémentaires', defaultValue: 'Lettres supplémentaires (rómen, lambe, silme, hyarmen…)' },
        ],
      });
    }

    case 'noir_parler': {
      const npMode = options.noirParlerMode ?? 'black_speech';
      const npFont = options.tengwarFont ?? 'svg_ring';
      const accentColor = resolvedAccentColor;
      const isHalf = helpLevel === 'half';
      if (!isTengwarSvgFont(npFont)) {
        const fontCls = getTengwarFontCssClass(npFont) || 'font-mono';
        const mordorTokens = ['sh', 'gh', 'th', 'dh', 'z', 'ng', 'nd', 'p', 'b', 't', 'd', 'k', 'g', 'r', 'l', 's', 'a', 'o', 'u', 'û'];
        return finalize({
          moduleId: 'noir_parler',
          title: 'Inscription de l’Anneau / Noir Parler (Police active)',
          subtitle: 'Calligraphie du Mordor synchronisée avec la police choisie',
          explanation:
            'Signes caractéristiques du Noir Parler encodés directement avec la police active du bloc.',
          valueClass: fontCls,
          pairs: mordorTokens.map((tok) => ({
            key: tok,
            value: encodeWithModule('noir_parler', tok, { noirParlerMode: npMode, tengwarFont: npFont }),
            valueClass: fontCls,
          })),
          extraGroups: [
            {
              label: 'Exemple de référence (« Ash nazg durbatulûk »)',
              pairs: [
                {
                  key: 'Ash nazg',
                  value: encodeWithModule('noir_parler', 'Ash nazg', { noirParlerMode: npMode, tengwarFont: npFont }),
                  valueClass: fontCls,
                },
                {
                  key: 'durbatulûk',
                  value: encodeWithModule('noir_parler', 'durbatulûk', { noirParlerMode: npMode, tengwarFont: npFont }),
                  valueClass: fontCls,
                },
              ],
            },
          ],
          supportsHelpLevel: true,
        });
      }
      return finalize({
        moduleId: 'noir_parler',
        title: 'Inscription de l’Anneau / Noir Parler',
        subtitle: isHalf
          ? 'Signes caractéristiques du Noir Parler (sh, gh, th, dh, z, ng, nd, û)'
          : 'Calligraphie du Mordor (BSSScribe) · Signes étendus & vers de l’Anneau Unique',
        explanation:
          'En Noir Parler (mode Black Speech), chaque tehta vocalique se place au-dessus de la consonne précédente et les spirantes/aspirées (sh, gh) emploient les tengwar à hampe allongée.',
        diagramSvgs: renderNoirParlerAnnexeFiguresSVG({
          accentColor,
          helpLevel: diagramHelpLevel,
          customLabels,
        }),
        supportsHelpLevel: true,
        supportsAccentColor: true,
        defaultAccentColor: resolvedDefaultAccentColor,
        editableFields: [
          { key: 'np_glyphs', label: 'Signes Mordor', defaultValue: 'Signes caractéristiques du Noir Parler (Mordor)' },
          { key: 'np_ring', label: 'Vers de l’Anneau', defaultValue: 'Vers de l’Anneau Unique (« Ash nazg durbatulûk… »)' },
        ],
      });
    }

    case 'cirth': {
      const crMode = options.cirthMode ?? 'angerthas_erebor';
      const crFont = options.cirthFont ?? 'svg';
      const accentColor = resolvedAccentColor;
      const isHalf = helpLevel === 'half';
      if (crFont !== 'svg') {
        const fontCls = CIRTH_FONT_CLASS_MAP[crFont] || 'font-mono';
        const consonants = ['p', 'b', 'f', 'v', 'm', 't', 'd', 'k', 'g', 'r', 'l', 's', 'z', 'n', 'h'];
        const vowelsDigraphs = ['a', 'e', 'i', 'o', 'u', 'th', 'dh', 'ch', 'sh', 'ng', 'nd'];
        return finalize({
          moduleId: 'cirth',
          title: 'Runes naines / Cirth (Police active)',
          subtitle: `Mode ${crMode} · Police synchronisée avec vos blocs Cirth`,
          explanation:
            'Tableau Certar encodé dans la même police Cirth que celle choisie dans le bloc du carnet.',
          valueClass: fontCls,
          pairs: consonants.map((tok) => ({
            key: tok,
            value: encodeWithModule('cirth', tok, { cirthMode: crMode, cirthFont: crFont, cirthSeparator: 'space' }),
            valueClass: fontCls,
          })),
          extraGroups: [
            {
              label: 'Voyelles & digrammes Angerthas',
              pairs: vowelsDigraphs.map((tok) => ({
                key: tok,
                value: encodeWithModule('cirth', tok, { cirthMode: crMode, cirthFont: crFont, cirthSeparator: 'space' }),
                valueClass: fontCls,
              })),
            },
          ],
          supportsHelpLevel: true,
        });
      }
      return finalize({
        moduleId: 'cirth',
        title: 'Runes naines / Cirth (Angerthas)',
        subtitle: isHalf
          ? 'Certar consonantiques essentiels (p, b, f, v, m, t, d, k, g, r, s…)'
          : 'Certar consonantiques, voyelles et digrammes (Angerthas Erebor / Moria / Daeron)',
        explanation:
          'Les runes Cirth (Certar) sont composées de hampes verticales et de rameaux anguleux faciles à graver dans la pierre ; l’ajout d’un rameau opposé indique le voisement ou l’aspiration.',
        diagramSvgs: renderCirthAnnexeFiguresSVG({
          mode: crMode,
          accentColor,
          helpLevel: diagramHelpLevel,
          customLabels,
        }),
        supportsHelpLevel: true,
        supportsAccentColor: true,
        defaultAccentColor: resolvedDefaultAccentColor,
        editableFields: [
          { key: 'cr_cons', label: 'Consonnes Certar', defaultValue: 'Certar consonantiques (Angerthas Erebor / Moria)' },
          { key: 'cr_vowels', label: 'Voyelles & digrammes', defaultValue: 'Voyelles & digrammes Angerthas' },
        ],
      });
    }

    case 'moon_runes': {
      const mode = options.moonRuneMode ?? 'hobbit_phonetic';
      const f = options.moonRunesFont ?? 'babelstone_runic';
      const cls =
        f === 'noto_runic'
          ? 'font-runes-noto'
          : f === 'system_mono'
            ? 'font-mono'
            : 'font-runes-babelstone';
      return finalize({
        moduleId: 'moon_runes',
        title: 'Runes lunaires / Futhorc (Le Hobbit)',
        subtitle:
          mode === 'hobbit_phonetic'
            ? '33 runes anglo-saxonnes Futhorc (Carte de Thrór · TH→ᚦ, NG→ᛝ, EA→ᛠ, ST→ᛥ)'
            : 'Futhorc anglo-saxon 1:1 réversible (U+16A0..U+16EA)',
        explanation:
          'Utilisées sur la carte secrète de Thrór dans Bilbo le Hobbit, les runes lunaires reprennent le Futhorc anglo-saxon avec des runes dédiées pour TH (ᚦ), NG (ᛝ), AE (ᚫ), EA (ᛠ) et ST (ᛥ).',
        pairs: ALPHABET.map((ch) => ({
          key: ch,
          value: encodeWithModule('moon_runes', ch, { moonRuneMode: mode, runeSeparator: 'space' }),
          valueClass: cls,
        })),
        extraGroups:
          mode === 'hobbit_phonetic'
            ? [
                {
                  label: 'Digrammes Futhorc du Hobbit',
                  pairs: [
                    { key: 'TH', value: 'ᚦ', valueClass: cls },
                    { key: 'NG', value: 'ᛝ', valueClass: cls },
                    { key: 'OE', value: 'ᛟ', valueClass: cls },
                    { key: 'AE', value: 'ᚫ', valueClass: cls },
                    { key: 'EA', value: 'ᛠ', valueClass: cls },
                    { key: 'EO/IO', value: 'ᛡ', valueClass: cls },
                    { key: 'ST', value: 'ᛥ', valueClass: cls },
                    { key: 'GH', value: 'ᚸ', valueClass: cls },
                  ],
                },
              ]
            : undefined,
      });
    }

    case 'drapeaux': {
      const dMode = options.drapeauxMode ?? 'svg';
      if (dMode === 'text') {
        const cls = cipherFontClass || 'font-mono';
        return finalize({
          moduleId: 'drapeaux',
          title: 'Parcours à Fanions (balises texte)',
          subtitle: 'Ordre cyclique : Rouge → Bleu → Vert → Jaune → Violet → Orange',
          explanation: 'Suivez les balises de fanions dans l’ordre indiqué sur l’itinéraire.',
          valueClass: cls,
          pairs: FLAG_COLORS.map((c, idx) => ({
            key: String(idx + 1),
            value: `[Fanion ${c.name}]`,
            valueClass: cls,
          })),
        });
      }
      return finalize({
        moduleId: 'drapeaux',
        title: 'Parcours à Fanions (SVG)',
        subtitle: 'Ordre cyclique des couleurs : Rouge → Bleu → Vert → Jaune → Violet → Orange',
        explanation: 'Repérez la couleur de chaque fanion selon la séquence ordonnée ci-dessous.',
        svgItems: FLAG_COLORS.map((c, idx) => ({
          key: `${idx + 1} · ${c.name}`,
          svg: buildFlagTileSvg(c.hex),
        })),
      });
    }

    case 'semaphore': {
      const sMode = options.semaphoreMode ?? 'svg';
      const sBase = options.semaphoreBase ?? 'person';
      const sStyle = options.semaphoreStyle ?? 'regular';
      const numMarkers = options.semaphoreNumeralMarkers ?? true;
      const accentColor = resolvedAccentColor;
      const isHalf = helpLevel === 'half';
      const fontCls = getSemaphoreFontClass(sBase, sStyle);

      const diagramSvgs = renderSemaphoreAnnexeFiguresSVG({
        base: sBase,
        style: sStyle,
        accentColor,
        helpLevel: diagramHelpLevel,
      });

      if (sMode === 'font') {
        const digitsPairs = showDigits
          ? DIGITS.map((d) => ({
              key: d,
              value: d,
              valueClass: fontCls,
            }))
          : undefined;
        return finalize({
          moduleId: 'semaphore',
          title: 'Sémaphore (Polices Semafor OTF)',
          subtitle: `${sBase === 'person' ? 'Bonhomme' : sBase === 'pillar' ? 'Pilier' : 'Point central'} · Style ${sStyle}${numMarkers ? ' · Chiffres encadrés ($ … #)' : ''}`,
          explanation:
            'Chaque posture associe deux positions de pavillons sur 7 directions (A–G + repos). Les chiffres utilisent $ (début) et # (retour aux lettres).',
          diagramSvgs,
          pairs: isHalf
            ? undefined
            : ALPHABET.map((ch) => ({
                key: ch,
                value: ch,
                valueClass: fontCls,
              })),
          extraGroups: isHalf
            ? undefined
            : [
                {
                  label: 'Signaux de service (Semafor)',
                  pairs: SEMAPHORE_SPECIAL_SIGNALS.map((sig) => ({
                    key: `${sig.char} ${sig.label}`,
                    value: sig.char,
                    valueClass: fontCls,
                  })),
                },
              ],
          digitsPairs,
          supportsHelpLevel: true,
          supportsDigitsToggle: true,
          supportsAccentColor: true,
          defaultAccentColor: resolvedDefaultAccentColor,
        });
      }

      const digitsSvgItems = showDigits
        ? DIGITS.map((d) => ({
            key: d,
            svg: renderSemaphoreSVG(d, {
              base: sBase,
              style: sStyle,
              numeralMarkers: false,
              showLabels: false,
            }),
          }))
        : undefined;

      return finalize({
        moduleId: 'semaphore',
        title: 'Sémaphore (Pavillons à deux bras)',
        subtitle: isHalf
          ? 'Rose des 7 positions (*) et règle des angles'
          : `Alphabet A–Z, chiffres 0–9 (${numMarkers ? 'encadrés $ … #' : 'directs'}) et signaux $ # ~ . *`,
        explanation:
          'Lisez la position des deux bras autour du signaleur : A–G n’emploient qu’un bras, H–Z combinent deux bras. Les chiffres reprennent 1–0 (A–K) entre $ et #.',
        diagramSvgs,
        svgItems: isHalf
          ? undefined
          : [
              ...ALPHABET.map((ch) => ({
                key: ch,
                svg: renderSemaphoreSVG(ch, {
                  base: sBase,
                  style: sStyle,
                  numeralMarkers: false,
                  showLabels: false,
                }),
              })),
              ...SEMAPHORE_SPECIAL_SIGNALS.map((sig) => ({
                key: `${sig.char} ${sig.label.split(' ')[0]}`,
                svg: renderSemaphoreSVG(sig.char, {
                  base: sBase,
                  style: sStyle,
                  numeralMarkers: false,
                  showLabels: false,
                }),
              })),
            ],
        digitsSvgItems,
        supportsHelpLevel: true,
        supportsDigitsToggle: true,
        supportsAccentColor: true,
        defaultAccentColor: resolvedDefaultAccentColor,
      });
    }

    case 'dancing_men': {
      const dmMode = options.dancingMenMode ?? 'svg';
      const accentColor = resolvedAccentColor;
      const isHalf = helpLevel === 'half';
      const diagramSvgs = renderDancingMenAnnexeFiguresSVG({
        accentColor,
        helpLevel: diagramHelpLevel,
      });

      if (dmMode === 'font') {
        const digitsPairs = showDigits
          ? DIGITS.map((d) => ({
              key: d,
              value: d,
              valueClass: 'font-dancing-men',
            }))
          : undefined;
        return finalize({
          moduleId: 'dancing_men',
          title: 'Dancing Men (Police GL-DancingMen)',
          subtitle: isHalf
            ? 'Règle du drapeau de fin de mot (Arthur Conan Doyle)'
            : 'Alphabet A–Z (minuscules sans drapeau / MAJUSCULES avec drapeau) et chiffres 0–9',
          explanation:
            'Chaque silhouette dansante représente une lettre. Un petit drapeau tenu par le bonhomme signale la fin de chaque mot.',
          diagramSvgs,
          pairs: isHalf
            ? undefined
            : ALPHABET.map((ch) => ({
                key: ch,
                value: ch.toLowerCase(),
                valueClass: 'font-dancing-men',
              })),
          digitsPairs,
          supportsHelpLevel: true,
          supportsDigitsToggle: true,
          supportsAccentColor: true,
          defaultAccentColor: resolvedDefaultAccentColor,
        });
      }

      const digitsSvgItems = showDigits
        ? DIGITS.map((d) => ({
            key: d,
            svg: renderDancingMenSVG(d, { flagMode: 'preserve', showLabels: false }),
          }))
        : undefined;

      return finalize({
        moduleId: 'dancing_men',
        title: 'Dancing Men (Hommes Dansants)',
        subtitle: isHalf
          ? 'Règle du drapeau de fin de mot (Sherlock Holmes)'
          : 'Silhouettes A–Z + chiffres 0–9 · Un drapeau marque la dernière lettre de chaque mot',
        explanation:
          'Chaque bonhomme articulé code une lettre de l’alphabet. Selon la convention de Conan Doyle, la dernière lettre d’un mot porte un drapeau (0 = point, 1–9 = 1 à 9 drapeaux).',
        diagramSvgs,
        svgItems: isHalf
          ? undefined
          : ALPHABET.map((ch) => ({
              key: ch,
              svg: renderDancingMenSVG(ch.toLowerCase(), {
                flagMode: 'preserve',
                showLabels: false,
              }),
            })),
        digitsSvgItems,
        supportsHelpLevel: true,
        supportsDigitsToggle: true,
        supportsAccentColor: true,
        defaultAccentColor: resolvedDefaultAccentColor,
      });
    }

    case 'dice_cipher': {
      const diceMode = options.diceCipherMode ?? 'origin_single';
      const diceKey = options.diceKey ?? '1,1,1,1,1';
      const accentColor = resolvedAccentColor;
      const isHalf = helpLevel === 'half';

      if (diceMode === 'classic_2d6') {
        const grid = buildClassic2d6Grid(diceKey);
        const gridRows: string[][] = [['L\\C', '1', '2', '3', '4', '5', '6']];
        for (let r = 0; r < 6; r++) {
          gridRows.push([String(r + 1), ...grid.slice(r * 6, r * 6 + 6)]);
        }
        const diceFacesSvg = [1, 2, 3, 4, 5, 6]
          .map((v, i) => renderSingleDieSvg(v, 4 + i * 24, 4, 20, accentColor))
          .join('');
        return finalize({
          moduleId: 'dice_cipher',
          title: 'Dés · Grille classique 6×6 (2d6)',
          subtitle: 'Chaque caractère (A–Z, 0–9) est codé par 2 faces de dés (Ligne, Colonne)',
          explanation:
            'Repérez le caractère dans la grille 6×6 : le premier dé donne la ligne (1–6) et le second dé donne la colonne (1–6).',
          diagramSvgs: [
            {
              id: 'dice_faces_1_6',
              label: 'Faces 1 à 6',
              svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 152 28" width="152" height="28">${diceFacesSvg}</svg>`,
            },
          ],
          crossTable: true,
          gridRows: isHalf ? undefined : gridRows,
          supportsHelpLevel: true,
          supportsAccentColor: true,
          defaultAccentColor: resolvedDefaultAccentColor,
        });
      }

      const primaryIdx = resolveDiceMatrixRows(diceKey, 1)[0];
      const row = getOriginMatrixRow(primaryIdx);
      const symCoordPairs = row.symbols
        .map((sym, i) => ({ sym, coord: String(row.coords[i]).padStart(2, '0') }))
        .sort((a, b) => a.sym.localeCompare(b.sym));

      return finalize({
        moduleId: 'dice_cipher',
        title: `Origin Matrix · Lancer ${row.diceLabel} (« ${row.word} » · ${row.code3})`,
        subtitle:
          diceMode === 'origin_stream'
            ? 'Dérivation OTP sur 12 lignes · Code 4 chiffres RRCC (rang de ligne + coordonnée 01–40)'
            : 'Table officielle CipherAcademy à 7 776 lignes · Coordonnées 01–40 pour A–Z, 0–9, . / # @',
        explanation:
          'Un lancer de 5 dés (1,1,1,1,1 à 6,6,6,6,6), un mot Diceware (abacus à zoom) ou un identifiant 000–5ZZ désigne une permutation unique de 40 symboles et 40 coordonnées.',
        diagramSvgs: [
          {
            id: 'dice_origin_key',
            label: `Clé active (${row.diceLabel})`,
            svg: renderDiceKeyStripSVG(primaryIdx, accentColor),
          },
        ],
        pairs: isHalf
          ? undefined
          : symCoordPairs.map((p) => ({
              key: p.sym,
              value: p.coord,
            })),
        notes: [
          'Table immuable CipherAcademy Origin Matrix (CC0 1.0 · 7 776 lignes = 6⁵ combinaisons de 5 dés).',
          diceMode === 'origin_stream'
            ? 'En mode RRCC, les 2 premiers chiffres indiquent la ligne dérivée (01–12) et les 2 suivants la coordonnée (01–40).'
            : 'Les 40 symboles couvrent A–Z, 0–9 ainsi que « . », « / », « # » et « @ ».',
        ],
        supportsHelpLevel: true,
        supportsAccentColor: true,
        defaultAccentColor: resolvedDefaultAccentColor,
      });
    }

    case 'dorabella': {
      const dMode = options.dorabellaMode ?? 'svg';
      const dVar = options.dorabellaVariant ?? 'direct';
      const dKey = options.dorabellaKey ?? 'DORABELLA';
      const isHalf = helpLevel === 'half';
      const substKey = buildDorabellaSubstitutionKey(dVar, dKey);

      const subtitle =
        dVar === 'direct'
          ? '24 symboles à 1, 2 ou 3 demi-cercles sur 8 directions (I = J et U = V)'
          : dVar === 'solkey'
            ? `Table elgar.ttf avec clé DorabellaCipher (${substKey})`
            : `Table elgar.ttf avec clé personnalisée (${substKey})`;

      if (dMode === 'font') {
        return finalize({
          moduleId: 'dorabella',
          title: 'Dorabella (Police elgar.ttf)',
          subtitle,
          explanation:
            'Chaque glyphe d’Edward Elgar (1897) combine 1, 2 ou 3 boucles orientées selon 8 directions (Ouest, Nord-Ouest, Nord, Nord-Est, Est, Sud-Est, Sud, Sud-Ouest).',
          pairs: isHalf
            ? undefined
            : ALPHABET.map((ch) => ({
                key: ch,
                value: encodeWithModule('dorabella', ch, {
                  dorabellaVariant: dVar,
                  dorabellaKey: dKey,
                }),
                valueClass: 'font-dorabella',
              })),
          notes: [
            'I et J partagent le même signe (3 boucles vers le haut) ; U et V partagent également le même signe (2 boucles vers le bas).',
          ],
          supportsHelpLevel: true,
        });
      }

      return finalize({
        moduleId: 'dorabella',
        title: 'Dorabella (Edward Elgar, 1897)',
        subtitle,
        explanation:
          'Inventé par le compositeur Edward Elgar pour Dora Penny : 24 caractères formés de 1, 2 ou 3 demi-cercles orientés dans les 8 directions de la rose des vents.',
        svgItems: isHalf
          ? undefined
          : ALPHABET.map((ch) => ({
              key: ch === 'I' ? 'I/J' : ch === 'U' ? 'U/V' : ch,
              svg: renderDorabellaSVG(ch, {
                dorabellaVariant: dVar,
                dorabellaKey: dKey,
                showLabels: false,
              }),
            })),
        notes: [
          'Dans l’alphabet direct d’Elgar : A–C (Ouest), D–F (Nord-Ouest), G–I/J (Nord), K–M (Nord-Est), N–P (Est), Q–S (Sud-Est), T–U/V–W (Sud), X–Z (Sud-Ouest).',
        ],
        supportsHelpLevel: true,
      });
    }

    case 'fontana_cipher': {
      const latinEquiv = options.fontanaLatinEquiv ?? true;
      const isHalf = helpLevel === 'half';
      return finalize({
        moduleId: 'fontana_cipher',
        title: 'Giovanni Fontana (~1420)',
        subtitle: latinEquiv
          ? '22 glyphes géométriques du XVe s. (J→I, V→U, K→C, Y→I, W→UU)'
          : '22 glyphes géométriques directs du Bellicorum instrumentorum liber',
        explanation:
          'Conçu par l’ingénieur vénitien Giovanni Fontana vers 1420 : les voyelles emploient un cercle à trait directionnel (A ouest, E nord, O sud, U/V est) ou un ovale (I), et les consonnes des hampes, boucles et angles.',
        svgItems: isHalf
          ? undefined
          : FONTANA_CANONICAL_LETTERS.map((ch) => ({
              key:
                ch === 'i'
                  ? 'I (J/Y)'
                  : ch === 'u'
                    ? 'U / V'
                    : ch === 'c'
                      ? 'C (K)'
                      : ch.toUpperCase(),
              svg: renderFontanaSVG(ch, { fontanaLatinEquiv: false, showLabels: false }),
            })),
        notes: [
          'Voyelles : A = cercle + trait ouest · E = nord · I = ovale · O = sud · U/V = est.',
          'Exemple historique du manuscrit : « secretum de thesauro ».',
        ],
        supportsHelpLevel: true,
      });
    }

    case 'mandalorian_mandoa': {
      const mMode = options.mandalorianMode ?? 'svg';
      const isHalf = helpLevel === 'half';
      const chars = [
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
        ...'0123456789'.split(''),
      ];
      return finalize({
        moduleId: 'mandalorian_mandoa',
        title: 'Alphabet Mandalorien (Mando’a — Star Wars)',
        subtitle:
          mMode === 'font'
            ? 'Police mandalor.ttf (Erikstormtrooper) · A–Z & 0–9'
            : 'Glyphes vectoriels SVG (mandalor.ttf) · A–Z & 0–9',
        explanation:
          'Système d’écriture Mando’a de l’univers Star Wars : chaque lettre latine A–Z, chiffre 0–9 et signe de ponctuation de base possède un glyphe géométrique propre.',
        pairs:
          !isHalf && mMode === 'font'
            ? chars.map((ch) => ({
                key: ch,
                value: ch,
                valueClass: 'font-mandalorian',
              }))
            : undefined,
        svgItems:
          !isHalf && mMode !== 'font'
            ? chars.map((ch) => ({
                key: ch,
                svg: renderMandalorianSVG(ch, { showLabels: false }),
              }))
            : undefined,
        notes: [
          'Majuscules et minuscules partagent le même tracé Mando’a.',
          'Ponctuation disponible : . , ! ? ’ -',
        ],
        supportsHelpLevel: true,
      });
    }

    case 'hexahue': {
      const hMode = options.hexahueMode ?? 'svg';
      const hSpace = options.hexahueSpaceStyle ?? 'black';
      const isHalf = helpLevel === 'half';
      const chars = [
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
        ...'0123456789'.split(''),
        '.',
        ',',
        '_',
        ' ',
      ];
      return finalize({
        moduleId: 'hexahue',
        title: 'Alphabet Hexahue (Josh Cramer)',
        subtitle:
          hMode === 'font'
            ? 'Police couleur hexahue.colr.ttf (COLR/CPAL)'
            : 'Blocs 2×3 à 6 couleurs (vectoriel SVG fidèle à hexahue.colr.ttf)',
        explanation:
          'Chaque lettre A–Z utilise une permutation unique de 6 couleurs (rouge, jaune, vert, cyan, bleu, magenta) ; les chiffres 0–9 et la ponctuation utilisent noir, gris et blanc.',
        pairs:
          !isHalf && hMode === 'font'
            ? chars.map((ch) => ({
                key: ch === '_' ? 'Espace (_)' : ch === ' ' ? 'Espace (blanc)' : ch,
                value: ch,
                valueClass: 'font-hexahue',
              }))
            : undefined,
        svgItems:
          !isHalf && hMode !== 'font'
            ? chars.map((ch) => ({
                key: ch === '_' ? '␣ Noir' : ch === ' ' ? '␣ Blanc' : ch,
                svg: renderHexahueSVG(ch, {
                  hexahueSpaceStyle: ch === '_' ? 'black' : ch === ' ' ? 'white' : hSpace,
                  showLabels: false,
                }),
              }))
            : undefined,
        notes: [
          hSpace === 'black'
            ? 'Mode actif : les espaces entre mots sont tracés en bloc tout noir (_).'
            : 'Mode actif : les espaces entre mots sont tracés en bloc tout blanc.',
          'Inventé par Josh Cramer ; police COLR/CPAL par Bryndan W. Meyerholt.',
        ],
        supportsHelpLevel: true,
      });
    }

    case 'klingon_piqad': {
      const kMode = options.klingonMode ?? 'svg';
      const kStyle = options.klingonStyle ?? 'hasta';
      const isHalf = helpLevel === 'half';
      const styleLabel =
        kStyle === 'mandel'
          ? 'Mandel (Klinzhai 1980)'
          : kStyle === 'vahbo'
            ? 'vaHbo (Organique)'
            : 'HaSta (Standard)';
      const tokens = [
        ...KLINGON_CANONICAL_TOKENS,
        ...'0123456789'.split(''),
        ',',
        '.',
      ];
      const fontCls = getKlingonFontClass(kStyle);
      return finalize({
        moduleId: 'klingon_piqad',
        title: `Klingon pIqaD (${styleLabel})`,
        subtitle:
          kMode === 'font'
            ? `Police TTF CSUR U+F8D0–U+F8FE (${styleLabel})`
            : `26 phonèmes pIqaD + 0–9 en SVG vectoriel (${styleLabel})`,
        explanation:
          'Alphabet officiel du klingon (tlhIngan Hol) : chaque phonème (dont ch, gh, ng, tlh et l’arrêt glottal ’) correspond à un signe CSUR dédié.',
        pairs:
          !isHalf && kMode === 'font'
            ? tokens.map((tok) => ({
                key: tok,
                value: encodeWithModule('klingon_piqad', tok),
                valueClass: fontCls,
              }))
            : undefined,
        svgItems:
          !isHalf && kMode !== 'font'
            ? tokens.map((tok) => ({
                key: tok,
                svg: renderKlingonSVG(tok, {
                  klingonStyle: kStyle,
                  showLabels: false,
                }),
              }))
            : undefined,
        notes: [
          'Distinctions sensibles à la casse en pIqaD : q (U+F8DF) ≠ Q (U+F8E0).',
          'Polices ChewKeanHo/visuals-fonts-klingon : HaSta, Mandel et vaHbo.',
        ],
        supportsHelpLevel: true,
      });
    }

    case 'aurebesh': {
      const aMode = options.aurebeshMode ?? 'svg';
      const aStyle = options.aurebeshStyle ?? 'standard';
      const useDigraphs = options.aurebeshDigraphs ?? true;
      const isHalf = helpLevel === 'half';
      const styleLabel = aStyle === 'condensed' ? 'Condensé' : 'Standard';
      const tokens = [
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
        ...(useDigraphs ? [...AUREBESH_DIGRAPHS] : []),
        ...'0123456789'.split(''),
      ];
      const fontCls = getAurebeshFontClass(aStyle);
      return finalize({
        moduleId: 'aurebesh',
        title: `Alphabet Aurebesh (${styleLabel} — Star Wars)`,
        subtitle:
          aMode === 'font'
            ? `Police OTF Aurebesh ${styleLabel} · A–Z, 0–9${useDigraphs ? ' & 8 digrammes' : ''}`
            : `Glyphes vectoriels SVG (${styleLabel}) · A–Z, 0–9${useDigraphs ? ' & 8 digrammes' : ''}`,
        explanation:
          'Système d’écriture galactique officiel de Star Wars : chaque lettre latine (Aurek, Besh, Cresh…), chiffre 0–9 et digramme canonique possède son propre glyphe.',
        pairs:
          !isHalf && aMode === 'font'
            ? tokens.map((tok) => ({
                key: tok,
                value: encodeWithModule('aurebesh', tok, { aurebeshDigraphs: useDigraphs }),
                valueClass: fontCls,
              }))
            : undefined,
        svgItems:
          !isHalf && aMode !== 'font'
            ? tokens.map((tok) => ({
                key: tok,
                svg: renderAurebeshSVG(tok, {
                  aurebeshStyle: aStyle,
                  aurebeshDigraphs: useDigraphs,
                  showLabels: false,
                }),
              }))
            : undefined,
        notes: [
          'Digrammes canoniques : AE (Æ), CH (Ç), EO (Ë), KH (Ð), NG (Ñ), OO (Ø), SH (ß), TH (Þ).',
          'Polices Aurebesh & Aurebesh Condensed (Neale Davidson) avec graisses Regular, Bold, Italic et Bold Italic.',
        ],
        supportsHelpLevel: true,
      });
    }

    case 'star_wars_trade_code': {
      const tMode = options.tradeCodeMode ?? 'svg';
      const isHalf = helpLevel === 'half';
      const chars = [
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
        ...'0123456789'.split(''),
        '(',
        ')',
      ];
      return finalize({
        moduleId: 'star_wars_trade_code',
        title: 'Star Wars Trade Code (Neimoidien / TF Gunray)',
        subtitle:
          tMode === 'font'
            ? 'Police TFGunray-Bold.otf (Ender Smith) · A–Z & 0–9'
            : 'Glyphes vectoriels SVG (TFGunray-Bold) · A–Z & 0–9',
        explanation:
          'Écriture commerciale de la Fédération du Commerce dans Star Wars : chaque lettre A–Z, chiffre 0–9 et parenthèse () est transcrit en glyphe anguleux Neimoidien.',
        pairs:
          !isHalf && tMode === 'font'
            ? chars.map((ch) => ({
                key: ch,
                value: ch,
                valueClass: 'font-trade-code',
              }))
            : undefined,
        svgItems:
          !isHalf && tMode !== 'font'
            ? chars.map((ch) => ({
                key: ch,
                svg: renderTradeCodeSVG(ch, { showLabels: false }),
              }))
            : undefined,
        notes: [
          'Majuscules et minuscules partagent les mêmes glyphes.',
          'Source : police TFGunray-Bold.otf (Ender Smith, CC-0 Public Domain).',
        ],
        supportsHelpLevel: true,
      });
    }

    case 'gnommish': {
      const gMode = options.gnommishMode ?? 'svg';
      const isHalf = helpLevel === 'half';
      const chars = [
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
        '.',
      ];
      return finalize({
        moduleId: 'gnommish',
        title: 'Alphabet Gnommish (Artemis Fowl)',
        subtitle:
          gMode === 'font'
            ? 'Police Gnommish.ttf · A–Z & point final'
            : 'Glyphes vectoriels SVG (Gnommish.ttf) · A–Z & point final',
        explanation:
          'Écriture du Peuple des Fées imaginée par Eoin Colfer dans Artemis Fowl : chaque lettre A–Z et le point (.) correspondent à un symbole organique unique.',
        pairs:
          !isHalf && gMode === 'font'
            ? chars.map((ch) => ({
                key: ch,
                value: ch,
                valueClass: 'font-gnommish',
              }))
            : undefined,
        svgItems:
          !isHalf && gMode !== 'font'
            ? chars.map((ch) => ({
                key: ch,
                svg: renderGnommishSVG(ch, { showLabels: false }),
              }))
            : undefined,
        notes: [
          'Particularité Gnommish : la lettre E est un tiret horizontal bas caractéristique.',
          'La police Gnommish.ttf ne contient pas de chiffres (0–9) : associer un complément numérique si besoin.',
        ],
        supportsHelpLevel: true,
      });
    }

    case 'deadspace': {
      const dsMode = options.deadspaceMode ?? 'svg';
      const isHalf = helpLevel === 'half';
      const chars = [
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
        ...'0123456789'.split(''),
        '?',
        '!',
        '@',
        '$',
        '%',
      ];
      const labelFor = (ch: string) =>
        ch === '0'
          ? '0 (10)'
          : ch === '@'
            ? '@ (DBL)'
            : ch === '$'
              ? '$ (SS)'
              : ch === '%'
                ? '% (TH)'
                : ch;
      return finalize({
        moduleId: 'deadspace',
        title: 'Alphabet Unitologie (Dead Space)',
        subtitle:
          dsMode === 'font'
            ? 'Police DeadSpace_Unitology_V2.2.ttf · A–Z, 0–9 & ligatures'
            : 'Glyphes vectoriels SVG (Unitologie) · A–Z, 0–9 & ligatures',
        explanation:
          'Écriture sacrée de l’Unitologie issue de Dead Space : chaque lettre A–Z et chiffre 0–9 (0 vaut 10) correspond à un glyphe anguleux ; @ (DBL LTR), $ (SS) et % (TH) forment les ligatures spéciales.',
        pairs:
          !isHalf && dsMode === 'font'
            ? chars.map((ch) => ({
                key: labelFor(ch),
                value: ch,
                valueClass: 'font-deadspace',
              }))
            : undefined,
        svgItems:
          !isHalf && dsMode !== 'font'
            ? chars.map((ch) => ({
                key: labelFor(ch),
                svg: renderDeadspaceSVG(ch, { showLabels: false }),
              }))
            : undefined,
        notes: [
          'Le caractère 0 représente le nombre 10 dans le script Unitologie.',
          'Symboles spéciaux : @ = DBL LTR (double lettre), $ = SS, % = TH, ainsi que ? et !.',
        ],
        supportsHelpLevel: true,
      });
    }

    case 'gerudo': {
      const gMode = options.gerudoMode ?? 'svg';
      const isHalf = helpLevel === 'half';
      const chars = [
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
        '1',
        '5',
        '!',
        '?',
        ',',
        '.',
      ];
      return finalize({
        moduleId: 'gerudo',
        title: 'Alphabet Gerudo (The Legend of Zelda)',
        subtitle:
          gMode === 'font'
            ? 'Police GerudoTypography.ttf (Sarinilli) · A–Z, 1, 5 & ponctuation'
            : 'Glyphes vectoriels SVG (Gerudo) · A–Z, 1, 5 & ponctuation',
        explanation:
          'Écriture cursive de la tribu Gerudo dans Ocarina of Time / Hyrule Historia : chaque lettre A–Z ainsi que les chiffres 1 et 5 et la ponctuation (! ? ’ , - .) correspondent à un glyphe cursif dédié.',
        pairs:
          !isHalf && gMode === 'font'
            ? chars.map((ch) => ({
                key: ch,
                value: ch,
                valueClass: 'font-gerudo',
              }))
            : undefined,
        svgItems:
          !isHalf && gMode !== 'font'
            ? chars.map((ch) => ({
                key: ch,
                svg: renderModuleSvg('gerudo', ch, { gerudoMode: 'svg', showSvgLabels: false }) ?? '',
              }))
            : undefined,
        notes: [
          'La police GerudoTypography.ttf ne contient que les chiffres 1 et 5 (et non 0, 2, 3, 4, 6–9).',
          'Majuscules et minuscules partagent les mêmes glyphes.',
        ],
        supportsHelpLevel: true,
      });
    }

    case 'sheikah_botw': {
      const sMode = options.sheikahMode ?? 'svg';
      const sStyle = options.sheikahStyle ?? 'regular';
      const isHalf = helpLevel === 'half';
      const styleLabel = sStyle === 'bold' ? 'Bold (épais)' : 'Regular (standard)';
      const chars = [
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
        ...'0123456789'.split(''),
        '!',
        '-',
        '.',
        '?',
        '|',
        '~',
        '`',
      ];
      const fontCls = sStyle === 'bold' ? 'font-sheikah-bold' : 'font-sheikah';
      const labelFor = (ch: string) =>
        ch === '|'
          ? '| (barre)'
          : ch === '~'
            ? '~ (Œil 1)'
            : ch === '`'
              ? '` (Œil 2)'
              : ch;
      return finalize({
        moduleId: 'sheikah_botw',
        title: `Alphabet Sheikah · Breath of the Wild (${styleLabel})`,
        subtitle:
          sMode === 'font'
            ? `Police BotW Sheikah (${styleLabel}) · A–Z, 0–9 & sceaux`
            : `Glyphes carrés vectoriels SVG (${styleLabel}) · A–Z, 0–9 & sceaux`,
        explanation:
          'Système d’écriture technologique des Sheikah dans Breath of the Wild : A–Z, 0–9 et ponctuation (! - . ?) s’inscrivent dans des matrices carrées géométriques, accompagnés de la barre | et des sceaux de l’Œil Sheikah (~ et `).',
        pairs:
          !isHalf && sMode === 'font'
            ? chars.map((ch) => ({
                key: labelFor(ch),
                value: ch,
                valueClass: fontCls,
              }))
            : undefined,
        svgItems:
          !isHalf && sMode !== 'font'
            ? chars.map((ch) => ({
                key: labelFor(ch),
                svg:
                  renderModuleSvg('sheikah_botw', ch, {
                    sheikahMode: 'svg',
                    sheikahStyle: sStyle,
                    showSvgLabels: false,
                  }) ?? '',
              }))
            : undefined,
        notes: [
          'Symboles spéciaux : | trace la barre verticale séparatrice ; ~ et ` tracent les deux variantes de l’Œil Sheikah.',
          'Polices Sarinilli & Calico Stonewolf (Regular et Bold).',
        ],
        supportsHelpLevel: true,
      });
    }

    case 'hylian_botw': {
      const hMode = options.hylianBotwMode ?? 'svg';
      const isHalf = helpLevel === 'half';
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
      return finalize({
        moduleId: 'hylian_botw',
        title: 'Alphabet Hylian (ALBW / Breath of the Wild / TotK)',
        subtitle:
          hMode === 'font'
            ? 'Police AlbwBotwHylian-Regular.ttf · A–Z'
            : 'Glyphes vectoriels SVG (6e écriture hylienne) · A–Z',
        explanation:
          'Sixième écriture hylienne officielle, partagée entre A Link Between Worlds, Tri Force Heroes, Breath of the Wild et Tears of the Kingdom (26 lettres latines A–Z).',
        pairs:
          !isHalf && hMode === 'font'
            ? chars.map((ch) => ({
                key: ch,
                value: ch,
                valueClass: 'font-hylian-botw',
              }))
            : undefined,
        svgItems:
          !isHalf && hMode !== 'font'
            ? chars.map((ch) => ({
                key: ch,
                svg:
                  renderModuleSvg('hylian_botw', ch, {
                    hylianBotwMode: 'svg',
                    showSvgLabels: false,
                  }) ?? '',
              }))
            : undefined,
        notes: [
          'Majuscules et minuscules se traduisent vers les mêmes 26 glyphes.',
          'Associer un complément numérique si le message contient des nombres.',
        ],
        supportsHelpLevel: true,
      });
    }

    case 'hylian_ss': {
      const hMode = options.hylianSsMode ?? 'svg';
      const isHalf = helpLevel === 'half';
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
      return finalize({
        moduleId: 'hylian_ss',
        title: 'Alphabet Hylian (Skyward Sword)',
        subtitle:
          hMode === 'font'
            ? 'Police SSAncientHylian.ttf (Sarinilli) · A–Z'
            : 'Glyphes vectoriels SVG (Skyward Sword) · A–Z',
        explanation:
          'Cinquième script hylien officiel apparu dans The Legend of Zelda: Skyward Sword (26 lettres A–Z sans distinction de casse).',
        pairs:
          !isHalf && hMode === 'font'
            ? chars.map((ch) => ({
                key: ch,
                value: ch,
                valueClass: 'font-hylian-ss',
              }))
            : undefined,
        svgItems:
          !isHalf && hMode !== 'font'
            ? chars.map((ch) => ({
                key: ch,
                svg:
                  renderModuleSvg('hylian_ss', ch, {
                    hylianSsMode: 'svg',
                    showSvgLabels: false,
                  }) ?? '',
              }))
            : undefined,
        notes: [
          'Chronologiquement la plus ancienne écriture hylienne connue dans la saga.',
          'La police SSAncientHylian.ttf couvre A–Z : utiliser un complément numérique pour les chiffres.',
        ],
        supportsHelpLevel: true,
      });
    }

    case 'hylian_tp': {
      const tpMode = options.hylianTpMode ?? 'svg';
      const tpStyle = options.hylianTpStyle ?? 'gcn_regular';
      const isHalf = helpLevel === 'half';
      const styleLabel =
        tpStyle === 'gcn_bold'
          ? 'GameCube (GCN) Bold'
          : tpStyle === 'wii_regular'
            ? 'Wii Miroir Regular'
            : tpStyle === 'wii_bold'
              ? 'Wii Miroir Bold'
              : 'GameCube (GCN) Regular';
      const fontCls =
        tpStyle === 'gcn_bold'
          ? 'font-hylian-tp-gcn-bold'
          : tpStyle === 'wii_regular'
            ? 'font-hylian-tp-wii'
            : tpStyle === 'wii_bold'
              ? 'font-hylian-tp-wii-bold'
              : 'font-hylian-tp-gcn';
      const chars = [
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
        '!',
        ',',
        '.',
        ':',
        ';',
      ];
      return finalize({
        moduleId: 'hylian_tp',
        title: `Alphabet Hylian · Twilight Princess (${styleLabel})`,
        subtitle:
          tpMode === 'font'
            ? `Police OTF ${styleLabel} · A–Z, a–z & ponctuation`
            : `Glyphes vectoriels SVG (${styleLabel}) · A–Z, a–z & ponctuation`,
        explanation:
          'Quatrième écriture hylienne officielle (Twilight Princess, 2006). La version Wii étant inversée en miroir par rapport à la GameCube (GCN), les deux orientations sont disponibles en Regular et Bold.',
        pairs:
          !isHalf && tpMode === 'font'
            ? chars.map((ch) => ({
                key: ch,
                value: ch,
                valueClass: fontCls,
              }))
            : undefined,
        svgItems:
          !isHalf && tpMode !== 'font'
            ? chars.map((ch) => ({
                key: ch,
                svg:
                  renderModuleSvg('hylian_tp', ch, {
                    hylianTpMode: 'svg',
                    hylianTpStyle: tpStyle,
                    showSvgLabels: false,
                  }) ?? '',
              }))
            : undefined,
        notes: [
          'Attention à l’orientation : les glyphes Wii sont le miroir horizontal exact des glyphes GameCube (GCN).',
          'Les majuscules sont tracées à pleine hauteur tandis que les minuscules utilisent une hauteur réduite.',
        ],
        supportsHelpLevel: true,
      });
    }

    case 'hylian_ww': {
      const wwMode = options.hylianWwMode ?? 'svg';
      const isHalf = helpLevel === 'half';
      const chars = [
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
        ...'0123456789'.split(''),
        '!',
        '?',
        '.',
        ',',
      ];
      return finalize({
        moduleId: 'hylian_ww',
        title: 'Ancien Hylien · The Wind Waker (Adaptation latine)',
        subtitle:
          wwMode === 'font'
            ? 'Police AncientHylian.otf (mdta Design) · A–Z, a–z, 0–9'
            : 'Glyphes vectoriels SVG (Wind Waker) · A–Z, a–z, 0–9',
        explanation:
          'Adaptation latine complète de l’Ancien Hylien de The Wind Waker (mdta Design 2005) : chaque majuscule A–Z, minuscule a–z, chiffre 0–9 et ponctuation possède son propre glyphe calligraphique.',
        pairs:
          !isHalf && wwMode === 'font'
            ? chars.map((ch) => ({
                key: ch,
                value: ch,
                valueClass: 'font-hylian-ww',
              }))
            : undefined,
        svgItems:
          !isHalf && wwMode !== 'font'
            ? chars.map((ch) => ({
                key: ch,
                svg:
                  renderModuleSvg('hylian_ww', ch, {
                    hylianWwMode: 'svg',
                    showSvgLabels: false,
                  }) ?? '',
              }))
            : undefined,
        notes: [
          'Les majuscules A–Z et minuscules a–z possèdent des tracés calligraphiques distincts dans AncientHylian.otf.',
          'Couvre également 0–9 et la ponctuation ASCII usuelle.',
        ],
        supportsHelpLevel: true,
      });
    }

    case 'hylian_64': {
      const h64Mode = options.hylian64Mode ?? 'svg';
      const isHalf = helpLevel === 'half';
      const chars = [
        ...'abcdefghijklmnopqrstuvwxyz'.split(''),
        ...'0123456789'.split(''),
        ',',
        '.',
        '-',
        '/',
        ';',
        '=',
      ];
      return finalize({
        moduleId: 'hylian_64',
        title: 'Hylien N64 (Ocarina of Time / Majora’s Mask)',
        subtitle:
          h64Mode === 'font'
            ? 'Police Hylian64.ttf (2003) · a–z, 0–9 & signes'
            : 'Glyphes vectoriels SVG (Hylian 64) · a–z, 0–9 & signes',
        explanation:
          'Script hylien des épisodes Nintendo 64 (Ocarina of Time & Majora’s Mask) adapté à l’alphabet latin a–z, aux chiffres 0–9 et aux signes (, - . / ’ ; = [ \\ ]).',
        pairs:
          !isHalf && h64Mode === 'font'
            ? chars.map((ch) => ({
                key: ch.toUpperCase(),
                value: ch,
                valueClass: 'font-hylian-64',
              }))
            : undefined,
        svgItems:
          !isHalf && h64Mode !== 'font'
            ? chars.map((ch) => ({
                key: ch.toUpperCase(),
                svg:
                  renderModuleSvg('hylian_64', ch, {
                    hylian64Mode: 'svg',
                    showSvgLabels: false,
                  }) ?? '',
              }))
            : undefined,
        notes: [
          'Hylian64.ttf associe ses glyphes aux minuscules a–z (les lettres majuscules saisies sont automatiquement converties en minuscules).',
          'Caractères bonus disponibles : [ \\ ] ; = / , - . ’.',
        ],
        supportsHelpLevel: true,
      });
    }

    case 'code_chinois': {
      const variant = options.chineseVariant ?? 'classic';
      const isSamourai = variant === 'samourai';
      const rotate90 = Boolean(options.chineseRotate90);
      const showChineseDigits = annexeConfig.showDigits ?? Boolean(options.chineseDigits);
      const isHalf = helpLevel === 'half';
      const accentColor = resolvedAccentColor;
      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
      const digits = '0123456789'.split('');

      const axisSummary = isSamourai
        ? 'Variante Samouraï : Verticales = Voyelle (1–6 : A E I O U Y) · Horizontales = Consonnes (0–5)'
        : 'Sens classique : Horizontales = Voyelle (1–6 : A E I O U Y) · Verticales = Consonnes (0–5)';

      return finalize({
        moduleId: 'code_chinois',
        title: isSamourai
          ? 'Code Chinois · Variante Samouraï'
          : 'Code Chinois (Classique)',
        subtitle: `${axisSummary}${rotate90 ? ' · Pivot −90°' : ''}`,
        explanation: isSamourai
          ? 'En variante Samouraï (Scouts du Canada), les barres verticales donnent la voyelle (1=A, 2=E, 3=I, 4=O, 5=U, 6=Y) et les barres horizontales comptent combien de consonnes suivent (0 à 5 ; ex. 3V + 2H = K). Une voyelle seule porte 0 barre horizontale.'
          : 'En version classique, les barres horizontales donnent la voyelle (1=A, 2=E, 3=I, 4=O, 5=U, 6=Y) et les barres verticales comptent combien de consonnes suivent (0 à 5 ; ex. 3H + 2V = K). Une voyelle seule porte 0 barre verticale.',
        diagramSvgs: renderCodeChinoisAnnexeFiguresSVG({
          chineseVariant: variant,
          chineseDigits: showChineseDigits,
          chineseRotate90: rotate90,
          accentColor,
        }),
        svgItems:
          !isHalf && showLetterTable
            ? letters.map((ch) => ({
                key: ch,
                svg: renderCodeChinoisSingleGlyphSVG(ch, {
                  chineseVariant: variant,
                  chineseDigits: false,
                }),
              }))
            : undefined,
        digitsSvgItems: showChineseDigits
          ? digits.map((d) => ({
              key: d,
              svg: renderCodeChinoisSingleGlyphSVG(d, {
                chineseVariant: variant,
                chineseDigits: true,
              }),
            }))
          : undefined,
        notes: [
          '6 voyelles (A, E, I, O, U, Y) et 20 consonnes (B C D F G H J K L M N P Q R S T V W X Z) : maximum 6 barres de voyelle et 5 de consonne.',
          ...(rotate90
            ? [
                'Rotation finale −90° sur l’ensemble du message : tournez la feuille de +90° (sens horaire) pour lire horizontalement de gauche à droite.',
              ]
            : []),
          ...(showChineseDigits
            ? [
                isSamourai
                  ? 'Chiffres optionnels cerclés (0–9) : 0 = cercle vide (0+0) ; 1–5 = n horizontales seules ; 6–9 = 1 verticale + (n−5) horizontales.'
                  : 'Chiffres optionnels cerclés (0–9) : 0 = cercle vide (0+0) ; 1–5 = n verticales seules ; 6–9 = 1 horizontale + (n−5) verticales.',
              ]
            : [
                'Les chiffres sont optionnels (désactivés par défaut) : s’ils sont activés, un cercle distinctif entoure le croisillon.',
              ]),
        ],
        supportsHelpLevel: true,
        supportsDigitsToggle: true,
        defaultShowDigits: Boolean(options.chineseDigits),
        supportsLetterTableToggle: true,
        supportsAccentColor: true,
        defaultAccentColor: resolvedDefaultAccentColor,
      });
    }

    case 'map_cipher': {
      const mcMode = options.mapCipherMode ?? 'svg';
      const isHalf = helpLevel === 'half';
      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
      return finalize({
        moduleId: 'map_cipher',
        title: 'Flèches 5×6 (Grille)',
        subtitle:
          mcMode === 'text'
            ? 'Grille 5 lignes × 6 colonnes · Coordonnées (11–52)'
            : 'Flèches verticales à barbes gauche (ligne 1–5) et droite (colonne 1–6)',
        explanation:
          'On répartit A–Z dans une grille de 5 lignes par 6 colonnes. Chaque lettre se trace comme une flèche ↑ dont les traits diagonaux à gauche indiquent la ligne (1–5) et les traits à droite la colonne (1–6).',
        diagramSvgs: [
          {
            id: 'map_cipher_grid',
            label: 'Grille de référence 5×6',
            svg: renderMapCipherGridSVG(),
          },
        ],
        pairs:
          !isHalf && mcMode === 'text' && showLetterTable
            ? letters.map((ch) => ({
                key: ch,
                value: encodeWithModule('map_cipher', ch),
              }))
            : undefined,
        svgItems:
          !isHalf && mcMode !== 'text' && showLetterTable
            ? letters.map((ch) => ({
                key: ch,
                svg: renderMapCipherSVG(ch, { showLabels: false }),
              }))
            : undefined,
        notes: [
          'La pointe de la flèche compte pour 1 trait de chaque côté (donc A = 1,1 = simple flèche ↑).',
          'Exemple : O = ligne 3, colonne 3 (3 traits à gauche, 3 à droite) ; Z = ligne 5, colonne 2 (5 traits à gauche, 2 à droite).',
        ],
        supportsHelpLevel: true,
        supportsLetterTableToggle: true,
      });
    }

    case 'codage_vertical': {
      const vMode = options.verticalMode ?? 'svg';
      const vStyle = options.verticalStyle === 'droit' ? 'droit' : 'courbes';
      const vDir = options.verticalDirection ?? 'rows_bottom_up';
      const vRotMode =
        options.verticalRotationMode ??
        (options.verticalVariableRotation === true ? 'alternating_line' : 'fixed_90');
      const isHalf = helpLevel === 'half';
      const chars = [
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
        ...'0123456789'.split(''),
      ];
      const rotLabel =
        vRotMode === 'random_letter'
          ? 'Rotation aléatoire par lettre (0°/90°/180°/270°)'
          : vRotMode === 'random_free'
            ? 'Rotation libre aléatoire (0°–360°)'
            : vRotMode === 'alternating_line'
              ? 'Rotation alternée 0°/90°/180°/270°'
              : 'Pivot -90° uniforme';
      const styleLabel = vStyle === 'droit' ? 'Géométrique droit' : 'Courbes manuscrites';
      return finalize({
        moduleId: 'codage_vertical',
        title: `Vertical (${styleLabel})`,
        subtitle:
          vDir === 'top_down'
            ? `Colonnes haut → bas de gauche à droite · ${rotLabel}`
            : vDir === 'bottom_up'
              ? `Colonnes bas → haut de gauche à droite · ${rotLabel}`
              : `Lignes G → D en commençant par la dernière ligne · ${rotLabel}`,
        explanation:
          'Chaque caractère est d’abord construit en carré (grille 3×5 à un seul trait), pivoté (-90° ou aléatoirement selon l’option choisie) puis étiré verticalement en rectangle, et écrit de gauche à droite en commençant par la ligne du bas sans couper les mots.',
        diagramSvgs: [
          {
            id: 'codage_vertical_key',
            label: `Principe de lecture (${styleLabel} · ${rotLabel})`,
            svg: renderCodageVerticalKeySVG({
              verticalStyle: vStyle,
              verticalDirection: vDir,
              verticalRotationMode: vRotMode,
              accentColor: resolvedAccentColor,
            }),
          },
        ],
        pairs:
          !isHalf && vMode === 'font'
            ? chars.map((ch) => ({
                key: ch,
                value: ch,
                valueClass:
                  vStyle === 'droit' ? 'font-codage-vertical-droit' : 'font-codage-vertical',
              }))
            : undefined,
        svgItems:
          !isHalf && vMode !== 'font'
            ? chars.map((ch) => ({
                key: ch,
                svg: renderCodageVerticalSingleGlyphSVG(ch, {
                  rotated: vRotMode === 'fixed_90',
                  verticalStyle: vStyle,
                  verticalStrokeWidth: options.verticalStrokeWidth ?? 2.0,
                  verticalHandwritten: options.verticalHandwritten ?? 65,
                  verticalCurveRadius: options.verticalCurveRadius ?? 75,
                }),
              }))
            : undefined,
        notes: [
          'Construction géométrique : carré → rotation (-90° ou aléatoire) → redimensionnement vertical rectangulaire à épaisseur de trait constante.',
          'Ordre de lecture : lignes lues de gauche à droite en commençant par la dernière ligne du bas, sans couper les mots.',
        ],
        supportsHelpLevel: true,
        supportsAccentColor: true,
        defaultAccentColor: resolvedDefaultAccentColor,
      });
    }

    case 'transposition_colonnes': {
      const key = (options.key || 'SCOUT').toUpperCase();
      return finalize({
        moduleId: 'transposition_colonnes',
        title: `Transposition en colonnes (clé ${key})`,
        subtitle: `Largeur ${key.length} colonnes · Relevé selon l’ordre alphabétique de la clé`,
        explanation:
          'Écrivez le message ligne par ligne sous le mot-clé, numérotez les lettres de la clé dans l’ordre alphabétique puis lisez chaque colonne dans cet ordre.',
        valueClass: cipherFontClass,
        notes: [
          `Colonnes triées pour « ${key} » : l’indice 1 correspond à la première lettre alphabétique de la clé.`,
        ],
      });
    }

    case 'transposition_simple': {
      const mode = options.transpositionMode ?? 'word_reverse';
      return finalize({
        moduleId: 'transposition_simple',
        title: 'Transposition simple / Inversion',
        subtitle:
          mode === 'global_reverse'
            ? 'Inversion globale en miroir de tout le message'
            : mode === 'pair_swap'
              ? 'Échange deux à deux des lettres adjacentes (AB ↔ BA)'
              : 'Inversion des lettres à l’intérieur de chaque mot',
        explanation:
          'Lisez à rebours selon le mode indiqué (par mot, phrase complète ou échange par paires).',
        valueClass: cipherFontClass,
        pairs: [
          { key: 'SCOUT', value: encodeWithModule('transposition_simple', 'SCOUT', { transpositionMode: mode }), valueClass: cipherFontClass },
          { key: 'CAP NORD', value: encodeWithModule('transposition_simple', 'CAP NORD', { transpositionMode: mode }), valueClass: cipherFontClass },
        ],
      });
    }

    case 'grid_transposition': {
      const cols = options.faces ?? 4;
      const mode = options.routePattern === 'snake' || options.routePattern === 'diagonal' ? options.routePattern : 'columns';
      return finalize({
        moduleId: 'grid_transposition',
        title: `Grille de transposition (${cols} colonnes)`,
        subtitle: `Parcours : ${mode === 'snake' ? 'Serpentin alterné' : mode === 'diagonal' ? 'Diagonales' : 'Colonnes verticales'}`,
        explanation: `Disposez le texte en ${cols} colonnes ligne par ligne, puis relevez suivant le tracé choisi.`,
        valueClass: cipherFontClass,
        notes: [`Remplissage horizontal de ${cols} colonnes, lecture ${mode}.`],
      });
    }

    case 'route_cipher': {
      const cols = options.faces ?? 5;
      const pat = options.routePattern === 'snake_vert' || options.routePattern === 'diag_tr' ? options.routePattern : 'spiral_cw';
      return finalize({
        moduleId: 'route_cipher',
        title: `Parcours en route (${cols} colonnes)`,
        subtitle: `Tracé : ${pat === 'snake_vert' ? 'Serpentin vertical' : pat === 'diag_tr' ? 'Diagonales' : 'Spirale horaire'}`,
        explanation:
          'Inscrivez le message en lignes dans la matrice puis suivez la route géométrique pour chiffrer ou déchiffrer.',
        valueClass: cipherFontClass,
        notes: [`Largeur fixe de ${cols} colonnes ; caractère de remplissage X si incomplet.`],
      });
    }

    case 'spiral_cipher': {
      const sm = options.spiralMode ?? 'inward';
      return finalize({
        moduleId: 'spiral_cipher',
        title: 'Spirale (Escargot)',
        subtitle: sm === 'outward' ? 'Lecture en spirale sortante (centre → bord)' : 'Lecture en spirale entrante (bord → centre)',
        explanation:
          'Placez le texte dans le plus petit carré possible et suivez la spirale horaire entrante ou sortante.',
        valueClass: cipherFontClass,
        notes: ['Calcul de côté N = ⌈√longueur⌉, remplissage de gauche à droite ligne par ligne.'],
      });
    }

    case 'digraph_cipher': {
      const key = (options.key || 'RAID SCOUT').toUpperCase();
      return finalize({
        moduleId: 'digraph_cipher',
        title: `Quatre carrés / Digraph (${key})`,
        subtitle: '4 grilles 5×5 (I = J) · coins opposés du rectangle par paire de lettres',
        explanation:
          'Les 2 grilles claires (haut-gauche et bas-droite) et 2 grilles à clés forment des rectangles pour chiffrer chaque digramme.',
        valueClass: cipherFontClass,
        notes: [`Mots-clés actifs : ${key}.`],
      });
    }

    case 'trifid': {
      const key = (options.key || 'SCOUT').toUpperCase();
      const period = options.period ?? 5;
      return finalize({
        moduleId: 'trifid',
        title: `Trifide (clé ${key}, période ${period})`,
        subtitle: 'Cube 3×3×3 (26 lettres + « + ») avec fractionnement en 3 coordonnées',
        explanation:
          `Notez tranche-ligne-colonne de chaque lettre, regroupez par blocs de ${period} puis relisez par triplets horizontaux.`,
        valueClass: cipherFontClass,
        notes: [`Période de regroupement : ${period} caractères.`],
      });
    }

    case 'keyboard_code': {
      const layout = options.keyboardLayout ?? 'azerty';
      const off = options.offset ?? 1;
      return finalize({
        moduleId: 'keyboard_code',
        title: `Clavier (${layout.toUpperCase()}, décalage ${off >= 0 ? `+${off}` : off})`,
        subtitle: `Décalage cyclique sur rangées ${layout.toUpperCase()}`,
        explanation:
          'Chaque lettre ou chiffre est décalé sur sa rangée horizontale du clavier.',
        valueClass: cipherFontClass,
        pairs: ALPHABET.map((ch) => ({
          key: ch,
          value: encodeWithModule('keyboard_code', ch, { keyboardLayout: layout, offset: off }),
          valueClass: cipherFontClass,
        })),
      });
    }

    case 'combination_cipher': {
      const pipeline = options.pipeline || 'cesar:+3 | atbash';
      return finalize({
        moduleId: 'combination_cipher',
        title: 'Sur-chiffrement combiné',
        subtitle: `Chaînage actif : ${pipeline}`,
        explanation:
          'Appliquez chaque étape dans l’ordre pour chiffrer ; pour décoder, inversez chaque opération de la dernière à la première.',
        valueClass: cipherFontClass,
        notes: [`Pipeline configuré : ${pipeline}`],
      });
    }

    case 'beale_cipher': {
      const activeBookText = (annexeConfig.bookText ?? options.bookText) || DEFAULT_BEALE_TEXT;
      const displayWords = extractBealeDisplayWords(activeBookText);
      const shownWords =
        helpLevel === 'half' ? displayWords.slice(0, Math.ceil(displayWords.length / 2)) : displayWords;
      return finalize({
        moduleId: 'beale_cipher',
        title: 'Beale',
        subtitle: 'Chaque nombre désigne le rang du mot dont l’initiale est la lettre voulue',
        explanation:
          'Numérotez les mots du texte de référence à partir de 1 et relevez la première lettre du mot pointé.',
        valueClass: cipherFontClass,
        bookText: activeBookText,
        pairs: shownWords.map((word, idx) => ({
          key: String(idx + 1),
          value: word,
          valueClass: 'font-ui-clean',
        })),
      });
    }

    case 'book_cipher':
      return finalize({
        moduleId: 'book_cipher',
        title: 'Ottendorf (Livre)',
        subtitle: 'Format Ligne:Mot:Lettre (indexation à partir de 1)',
        explanation:
          'Ouvrez le passage de référence, comptez la ligne, le mot dans la ligne puis la lettre dans le mot.',
        valueClass: cipherFontClass,
        notes: ['Exemple 1:2:4 = 1re ligne, 2e mot, 4e lettre.'],
      });

    case 'null_cipher': {
      const pos = Math.max(1, Math.min(4, Math.round(options.offset ?? 1)));
      return finalize({
        moduleId: 'null_cipher',
        title: `Acrostiche nul (position ${pos})`,
        subtitle: `Extraire la ${pos}${pos === 1 ? 're' : 'e'} lettre de chaque mot`,
        explanation:
          'Ignorez toutes les autres lettres du texte porteur et ne conservez que le caractère à la position clé.',
        valueClass: cipherFontClass,
        notes: [`Position active : ${pos} dans chaque mot successif.`],
      });
    }

    case 'one_time_pad': {
      const key = (options.key || 'SCOUTRAIDERECLAIREUR').toUpperCase();
      return finalize({
        moduleId: 'one_time_pad',
        title: 'Masque jetable (Vernam mod 26)',
        subtitle: 'Addition modulo 26 caractère par caractère (A=0 … Z=25)',
        explanation:
          'Additionnez (C = (P + K) mod 26) pour chiffrer et soustrayez (P = (C − K + 26) mod 26) pour décoder.',
        valueClass: cipherFontClass,
        notes: [`Début de clé configurée : ${key.slice(0, 16)}${key.length > 16 ? '…' : ''}`],
      });
    }

    case 'polygraphia': {
      const cols = Math.max(1, Math.min(3, Math.round(options.period ?? 3)));
      return finalize({
        moduleId: 'polygraphia',
        title: `Polygraphia de Trithème (Ave Maria · ${cols} col.)`,
        subtitle: 'Chaque mot latin correspond à une lettre de A à Z',
        explanation:
          'Retrouvez chaque mot latin dans la table ci-dessous pour reconstituer lettre après lettre le message.',
        valueClass: cipherFontClass,
        pairs: ALPHABET.map((ch) => ({
          key: ch,
          value: (getPolygraphiaColumns()[ch] || [ch, ch, ch]).slice(0, cols).join(' / '),
          valueClass: cipherFontClass,
        })),
      });
    }

    case 'western_university_code': {
      const off = ((Math.round(options.offset ?? 0) % 10) + 10) % 10;
      return finalize({
        moduleId: 'western_university_code',
        title: `Western University (décalage +${off})`,
        subtitle: 'Cotes décimales à 3 chiffres façon classement Dewey',
        explanation: 'Remplacez chaque cote de 3 chiffres par sa lettre correspondante selon la table.',
        valueClass: cipherFontClass,
        pairs: ALPHABET.map((ch) => ({
          key: ch,
          value: encodeWithModule('western_university_code', ch, { offset: off }),
          valueClass: cipherFontClass,
        })),
      });
    }

    case 'huttese':
      return finalize({
        moduleId: 'huttese',
        title: 'Huttese (Lexique de Tatooine)',
        subtitle: 'Vocabulaire Star Wars + translittération phonétique réversible',
        explanation:
          'Consultez les mots courants du lexique ci-dessous ou inversez la substitution lettre par lettre.',
        valueClass: cipherFontClass,
        pairs: Object.entries(getHutteseLexicon())
          .slice(0, 20)
          .map(([fr, hut]) => ({
            key: fr,
            value: hut,
            valueClass: cipherFontClass,
          })),
      });

    case 'plus_codes':
      return finalize({
        moduleId: 'plus_codes',
        title: 'Plus Codes (Open Location Code)',
        subtitle: 'Alphabet de 20 caractères sans voyelles (23456789CFGHJMPQRVWX)',
        explanation:
          'Code géographique universel dérivé de latitude/longitude WGS84 (précision 10 ≈ 14 m, 11 ≈ 3 m).',
        valueClass: cipherFontClass,
        notes: ['Exemple : 48.8566, 2.3522 → 8FW4V75V+8Q (séparateur + après 8 caractères).'],
      });

    case 'grille_mgrs_utm':
      return finalize({
        moduleId: 'grille_mgrs_utm',
        title: 'Grille MGRS / UTM (WGS84)',
        subtitle: `Format actif : ${(options.utmFormat ?? 'mgrs').toUpperCase()} · Précision ${options.precision ?? '5'} chiffres`,
        explanation:
          'Quadrillage métrique conforme utilisé sur les cartes IGN Série Bleue TOP25 (Est, Nord en mètres dans le fuseau UTM).',
        valueClass: cipherFontClass,
        notes: ['Précision : 5 chiffres = 1 m · 4 chiffres = 10 m · 3 chiffres = 100 m.'],
      });

    case 'navigation_estime':
      return finalize({
        moduleId: 'navigation_estime',
        title: 'Navigation à l’estime (Double-pas)',
        subtitle: `Étalon : ${options.paceLengthCm ?? 145} cm / double-pas · Vitesse ${options.walkSpeedKmh ?? 4} km/h`,
        explanation:
          'Comptez vos doubles-pas à la boussole sur chaque tronçon pour contrôler la distance parcourue sans carte détaillée.',
        valueClass: cipherFontClass,
        notes: [`100 m ≈ ${Math.round(10000 / (options.paceLengthCm ?? 145))} doubles-pas.`],
      });

    case 'itineraire_chronometre':
      return finalize({
        moduleId: 'itineraire_chronometre',
        title: 'Itinéraire chronométré (Règle de Naismith)',
        subtitle: `Départ ${options.startTime || '08:30'} · Vitesse ${options.walkSpeedKmh ?? 4} km/h (+1 min / 10 m D+)`,
        explanation:
          'Temps d’étape = temps horizontal (Distance / Vitesse) + pénalité de montée (1 minute pour 10 m de dénivelé positif).',
        valueClass: cipherFontClass,
      });

    case 'methode_point_reference':
      return finalize({
        moduleId: 'methode_point_reference',
        title: 'Méthode du point de référence',
        subtitle: `Amer origine : ${options.refPoint || '48.8566, 2.3522'}`,
        explanation:
          'Additionnez les décalages métriques (+Nord/-Sud et +Est/-Ouest) à partir des coordonnées du point de référence secret.',
        valueClass: cipherFontClass,
      });

    case 'trace_gisement_xy':
      return finalize({
        moduleId: 'trace_gisement_xy',
        title: 'Tracé par gisement & ΔX / ΔY',
        subtitle: 'ΔX (Est) = Distance × sin(Azimut) · ΔY (Nord) = Distance × cos(Azimut)',
        explanation:
          'Permet de reporter directement chaque étape sur papier quadrillé ou de calculer le vecteur vol d’oiseau.',
        valueClass: cipherFontClass,
        pairs: [
          { key: '0° (N)', value: 'ΔX=0, ΔY=+d', valueClass: cipherFontClass },
          { key: '90° (E)', value: 'ΔX=+d, ΔY=0', valueClass: cipherFontClass },
          { key: '180° (S)', value: 'ΔX=0, ΔY=−d', valueClass: cipherFontClass },
          { key: '270° (O)', value: 'ΔX=−d, ΔY=0', valueClass: cipherFontClass },
        ],
      });

    case 'balisage_reflexe_nocturne':
      return finalize({
        moduleId: 'balisage_reflexe_nocturne',
        title: 'Balisage réflexe nocturne',
        subtitle: '4 couleurs (BLANC / ROUGE / VERT / ORANGE) × 1 à 9 pastilles',
        explanation:
          'Comptez le nombre de pastilles et repérez la couleur du balisage éclairé à la lampe.',
        valueClass: cipherFontClass,
        pairs: [
          { key: 'BLANC (1–9)', value: 'A B C D E F G H I', valueClass: cipherFontClass },
          { key: 'ROUGE (1–9)', value: 'J K L M N O P Q R', valueClass: cipherFontClass },
          { key: 'VERT (1–9)', value: 'S T U V W X Y Z 0', valueClass: cipherFontClass },
          { key: 'ORANGE (1–9)', value: '1 2 3 4 5 6 7 8 9', valueClass: cipherFontClass },
        ],
      });

    case 'tableau_azimuts_distances':
      return finalize({
        moduleId: 'tableau_azimuts_distances',
        title: 'Tableau d’azimuts & distances',
        subtitle: 'Colonnes normalisées : N° étape | Azimut° | Distance | Cumul | Repère',
        explanation:
          'Suivez chaque étape dans l’ordre et vérifiez la distance totale cumulée à chaque point de repère.',
        valueClass: cipherFontClass,
      });

    default: {
      if (isAnnexeDisabledForModule(moduleId)) return null;
      const manifest = getDiscoveredManifest(moduleId);
      const mod = getDiscoveredModule(moduleId);
      const info = MODULE_INFO_MAP[moduleId];
      if (!manifest && !info) return null;

      if (typeof mod?.default?.getAnnexeData === 'function') {
        const customDef = mod.default.getAnnexeData({ ...options, helpLevel });
        if (customDef) {
          return finalize({
            ...customDef,
            moduleId: moduleId as ImplementedModuleId,
          });
        }
      }

      const title = String(manifest?.label || manifest?.name || info?.label || moduleId);
      const subtitle = String(
        manifest?.shortDesc || manifest?.description || info?.shortDesc || 'Table de correspondance du module',
      );
      const explanation =
        typeof manifest?.pedagogy?.rules_explanation === 'string'
          ? manifest.pedagogy.rules_explanation
          : undefined;
      const fontCls =
        resolvePluginFontClass(moduleId, options) || info?.fontClass || cipherFontClass;

      const customSamples: string[] | null = Array.isArray(manifest?.annexeSamples)
        ? manifest.annexeSamples.map((s: unknown) => String(s))
        : null;
      const isNumericModule =
        info?.dataCapability === 'numeric' || manifest?.data_capability === 'numeric';
      const primarySamples =
        customSamples && customSamples.length > 0
          ? customSamples
          : isNumericModule
            ? ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '20', '25', '50', '60', '100']
            : ALPHABET;

      const includeDigits = Boolean(manifest?.annexeIncludeDigits) && !isNumericModule;

      const isCartoModule =
        manifest?.family === 'cartography' ||
        manifest?.data_capability === 'map_path' ||
        manifest?.data_capability === 'map_overview' ||
        manifest?.data_capability === 'elevation_profile';

      if (isCartoModule) {
        return finalize({
          moduleId: moduleId as ImplementedModuleId,
          title,
          subtitle,
          explanation,
          valueClass: fontCls,
          ...(manifest?.sampleClear ? { notes: [`Exemple d’entrée : ${String(manifest.sampleClear)}`] } : {}),
        });
      }

      if (
        manifest?.render_type === 'svg' ||
        manifest?.renderType === 'svg' ||
        options.renderMode === 'svg'
      ) {
        const svgOpts = { ...options, showSvgLabels: false };
        const svgItems = primarySamples
          .map((ch) => {
            const svg = renderModuleSvg(moduleId, ch, svgOpts);
            return svg ? { key: ch, svg } : null;
          })
          .filter((item): item is AnnexeSvgTile => item !== null);
        if (svgItems.length > 0) {
          const digitsSvgItems = includeDigits
            ? DIGITS.map((d) => {
                const svg = renderModuleSvg(moduleId, d, svgOpts);
                return svg ? { key: d, svg } : null;
              }).filter((item): item is AnnexeSvgTile => item !== null)
            : undefined;
          return finalize({
            moduleId: moduleId as ImplementedModuleId,
            title,
            subtitle,
            explanation,
            svgItems,
            ...(digitsSvgItems && digitsSvgItems.length > 0 ? { digitsSvgItems } : {}),
            supportsHelpLevel: true,
          });
        }
      }

      const digitsPairs = includeDigits
        ? DIGITS.map((d) => ({
            key: d,
            value: encodeWithModule(moduleId as ImplementedModuleId, d, options),
            valueClass: fontCls,
          }))
        : undefined;

      return finalize({
        moduleId: moduleId as ImplementedModuleId,
        title,
        subtitle,
        explanation,
        valueClass: fontCls,
        pairs: primarySamples.map((ch) => ({
          key: ch,
          value: encodeWithModule(moduleId as ImplementedModuleId, ch, options),
          valueClass: fontCls,
        })),
        ...(digitsPairs && digitsPairs.length > 0 ? { digitsPairs } : {}),
      });
    }
  }
}
