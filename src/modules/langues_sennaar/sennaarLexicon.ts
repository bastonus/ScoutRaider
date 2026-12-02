export type SennaarLanguageId =
  | 'devotees'
  | 'warriors'
  | 'bards'
  | 'alchemists'
  | 'anchorites';

export type SennaarPos = 'noun' | 'person' | 'place' | 'verb' | 'adj' | 'pron' | 'mod' | 'num';

export interface SennaarWordEntry {
  /** Key suffix matching SENNAAR_GLYPH_PATHS (`${prefix}_${key}`) */
  key: string;
  fr: string;
  en: string;
  pos: SennaarPos;
  /** Normalized French aliases (singular, inflections, synonyms) */
  aliasesFr: string[];
  /** Normalized plural French forms */
  pluralFr?: string[];
  /** Normalized English aliases */
  aliasesEn: string[];
  /** Normalized plural English forms */
  pluralEn?: string[];
  /** Optional short semantic note for Annexe */
  note?: string;
}

export interface SennaarLanguageMeta {
  id: SennaarLanguageId;
  prefix: 'D' | 'W' | 'B' | 'A' | 'F';
  nameFr: string;
  nameEn: string;
  levelLabel: string;
  wordOrder: 'SVO' | 'OSV';
  pluralRule: 'reduplicate' | 'before_noun' | 'after_noun' | 'compound_or_after';
  negationStyle: 'pre_verb' | 'bracket_clause';
  hasShirorekha?: boolean;
  hasNumerals?: boolean;
  summaryFr: string;
  grammarBulletsFr: string[];
  examples: Array<{ fr: string; gloss: string; input: string }>;
  words: SennaarWordEntry[];
}

export const SENNAAR_LANGUAGES: Record<SennaarLanguageId, SennaarLanguageMeta> = {
  devotees: {
    id: 'devotees',
    prefix: 'D',
    nameFr: 'Dévots',
    nameEn: 'Devotees',
    levelLabel: 'Niveau 1 · L’Abbaye',
    wordOrder: 'SVO',
    pluralRule: 'reduplicate',
    negationStyle: 'pre_verb',
    summaryFr:
      'Écriture théocratique des Dévots (34 signes). Aucun pluriel dédié : on répète simplement le signe deux fois. Pas de verbe « être ».',
    grammarBulletsFr: [
      'Ordre Sujet – Verbe – Objet (SVO), comme en français.',
      'Pluriel par redoublement : « nous » = Moi + Moi ; « dévots » = Dévot + Dévot.',
      'Pas de verbe « être » ni de mot interrogatif : le contexte indique la question.',
      'Négation : « Non/Pas » devant le verbe ou le lieu (ex. Prêcheur pas jardin).',
    ],
    examples: [
      { fr: 'Nous aimons la musique.', gloss: 'moi moi aimer musique', input: 'Nous aimer musique' },
      { fr: 'Le prêcheur n’est pas au jardin.', gloss: 'prêcheur pas jardin', input: 'Prêcheur pas jardin' },
      { fr: 'Cherches-tu Dieu ?', gloss: 'toi chercher dieu', input: 'Toi chercher dieu' },
    ],
    words: [
      { key: 'me', fr: 'Moi', en: 'Me', pos: 'pron', aliasesFr: ['moi', 'je', 'me', 'mon', 'ma'], aliasesEn: ['me', 'i', 'my'], note: 'Nous = Moi + Moi' },
      { key: 'you', fr: 'Toi', en: 'You', pos: 'pron', aliasesFr: ['toi', 'tu', 'te', 'vous', 'ton', 'ta'], aliasesEn: ['you', 'your'] },
      { key: 'not', fr: 'Pas / Non', en: 'Not', pos: 'mod', aliasesFr: ['pas', 'non', 'ne', 'aucun', 'sans'], aliasesEn: ['not', 'no', 'dont'] },
      { key: 'greetings', fr: 'Salut', en: 'Greetings', pos: 'mod', aliasesFr: ['salut', 'bonjour', 'salutation', 'salutations', 'bonsoir', 'adieu'], aliasesEn: ['greetings', 'hello', 'hi'] },
      { key: 'god', fr: 'Dieu', en: 'God', pos: 'person', aliasesFr: ['dieu', 'seigneur', 'divin', 'divinite'], pluralFr: ['dieux'], aliasesEn: ['god', 'deity'], pluralEn: ['gods'] },
      { key: 'devotee', fr: 'Dévot', en: 'Devotee', pos: 'person', aliasesFr: ['devot', 'moine', 'fidele', 'disciple', 'croyant'], pluralFr: ['devots', 'moines', 'fideles'], aliasesEn: ['devotee', 'monk', 'believer'], pluralEn: ['devotees'] },
      { key: 'preacher', fr: 'Prêcheur', en: 'Preacher', pos: 'person', aliasesFr: ['precheur', 'pretre', 'abbe', 'predicant'], pluralFr: ['precheurs', 'pretres'], aliasesEn: ['preacher', 'priest'], pluralEn: ['preachers'] },
      { key: 'warrior', fr: 'Guerrier', en: 'Warrior', pos: 'person', aliasesFr: ['guerrier', 'garde', 'soldat', 'chevalier'], pluralFr: ['guerriers', 'gardes', 'soldats'], aliasesEn: ['warrior', 'guard', 'soldier'], pluralEn: ['warriors', 'guards'] },
      { key: 'man', fr: 'Homme', en: 'Man / Human', pos: 'person', aliasesFr: ['homme', 'humain', 'personne', 'gens'], pluralFr: ['hommes', 'humains', 'personnes'], aliasesEn: ['man', 'human', 'person'], pluralEn: ['men', 'humans'] },
      { key: 'abbey', fr: 'Abbaye', en: 'Abbey', pos: 'place', aliasesFr: ['abbaye', 'monastere', 'couvent'], pluralFr: ['abbayes'], aliasesEn: ['abbey', 'monastery'], pluralEn: ['abbeys'] },
      { key: 'church', fr: 'Église', en: 'Church', pos: 'place', aliasesFr: ['eglise', 'temple', 'chapelle', 'sanctuaire'], pluralFr: ['eglises', 'temples'], aliasesEn: ['church', 'temple', 'chapel'], pluralEn: ['churches'] },
      { key: 'cemetery', fr: 'Cimetière', en: 'Cemetery', pos: 'place', aliasesFr: ['cimetiere', 'tombe', 'necropole'], pluralFr: ['cimetieres', 'tombes'], aliasesEn: ['cemetery', 'graveyard'], pluralEn: ['cemeteries'] },
      { key: 'garden', fr: 'Jardin', en: 'Garden', pos: 'place', aliasesFr: ['jardin', 'verger', 'cloître', 'cloitre'], pluralFr: ['jardins'], aliasesEn: ['garden', 'courtyard'], pluralEn: ['gardens'] },
      { key: 'door', fr: 'Porte', en: 'Door', pos: 'noun', aliasesFr: ['porte', 'portail', 'entree'], pluralFr: ['portes', 'portails'], aliasesEn: ['door', 'gate'], pluralEn: ['doors', 'gates'] },
      { key: 'key', fr: 'Clé', en: 'Key', pos: 'noun', aliasesFr: ['cle', 'clef'], pluralFr: ['cles', 'clefs'], aliasesEn: ['key'], pluralEn: ['keys'] },
      { key: 'lens', fr: 'Loupe', en: 'Lens', pos: 'noun', aliasesFr: ['loupe', 'lentille', 'verre', 'lunette'], pluralFr: ['loupes', 'lentilles'], aliasesEn: ['lens', 'glass'], pluralEn: ['lenses'] },
      { key: 'pot', fr: 'Vase / Pot', en: 'Pot', pos: 'noun', aliasesFr: ['vase', 'pot', 'jarre', 'urne'], pluralFr: ['vases', 'pots', 'jarres'], aliasesEn: ['pot', 'vase', 'jar'], pluralEn: ['pots', 'vases'] },
      { key: 'potion', fr: 'Potion', en: 'Potion', pos: 'noun', aliasesFr: ['potion', 'remede', 'elixir', 'breuvage'], pluralFr: ['potions', 'remedes'], aliasesEn: ['potion', 'elixir'], pluralEn: ['potions'] },
      { key: 'plant', fr: 'Plante', en: 'Plant', pos: 'noun', aliasesFr: ['plante', 'herbe', 'fleur', 'arbre', 'vegetal'], pluralFr: ['plantes', 'herbes', 'fleurs'], aliasesEn: ['plant', 'herb', 'flower'], pluralEn: ['plants'] },
      { key: 'music', fr: 'Musique', en: 'Music', pos: 'noun', aliasesFr: ['musique', 'chant', 'melodie', 'hymne'], aliasesEn: ['music', 'song', 'melody'] },
      { key: 'instrument', fr: 'Instrument', en: 'Instrument', pos: 'noun', aliasesFr: ['instrument', 'orgue', 'cloche', 'luth'], pluralFr: ['instruments', 'cloches'], aliasesEn: ['instrument', 'bell'], pluralEn: ['instruments'] },
      { key: 'death', fr: 'Mort', en: 'Death', pos: 'noun', aliasesFr: ['mort', 'deces', 'mourir', 'trepas'], pluralFr: ['morts'], aliasesEn: ['death', 'dead', 'die'] },
      { key: 'free', fr: 'Libre', en: 'Free', pos: 'adj', aliasesFr: ['libre', 'liberte', 'liberer', 'affranchi'], pluralFr: ['libres'], aliasesEn: ['free', 'freedom'] },
      { key: 'up', fr: 'Haut', en: 'Up', pos: 'adj', aliasesFr: ['haut', 'sommet', 'dessus', 'monter', 'ciel'], aliasesEn: ['up', 'above', 'high'] },
      { key: 'go', fr: 'Aller', en: 'Go', pos: 'verb', aliasesFr: ['aller', 'va', 'vais', 'allez', 'allons', 'vont', 'partir', 'marcher', 'venir'], aliasesEn: ['go', 'goes', 'walk', 'come'] },
      { key: 'seek', fr: 'Chercher', en: 'Seek', pos: 'verb', aliasesFr: ['chercher', 'cherche', 'cherches', 'cherchons', 'cherchez', 'cherchent', 'queter', 'vouloir', 'desirer'], aliasesEn: ['seek', 'search', 'want', 'look'] },
      { key: 'find', fr: 'Trouver', en: 'Find', pos: 'verb', aliasesFr: ['trouver', 'trouve', 'trouves', 'trouvons', 'trouvez', 'decouvrir', 'decouvre'], aliasesEn: ['find', 'discover'] },
      { key: 'see', fr: 'Voir', en: 'See', pos: 'verb', aliasesFr: ['voir', 'vois', 'voit', 'voyons', 'voyez', 'voient', 'regarder', 'observer'], aliasesEn: ['see', 'watch', 'look'] },
      { key: 'talk', fr: 'Parler', en: 'Talk', pos: 'verb', aliasesFr: ['parler', 'parle', 'parles', 'parlons', 'parlez', 'dire', 'dis', 'precher'], aliasesEn: ['talk', 'speak', 'say'] },
      { key: 'love', fr: 'Aimer', en: 'Love', pos: 'verb', aliasesFr: ['aimer', 'aime', 'aimes', 'aimons', 'aimez', 'aiment', 'amour', 'adorer'], aliasesEn: ['love', 'like'] },
      { key: 'help', fr: 'Aider', en: 'Help', pos: 'verb', aliasesFr: ['aider', 'aide', 'aides', 'aidons', 'aidez', 'aident', 'secourir', 'secours', 'sauver'], aliasesEn: ['help', 'aid', 'assist'] },
      { key: 'make', fr: 'Faire', en: 'Make', pos: 'verb', aliasesFr: ['faire', 'fais', 'fait', 'faisons', 'faites', 'font', 'fabriquer', 'creer', 'construire', 'batir'], aliasesEn: ['make', 'create', 'build'] },
      { key: 'open', fr: 'Ouvrir', en: 'Open', pos: 'verb', aliasesFr: ['ouvrir', 'ouvre', 'ouvres', 'ouvrons', 'ouvrez', 'ouvert'], aliasesEn: ['open', 'unlock'] },
      { key: 'close', fr: 'Fermer', en: 'Close', pos: 'verb', aliasesFr: ['fermer', 'ferme', 'fermes', 'fermons', 'fermez', 'ferme', 'verrouiller'], aliasesEn: ['close', 'shut', 'lock'] },
    ],
  },

  warriors: {
    id: 'warriors',
    prefix: 'W',
    nameFr: 'Guerriers',
    nameEn: 'Warriors',
    levelLabel: 'Niveau 2 · La Forteresse',
    wordOrder: 'SVO',
    pluralRule: 'before_noun',
    negationStyle: 'pre_verb',
    summaryFr:
      'Écriture martiale et géométrique des Guerriers (36 signes). Aucun pronom « moi » ni « toi » : on parle à la 3e personne (Guerrier, Élu, Impurs…).',
    grammarBulletsFr: [
      'Ordre Sujet – Verbe – Objet (SVO).',
      'Pluriel explicite : le signe « Pluriel » se place AVANT le nom (ex. Pluriel + Guerrier).',
      'Absence notable de pronoms « Moi » et « Toi » dans ce lexique.',
      'Négation : « Pas » avant le verbe (ex. Guerriers pas peur mort).',
    ],
    examples: [
      { fr: 'Les guerriers n’ont pas peur de la mort.', gloss: 'pluriel guerrier pas peur mort', input: 'Guerriers pas peur mort' },
      { fr: 'Les guerriers attendent l’appel des élus.', gloss: 'pluriel guerrier attendre appel pluriel elu', input: 'Guerriers attendre appel élus' },
      { fr: 'Aller au chariot.', gloss: 'aller chariot', input: 'Aller chariot' },
    ],
    words: [
      { key: 'plural', fr: 'Pluriel', en: 'Plural', pos: 'mod', aliasesFr: ['pluriel', 'plusieurs', 'beaucoup', 'tous'], aliasesEn: ['plural', 'many'] },
      { key: 'not', fr: 'Pas / Non', en: 'Not', pos: 'mod', aliasesFr: ['pas', 'non', 'ne', 'aucun', 'sans'], aliasesEn: ['not', 'no'] },
      { key: 'warrior', fr: 'Guerrier', en: 'Warrior', pos: 'person', aliasesFr: ['guerrier', 'soldat', 'garde', 'sentinelle'], pluralFr: ['guerriers', 'soldats', 'gardes'], aliasesEn: ['warrior', 'soldier'], pluralEn: ['warriors'] },
      { key: 'chosen', fr: 'Élu', en: 'Chosen', pos: 'person', aliasesFr: ['elu', 'elue', 'devot', 'saint', 'maitre'], pluralFr: ['elus', 'elues', 'devots'], aliasesEn: ['chosen', 'devotee'], pluralEn: ['chosens'] },
      { key: 'bellman', fr: 'Sonneur', en: 'Bellman', pos: 'person', aliasesFr: ['sonneur', 'guetteur', 'héraut', 'heraut', 'cloche'], pluralFr: ['sonneurs'], aliasesEn: ['bellman', 'ringer'], pluralEn: ['bellmen'] },
      { key: 'scientist', fr: 'Scientifique / Alchimiste', en: 'Scientist', pos: 'person', aliasesFr: ['scientifique', 'alchimiste', 'savant', 'erudit', 'chercheur'], pluralFr: ['scientifiques', 'alchimistes', 'savants'], aliasesEn: ['scientist', 'alchemist', 'scholar'], pluralEn: ['scientists', 'alchemists'] },
      { key: 'impure', fr: 'Impur', en: 'Impure', pos: 'adj', aliasesFr: ['impur', 'impure', 'ennemi', 'monstre', 'intrus', 'souille'], pluralFr: ['impurs', 'impures', 'ennemis'], aliasesEn: ['impure', 'unclean', 'enemy'] },
      { key: 'fortress', fr: 'Forteresse', en: 'Fortress', pos: 'place', aliasesFr: ['forteresse', 'citadelle', 'bastion', 'chateau', 'tour', 'caserne'], pluralFr: ['forteresses'], aliasesEn: ['fortress', 'citadel', 'castle'], pluralEn: ['fortresses'] },
      { key: 'duty', fr: 'Devoir', en: 'Duty', pos: 'noun', aliasesFr: ['devoir', 'tache', 'mission', 'ordre', 'honneur'], pluralFr: ['devoirs', 'missions'], aliasesEn: ['duty', 'task', 'mission'] },
      { key: 'weapon', fr: 'Arme', en: 'Weapon', pos: 'noun', aliasesFr: ['arme', 'lance', 'epee', 'bouclier'], pluralFr: ['armes', 'lances', 'epees'], aliasesEn: ['weapon', 'spear', 'sword'], pluralEn: ['weapons'] },
      { key: 'key', fr: 'Clé', en: 'Key', pos: 'noun', aliasesFr: ['cle', 'clef'], pluralFr: ['cles', 'clefs'], aliasesEn: ['key'], pluralEn: ['keys'] },
      { key: 'crate', fr: 'Caisse', en: 'Crate / Box', pos: 'noun', aliasesFr: ['caisse', 'boite', 'coffre'], pluralFr: ['caisses', 'boites'], aliasesEn: ['crate', 'box', 'chest'], pluralEn: ['crates', 'boxes'] },
      { key: 'trolley', fr: 'Chariot', en: 'Trolley / Cart', pos: 'noun', aliasesFr: ['chariot', 'charrette', 'wagon'], pluralFr: ['chariots'], aliasesEn: ['trolley', 'cart'], pluralEn: ['trolleys', 'carts'] },
      { key: 'vessel', fr: 'Vaisseau / Navire', en: 'Vessel / Ship', pos: 'noun', aliasesFr: ['vaisseau', 'navire', 'bateau', 'barque'], pluralFr: ['vaisseaux', 'navires', 'bateaux'], aliasesEn: ['vessel', 'ship', 'boat'], pluralEn: ['vessels', 'ships'] },
      { key: 'bottle', fr: 'Bouteille', en: 'Bottle', pos: 'noun', aliasesFr: ['bouteille', 'flacon', 'fiole', 'gourde'], pluralFr: ['bouteilles', 'flacons'], aliasesEn: ['bottle', 'flask'], pluralEn: ['bottles'] },
      { key: 'balance', fr: 'Balance', en: 'Balance / Scale', pos: 'noun', aliasesFr: ['balance', 'poids', 'equilibre', 'mesure'], pluralFr: ['balances'], aliasesEn: ['balance', 'scale'], pluralEn: ['balances'] },
      { key: 'treasure', fr: 'Trésor', en: 'Treasure', pos: 'noun', aliasesFr: ['tresor', 'or', 'richesse', 'butin'], pluralFr: ['tresors'], aliasesEn: ['treasure', 'gold'], pluralEn: ['treasures'] },
      { key: 'music', fr: 'Musique', en: 'Music', pos: 'noun', aliasesFr: ['musique', 'chant', 'marche', 'son'], aliasesEn: ['music', 'song'] },
      { key: 'instrument', fr: 'Instrument', en: 'Instrument', pos: 'noun', aliasesFr: ['instrument', 'cor', 'trompette', 'tambour'], pluralFr: ['instruments'], aliasesEn: ['instrument', 'horn'], pluralEn: ['instruments'] },
      { key: 'sun', fr: 'Soleil', en: 'Sun', pos: 'noun', aliasesFr: ['soleil', 'jour', 'lumiere', 'astre'], aliasesEn: ['sun', 'day', 'light'] },
      { key: 'moon', fr: 'Lune', en: 'Moon', pos: 'noun', aliasesFr: ['lune', 'nuit', 'obscurite'], aliasesEn: ['moon', 'night'] },
      { key: 'death', fr: 'Mort', en: 'Death', pos: 'noun', aliasesFr: ['mort', 'deces', 'mourir'], pluralFr: ['morts'], aliasesEn: ['death', 'dead', 'die'] },
      { key: 'big', fr: 'Grand', en: 'Big', pos: 'adj', aliasesFr: ['grand', 'grande', 'gros', 'grosse', 'immense', 'fort'], pluralFr: ['grands', 'grandes'], aliasesEn: ['big', 'large', 'great'] },
      { key: 'small', fr: 'Petit', en: 'Small', pos: 'adj', aliasesFr: ['petit', 'petite', 'faible', 'court'], pluralFr: ['petits', 'petites'], aliasesEn: ['small', 'little', 'tiny'] },
      { key: 'go', fr: 'Aller', en: 'Go', pos: 'verb', aliasesFr: ['aller', 'va', 'vais', 'allez', 'allons', 'vont', 'partir', 'avancer'], aliasesEn: ['go', 'move'] },
      { key: 'wait', fr: 'Attendre', en: 'Wait', pos: 'verb', aliasesFr: ['attendre', 'attends', 'attend', 'attendons', 'attendez', 'attendent', 'patienter'], aliasesEn: ['wait', 'await'] },
      { key: 'call', fr: 'Appeler / Appel', en: 'Call', pos: 'verb', aliasesFr: ['appel', 'appeler', 'appelle', 'sonner', 'hurler', 'crier'], aliasesEn: ['call', 'summon'] },
      { key: 'seek', fr: 'Chercher', en: 'Seek', pos: 'verb', aliasesFr: ['chercher', 'cherche', 'cherches', 'cherchons', 'cherchez', 'cherchent', 'vouloir'], aliasesEn: ['seek', 'search'] },
      { key: 'help', fr: 'Aider', en: 'Help', pos: 'verb', aliasesFr: ['aider', 'aide', 'aides', 'aidons', 'aidez', 'aident', 'secourir'], aliasesEn: ['help', 'assist'] },
      { key: 'protect', fr: 'Protéger', en: 'Protect', pos: 'verb', aliasesFr: ['proteger', 'protege', 'garder', 'defendre', 'surveiller', 'veiler'], aliasesEn: ['protect', 'guard', 'defend'] },
      { key: 'fear', fr: 'Peur / Craindre', en: 'Fear', pos: 'verb', aliasesFr: ['peur', 'craindre', 'craint', 'redouter', 'effrayer', 'terreur'], aliasesEn: ['fear', 'afraid'] },
      { key: 'love', fr: 'Aimer', en: 'Love', pos: 'verb', aliasesFr: ['aimer', 'aime', 'aimes', 'aimons', 'aimez', 'aiment', 'respecter'], aliasesEn: ['love', 'respect'] },
      { key: 'carry', fr: 'Porter', en: 'Carry', pos: 'verb', aliasesFr: ['porter', 'porte', 'transport', 'transporter', 'soulever'], aliasesEn: ['carry', 'lift'] },
      { key: 'lay', fr: 'Poser', en: 'Lay / Put', pos: 'verb', aliasesFr: ['poser', 'pose', 'deposer', 'placer', 'mettre'], aliasesEn: ['lay', 'put', 'place'] },
      { key: 'push', fr: 'Pousser', en: 'Push', pos: 'verb', aliasesFr: ['pousser', 'pousse', 'poussons', 'poussez', 'deplacer'], aliasesEn: ['push', 'shove'] },
      { key: 'make', fr: 'Fabriquer', en: 'Make', pos: 'verb', aliasesFr: ['fabriquer', 'fabrique', 'faire', 'fais', 'fait', 'forger', 'construire'], aliasesEn: ['make', 'craft', 'build'] },
    ],
  },

  bards: {
    id: 'bards',
    prefix: 'B',
    nameFr: 'Bardes',
    nameEn: 'Bards',
    levelLabel: 'Niveau 3 · La Cité des Bardes',
    wordOrder: 'OSV',
    pluralRule: 'after_noun',
    negationStyle: 'bracket_clause',
    hasShirorekha: true,
    summaryFr:
      'Écriture calligraphique des Bardes (42 signes) suspendue sous une barre horizontale continue (shirorekha). Grammaire inversée : Objet – Sujet – Verbe (OSV).',
    grammarBulletsFr: [
      'Ordre Objet – Sujet – Verbe (OSV) : « J’aime la beauté » s’écrit « Beauté moi aimer ».',
      'Pluriel APRÈS le nom : « bardes » = Barde + Pluriel ; « nous » = Moi + Pluriel.',
      'Encadrement négatif / interrogatif : le signe « Pas » ou « ? » se répète au début ET à la fin de la proposition !',
      'Barre supérieure continue (shirorekha) qui relie visuellement les glyphes d’une même ligne.',
    ],
    examples: [
      { fr: 'Le barde idiot cherche à monter.', gloss: 'monter idiot barde chercher', input: 'Idiot barde chercher monter' },
      { fr: 'Aimes-tu la comédie ?', gloss: '? comédie toi aimer ?', input: 'Toi aimer comédie ?' },
      { fr: 'Les bardes ne veulent pas du monstre.', gloss: 'pas monstre barde pluriel chercher pas', input: 'Bardes pas chercher monstre' },
    ],
    words: [
      { key: 'me', fr: 'Moi', en: 'Me', pos: 'pron', aliasesFr: ['moi', 'je', 'me', 'mon', 'ma'], aliasesEn: ['me', 'i'] },
      { key: 'you', fr: 'Toi', en: 'You', pos: 'pron', aliasesFr: ['toi', 'tu', 'te', 'vous'], aliasesEn: ['you'] },
      { key: 'plural', fr: 'Pluriel', en: 'Plural', pos: 'mod', aliasesFr: ['pluriel', 'plusieurs', 'beaucoup'], aliasesEn: ['plural', 'many'] },
      { key: 'not', fr: 'Pas / Non', en: 'Not', pos: 'mod', aliasesFr: ['pas', 'non', 'ne', 'aucun', 'sans'], aliasesEn: ['not', 'no'] },
      { key: 'question', fr: 'Question (?)', en: 'Question', pos: 'mod', aliasesFr: ['question', 'interrogation', 'pourquoi', 'quoi', 'qui', 'comment'], aliasesEn: ['question'] },
      { key: 'greetings', fr: 'Salutation', en: 'Greetings', pos: 'mod', aliasesFr: ['salutation', 'salutations', 'salut', 'bonjour'], aliasesEn: ['greetings', 'hello'] },
      { key: 'bard', fr: 'Barde', en: 'Bard', pos: 'person', aliasesFr: ['barde', 'artiste', 'poete', 'musicien', 'acteur'], pluralFr: ['bardes', 'artistes', 'poetes'], aliasesEn: ['bard', 'artist', 'poet'], pluralEn: ['bards'] },
      { key: 'brother', fr: 'Frère', en: 'Brother', pos: 'person', aliasesFr: ['frere', 'camarade', 'compagnon', 'ami', 'allie'], pluralFr: ['freres', 'amis'], aliasesEn: ['brother', 'friend'], pluralEn: ['brothers'] },
      { key: 'man', fr: 'Homme', en: 'Man / Human', pos: 'person', aliasesFr: ['homme', 'humain', 'personne', 'esclave'], pluralFr: ['hommes', 'humains'], aliasesEn: ['man', 'human'], pluralEn: ['men'] },
      { key: 'warrior', fr: 'Guerrier', en: 'Warrior', pos: 'person', aliasesFr: ['guerrier', 'soldat', 'garde'], pluralFr: ['guerriers', 'soldats'], aliasesEn: ['warrior', 'soldier'], pluralEn: ['warriors'] },
      { key: 'monster', fr: 'Monstre', en: 'Monster', pos: 'person', aliasesFr: ['monstre', 'bete', 'creature'], pluralFr: ['monstres', 'betes'], aliasesEn: ['monster', 'beast'], pluralEn: ['monsters'] },
      { key: 'idiot', fr: 'Idiot', en: 'Idiot / Fool', pos: 'adj', aliasesFr: ['idiot', 'idiote', 'fou', 'folle', 'sot', 'stupide', 'bouffon'], pluralFr: ['idiots', 'fous'], aliasesEn: ['idiot', 'fool', 'stupid'] },
      { key: 'agora', fr: 'Agora / Place', en: 'Agora', pos: 'place', aliasesFr: ['agora', 'place', 'marche', 'cite'], pluralFr: ['agoras'], aliasesEn: ['agora', 'plaza'] },
      { key: 'theatre', fr: 'Théâtre', en: 'Theatre', pos: 'place', aliasesFr: ['theatre', 'scene', 'amphitheatre', 'opera'], pluralFr: ['theatres'], aliasesEn: ['theatre', 'theater', 'stage'] },
      { key: 'abbey', fr: 'Abbaye', en: 'Abbey', pos: 'place', aliasesFr: ['abbaye', 'eglise', 'monastere'], pluralFr: ['abbayes'], aliasesEn: ['abbey'] },
      { key: 'fortress', fr: 'Forteresse', en: 'Fortress', pos: 'place', aliasesFr: ['forteresse', 'citadelle', 'armurerie'], pluralFr: ['forteresses'], aliasesEn: ['fortress'] },
      { key: 'windmill', fr: 'Moulin', en: 'Windmill', pos: 'place', aliasesFr: ['moulin', 'vent'], pluralFr: ['moulins'], aliasesEn: ['windmill', 'mill'] },
      { key: 'path', fr: 'Chemin', en: 'Path / Way', pos: 'noun', aliasesFr: ['chemin', 'route', 'voie', 'sentier', 'passage'], pluralFr: ['chemins', 'routes'], aliasesEn: ['path', 'road', 'way'] },
      { key: 'north', fr: 'Nord', en: 'North', pos: 'noun', aliasesFr: ['nord', 'n'], aliasesEn: ['north'] },
      { key: 'south', fr: 'Sud', en: 'South', pos: 'noun', aliasesFr: ['sud', 's'], aliasesEn: ['south'] },
      { key: 'east', fr: 'Est', en: 'East', pos: 'noun', aliasesFr: ['est', 'orient'], aliasesEn: ['east'] },
      { key: 'west', fr: 'Ouest', en: 'West', pos: 'noun', aliasesFr: ['ouest', 'occident'], aliasesEn: ['west'] },
      { key: 'compass', fr: 'Boussole', en: 'Compass', pos: 'noun', aliasesFr: ['boussole', 'compas', 'direction'], pluralFr: ['boussoles'], aliasesEn: ['compass'] },
      { key: 'beauty', fr: 'Beauté', en: 'Beauty', pos: 'noun', aliasesFr: ['beaute', 'beau', 'belle', 'art', 'splendeur'], aliasesEn: ['beauty', 'beautiful', 'art'] },
      { key: 'comedy', fr: 'Comédie', en: 'Comedy', pos: 'noun', aliasesFr: ['comedie', 'piece', 'spectacle', 'joie', 'rire'], aliasesEn: ['comedy', 'play', 'fun'] },
      { key: 'music', fr: 'Musique', en: 'Music', pos: 'noun', aliasesFr: ['musique', 'chant', 'melodie'], aliasesEn: ['music', 'song'] },
      { key: 'instrument', fr: 'Instrument', en: 'Instrument', pos: 'noun', aliasesFr: ['instrument', 'luth', 'harpe', 'flute'], pluralFr: ['instruments'], aliasesEn: ['instrument'] },
      { key: 'book', fr: 'Livre', en: 'Book', pos: 'noun', aliasesFr: ['livre', 'ouvrage', 'recit', 'poeme', 'partition'], pluralFr: ['livres', 'ouvrages'], aliasesEn: ['book', 'tome'], pluralEn: ['books'] },
      { key: 'fire', fr: 'Feu', en: 'Fire', pos: 'noun', aliasesFr: ['feu', 'flamme', 'torche', 'lumiere'], aliasesEn: ['fire', 'flame'] },
      { key: 'weapon', fr: 'Arme', en: 'Weapon', pos: 'noun', aliasesFr: ['arme', 'lame'], pluralFr: ['armes'], aliasesEn: ['weapon'], pluralEn: ['weapons'] },
      { key: 'hammer', fr: 'Marteau', en: 'Hammer', pos: 'noun', aliasesFr: ['marteau', 'maillet'], pluralFr: ['marteaux'], aliasesEn: ['hammer'] },
      { key: 'pliers', fr: 'Pince', en: 'Pliers', pos: 'noun', aliasesFr: ['pince', 'tenaille', 'tenailles'], pluralFr: ['pinces'], aliasesEn: ['pliers', 'tongs'] },
      { key: 'saw', fr: 'Scie', en: 'Saw', pos: 'noun', aliasesFr: ['scie'], pluralFr: ['scies'], aliasesEn: ['saw'] },
      { key: 'free', fr: 'Libre', en: 'Free', pos: 'adj', aliasesFr: ['libre', 'liberte'], pluralFr: ['libres'], aliasesEn: ['free', 'freedom'] },
      { key: 'be', fr: 'Être', en: 'Be', pos: 'verb', aliasesFr: ['etre', 'suis', 'es', 'est', 'sommes', 'etes', 'sont', 'exister'], aliasesEn: ['be', 'am', 'is', 'are'] },
      { key: 'love', fr: 'Aimer', en: 'Love', pos: 'verb', aliasesFr: ['aimer', 'aime', 'aimes', 'aimons', 'aimez', 'aiment', 'adorer'], aliasesEn: ['love', 'like'] },
      { key: 'seek', fr: 'Chercher', en: 'Seek', pos: 'verb', aliasesFr: ['chercher', 'cherche', 'cherches', 'cherchons', 'cherchez', 'cherchent', 'vouloir', 'desirer'], aliasesEn: ['seek', 'want', 'search'] },
      { key: 'find', fr: 'Trouver', en: 'Find', pos: 'verb', aliasesFr: ['trouver', 'trouve', 'trouves', 'decouvrir'], aliasesEn: ['find', 'discover'] },
      { key: 'go', fr: 'Aller', en: 'Go', pos: 'verb', aliasesFr: ['aller', 'va', 'vais', 'allez', 'allons', 'vont', 'partir', 'voyager'], aliasesEn: ['go', 'travel'] },
      { key: 'ascend', fr: 'Monter', en: 'Ascend', pos: 'verb', aliasesFr: ['monter', 'monte', 'montes', 'grimper', 'elever', 'ascension', 'haut'], aliasesEn: ['ascend', 'climb', 'rise'] },
      { key: 'play', fr: 'Jouer', en: 'Play', pos: 'verb', aliasesFr: ['jouer', 'joue', 'joues', 'jouons', 'jouez', 'chanter'], aliasesEn: ['play', 'perform'] },
      { key: 'carry', fr: 'Porter', en: 'Carry', pos: 'verb', aliasesFr: ['porter', 'porte', 'apporter', 'tenir'], aliasesEn: ['carry', 'hold', 'bring'] },
    ],
  },

  alchemists: {
    id: 'alchemists',
    prefix: 'A',
    nameFr: 'Alchimistes',
    nameEn: 'Alchemists',
    levelLabel: 'Niveau 4 · Les Laboratoires',
    wordOrder: 'SVO',
    pluralRule: 'after_noun',
    negationStyle: 'pre_verb',
    hasNumerals: true,
    summaryFr:
      'Écriture scientifique et alchimique (32 concepts + nombres complets de 0 à 9999 sur hampe verticale à 4 quadrants, inspirée de la numération cistercienne).',
    grammarBulletsFr: [
      'Ordre Sujet – Verbe – Objet (SVO).',
      'Pluriel APRÈS le nom : « fées » = Fée + Pluriel ; « nous » = Moi + Pluriel.',
      'Seul peuple possédant des chiffres (0–9999) : Unités bas-droite, Dizaines bas-gauche, Centaines haut-droite, Milliers haut-gauche.',
      'Les éléments chimiques (Argent, Carbone, Cuivre, Or) partagent le radical triangulaire Δ.',
    ],
    examples: [
      { fr: 'Les fées fabriquent une porte.', gloss: 'fée pluriel fabriquer porte', input: 'Fées faire porte' },
      { fr: 'J’ai trouvé le livre des bardes.', gloss: 'moi trouver livre barde pluriel', input: 'Moi trouver livre bardes' },
      { fr: 'Le réfectoire ouvre à 8h.', gloss: 'réfectoire ouvrir 8', input: 'Réfectoire ouvrir 8' },
      { fr: 'Nombres alchimiques : 1345 et 2071.', gloss: '1345 · 2071', input: '1345 2071' },
    ],
    words: [
      { key: 'me', fr: 'Moi', en: 'Me', pos: 'pron', aliasesFr: ['moi', 'je', 'me'], aliasesEn: ['me', 'i'] },
      { key: 'you', fr: 'Toi', en: 'You', pos: 'pron', aliasesFr: ['toi', 'tu', 'te', 'vous'], aliasesEn: ['you'] },
      { key: 'plural', fr: 'Pluriel', en: 'Plural', pos: 'mod', aliasesFr: ['pluriel', 'plusieurs', 'beaucoup'], aliasesEn: ['plural', 'many'] },
      { key: 'not', fr: 'Pas / Non', en: 'Not', pos: 'mod', aliasesFr: ['pas', 'non', 'ne', 'aucun', 'sans'], aliasesEn: ['not', 'no'] },
      { key: 'alchemist', fr: 'Alchimiste', en: 'Alchemist', pos: 'person', aliasesFr: ['alchimiste', 'savant', 'scientifique', 'chimiste'], pluralFr: ['alchimistes', 'savants'], aliasesEn: ['alchemist', 'scientist'], pluralEn: ['alchemists'] },
      { key: 'bard', fr: 'Barde', en: 'Bard', pos: 'person', aliasesFr: ['barde', 'artiste', 'poete'], pluralFr: ['bardes'], aliasesEn: ['bard'], pluralEn: ['bards'] },
      { key: 'warrior', fr: 'Guerrier', en: 'Warrior', pos: 'person', aliasesFr: ['guerrier', 'soldat', 'garde'], pluralFr: ['guerriers', 'soldats'], aliasesEn: ['warrior'], pluralEn: ['warriors'] },
      { key: 'brother', fr: 'Frère', en: 'Brother', pos: 'person', aliasesFr: ['frere', 'confrere', 'collegue', 'ami'], pluralFr: ['freres'], aliasesEn: ['brother'], pluralEn: ['brothers'] },
      { key: 'fairy', fr: 'Fée', en: 'Fairy', pos: 'person', aliasesFr: ['fee', 'esprit', 'entite'], pluralFr: ['fees', 'esprits'], aliasesEn: ['fairy', 'spirit'], pluralEn: ['fairies'] },
      { key: 'monster', fr: 'Monstre', en: 'Monster', pos: 'person', aliasesFr: ['monstre', 'bete', 'creature'], pluralFr: ['monstres', 'betes'], aliasesEn: ['monster', 'beast'], pluralEn: ['monsters'] },
      { key: 'laboratory', fr: 'Laboratoire', en: 'Laboratory', pos: 'place', aliasesFr: ['laboratoire', 'labo', 'atelier'], pluralFr: ['laboratoires'], aliasesEn: ['laboratory', 'lab'], pluralEn: ['laboratories'] },
      { key: 'library', fr: 'Bibliothèque', en: 'Library', pos: 'place', aliasesFr: ['bibliotheque', 'archives'], pluralFr: ['bibliotheques'], aliasesEn: ['library'], pluralEn: ['libraries'] },
      { key: 'refectory', fr: 'Réfectoire', en: 'Refectory', pos: 'place', aliasesFr: ['refectoire', 'cantine', 'salle'], pluralFr: ['refectoires'], aliasesEn: ['refectory', 'dining'], pluralEn: ['refectories'] },
      { key: 'mine', fr: 'Mine', en: 'Mine', pos: 'place', aliasesFr: ['mine', 'carriere', 'grotte', 'galerie'], pluralFr: ['mines'], aliasesEn: ['mine'], pluralEn: ['mines'] },
      { key: 'door', fr: 'Porte', en: 'Door', pos: 'noun', aliasesFr: ['porte', 'sas', 'entree'], pluralFr: ['portes'], aliasesEn: ['door'], pluralEn: ['doors'] },
      { key: 'book', fr: 'Livre', en: 'Book', pos: 'noun', aliasesFr: ['livre', 'registre', 'carnet', 'manuel'], pluralFr: ['livres'], aliasesEn: ['book'], pluralEn: ['books'] },
      { key: 'formula', fr: 'Formule', en: 'Formula', pos: 'noun', aliasesFr: ['formule', 'recette', 'equation', 'experience'], pluralFr: ['formules', 'recettes'], aliasesEn: ['formula', 'recipe'], pluralEn: ['formulas'] },
      { key: 'gold', fr: 'Or', en: 'Gold', pos: 'noun', aliasesFr: ['or', 'aurum'], aliasesEn: ['gold'] },
      { key: 'silver', fr: 'Argent', en: 'Silver', pos: 'noun', aliasesFr: ['argent', 'argentum'], aliasesEn: ['silver'] },
      { key: 'copper', fr: 'Cuivre', en: 'Copper', pos: 'noun', aliasesFr: ['cuivre', 'bronze'], aliasesEn: ['copper'] },
      { key: 'carbon', fr: 'Carbone', en: 'Carbon', pos: 'noun', aliasesFr: ['carbone', 'charbon', 'suie'], aliasesEn: ['carbon', 'coal'] },
      { key: 'fire', fr: 'Feu', en: 'Fire', pos: 'noun', aliasesFr: ['feu', 'flamme', 'chaleur', 'four'], aliasesEn: ['fire', 'flame', 'heat'] },
      { key: 'plant', fr: 'Plante', en: 'Plant', pos: 'noun', aliasesFr: ['plante', 'graine', 'feuille', 'botanique'], pluralFr: ['plantes'], aliasesEn: ['plant'], pluralEn: ['plants'] },
      { key: 'death', fr: 'Mort', en: 'Death', pos: 'noun', aliasesFr: ['mort', 'deces', 'poison'], aliasesEn: ['death', 'dead'] },
      { key: 'seek', fr: 'Chercher', en: 'Seek', pos: 'verb', aliasesFr: ['chercher', 'cherche', 'cherchons', 'cherchez', 'etudier', 'rechercher'], aliasesEn: ['seek', 'search', 'research'] },
      { key: 'find', fr: 'Trouver', en: 'Find', pos: 'verb', aliasesFr: ['trouver', 'trouve', 'trouves', 'decouvrir'], aliasesEn: ['find', 'discover'] },
      { key: 'make', fr: 'Faire / Fabriquer', en: 'Make', pos: 'verb', aliasesFr: ['faire', 'fais', 'fait', 'fabriquer', 'fabrique', 'produire', 'synthetiser'], aliasesEn: ['make', 'create', 'build'] },
      { key: 'transform', fr: 'Transformer', en: 'Transform', pos: 'verb', aliasesFr: ['transformer', 'transforme', 'transmuter', 'changer', 'convertir'], aliasesEn: ['transform', 'transmute', 'convert'] },
      { key: 'open', fr: 'Ouvrir', en: 'Open', pos: 'verb', aliasesFr: ['ouvrir', 'ouvre', 'ouvres', 'ouvrons', 'ouvrez'], aliasesEn: ['open'] },
      { key: 'close', fr: 'Fermer', en: 'Close', pos: 'verb', aliasesFr: ['fermer', 'ferme', 'fermes', 'fermons', 'fermez'], aliasesEn: ['close', 'shut'] },
      { key: 'help', fr: 'Aider', en: 'Help', pos: 'verb', aliasesFr: ['aider', 'aide', 'aides', 'secourir'], aliasesEn: ['help'] },
      { key: 'fear', fr: 'Peur / Craindre', en: 'Fear', pos: 'verb', aliasesFr: ['peur', 'craindre', 'craint', 'redouter'], aliasesEn: ['fear', 'afraid'] },
    ],
  },

  anchorites: {
    id: 'anchorites',
    prefix: 'F',
    nameFr: 'Ermites (Reclus)',
    nameEn: 'Anchorites',
    levelLabel: 'Niveau 5 · Le Sommet de la Tour',
    wordOrder: 'SVO',
    pluralRule: 'compound_or_after',
    negationStyle: 'pre_verb',
    summaryFr:
      'Écriture numérique à 16 segments des Ermites (32 glyphes), incluant des idéogrammes composés fusionnés (Nous, Mon peuple, Peuples, Portes, Ressusciter).',
    grammarBulletsFr: [
      'Ordre Sujet – Verbe – Objet (SVO) · Négation « Pas » avant le verbe.',
      'Glyphes composés dédiés : « Nous » = Moi+Pluriel, « Peuples », « Mon peuple », « Portes ».',
      '« Ressusciter / Sauver » combine visuellement « Pas + Aller + Mort ».',
      'Pas de verbe « être » ni de marqueur d’interrogation.',
    ],
    examples: [
      { fr: 'Nous saluons les peuples de la tour.', gloss: 'nous salutation peuples tour', input: 'Nous salut peuples tour' },
      { fr: 'Nous craignons la mort.', gloss: 'nous peur mourir', input: 'Nous peur mourir' },
      { fr: 'Ne m’arrête pas !', gloss: 'pas arrêter moi', input: 'Pas arrêter moi' },
    ],
    words: [
      { key: 'me', fr: 'Moi', en: 'Me', pos: 'pron', aliasesFr: ['moi', 'je', 'me'], aliasesEn: ['me', 'i'] },
      { key: 'us', fr: 'Nous', en: 'Us / We', pos: 'pron', aliasesFr: ['nous', 'on'], aliasesEn: ['us', 'we'] },
      { key: 'you', fr: 'Toi', en: 'You', pos: 'pron', aliasesFr: ['toi', 'tu', 'te', 'vous'], aliasesEn: ['you'] },
      { key: 'plural', fr: 'Pluriel', en: 'Plural', pos: 'mod', aliasesFr: ['pluriel', 'plusieurs'], aliasesEn: ['plural'] },
      { key: 'not', fr: 'Pas / Non', en: 'Not', pos: 'mod', aliasesFr: ['pas', 'non', 'ne', 'aucun', 'sans'], aliasesEn: ['not', 'no'] },
      { key: 'greetings', fr: 'Salutation', en: 'Greetings', pos: 'mod', aliasesFr: ['salutation', 'salut', 'bonjour', 'adieu'], aliasesEn: ['greetings', 'hello'] },
      { key: 'man', fr: 'Homme', en: 'Man / Human', pos: 'person', aliasesFr: ['homme', 'humain', 'personne'], pluralFr: ['hommes', 'humains'], aliasesEn: ['man', 'human'], pluralEn: ['men'] },
      { key: 'people', fr: 'Peuple', en: 'People', pos: 'person', aliasesFr: ['peuple', 'tribu', 'nation', 'communaute'], aliasesEn: ['people', 'folk'] },
      { key: 'peoples', fr: 'Peuples', en: 'Peoples', pos: 'person', aliasesFr: ['peuples', 'nations', 'tribus'], aliasesEn: ['peoples', 'nations'] },
      { key: 'mypeople', fr: 'Mon peuple', en: 'My people', pos: 'person', aliasesFr: ['monpeuple', 'ermite', 'ermites', 'reclus'], aliasesEn: ['mypeople', 'anchorite', 'anchorites'] },
      { key: 'stranger', fr: 'Étranger', en: 'Stranger', pos: 'person', aliasesFr: ['etranger', 'etrangere', 'inconnu', 'voyageur'], pluralFr: ['etrangers', 'inconnus'], aliasesEn: ['stranger', 'outsider'], pluralEn: ['strangers'] },
      { key: 'tower', fr: 'Tour', en: 'Tower', pos: 'place', aliasesFr: ['tour', 'sommet', 'babel', 'sennaar'], pluralFr: ['tours'], aliasesEn: ['tower', 'spire'], pluralEn: ['towers'] },
      { key: 'exile', fr: 'Exil', en: 'Exile', pos: 'noun', aliasesFr: ['exil', 'isolement', 'bannissement'], aliasesEn: ['exile', 'banishment'] },
      { key: 'door', fr: 'Porte', en: 'Door', pos: 'noun', aliasesFr: ['porte', 'portail'], aliasesEn: ['door', 'gate'] },
      { key: 'doors', fr: 'Portes', en: 'Doors', pos: 'noun', aliasesFr: ['portes', 'portails'], aliasesEn: ['doors', 'gates'] },
      { key: 'key', fr: 'Clé', en: 'Key', pos: 'noun', aliasesFr: ['cle', 'clef'], pluralFr: ['cles', 'clefs'], aliasesEn: ['key'], pluralEn: ['keys'] },
      { key: 'up', fr: 'Haut', en: 'Up', pos: 'adj', aliasesFr: ['haut', 'dessus', 'sommet'], aliasesEn: ['up', 'high'] },
      { key: 'death', fr: 'Mort (État)', en: 'Dead / Death', pos: 'adj', aliasesFr: ['mort', 'morte', 'decede'], pluralFr: ['morts'], aliasesEn: ['dead', 'death'] },
      { key: 'die', fr: 'Mourir', en: 'Die', pos: 'verb', aliasesFr: ['mourir', 'meurt', 'meurs', 'trepasser', 'deces'], aliasesEn: ['die', 'perish'] },
      { key: 'revive', fr: 'Ressusciter', en: 'Revive', pos: 'verb', aliasesFr: ['ressusciter', 'ressuscite', 'sauver', 'ranimer', 'reveiller'], aliasesEn: ['revive', 'resurrect', 'save'] },
      { key: 'go', fr: 'Aller', en: 'Go', pos: 'verb', aliasesFr: ['aller', 'va', 'vais', 'allez', 'allons', 'partir'], aliasesEn: ['go', 'leave'] },
      { key: 'come', fr: 'Venir', en: 'Come', pos: 'verb', aliasesFr: ['venir', 'viens', 'vient', 'venez', 'arriver'], aliasesEn: ['come', 'arrive'] },
      { key: 'ascend', fr: 'Monter', en: 'Climb / Ascend', pos: 'verb', aliasesFr: ['monter', 'monte', 'grimper', 'gravir'], aliasesEn: ['climb', 'ascend'] },
      { key: 'stop', fr: 'Arrêter', en: 'Stop', pos: 'verb', aliasesFr: ['arreter', 'arrete', 'stopper', 'bloquer'], aliasesEn: ['stop', 'halt'] },
      { key: 'wait', fr: 'Attendre', en: 'Wait', pos: 'verb', aliasesFr: ['attendre', 'attends', 'attend', 'patienter'], aliasesEn: ['wait'] },
      { key: 'seek', fr: 'Chercher', en: 'Seek', pos: 'verb', aliasesFr: ['chercher', 'cherche', 'cherchons', 'cherchez', 'vouloir'], aliasesEn: ['seek', 'search'] },
      { key: 'help', fr: 'Aider', en: 'Help', pos: 'verb', aliasesFr: ['aider', 'aide', 'aides', 'secourir'], aliasesEn: ['help', 'assist'] },
      { key: 'make', fr: 'Créer / Faire', en: 'Make', pos: 'verb', aliasesFr: ['creer', 'cree', 'faire', 'fais', 'fait', 'batir', 'fonder'], aliasesEn: ['make', 'create'] },
      { key: 'open', fr: 'Ouvrir', en: 'Open', pos: 'verb', aliasesFr: ['ouvrir', 'ouvre', 'ouvres', 'ouvrons', 'ouvrez'], aliasesEn: ['open'] },
      { key: 'talk', fr: 'Parler', en: 'Talk', pos: 'verb', aliasesFr: ['parler', 'parle', 'dire', 'communiquer'], aliasesEn: ['talk', 'speak'] },
      { key: 'fear', fr: 'Peur / Craindre', en: 'Fear', pos: 'verb', aliasesFr: ['peur', 'craindre', 'craint', 'redouter'], aliasesEn: ['fear', 'afraid'] },
      { key: 'disregard', fr: 'Se désintéresser', en: 'Disregard', pos: 'verb', aliasesFr: ['desinteresser', 'ignorer', 'oublier', 'delaisser', 'mepriser'], aliasesEn: ['disregard', 'ignore'] },
    ],
  },
};

export const SENNAAR_STOP_WORDS = new Set([
  'le', 'la', 'les', 'l', 'un', 'une', 'des', 'du', 'de', 'd', 'au', 'aux',
  'a', 'en', 'dans', 'sur', 'vers', 'pour', 'par', 'avec', 'sans', 'et', 'ou',
  'ce', 'cet', 'cette', 'ces', 'son', 'sa', 'ses', 'leur', 'leurs',
  'the', 'an', 'of', 'to', 'in', 'on', 'at', 'for', 'with', 'and', 'or',
]);

export function normalizeTokenForSennaar(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9?]/g, '');
}

export type SennaarGlyphToken =
  | {
      kind: 'glyph';
      glyphId: string; // e.g. 'D_god' or 'B_question'
      key: string;
      fr: string;
      en: string;
      pos: SennaarPos;
      sourceWord: string;
    }
  | {
      kind: 'alchemist_number';
      value: number;
      sourceWord: string;
    }
  | {
      kind: 'unknown';
      sourceWord: string;
    };

export interface SennaarTranslationClause {
  tokens: SennaarGlyphToken[];
  hadQuestionMark: boolean;
  wasReorderedOsv: boolean;
}

export interface SennaarTranslationResult {
  language: SennaarLanguageMeta;
  lines: SennaarTranslationClause[];
  recognizedCount: number;
  unknownWords: string[];
  ignoredStopWords: string[];
  totalInputWords: number;
}

interface LookupMatch {
  entry: SennaarWordEntry;
  isPlural: boolean;
}

function buildLookup(meta: SennaarLanguageMeta): Map<string, LookupMatch> {
  const map = new Map<string, LookupMatch>();
  for (const w of meta.words) {
    const add = (alias: string, isPlural: boolean) => {
      const n = normalizeTokenForSennaar(alias);
      if (n && !map.has(n)) map.set(n, { entry: w, isPlural });
    };
    add(w.key, false);
    add(w.fr, false);
    add(w.en, false);
    w.aliasesFr.forEach((a) => add(a, false));
    w.aliasesEn.forEach((a) => add(a, false));
    w.pluralFr?.forEach((p) => add(p, true));
    w.pluralEn?.forEach((p) => add(p, true));
  }
  return map;
}

const LOOKUP_CACHE = new Map<SennaarLanguageId, Map<string, LookupMatch>>();

function getLookup(langId: SennaarLanguageId): Map<string, LookupMatch> {
  let cached = LOOKUP_CACHE.get(langId);
  if (!cached) {
    cached = buildLookup(SENNAAR_LANGUAGES[langId]);
    LOOKUP_CACHE.set(langId, cached);
  }
  return cached;
}

/** Handle French `ne ... pas` so we don't emit double negation (`not` twice). */
function filterRedundantNeBeforePas(rawWords: string[]): string[] {
  const norm = rawWords.map((w) => normalizeTokenForSennaar(w));
  const hasExplicitPas = norm.some((w) => w === 'pas' || w === 'non' || w === 'plus' || w === 'jamais');
  if (!hasExplicitPas) return rawWords;
  return rawWords.filter((_, i) => norm[i] !== 'ne' && norm[i] !== 'n');
}

export function translateTextToSennaar(
  text: string,
  langId: SennaarLanguageId,
  opts: {
    grammarMode?: 'authentic' | 'literal';
    ignoreArticles?: boolean;
  } = {},
): SennaarTranslationResult {
  const meta = SENNAAR_LANGUAGES[langId] ?? SENNAAR_LANGUAGES.devotees;
  const lookup = getLookup(meta.id);
  const grammarMode = opts.grammarMode ?? 'authentic';
  const ignoreArticles = opts.ignoreArticles ?? true;

  const rawLines = text.split(/\r?\n/);
  const lines: SennaarTranslationClause[] = [];
  let recognizedCount = 0;
  let totalInputWords = 0;
  const unknownWords: string[] = [];
  const ignoredStopWords: string[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      lines.push({ tokens: [], hadQuestionMark: false, wasReorderedOsv: false });
      continue;
    }

    const hadQuestionMark = trimmed.includes('?') && meta.id === 'bards';

    // Split on spaces and French apostrophes while keeping `?` attached or separate
    const preSplit = trimmed
      .replace(/[’']/g, "' ")
      .replace(/([.,;:!])/g, ' ')
      .replace(/\?/g, ' ? ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    const words = filterRedundantNeBeforePas(preSplit);
    const tokens: SennaarGlyphToken[] = [];

    for (const rawWord of words) {
      const cleanRaw = rawWord.replace(/['’]/g, '');
      const norm = normalizeTokenForSennaar(cleanRaw);
      if (!norm) continue;

      if (norm === '?') {
        if (meta.id === 'bards') {
          // Will wrap at clause level in authentic mode, or emit single question token in literal mode
          if (grammarMode === 'literal') {
            tokens.push({
              kind: 'glyph',
              glyphId: 'B_question',
              key: 'question',
              fr: 'Question',
              en: 'Question',
              pos: 'mod',
              sourceWord: '?',
            });
            recognizedCount++;
            totalInputWords++;
          }
        }
        continue;
      }

      totalInputWords++;

      // Special French "nous" or English "we" for languages without a single 'us' glyph
      if ((norm === 'nous' || norm === 'we' || norm === 'us' || norm === 'on') && meta.id !== 'anchorites') {
        const meEntry = meta.words.find((w) => w.key === 'me');
        const pluralEntry = meta.words.find((w) => w.key === 'plural');
        if (meEntry && grammarMode === 'authentic') {
          if (meta.id === 'devotees') {
            tokens.push(
              { kind: 'glyph', glyphId: `${meta.prefix}_me`, key: 'me', fr: 'Moi', en: 'Me', pos: 'pron', sourceWord: rawWord },
              { kind: 'glyph', glyphId: `${meta.prefix}_me`, key: 'me', fr: 'Moi', en: 'Me', pos: 'pron', sourceWord: rawWord },
            );
            recognizedCount++;
            continue;
          }
          if (pluralEntry && (meta.id === 'bards' || meta.id === 'alchemists')) {
            tokens.push(
              { kind: 'glyph', glyphId: `${meta.prefix}_me`, key: 'me', fr: 'Moi', en: 'Me', pos: 'pron', sourceWord: rawWord },
              { kind: 'glyph', glyphId: `${meta.prefix}_plural`, key: 'plural', fr: 'Pluriel', en: 'Plural', pos: 'mod', sourceWord: rawWord },
            );
            recognizedCount++;
            continue;
          }
        }
      }

      // Alchemist numbers (0..9999)
      if (/^\d+$/.test(norm)) {
        const n = parseInt(norm, 10);
        if (meta.hasNumerals && n >= 0 && n <= 9999) {
          tokens.push({ kind: 'alchemist_number', value: n, sourceWord: rawWord });
          recognizedCount++;
          continue;
        }
        unknownWords.push(cleanRaw);
        tokens.push({ kind: 'unknown', sourceWord: cleanRaw });
        continue;
      }

      // Compound "mon peuple" (2 words) in Anchorites -> wait, handled simply if "monpeuple" or via single match, let's check articles first
      const direct = lookup.get(norm);
      if (direct) {
        recognizedCount++;
        const { entry, isPlural } = direct;
        const pluralEntry = meta.words.find((w) => w.key === 'plural');
        const emitSingle = () =>
          tokens.push({
            kind: 'glyph',
            glyphId: `${meta.prefix}_${entry.key}`,
            key: entry.key,
            fr: entry.fr,
            en: entry.en,
            pos: entry.pos,
            sourceWord: cleanRaw,
          });

        if (isPlural && grammarMode === 'authentic' && entry.key !== 'peoples' && entry.key !== 'doors' && entry.key !== 'us') {
          if (meta.pluralRule === 'reduplicate') {
            emitSingle();
            emitSingle();
          } else if (meta.pluralRule === 'before_noun' && pluralEntry) {
            tokens.push({
              kind: 'glyph',
              glyphId: `${meta.prefix}_plural`,
              key: 'plural',
              fr: 'Pluriel',
              en: 'Plural',
              pos: 'mod',
              sourceWord: cleanRaw,
            });
            emitSingle();
          } else if ((meta.pluralRule === 'after_noun' || meta.pluralRule === 'compound_or_after') && pluralEntry) {
            emitSingle();
            tokens.push({
              kind: 'glyph',
              glyphId: `${meta.prefix}_plural`,
              key: 'plural',
              fr: 'Pluriel',
              en: 'Plural',
              pos: 'mod',
              sourceWord: cleanRaw,
            });
          } else {
            emitSingle();
          }
        } else {
          emitSingle();
        }
        continue;
      }

      // Check French/English stop-words (articles & prepositions)
      if (ignoreArticles && SENNAAR_STOP_WORDS.has(norm)) {
        ignoredStopWords.push(cleanRaw);
        totalInputWords = Math.max(0, totalInputWords - 1);
        continue;
      }

      unknownWords.push(cleanRaw);
      tokens.push({ kind: 'unknown', sourceWord: cleanRaw });
    }

    // Apply Bards authentic grammar (OSV + negation/question framing)
    let finalTokens = tokens;
    let wasReorderedOsv = false;

    if (grammarMode === 'authentic' && meta.id === 'bards' && tokens.length > 0) {
      // Check for negation or question
      const hasNot = tokens.some((t) => t.kind === 'glyph' && t.key === 'not');
      const hasQuestion =
        hadQuestionMark || tokens.some((t) => t.kind === 'glyph' && t.key === 'question');

      // Strip clause-level frame tokens before OSV reordering
      const core = tokens.filter(
        (t) => !(t.kind === 'glyph' && (t.key === 'not' || t.key === 'question')),
      );

      // Find first verb to split Subject (before verb) vs Object (after verb)
      const verbIdx = core.findIndex((t) => t.kind === 'glyph' && t.pos === 'verb');
      let reordered = core;
      if (verbIdx >= 0 && verbIdx < core.length - 1) {
        // S V O -> O S V (keep multiple adjacent verbs together if needed)
        let verbEnd = verbIdx + 1;
        while (verbEnd < core.length) {
          const nextTok = core[verbEnd];
          if (nextTok.kind !== 'glyph' || nextTok.pos !== 'verb') break;
          verbEnd++;
        }
        const subj = core.slice(0, verbIdx);
        const verb = core.slice(verbIdx, verbEnd);
        const obj = core.slice(verbEnd);
        if (obj.length > 0) {
          reordered = [...obj, ...subj, ...verb];
          wasReorderedOsv = true;
        }
      }

      if (hasNot) {
        const notTok: SennaarGlyphToken = {
          kind: 'glyph',
          glyphId: 'B_not',
          key: 'not',
          fr: 'Pas / Non',
          en: 'Not',
          pos: 'mod',
          sourceWord: 'pas',
        };
        reordered = [notTok, ...reordered, notTok];
      }
      if (hasQuestion) {
        const qTok: SennaarGlyphToken = {
          kind: 'glyph',
          glyphId: 'B_question',
          key: 'question',
          fr: 'Question',
          en: 'Question',
          pos: 'mod',
          sourceWord: '?',
        };
        reordered = [qTok, ...reordered, qTok];
      }
      finalTokens = reordered;
    }

    lines.push({
      tokens: finalTokens,
      hadQuestionMark,
      wasReorderedOsv,
    });
  }

  return {
    language: meta,
    lines,
    recognizedCount,
    unknownWords,
    ignoredStopWords,
    totalInputWords,
  };
}
