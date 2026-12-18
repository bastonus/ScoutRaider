# Manifeste produit ScoutRaider — objectifs revisités

## Notre raison d’être

ScoutRaider est un atelier de préparation pour les chefs scouts. Il réduit le travail technique qui ralentit la préparation d’un raid ou d’un grand jeu, afin que les chefs puissent proposer des épreuves plus variées : topographie, chiffrement et transmission.

Les chefs préparent et vérifient les supports. Les scouts les utilisent sur le terrain : ils ne sont pas le public visé par l’interface d’édition.

## Des raids et des grands jeux, dans une même application

Un grand jeu est une activité scénarisée : enquête, chasse au trésor, veillée ou jeu de piste. Il peut combiner des consignes, des codes, des transmissions et des cartes, sans nécessiter d’itinéraire.

Un raid topographique part d’un itinéraire : ScoutRaider calcule les tronçons, les distances et les azimuts, puis les présente dans un carnet. Le chef choisit ou répartit les épreuves, vérifie le parcours et prépare les versions participant et solution.

Les trois modèles proposés à l’accueil sont des raids sur cette application. On ne crée pas de séparation rigide entre grand jeu et raid : un même carnet peut accueillir un itinéraire, une carte, des codes et des consignes selon les besoins du chef.

Les calculs ne valident pas la sécurité du trajet. Les azimuts et consignes doivent être vérifiés sur carte et sur le terrain avant distribution.

## Le carnet, un document qui s’enrichit par blocs

L’unité de travail est une page de carnet. On ajoute l’itinéraire ou la carte au document quand on en a besoin, plutôt que d’ouvrir systématiquement un autre écran.

- **Codes et transmission** — les codes sont intégrés comme blocs dans le document. Chaque bloc permet de saisir le message, choisir une technique, voir le résultat, puis prévisualiser ou exporter localement.
- **Cartographie et itinéraires** — un seul et même espace pour choisir le fond, tracer, coter distances et azimuts, annoter et exporter. La composition de cartes avancée reste une direction produit tant qu’elle n’est pas effectivement disponible.
- **Ressources partagées** — elles regroupent les codes, les trames et les éléments réutilisables. Les moteurs de routage et les choix de parcours appartiennent à l’espace cartographie et itinéraires, pas à la bibliothèque de ressources.

Un code seul ne nécessite pas de carnet complet : il s’aperçoit et s’exporte depuis son bloc.

## Évolution identifiée : la planche libre

Une piste clairement identifiée est un mode de rédaction **« planche libre »** : une surface carrée ou de forme choisie, sans pagination, inspirée de Photoshop ou Figma, pour composer librement codes, textes et images. Son intégration dans la même application ou dans une application séparée reste à arbitrer. Il s’agit d’une piste, pas d’une fonctionnalité livrée.

## Ce qui est automatique — et ce qui reste au chef

ScoutRaider automatise les calculs de parcours et peut proposer une répartition d’épreuves. Il ne rédige pas à la place du chef un grand jeu complet et ne certifie pas qu’un itinéraire est sûr. Les contenus pédagogiques, les consignes, les épreuves et la reconnaissance du terrain restent sous la responsabilité du chef.

Dans l’interface, le mot **« générer » est réservé aux fonctions d’IA**. Pour la rédaction, les termes **« créer » et « créateur » sont interdits** : nommer l’action réelle (rédiger, composer, tracer, calculer, choisir, annoter, insérer, prévisualiser ou exporter).

## Principes d’interface

- **Traiter l’accueil comme une galerie de modèles.** Montrer immédiatement les **trois modèles de raid réels**, dans l’esprit d’une galerie de modèles Notion, Canva ou Google Docs, avec en plus un accès discret à un carnet vierge. Ne pas transformer la page de garde en lanceur de tuiles d’outils ni en catalogue Marketplace.
- **Montrer le résultat avant l’explication.** Chaque modèle utilise un aperçu réel du carnet, un titre spécifique et une action directe. Pas de visite guidée ni de gros pavé d’introduction.
- **Nommer les espaces par leur usage.** Les codes sont des blocs du carnet, et la cartographie comme la création d’itinéraires forment un seul espace : choisir le fond, tracer, coter, annoter, exporter.
- **Ouvrir sur une seule page de carnet.** L’itinéraire ou la carte s’ajoute au document quand on en a besoin ; on n’ouvre pas systématiquement un autre écran.
- **Éviter les intitulés génériques.** « Par où commencer ? » ou « Ouvrir une carte » ne décrivent pas le résultat attendu.
- **Éviter les longs tutoriels imposés.** L’écran doit donner envie d’agir immédiatement. Une aide facultative peut rester disponible, mais ne remplace pas un flux compréhensible.
- **Composer sans enfermer.** Un code s’exporte localement depuis son bloc sans imposer un carnet complet ; une carte s’édite sans itinéraire ; les uns et les autres s’insèrent dans un raid ou un grand jeu sans obliger à suivre un parcours unique.
- **Ne pas confondre partage et export.** Le SVG, l’image cartographique, le carnet PDF et le lien de partage sont des résultats différents, annoncés par leur nom.
- **Ne jamais forcer les majuscules.** Titres, badges et libellés restent en casse normale : pas de `text-transform: uppercase`.
- **Pas de séparateurs horizontaux.** Aucune ligne ni bordure horizontale de séparation : séparer par l’espace, le fond ou les cartes.
- **Survol sans décollement ni halo.** Interdire de soulever un élément au survol (`translateY`, élévation type carte) ainsi que tout glow ou halo lumineux, au survol comme ailleurs. Retour discret par changement de fond, de couleur, d’opacité ou de contraste.
- **Éviter les contours décoratifs.** Pour les nouvelles interfaces et les refontes, pas de stroke ni de bordure décorative autour des cartes, boutons et badges : privilégier la surface, l’espace ou le contraste. Les contours restent réservés à l’accessibilité/focus ou à une distinction fonctionnelle réelle.
- **Squircles alignés sur le logo.** Les arrondis des éléments carrés, rectangulaires et des boutons reprennent la courbure du squircle de `public/favicon.svg` (`corner-shape: superellipse(1.819)` sous `@supports (corner-shape: superellipse(2))`, soit des rayons proportionnels à ~45–50 % de la hauteur sur les boutons et formes carrées). Seules les pilules autonomes et les pastilles circulaires conservent `corner-shape: round` ; toute pilule ou pastille imbriquée dans un autre élément adopte la forme squircle.
- **Rayons concentriques ($R_{\text{ext}} = R_{\text{int}} + \text{marge}$).** Lorsqu’un élément arrondi (bouton, vignette, badge, champ) est imbriqué dans un conteneur plus grand dont les coins s’alignent, les marges autour de l’élément interne sont uniformes et le rayon externe vérifie $R_{\text{ext}} = R_{\text{int}} + \text{marge}$ (par exemple : carte `22 px` avec contrôle à `8 px` $\rightarrow$ `14 px`, carte de chaînage `18 px` avec `padding: 6 px` $\rightarrow$ boutons `12 px`).
- **Composant de chaînage compact et uniforme.** Chaque étape de la chaîne (active ou repliée, 1er, 2e, 3e code…) partage exactement les mêmes rayons (`--sr-cipher-card-r` et `--sr-cipher-btn-r`), la même hauteur et forme de boutons, aucun contour (`border: none`) et une largeur ajustée au contenu (`fit-content`, bornée à `100 %`) pour les messages courts.
- **Aperçus réels dès le premier regard.** Modèles et documents montrent leur contenu réel (SVG des codes, extraits texte, mini-cartes), jamais une carte vide ni un squelette générique.
- **Dates lisibles.** Écrire le jour en toutes lettres quand la place le permet (« Aujourd’hui », « Hier », « Il y a 3 jours », date complète) ; jamais de « J » isolé.
- **Pas de titre H1 redondant.** Un carnet ou un modèle ne répète pas en H1 le titre déjà affiché dans la barre.
- **Mémoriser les états de repli.** Les modèles sont repliables et leur état (ex. le chevron) est conservé entre deux sessions. La liste des carnets n’est pas repliable.
- **« Carnet vierge » en haut à droite.** Le bouton est aligné près du bonjour ou du titre.
- **Pas de CTA redondants.** Si toute une carte ouvre ou utilise déjà un modèle ou un document, ne pas ajouter de bouton « Utiliser » en doublon. Les actions essentielles restent compréhensibles sans multiplier les boutons.
- **Pas d’icône étoile ni étincelles.** Ne jamais utiliser Sparkles ou une icône équivalente dans l’interface.

## Maturité des fonctions

L’interface distingue les fonctions disponibles de celles qui restent à développer. Le tracé d’itinéraire, les calculs topographiques, les codes et les fonds de carte existants peuvent être présentés selon leurs capacités réelles. La composition avancée de cartes et le mode « planche libre » ne doivent pas apparaître comme des fonctions prêtes à l’emploi avant leur réalisation.

## Portée actuelle

La priorité est de rendre l’outil compréhensible et utile aux chefs qui le testent. Le projet ne promet pas aujourd’hui un déploiement national ni une infrastructure dimensionnée pour celui-ci. Le besoin immédiat de fonds SCAN 25 et de licence IGN est distinct de la maturité de l’outil et doit être présenté comme tel.

## Test de décision

Avant de garder un titre, un bouton ou un écran, vérifier qu’un chef peut répondre sans explication :

1. Quelle activité est-ce que je prépare ?
2. Quel résultat vais-je obtenir ?
3. Quelle action dois-je faire maintenant ?

Si l’aperçu ou le libellé ne répond pas à ces questions rapidement, simplifier l’écran plutôt que d’ajouter un tutoriel.
