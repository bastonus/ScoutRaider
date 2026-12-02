import {
  IMPLEMENTED_MODULES,
  getCipherNature,
  type CipherNature,
  type ImplementedModuleId,
  type ImplementedModuleInfo,
} from './ModuleEngine';
import { SCOUT_CODES_CATALOG, type CatalogEntry } from '../modules/plannedCatalog';

export type ManifestFamilyId =
  | 'substitution'
  | 'symbolic'
  | 'polyalphabetic'
  | 'numeric'
  | 'encoding'
  | 'cartography';

export interface ManifestMetadata {
  id: string;
  family?: ManifestFamilyId;
  keywords?: string[];
  data_capability?: string;
}

export interface CompanionFamilyDefinition {
  id: ManifestFamilyId | 'all';
  label: string;
  shortDesc: string;
}

export const COMPANION_FAMILIES: CompanionFamilyDefinition[] = [
  {
    id: 'all',
    label: 'Toutes familles',
    shortDesc: 'Tous les outils cryptographiques et topographiques disponibles.',
  },
  {
    id: 'substitution',
    label: 'Décalages & Substitutions',
    shortDesc: 'Avocat, Cassis, César/ROT13, Atbash, Affine, Alphabet grec.',
  },
  {
    id: 'symbolic',
    label: 'Grilles & Symboles ésotériques',
    shortDesc: 'Templiers, Pigpen/Wizpen, Tengwar, Noir Parler, Cirth, Runes, Ogham.',
  },
  {
    id: 'polyalphabetic',
    label: 'Polyalphabétiques & Transposition',
    shortDesc: 'Vigenère, Playfair, Bifide, Polybe, ADFGVX, Scytale, Rail Fence.',
  },
  {
    id: 'numeric',
    label: 'Numération & Chiffres',
    shortDesc: 'Cistercien, Maya, Romains, A1Z26, César numérique, Mot-clé 10, Complément à 9, Horloge, Majeur.',
  },
  {
    id: 'encoding',
    label: 'Informatique, Radio & Tactile',
    shortDesc: 'Binaire, Hex/ASCII, Base32/64, Bacon, Morse, T9, Tap Code, Braille.',
  },
  {
    id: 'cartography',
    label: 'Signalisation & Topographie',
    shortDesc: 'Maritime OTAN, Fanions, Gilwell, Profil altimétrique, Cartouche, Carte.',
  },
];

export type NatureFilterId = 'all' | 'algorithmic' | 'graphic';

export const NATURE_FILTERS: Array<{ id: NatureFilterId; label: string }> = [
  { id: 'all', label: 'Tous types' },
  { id: 'algorithmic', label: 'Algorithmiques' },
  { id: 'graphic', label: 'Graphiques' },
];

export function formatNatureLabel(nature: CipherNature): string {
  if (nature === 'algorithmic') return 'Algorithmique';
  if (nature === 'graphic') return 'Graphique';
  return 'Topographie';
}

export function formatCapabilityShortLabel(
  cap: ImplementedModuleInfo['dataCapability'],
): string {
  if (cap === 'alphabetic') return 'Alphabétique';
  if (cap === 'numeric') return 'Numérique';
  if (cap === 'alphanumeric') return 'Alphanumérique';
  if (cap === 'symbolic_visual') return 'Visuel / SVG';
  return 'Topographie';
}

export { getCipherNature };

export type CapabilityFilterId =
  | 'all'
  | 'alphabetic'
  | 'numeric'
  | 'alphanumeric'
  | 'symbolic_visual'
  | 'cartography';

export const CAPABILITY_FILTERS: Array<{ id: CapabilityFilterId; label: string }> = [
  { id: 'all', label: 'Toutes capacités' },
  { id: 'alphabetic', label: 'Alphabétique' },
  { id: 'numeric', label: 'Numérique' },
  { id: 'alphanumeric', label: 'Alphanumérique' },
  { id: 'symbolic_visual', label: 'Visuel & SVG' },
  { id: 'cartography', label: 'Cartographie & Terrain' },
];

export function matchesCapabilityFilter(
  cap: ImplementedModuleInfo['dataCapability'],
  filter: CapabilityFilterId,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'cartography') {
    return cap === 'map_path' || cap === 'elevation_profile' || cap === 'map_overview';
  }
  return cap === filter;
}

const rawManifestModules = import.meta.glob('../modules/*/manifest.json', {
  eager: true,
}) as Record<string, { default?: ManifestMetadata } & ManifestMetadata>;

const VIRTUAL_FALLBACK_MANIFESTS: Record<string, ManifestMetadata> = {
  texte_clair: {
    id: 'texte_clair',
    family: 'cartography',
    keywords: ['redaction', 'narration', 'consignes', 'roadbook', 'clair'],
  },
  carte_simple: {
    id: 'carte_simple',
    family: 'cartography',
    keywords: ['topographie', 'carte', 'terrain', 'secteur', 'reperage'],
  },
};

const BROAD_KEYWORDS = new Set([
  'svg',
  'unicode',
  'alphabetique',
  'numerique',
  'alphanumerique',
  'historique',
  'reversible',
  'antique',
  'scout-classique',
  'ecriture',
  'police',
  'classique',
  'ludique',
]);

const KEYWORD_LABELS: Record<string, string> = {
  'decalage-alphabetique': 'décalage alphabétique',
  'decalage-fixe': 'décalage fixe',
  'cle-lettre-chiffre': 'clé lettre=chiffre',
  'cle-alphabetique': 'clé alphabétique',
  'cle-numerique': 'clé numérique',
  'cle-secrete': 'clé secrète',
  'mot-cle': 'mot-clé',
  'substitution': 'substitution',
  'substitution-chiffres': 'substitution chiffres',
  'monoalphabetique': 'monoalphabétique',
  'polyalphabetique': 'polyalphabétique',
  'grille-9-cases': 'grille 9 cases',
  'ordre-historique': 'ordre historique',
  'points-diacritiques': 'points diacritiques',
  'carre-coordonnees': 'carré coordonnées',
  'grille-5x5': 'grille 5×5',
  'grille-6x6': 'grille 6×6',
  'coordonnees': 'coordonnées',
  'fractionnement': 'fractionnement',
  'transposition': 'transposition',
  'geometrique': 'géométrique',
  'esoterique': 'ésotérique',
  'maconnique': 'maçonnique',
  'symbolique': 'symbolique',
  'gravure': 'gravure',
  'base-puissance-2': 'base puissance 2',
  'base-16': 'base 16',
  'ascii-utf8': 'ASCII / UTF-8',
  'octets': 'octets',
  'informatique': 'informatique',
  'encodage': 'encodage',
  'bilitere': 'bilitère',
  'steganographie': 'stéganographie',
  'signalisation': 'signalisation',
  'points-traits': 'points & traits',
  'points-relief': 'points en relief',
  'points-barres': 'points & barres',
  'pavillons': 'pavillons',
  'telegraphie': 'télégraphie',
  'optique': 'optique',
  'sonore': 'sonore',
  'numeration': 'numération',
  'glyphique': 'glyphique',
  'monastique': 'monastique',
  'vigesimal': 'vigésimal',
  'horaires': 'horaires',
  'cadran': 'cadran',
  'rang-alphabetique': 'rang alphabétique',
  'miroir': 'miroir',
  'involutif': 'involutif',
  'topographie': 'topographie',
  'orientation': 'orientation',
  'azimut': 'azimut',
  'relief': 'relief',
  'altitude': 'altitude',
  'echelle': 'échelle',
  'terrain': 'terrain',
  'carte': 'carte',
  'svg': 'vectoriel SVG',
  'unicode': 'Unicode',
  'phonetique': 'phonétique',
  'reversible': 'réversible',
  'numerique': 'numérique',
  'alphabetique': 'alphabétique',
  'alphanumerique': 'alphanumérique',
  'tolkien': 'Tolkien / Terre du Milieu',
  'elfique': 'elfique',
  'calligraphie': 'calligraphie',
  'diacritiques': 'diacritiques',
  'anneau-unique': 'Anneau Unique',
  'runes': 'runes',
  'nordique': 'nordique',
  'celtique': 'celtique',
  'francais': 'français',
  'colonnes': 'colonnes',
  'grille': 'grille',
  'spirale': 'spirale',
  'zigzag': 'zigzag',
  'digrammes': 'digrammes',
  'quatre-carres': 'quatre carrés',
  'trifide': 'trifide',
  'delastelle': 'Delastelle',
  'cube-3x3x3': 'cube 3×3×3',
  'clavier': 'clavier',
  'azerty': 'AZERTY',
  'qwerty': 'QWERTY',
  'decalage': 'décalage',
  'sur-chiffrement': 'sur-chiffrement',
  'pipeline': 'chaînage / pipeline',
  'combinaison': 'combinaison',
  'multi-etapes': 'multi-étapes',
  'livre-cle': 'livre-clé',
  'initiales': 'initiales',
  'numeros-mots': 'numéros de mots',
  'homophonique': 'homophonique',
  'historique': 'historique',
  'ottendorf': 'Ottendorf',
  'ligne-mot-lettre': 'ligne:mot:lettre',
  'acrostiche': 'acrostiche',
  'mots-porteurs': 'mots porteurs',
  'dissimulation': 'dissimulation',
  'position-lettre': 'position de lettre',
  'vernam': 'Vernam',
  'masque-jetable': 'masque jetable',
  'modulo-26': 'modulo 26',
  'cle-longue': 'clé longue',
  'tritheme': 'Trithème',
  'ave-maria': 'Ave Maria',
  'latin': 'latin',
  'substitution-mots': 'substitution de mots',
  'renaissance': 'Renaissance',
  'bibliotheque': 'bibliothèque',
  'cotes': 'cotes',
  'indexation': 'indexation',
  'dewey': 'Dewey',
  'scouting': 'scoutisme',
  'star-wars': 'Star Wars',
  'langue-fictive': 'langue fictive',
  'imaginaire': 'imaginaire',
  'tatooine': 'Tatooine',
  'lexique': 'lexique',
  'gps': 'GPS',
  'open-location-code': 'Open Location Code',
  'geocodage': 'géocodage',
  'mgrs': 'MGRS',
  'utm': 'UTM',
  'wgs84': 'WGS84',
  'estime': 'navigation à l’estime',
  'double-pas': 'doubles-pas',
  'allure': 'allure',
  'naismith': 'règle de Naismith',
  'horaire': 'horaire',
  'marche': 'marche',
  'denivele': 'dénivelé',
  'roadbook': 'roadbook',
  'point-reference': 'point de référence',
  'decalage-metrique': 'décalage métrique',
  'secret': 'secret',
  'gisement': 'gisement',
  'vecteur': 'vecteur',
  'cartesien': 'cartésien',
  'nuit': 'nuit',
  'balisage': 'balisage',
  'catadioptre': 'catadioptre',
  'couleurs': 'couleurs',
  'piste': 'piste',
  'tableau': 'tableau',
  'distances': 'distances',
  'clair': 'texte clair',
  'redaction': 'rédaction',
  'narration': 'narration',
  'consignes': 'consignes',
  'reperage': 'repérage',
  'militaire': 'militaire',
  'mathematique': 'mathématique',
  'modulaire': 'modulaire',
  'alphabet': 'alphabet',
  'securite': 'sécurité',
  'antique': 'antique',
  'transport': 'transport',
  'tactile': 'tactile',
  'chiffres': 'chiffres',
  'nombres': 'nombres',
  'additif': 'additif',
  'canonique': 'canonique',
  'jeu-de-piste': 'jeu de piste',
  'multi-tap': 'multi-tap',
  'calcul': 'calcul',
  'nautique': 'nautique',
  'otan': 'OTAN',
  'radio': 'radio',
  'international': 'international',
  'traits': 'traits',
  'croix': 'croix',
  'tableau-croise': 'tableau croisé',
  'mnemotechnie': 'mnémotechnie',
  'consonnes': 'consonnes',
  'compact': 'compact',
  'traits-partages': 'traits partagés',
  'scout-classique': 'scout classique',
  'semaphore': 'sémaphore',
  'dancing': 'hommes dansants',
  'sherlock': 'Sherlock Holmes',
  'ludique': 'ludique',
  'dice': 'dés',
  'des': 'dés',
  'matrix': 'matrice',
  'otp': 'masque jetable (OTP)',
  'dorabella': 'Dorabella',
  'elgar': 'Edward Elgar',
  'musique': 'musique',
  'fontana': 'Giovanni Fontana',
  'moyen-age': 'Moyen Âge',
  'manuscrit': 'manuscrit',
  'mandalorien': 'Mandalorien',
  'mandoa': 'Mando’a',
  'hexahue': 'Hexahue',
  'chromatique': 'chromatique',
  'klingon': 'Klingon',
  'piqad': 'pIqaD',
  'star-trek': 'Star Trek',
  'aurebesh': 'Aurebesh',
  'trade-code': 'Trade Code',
  'neimoidien': 'Neimoidien',
  'gunray': 'TF Gunray',
  'gnommish': 'Gnommish',
  'artemis-fowl': 'Artemis Fowl',
  'deadspace': 'Dead Space',
  'unitologie': 'Unitologie',
  'unitology': 'Unitology',
  'alphabet-fictif': 'alphabet fictif',
  'sci-fi': 'science-fiction',
  'map-cipher': 'Map Cipher',
  'fleches': 'flèches',
  'code-chinois': 'Code Chinois',
  'chinois': 'Chinois',
  'samourai': 'Samouraï',
  'voyelles': 'voyelles',
  'batons': 'bâtons',
  'croisillons': 'croisillons',
  'gerudo': 'Gerudo',
  'sheikah': 'Sheikah',
  'hylian': 'Hylian',
  'hylien': 'Hylien',
  'zelda': 'The Legend of Zelda',
  'botw': 'Breath of the Wild',
  'albw': 'A Link Between Worlds',
  'skyward-sword': 'Skyward Sword',
  'twilight-princess': 'Twilight Princess',
  'wind-waker': 'The Wind Waker',
  'ocarina-of-time': 'Ocarina of Time',
  '14-segments': '14 segments',
  '32-bits': '32 bits',
  '5-bits': '5 bits',
  '7-segments': '7 segments',
  'a1z26': 'A1Z26',
  'abacus': 'abaque / boulier',
  'abjad': 'abjad',
  'abugida': 'abugida',
  'adfgvx': 'ADFGVX',
  'advent': 'bougies de l’Avent',
  'afficheur': 'afficheur LED',
  'affine': 'affine',
  'afrique': 'Afrique',
  'alberti': 'Alberti',
  'alchimie': 'alchimie',
  'alphabet-grec': 'alphabet grec',
  'alphabet-invente': 'alphabet inventé',
  'alt-codes': 'ALT-Codes',
  'amerique': 'Amérique',
  'amers': 'amers',
  'ami': 'codage AMI',
  'anamorphose': 'anamorphose',
  'anatolie': 'Anatolie',
  'angles': 'angles',
  'arabe': 'arabe',
  'arameen': 'araméen',
  'arbre': 'arbre de décision',
  'arnold': 'Benedict Arnold',
  'ascii85': 'ASCII85',
  'asie': 'Asie',
  'asie-sud-est': 'Asie du Sud-Est',
  'astronomie': 'astronomie',
  'asymetrique': 'asymétrique',
  'atbash': 'Atbash',
  'atomes': 'atomes',
  'autoclave': 'Autoclave',
  'avions': 'avions',
  'avocat': 'Avocat',
  'baal': 'Baal',
  'babylonien': 'babylonien',
  'backslash': 'Backslash',
  'bacon': 'Francis Bacon',
  'barbules': 'barbules météo',
  'barres': 'barres',
  'base-10': 'base 10',
  'base-25': 'base 25',
  'base-26': 'base 26',
  'base-36': 'base 36',
  'base-37': 'base 37',
  'base-60': 'base 60',
  'base-7': 'base 7',
  'base100': 'Base100',
  'base32': 'Base32',
  'base45': 'Base45',
  'base62': 'Base62',
  'base64': 'Base64',
  'base65536': 'Base65536',
  'base85': 'Base85',
  'base91': 'Base91',
  'base92': 'Base92',
  'baudot': 'Baudot',
  'bazeries': 'Bazeries',
  'bcd': 'décimal codé binaire (BCD)',
  'beale': 'Beale',
  'beaufort': 'Beaufort',
  'bellaso': 'Bellaso',
  'bifide': 'Bifide',
  'binaire': 'binaire',
  'biometrique': 'liste biométrique',
  'boucle': 'boucle fermée',
  'bouddhisme': 'bouddhisme',
  'bougies': 'bougies',
  'boulier': 'boulier',
  'brahmique': 'brahmique',
  'braille': 'Braille',
  'bubble-babble': 'Bubble Babble',
  'calendrier': 'calendrier',
  'cartes': 'jeu de cartes',
  'cassis': 'Cassis',
  'caucase': 'Caucase',
  'cesar': 'César',
  'chaocipher': 'Chaocipher',
  'chappe': 'télégraphe Chappe',
  'chimie': 'chimie',
  'chuck-norris': 'unaire Chuck Norris',
  'cirth': 'Cirth',
  'cistercien': 'cistercien',
  'classique': 'classique',
  'code-39': 'Code 39',
  'code-barres': 'code-barres',
  'code-talkers': 'Code Talkers',
  'commercial': 'commercial',
  'complement-9': 'complément à 9',
  'comptable': 'comptable',
  'controle': 'caractères de contrôle',
  'courbes': 'courbes',
  'covenant': 'Covenant',
  'crockford': 'Crockford',
  'crypt': 'crypt()',
  'cryptographie': 'cryptographie',
  'cuneiforme': 'cunéiforme',
  'cylindre': 'cylindre',
  'd3': 'D3',
  'decabit': 'Decabit',
  'decalage-progressif': 'décalage progressif',
  'decision': 'décision',
  'derivation-cle': 'dérivation de clé',
  'detroit': 'Détroit',
  'diffie-hellman': 'Diffie-Hellman',
  'disney': 'Disney',
  'disque-chiffrant': 'disque chiffrant',
  'dni': 'D’ni',
  'domino': 'domino',
  'dotsies': 'Dotsies',
  'double-six': 'double-six',
  'duploye': 'Duployé',
  'dynamique': 'dynamique',
  'ebcdic': 'EBCDIC',
  'echappement': 'échappement',
  'ecriture': 'écriture',
  'egypte': 'Égypte',
  'electronique': 'électronique',
  'elements': 'éléments chimiques',
  'emoji': 'émoji',
  'empreinte': 'empreinte',
  'enigma': 'Enigma',
  'enigme': 'énigme',
  'entiers': 'entiers',
  'europe': 'Europe',
  'excess-3': 'Excess-3',
  'exclusion': 'exclusion',
  'fanions': 'fanions',
  'fantasy': 'fantasy',
  'ferroviaire': 'ferroviaire',
  'flore': 'flore',
  'flux': 'chiffrement par flux',
  'frequences': 'fréquences',
  'futhorc': 'Futhorc',
  'gandhara': 'Gandhara',
  'geek': 'geek',
  'geodesie': 'géodésie',
  'gestes': 'gestes',
  'gilwell': 'Gilwell',
  'godel': 'Gödel',
  'grandpre': 'Grandpré',
  'graphe': 'graphe',
  'gray': 'code de Gray',
  'grec': 'grec',
  'grille-5x6': 'grille 5×6',
  'gromark': 'Gromark',
  'gronsfeld': 'Gronsfeld',
  'hachage': 'hachage',
  'halo': 'Halo',
  'hebreu': 'hébreu',
  'hexadecimal': 'hexadécimal',
  'hieroglyphes': 'hiéroglyphes',
  'hill': 'Hill',
  'himalaya': 'Himalaya',
  'hmac': 'HMAC',
  'horloge': 'horloge',
  'huttese': 'Huttese',
  'ibm': 'IBM',
  'ideogrammes': 'idéogrammes',
  'idna': 'IDNA',
  'iec-60062': 'IEC 60062',
  'imperial': 'impérial',
  'impulsions': 'impulsions',
  'inde': 'Inde',
  'indiana-jones': 'Indiana Jones',
  'indienne': 'Indienne',
  'indonesie': 'Indonésie',
  'iso-16388': 'ISO 16388',
  'ita2': 'ITA2',
  'itineraire': 'itinéraire',
  'japonais': 'japonais',
  'javascript': 'JavaScript',
  'jefferson': 'Thomas Jefferson',
  'jeu-video': 'jeu vidéo',
  'jis': 'clavier JIS',
  'k6': 'K6',
  'kana': 'kana',
  'kanji': 'kanji',
  'kartrak': 'KarTrak',
  'katakana': 'katakana',
  'kenny': 'Kenny',
  'keycode': 'keyCode',
  'kix': 'KIX',
  'kryptos': 'Kryptos',
  'lambert': 'Lambert',
  'langue-construite': 'langue construite',
  'langues': 'langues',
  'leb128': 'LEB128',
  'led': 'LED',
  'leetspeak': 'Leetspeak',
  'letterwaarde': 'Letterwaarde',
  'logigramme': 'logigramme',
  'logique': 'logique',
  'logographique': 'logographique',
  'lspk90': 'LSPK90',
  'lune': 'Lune',
  'macos': 'macOS',
  'manchester': 'Manchester',
  'manuel-de-codage': 'Manuel de Codage',
  'maras-eye': 'Mara’s Eye',
  'maritime': 'maritime',
  'matrice': 'matrice',
  'maya': 'maya',
  'mccormick': 'McCormick',
  'md4': 'MD4',
  'md5': 'MD5',
  'medieval': 'médiéval',
  'mediterranee': 'Méditerranée',
  'mesoamerique': 'Mésoamérique',
  'mesopotamie': 'Mésopotamie',
  'meteo': 'météo',
  'mongolie': 'Mongolie',
  'monome-binome': 'Monôme-Binôme',
  'monotrait': 'monotrait',
  'montagne': 'montagne',
  'morse': 'Morse',
  'morse-fractionne': 'Morse fractionné',
  'moyen-orient': 'Moyen-Orient',
  'multiplicatif': 'multiplicatif',
  'murray': 'Murray',
  'myst': 'Myst',
  'navajo': 'Navajo',
  'nazcaa': 'Nazcaä',
  'nepal': 'Népal',
  'neumes': 'neumes',
  'nihiliste': 'Nihiliste',
  'noir-parler': 'Noir Parler',
  'nombres-premiers': 'nombres premiers',
  'nomenclature': 'nomenclature',
  'notes': 'notes',
  'ntlm': 'NTLM',
  'numeros-atomiques': 'numéros atomiques',
  'oblique': 'oblique',
  'observation': 'observation',
  'occulte': 'occulte',
  'ogham': 'Ogham',
  'ohm': 'ohm',
  'ombre': 'ombre solaire',
  'ottoman': 'ottoman',
  'partition': 'partition',
  'pave-numerique': 'pavé numérique',
  'pbkdf2': 'PBKDF2',
  'pedologie': 'pédologie',
  'pentadic': 'pentadique',
  'percent-encoding': 'percent-encoding',
  'perse': 'Perse',
  'pgp': 'PGP',
  'phases-lunaires': 'phases lunaires',
  'philippines': 'Philippines',
  'phillips': 'Phillips',
  'pigpen': 'Pigpen',
  'pixel': 'pixel',
  'playfair': 'Playfair',
  'points': 'points',
  'polaire': 'polaire',
  'police': 'police dédiée',
  'polybe': 'Polybe',
  'polygone': 'polygone',
  'polygraphique': 'polygraphique',
  'pop-culture': 'pop-culture',
  'porta': 'Porta',
  'portee': 'portée musicale',
  'postal': 'postal',
  'precolombien': 'précolombien',
  'punycode': 'Punycode',
  'qr-code': 'QR code',
  'quagmire': 'Quagmire',
  'quagmire-1': 'Quagmire I',
  'quagmire-2': 'Quagmire II',
  'quagmire-3': 'Quagmire III',
  'quagmire-4': 'Quagmire IV',
  'quinaire': 'quinaire',
  'raccourcis': 'raccourcis clavier',
  'ragbaby': 'Ragbaby',
  'rail-fence': 'Rail Fence',
  'rapide': 'rapide',
  'rc4': 'RC4',
  'reflechi': 'binaire réfléchi',
  'resistance': 'résistances',
  'rgb': 'couleurs RGB',
  'rm4scc': 'RM4SCC',
  'romain': 'romain',
  'rosicrucien': 'Rosicrucien',
  'rot': 'ROT',
  'rot1': 'ROT1',
  'rot13': 'ROT13',
  'rot18': 'ROT-18',
  'rot47': 'ROT-47',
  'rot5': 'ROT-5',
  'rot8000': 'ROT8000',
  'rotation': 'rotation',
  'rotor': 'rotors',
  'route-de-la-soie': 'Route de la Soie',
  'rozier': 'Rozier',
  'rpg': 'jeu de rôle (RPG)',
  'rsa': 'RSA',
  'ruban-perfore': 'ruban perforé',
  'sacre': 'sacré',
  'sanskrit': 'sanskrit',
  'scandinave': 'scandinave',
  'schneier': 'Bruce Schneier',
  'scrabble': 'Scrabble',
  'scytale': 'Scytale',
  'semitique': 'sémitique',
  'sennaar': 'Chants of Sennaar',
  'sexagesimal': 'sexagésimal',
  'sha-1': 'SHA-1',
  'sha-256': 'SHA-256',
  'sha-512': 'SHA-512',
  'shutters': 'volets Shutters',
  'silhouettes': 'silhouettes',
  'siyaq': 'Siyaq',
  'slash': 'traits obliques',
  'slidefair': 'Slidefair',
  'soleil': 'soleil',
  'solfege': 'solfège',
  'solitaire': 'Solitaire',
  'solresol': 'Solresol',
  'sommes': 'sommes',
  'sommets': 'sommets',
  'soroban': 'Soroban',
  'south-park': 'South Park',
  'stargate': 'Stargate',
  'stenographie': 'sténographie',
  'stibitz': 'Stibitz',
  'syllabaire': 'syllabaire',
  'systeme-majeur': 'Système Majeur',
  't9': 'T9',
  'tableau-periodique': 'tableau périodique',
  'tabula-recta': 'Tabula Recta',
  'tap-code': 'Tap Code',
  'templiers': 'Templiers',
  'tengwar': 'Tengwar',
  'ternaire': 'ternaire',
  'tibet': 'Tibet',
  'tom-tom': 'Tom-Tom',
  'topologie': 'topologie',
  'transcription': 'transcription',
  'triangles': 'triangles',
  'triangulation': 'triangulation',
  'trigramme': 'trigramme',
  'trilateration': 'trilatération',
  'trilitere': 'trilitère',
  'twin-hex': 'Twin Hex',
  'typographie': 'typographie',
  'unaire': 'unaire',
  'url': 'URL',
  'utf8': 'UTF-8',
  'uuencode': 'UUencode',
  'variante-beaufort': 'Variante de Beaufort',
  'vegetal': 'végétal',
  'vent': 'vent',
  'vertical': 'tracé vertical',
  'vic': 'VIC',
  'vigenere': 'Vigenère',
  'visuel': 'visuel',
  'wabun': 'Wabun',
  'wetterkurzschlussel': 'Wetterkurzschlüssel',
  'wigwag': 'Wig-Wag',
  'wizpen': 'Wizpen',
  'wolseley': 'Wolseley',
  'xor': 'XOR',
  'z-base-32': 'Z-Base-32',
  'znamenny': 'Znamenny',
};

export function formatKeywordLabel(kw: string): string {
  return KEYWORD_LABELS[kw] ?? kw.replace(/-/g, ' ');
}

const manifestMap = new Map<string, ManifestMetadata>();

for (const [path, mod] of Object.entries(rawManifestModules)) {
  const data = mod?.default ?? mod;
  const folderMatch = path.match(/\.\.\/modules\/([^/]+)\/manifest\.json$/);
  const id = data?.id || folderMatch?.[1];
  if (id) {
    manifestMap.set(id, {
      id,
      family: data.family,
      keywords: Array.isArray(data.keywords) ? data.keywords : [],
      data_capability: data.data_capability,
    });
  }
}

for (const [id, data] of Object.entries(VIRTUAL_FALLBACK_MANIFESTS)) {
  if (!manifestMap.has(id)) {
    manifestMap.set(id, data);
  }
}

export function getModuleManifestMeta(moduleId: ImplementedModuleId): ManifestMetadata {
  return (
    manifestMap.get(moduleId) ?? {
      id: moduleId,
      family: 'substitution',
      keywords: [],
    }
  );
}

export function getModuleKeywords(moduleId: ImplementedModuleId): string[] {
  return getModuleManifestMeta(moduleId).keywords ?? [];
}

export function getModuleFamily(moduleId: ImplementedModuleId): ManifestFamilyId {
  return getModuleManifestMeta(moduleId).family ?? 'substitution';
}

export interface ModuleAffinityResult {
  score: number;
  sharedKeywords: string[];
  sameFamily: boolean;
  sameCapability: boolean;
  label: 'Très proche' | 'Proche' | 'Apparenté' | 'Éloigné';
}

const moduleInfoById = new Map<ImplementedModuleId, ImplementedModuleInfo>(
  IMPLEMENTED_MODULES.map((m) => [m.id, m]),
);

function getKeywordWeight(kw: string): number {
  return BROAD_KEYWORDS.has(kw) ? 0.55 : 1.35;
}

export function computeModuleAffinity(
  idA: ImplementedModuleId,
  idB: ImplementedModuleId,
): ModuleAffinityResult {
  if (idA === idB) {
    const kwA = getModuleKeywords(idA);
    return {
      score: 100,
      sharedKeywords: kwA,
      sameFamily: true,
      sameCapability: true,
      label: 'Très proche',
    };
  }

  const metaA = getModuleManifestMeta(idA);
  const metaB = getModuleManifestMeta(idB);
  const infoA = moduleInfoById.get(idA);
  const infoB = moduleInfoById.get(idB);

  const kwA = metaA.keywords ?? [];
  const kwB = metaB.keywords ?? [];
  const setB = new Set(kwB);
  const unionSet = new Set([...kwA, ...kwB]);

  const sharedKeywords = kwA.filter((k) => setB.has(k));

  let sharedWeight = 0;
  for (const k of sharedKeywords) {
    sharedWeight += getKeywordWeight(k);
  }
  let unionWeight = 0;
  for (const k of unionSet) {
    unionWeight += getKeywordWeight(k);
  }

  const jaccardWeighted = unionWeight > 0 ? sharedWeight / unionWeight : 0;
  const sameFamily = Boolean(metaA.family && metaB.family && metaA.family === metaB.family);
  const sameCapability = Boolean(
    infoA && infoB && infoA.dataCapability === infoB.dataCapability,
  );

  // Calibrate 0–100 score purely from semantic keyword overlap + family/capability alignment
  const raw =
    jaccardWeighted * 68 +
    (sameFamily ? 20 : 0) +
    (sameCapability ? 12 : 0) +
    (sharedKeywords.length >= 3 ? 6 : 0);

  const score = Math.max(0, Math.min(99, Math.round(raw)));
  const label: ModuleAffinityResult['label'] =
    score >= 62
      ? 'Très proche'
      : score >= 38
        ? 'Proche'
        : score >= 18
          ? 'Apparenté'
          : 'Éloigné';

  return {
    score,
    sharedKeywords,
    sameFamily,
    sameCapability,
    label,
  };
}

export interface RelatedModuleEntry {
  module: ImplementedModuleInfo;
  affinity: ModuleAffinityResult;
}

export function getRelatedModules(
  moduleId: ImplementedModuleId,
  limit = 6,
): RelatedModuleEntry[] {
  const scored: RelatedModuleEntry[] = [];
  for (const candidate of IMPLEMENTED_MODULES) {
    if (candidate.id === moduleId) continue;
    const affinity = computeModuleAffinity(moduleId, candidate.id);
    if (affinity.score >= 22 || affinity.sharedKeywords.length >= 2) {
      scored.push({ module: candidate, affinity });
    }
  }
  scored.sort((a, b) => {
    if (b.affinity.score !== a.affinity.score) {
      return b.affinity.score - a.affinity.score;
    }
    return b.affinity.sharedKeywords.length - a.affinity.sharedKeywords.length;
  });
  return scored.slice(0, limit);
}

export interface RelatedPlannedEntry {
  entry: CatalogEntry;
  matchedTerms: string[];
}

export function getRelatedPlannedCatalogEntries(
  moduleId: ImplementedModuleId,
  limit = 3,
): RelatedPlannedEntry[] {
  const keywords = getModuleKeywords(moduleId);
  const searchTokens = new Set<string>();
  for (const kw of keywords) {
    for (const part of kw.split('-')) {
      if (part.length >= 4 && part !== 'code' && part !== 'grille') {
        searchTokens.add(part.toLowerCase());
      }
    }
    if (kw === 'grille-9-cases') {
      searchTokens.add('grille');
      searchTokens.add('points');
      searchTokens.add('maçonn');
    }
    if (kw === 'polyalphabetique') {
      searchTokens.add('polyalphab');
      searchTokens.add('trifide');
    }
    if (kw === 'pavillons') {
      searchTokens.add('pavillon');
      searchTokens.add('sémaphore');
    }
  }

  const out: Array<RelatedPlannedEntry & { hits: number }> = [];
  for (const entry of SCOUT_CODES_CATALOG) {
    if (entry.status !== 'planned') continue;
    const haystack = `${entry.name} ${entry.subsection} ${entry.implementationNote}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const matched: string[] = [];
    for (const token of searchTokens) {
      const normalizedToken = token
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      if (haystack.includes(normalizedToken)) {
        matched.push(token);
      }
    }
    if (matched.length >= 2) {
      out.push({ entry, matchedTerms: matched.slice(0, 3), hits: matched.length });
    }
  }

  out.sort((a, b) => b.hits - a.hits);
  return out.slice(0, limit).map(({ entry, matchedTerms }) => ({ entry, matchedTerms }));
}
