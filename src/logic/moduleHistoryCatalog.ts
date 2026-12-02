import heroScoutImg from '../assets/images/hero_scout_cryptography_1795997865512.jpg';
import classicalCaesarImg from '../assets/images/cipher_historical_caesar_1795997866120.jpg';
import monasticCistercianImg from '../assets/images/cipher_monastic_cistercian_1795997865965.jpg';
import maritimeSignalsImg from '../assets/images/cipher_maritime_signals_1795997867624.jpg';
import templarEsotericImg from '../assets/images/cipher_templar_esoteric_1795997866691.jpg';
import { getCatalogLinksForModule, type CatalogLink } from '../modules/plannedCatalog';
import {
  MODULE_INFO_MAP,
  getDiscoveredManifest,
  getDiscoveredModuleFolder,
  type ImplementedModuleId,
} from './ModuleEngine';

export const HERO_MARKETPLACE_IMAGE = heroScoutImg;

export type MarketplaceCategoryGroup =
  | 'all'
  | 'substitution'
  | 'symbolic'
  | 'numeric'
  | 'polyalphabetic'
  | 'encoding'
  | 'cartography';

export interface ModuleHistoricalProfile {
  era: string;
  origin: string;
  group: Exclude<MarketplaceCategoryGroup, 'all'>;
  shortHistory: string;
  detailedHistory: string[];
  howItWorks: string;
  previewCaption: string;
  sampleClear: string;
  coverImage: string;
  imageAlt: string;
  extraLinks?: CatalogLink[];
}

const CURATED_MODULE_HISTORY_CATALOG: Record<string, ModuleHistoricalProfile> = {
  morse: {
    era: '1838 · Télégraphie électrique',
    origin: 'Samuel Morse & Alfred Vail',
    group: 'encoding',
    shortHistory:
      'Conçu en 1838 pour transmettre des dépêches par impulsions électriques, le code Morse reste l’alphabet universel de détresse et de signalisation nocturne en scoutisme.',
    detailedHistory: [
      'Développé entre 1836 et 1844 par Samuel Morse et Alfred Vail pour le télégraphe américain, ce système attribue les séquences les plus courtes aux lettres les plus fréquentes en anglais (E = ·, T = −).',
      'Adopté dès 1865 par l’Union télégraphique internationale puis par la marine (avec le célèbre signal SOS ··· −−− ··· adopté en 1906), il devient un pilier du brevet d’éclaireur : sifflet, lampe torche, miroir héliographe ou fanion.',
    ],
    howItWorks:
      'Chaque lettre et chiffre est traduit en combinaisons de signaux courts (ti / ·) et longs (taah / −). Un séparateur / marque les espaces entre les mots.',
    previewCaption: 'Alphabet Morse international · Points, traits et repères sonores de la table annexe.',
    sampleClear: 'CAP NORD',
    coverImage: maritimeSignalsImg,
    imageAlt: 'Télégraphe maritime en laiton et cartes de navigation',
    extraLinks: [
      { label: 'Wikipédia · Code Morse', url: 'https://fr.wikipedia.org/wiki/Code_Morse_international' },
      { label: 'dCode · Décodeur Morse', url: 'https://www.dcode.fr/code-morse' },
    ],
  },
  vigenere: {
    era: '1553 · Renaissance européenne',
    origin: 'Giovan Battista Bellaso & Blaise de Vigenère',
    group: 'polyalphabetic',
    shortHistory:
      'Surnommé « le chiffre indéchiffrable » pendant près de trois siècles, ce chiffrement polyalphabétique combine un mot-clé secret avec la grille de 26 alphabets décalés.',
    detailedHistory: [
      'Bien que Blaise de Vigenère en ait publié la version améliorée en 1586 dans son Traicté des chiffres, le principe de la clé répétée fut d’abord décrit en 1553 par l’Italien Giovan Battista Bellaso.',
      'Il résista à l’analyse fréquentielle classique jusqu’aux travaux de Charles Babbage et Friedrich Kasiski au XIXe siècle. En camp scout, il s’utilise avec un mot-clé d’équipe (ex. MOUSTACHE) inscrit dans le carnet.',
    ],
    howItWorks:
      'Chaque lettre du message clair est décalée d’un rang égal à la position de la lettre correspondante du mot-clé répété, via le tableau carré 26×26 de Vigenère.',
    previewCaption: 'Table croisée 26×26 · Lignes de clé et colonnes d’alphabet clair en annexe.',
    sampleClear: 'TROUVER LA SOURCE',
    coverImage: heroScoutImg,
    imageAlt: 'Disque de chiffrement en laiton et carnet cuir sur table de travail',
    extraLinks: [
      { label: 'Wikipédia · Chiffre de Vigenère', url: 'https://fr.wikipedia.org/wiki/Chiffre_de_Vigen%C3%A8re' },
      { label: 'dCode · Outil Vigenère', url: 'https://www.dcode.fr/chiffre-vigenere' },
    ],
  },
  polybe: {
    era: 'IIe siècle av. J.-C. · Grèce hellénistique',
    origin: 'Historien grec Polybe',
    group: 'polyalphabetic',
    shortHistory:
      'Imaginé par l’historien grec Polybe pour transmettre des messages à longue distance par torches enflammées sur les collines, ce carré transforme chaque caractère en coordonnées.',
    detailedHistory: [
      'Dans ses Histoires (livre X), Polybe décrit comment deux équipes munies de cinq torches chacune pouvaient épeler n’importe quel message de nuit en indiquant ligne et colonne d’une tablette.',
      'La variante moderne étendue 6×6 permet d’inclure simultanément les 26 lettres et les 10 chiffres (0–9), très utile pour chiffrer des azimuts et des horaires dans un roadbook.',
    ],
    howItWorks:
      'Chaque lettre ou chiffre est remplacé par sa paire de coordonnées (ligne, colonne) dans une grille 5×5 (I=J) ou 6×6 complète.',
    previewCaption: 'Carré de coordonnées 6×6 (A–Z, 0–9) · Lecture ligne puis colonne.',
    sampleClear: 'COL 1420',
    coverImage: classicalCaesarImg,
    imageAlt: 'Tablette gravée antique, stylet en bronze et parchemin scellé',
    extraLinks: [
      { label: 'Wikipédia · Carré de Polybe', url: 'https://fr.wikipedia.org/wiki/Carr%C3%A9_de_Polybe' },
      { label: 'dCode · Carré de Polybe', url: 'https://www.dcode.fr/carre-polybe' },
    ],
  },
  avocat: {
    era: 'Tradition scoute · XXe siècle',
    origin: 'Scouts de France · Variant César (+10)',
    group: 'substitution',
    shortHistory:
      'Grand classique des jeux de piste scouts francophones, le nom « Avocat » vient de l’équivalence mnémotechnique A vaut K (A = K, soit un décalage de +10).',
    detailedHistory: [
      'Dans la pédagogie du chiffrement scout, les noms de code portent leur propre clé : « A-vaut-K » signifie immédiatement que A devient K (10e rang après A), permettant de reconstruire l’alphabet de tête sans matériel.',
      'Simple à expliquer aux louveteaux comme aux éclaireurs de seconde classe, il peut être combiné dans ScoutRaider avec un chiffrement numérique complémentaire pour les chiffres.',
    ],
    howItWorks:
      'Toutes les lettres de A à Z sont décalées de +10 positions modulo 26 (A→K, B→L, …, Z→J). Le décalage reste personnalisable.',
    previewCaption: 'Table de substitution monoalphabétique A→K (+10) prête à l’emploi.',
    sampleClear: 'FEU DE CAMP',
    coverImage: classicalCaesarImg,
    imageAlt: 'Cylindre de bois et sceau de cire rouge sur ardoise',
    extraLinks: [
      { label: 'Wikipédia · Chiffrement par décalage', url: 'https://fr.wikipedia.org/wiki/Chiffrement_par_d%C3%A9calage' },
      { label: 'dCode · Chiffre de César', url: 'https://www.dcode.fr/chiffre-cesar' },
    ],
  },
  cassis: {
    era: 'Tradition scoute · XXe siècle',
    origin: 'Scoutisme francophone · Variant César (+21)',
    group: 'substitution',
    shortHistory:
      'Pendant du code Avocat, « Cassis » cache son décalage dans sa prononciation : « K = 6 » (le K prend la place du F, sixième lettre de l’alphabet, soit +21).',
    detailedHistory: [
      'Tout comme « Avocat » (A=K) ou « Hélène » (L=N), le code Cassis fait partie du répertoire mnémotechnique des troupes scoutes françaises pour retenir des permutations circulaires sans table imprimée.',
      'Le décalage +21 équivaut à reculer chaque lettre de 5 rangs (-5 mod 26), rendant le déchiffrement mental particulièrement rapide sur le terrain.',
    ],
    howItWorks:
      'Chaque lettre avance de +21 positions dans l’alphabet (F→A, K→F, soit K en 6e position chiffrée).',
    previewCaption: 'Correspondance circulaire K=6 (+21 / -5) · Table claire ↔ chiffrée.',
    sampleClear: 'RAIDER SUR CRETE',
    coverImage: classicalCaesarImg,
    imageAlt: 'Parchemin ancien scellé à la cire et tablette antique',
    extraLinks: [
      { label: 'Wikipédia · Chiffrement par décalage', url: 'https://fr.wikipedia.org/wiki/Chiffrement_par_d%C3%A9calage' },
      { label: 'dCode · Chiffre de César', url: 'https://www.dcode.fr/chiffre-cesar' },
    ],
  },
  cesar_rot13: {
    era: 'Ier siècle av. J.-C. · Guerre des Gaules',
    origin: 'Jules César (et Usenet 1980 pour ROT13)',
    group: 'substitution',
    shortHistory:
      'Utilisé par Jules César dans sa correspondance militaire décrite par Suétone (+3), et popularisé à l’ère informatique sous la forme symétrique ROT13 (+13).',
    detailedHistory: [
      'Suétone rapporte dans La Vie des douze Césars que Jules César décalait chaque lettre de 3 rangs vers la droite lorsqu’il écrivait à ses généraux en campagne.',
      'Dans le cas particulier du décalage +13 (ROT13) sur un alphabet de 26 lettres, l’opération devient involutive : chiffrer deux fois redonne exactement le texte d’origine.',
    ],
    howItWorks:
      'Décalage circulaire configurable de 1 à 25 rangs sur l’alphabet latin A–Z (par défaut +13 pour ROT13).',
    previewCaption: 'Roue ou table de décalage alphabétique · Symétrie ROT13 (+13).',
    sampleClear: 'ALEA JACTA EST',
    coverImage: classicalCaesarImg,
    imageAlt: 'Bâton de scytale romain, parchemin enroulé et sceau SPQR',
    extraLinks: [
      { label: 'Wikipédia · Chiffre de César', url: 'https://fr.wikipedia.org/wiki/Chiffrement_par_d%C3%A9calage' },
      { label: 'dCode · ROT13', url: 'https://www.dcode.fr/rot-13' },
    ],
  },
  atbash: {
    era: 'VIe siècle av. J.-C. · Proche-Orient antique',
    origin: 'Tradition hébraïque (Livre de Jérémie)',
    group: 'substitution',
    shortHistory:
      'L’un des plus anciens chiffrements connus de l’histoire : l’alphabet est simplement renversé en miroir, la première lettre échangeant sa place avec la dernière.',
    detailedHistory: [
      'Le nom Atbash vient des paires initiales de l’alphabet hébreu : Aleph↔Tav, Bet↔Shin. On en retrouve des occurrences célèbres dans le Livre de Jérémie (XXV, 26 et LI, 41) où Babylone (Babel) est écrite Sheshach.',
      'Entièrement involutif, l’Atbash sert autant à chiffrer qu’à déchiffrer sans jamais changer de règle.',
    ],
    howItWorks:
      'Miroir alphabétique strict : A↔Z, B↔Y, C↔X, …, M↔N. Appliquer le code une seconde fois restitue le message clair.',
    previewCaption: 'Miroir complet A↔Z · Table d’inversion directe pour déchiffrage rapide.',
    sampleClear: 'SENTIER CACHE',
    coverImage: classicalCaesarImg,
    imageAlt: 'Tablette gravée antique et parchemin roulé',
    extraLinks: [
      { label: 'Wikipédia · Atbash', url: 'https://fr.wikipedia.org/wiki/Atbash' },
      { label: 'dCode · Atbash', url: 'https://www.dcode.fr/chiffre-atbash' },
    ],
  },
  affine: {
    era: 'Cryptographie mathématique classique',
    origin: 'Arithmétique modulaire (a·x + b mod 26)',
    group: 'substitution',
    shortHistory:
      'Généralisation arithmétique du chiffre de César et d’Atbash combinant une multiplication par un facteur premier avec 26 et un décalage additif.',
    detailedHistory: [
      'Le chiffre affine illustre l’arithmétique modulaire appliquée au secret : la fonction E(x) = (a·x + b) mod 26 n’est réversible que lorsque pgcd(a, 26) = 1 (12 valeurs autorisées pour a).',
      'Lorsque a = 1, on retrouve le chiffre de César ; lorsque a = 25 et b = 25, on retrouve exactement le code Atbash.',
    ],
    howItWorks:
      'Chaque lettre (A=0..Z=25) est transformée par E(x) = (a·x + b) mod 26 ; le déchiffrement utilise l’inverse modulaire de a.',
    previewCaption: 'Table de correspondance calculée selon les paramètres (a, b) mod 26.',
    sampleClear: 'AZIMUT VRAI',
    coverImage: heroScoutImg,
    imageAlt: 'Cadran de chiffrement en laiton et boussole d’orientation',
    extraLinks: [
      { label: 'Wikipédia · Chiffre affine', url: 'https://fr.wikipedia.org/wiki/Chiffre_affine' },
      { label: 'dCode · Chiffre affine', url: 'https://www.dcode.fr/chiffre-affine' },
    ],
  },
  playfair: {
    era: '1854 · Époque victorienne',
    origin: 'Charles Wheatstone & Lord Playfair',
    group: 'polyalphabetic',
    shortHistory:
      'Inventé par le physicien Charles Wheatstone et popularisé par son ami le baron Lyon Playfair, ce premier chiffre par paires de lettres fut employé par l’armée britannique.',
    detailedHistory: [
      'Présenté en 1854, le chiffre de Playfair fut d’abord jugé trop complexe par le Foreign Office, avant d’être largement adopté pendant la guerre des Boers et les deux guerres mondiales pour les communications tactiques.',
      'En chiffrant les lettres par digrammes sur une grille 5×5 construite avec un mot-clé, il neutralise l’analyse fréquentielle lettre par lettre.',
    ],
    howItWorks:
      'Le message est découpé en paires de lettres. Selon leur position dans la grille 5×5 (même ligne, même colonne ou rectangle), chaque paire est permutée.',
    previewCaption: 'Grille 5×5 à mot-clé et règles de déplacement rectangle / ligne / colonne.',
    sampleClear: 'RENDEZ VOUS AU PONT',
    coverImage: heroScoutImg,
    imageAlt: 'Carnet de terrain, plume en laiton et carte topographique',
    extraLinks: [
      { label: 'Wikipédia · Chiffre de Playfair', url: 'https://fr.wikipedia.org/wiki/Chiffre_de_Playfair' },
      { label: 'dCode · Chiffre de Playfair', url: 'https://www.dcode.fr/chiffre-playfair' },
    ],
  },
  bacon: {
    era: '1605 · Angleterre élisabéthaine',
    origin: 'Sir Francis Bacon',
    group: 'encoding',
    shortHistory:
      'Décrit par le philosophe et chancelier Francis Bacon en 1605 comme procédé de stéganographie binaire : chaque lettre devient une séquence de 5 symboles A et B.',
    detailedHistory: [
      'Dans De Augmentis Scientiarum, Francis Bacon propose un code bilitère à 5 bits avant même l’invention de l’informatique : en faisant varier discrètement deux polices ou deux écritures (A/B) dans un texte banal, un message secret y reste dissimulé.',
      'Dans un jeu scout, les séquences de 5 lettres A/B peuvent aussi se représenter par deux couleurs de perles, deux types de nœuds ou deux gestes.',
    ],
    howItWorks:
      'Chaque lettre (0 à 25) est convertie sur 5 positions binaires où 0 vaut « a » et 1 vaut « b » (ex. A = aaaaa, B = aaaab).',
    previewCaption: 'Alphabet bilitère 5 bits (a / b) · Table de conversion complète A–Z.',
    sampleClear: 'OMBRE DU CHENE',
    coverImage: monasticCistercianImg,
    imageAlt: 'Table de scriptorium, encrier et feuille de vélin calligraphiée',
    extraLinks: [
      { label: 'Wikipédia · Code bilitère de Bacon', url: 'https://fr.wikipedia.org/wiki/Chiffre_de_Bacon' },
      { label: 'dCode · Chiffre de Bacon', url: 'https://www.dcode.fr/chiffre-bacon' },
    ],
  },
  scytale: {
    era: 'Ve siècle av. J.-C. · Sparte antique',
    origin: 'Éphores de Sparte (Plutarque)',
    group: 'polyalphabetic',
    shortHistory:
      'Plus ancien dispositif de chiffrement militaire connu en Occident : une lanière de cuir ou de parchemin enroulée en spirale autour d’un bâton de bois calibré.',
    detailedHistory: [
      'Plutarque raconte dans la Vie de Lysandre comment les généraux spartiates recevaient des messages inscrits dans la longueur d’une bande de cuir enroulée autour de leur scytale.',
      'Une fois déroulée, la bande n’offrait qu’une suite incompréhensible de lettres : seul un destinataire possédant un bâton d’exactement même circonférence (nombre de faces) pouvait la relire.',
    ],
    howItWorks:
      'Transposition matricielle par colonnes : le texte est écrit en lignes selon le nombre de faces du bâton, puis lu verticalement colonne par colonne.',
    previewCaption: 'Schéma d’enroulement en colonnes (N faces) · Transposition spartiates.',
    sampleClear: 'ATTENDRE AUBE',
    coverImage: classicalCaesarImg,
    imageAlt: 'Bâton de bois cylindrique entouré d’une bande de parchemin scellée',
    extraLinks: [
      { label: 'Wikipédia · Scytale', url: 'https://fr.wikipedia.org/wiki/Scytale' },
      { label: 'dCode · Scytale', url: 'https://www.dcode.fr/chiffre-scytale' },
    ],
  },
  rail_fence: {
    era: 'XIXe siècle · Guerre de Sécession',
    origin: 'Transposition en zigzag (Rail Fence)',
    group: 'polyalphabetic',
    shortHistory:
      'Transposition géométrique surnommée « barrière de chemin de fer » : les lettres sont écrites en diagonales montantes et descendantes sur plusieurs rails parallèles.',
    detailedHistory: [
      'Très prisé pendant la guerre civile américaine pour sa facilité d’exécution sur un simple carnet quadrillé, le Rail Fence ne modifie aucune lettre mais brise l’ordre linéaire du texte.',
      'Il suffit de connaître le nombre de rails (lignes horizontales) pour reconstituer l’onde en dents de scie et relire le message d’origine.',
    ],
    howItWorks:
      'Les lettres suivent une trajectoire en zigzag sur N rails puis sont regroupées ligne par ligne de haut en bas.',
    previewCaption: 'Diagramme en zigzag sur rails horizontaux · Clé = nombre de rails.',
    sampleClear: 'PONT DE PIERRE',
    coverImage: heroScoutImg,
    imageAlt: 'Carte topographique, stylo et carnet de patrouille',
    extraLinks: [
      { label: 'Wikipédia · Chiffrement par transposition', url: 'https://fr.wikipedia.org/wiki/Chiffrement_par_transposition' },
      { label: 'dCode · Rail Fence', url: 'https://www.dcode.fr/chiffre-rail-fence' },
    ],
  },
  bifide: {
    era: '1901 · Cryptographie moderne',
    origin: 'Félix Delastelle',
    group: 'polyalphabetic',
    shortHistory:
      'Chef-d’œuvre du cryptologue français Félix Delastelle combinant la substitution sur carré de Polybe avec un fractionnement horizontal par période.',
    detailedHistory: [
      'Publié par Félix Delastelle dans le Traité élémentaire de cryptographie en 1902, le chiffre bifide sépare les coordonnées ligne/colonne de chaque lettre avant de les recombiner par paires décalées.',
      'Ce fractionnement permet à une même lettre claire de produire des symboles chiffrés totalement différents selon ses voisines, sans recourir à une machine mécanique.',
    ],
    howItWorks:
      'Chaque lettre donne deux coordonnées (L, C) dans un carré 5×5 ; les lignes et colonnes sont alignées par blocs de période P puis relues deux par deux.',
    previewCaption: 'Grille 5×5 et séparation fractionnée Lignes / Colonnes.',
    sampleClear: 'MISSION REUSSIE',
    coverImage: heroScoutImg,
    imageAlt: 'Disque de cryptographie et carnet de notes sur bois sombre',
    extraLinks: [
      { label: 'Wikipédia · Chiffre bifide', url: 'https://fr.wikipedia.org/wiki/Chiffre_bifide' },
      { label: 'dCode · Chiffre de Delastelle', url: 'https://www.dcode.fr/chiffre-delastelle' },
    ],
  },
  adfgvx: {
    era: '1918 · Première Guerre mondiale',
    origin: 'Fritz Nebel (Armée allemande)',
    group: 'polyalphabetic',
    shortHistory:
      'Redoutable chiffrement de campagne utilisé par l’armée allemande en 1918, brisé par le lieutenant français Georges Painvin lors de l’offensive du Printemps.',
    detailedHistory: [
      'Les six lettres A, D, F, G, V, X furent choisies à dessein parce que leurs signaux Morse sont très distincts les uns des autres, limitant les erreurs de transmission radio sur le front.',
      'En mai 1918, le déchiffrement d’un télégramme ADFGVX par Georges Painvin permit à l’état-major allié d’anticiper l’attaque allemande sur Compiègne.',
    ],
    howItWorks:
      'Substitution alphanumérique sur grille 6×6 étiquetée A-D-F-G-V-X, suivie d’une transposition en colonnes ordonnée alphabétiquement par un mot-clé.',
    previewCaption: 'Matrice 6×6 (A D F G V X) et transposition colonnaire par mot-clé.',
    sampleClear: 'SECTOR 42 NORD',
    coverImage: maritimeSignalsImg,
    imageAlt: 'Instruments de transmission et cartes d’état-major',
    extraLinks: [
      { label: 'Wikipédia · Chiffre ADFGVX', url: 'https://fr.wikipedia.org/wiki/Chiffre_ADFGVX' },
      { label: 'dCode · Chiffre ADFGVX', url: 'https://www.dcode.fr/chiffre-adfgvx' },
    ],
  },
  tap_code: {
    era: '1965 · Communication silencieuse',
    origin: 'Prisonniers de guerre (dérivé de Polybe)',
    group: 'encoding',
    shortHistory:
      'Appelé aussi « Knock Code », il permet de communiquer à travers les murs ou tuyaux par de simples séries de coups frappés sur le carré 5×5.',
    detailedHistory: [
      'Historiquement attesté dans les prisons tsaristes russes dès le XIXe siècle puis rendu célèbre par les aviateurs captifs pendant la guerre du Viêt Nam en 1965, le Tap Code ne requiert ni papier ni voix.',
      'Dans cette grille 5×5, les lettres C et K sont fusionnées pour faire tenir l’alphabet en 25 cases. Chaque lettre est frappée en deux rafales : ligne, pause, colonne.',
    ],
    howItWorks:
      'Chaque lettre devient deux séries de points ou deux chiffres (ligne 1–5, colonne 1–5) séparés par une pause.',
    previewCaption: 'Grille 5×5 (C=K) traduite en rafales de coups (· ·) ou coordonnées.',
    sampleClear: 'TOUT VA BIEN',
    coverImage: monasticCistercianImg,
    imageAlt: 'Pierre gravée et table de bois ancienne éclairée à la bougie',
    extraLinks: [
      { label: 'Boxentriq · Tap Code', url: 'https://www.boxentriq.com/code-breaking/tap-code' },
      { label: 'dCode · Tap Code', url: 'https://www.dcode.fr/tap-code-cipher' },
    ],
  },
  a1z26: {
    era: 'Classique universel · Enseignement',
    origin: 'Correspondance ordinale alphabétique',
    group: 'substitution',
    shortHistory:
      'Le codage le plus direct entre lettres et nombres : chaque lettre reçoit simplement son rang naturel dans l’alphabet latin de A = 1 jusqu’à Z = 26.',
    detailedHistory: [
      'Première étape incontournable pour initier les jeunes scouts aux substitutions numériques, A1Z26 sert souvent de brique de base à des énigmes plus complexes (couplé au César numérique ou aux chiffres cisterciens).',
      'Cette implémentation conserve les repères entre mots afin d’éviter toute ambiguïté entre « 1-2 » (A B) et « 12 » (L).',
    ],
    howItWorks:
      'Remplace A→1, B→2, …, Z→26 avec tirets entre lettres et barre oblique entre mots.',
    previewCaption: 'Correspondance directe rang 1..26 ↔ lettres A..Z.',
    sampleClear: 'PISTE OUEST',
    coverImage: heroScoutImg,
    imageAlt: 'Disque chiffré gradué et carnet de notes',
    extraLinks: [
      { label: 'dCode · Rang alphabétique A1Z26', url: 'https://www.dcode.fr/code-lettre-chiffre' },
      { label: 'Instructables · Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  code_horloge: {
    era: 'Jeux d’orientation · XXe siècle',
    origin: 'Scoutisme & énigmes horaires',
    group: 'encoding',
    shortHistory:
      'Code ludique qui associe les 26 lettres de l’alphabet aux heures d’un cadran 24h (01h à 24h) complétées par 00h15 et 00h30 pour Y et Z.',
    detailedHistory: [
      'Souvent dissimulé dans des programmes de veillée, faux horaires de train ou relevés de ronde de nuit, le code horloge exploite la familiarité des repères horaires pour masquer un message texte.',
      'Il demande une lecture attentive des quarts d’heure spéciaux (00h15 = Y, 00h30 = Z) ou de la notation 24 heures.',
    ],
    howItWorks:
      'A=01h, B=02h … X=24h, Y=00h15 et Z=00h30. Le déchiffrement inverse reconstitue les mots.',
    previewCaption: 'Correspondance horaire 01h–24h + quarts d’heure Y/Z.',
    sampleClear: 'VEILLEE 21H',
    coverImage: heroScoutImg,
    imageAlt: 'Boussole de laiton à cadran gradué sur carte d’orientation',
    extraLinks: [
      { label: 'Instructables · Best Codes', url: 'https://www.instructables.com/Best-Codes/' },
    ],
  },
  base32_base64: {
    era: '1987–2006 · Standards Internet (RFC 4648)',
    origin: 'IETF · Encodage informatique de transport',
    group: 'encoding',
    shortHistory:
      'Standards fondamentaux de l’informatique moderne permettant de représenter n’importe quelle donnée UTF-8 avec un alphabet ASCII sûr de 32 ou 64 caractères.',
    detailedHistory: [
      'Conçus initialement pour transporter des pièces jointes binaires à travers des protocoles texte comme le courrier électronique (MIME), Base64 et Base32 regroupent les bits par paquets de 6 ou 5 bits.',
      'Base32 (lettres majuscules A–Z et chiffres 2–7) évite toute confusion visuelle entre 0/O et 1/I/l lors d’une recopie à la main sur un carnet de raid.',
    ],
    howItWorks:
      'Convertit les octets UTF-8 en groupes de 6 bits (Base64 avec = de bourrage) ou 5 bits (Base32).',
    previewCaption: 'Encodage binaire vers texte imprimable Base64 / RFC 4648 Base32.',
    sampleClear: 'BALISE 7B',
    coverImage: heroScoutImg,
    imageAlt: 'Outils de précision et carnet d’ingénierie de terrain',
    extraLinks: [
      { label: 'Wikipédia · Base64', url: 'https://fr.wikipedia.org/wiki/Base64' },
      { label: 'dCode · Base64', url: 'https://www.dcode.fr/encodage-base-64' },
    ],
  },
  hexadecimal_ascii: {
    era: '1963 · Standard ASCII & Base 16',
    origin: 'ANSI X3.4 · Informatique des années 1960',
    group: 'encoding',
    shortHistory:
      'Représentation directe de chaque caractère en deux symboles hexadécimaux (0–9, A–F) correspondant à son octet UTF-8 / ASCII.',
    detailedHistory: [
      'Introduit dans les premiers systèmes IBM et normalisé en 1963 avec la table ASCII, l’hexadécimal condense les 8 bits d’un octet en seulement deux caractères lisibles.',
      'Très utilisé dans les chasses au trésor numériques (géocaching, CTF scouts), il transforme n’importe quelle phrase accentuée en blocs de deux chiffres/lettres.',
    ],
    howItWorks:
      'Chaque octet du texte UTF-8 est affiché en base 16 sur deux caractères (ex. A = 41, espace = 20).',
    previewCaption: 'Conversion caractère ↔ octet hexadécimal (base 16).',
    sampleClear: 'SOS 42',
    coverImage: heroScoutImg,
    imageAlt: 'Carnet technique et matériel de codage',
    extraLinks: [
      { label: 'Wikipédia · ASCII', url: 'https://fr.wikipedia.org/wiki/American_Standard_Code_for_Information_Interchange' },
      { label: 'dCode · Code ASCII', url: 'https://www.dcode.fr/code-ascii' },
    ],
  },
  binaire: {
    era: '1679–1937 · Calcul binaire',
    origin: 'Gottfried Wilhelm Leibniz & Claude Shannon',
    group: 'encoding',
    shortHistory:
      'Langage élémentaire à deux états (0 et 1) formalisé par Leibniz au XVIIe siècle et appliqué aux circuits logiques modernes au XXe siècle.',
    detailedHistory: [
      'En 1679, Leibniz découvre la puissance de l’arithmétique dyadique à deux symboles, inspiré notamment par les hexagrammes du Yi Jing. Claude Shannon démontre en 1937 son application directe aux relais électriques.',
      'Chaque lettre ASCII/UTF-8 est traduite en une suite de 8 bits (0 et 1), aisément transposable en galets blancs/noirs ou bâtonnets longs/courts sur le terrain.',
    ],
    howItWorks:
      'Chaque octet du texte encodé en UTF-8 est écrit en base 2 sur 8 chiffres binaires séparés par des espaces.',
    previewCaption: 'Octets 8 bits en séquences de 0 et de 1 · Réversible intégralement.',
    sampleClear: 'NORD',
    coverImage: heroScoutImg,
    imageAlt: 'Disque gradué et instruments sur bureau en noyer',
    extraLinks: [
      { label: 'Wikipédia · Système binaire', url: 'https://fr.wikipedia.org/wiki/Syst%C3%A8me_binaire' },
      { label: 'dCode · Code binaire', url: 'https://www.dcode.fr/code-binaire' },
    ],
  },
  code_telephone_t9: {
    era: '1960–2000 · Téléphonie à touches',
    origin: 'Claviers ITU E.161 / Multi-tap SMS',
    group: 'encoding',
    shortHistory:
      'Héritier des premiers téléphones portables : pour écrire une lettre sur un pavé numérique 2–9, on appuie une à quatre fois sur la touche correspondante.',
    detailedHistory: [
      'Standardisé internationalement pour les claviers téléphoniques (norme E.161), le groupement de 3 ou 4 lettres par touche a donné naissance à l’écriture multi-tap des SMS des années 1990–2000.',
      'En scoutisme, c’est l’un des codes les plus faciles à décoder de mémoire dès qu’on visualise les touches 2 (ABC) à 9 (WXYZ) d’un téléphone.',
    ],
    howItWorks:
      'A=2, B=22, C=222, D=3, …, Z=9999. Les espaces entre mots deviennent 0 ou / selon l’option choisie.',
    previewCaption: 'Pavé numérique 2–9 · Répétition de frappes et séparation des mots.',
    sampleClear: 'SALUT SCOUT',
    coverImage: heroScoutImg,
    imageAlt: 'Carnet de terrain et instruments d’orientation',
    extraLinks: [
      { label: 'Wikipédia · Multi-tap', url: 'https://en.wikipedia.org/wiki/Multi-tap' },
      { label: 'dCode · Clavier téléphone', url: 'https://www.dcode.fr/code-telephone' },
    ],
  },
  cesar_numerique: {
    era: 'Cryptographie numérique · Base 10',
    origin: 'Extension du chiffre de César aux chiffres 0–9',
    group: 'numeric',
    shortHistory:
      'Permet de brouiller des horaires de rendez-vous, des altitudes ou des coordonnées GPS en décalant uniquement les chiffres modulo 10.',
    detailedHistory: [
      'Les chiffrements alphabétiques classiques laissent souvent les nombres intacts. Le César numérique comble cette faille en appliquant une rotation circulaire sur la roue des dix chiffres 0 à 9.',
      'Dans ScoutRaider, il peut également s’accoupler en « complément numérique » à n’importe quel code purement alphabétique (Avocat, Templier, Vigenère…).',
    ],
    howItWorks:
      'Chaque chiffre d est remplacé par (d + décalage) mod 10, en conservant les lettres et la ponctuation intactes.',
    previewCaption: 'Roue des dix chiffres 0–9 décalée modulo 10.',
    sampleClear: '1420 0830',
    coverImage: heroScoutImg,
    imageAlt: 'Cadran chiffré en laiton et carte IGN',
    extraLinks: [
      { label: 'Wikipédia · Chiffrement par décalage', url: 'https://fr.wikipedia.org/wiki/Chiffrement_par_d%C3%A9calage' },
      { label: 'dCode · César numérique', url: 'https://www.dcode.fr/chiffre-cesar' },
    ],
  },
  substitution_mot_cle_10: {
    era: 'Tradition militaire & commerciale',
    origin: 'Code de prix / mot-clé à 10 lettres distinctes',
    group: 'numeric',
    shortHistory:
      'Remplace les chiffres 0 à 9 par les dix lettres uniques d’un mot-clé mémorable (comme CHARLESTON, REPUBLICAN ou MELANCHOLY).',
    detailedHistory: [
      'Historiquement utilisé par les commerçants et les marchands pour inscrire le prix coûtant sur les étiquettes sans que le client puisse le lire, ce code s’est imposé dans les grands jeux scouts pour camoufler coordonnées et horaires.',
      'Le mot « CHARLESTON » possède dix lettres toutes distinctes, permettant d’associer C=0 ou C=1… jusqu’au dixième rang.',
    ],
    howItWorks:
      'Les 10 premières lettres distinctes du mot-clé sont numérotées de 0 à 9 (ou 1 à 0) pour substituer les chiffres.',
    previewCaption: 'Correspondance directe entre les 10 lettres du mot-clé et les chiffres 0–9.',
    sampleClear: '1984 2050',
    coverImage: heroScoutImg,
    imageAlt: 'Carnet cuir ancien et stylo laiton',
    extraLinks: [
      { label: 'Wikipédia · Chiffrement par substitution', url: 'https://fr.wikipedia.org/wiki/Chiffrement_par_substitution' },
      { label: 'dCode · Substitution monoalphabétique', url: 'https://www.dcode.fr/chiffre-substitution-monoalphabetique' },
    ],
  },
  complement_a_9: {
    era: 'Calcul mécanique & comptabilité',
    origin: 'Méthode des compléments (Base 10)',
    group: 'numeric',
    shortHistory:
      'Inversion symétrique des chiffres similaire au miroir Atbash : 0↔9, 1↔8, 2↔7, 3↔6 et 4↔5.',
    detailedHistory: [
      'Héritée des machines à calculer mécaniques (Pascaline, arithmomètres) qui effectuaient les soustractions en additionnant le complément à 9, cette règle fournit un chiffrement numérique involutif instantané.',
      'Sans clé à retenir, elle permet de masquer des numéros de balise ou des heures de rendez-vous en un clin d’œil.',
    ],
    howItWorks:
      'Chaque chiffre d est remplacé par 9 − d. Appliquée deux fois, la transformation restitue les nombres initiaux.',
    previewCaption: 'Paires symétriques 0↔9 · 1↔8 · 2↔7 · 3↔6 · 4↔5.',
    sampleClear: '0830 1450',
    coverImage: classicalCaesarImg,
    imageAlt: 'Ardoise antique et instruments gravés',
    extraLinks: [
      { label: 'Wikipédia · Méthode des compléments', url: 'https://en.wikipedia.org/wiki/Method_of_complements' },
    ],
  },
  systeme_majeur: {
    era: '1648–1844 · Mnémotechnie européenne',
    origin: 'Stanislaus Mink von Wennsshein & Aimé Paris',
    group: 'numeric',
    shortHistory:
      'Art de la mémoire développé au XVIIe siècle et perfectionné en français par Aimé Paris : chaque chiffre (0–9) correspond à une famille phonétique de consonnes.',
    detailedHistory: [
      'L’idée géniale du Système Majeur est de transformer des suites abstraites de chiffres (azimuts, coordonnées, dates) en mots et images concrètes en insérant librement des voyelles entre les consonnes codées.',
      'Par exemple 1420 devient T-R-N-S, mémorisable par « Train Suisse ». L’analyseur phonétique de ScoutRaider reconnaît les digrammes français (ch, ph, gn, qu, c/g doux).',
    ],
    howItWorks:
      '0=S/Z, 1=T/D, 2=N, 3=M, 4=R, 5=L, 6=CH/J/G doux, 7=K/G dur, 8=F/V/PH, 9=P/B. Les voyelles sont neutres.',
    previewCaption: 'Table phonétique des consonnes françaises associées aux chiffres 0–9.',
    sampleClear: '1420 75',
    coverImage: monasticCistercianImg,
    imageAlt: 'Manuscrit de vélin ancien et plume sur bureau de bois',
    extraLinks: [
      { label: 'Wikipédia · Code chiffres-sons', url: 'https://fr.wikipedia.org/wiki/Code_chiffres-sons' },
      { label: 'Wikipédia · Mnemonic major system', url: 'https://en.wikipedia.org/wiki/Mnemonic_major_system' },
    ],
  },
  chiffres_romains: {
    era: 'VIIIe siècle av. J.-C. · Rome antique',
    origin: 'Numération additive/soustractive romaine',
    group: 'numeric',
    shortHistory:
      'Système de numération antique employé pendant plus de deux millénaires sur les monuments, cadrans solaires et frontons avant l’adoption généralisée des chiffres arabes.',
    detailedHistory: [
      'Héritée des encoches de comptage étrusques sur bâton de bois, la notation romaine combine sept lettres-valeurs (I, V, X, L, C, D, M) avec la règle soustractive (IV=4, IX=9, XL=40).',
      'Le décodeur ScoutRaider vérifie la forme canonique afin de ne pas confondre des mots français comme « IL » ou « MIDI » avec des nombres.',
    ],
    howItWorks:
      'Convertit tout entier de 1 à 3999 en symboles I, V, X, L, C, D, M et inversement.',
    previewCaption: 'Tableau des valeurs romaines fondamentales I à M (1 à 3999).',
    sampleClear: '42 1984',
    coverImage: classicalCaesarImg,
    imageAlt: 'Inscription romaine gravée sur pierre et parchemin scellé SPQR',
    extraLinks: [
      { label: 'Wikipédia · Numération romaine', url: 'https://fr.wikipedia.org/wiki/Num%C3%A9ration_romaine' },
      { label: 'dCode · Chiffres romains', url: 'https://www.dcode.fr/chiffres-romains' },
    ],
  },
  templier: {
    era: 'XIIe–XIVe siècles · Ordre du Temple',
    origin: 'Croix pattée des Templiers (reconstitution cryptographique)',
    group: 'symbolic',
    shortHistory:
      'Chiffrement géométrique célèbre associant aux 26 lettres de l’alphabet les quatre bras, diagonales et points d’une croix de Malte / croix pattée templière.',
    detailedHistory: [
      'Bien que la tradition chevaleresque lie ce chiffre aux Templiers, la plupart des variantes modernes s’inspirent directement des figures géométriques de la croix pattée et des chiffres maçonniques.',
      'ScoutRaider génère par défaut de véritables tracés vectoriels SVG d’une extrême netteté (avec option police TemplarsCipherPlus), parfaits pour l’impression de carnets.',
    ],
    howItWorks:
      'Chaque lettre correspond à un chevron (A–D), un triangle (E–H), une pointe de croix (I/J–M) ou le grand X (N), avec un point pour O–Z.',
    previewCaption: 'Construction de la croix de Malte (figures I–VIII) et tracé vectoriel SVG.',
    sampleClear: 'SECRET DU TEMPLE',
    coverImage: templarEsotericImg,
    imageAlt: 'Croix templière sculptée, boussole en laiton et journal de cuir',
    extraLinks: [
      { label: 'dCode · Chiffre des Templiers', url: 'https://www.dcode.fr/chiffre-templiers' },
      { label: 'Instructables · Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
    ],
  },
  sceau_templiers: {
    era: 'Tradition templière & scoutisme',
    origin: 'Sceau des Templiers (variante Pigpen 2×3)',
    group: 'symbolic',
    shortHistory:
      'Variante historique à trois grilles 2×3 (sans marque, cercle ○, triangle △), complétée par la croix S–V et des symboles dédiés pour W–Z.',
    detailedHistory: [
      'Distincte de la croix de Malte templière, cette variante emploie trois grilles rectangulaires à 6 cases différenciées par des cercles et des triangles plutôt que par un simple point.',
      'Chaque symbole est tracé en vectoriel SVG net, avec son annexe dédiée sans mélange avec d’autres chiffres.',
    ],
    howItWorks:
      'Placez les lettres dans trois grilles 2×3 (A–F, G–L avec ○, M–R avec △), la croix S–V et les signes W–Z (point / Z / α).',
    previewCaption: 'Trois grilles 2×3 (○ / △), croix S–V et symboles W–Z.',
    sampleClear: 'ORDRE DU SCEAU',
    coverImage: templarEsotericImg,
    imageAlt: 'Sceau templier sur cire et parchemin géométrique',
    extraLinks: [
      { label: 'dCode · Chiffre des Templiers', url: 'https://www.dcode.fr/chiffre-templiers' },
    ],
  },
  pigpen: {
    era: 'XVIIIe siècle · Franc-maçonnerie',
    origin: 'Chiffre des francs-maçons (Pigpen classique)',
    group: 'symbolic',
    shortHistory:
      'Appelé chiffre du parc à cochons ou « Pigpen », il enferme les lettres dans deux grilles # (A–I, J–R à point) et deux croix × (S–V, W–Z à point).',
    detailedHistory: [
      'Décrit dès le XVIe siècle par Henri-Corneille Agrippa puis adopté par les loges maçonniques au XVIIIe siècle pour leurs archives privées, le chiffre Pigpen fut aussi gravé sur des pierres tombales.',
      'ScoutRaider propose le tracé vectoriel SVG fidèle aux deux grilles et deux croix classiques, avec annexe dédiée.',
    ],
    howItWorks:
      'Les lettres sont placées dans deux grilles # (A–I sans point, J–R avec point) et deux croix × (S–V sans point, W–Z avec point).',
    previewCaption: 'Deux grilles # et deux croix × maçonniques classiques.',
    sampleClear: 'RDV AU BOIS',
    coverImage: templarEsotericImg,
    imageAlt: 'Compas anciens, pierre gravée et carnet de cuir',
    extraLinks: [
      { label: 'Wikipédia · Chiffre des Francs-maçons', url: 'https://fr.wikipedia.org/wiki/Chiffre_des_francs-ma%C3%A7ons' },
    ],
  },
  rosicrucien: {
    era: 'XVIIe–XVIIIe siècles · Rose-Croix',
    origin: 'Chiffre Rosicrucien (grille unique à point mobile)',
    group: 'symbolic',
    shortHistory:
      'Variante élégante à grille unique 3×3 où chaque compartiment contient 3 lettres distinguées par la position du point (gauche, centre ou droite).',
    detailedHistory: [
      'Contrairement au Pigpen maçonnique qui dédouble grilles et croix, le chiffre rosicrucien regroupe tout l’alphabet dans une seule grille # à neuf cases.',
      'La position du point (1re, 2e ou 3e position dans la case) permet de retrouver sans ambiguïté chacune des 26 lettres.',
    ],
    howItWorks:
      'Chaque compartiment de la grille 3×3 porte 3 lettres ; le point à gauche, au centre ou à droite indique laquelle lire.',
    previewCaption: 'Grille unique 3×3 avec repérage de lettre par position du point.',
    sampleClear: 'ROSE CROIX',
    coverImage: templarEsotericImg,
    imageAlt: 'Grille ésotérique rosicrucienne sur papier vergé',
    extraLinks: [
      { label: 'dCode · Rosicrucian Cipher', url: 'https://www.dcode.fr/rosicrucian-cipher' },
    ],
  },
  wizpen: {
    era: 'Contemporain · Morgan Jones (numinit/wizpen)',
    origin: 'Chiffre Wizpen (forme compacte, espacée & négatif)',
    group: 'symbolic',
    shortHistory:
      'Système typographique inspiré du Pigpen permettant d’enchaîner des caractères compacts collés (traits verticaux partagés) ou espacés, avec gestion de casse (1/2 points) et chiffres en négatif.',
    detailedHistory: [
      'Conçu par Morgan Jones (numinit/wizpen), ce système distingue les lettres A–I à coins ouverts, J–R à triangles pleins, S–Z en croix diagonales et les chiffres 0–9 en espace négatif.',
      'ScoutRaider prend en charge par défaut la forme compacte à traits partagés ainsi que la forme espacée, les modes 1 ou 2 points et la police Wizpen OTF/TTF.',
    ],
    howItWorks:
      'A–I (coins ouverts) et J–R (triangles remplis) portent 1 point (a–r) ou 2 points (A–R) ; S–V et W–Z utilisent les croix diagonales ; 0–9 s’écrivent en négatif.',
    previewCaption: 'Forme compacte collée, grilles A–I / J–R, croix S–V / W–Z et chiffres 0–9.',
    sampleClear: 'sentier 42',
    coverImage: templarEsotericImg,
    imageAlt: 'Typographie géométrique Wizpen sur carnet scout',
    extraLinks: [
      { label: 'GitHub · Police Wizpen', url: 'https://github.com/numinit/wizpen' },
    ],
  },
  maritime: {
    era: '1857 · Code international des signaux (ICS)',
    origin: 'Board of Trade britannique & OMI / OTAN',
    group: 'symbolic',
    shortHistory:
      'Langage visuel universel des marins : chaque pavillon coloré représente à la fois une lettre (Alpha à Zulu), un chiffre et un message d’urgence en mer.',
    detailedHistory: [
      'Publié en 1857 sous le nom de Commercial Code of Signals puis unifié internationalement en 1934, le Code International des Signaux permet à deux navires de nationalités différentes de dialoguer sans barrière linguistique.',
      'ScoutRaider intègre les 36 pavillons ICS vectoriels en couleur ainsi que leur épellation radiotéléphonique OTAN (Alpha, Bravo, Charlie…).',
    ],
    howItWorks:
      'Traduit chaque lettre ou chiffre en son pavillon ICS en SVG couleur, ou en mots du code radio OTAN.',
    previewCaption: 'Pavillons ICS vectoriels en couleur et correspondance radio OTAN.',
    sampleClear: 'PORT SUR',
    coverImage: maritimeSignalsImg,
    imageAlt: 'Pavillons maritimes colorés pliés à côté d’un télégraphe en laiton',
    extraLinks: [
      { label: 'Boxentriq · International Code of Signals', url: 'https://www.boxentriq.com/code-breaking/international-code-of-signals' },
      { label: 'dCode · Pavillons maritimes', url: 'https://www.dcode.fr/code-pavillons-maritimes' },
    ],
  },
  cistercien: {
    era: 'XIIIe siècle · Moyen Âge monastique',
    origin: 'Moines de l’Ordre cistercien',
    group: 'numeric',
    shortHistory:
      'Système numérique fascinant inventé par les moines cisterciens au XIIIe siècle : un seul glyphe symétrique sur hampe verticale encode n’importe quel nombre de 1 à 9999.',
    detailedHistory: [
      'Apparu en Angleterre et dans les abbayes cisterciennes du continent (Notre-Dame de Vauclair, Hainaut) peu après l’introduction des chiffres arabes en Europe, ce système servait à paginer les manuscrits et marquer les tonneaux ou pierres.',
      'Une hampe verticale centrale porte quatre quadrants : unités en haut à droite, dizaines en haut à gauche, centaines en bas à droite et milliers en bas à gauche.',
    ],
    howItWorks:
      'Combine jusqu’à quatre traits par quadrant autour d’une tige verticale (0–9999), rendu en SVG haute précision ou police FRBCistercian.',
    previewCaption: 'Quadrants Unités / Dizaines / Centaines / Milliers (0–9999) en SVG.',
    sampleClear: '42 365 1420',
    coverImage: monasticCistercianImg,
    imageAlt: 'Scriptorium médiéval avec symboles cisterciens gravés dans la pierre',
    extraLinks: [
      { label: 'Wikipédia · Cistercian numerals', url: 'https://en.wikipedia.org/wiki/Cistercian_numerals' },
      { label: 'GitHub · FRBCistercian', url: 'https://github.com/ctrlcctrlv/FRBCistercian' },
      { label: 'dCode · Chiffres cisterciens', url: 'https://www.dcode.fr/chiffres-cisterciens' },
    ],
  },
  maya: {
    era: 'IVe siècle av. J.-C. · Mésoamérique',
    origin: 'Civilisation maya (base 20 vigésimale)',
    group: 'numeric',
    shortHistory:
      'Première numération de l’humanité à utiliser systématiquement un véritable zéro (le coquillage), construite en base 20 avec des points (1) et des barres (5).',
    detailedHistory: [
      'Utilisée par les astronomes et architectes mayas pour leurs calendriers et stèles monumentales, la numération vigésimale empile verticalement les puissances de 20 (1, 20, 400, 8000…).',
      'Dans chaque étage de 0 à 19, quatre points maximum surmontent jusqu’à trois barres horizontales, tandis que le zéro est figuré par une coquille stylisée.',
    ],
    howItWorks:
      'Décompose chaque nombre en base 20 et empile les étages de points (1), barres (5) et coquilles (0) en SVG.',
    previewCaption: 'Table 0–19 (coquille, points et barres) et empilement vertical base 20.',
    sampleClear: '19 42 400 1984',
    coverImage: monasticCistercianImg,
    imageAlt: 'Symboles géométriques gravés dans le calcaire et parchemin',
    extraLinks: [
      { label: 'Wikipédia · Numération maya', url: 'https://fr.wikipedia.org/wiki/Num%C3%A9ration_maya' },
      { label: 'dCode · Chiffres mayas', url: 'https://www.dcode.fr/chiffres-mayas' },
    ],
  },
  runes_futhark: {
    era: 'IIe–VIIIe siècles · Europe du Nord',
    origin: 'Ancien Futhark germanique (24 runes)',
    group: 'symbolic',
    shortHistory:
      'Plus ancien alphabet runique germanique, nommé d’après ses six premiers caractères (F-U-Þ-A-R-K) et gravé jadis sur bois, os et stèles de pierre.',
    detailedHistory: [
      'L’Ancien Futhark compte 24 runes réparties en trois familles (ættir) de huit signes. Son tracé exclusivement rectiligne évitait les courbes difficiles à entailler dans le fil du bois.',
      'Popularisé dans la culture scout et littéraire (J.R.R. Tolkien dans Bilbo le Hobbit), il est encodé ici en Unicode authentique (ᚠ–ᛟ) avec mode phonétique ou 1:1 réversible.',
    ],
    howItWorks:
      'Transcrit le texte en runes Unicode Futhark (avec digrammes th, ng, ei ou correspondance stricte 1:1).',
    previewCaption: 'Alphabet runique Elder Futhark (ᚠ à ᛟ) et correspondances latines.',
    sampleClear: 'VALLEE DU LOUP',
    coverImage: templarEsotericImg,
    imageAlt: 'Journal de terrain et symboles gravés dans la pierre sombre',
    extraLinks: [
      { label: 'Wikipédia · Futhark', url: 'https://fr.wikipedia.org/wiki/Futhark' },
      { label: 'Boxentriq · Elder Futhark', url: 'https://www.boxentriq.com/code-breaking/elder-futhark' },
    ],
  },
  ogham: {
    era: 'IVe–VIe siècles · Irlande & Écosse',
    origin: 'Écriture celtique sur arête de pierre',
    group: 'symbolic',
    shortHistory:
      'Écriture monumentale des Celtes insulaires composée d’encoches perpendiculaires ou obliques gravées le long de l’arête verticale d’une pierre levée.',
    detailedHistory: [
      'Plus de 400 stèles oghamiques subsistent en Irlande et au Pays de Galles, généralement lues de bas en haut le long de l’arête d’un bloc de grès ou de schiste.',
      'Regroupées par séries de 1 à 5 traits à gauche, à droite ou traversant la ligne médiane, ces lettres forment un code d’une grande pureté graphique sur les bâtons de marche.',
    ],
    howItWorks:
      'Convertit les lettres en caractères Unicode Ogham (ᚁ–᚜) encadrés optionnellement par les plumes de début et fin (᚛ ᚜).',
    previewCaption: 'Encoches celtiques Ogham le long de la ligne directrice (ᚁ–᚜).',
    sampleClear: 'SOURCE CELTE',
    coverImage: templarEsotericImg,
    imageAlt: 'Pierre gravée sombre et corde de lin sur bois patiné',
    extraLinks: [
      { label: 'Wikipédia · Ogam', url: 'https://fr.wikipedia.org/wiki/Ogam' },
      { label: 'dCode · Alphabet Ogham', url: 'https://www.dcode.fr/alphabet-ogham' },
    ],
  },
  braille: {
    era: '1825 · France',
    origin: 'Louis Braille (Institution royale des jeunes aveugles)',
    group: 'encoding',
    shortHistory:
      'Système d’écriture tactile universel inventé à 16 ans par Louis Braille en 1825, fondé sur une matrice de six points en relief.',
    detailedHistory: [
      'Inspiré de la « sonographie » nocturne du capitaine Charles Barbier destinée à lire des ordres dans le noir sans allumer de lampe, Louis Braille réduit la cellule à 6 points (2×3) immédiatement perceptibles sous la pulpe du doigt.',
      'ScoutRaider prend en charge le Braille français officiel (accents compris) ainsi que le préfixe numérique ⠼ permettant de coder les nombres sans ambiguïté.',
    ],
    howItWorks:
      'Encode chaque lettre et chiffre en cellules Unicode Braille (⠁–⠿) de 6 points avec indicateur numérique ⠼.',
    previewCaption: 'Matrice de 6 points Unicode Braille (⠁–⠿) et préfixe chiffres.',
    sampleClear: 'SENTIER 12',
    coverImage: monasticCistercianImg,
    imageAlt: 'Feuille texturée sur bureau ancien éclairé latéralement',
    extraLinks: [
      { label: 'Wikipédia · Braille', url: 'https://fr.wikipedia.org/wiki/Braille' },
      { label: 'Boxentriq · Braille', url: 'https://www.boxentriq.com/code-breaking/braille' },
    ],
  },
  alphabet_grec: {
    era: 'IXe siècle av. J.-C. · Grèce antique',
    origin: 'Alphabet grec classique (Α–Ω)',
    group: 'substitution',
    shortHistory:
      'Premier alphabet complet à noter explicitement voyelles et consonnes, ancêtre des écritures latine et cyrillique et toujours vivant en mathématiques et sciences.',
    detailedHistory: [
      'Adopté d’après l’abjad phénicien au IXe siècle av. J.-C., l’alphabet grec de 24 lettres sert couramment dans les grands jeux à thème mythologique ou scientifique.',
      'Le module gère la casse majuscule/minuscule (y compris le sigma final ς), un mode phonétique authentique et un mode 1:1 intégralement déchiffrable.',
    ],
    howItWorks:
      'Transcrit les lettres latines en caractères grecs Unicode (Α–Ω / α–ω), en mode réversible 1:1 ou phonétique.',
    previewCaption: 'Table des 24 lettres grecques (Α/α à Ω/ω) et correspondances latines.',
    sampleClear: 'PHARE D ALEXANDRIE',
    coverImage: classicalCaesarImg,
    imageAlt: 'Inscription gravée sur pierre antique et stylet de bronze',
    extraLinks: [
      { label: 'Wikipédia · Alphabet grec', url: 'https://fr.wikipedia.org/wiki/Alphabet_grec' },
      { label: 'dCode · Alphabet grec', url: 'https://www.dcode.fr/alphabet-grec' },
    ],
  },
  tengwar: {
    era: '1937–1955 · Terre du Milieu (J.R.R. Tolkien)',
    origin: 'Tengwar de Fëanor · Moteur de modes Tecendil (arnog/tecendil-js)',
    group: 'symbolic',
    shortHistory:
      'Écriture féaturale imaginée par J.R.R. Tolkien dans Le Seigneur des Anneaux : la forme des lettres reflète directement la phonétique des consonnes, tandis que les voyelles s’écrivent en diacritiques (tehtar).',
    detailedHistory: [
      'Inventée selon le récit par l’elfe Fëanor, l’écriture Tengwar s’adapte à de nombreuses langues grâce à des règles de transcription appelées « modes » (Sindarin, Quenya, Beleriand, Anglais ou Français).',
      'Ce module embarque les règles officielles des modes Tecendil (arnog/tecendil-js) et dessine chaque tengwa et chaque tehta en tracé calligraphique vectoriel SVG.',
    ],
    howItWorks:
      'Transcrit les mots selon le mode choisi (Français général, Sindarin, Quenya, Beleriand ou Anglais) et place les tehtar vocaliques sur les consonnes ou porteurs.',
    previewCaption: 'Tableau des 4 Témar (consonnes) et tehtar vocaliques en SVG calligraphique.',
    sampleClear: 'Mellon',
    coverImage: monasticCistercianImg,
    imageAlt: 'Calligraphie elfique sur parchemin ancien',
    extraLinks: [
      { label: 'GitHub · tecendil-js', url: 'https://github.com/arnog/tecendil-js' },
      { label: 'Tecendil · Transcripteur', url: 'https://www.tecendil.com' },
    ],
  },
  noir_parler: {
    era: 'Troisième Âge · Mordor (J.R.R. Tolkien)',
    origin: 'Noir Parler de Sauron · Inscription de l’Anneau Unique (Tengwar Annatar)',
    group: 'symbolic',
    shortHistory:
      'Écriture du Noir Parler gravée en lettres de feu sur l’Anneau Unique, utilisant le style calligraphique incliné Tengwar Annatar surmonté de boucles vocaliques.',
    detailedHistory: [
      'Façonnée par Sauron pour inscrire les vers célèbres « Ash nazg durbatulûk… » sur l’Anneau Unique, cette variante du Tengwar emploie des tehtar élégamment arqués et des ligatures spécifiques pour gh, sh et th.',
      'Ce module prend en charge le mode phonétique Noir Parler et le français général, en rendu SVG annulaire dédié ou avec les polices Tengwar Annatar Italic et Telcontar.',
    ],
    howItWorks:
      'Transcrit les consonnes et voyelles selon la phonologie du Noir Parler en SVG calligraphique ou via la police Tengwar Annatar Italic.',
    previewCaption: 'Calligraphie annulaire Tengwar Annatar du Noir Parler.',
    sampleClear: 'Ash nazg durbatuluk',
    coverImage: templarEsotericImg,
    imageAlt: 'Calligraphie sombre dorée style Anneau Unique sur parchemin',
    extraLinks: [
      { label: 'BSSScribe · Black Speech Transcriber', url: 'https://blackspeech.de/transcriber' },
      { label: 'Wikipedia · One Ring inscription', url: 'https://en.wikipedia.org/wiki/One_Ring' },
    ],
  },
  cirth: {
    era: 'Premier–Troisième Âge · Terre du Milieu (J.R.R. Tolkien)',
    origin: 'Cirth de Daeron & Angerthas Moria / Erebor',
    group: 'symbolic',
    shortHistory:
      'Alphabet runique angulaire inventé par le ménestrel elfe Daeron de Doriath puis adopté et enrichi par les Nains de la Moria et d’Erebor pour la gravure sur pierre et métal.',
    detailedHistory: [
      'Contrairement aux courbes fluides des Tengwar, les Cirth sont conçues pour être entaillées au burin ou au couteau : la table Angerthas associe chaque phonème (p, t, k, ch, sh, ng, th…) à une rune rectiligne distincte.',
      'ScoutRaider propose les variantes Angerthas Erebor, Angerthas Moria, Angerthas Daeron et Cirth Núrlâm en SVG vectoriel ou avec 5 polices historiques dédiées.',
    ],
    howItWorks:
      'Segmente les digrammes phonétiques (th, ch, sh, ng, kh, gh, dh, zh) et les associe aux runes Cirth en SVG ou polices Erebor / Angerthas.',
    previewCaption: 'Runes angulaires Cirth (Angerthas Erebor / Moria) en SVG et polices dédiées.',
    sampleClear: 'Balin fondateur de Moria',
    coverImage: templarEsotericImg,
    imageAlt: 'Runes naines gravées sur stèle de pierre sombre',
    extraLinks: [
      { label: 'BSSScribe · Cirth & Tengwar', url: 'https://blackspeech.de/transcriber' },
      { label: 'Wikipedia · Cirth', url: 'https://en.wikipedia.org/wiki/Cirth' },
    ],
  },
  moon_runes: {
    era: 'Ve–Xe siècles & Bilbo le Hobbit · Tolkien',
    origin: 'Futhorc anglo-saxon · Runes lunaires de la carte de Thrór',
    group: 'symbolic',
    shortHistory:
      'Alphabet runique anglo-saxon à 33 signes utilisé par J.R.R. Tolkien pour les célèbres Runes Lunaires de la carte de Thrór dans Bilbo le Hobbit, invisibles hors de la lueur de la lune.',
    detailedHistory: [
      'À la différence de l’Ancien Futhark à 24 runes, le Futhorc anglo-saxon introduit des glyphes spécifiques pour les sons « ea », « eo », « oe », « st », « c » et « g », fidèles aux inscriptions historiques d’Angleterre et au fac-similé de la carte de Thrór.',
      'Le module fonctionne en mode phonétique authentique du Hobbit ou en substitution 1:1 réversible, avec choix de police BabelStone Runic ou Noto Sans Runic.',
    ],
    howItWorks:
      'Transcrit le texte en Unicode Futhorc anglo-saxon (ᚠ–ᛠ) avec sélection du mode phonétique ou 1:1 réversible.',
    previewCaption: 'Runes lunaires Futhorc (Carte de Thrór) en Unicode Runic.',
    sampleClear: 'Cinq pieds de haut la porte',
    coverImage: monasticCistercianImg,
    imageAlt: 'Carte ancienne parcheminée à la lumière lunaire',
    extraLinks: [
      { label: 'BSSScribe · Moon Runes', url: 'https://blackspeech.de/transcriber' },
      { label: 'Wikipedia · Anglo-Saxon runes', url: 'https://en.wikipedia.org/wiki/Anglo-Saxon_runes' },
    ],
  },
  drapeaux: {
    era: 'Tradition scoutisme & signalisation optique',
    origin: 'Parcours à fanions & codes couleurs de patrouille',
    group: 'cartography',
    shortHistory:
      'Remplace les lettres d’un mot ou d’une consigne par une suite colorée de fanions rectangulaires de balisage terrain.',
    detailedHistory: [
      'Utilisé dès les premiers camps scouts pour signaler une piste ou composer un message à recomposer avec des rubalises accrochées aux arbres, ce code visuel transforme chaque caractère en un fanion coloré ou bicolore.',
      'L’export vectoriel SVG permet d’imprimer directement des guirlandes ou planches de fanions fidèles pour vos épreuves de piste.',
    ],
    howItWorks:
      'Associe chaque lettre à un fanion coloré unique en SVG (ou en code texte descriptif déchiffrable).',
    previewCaption: 'Palette des fanions colorés SVG associés à chaque lettre.',
    sampleClear: 'PISTE BLEUE',
    coverImage: maritimeSignalsImg,
    imageAlt: 'Fanions colorés pliés sur table en bois et carte côtière',
    extraLinks: [
      { label: 'Wikipédia · Jeu de piste', url: 'https://fr.wikipedia.org/wiki/Jeu_de_piste' },
    ],
  },
  texte_clair: {
    era: 'Usage courant · Roadbook narratif',
    origin: 'Rédaction directe & consignes de patrouille',
    group: 'cartography',
    shortHistory:
      'Permet d’intégrer des passages en clair, consignes de sécurité ou indices littéraires directement dans la grammaire du carnet.',
    detailedHistory: [
      'Un bon jeu de piste alterne des étapes chiffrées et des transitions narratives limpides pour guider la patrouille sans la bloquer inutilement sur des instructions logistiques.',
      'Le bloc texte clair s’intègre naturellement aux autres modules et à l’éditeur Markdown.',
    ],
    howItWorks:
      'Restitue le texte sans transformation cryptographique pour les consignes en clair.',
    previewCaption: 'Bloc littéraire en clair pour annonces et consignes de route.',
    sampleClear: 'Rendez-vous au chêne centenaire à 16h00.',
    coverImage: heroScoutImg,
    imageAlt: 'Carnet de terrain ouvert et stylo plume sur carte',
    extraLinks: [
      { label: 'Wikipédia · Roadbook', url: 'https://fr.wikipedia.org/wiki/Roadbook' },
    ],
  },
  gilwell: {
    era: '1919 · Camp de formation de Gilwell Park',
    origin: 'Baden-Powell / Scoutisme (Croquis en ruban)',
    group: 'cartography',
    shortHistory:
      'Méthode topographique emblématique inventée pour les raids scouts : l’itinéraire est redressé en un ruban vertical continu qui élimine toute représentation cartographique directe.',
    detailedHistory: [
      'Popularisé lors des formations de chefs à Gilwell Park près de Londres dès 1919, le croquis dit « en ruban » ou « itinéraire Gilwell » oblige l’équipe à naviguer réellement à la boussole sur le terrain.',
      'Chaque tronçon indique l’azimut magnétique en degrés, la distance en mètres et les repères observables (croisements, cours d’eau, lisières) sans révéler la forme globale du parcours.',
    ],
    howItWorks:
      'Génère automatiquement un ruban vectoriel SVG paginable à partir d’une liste d’étapes (azimut °, distance m, repère).',
    previewCaption: 'Aperçu vectoriel d’un ruban Gilwell · Flèche du Nord, azimuts et tronçons.',
    sampleClear: '35° · 450 m → Sentier Est',
    coverImage: heroScoutImg,
    imageAlt: 'Boussole de visée et carte topographique d’Écosse sur bureau',
    extraLinks: [
      { label: 'Wikipédia · Gilwell Park', url: 'https://fr.wikipedia.org/wiki/Gilwell_Park' },
      { label: 'Scoutopedia · Croquis Gilwell', url: 'https://fr.scoutwiki.org/Croquis_de_route' },
    ],
  },
  profil_altimetrique: {
    era: 'Topographie moderne · Courbes de niveau',
    origin: 'Relevé altimétrique IGN / GPX',
    group: 'cartography',
    shortHistory:
      'Visualise le relief d’une étape sous forme d’une courbe vectorielle distance/altitude avec calcul automatique du dénivelé positif (D+) et négatif (D-).',
    detailedHistory: [
      'Indispensable pour préparer un raid en montagne ou évaluer le temps de marche selon la règle de Naismith, le profil altimétrique traduit une série de points kilométriques en coupe topographique lisible.',
      'Sert également d’épreuve de lecture de carte : les scouts doivent retrouver quel sentier de la carte correspond exactement à cette silhouette de crêtes et vallées.',
    ],
    howItWorks:
      'Trace une courbe SVG lissée avec graduations d’altitude, pente moyenne et bilan D+ / D-.',
    previewCaption: 'Coupe topographique SVG avec métriques de dénivelé D+ / D-.',
    sampleClear: '0m:500 → 600m:680 → 1200m:820',
    coverImage: heroScoutImg,
    imageAlt: 'Carte topographique à courbes de niveau et boussole',
    extraLinks: [
      { label: 'Wikipédia · Profil topographique', url: 'https://fr.wikipedia.org/wiki/Profil_topographique' },
      { label: 'Géoportail · Cartes IGN', url: 'https://www.geoportail.gouv.fr' },
    ],
  },
  apercu_carte: {
    era: 'Cartographie terrain · Sécurité raid',
    origin: 'Cartouche synoptique IGN 1:25 000',
    group: 'cartography',
    shortHistory:
      'Encart normalisé réunissant la rose des vents, l’échelle graphique de secteur et les numéros d’urgence (112, 15, PG) à joindre à tout dossier de raid.',
    detailedHistory: [
      'Tout carnet d’exploration sérieux s’ouvre sur un cartouche de sécurité clair indiquant l’échelle de référence, l’orientation magnétique et les contacts d’assistance.',
      'Ce bloc produit un cartouche vectoriel propre prêt à être imprimé en tête ou en annexe de feuille de route.',
    ],
    howItWorks:
      'Assemble dynamiquement rose des vents, barre d’échelle et numéros de secours configurables.',
    previewCaption: 'Cartouche synoptique vectoriel : Nord, échelle et numéros d’urgence.',
    sampleClear: 'Secteur 1:25 000 · Secours 112',
    coverImage: heroScoutImg,
    imageAlt: 'Carte Ordnance Survey / IGN et boussole de laiton',
    extraLinks: [
      { label: 'Géoportail · IGN', url: 'https://www.geoportail.gouv.fr' },
    ],
  },
  carte_simple: {
    era: 'Cartographie numérique · IGN / OpenStreetMap',
    origin: 'Extrait de repérage topographique',
    group: 'cartography',
    shortHistory:
      'Cadre d’extrait topographique léger destiné à situer la zone de jeu, les points d’eau et les limites autorisées du terrain.',
    detailedHistory: [
      'Complémentaire du profil altimétrique et du ruban Gilwell, l’extrait simple offre aux chefs et aux patrouilles une vue d’ensemble épurée de la zone d’opération.',
      'Permet d’associer coordonnées de secteur et notes d’accès directement au sein du carnet.',
    ],
    howItWorks:
      'Affiche un repère cartographique structuré avec note de secteur et coordonnées de référence.',
    previewCaption: 'Bloc de cadrage cartographique IGN / OSM pour repérage.',
    sampleClear: 'Secteur Forêt Domaniale · Zone A',
    coverImage: heroScoutImg,
    imageAlt: 'Carte topographique dépliée avec boussole',
    extraLinks: [
      { label: 'OpenStreetMap', url: 'https://www.openstreetmap.org' },
      { label: 'Géoportail · IGN', url: 'https://www.geoportail.gouv.fr' },
    ],
  },
  transposition_colonnes: {
    era: 'XIXe siècle · Chiffrement militaire classique',
    origin: 'Transposition rectangulaire à mot-clé',
    group: 'polyalphabetic',
    shortHistory:
      'Écrit le texte en lignes sous un mot-clé puis relit les colonnes dans l’ordre alphabétique des lettres de la clé.',
    detailedHistory: [
      'Très utilisé durant la Première et la Seconde Guerre mondiale comme étape finale de sur-chiffrement (notamment sur l’ADFGVX), ce procédé conserve intactes toutes les lettres d’origine tout en brouillant complètement leur ordre.',
      'Sa variante simple sans clé fixe reste un grand classique des carnets de raid scouts car elle se résout entièrement sur papier quadrillé.',
    ],
    howItWorks:
      'Remplissez un tableau de largeur égale à la longueur du mot-clé, numérotez les colonnes selon l’ordre alphabétique de la clé et relevez colonne par colonne.',
    previewCaption: 'Transposition en colonnes à mot-clé alphabétique.',
    sampleClear: 'RENDEZ VOUS AU PONT',
    coverImage: classicalCaesarImg,
    imageAlt: 'Tablettes et documents de chiffrement classique',
  },
  transposition_simple: {
    era: 'Tradition scoute · Chiffrement par inversion',
    origin: 'Inversion syllabique / par mot ou par paires',
    group: 'polyalphabetic',
    shortHistory:
      'Retourne les lettres à l’intérieur de chaque mot, inverse toute la phrase en miroir ou échange les lettres deux à deux.',
    detailedHistory: [
      'Prisé des patrouilles pour des consignes rapides sur le terrain, le chiffre par inversion demande une seconde d’attention à la lecture sans nécessiter aucune grille ni table.',
      'En mode miroir ou échange de paires, l’opération est strictement involutive : appliquer deux fois le même codage restitue le message d’origine.',
    ],
    howItWorks:
      'Inverse chaque mot séparément, la phrase complète, ou permute les paires adjacentes (AB → BA).',
    previewCaption: 'Inversion des caractères par mot, globale ou par paires.',
    sampleClear: 'SENTIER NORD',
    coverImage: classicalCaesarImg,
    imageAlt: 'Carnet de terrain et chiffrement par transposition',
  },
  grid_transposition: {
    era: 'Cryptographie géométrique · Tableaux',
    origin: 'Grille de lecture structurée NxM',
    group: 'polyalphabetic',
    shortHistory:
      'Range les lettres ligne par ligne dans une grille de largeur fixe puis les extrait par colonnes, serpentin boustrophédon ou diagonales.',
    detailedHistory: [
      'Variante visuelle de la transposition en colonnes, la grille NxM se prête parfaitement aux exercices d’observation et de rigueur sur cahier à petits carreaux.',
      'Le mode serpentin alterne le sens de lecture à chaque colonne, rendant l’analyse visuelle moins triviale.',
    ],
    howItWorks:
      'Écrivez le message de gauche à droite en N colonnes, puis lisez verticalement, en serpentin ou en diagonales montantes.',
    previewCaption: 'Grille de transposition paramétrable en colonnes, serpentin ou diagonales.',
    sampleClear: 'TROUVER LA BALISE',
    coverImage: classicalCaesarImg,
    imageAlt: 'Grille géométrique de transposition',
  },
  route_cipher: {
    era: '1861 · Guerre de Sécession (Union Cipher)',
    origin: 'Chiffres en route militaires',
    group: 'polyalphabetic',
    shortHistory:
      'Place le message dans une matrice rectangulaire et le lit selon un parcours géométrique prédéfini : spirale horaire, serpentin vertical ou diagonales.',
    detailedHistory: [
      'Durant la guerre civile américaine, l’armée de l’Union chiffrait ses dépêches télégraphiques en combinant mots de code et parcours en spirale ou en zigzag sur de grands tableaux.',
      'En raid scout, la clé se résume au nombre de colonnes et au motif géométrique du trajet.',
    ],
    howItWorks:
      'Disposez le texte dans une matrice de largeur choisie puis relevez les lettres en suivant le tracé (spirale, serpentin vertical ou diagonales).',
    previewCaption: 'Matrice de parcours géométrique (spirale horaire, serpentin, diagonales).',
    sampleClear: 'REJOINDRE LE REFUGE',
    coverImage: classicalCaesarImg,
    imageAlt: 'Parcours géométrique sur grille de chiffrement',
  },
  spiral_cipher: {
    era: 'Cryptographie géométrique · Matrice carrée',
    origin: 'Spirale d’Archimède / escargot carré',
    group: 'polyalphabetic',
    shortHistory:
      'Inscrit le texte dans le plus petit carré possible puis lit les lettres en spirale horaire vers le centre ou depuis le cœur vers l’extérieur.',
    detailedHistory: [
      'Apprécié pour son aspect ludique dans les grands jeux scouts, le chiffre en escargot ne nécessite qu’une feuille quadrillée et un crayon.',
      'L’inversion du sens (entrant ou sortant) permet de dérouter immédiatement une tentative de lecture linéaire.',
    ],
    howItWorks:
      'Tracez un carré de côté minimal, inscrivez le texte ligne par ligne et lisez-le en spirale horaire (entrante ou sortante).',
    previewCaption: 'Spirale carrée entrante ou sortante sur matrice automatique.',
    sampleClear: 'CAMP DE BASE NORD',
    coverImage: classicalCaesarImg,
    imageAlt: 'Schéma en spirale sur grille carrée',
  },
  digraph_cipher: {
    era: '1893 · Felix Delastelle (Four-Square)',
    origin: 'Chiffre à quatre carrés',
    group: 'polyalphabetic',
    shortHistory:
      'Chiffre deux lettres à la fois à l’aide de quatre grilles 5×5 disposées en carré, deux contenant l’alphabet normal et deux générées par des mots-clés.',
    detailedHistory: [
      'Inventé par le cryptologue français Félix Delastelle, le chiffre à quatre carrés résiste bien mieux à l’analyse fréquentielle que Playfair tout en restant rapide à appliquer.',
      'Les deux digrammes trouvent les coins opposés d’un rectangle formé entre les grilles claires (haut-gauche / bas-droite) et les grilles chiffrées (haut-droite / bas-gauche).',
    ],
    howItWorks:
      'Séparez deux mots-clés par un espace (ex. RAID SCOUT) et remplacez chaque paire de lettres via les coins opposés des 4 grilles 5×5.',
    previewCaption: 'Chiffrement par digrammes à double mot-clé sur 4 grilles 5×5.',
    sampleClear: 'DIRECTION SOMMET',
    coverImage: classicalCaesarImg,
    imageAlt: 'Grilles de substitution digrammatique',
  },
  trifid: {
    era: '1902 · Félix Delastelle (Traité Élémentaire)',
    origin: 'Chiffrement fractionné sur cube 3×3×3',
    group: 'polyalphabetic',
    shortHistory:
      'Généralisation en 3 dimensions du chiffre bifide : chaque lettre reçoit 3 coordonnées (tranche, ligne, colonne) regroupées puis recombinées.',
    detailedHistory: [
      'Décrit par Félix Delastelle en 1902, le chiffre trifide distribue 27 caractères (A–Z plus le séparateur +) dans un cube 3×3×3 mélangé par un mot-clé.',
      'En regroupant par blocs de période N les trois coordonnées successives avant de les relire par triplets, une seule modification de lettre d’origine modifie jusqu’à trois lettres chiffrées.',
    ],
    howItWorks:
      'Chaque lettre devient un triplet (1–3, 1–3, 1–3) dans un cube mélangé par mot-clé ; les trois rangées de coordonnées sont lues horizontalement par tranches de période N.',
    previewCaption: 'Fractionnement cubique 3×3×3 à mot-clé et période.',
    sampleClear: 'OBSERVATOIRE EST',
    coverImage: classicalCaesarImg,
    imageAlt: 'Cube de coordonnées et chiffrements Delastelle',
  },
  keyboard_code: {
    era: 'Époque contemporaine · Claviers mécaniques & informatiques',
    origin: 'Décalage de touches AZERTY / QWERTY',
    group: 'substitution',
    shortHistory:
      'Remplace chaque caractère par la touche située à gauche ou à droite sur une rangée de clavier AZERTY français ou QWERTY.',
    detailedHistory: [
      'Inspiré des erreurs de frappe volontaires ou des messages codés entre jeunes campeurs, ce code détourne la géométrie d’un clavier d’ordinateur.',
      'Le paramètre de décalage (+1 à droite, -1 à gauche) reste cyclique sur chacune des trois rangées alphabétiques ainsi que sur les chiffres.',
    ],
    howItWorks:
      'Décalez chaque touche de N crans vers la droite (+) ou vers la gauche (−) sur sa propre rangée du clavier AZERTY ou QWERTY.',
    previewCaption: 'Décalage cyclique sur rangées AZERTY ou QWERTY.',
    sampleClear: 'FEU DE CAMP',
    coverImage: heroScoutImg,
    imageAlt: 'Carnet d’éclaireur et chiffrement moderne',
  },
  combination_cipher: {
    era: 'Cryptographie composite · Sur-chiffrement',
    origin: 'Chaînage de chiffrements scouts (Pipeline)',
    group: 'polyalphabetic',
    shortHistory:
      'Enchaîne plusieurs chiffrements successifs en une seule étape (par exemple César +3 suivi d’Atbash, puis Morse ou A1Z26).',
    detailedHistory: [
      'Sur les grands jeux ou les raids de patrouille confirmée, un double chiffrement force les équipes à identifier deux couches logiques complémentaires.',
      'L’outil décode automatiquement le pipeline en appliquant les opérations inverses dans l’ordre exactement opposé.',
    ],
    howItWorks:
      'Saisissez une liste d’étapes séparées par | (ex. cesar:+3 | atbash | morse) ; le texte traverse chaque module dans l’ordre puis en sens inverse au décodage.',
    previewCaption: 'Chaînage multi-étapes réversible (César, Atbash, Vigenère, Avocat, Cassis, Morse…).',
    sampleClear: 'ALPHACAMP',
    coverImage: classicalCaesarImg,
    imageAlt: 'Chaînage de couches cryptographiques',
  },
  beale_cipher: {
    era: '1885 · Pamphlet des trésors de Thomas J. Beale',
    origin: 'Chiffrement homophonique par texte-clé (Virginie)',
    group: 'substitution',
    shortHistory:
      'Chaque lettre du message est remplacée par le numéro d’un mot d’un texte de référence dont elle est l’initiale.',
    detailedHistory: [
      'Rendu célèbre par l’énigme des trois feuillets chiffrés de Thomas Beale publiés en 1885 (dont seul le deuxième a été déchiffré grâce à la Déclaration d’indépendance américaine), ce procédé déjoue l’analyse de fréquence car une même lettre peut prendre des dizaines de nombres différents.',
      'Dans ScoutRaider, le texte de référence est fourni par défaut mais entièrement personnalisable (chant scout, article de loi, poème).',
    ],
    howItWorks:
      'Numérotez les mots du texte-clé à partir de 1 et remplacez chaque lettre claire par le rang d’un mot commençant par cette lettre.',
    previewCaption: 'Numéros de mots dont l’initiale correspond aux lettres du message.',
    sampleClear: 'OR CACHE',
    coverImage: classicalCaesarImg,
    imageAlt: 'Document manuscrit et texte-clé historique de Beale',
  },
  book_cipher: {
    era: '1775 · Révolution américaine (Chiffre Ottendorf)',
    origin: 'Références Ligne : Mot : Lettre sur un ouvrage partagé',
    group: 'substitution',
    shortHistory:
      'Code chaque caractère sous la forme Ligne-Mot-Lettre en pointant sa position exacte dans un passage littéraire connu des deux correspondants.',
    detailedHistory: [
      'Appelé chiffre d’Ottendorf ou chiffre du livre, il a servi de méthode de correspondance secrète dès le XVIIIe siècle : il suffit aux correspondants de posséder la même page d’un livre.',
      'Un texte de démonstration scout est préchargé, et tout texte multi-lignes peut être collé dans les paramètres du bloc.',
    ],
    howItWorks:
      'Cherchez la lettre dans le passage partagé et notez son triplet Ligne:Mot:Lettre (1-indexé).',
    previewCaption: 'Triplets Ligne:Mot:Lettre pointant vers un passage de livre partagé.',
    sampleClear: 'RENDEZ VOUS',
    coverImage: classicalCaesarImg,
    imageAlt: 'Livre ouvert utilisé pour chiffre du livre',
  },
  null_cipher: {
    era: 'Antiquité & Renaissance · Stéganographie textuelle',
    origin: 'Acrostiche & mots porteurs à lettre cachée',
    group: 'substitution',
    shortHistory:
      'Enveloppe chaque lettre secrète à la 1re, 2e, 3e ou 4e position d’un mot anodin pour former une phrase d’apparence innocente.',
    detailedHistory: [
      'Le chiffre nul cache le message véritable à la vue de tous : seuls les destinataires qui connaissent le rang de la lettre à extraire dans chaque mot peuvent lire l’instruction.',
      'En mode 1re lettre (acrostiche) ou N-ième lettre, ScoutRaider génère automatiquement des mots porteurs lisibles et les redécode à l’identique.',
    ],
    howItWorks:
      'Choisissez la position cible (1 à 4) et ne lisez que la N-ième lettre de chaque mot successif de la phrase.',
    previewCaption: 'Dissimulation stéganographique par position fixe dans chaque mot.',
    sampleClear: 'BIVOUAC',
    coverImage: classicalCaesarImg,
    imageAlt: 'Lettre manuscrite dissimulant un message acrostiche',
  },
  one_time_pad: {
    era: '1917 · Gilbert Vernam & Joseph Mauborgne',
    origin: 'Masque jetable (Chiffrement modulo 26)',
    group: 'polyalphabetic',
    shortHistory:
      'Additionne chaque lettre avec la lettre correspondante d’une clé aléatoire au moins aussi longue que le message, mathématiquement inviolable si la clé n’est jamais réutilisée.',
    detailedHistory: [
      'Breveté par Vernam en 1917 puis démontré théoriquement inviolable par Claude Shannon en 1949, le masque jetable (OTP) reste le seul chiffrement offrant une sécurité parfaite lorsque la clé est vraiment aléatoire, secrète et à usage unique.',
      'Chaque caractère est additionné modulo 26 à la lettre correspondante de la clé répétée au besoin.',
    ],
    howItWorks:
      'Additionnez le rang (A=0..Z=25) de chaque lettre et de la lettre de clé correspondante modulo 26.',
    previewCaption: 'Chiffrement additif modulo 26 à clé longue type Vernam.',
    sampleClear: 'COORDONNEES EXACTES',
    coverImage: classicalCaesarImg,
    imageAlt: 'Bande perforée et carnet à masque jetable',
  },
  polygraphia: {
    era: '1508 · Johannes Trithemius (Polygraphiae libri sex)',
    origin: 'Chiffre dit « Ave Maria » de Trithème',
    group: 'substitution',
    shortHistory:
      'Premier livre imprimé de cryptographie (1518) : remplace chaque lettre par un mot pieux latin tiré de trois colonnes, afin que le texte chiffré ressemble à une prière.',
    detailedHistory: [
      'L’abbé bénédictin Johannes Trithemius (Trithème) imagina un lexique de colonnes où chaque lettre de A à Z correspond à plusieurs synonymes latins formant ensemble une invocation religieuse fluide.',
      'L’utilisateur choisit le numéro de colonne (1 à 3) ou alterne automatiquement entre les colonnes pour un rendu authentique.',
    ],
    howItWorks:
      'Remplacez chaque lettre par le mot latin de la table Ave Maria correspondant à la colonne choisie (1, 2 ou 3) ; les mots sont reliés par ·.',
    previewCaption: 'Table Ave Maria de Trithème (1508) à 3 colonnes latines.',
    sampleClear: 'PAIX',
    coverImage: templarEsotericImg,
    imageAlt: 'Manuscrit Renaissance de cryptographie monastique',
  },
  western_university_code: {
    era: 'XXe siècle · Scoutisme nord-américain',
    origin: 'Cotes décimales de bibliothèque (Dewey)',
    group: 'numeric',
    shortHistory:
      'Traduit chaque lettre (et chiffre optionnel) en une cote numérique décimale à 3 chiffres inspirée du classement Dewey des bibliothèques universitaires.',
    detailedHistory: [
      'Popularisé dans certains manuels scouts sous le nom de Western University Code, ce code remplace les lettres par des cotes à 3 chiffres (010, 020…) éventuellement décalées pour masquer leur progression arithmétique.',
      'Un simple décalage configurable (0–9) transforme les cotes de base et permet de varier les épreuves.',
    ],
    howItWorks:
      'A=010, B=020… Z=260, décalés de l’offset choisi ; les mots sont séparés par /.',
    previewCaption: 'Cotes décimales à 3 chiffres façon classement Dewey.',
    sampleClear: 'BIBLIOTHEQUE',
    coverImage: classicalCaesarImg,
    imageAlt: 'Système de cotes décimales et archive papier',
  },
  huttese: {
    era: '1983 · Univers Star Wars (Tatooine)',
    origin: 'Langue Huttese de Jabba le Hutt (Ben Burtt)',
    group: 'encoding',
    shortHistory:
      'Transcrit les mots courants en vocabulaire Huttese authentique (ex. boska, bantha, kava, sleemo) et encode phonétiquement les autres mots.',
    detailedHistory: [
      'Créée par le designer sonore Ben Burtt pour Le Retour du Jedi en s’inspirant du quechua, la langue Huttese est parlée dans la bordure extérieure et les cantinas de Tatooine.',
      'ScoutRaider combine un lexique thématique français → huttese (avec marquage réversible) et une translittération syllabique pour préserver n’importe quel message.',
    ],
    howItWorks:
      'Les termes reconnus sont traduits depuis le lexique Huttese ; les autres mots suivent une substitution phonétique entièrement décodable.',
    previewCaption: 'Lexique Huttese de Tatooine et translittération réversible.',
    sampleClear: 'BONJOUR AMI NORD',
    coverImage: heroScoutImg,
    imageAlt: 'Carnet thématique et code imaginaire Star Wars',
  },
  plus_codes: {
    era: '2014 · Google Open Location Code',
    origin: 'Système libre Plus Codes (OLC)',
    group: 'cartography',
    shortHistory:
      'Convertit toute paire latitude/longitude en un code court universel (ex. 8FW4V75V+8Q) insensible aux erreurs de ponctuation et sans base de données.',
    detailedHistory: [
      'Basé sur un alphabet sans voyelles ni caractères ambigus (20 symboles), Open Location Code découpe le globe en grilles hiérarchiques jusqu’à une précision de ~14 m (10 caractères) ou ~3 m (11 caractères).',
      'Idéal pour transmettre un point de rendez-vous GPS sur carnet papier ou après chiffrement alphabétique.',
    ],
    howItWorks:
      'Saisissez des coordonnées lat, lon (ex. 48.8566, 2.3522) ; l’encodeur produit le Plus Code correspondant et le décodeur retrouve les coordonnées.',
    previewCaption: 'Conversion bidirectionnelle WGS84 ↔ Open Location Code.',
    sampleClear: '48.8566, 2.3522',
    coverImage: heroScoutImg,
    imageAlt: 'Carte topographique et géocodage Open Location Code',
  },
  grille_mgrs_utm: {
    era: '1947 · OTAN & Cartographie militaire (WGS84)',
    origin: 'Universal Transverse Mercator (UTM) & MGRS',
    group: 'cartography',
    shortHistory:
      'Transforme des coordonnées GPS latitude/longitude en quadrillage métrique UTM (zone, hémisphère, Est/Nord en mètres) ou MGRS (carré 100 km + chiffres).',
    detailedHistory: [
      'Adoptées sur les cartes IGN Série Bleue TOP25 (quadrillage bleu kilométrique UTM/WGS84) et par les secours en montagne, ces coordonnées permettent de mesurer directement des mètres à la règle sur carte.',
      'Le format MGRS regroupe le carré de 100 km par deux lettres suivies des coordonnées Est et Nord de précision réglable (1 m à 10 km).',
    ],
    howItWorks:
      'Entrez une coordonnée lat, lon par ligne pour obtenir sa notation UTM ou MGRS exacte (et inversement au décodage).',
    previewCaption: 'Projection Transverse Mercator WGS84 vers MGRS ou UTM.',
    sampleClear: '48.8566, 2.3522',
    coverImage: heroScoutImg,
    imageAlt: 'Quadrillage métrique UTM / MGRS sur carte topographique',
  },
  navigation_estime: {
    era: 'Topographie scoute · Progression sur le terrain',
    origin: 'Étalonnage du double-pas & estimation horaire',
    group: 'cartography',
    shortHistory:
      'Convertit une suite d’étapes « Azimut / Distance (m) » en nombre exact de doubles-pas (étalon configurable) et en durée estimée.',
    detailedHistory: [
      'Indispensable dans le brouillard, en sous-bois dense ou de nuit, la navigation à l’estime repose sur le maintien du cap à la boussole combiné au comptage de ses doubles-pas.',
      'En réglant la longueur de votre double-pas (par défaut 145 cm) et votre vitesse de marche, l’outil génère la feuille de progression prête à imprimer.',
    ],
    howItWorks:
      'Entrez une étape par ligne au format Azimut, Distance, Repère (ex. 45, 350, Carrefour) ; calcule doubles-pas et minutes par tronçon.',
    previewCaption: 'Feuille de route en doubles-pas et durée estimée.',
    sampleClear: '45, 350, Carrefour Pinède\n120, 600, Pont de pierre',
    coverImage: heroScoutImg,
    imageAlt: 'Boussole et carnet de progression à l’estime',
  },
  itineraire_chronometre: {
    era: '1892 · William Naismith (Scottish Mountaineering Club)',
    origin: 'Plan de marche horaire avec règle de Naismith',
    group: 'cartography',
    shortHistory:
      'Établit un horaire prévisionnel étape par étape à partir d’une heure de départ, d’une vitesse horizontale et du dénivelé positif (D+).',
    detailedHistory: [
      'Formulée en 1892 par l’alpiniste écossais William Naismith, la règle ajoute environ 1 heure de temps d’effort pour chaque tranche de 600 m de dénivelé positif (soit +1 min pour 10 m de D+).',
      'Permet aux chefs de patrouille de tenir leurs points de contrôle horaires et de préparer l’étape suivante.',
    ],
    howItWorks:
      'Indiquez par ligne : Distance(m), D+(m), Nom du point (ex. 1200, 150, Col de la Croix) avec l’heure de départ.',
    previewCaption: 'Calcul automatique des heures de passage selon la règle de Naismith.',
    sampleClear: '1200, 150, Col de la Croix\n850, 40, Refuge du Lac',
    coverImage: heroScoutImg,
    imageAlt: 'Planification horaire d’itinéraire en montagne',
  },
  methode_point_reference: {
    era: 'Opérations & Jeux de piste · Coordonnées masquées',
    origin: 'Décalages métriques ΔNord / ΔEst depuis un amer connu',
    group: 'cartography',
    shortHistory:
      'Encode des coordonnées GPS réelles en déplacements relatifs en mètres (+Nord/-Sud, +Est/-Ouest) depuis un point de référence secret partagé.',
    detailedHistory: [
      'En transmettant uniquement des décalages métriques (« 420 m Nord, 180 m Est »), un organisateur empêche tout intercepteur ne connaissant pas le point de départ d’identifier la position cible.',
      'Le décodeur reconstruit la coordonnée GPS exacte à partir du point de référence configuré dans le bloc.',
    ],
    howItWorks:
      'Saisissez la latitude et la longitude de la cible ; le bloc calcule ΔN et ΔE par rapport au point de référence.',
    previewCaption: 'Masquage de coordonnées GPS par vecteur ΔNord / ΔEst.',
    sampleClear: '48.8604, 2.3548',
    coverImage: heroScoutImg,
    imageAlt: 'Visée de point de référence sur carte topographique',
  },
  trace_gisement_xy: {
    era: 'Topographie analytique · Levé polygonal',
    origin: 'Conversion polaire (Azimut, Distance) → Cartésien (ΔX, ΔY)',
    group: 'cartography',
    shortHistory:
      'Décompose chaque tronçon Azimut° / Distance en composantes Est (ΔX) et Nord (ΔY) et calcule le vecteur direct à vol d’oiseau jusqu’à l’arrivée.',
    detailedHistory: [
      'Utilisé en topographie de camp pour vérifier la fermeture d’un polygone ou localiser directement un point final sur papier millimétré sans tracer tous les arcs intermédiaires.',
      'Chaque ligne affiche les déplacements orthogonaux élémentaires et les coordonnées cumulées depuis l’origine (0, 0).',
    ],
    howItWorks:
      'Entrez Azimut°, Distance(m) par ligne ; calcule ΔX = d·sin(Az), ΔY = d·cos(Az), cumul et gisement global.',
    previewCaption: 'Décomposition vectorielle ΔX/ΔY et calcul du vol d’oiseau.',
    sampleClear: '90, 200\n0, 150',
    coverImage: heroScoutImg,
    imageAlt: 'Relevé vectoriel de gisement et coordonnées cartésiennes',
  },
  balisage_reflexe_nocturne: {
    era: 'Raid de nuit · Signalisation catadioptre',
    origin: 'Codage par couleurs de balises réfléchissantes (1 à 9 pastilles)',
    group: 'encoding',
    shortHistory:
      'Traduit chaque lettre ou chiffre (A–Z et 0–9) en une couleur de balise (Blanc, Rouge, Vert, Orange) accompagnée de 1 à 9 pastilles réfléchissantes.',
    detailedHistory: [
      'En épreuve de nuit à la lampe frontale, quelques catadioptres d’une même couleur fixés sur un tronc suffisent à représenter une lettre ou un chiffre complet sans rien écrire d’explicite.',
      'Les 36 caractères alphanumériques (A–Z puis 0–9) sont répartis sur 4 couleurs haute visibilité numérotées de 1 à 9.',
    ],
    howItWorks:
      'A–I = BLANC 1..9 · J–R = ROUGE 1..9 · S–Z + 0 = VERT 1..9 · 1–9 = ORANGE 1..9 (ou abréviation B/R/V/O).',
    previewCaption: 'Balises réfléchissantes couleur + nombre de pastilles pour piste nocturne.',
    sampleClear: 'NUIT CALME',
    coverImage: maritimeSignalsImg,
    imageAlt: 'Signalisation nocturne et codes couleurs de piste',
  },
  tableau_azimuts_distances: {
    era: 'Navigation de patrouille · Feuille de route normalisée',
    origin: 'Tableau d’étapes à cumul de distance',
    group: 'cartography',
    shortHistory:
      'Met en forme une liste d’étapes brutes sous forme de tableau numéroté aligné avec azimut en degrés, distance, cumul kilométrique et repère visuel.',
    detailedHistory: [
      'Alternatif ou complémentaire au croquis Gilwell, le tableau normalisé facilite le suivi à voix haute par le navigateur pendant qu’un autre éclaireur tient la boussole.',
      'Supporte le réimport inverse vers la liste brute d’étapes.',
    ],
    howItWorks:
      'Entrez une étape par ligne (Azimut, Distance, Repère) ; génère des lignes numérotées tabulées avec distance cumulée.',
    previewCaption: 'Tableau numéroté d’azimuts, distances et cumul.',
    sampleClear: '35, 450, Sentier Est\n110, 300, Calvaire',
    coverImage: heroScoutImg,
    imageAlt: 'Tableau topographique d’itinéraire et boussole',
  },
  semaphore: {
    era: 'Fin XIXe siècle · Télégraphie optique & Marine',
    origin: 'Marine & Scoutisme · Police CTAN semaphor (Vít Zýka)',
    group: 'symbolic',
    shortHistory:
      'Héritier des télégraphes optiques de Claude Chappe, le sémaphore à deux pavillons permet de transmettre à vue d’un poste à l’autre grâce à 8 positions angulaires réparties autour du signaleur.',
    detailedHistory: [
      'Adopté par les marines militaires puis par Robert Baden-Powell dans Scouting for Boys dès 1908, ce code attribue à chaque lettre une paire d’angles multiples de 45° autour du corps.',
      'ScoutRaider intègre la table vectorielle complète ainsi que les 15 variantes typographiques OpenType du paquet CTAN semaphor (pilier, point central, bonhomme × 5 graisses/inclinaisons), incluant les balises numériques ($ … #) et signaux de contrôle (~ . *).',
    ],
    howItWorks:
      'Chaque lettre A–Z correspond à une posture unique des deux bras tenant un pavillon rouge et jaune ; les chiffres 0–9 réutilisent A–J encadrés par les signaux $ et #.',
    previewCaption: 'Postures à deux pavillons (CTAN semaphor · 15 fontes OTF & SVG).',
    sampleClear: 'POSTE NORD 24',
    coverImage: maritimeSignalsImg,
    imageAlt: 'Pavillons de signalisation maritime et télégraphie optique',
    extraLinks: [
      { label: 'CTAN · semaphor', url: 'https://ctan.org/pkg/semaphor' },
      { label: 'dCode · Sémaphore', url: 'https://www.dcode.fr/semaphore-flag' },
    ],
  },
  dancing_men: {
    era: '1903 · Littérature policière (Sherlock Holmes)',
    origin: 'Arthur Conan Doyle · Police GL-DancingMen',
    group: 'symbolic',
    shortHistory:
      'Rendu célèbre par la nouvelle « Les Hommes Dansants » (1903) d’Arthur Conan Doyle, ce chiffre substitue aux lettres des bonshommes bâtons aux bras et jambes articulés, où un drapeau signale la fin de chaque mot.',
    detailedHistory: [
      'Dans l’enquête de Cubitt, Sherlock Holmes décrypte les messages tracés à la craie grâce à l’analyse fréquentielle (en identifiant d’abord la lettre E) et à l’observation des petits fanions tenus à la fin de chaque mot.',
      'ScoutRaider prend en charge le rendu vectoriel SVG fidèle à GL-DancingMen ainsi que la police OTF/TTF directe, avec gestion automatique du drapeau de fin de mot et des chiffres 0–9.',
    ],
    howItWorks:
      'Chaque lettre A–Z devient un bonhomme dansant distinct ; par défaut, la dernière lettre de chaque mot porte un fanion (majuscule dans la police).',
    previewCaption: 'Silhouettes articulées & drapeaux de fin de mot (Sherlock Holmes).',
    sampleClear: 'VIENS ICI',
    coverImage: classicalCaesarImg,
    imageAlt: 'Carnet d’enquête et silhouettes chiffrées à la craie',
    extraLinks: [
      { label: 'FontSpace · GL-DancingMen', url: 'https://www.fontspace.com/gl-dancing-men-font-f4024' },
      { label: 'Boxentriq · Dancing Men', url: 'https://www.boxentriq.com/code-breaking/dancing-men-cipher' },
    ],
  },
  dice_cipher: {
    era: 'Tradition scoute & DiceCipher moderne (CC0 1.0)',
    origin: 'CipherAcademy Origin Matrix (Árpád Lehel Mátyus) & grille 2d6',
    group: 'symbolic',
    shortHistory:
      'Associe la table immuable Origin Matrix à 7 776 lignes indexées par 5 dés (CipherAcademy, CC0 1.0) au chiffrement scout classique par paires de dés à 6 faces.',
    detailedHistory: [
      'Chaque combinaison de 5 dés à 6 faces (de 1,1,1,1,1 = abacus / 000 à 6,6,6,6,6 = zoom / 5ZZ) sélectionne dans l’Origin Matrix une permutation unique des 40 symboles (A–Z, 0–9, ., /, #, @) et des coordonnées 01–40.',
      'Le module propose à la fois l’indexation directe sur une ligne de l’Origin Matrix, la dérivation multi-lignes à 4 chiffres (RRCC sur 12 lancers) inspirée du protocole OTP du livre DiceCipher, et la grille 6×6 classique à paires de dés dessinés en SVG.',
    ],
    howItWorks:
      'Entrez une clé de 5 dés (ex. 1,1,1,1,1), un mot Diceware (ex. abacus) ou un code 3 car. (000) pour chiffrer/déchiffrer vers les coordonnées 01–40 ou en dés 2d6.',
    previewCaption: 'Origin Matrix 7 776 lignes (5 dés) & paires de dés SVG.',
    sampleClear: 'PONT 42',
    coverImage: classicalCaesarImg,
    imageAlt: 'Dés à six faces et grille de chiffrement sur papier',
    extraLinks: [
      { label: 'GitHub · Origin Matrix', url: 'https://github.com/CipherAcademy/dice-cipher-list-official' },
      { label: 'DiceCipher.com', url: 'https://dicecipher.com/' },
    ],
  },
  dorabella: {
    era: '1897 · Angleterre victorienne (Malvern)',
    origin: 'Sir Edward Elgar · Police elgar.ttf (DorabellaCipher)',
    group: 'symbolic',
    shortHistory:
      'Mystérieux billet chiffré composé de 87 symboles ondulants envoyé en juillet 1897 par le compositeur britannique Edward Elgar à son amie Dora Penny (« Dorabella »), resté célèbre parmi les énigmes cryptographiques.',
    detailedHistory: [
      'Les 24 caractères distincts d’Elgar se forment systématiquement de 1, 2 ou 3 demi-cercles orientés selon 8 directions cardinales et diagonales (en confondant I=J et U=V), ce qui leur donne une allure calligraphique continue.',
      'ScoutRaider embarque les courbes vectorielles extraites de la police elgar.ttf (dépôt ShadowWolf387/DorabellaCipher) et permet d’utiliser soit la correspondance directe des 24 signes, soit la clé de substitution proposée dans DorabellaCipher, soit un mot-clé personnalisé.',
    ],
    howItWorks:
      'Chaque lettre A–Z (avec I=J et U=V) est tracée en 1, 2 ou 3 boucles orientées selon 8 directions ; une substitution préalable par clé reste activable.',
    previewCaption: '24 symboles à demi-cercles d’Edward Elgar (SVG & police elgar.ttf).',
    sampleClear: 'DORABELLA',
    coverImage: monasticCistercianImg,
    imageAlt: 'Manuscrit calligraphique à boucles mystérieuses sur papier ancien',
    extraLinks: [
      { label: 'GitHub · DorabellaCipher', url: 'https://github.com/ShadowWolf387/DorabellaCipher' },
      { label: 'Wikipédia · Dorabella Cipher', url: 'https://en.wikipedia.org/wiki/Dorabella_Cipher' },
    ],
  },
  fontana_cipher: {
    era: '~1420 · Renaissance vénitienne',
    origin: 'Giovanni Fontana · Bellicorum instrumentorum liber',
    group: 'symbolic',
    shortHistory:
      'Inventé vers 1420 par l’ingénieur et médecin vénitien Giovanni Fontana pour protéger les schémas de ses automates et engins mécaniques dans son traité illustré.',
    detailedHistory: [
      'Dans le manuscrit Bellicorum instrumentorum liber (conservé à Munich), Fontana consigne ses secrets techniques en utilisant un alphabet géométrique dépouillé où chaque voyelle est un cercle muni d’un trait directionnel.',
      'Conforme aux usages latins du XVe siècle, cet alphabet de 22 glyphes regroupe I/J/Y, U/V, C/K et double U pour W.',
    ],
    howItWorks:
      'Chaque lettre devient un signe tracé en vectoriel SVG (cercles orientés pour A, E, O, U/V, ovale pour I, hampes et angles pour les consonnes).',
    previewCaption: 'Glyphes géométriques du XVe siècle de Giovanni Fontana en SVG.',
    sampleClear: 'secretum de thesauro',
    coverImage: monasticCistercianImg,
    imageAlt: 'Manuscrit médiéval de génie mécanique et écriture chiffrée',
    extraLinks: [
      { label: 'Wikipédia · Giovanni Fontana', url: 'https://en.wikipedia.org/wiki/Giovanni_Fontana_(engineer)' },
    ],
  },
  mandalorian_mandoa: {
    era: '2005 · Univers Star Wars (Mando’a)',
    origin: 'Erikstormtrooper · Police mandalor.ttf (2005)',
    group: 'symbolic',
    shortHistory:
      'Système d’écriture anguleux de la culture mandalorienne (Mando’a), popularisé dans les romans, jeux vidéo et séries Star Wars (The Clone Wars, The Mandalorian).',
    detailedHistory: [
      'Conçue pour évoquer l’aspect martial et géométrique de l’armure beskar, l’écriture mandalorienne adapte chaque lettre latine (A–Z), les chiffres (0–9) et la ponctuation usuelle en traits brisés verticaux et obliques.',
      'ScoutRaider intègre la police originale mandalor.ttf ainsi que ses courbes vectorielles extraites pour garantir un rendu net et imprimable en SVG.',
    ],
    howItWorks:
      'Chaque lettre A–Z et chiffre 0–9 est directement remplacé par son glyphe Mando’a correspondant (majuscules et minuscules partagent le même tracé).',
    previewCaption: 'Glyphes géométriques Mando’a (SVG & police mandalor.ttf).',
    sampleClear: 'THIS IS THE WAY',
    coverImage: templarEsotericImg,
    imageAlt: 'Symboles géométriques gravés inspirés de l’écriture mandalorienne',
    extraLinks: [
      { label: 'dCode · Alphabet Mandalorien', url: 'https://www.dcode.fr/mandalorian-alphabet' },
    ],
  },
  hexahue: {
    era: 'XXIe siècle · Cryptographie visuelle contemporaine',
    origin: 'Josh Cramer · Police couleur COLR hexahue.colr.ttf (Bryndan W. Meyerholt)',
    group: 'symbolic',
    shortHistory:
      'Inventé par Josh Cramer pour le géocaching et les chasses au trésor visuelles, l’alphabet Hexahue remplace chaque caractère par un bloc 2×3 composé de six carrés colorés.',
    detailedHistory: [
      'Les 26 lettres A–Z utilisent toutes des permutations distinctes de six teintes vives (rouge, jaune, vert, cyan, bleu, magenta), tandis que les chiffres 0–9 et la ponctuation utilisent noir, gris et blanc.',
      'Les espaces entre mots peuvent être tracés par un bloc tout noir (« _ », plus lisible sur papier blanc) ou tout blanc (espace standard), fidèlement à la table OpenType COLR/CPAL de hexahue.colr.ttf.',
    ],
    howItWorks:
      'Chaque caractère est codé en une grille de 2 colonnes × 3 lignes de carrés colorés ; l’ordre des 6 couleurs identifie de manière unique la lettre ou le chiffre.',
    previewCaption: 'Blocs chromatiques 2×3 à 6 couleurs (SVG & police couleur).',
    sampleClear: 'HEXAHUE 42',
    coverImage: maritimeSignalsImg,
    imageAlt: 'Pavillons et grilles géométriques polychromes de signalisation',
    extraLinks: [
      { label: 'Boxentriq · Hexahue', url: 'https://www.boxentriq.com/code-breaking/hexahue' },
      { label: 'dCode · Hexahue Cipher', url: 'https://www.dcode.fr/hexahue-cipher' },
    ],
  },
  klingon_piqad: {
    era: '1984–1992 · Univers Star Trek (Klingon Language Institute)',
    origin: 'ChewKeanHo/visuals-fonts-klingon · Polices pIqaD CSUR (HaSta, Mandel, vaHbo)',
    group: 'symbolic',
    shortHistory:
      'Le pIqaD est l’alphabet officiel de la langue klingonne (tlhIngan Hol) créé pour Star Trek puis normalisé dans le ConScript Unicode Registry (U+F8D0–U+F8FF) par le Klingon Language Institute.',
    detailedHistory: [
      'Ses 26 signes correspondent aux phonèmes propres au klingon, incluant les digrammes ch, gh, ng, le trigramme tlh, l’arrêt glottal ’ et les distinctions entre q/Q, D, H, I et S.',
      'ScoutRaider propose les trois styles de la suite visuals-fonts-klingon (HaSta standard, Mandel issu du manuel de 1980, et vaHbo organique) en vectoriel SVG et polices TTF.',
    ],
    howItWorks:
      'Le texte est découpé en phonèmes pIqaD (tlh, ch, gh, ng, puis lettres simples et chiffres 0–9) avant d’être tracé selon le style choisi.',
    previewCaption: 'Écriture pIqaD en trois variantes calligraphiques (HaSta, Mandel, vaHbo).',
    sampleClear: "Qapla'",
    coverImage: templarEsotericImg,
    imageAlt: 'Signes calligraphiques anguleux inspirés de l’alphabet klingon pIqaD',
    extraLinks: [
      { label: 'GitHub · visuals-fonts-klingon', url: 'https://github.com/ChewKeanHo/visuals-fonts-klingon' },
      { label: 'CSUR · Klingon pIqaD', url: 'https://www.evertype.com/standards/csur/klingon.html' },
    ],
  },
  aurebesh: {
    era: '1993–2014 · Univers Star Wars (Stephen Crane / Neale Davidson)',
    origin: 'Polices Aurebesh & Aurebesh Condensed (Neale Davidson, v1.60)',
    group: 'symbolic',
    shortHistory:
      'L’Aurebesh est le principal système d’écriture de la galaxie Star Wars (Aurek, Besh, Cresh…), utilisé dans tous les films, séries et jeux de la saga pour transcrire le Basique galactique.',
    detailedHistory: [
      'En plus des 26 lettres latines, des chiffres 0–9 et de la ponctuation, l’Aurebesh comporte 8 digrammes canoniques (AE, CH, EO, KH, NG, OO, SH, TH) dotés chacun d’un caractère unique.',
      'ScoutRaider intègre la suite complète des 8 polices OTF de Neale Davidson (Standard & Condensée, chacune en Regular, Bold, Italic et Bold Italic) ainsi que leurs tracés SVG vectoriels.',
    ],
    howItWorks:
      'Les lettres A–Z, chiffres 0–9 et digrammes optionnels (AE, CH, EO, KH, NG, OO, SH, TH) sont remplacés par leurs glyphes Aurebesh en style Standard ou Condensé.',
    previewCaption: 'Écriture galactique Aurebesh (A–Z, 0–9 et 8 digrammes en SVG & OTF).',
    sampleClear: 'MAY THE FORCE',
    coverImage: templarEsotericImg,
    imageAlt: 'Glyphes géométriques futuristes de l’alphabet galactique Aurebesh',
    extraLinks: [
      { label: 'Instructables · Movie Codes', url: 'https://www.instructables.com/Movie-Codes/' },
      { label: 'dCode · Aurebesh', url: 'https://www.dcode.fr/aurebesh-alphabet' },
    ],
  },
  star_wars_trade_code: {
    era: '1999–2020 · Univers Star Wars (Fédération du Commerce)',
    origin: 'Police TFGunray-Bold.otf (Ender Smith, CC-0)',
    group: 'symbolic',
    shortHistory:
      'Le Trade Code (ou écriture Neimoidienne de la Fédération du Commerce) apparaît sur les écrans tactiques et consoles des vaisseaux séparatistes dans la prélogie Star Wars.',
    detailedHistory: [
      'Inspiré des glyphes de Nute Gunray et des vaisseaux droïdes, cet alphabet géométrique associe des formes anguleuses compactes aux lettres A–Z, aux chiffres 0–9 et aux parenthèses ().',
      'ScoutRaider embarque la police TFGunray-Bold.otf ainsi que des courbes de Bézier SVG extraites pour un affichage fiable à l’écran comme à l’impression.',
    ],
    howItWorks:
      'Substitution directe 1-pour-1 des lettres A–Z, chiffres 0–9 et parenthèses () vers les glyphes Neimoidiens.',
    previewCaption: 'Glyphes commerciaux Neimoidiens (SVG & police TFGunray-Bold.otf).',
    sampleClear: 'TRADE 42',
    coverImage: templarEsotericImg,
    imageAlt: 'Signes géométriques de l’alphabet commercial Star Wars',
    extraLinks: [
      { label: 'Instructables · Movie Codes', url: 'https://www.instructables.com/Movie-Codes/' },
    ],
  },
  gnommish: {
    era: '2001 · Littérature jeunesse (Artemis Fowl, Eoin Colfer)',
    origin: 'Police Gnommish.ttf (2001)',
    group: 'symbolic',
    shortHistory:
      'Le Gnommish est l’alphabet féerique imaginé par Eoin Colfer pour les messages secrets imprimés en bas de page des romans Artemis Fowl.',
    detailedHistory: [
      'Ses caractères courbes et organiques rappellent des sceaux naturels ou spirales (comme le point final en tourbillon), tandis que la voyelle E se distingue par une barre horizontale basse.',
      'La police couvrant uniquement A–Z et le point (.), le module gère aussi l’association avec un chiffrement numérique complémentaire.',
    ],
    howItWorks:
      'Chaque lettre A–Z et le point (.) sont remplacés par leur glyphe Gnommish correspondant.',
    previewCaption: 'Symboles féeriques Gnommish d’Artemis Fowl (SVG & TTF).',
    sampleClear: 'ARTEMIS.',
    coverImage: templarEsotericImg,
    imageAlt: 'Symboles calligraphiques féeriques inspirés du Gnommish',
    extraLinks: [
      { label: 'Instructables · Movie Codes', url: 'https://www.instructables.com/Movie-Codes/' },
      { label: 'dCode · Gnommish', url: 'https://www.dcode.fr/gnommish-alphabet' },
    ],
  },
  deadspace: {
    era: '2008 · Jeu vidéo & Science-fiction (Dead Space)',
    origin: 'Unitology Script (DeadSpace_Unitology_V2.2.ttf)',
    group: 'symbolic',
    shortHistory:
      'L’écriture Unitologue (Unitology Script) est l’alphabet géométrique sacré conçu pour l’univers de science-fiction Dead Space, composé de points, traits et arcs angulaires.',
    detailedHistory: [
      'Chaque lettre A–Z et chiffre 0–9 (le glyphe « 0 » correspondant au nombre 10 dans le système unitologue) possède une silhouette épurée très lisible une fois gravée sur des panneaux ou tablettes.',
      'La police inclut aussi les signes ? et ! ainsi que trois ligatures spéciales : @ pour le marqueur de double lettre (DBL LTR), $ pour SS et % pour TH.',
    ],
    howItWorks:
      'Chaque lettre A–Z, chiffre 0–9 et symbole (? ! @ $ %) est remplacé par son glyphe Unitologue correspondant.',
    previewCaption: 'Glyphes Unitologues de Dead Space (SVG & DeadSpace_Unitology_V2.2.ttf).',
    sampleClear: 'MARKER 07',
    coverImage: templarEsotericImg,
    imageAlt: 'Symboles géométriques inspirés du script Unitologue Dead Space',
    extraLinks: [
      { label: 'Dead Space Wiki · Unitology script', url: 'https://deadspace.fandom.com/wiki/Unitology_script' },
    ],
  },
  gerudo: {
    era: '1998–2012 · The Legend of Zelda (Ocarina of Time / Hyrule Historia)',
    origin: 'GerudoTypography.ttf (Sarinilli 2012)',
    group: 'symbolic',
    shortHistory:
      'L’écriture Gerudo est l’alphabet cursif et élancé utilisé par la tribu guerrière du désert dans The Legend of Zelda: Ocarina of Time puis repris dans l’ouvrage officiel Hyrule Historia.',
    detailedHistory: [
      'Apparu sur les stèles de la Forteresse Gerudo et du Temple de l’Esprit, ce script dérive librement des tracés de l’alphabet latin en boucles verticales et pointes acérées.',
      'ScoutRaider embarque la police GerudoTypography.ttf de Sarinilli ainsi que les glyphes vectoriels SVG pour A–Z, les chiffres 1 et 5 et la ponctuation (! ? ’ , - .).',
    ],
    howItWorks:
      'Substitution directe 1-pour-1 des lettres A–Z, des chiffres 1 et 5 et des signes (! ? ’ , - .) vers les caractères cursifs Gerudo.',
    previewCaption: 'Alphabet cursif Gerudo (SVG vectoriel & GerudoTypography.ttf).',
    sampleClear: 'NABOORU',
    coverImage: templarEsotericImg,
    imageAlt: 'Symboles calligraphiques cursifs inspirés de l’écriture Gerudo',
    extraLinks: [
      { label: 'dCode · Langage Gerudo', url: 'https://www.dcode.fr/langage-gerudo' },
    ],
  },
  sheikah_botw: {
    era: '2017 · The Legend of Zelda: Breath of the Wild',
    origin: 'BotW_Sheikah.ttf & BotW_Sheikah_Bold.ttf (Sarinilli & Calico Stonewolf)',
    group: 'symbolic',
    shortHistory:
      'L’écriture Sheikah de Breath of the Wild est une typographie modulaire carrée gravée sur les tours, les sanctuaires et la Tablette Sheikah dans tout le royaume d’Hyrule.',
    detailedHistory: [
      'Déchiffré dès les premières bandes-annonces de Breath of the Wild, cet alphabet complet transpose directement les 26 lettres latines et les 10 chiffres 0–9 en glyphes géométriques inscrits dans un carré.',
      'Le jeu inclut aussi deux variantes du sceau de l’Œil Sheikah (~ et `) ainsi que la barre verticale séparatrice (|) et la ponctuation (! - . ?), disponibles ici en graisse Regular et Bold.',
    ],
    howItWorks:
      'Chaque lettre A–Z, chiffre 0–9 et symbole (! - . ? | ~ `) est remplacé par son glyphe carré Sheikah en graisse Regular ou Bold.',
    previewCaption: 'Glyphes carrés Sheikah de Breath of the Wild (Regular & Bold).',
    sampleClear: 'HYRULE 100',
    coverImage: templarEsotericImg,
    imageAlt: 'Symboles géométriques carrés inspirés de la Tablette Sheikah',
    extraLinks: [
      { label: 'dCode · Langage Sheikah', url: 'https://www.dcode.fr/langage-sheikah' },
    ],
  },
  hylian_botw: {
    era: '2013–2023 · ALBW, Breath of the Wild & Tears of the Kingdom',
    origin: 'AlbwBotwHylian-Regular.ttf (Plaguelily 2020)',
    group: 'symbolic',
    shortHistory:
      'Sixième alphabet hylien officiel de Nintendo, introduit dans A Link Between Worlds (2013) puis réutilisé dans Tri Force Heroes, Breath of the Wild et Tears of the Kingdom.',
    detailedHistory: [
      'Contrairement aux syllabaires japonais des opus N64 et GameCube, ce script transpose directement les 26 lettres A–Z de l’alphabet latin en caractères pointus et inclinés.',
      'On le retrouve notamment sur les enseignes de villages, les journaux du Relais des Alpages et les stèles royales d’Hyrule.',
    ],
    howItWorks:
      'Substitution alphabétique directe A–Z vers les 26 glyphes hyliens d’ALBW / Breath of the Wild.',
    previewCaption: 'Sixième alphabet hylien (ALBW, Breath of the Wild, TotK).',
    sampleClear: 'TRIFORCE',
    coverImage: templarEsotericImg,
    imageAlt: 'Caractères angulaires inspirés de l’alphabet hylien moderne',
    extraLinks: [
      { label: 'dCode · Hylian (BotW)', url: 'https://www.dcode.fr/langage-hylian-breath-of-the-wild' },
      { label: 'dCode · Hylian (ALBW)', url: 'https://www.dcode.fr/langage-hylian-a-link-between-worlds' },
    ],
  },
  hylian_ss: {
    era: '2011 · The Legend of Zelda: Skyward Sword',
    origin: 'SSAncientHylian.ttf (Sarinilli 2011)',
    group: 'symbolic',
    shortHistory:
      'Cinquième écriture hylienne officielle, apparue dans Skyward Sword pour orner les temples de la Déesse Hylia et les parchemins de Célesbourg.',
    detailedHistory: [
      'Chronologiquement la plus ancienne écriture hylienne dans la chronologie d’Hyrule, ce script à base anglaise emploie 26 signes distincts mêlant traits verticaux fins et boucles asymétriques.',
      'ScoutRaider propose la transcription SVG vectorielle extraite de SSAncientHylian.ttf ainsi que la police TTF originale.',
    ],
    howItWorks:
      'Chaque lettre A–Z est substituée lettre à lettre par son équivalent hylien de Skyward Sword.',
    previewCaption: 'Ancien hylien céleste de Skyward Sword (A–Z en SVG & TTF).',
    sampleClear: 'SKYWARD',
    coverImage: templarEsotericImg,
    imageAlt: 'Écriture calligraphique céleste inspirée de Skyward Sword',
    extraLinks: [
      { label: 'dCode · Hylian (Skyward Sword)', url: 'https://www.dcode.fr/langage-hylian-skyward-sword' },
    ],
  },
  hylian_tp: {
    era: '2006 · The Legend of Zelda: Twilight Princess (GCN & Wii)',
    origin: 'TPHylian-GCN & TPHylian-Wii (Regular & Bold, 2006)',
    group: 'symbolic',
    shortHistory:
      'Quatrième alphabet hylien de la saga, conçu pour Twilight Princess (2006) dans un style médiéval gothique à empattements triangulaires.',
    detailedHistory: [
      'Particularité célèbre de l’épisode : la version Wii ayant entièrement inversé le monde en miroir pour rendre Link droitier, les textes hyliens du jeu existent en version normale (GameCube GCN) et en version miroir (Wii).',
      'Le module intègre les 4 polices OTF authentiques (GCN Regular/Bold et Wii Miroir Regular/Bold) ainsi que leurs courbes vectorielles SVG pour A–Z, a–z et la ponctuation (! , . : ;).',
    ],
    howItWorks:
      'Substitution directe A–Z, a–z et ponctuation (! , . : ;) selon l’édition choisie (GameCube standard ou Wii inversée en miroir).',
    previewCaption: 'Hylien Twilight Princess en 4 variantes (GCN & Wii Miroir, Regular/Bold).',
    sampleClear: 'Midna',
    coverImage: templarEsotericImg,
    imageAlt: 'Lettrage gothique hylien inspiré de Twilight Princess',
    extraLinks: [
      { label: 'dCode · Hylian (Twilight Princess)', url: 'https://www.dcode.fr/langage-hylian-twilight-princess' },
    ],
  },
  hylian_ww: {
    era: '2002–2005 · The Legend of Zelda: The Wind Waker',
    origin: 'AncientHylian.otf — English Character Set (Nintendo & mdta Design, 2005)',
    group: 'symbolic',
    shortHistory:
      'Écriture sacrée de The Wind Waker (appelée Ancien Hylien), déclinée ici dans l’adaptation alphabétique anglaise/latine complète réalisée par mdta Design en 2005.',
    detailedHistory: [
      'Inspiré des inscriptions anciennes gravées par l’Arbre Mojo, Jabun et le Lion Rouge, ce jeu de caractères offre des glyphes distincts pour les majuscules A–Z, les minuscules a–z, les chiffres 0–9 et la ponctuation complète.',
      'Idéal pour coder des parchemins maritimes ou des cartes au trésor en jeu de piste sans recourir au syllabaire japonais.',
    ],
    howItWorks:
      'Chaque caractère latin (majuscules, minuscules, chiffres 0–9 et ponctuation) est converti en glyphe Ancien Hylien.',
    previewCaption: 'Ancien Hylien (Wind Waker — majuscules, minuscules et chiffres).',
    sampleClear: 'Wind Waker 2005',
    coverImage: templarEsotericImg,
    imageAlt: 'Glyphes maritimes anciens inspirés de The Wind Waker',
    extraLinks: [
      { label: 'dCode · Hylian (Wind Waker)', url: 'https://www.dcode.fr/langage-hylian-the-wind-waker' },
    ],
  },
  hylian_64: {
    era: '1998–2003 · The Legend of Zelda: Ocarina of Time & Majora’s Mask',
    origin: 'Hylian64.ttf (2003)',
    group: 'symbolic',
    shortHistory:
      'Tout premier système d’écriture hylien apparu dans les jeux 3D sur Nintendo 64 (Ocarina of Time et Majora’s Mask), connu sous le nom de Hylian 64.',
    detailedHistory: [
      'Visibles sur les échoppes de la Place du Marché d’Hyrule, du Lac Hylia et de Bourg-Clocher, ces caractères géométriques sont ici adaptés à l’alphabet latin (a–z en minuscules), aux chiffres 0–9 et à 10 signes supplémentaires (, - . / ’ ; = [ \\ ]).',
      'La police Hylian64.ttf n’affectant aucun glyphe aux majuscules, le module normalise automatiquement les lettres en minuscules pour garantir un rendu identique en SVG et en TTF.',
    ],
    howItWorks:
      'Normalise le texte en minuscules (a–z), chiffres 0–9 et signes (, - . / ’ ; = [ \\ ]) puis trace chaque caractère Hylian 64.',
    previewCaption: 'Idéogrammes géométriques Hylian 64 d’Ocarina of Time.',
    sampleClear: 'ocarina 64',
    coverImage: templarEsotericImg,
    imageAlt: 'Caractères géométriques anciens inspirés d’Ocarina of Time',
    extraLinks: [
      { label: 'dCode · Hylien (Ocarina of Time)', url: 'https://www.dcode.fr/langage-hylien-ocarina-of-time' },
    ],
  },
  map_cipher: {
    era: 'XXe siècle · Chiffrement scout à coordonnées',
    origin: 'Code Flèches / Map Cipher (grille 5×6)',
    group: 'symbolic',
    shortHistory:
      'Classique des jeux de piste scouts et carnets d’éclaireurs, le Map Cipher combine une grille 5×6 de type Polybe et une notation graphique en flèches verticales à barbes.',
    detailedHistory: [
      'L’alphabet A–Z est rangé sur 5 lignes de 6 colonnes (A–F sur la ligne 1, jusqu’à Y–Z sur la ligne 5). Pour coder une lettre, on trace une flèche ↑ dont les traits obliques à gauche donnent le numéro de ligne (1–5) et ceux à droite le numéro de colonne (1–6).',
      'La pointe supérieure de la flèche compte pour le premier trait de chaque côté : ainsi A (1,1) est une simple flèche ↑, O (3,3) porte 3 barbes de chaque côté et Z (5,2) porte 5 barbes à gauche et 2 à droite.',
    ],
    howItWorks:
      'Localiser la lettre dans la grille 5×6 (ligne L, colonne C), puis tracer une flèche ↑ avec L barbes à gauche et C barbes à droite.',
    previewCaption: 'Flèches verticales à barbes codant la grille 5×6 (ligne/colonne).',
    sampleClear: 'SCOUT',
    coverImage: heroScoutImg,
    imageAlt: 'Grille de coordonnées et flèches directionnelles de jeu de piste scout',
    extraLinks: [
      { label: 'Instructables · Best Codes 2', url: 'https://www.instructables.com/Best-Codes-2/' },
    ],
  },
  codage_vertical: {
    era: 'XXIe siècle · Calligraphie géométrique & écriture verticale scoute',
    origin: 'Alphabet à un seul trait (Courbes manuscrites / Géométrique droit)',
    group: 'symbolic',
    shortHistory:
      'Inspiré de carnets manuscrits d’éclaireurs, le tracé Vertical utilise un alphabet géométrique à un seul trait construit en carré, pivoté à -90° (ou orienté aléatoirement par lettre) puis étiré en rectangle vertical.',
    detailedHistory: [
      'Chaque lettre ou chiffre est d’abord généré en carré sur une grille 3×5 à un seul trait, pivoté individuellement, puis redimensionné en rectangle vertical à épaisseur de trait constante.',
      'Par défaut, les angles sont adoucis en courbes manuscrites et le texte se lit de gauche à droite en commençant par la dernière ligne du bas sans couper les mots.',
    ],
    howItWorks:
      'Générer chaque lettre en carré, appliquer la rotation (-90° ou aléatoire par lettre), étirer en rectangle vertical avec courbes manuscrites (ou tracé droit en option) et écrire de gauche à droite en commençant par la dernière ligne.',
    previewCaption: 'Lignes G → D depuis le bas · Courbes manuscrites en rectangle vertical.',
    sampleClear: 'SCOUT NORD',
    coverImage: templarEsotericImg,
    imageAlt: 'Écriture géométrique verticale inspirée des carnets d’éclaireurs',
  },
  code_chinois: {
    era: 'XXe siècle · Chiffrement scout classique (Scouts du Canada / dCode)',
    origin: 'Code Chinois / Variante Samouraï (croisillons voyelles × consonnes)',
    group: 'symbolic',
    shortHistory:
      'Grand classique des jeux de piste scouts, le Code Chinois code chaque lettre par un croisillon de barres perpendiculaires rappelant un paquet de traits gravés à la main.',
    detailedHistory: [
      'En version classique, les barres horizontales désignent la voyelle de départ (1=A, 2=E, 3=I, 4=O, 5=U, 6=Y) et les barres verticales comptent combien de consonnes (B C D F G H J K L M N P Q R S T V W X Z) suivent cette voyelle (0 à 5). Une voyelle seule comporte 0 barre dans l’autre sens.',
      'Dans la variante Samouraï (Scouts du Canada), les deux axes sont inversés : les barres verticales donnent la voyelle et les horizontales donnent les consonnes (par exemple 3 verticales + 2 horizontales = K). L’écriture se fait en ligne par défaut, avec une option de rotation globale de −90°.',
      'En option, les chiffres 0–9 peuvent être codés avec la même règle (0 = 0+0, 1–5 = n traits, 6–9 = 1+n−5) entourés d’un cercle distinctif.',
    ],
    howItWorks:
      'Compter les barres de voyelle (A E I O U Y = 1–6) et de consonnes suivantes (0–5) selon le sens choisi (classique ou samouraï), en ligne par défaut (ou pivoté de −90° en option).',
    previewCaption: 'Croisillons de barres à la main · En ligne par défaut (−90° optionnel) · Chiffres optionnels cerclés.',
    sampleClear: 'SCOUT',
    coverImage: heroScoutImg,
    imageAlt: 'Croisillons de barres tracés à la main pour message scout codé',
    extraLinks: [
      { label: 'dCode · Code Chinois', url: 'https://www.dcode.fr/code-chinois' },
    ],
  },
  langues_sennaar: {
    era: '2023 · Jeu vidéo Chants of Sennaar (Rundisc)',
    origin: '5 peuples de la Tour : Dévots, Guerriers, Bardes, Alchimistes, Ermites',
    group: 'symbolic',
    shortHistory:
      'Inspirées des écritures de Chants of Sennaar, ces cinq langues utilisent des idéogrammes conceptuels : ce ne sont pas des codes alphabétiques A–Z, chaque peuple dispose d’un lexique fermé de 32 à 42 mots.',
    detailedHistory: [
      'Contrairement aux chiffrements scouts classiques qui substituent lettre par lettre, chaque étage de la Tour possède sa propre langue logographique avec un vocabulaire très restreint (34 signes chez les Dévots, 36 chez les Guerriers, 42 chez les Bardes, 32 mots + nombres 0–9999 chez les Alchimistes, 32 chez les Ermites).',
      'On ne peut donc pas traduire n’importe quelle phrase libre : il faut composer avec les concepts exacts du peuple choisi (ex. « Nous aimer musique », « Guerriers pas peur mort », « Beauté barde aimer ? »). Les mots français hors lexique sont signalés en ambre [? mot] afin de guider la reformulation.',
      'La grammaire varie aussi selon le peuple : redoublement du pluriel chez les Dévots, pluriel antéposé et absence de pronoms je/tu chez les Guerriers, ordre Objet–Sujet–Verbe (OSV) et barre supérieure continue (shirorekha) chez les Bardes, numération en 4 quadrants (type cistercien) chez les Alchimistes.',
    ],
    howItWorks:
      'Choisir l’un des 5 peuples de la Tour, rédiger une phrase simple en utilisant les 32 à 42 concepts listés dans l’Index de chiffrage intégré, et respecter la grammaire propre à ce peuple (les mots hors vocabulaire restent visibles entre crochets [? mot]).',
    previewCaption: 'Idéogrammes vectoriels authentiques · Lexique fermé de 32 à 42 concepts par peuple (pas d’alphabet A–Z).',
    sampleClear: 'Nous aimer musique',
    coverImage: templarEsotericImg,
    imageAlt: 'Idéogrammes gravés des cinq peuples de la Tour de Sennaar',
    extraLinks: [
      {
        label: 'Wiki Chants of Sennaar · Toutes les phrases du jeu',
        url: 'https://chantsofsennaar.miraheze.org/wiki/All_sentences_in_game',
      },
    ],
  },
};

function mapManifestGroup(moduleId: string): Exclude<MarketplaceCategoryGroup, 'all'> {
  const manifest = getDiscoveredManifest(moduleId);
  const info = MODULE_INFO_MAP[moduleId];
  const family = String(manifest?.family || '').toLowerCase();
  if (
    family === 'substitution' ||
    family === 'symbolic' ||
    family === 'numeric' ||
    family === 'polyalphabetic' ||
    family === 'encoding' ||
    family === 'cartography'
  ) {
    return family as Exclude<MarketplaceCategoryGroup, 'all'>;
  }
  const cat = info?.category;
  const cap = info?.dataCapability;
  if (cap === 'numeric') return 'numeric';
  if (cap === 'symbolic_visual') return 'symbolic';
  if (cat === 'ign_map' || cat === 'graphic' || cap === 'map_overview' || cap === 'map_path' || cap === 'elevation_profile') {
    return 'cartography';
  }
  return 'substitution';
}

function buildFallbackHistoryProfile(moduleId: string): ModuleHistoricalProfile {
  const manifest = getDiscoveredManifest(moduleId);
  const info = MODULE_INFO_MAP[moduleId];
  const group = mapManifestGroup(moduleId);
  const label = String(manifest?.label || manifest?.name || info?.label || moduleId);
  const shortDesc = String(
    manifest?.shortDesc || manifest?.description || info?.shortDesc || `Module de chiffrement ${label}.`,
  );
  const rules =
    typeof manifest?.pedagogy?.rules_explanation === 'string' && manifest.pedagogy.rules_explanation
      ? manifest.pedagogy.rules_explanation
      : shortDesc;
  const coverImage =
    group === 'symbolic'
      ? templarEsotericImg
      : group === 'numeric'
        ? monasticCistercianImg
        : group === 'encoding'
          ? maritimeSignalsImg
          : group === 'substitution'
            ? classicalCaesarImg
            : heroScoutImg;

  return {
    era: String(manifest?.pedagogy?.era || 'Module autonome importé'),
    origin: String(manifest?.pedagogy?.origin || manifest?.author || 'Dossier src/modules/'),
    group,
    shortHistory: shortDesc,
    detailedHistory: [
      String(manifest?.description || shortDesc),
      `Module chargé automatiquement depuis src/modules/${getDiscoveredModuleFolder(moduleId)}/ avec son manifeste et ses ressources locales.`,
    ],
    howItWorks: rules,
    previewCaption: `${label} · Aperçu généré depuis manifest.json.`,
    sampleClear: String(manifest?.sampleClear || 'SCOUT RAIDER 42'),
    coverImage,
    imageAlt: `Illustration du module ${label}`,
    extraLinks: Array.isArray(manifest?.links) ? manifest.links : undefined,
  };
}

const FALLBACK_PROFILE_CACHE = new Map<string, ModuleHistoricalProfile>();

export const MODULE_HISTORY_CATALOG: Record<ImplementedModuleId, ModuleHistoricalProfile> = new Proxy(
  CURATED_MODULE_HISTORY_CATALOG as Record<ImplementedModuleId, ModuleHistoricalProfile>,
  {
    get(target, prop) {
      if (typeof prop === 'symbol') return Reflect.get(target, prop);
      if (Object.prototype.hasOwnProperty.call(target, prop)) {
        return target[prop];
      }
      const cached = FALLBACK_PROFILE_CACHE.get(prop);
      if (cached) return cached;
      const generated = buildFallbackHistoryProfile(prop);
      FALLBACK_PROFILE_CACHE.set(prop, generated);
      return generated;
    },
    has(target, prop) {
      if (typeof prop === 'symbol') return Reflect.has(target, prop);
      return (
        Object.prototype.hasOwnProperty.call(target, prop) ||
        Boolean(getDiscoveredManifest(prop) || MODULE_INFO_MAP[prop])
      );
    },
  },
);

export function getMergedLinksForModule(moduleId: ImplementedModuleId): CatalogLink[] {
  const catalogLinks = getCatalogLinksForModule(moduleId);
  const extra = MODULE_HISTORY_CATALOG[moduleId]?.extraLinks ?? [];
  const seen = new Set<string>();
  const out: CatalogLink[] = [];
  for (const link of [...catalogLinks, ...extra]) {
    if (!link?.url || seen.has(link.url)) continue;
    seen.add(link.url);
    out.push(link);
  }
  return out;
}

// ─── Chronology helpers (used by marketplace sorting) ────────────────────────
const ROMAN_VALUES: Record<string, number> = { I: 1, V: 5, X: 10 };

function parseRomanCentury(roman: string): number | null {
  const upper = roman.toUpperCase();
  if (!/^[IVX]+$/.test(upper)) return null;
  let total = 0;
  for (let i = 0; i < upper.length; i++) {
    const curr = ROMAN_VALUES[upper[i]] ?? 0;
    const next = ROMAN_VALUES[upper[i + 1]] ?? 0;
    total += curr < next ? -curr : curr;
  }
  return total >= 1 && total <= 30 ? total : null;
}

/**
 * Extracts a signed creation/origin year from a module's `era` string (and optional keywords).
 * Returns negative years for BCE (av. J.-C.), positive years for CE, or `null` when undated.
 */
export function parseEraToYear(era?: string, keywords?: string[]): number | null {
  if (era) {
    const cleaned = era
      .replace(/\bRFC\s*\d+\b/gi, '')
      .replace(/\bISO[-\s]*\d+\b/gi, '')
      .replace(/\bWGS\s*\d+\b/gi, '')
      .replace(/\bBase\s*\d+\b/gi, '')
      .replace(/\bCC0\s*[\d.]+\b/gi, '')
      .replace(/\bUTF-\d+\b/gi, '')
      .replace(/\bGPX\s*[\d.]*\b/gi, '')
      .trim();

    const primarySegment = cleaned.split('·')[0]?.trim() || cleaned;
    const segments = primarySegment !== cleaned ? [primarySegment, cleaned] : [cleaned];

    for (const seg of segments) {
      const yearRegex = /(?:^|[^0-9])(\d{3,4})s?(?=$|[^0-9])/g;
      const yearMatch = yearRegex.exec(seg);
      if (yearMatch) {
        const y = parseInt(yearMatch[1], 10);
        if (y >= 100 && y <= 3500) {
          const tail = seg.slice(yearMatch.index + yearMatch[0].length);
          const isBce =
            /^\s*av\.\s*J\.-C\./i.test(tail) ||
            /^\s*(?:s\.|siècles?)?\s*[–-]\s*(?:\d{3,4}|[IVX]+(?:er|e|ème)?)\s*(?:s\.|siècles?)?\s*av\.\s*J\.-C\./i.test(tail);
          return isBce ? -y : y;
        }
      }

      const centuryRegex = /\b(Fin|Début|Milieu)?\s*([IVX]+)(?:er|e|ème)\b/i;
      const centMatch = centuryRegex.exec(seg);
      if (centMatch) {
        const modWord = (centMatch[1] || '').toLowerCase();
        const century = parseRomanCentury(centMatch[2]);
        if (century !== null) {
          const tail = seg.slice(centMatch.index + centMatch[0].length);
          const isBce =
            /^\s*(?:s\.|siècles?)?\s*av\.\s*J\.-C\./i.test(tail) ||
            /^\s*(?:s\.|siècles?)?\s*[–-]\s*[IVX]+(?:er|e|ème)?\s*(?:s\.|siècles?)?\s*av\.\s*J\.-C\./i.test(tail);
          if (isBce) {
            const base = -(century * 100 - 50);
            if (modWord === 'fin') return -(century * 100 - 85);
            if (modWord === 'début') return -(century * 100 - 15);
            return base;
          }
          if (century === 21) return 2015;
          const base = century * 100 - 50;
          if (modWord === 'fin') return century * 100 - 15;
          if (modWord === 'début') return century * 100 - 85;
          return base;
        }
      }

      const low = seg.toLowerCase();
      if (/\bantiquit|rome antique|gr[eè]ce antique\b/.test(low)) return -400;
      if (/\bpr[eé]colonial\b/.test(low)) return 1350;
      if (/\bmoyen\s*[aâ]ge|m[eé]di[eé]val\b/.test(low)) return 1150;
      if (/\brenaissance\b/.test(low)) return 1530;
      if (/\bguerre de s[eé]cession\b/.test(low)) return 1862;
      if (/\bvictorien/.test(low)) return 1870;
      if (/\bpremi[eè]re guerre\b/.test(low)) return 1916;
      if (/\bseconde guerre\b/.test(low)) return 1942;
      if (/(?:^|[^a-zà-ÿ])[eé]poque moderne\b/.test(low)) return 1700;
      if (/\bcontemporain/.test(low)) return 1995;
    }
  }

  if (keywords && keywords.length > 0) {
    const joined = keywords.join(' ').toLowerCase();
    if (/\bantiquit|\bantique\b/.test(joined)) return -400;
    if (/\bprecolombien\b/.test(joined)) return -300;
    if (/\bmedieval\b/.test(joined)) return 1150;
    if (/\brenaissance\b/.test(joined)) return 1530;
  }

  return null;
}

const CHRONOLOGY_YEAR_CACHE = new Map<string, number | null>();

export function getModuleChronologyYear(moduleId: ImplementedModuleId): number | null {
  if (CHRONOLOGY_YEAR_CACHE.has(moduleId)) {
    return CHRONOLOGY_YEAR_CACHE.get(moduleId) ?? null;
  }
  const profile = MODULE_HISTORY_CATALOG[moduleId];
  const manifest = getDiscoveredManifest(moduleId);
  const kw = Array.isArray(manifest?.keywords) ? manifest.keywords.map(String) : undefined;
  const year = parseEraToYear(profile?.era, kw);
  CHRONOLOGY_YEAR_CACHE.set(moduleId, year);
  return year;
}
