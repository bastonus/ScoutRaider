# Changelog

Tous les changements notables apportés à ce projet seront documentés dans ce fichier.

Le format est basé sur [Keep a Changelog](https://keepachangelog.com/fr/1.0.0/),
et ce projet adhère au [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.14.0] - 2026-12-18

### Vitrine publique & accueil
- **Nouvelle page d'accueil publique (`/`)** : `PublicLandingPage` présente ScoutRaider (accessible connecté ou non), avec les trois raids prêts à ouvrir, une démonstration interactive de codage/chaînage et les visuels associés (`public/landing/`).
- **Aperçus visuels partagés** : nouveau composant `ProjectVisualPreview` et `projectPreview.ts` enrichi affichant le titre, le texte réel et les codes encodés sur fond papier avec `CipherEncodedOutput`, ou le logo SR-Doc pour un carnet vide.
- **Page Raids & Carnets refondue** : `ProjectsHomePage` et `ProjectsDashboardModal` remaniés pour aligner la navigation et les cartes de projets.

### Cartographie & import de traces
- **Import GPX / GeoJSON / KML** : nouveaux `traceImport.ts` et `MapTraceImportSection.tsx` pour détecter, analyser et importer des traces (avec dénivelé et waypoints) directement dans le carnet et sur la carte.
- **Réglages de carte & calques** : refonte de `MapSettingsModal`, `MapSettings`, `LayerManagerPanel`, `RoutePanel` et `FloatingSearch`.
- **Couleurs d'itinéraires plus lisibles** : palette d'itinéraires contrastée (`#1d4ed8`, `#ea580c`, `#15803d`, etc.) dans `routesReducer.ts`.

### Éditeur, design & documentation
- **Mode page par défaut** : `DEFAULT_CARNET_PAGE_LAYOUT.mode` passe à `'page'`.
- **Système visuel squircle** : jeton `--corner-squircle: superellipse(1.819)` (issu de `public/favicon.svg`) et rayons concentriques appliqués dans `src/index.css` et les composants, documentés dans `docs/MARKETPLACE_UI_ARCHITECTURE.md`.
- **Panneaux & ateliers** : mises à jour de `CipherEditPopup`, `TextualView`, `PageModeToolbar`, `UnifiedResourceHub`, `ExportModal`, `ShareModal`, `ModuleTestWorkbench`, `MenuBar`, `HelpModal`, `AccountButton` et `ContextMenuLibrary`.
- **Manifeste produit & documentation** : ajout de `docs/MANIFESTE_PRODUIT.md`, mise à jour de `README.md`, `index.html`, `docs/README.md` et des compétences `.agents/skills/`.

### Correctifs & qualité
- **Chiffrement Phillips** : correction de `shiftRow` dans `src/modules/phillips/index.ts` (mutation involontaire du tableau source), couverte par un nouveau test d'aller-retour sur les huit grilles dans `ModuleLogic.test.ts`.
- **Vérifications locales** : `tsc --noEmit` (0 erreur), `vitest run` (11 fichiers, 88 tests réussis), `vite build` (bundle `index-*.js` ~7,0 Mo / ~2,2 Mo gzip, `index-*.css` ~161 kB / ~35 kB gzip).

## [0.13.3] - 2026-12-09

### MCP plus explicite sur les textes éditables
- **Liste exhaustive** : `scout_get_annexe` et `scout_export_annexe` renvoient `editable_fields`, qui inclut désormais `title`, `subtitle`, `explanation` et **toutes** les clés de texte de l’annexe (lettres de l’arbre, légendes, crédits, libellés de schéma).
- **Légendes Morse éditables** : « Point (court) » et « Trait (long) » ont maintenant des clés (`morse_legend_dot`, `morse_legend_dash`) et se remplacent via `custom_labels`.
- **Aide intégrée** : `custom_labels_hint` et les descriptions de schéma expliquent que les clés valides sont celles de `editable_fields`.
- **Stub Leaflet durci** : le bundle d’annexes reste exécutable même lorsqu’un module importe Leaflet, sans casser le rendu.

## [0.13.2] - 2026-12-09

### Correctif serveur MCP
- **Cohérence du dispatch** : suppression d'un appel partiel à un provisionnement automatique de session invitée qui référençait une méthode absente. Les exports anonymes continuent de passer par `scout_guest_start`.
- **SVG transparent** : un export SVG demandé avec `transparent` (ou `background=transparent/none/auto`) conserve désormais un fond transparent au lieu d'un fond blanc.

## [0.13.1] - 2026-12-09

### Correctif rendu PDF WeasyPrint
- **Paire compatible** : passage à `weasyprint==62.3` + `pydyf==0.11.0`. WeasyPrint 61.2 appelait `pydyf.PDF(version, identifier)`, signature supprimée dans pydyf 0.11, ce qui provoquait `TypeError: PDF.__init__() takes 1 positional argument but 3 were given`.
- **Tests PDF** : les carnets participants/solutions et les annexes dédiées repassent sur la nouvelle paire, sans changement des gabarits ni de la mise en page.

## [0.13.0] - 2026-12-09

### Gestionnaire de calques de carte
- **Pile de superpositions** : empilement de plusieurs fonds avec opacité, visibilité et ordre de rendu par calque, en plus du fond de base.
- **Ajout par catégorie** : panneau « Ajouter une carte » filtrant les fonds, effets procéduraux et couches de base, avec vignettes des fournisseurs.
- **Gestion complète** : suppression, réorganisation et règles de priorité entre fond de base, surcouches transparentes et opaques.
- **Réglages de carte** : sélection d'une couche superposée directement depuis la modale de réglages.

### Effets cartographiques procéduraux
- **ScoutMap Effects** : parchemin, froissé, pli, bords, noir et blanc et fondu, avec intensité réglable.
- **Ink Engine** : rendu de fibres, taches et textures directement à l'écran, sans image supplémentaire.
- **Bouton de superposition** dédié dans la carte pour activer/désactiver les effets.

### Impression multi-pages du carnet
- **Vue « Zones d'impression »** : découpage automatique d'un itinéraire en plusieurs pages (jusqu'à 24), en portrait ou paysage.
- **Choix de l'échelle** (1:5 000 à 1:100 000) et calcul des emprises par page (`PrintZoneUtils`).
- **Aperçu paginé** avec mini-cartes, insertion dans le carnet et impression.

### Divers
- **Export d'image de carte** (`mapImageExport`) et ordonnancement des calques consolidé.
- **Marketplace** : barre de familles qui déborde proprement sur petit écran.
- **Dépendances** : catalogue de modules et registre MCP alignés.

## [0.12.11] - 2026-12-09

### Exports sans authentification
- **Annexes, codes et rendus directs** : `scout_export_annexe`, `scout_export_code`, `scout_get_annexe` et le rendu direct de `scout_render_segment` fonctionnent sans jeton ni compte invité.
- **Sortie inline** : SVG renvoyé directement, PNG en `image_base64` ; aucun artefact ni session temporaire n’est créé pour un appel anonyme.
- **Compte / projet** : le jeton reste requis uniquement pour accéder aux données d’un compte (projets, exports de projet, classeurs, PDF de carnet).
- **Transparence SVG** : `transparent: true` force un fond transparent aussi pour les exports SVG.

## [0.12.10] - 2026-12-09

### Rendu direct sans authentification
- **`scout_render_segment`** : un rendu direct (`module_id` + `text`, sans projet ni segment) fonctionne désormais sans compte ni jeton, comme `scout_encode_text`. Aucun artefact n’est stocké dans ce mode.
- **Segments existants** : le rendu d’un `project_id`/`segment_id` reste protégé et renvoie un message clair (`auth_required`) invitant à utiliser `scout_guest_start`.
- Les options de rendu (`color`, `background`, `format`, `theme`, `include_solution`) sont appliquées à l’identique.

## [0.12.9] - 2026-12-09

### Annexes MCP complètes (SVG + PNG)
- **Registre réel** : `src/logic/annexeRegistry.ts` et `src/logic/codeExport.ts` sont bundlés dans `annexe_runner.mjs`. Les 394 annexes sont générées par le même code que l’interface (schémas, tables de lettres/chiffres, explications, polices embarquées).
- **Nouveaux outils** : `scout_list_annexes`, `scout_get_annexe`, `scout_export_annexe`, `scout_export_code`.
- **Paramètres complets** : couleur d’accent, niveau d’aide, table des chiffres/lettres, explication, rayons/épaisseurs, libellés et couleurs personnalisés, texte de livre ; dimensions personnalisées (`width`/`height` ou `custom_width`/`custom_height`), ratios, ajustement, marges, échelle, `png_scale`, DPI, fond, transparence, bordures et rayon des coins.
- **PNG serveur** : rastérisation par Chromium headless (mêmes SVG/HTML que l’application), fond transparent ou couleur, sortie haute résolution.
- **Exports projet** : `scout_export_project` accepte `png`/`image` (dimensions, échelle, DPI, fond, transparence) et `csv`/`tsv` (séparateur configurable), en plus de PDF/HTML/srproj/JSON/Markdown.
- **Catalogue** : `scout_get_export_options` documente les sections `annexe` et `code` avec tous les defaults et bornes.

## [0.12.8] - 2026-12-08

### Modules à clé hors options
- **Bridge** : les modules dont l'API est `encode(text, key)` (masque jetable, chiffre de livre, etc.) reçoivent désormais correctement la clé au lieu de l'objet d'options.
- **Couverture** : 394/403 modules produisent un encodage direct ; les 9 restants sont des modules de carte/itinéraire/graphique sans encodage texte. Soroban fonctionne sur les nombres.

## [0.12.7] - 2026-12-08

### Liens publics et aperçu MCP
- **URLs publiques** : `/api/mcp/info` et les liens de connexion utilisent désormais `https://` derrière le reverse proxy au lieu de `http://`.
- **Aperçu** : repli Python natif uniquement lorsque le bridge Node n'a produit aucun SVG, pour éviter d'écraser un rendu réel.

## [0.12.6] - 2026-12-08

### Encodage MCP = vrais modules frontend
- **Bridge Node.js** : les 403 modules TypeScript sont bundlés (`module_runner.mjs`) et exécutés par le backend MCP. `scout_encode_text`, `scout_decode_text`, `scout_preview_module` et `scout_render_segment` utilisent désormais les mêmes `transform`/`encode`/`decode`/`renderSvg` que l’application.
- **Corrections** : Vigenère, ADFGVX, Bacon, clavier téléphone, Atbash, César, Sémaphore, etc. ne renvoient plus le texte clair ; les codes visuels produisent leur SVG réel.
- **Alias prioritaires** : un dossier/id exact (`vigenere`, `vertical`, `atbash`, `telephone_t9`) ne peut plus être écrasé par un mot-clé d’un autre module (`chiffre_autoclave`).
- **Docker** : ajout de Node.js (`nodejs`) et du bundle de modules dans l’image backend.
- **Fallback** : si Node.js est absent, les renderers Python natifs (Morse, Maritime, Templier, Vertical, cartes) restent utilisés.

## [0.12.5] - 2026-12-07

### Correctif catalogue en production
- **Catalogue embarqué** : génération de `module_catalog.generated.json` (403 manifests) et `module_settings.generated.json` (151 modules avec paramètres) dans `backend/app/modules`, inclus dans l’image Docker.
- **Fallback production** : si `src/modules` n’est pas présent dans l’image, le MCP charge l’index généré au lieu d’un catalogue vide.
- **Script** : `npm run catalog:modules` met à jour les deux index.
- Correction constatée en production : `catalog_size` repasse de 0 à 403 après redéploiement.

## [0.12.4] - 2026-12-07

### ScoutRaider — nom, icône et fenêtre épurée
- **Renommage** : le serveur MCP s’appelle désormais simplement **ScoutRaider** (`serverInfo.name`), y compris dans l’interface.
- **Icône déclarée** : `serverInfo.icons` pointe vers `/api/mcp/icon.svg` (logo ScoutRaider), utilisée par les clients MCP et la fenêtre.
- **Fenêtre ScoutRaider simplifiée** : suppression des compteurs, listes d’outils, longs textes et doublons. Restent la clé API, les documents, les deux liens directs et une instruction IA copiable.
- **Mon compte** : section renommée « ScoutRaider », texte allégé.
- **Menu** : groupe « ScoutRaider » au lieu de « IA & MCP ».

## [0.12.3] - 2026-12-07

### Catalogue complet & paramètres réels des 400+ codes
- **Catalogue complet** : le MCP lit désormais les 403 manifests `src/modules/*/manifest.json` (+ legacy), au lieu des 12 modules Python. Recherche par dossier, id manifeste, nom, description, mots-clés et alias.
- **Alias** : `vertical` → `codage_vertical`, etc. `scout_hub_query_catalog`, `scout_list_cryptographic_modules`, `scout_hub_get_manifest` et `scout_get_module_settings` exposent le catalogue réel.
- **Paramètres exacts** : extraction automatique des `*_SETTINGS` TypeScript vers `backend/app/modules/module_settings.generated.json` (script `scripts/extract-module-settings.mjs`). Les options, valeurs par défaut, min/max, choix, libellés et clés sont identiques à l’interface.
- **Vertical** : renderer SVG backend ajouté (alphabet 3×5, rotation -90°/aléatoire, courbes/droit, épaisseur, labels). `module_id: "vertical"` produit désormais un vrai SVG.
- **Rendu module** : `scout_get_module_settings`, resource `scoutraider://modules/{id}/settings`, et avertissement explicite quand un module existe mais que son renderer backend n’est pas encore porté.

### Export complet
- **`scout_export_pdf`** : raccourci PDF paginé (participant/solution/les deux, A4/A5/A3/Letter, orientation, marges, fond).
- **`scout_get_export_options`** : options SVG/PNG (dimensions, ratios, marges, fond, scale, pngScale), PDF/HTML/CSV/TSV, tailles A4/A5/A3/Letter, orientations, marges, en-têtes/pieds, colonnes CSV, formats `.srproj`/JSON/Markdown/classeur.
- **`scout_export_bundle`** : export « classeur » en ZIP multi-documents (manifest JSON + HTML par carnet).
- **`scout_export_project`** : surcharge `page_format`, `orientation`, `margins`, `background`.
- **Rendu segment** : largeur/hauteur/dpi et dimensions SVG personnalisables via `output_options`.

## [0.12.2] - 2026-12-07

### MCP visuel & cockpit simplifié
- **Maritime** : rendu SVG vectoriel authentique des pavillons ICS (couleurs, formes, fanions) au lieu du texte OTAN. Couleurs préservées, labels optionnels.
- **Templier** : rendu SVG vectoriel des croix de Malte (chemins, points, stroke `currentColor`) au lieu des glyphes dépendants d’une police.
- **Gilwell / Carte** : les outils de rendu acceptent désormais `segments` pour produire de vraies images topographiques ; carte statique générée depuis les coordonnées.
- **Cockpit IA & MCP unique** : suppression des onglets scénarisation/énigmes/audit/fournisseurs IA. Le modal se concentre sur les clés API, les documents du compte, les liens directs et les instructions à donner à l’IA.
- **Clé API sérieuse** : scopes lecture/écriture/export/IA/connecteurs, liste des documents du compte et modification via MCP.
- **Lien direct universel** : `server_url` (Server URL MCP) + `brief_url` JSON lisible par n’importe quelle IA, avec liste des documents et instructions.
- **Statut de connexion différé** : `waiting` → `connected` après le premier appel réel.
- **Menu IA & MCP** nettoyé : plus d’entrées obsolètes.

## [0.12.1] - 2026-12-07

### MCP — lien direct Claude & connexion différée
- **Lien « Server URL »** : `POST /api/mcp/connect-link` génère une URL temporaire prête à coller dans Claude → Settings → Connectors → Add custom connector.
- **Statut réel de connexion** : `GET /api/mcp/connection-status` passe de `waiting` à `connected` uniquement après le premier appel du client ; le modal « IA & MCP » interroge cet état.
- **Modal IA & MCP modernisé** : endpoint réel, versions, nombre d’outils/ressources/prompts, sessions invitées, connecteurs, suppression du `v1.0` et du `localhost:8000` codé en dur.
- **Fournisseurs IA** : les clés ne sont plus saisies ni stockées dans le navigateur ; le modal affiche les fournisseurs configurés côté serveur (Gemini, Claude, OpenAI, Ollama) et conserve le choix de modèle/température.

### Itinéraires, textes & rendu final
- **Outils MCP dédiés** : `scout_get_itinerary`, `scout_set_itinerary`, `scout_add_stage`, `scout_update_stage`, `scout_delete_stage`, `scout_reorder_stages`, `scout_set_theme`, `scout_attach_pois`, `scout_upsert_carnet_step`.
- **Édition de textes** : `scout_review_text` (longueur, lisibilité, mots requis/interdits), `scout_rewrite_text` (normalisation, remplacements, limite de longueur).
- **Rendu de segment** : `scout_set_segment_output`, `scout_render_segment`, `scout_edit_segment_text`.
- **Valeurs par défaut** : couleur **adaptative**, fond **transparent**, format **SVG**, thème `auto` ; possibilité de couleur fixe, thème clair/sombre, police et taille.
- **Itinéraire auditable** : `scout_review_itinerary` vérifie distance, longueur des segments, diversité/répétition des modules, POIs, thème et modules requis.

## [0.12.0] - 2026-12-07

### MCP complet & agents autonomes
- **Serveur MCP universel** : `POST /api/mcp` en JSON-RPC 2.0 / Streamable HTTP, réponses SSE, découverte `GET /api/mcp`, `GET /api/mcp/info` et schéma complet.
- **Plus de 60 outils** couvrant projets, blocs du carnet, encodage/décodage, Hub, solveur, POI/météo, IA, partage, assets, exports et recherche de code.
- **Sessions invitées sans clé** : `POST /api/mcp/session` crée un espace temporaire (24 h par défaut) avec jeton `sr_guest_…`, sans email ni mot de passe.
- **Clés API de compte** : création/liste/révocation, scopes (`read`, `write`, `export`, `ai`, `connectors`, `keys`, `admin`), stockage SHA-256 et affichage unique.
- **Interface compte** : section « Accès IA & MCP », adresse de connexion, création de clé, session temporaire et configuration client copiable.

### Versioning Yjs
- **Instantanés automatiques** : chaque sauvegarde enregistre une version JSON dédupliquée et, si disponible, l’update Yjs base64 + state vector.
- **API et outils** : liste, création, restauration, diff lisible, journal d’updates Yjs.
- **Client** : `collabClient.encodeSnapshot()` transmet l’état CRDT lors de la sauvegarde cloud.

### Fichiers temporaires & extraction
- **Artefacts** : upload texte/base64, métadonnées, téléchargement, TTL, quotas et nettoyage.
- **Extraction PDF** : texte page par page, métadonnées, images embarquées.
- **Images** : dimensions, EXIF, couleurs dominantes, vignette WebP.
- **SVG** : assainissement (scripts/on*/href externes), dimensions, textes.
- **Cartes** : GeoJSON/GPX/KML → bornes, distance, points, aperçu SVG.
- **Archives** : `.srproj`/ZIP en lecture sécurisée (anti zip-slip / zip-bomb), index et manifeste.
- **Code** : plan des fonctions/classes et extraction de texte.

### Recherche & prévisualisation
- **Recherche de code** restreinte aux dossiers autorisés (littéral ou regex), extraits et numéros de ligne.
- **Prévisualisation** projet (texte/Markdown/HTML) et module (SVG/texte) via artefacts.
- **Exports agent** : PDF, HTML, `.srproj`, JSON et Markdown directement téléchargeables.

### Infrastructure
- Nouvelles tables Alembic `api_keys`, `document_versions`, `temp_artifacts` (migration `004_mcp_integration`).
- Nginx : route MCP dédiée sans buffering pour le streaming SSE.
- Tests backend dédiés : session invitée, édition autonome, versions Yjs, extraction SVG/carte, scopes API et SSE.

## [0.11.0] - 2026-12-07

### Fonds de carte personnalisés
- **Ajout manuel de couches** : nouveau formulaire « Fond personnalisé » acceptant les services **XYZ/WMTS** (gabarit `{z}/{x}/{y}`) et **WMS** (nom de calque, version 1.1.1 ou 1.3.0, format, transparence).
- **Validation à la saisie** : libellé, URL, gabarit de tuiles ou nom de calque, zoom maximal et attribution sont contrôlés avant l'enregistrement.
- **Persistance locale** : les couches ajoutées sont conservées dans `localStorage` et rechargées au démarrage.
- **Gestion complète** : les fonds personnalisés apparaissent dans les réglages de carte et le hub de ressources, avec suppression directe.
- **Carte, mini-cartes et export** : le fond sélectionné est utilisé partout, y compris dans les aperçus du carnet et le rendu d'export.

## [0.10.1] - 2026-12-04

### Carte générale pleine page
- **Nouveau bouton « Carte générale »** à côté de « Profil altimétrique » : il insère en tête du carnet une carte pleine largeur cadrée sur tout l'itinéraire.
- **Disponible aussi via la palette `/`** dans le groupe « Topographie & Carte ».
- **Échelle adaptative** : le zoom est recalculé pour faire tenir l'intégralité du tracé dans la page, sans contrainte d'échelle stricte.
- **Avec ou sans itinéraire** : le menu du bloc permet d'afficher ou de masquer le tracé ; le reste du rendu (départ/arrivée, annotations, fond de carte) reste identique.
- **Nouvelle trame « Cartes uniquement »** dans les trames de raid : toutes les étapes sont des cartes, aucun code chiffré.

## [0.10.0] - 2026-12-04

### Éditeur — flux unifié carte + blocs libres
- **Ordre unifié avec ancrage** : les blocs libres (markdown, codes, annexes…) s'intercalent avec les étapes générées par la carte. Chaque bloc mémorise le tronçon après lequel il doit apparaître ; un recalcul de carte le replace automatiquement sans l'écraser.
- **Déplacement inter-types** : les blocs libres peuvent être glissés au-dessus ou en dessous d'une étape carte, seuls ou en groupe. Le bouton `+` d'une étape carte insère un vrai bloc libre juste après elle.
- **Ajout de code inline** : le sélecteur de code d'une étape carte crée désormais un bloc libre dans le flux (au lieu d'un bloc manuel invisible).

### Éditeur — sélection multiple
- **Ctrl/Cmd+A, clic Maj et Ctrl/Cmd+clic** sélectionnent plusieurs blocs de types différents, y compris les étapes générées par la carte.
- **Actions groupées** : changer le code, supprimer, dupliquer, monter/descendre le groupe (lorsque c'est pertinent), aligner, colorer et chiffrer la sélection.
- **Surlignage natif** : une sélection qui traverse plusieurs blocs ouvre également la barre d'actions groupées.

### Éditeur — menu contextuel des étapes carte
- **Même menu que les blocs libres** : clic droit sur un texte généré par la carte ouvre le menu unifié (modifier, chiffrement/codes, couleurs, alignement, actions).
- **« Transformer en code » corrigé** : le changement de code d'une étape calculée est conservé après recalcul de la carte (l'étape est marquée comme éditée) et peut être édité dans la zone choisie.

### Mise en page & export
- **Remplissage de page** : l'espace restant sous les cartes est désormais comblé, avec une marge interne éditable et un CSS dédié inclus dans le build.
- **Pagination stable** : les calculs sont gelés pendant l'édition et le remplissage est verrouillé, ce qui supprime le clignotement et les sauts de page.
- **Export fidèle** : l'export utilise une instance paginée hors écran du carnet, calculée avec la même fonction que le mode page — y compris sur mobile ou depuis la carte, sans imposer de marges A4.

### Cartes
- **Découpes conformes** : application des specs de tronçons 400–1200 m, marge de l'échelle réservée et rééquilibrage pour éviter les tronçons trop courts.
- **Parcours complet** : la carte d'arrivée est conservée en fin de parcours.

### Mobile & responsive
- **Zone visible fiable** : suivi du `visualViewport` pour que la barre d'outils et le footer restent accessibles quand le clavier ou la barre du navigateur apparaît.
- **Page projets stabilisée** : plus de sauts de mise en page à l'ouverture.
- **Réorganisation tactile** : les contrôles d'édition s'adaptent aux petits écrans.

## [0.9.0] - 2026-12-04

### Collaboration temps réel (Yjs)
- **Document partagé en direct** : synchronisation Yjs de l'état applicatif et du carnet via un serveur WebSocket dédié (`server/collab-server.mjs`), avec fusion des modifications concurrentes.
- **Carnet bloc par bloc** : ordre, métadonnées et contenu de chaque bloc sont synchronisés séparément ; le texte d'un même bloc vit dans un `Y.Text` et fusionne caractère par caractère.
- **Lecture seule & hors ligne** : collaboration désactivée proprement hors ligne avec repli local, et documents non partagés éditables normalement.
- **Fiabilité de l'autosave** : suppression des boucles de polling, annulation des sauvegardes en attente lors d'une mise à jour distante, blocage des sauvegardes identiques et gestion des conflits 409.

### Export PDF serveur & cartes
- **Rendu PDF côté serveur** : génération via Chromium headless avec repli WeasyPrint, sans panneau d'impression, avec barre de progression et pourcentage d'assemblage.
- **Cartes fidèles** : tuiles suréchantillonnées (zoom +2), échelle stricte 1:25 000 par défaut et découpage en tronçons contigus (`mapLayout`), avec réglage du détail des cartes.
- **Robustesse** : timeout nginx étendu, erreurs détaillées, limites de taille et moteur PDF exposé pour diagnostic.
- **Aperçus & menus** : mini-cartes enrichies, menus contextuels unifiés et finitions mobiles.

### Mot de passe oublié
- **Lien sur la page de connexion** : « Mot de passe oublié ? » ouvre un formulaire dédié pour saisir l'adresse email du compte.
- **Email de réinitialisation** : envoi d'un lien sécurisé à usage unique (valable 60 minutes), avec réponse générique pour ne pas révéler l'existence d'un compte.
- **Page de réinitialisation** : `/reset-password?token=…` avec confirmation du nouveau mot de passe, contrôle de robustesse et messages d'erreur explicites.
- **Email de confirmation** : un second message prévient l'utilisateur lorsque son mot de passe a bien été réinitialisé.
- **Base de données** : colonnes `password_reset_token_hash` / `password_reset_expires` et migration Alembic `003_password_reset`.

### Notifications de partage
- **Demande d'accès** : le propriétaire reçoit un email avec le nom, l'adresse et le message du demandeur, ainsi qu'un lien direct vers le document. Le demandeur reçoit un accusé de réception.
- **Décision d'accès** : le demandeur est prévenu par email lorsque sa demande est acceptée (avec le rôle accordé) ou refusée.
- **Nouveau collaborateur** : l'utilisateur ajouté reçoit un email indiquant l'invitant, le document et son rôle (lecteur ou éditeur).
- **Retrait de collaboration** : l'utilisateur retiré est informé par email que son accès au document a été supprimé.

### Cache & déploiement
- **Assets versionnés** : cache-bust des fichiers pour éviter les 404 Cloudflare pendant un déploiement ; nginx ne met plus en cache un asset 404.
- **Collaboration en production** : URL WSS dédiée (`collab-scoutraider`) et activation Yjs côté build.

## [0.8.0] - 2026-12-03

### Mode invité & sauvegarde locale
- **Démarrage direct en invité** : l'application ouvre l'espace de travail sans compte, avec un badge « Mode invité » et la création de documents locaux mise en avant.
- **Rappel de sauvegarde** : panneau `GuestSaveReminder` à l'ouverture et après édition, avec synchronisation cloud, connexion et option « Ne plus me rappeler ».
- **Brouillons locaux** : le document de l'éditeur est conservé dans `localStorage` et réinjecté dans la sauvegarde cloud (`saveToCloudNow`) pour ne rien perdre.

### Inscription & vérification
- **Inscription fiable** : écran d'attente de vérification email, renvoi du lien et gestion des erreurs.
- **Connexion** : le bouton Connexion ouvre bien la page de connexion ; message d'accueil simplifié pour les utilisateurs sans compte.

### Export & partage
- **Fenêtre d'export refondue** : aperçu paginé pixel-par-pixel, formats PDF/PNG/HTML/CSV/TSV, réglages de page, marges, en-tête/pied et polices embarquées.
- **Partage refondu** : onglets Partage/Export, rôles et permissions, lien de partage, invitations et gestion des accès.
- **Ressources** : ajustements du hub Marketplace et des panneaux associés.

### Mobile & interface
- **Bottom sheets** : nouveau hook `useBottomSheetDrag` pour fermer les panneaux en les faisant glisser vers le bas.
- **Recherche & carte** : recherche flottante et panneaux améliorés, meilleure ergonomie mobile.
- **Page d'accueil** : section « Modèles » / quickstart, badge invité, cartes et états simplifiés.

## [0.7.1] - 2026-12-03

### Compte & vérification email
- **Lien de vérification robuste** : endpoint `GET /api/auth/verify-email/confirm` qui valide le token puis redirige vers `/#/verify-email?status=success|invalid`; la page affiche le bon état et redirige vers les projets après succès.
- **Validation en temps réel** : disponibilité du pseudo et de l'email à l'inscription (`/api/auth/check-availability`), politique de mot de passe partagée et retours immédiats dans le formulaire de connexion.
- **Interface compte** : champs visibles, en-tête de compte aligné sur la Marketplace et redirection post-vérification.

### Carnet
- **Annexes** : l'entrée « Autres annexes non utilisées » n'est plus affichée quand le carnet ne contient aucune annexe active ou détectée.

### CI & backend
- Tests de santé et de partage alignés sur la version réelle et les rôles normalisés (`viewer`) ; mots de passe de test conformes à la politique (majuscule + chiffre).
- `pydyf==0.10.0` épinglé pour restaurer la génération PDF avec WeasyPrint 61.2.

## [0.7.0] - 2026-12-03

### Compte, vérification email & espace personnel
- **Vérification d'adresse email** : un email de vérification est envoyé à l'inscription, avec nouvelle page `/verify-email` (chargement, succès, erreur), renvoi du lien et rafraîchissement du profil.
- **Page Compte** : modification du nom d'utilisateur, de l'adresse email (mot de passe actuel requis) et du mot de passe ; emails de notification après changement d'email ou de mot de passe.
- **Menu de compte unifié** : composant `AccountButton` (profil, projets, marketplace, déconnexion) réutilisé sur les pages hors éditeur, avec `AppFooter` commun.
- **Backend** : migration `002_email_verification`, endpoints `verify-email`, `resend-verification`, `PATCH /me` et `change-password`, service email SMTP/Brevo et champ `email_verified`.

### Marketplace — aperçus de thèmes sur Garage S3
- **Images servies depuis S3** : les aperçus de thèmes ne sont plus embarqués dans le bundle ; ils sont stockés sur Garage S3 (`themes/<slug>.webp`) et servis par l'API `/api/marketplace/theme-previews/<slug>` avec cache public.
- **Upload outillé** : script `scripts/upload_theme_previews.py` (téléchargement, recadrage 16:9, conversion WebP, upload) et endpoints d'administration pour lister, téléverser et supprimer les aperçus.
- **Cartes de thèmes** : `resolveThemePreviewUrl` / `getThemePreviewSlug` gèrent les clés S3, les URLs absolues et les chemins API, avec repli propre quand l'image manque.

### Projets & interface
- **Page Raids & Carnets refondue** : bascule grille/liste, sélection multiple, section Marketplace, cartes « nouveau projet » et état vide des documents partagés.
- **Aperçus réels des documents** : `projectPreview` met en cache un extrait du contenu par utilisateur, complète les résumés API manquants et affiche dates relatives et titres nettoyés.
- **Ressources Marketplace** : nouveau composant `MarketplaceResourcePreview` pour prévisualiser codes, cartes, routages, trames et thèmes hors éditeur.
- **Icône `.srdoc`** : icône dédiée pour l'association des fichiers ScoutRaider.

### CI
- **Hook Coolify fiabilisé** : script unique, validation HTTP/JSON, échec explicite, déclenchement manuel et groupe de concurrence pour éviter les doubles déploiements.

## [0.6.2] - 2026-12-03

### Espace Documents — aligné sur la vue Projets
- **Même langage visuel** que la page `Raids & Carnets` : barre supérieure, titre de page, onglets `Tous / Mes projets / Partagés`, recherche avec actualisation.
- **Mêmes cartes document** : aperçu carnet, badges Public/Privé/Rôle, propriétaire, date relative, actions partager / copier le lien / supprimer.
- **Mêmes états** : chargement, erreur, grille vide et action « Nouveau projet ».
- **Lien copié canonique** : `#/d/<projectId>`, identique au lien du fichier de base.

### Partage, accès et permissions
- **Popup de partage alignée sur la page de connexion** : surfaces neutres (`#1C1C21` / `#27272A`), champs et boutons du design system, accent vert du logo, libellés de sections cohérents et indicateur discret d'actualisation.
- **Chargement des permissions instantané** : cache mémoire avec affichage immédiat des dernières données connues, revalidation silencieuse en arrière-plan, préchargement des permissions après ouverture d'un document et squelettes de chargement à la place du texte d'attente.
- **Page de demande d'accès** : l'ouverture d'un document sans autorisation redirige désormais vers `/access/:projectId` (au lieu d'une popup par-dessus le document), avec retour vers le document après connexion.
- **Rôles de partage normalisés** : `read`/`edit` renvoyés par l'API sont convertis en `viewer`/`editor` ; un document partagé ne peut plus être autosauvegardé par un lecteur et n'est plus remplacé par une copie locale.
- **Liens partagés fiables** : le document précédent est vidé pendant le chargement d'un lien, et le backend refuse d'enregistrer sous un identifiant qui n'appartient pas à l'utilisateur.
- **Un seul lien par document** : le lien de partage utilise désormais l'identifiant du projet (`#/d/<projectId>`), exactement comme le lien du fichier de base, au lieu d'un token `doc_…` distinct. Les anciens liens restent compatibles.

### Éditeur de codes — chaîne compacte et alignée à gauche
- **Une seule colonne verticale** : la chaîne des codes empilés ne se replie plus en lignes horizontales ni en colonnes défilantes. La carte active occupe la largeur, les autres étapes se replient sur une seule ligne compacte, **alignée à gauche** (même bord que la carte active et le bouton d'ajout).
- **Bouton « + Chaîner un code »** aligné à gauche, avec la surface et le rayon des contrôles de la chaîne (plus de pastille noire flottante), en bas du bloc ou en haut lorsque le sens de lecture est inversé. Il reste **toujours affiché, même avec un seul code** (y compris un code graphique).
- **Languette du code actif** : la barre de contrôles n'est plus une pilule flottante au-dessus de la carte ; elle est attachée à la carte comme un onglet, avec le **6 points de préhension intégré** dedans. Le coin supérieur gauche de la carte s'aligne sur la languette.
- **Flèches centrées** : chaque flèche entre deux codes est centrée sur la largeur du **plus petit des deux blocs** qu'elle relie (mesure réelle des cartes), au lieu du centre de la popup.
- **Échap ferme la chaîne** : la touche `Échap` ferme d'abord le sous-menu éventuel (sélecteur de code / paramètres), puis la chaîne des codes, quel que soit l'élément qui a le focus.
- **Fermeture au clic extérieur** : un clic ailleurs ferme la chaîne ; un **second clic sur le bloc de code actif** la ferme aussi sans la rouvrir (le clic est intercepté en phase capture).
- **Poignée de redimensionnement** : le bloc déplié possède une poignée à glisser pour agrandir sa zone de texte — **en bas de la zone quand le bloc n'est pas aligné sur le bas de la page**, en haut quand il touche déjà le bas (pas de place pour tirer vers le bas). Ce choix ne dépend pas du sens de lecture de la chaîne. Elle **n'est pas limitée à la règle des 1/2 page** : la zone peut grandir jusqu'à la hauteur utile de l'écran, et **la popup entière s'étend avec la chaîne** pour ne pas la couper.
- **Placement sur la portion visible** : pour un code qui dépasse l'écran ou s'étend sur plusieurs pages, la chaîne se positionne par rapport à la partie visible du bloc (et non à ses coordonnées hors écran). Le sens de lecture et le placement se retournent ainsi au même moment.
- **Affichage du code inchangé** : quand la chaîne est active, le code affiché (y compris sur plusieurs blocs/pages) n'est plus teinté en vert ; seul un **contour vert** est ajouté.
- **Pagination préservée pendant l'édition** : les codes longs restent découpés sur plusieurs pages même quand la chaîne est active. `collectBreakableSubItems` utilise directement les jetons `data-sr-page-subitem` de la pastille WYSIWYG active (sans reparenter le DOM géré par React) ; il ne fusionne plus un wrapper inline court qui contient un enfant plus haut qu'une page ; la pagination relance un passage si des mutations arrivent pendant un calcul.
- **Nettoyage DOM robuste** : la sortie du mode page retire les wrappers de pagination avec `replaceWith` et vérifie leur parent, ce qui évite l'erreur `Failed to execute 'removeChild' on 'Node'` quand React a déjà détaché le nœud.
- **Menu « Espace / ligne de décodage »** : le réglage n'utilise plus un simple `<select>` natif. Chaque option affiche un **aperçu réel sur deux lignes de code** — compact, espacement, ligne continue ou pointillée — pour choisir la mise en page sans ambiguïté.
- **Guide de décodage sur blocs fragmentés** : pour un code plus haut qu'une page, le trait continu/pointillé est désormais porté par **chaque ligne atomique** (`.sr-cipher-line`) au lieu du parent, y compris dans la **pastille active de l'éditeur WYSIWYG quand la chaîne est affichée**. Il suit donc les sous-blocs et les sauts de page au lieu de rester continu sur tout le bloc.
- **Style cohérent au repos / en édition** : le rendu inline de la pastille active utilise maintenant le même conteneur `inline-block` que `.cipher-inline` (largeur, alignement vertical, retour à la ligne). À la fermeture de la chaîne (Échap, clic extérieur, second clic), le bloc quitte aussi le mode édition WYSIWYG et retrouve exactement l'affichage au repos, au lieu de conserver le style d'édition.
- **Positionnement sans saut** : le popup calcule sa position en `useLayoutEffect` avant le premier rendu peint, sans `requestAnimationFrame` intermédiaire ; il apparaît directement au bon endroit au lieu d'apparaître puis de se déplacer.
- **État déplié conservé** : l'étape ouverte est suivie par référence, si bien qu'un ajout, une suppression, un remplacement de code ou un réordonnancement par glisser-déposer ne change pas le bloc déplié (les index repliés/dépliés sont recalculés).
- **Sélecteur du premier code entièrement vert** (`#ABF1BA`, texte sombre) ; les autres sélecteurs restent blancs avec texte sombre, sans perdre leur fond à l'ouverture de l'édition.
- **Barre de contrôles du mode page préservée** : le popup est repositionné sous la barre flottante (format, zoom, « Avec/Sans pages », agrandir le carnet) pour ne jamais bloquer l'accès à ces boutons, y compris le bouton maximiser.
- **Glisser-déposer depuis la Marketplace** : un code glissé depuis la Marketplace ou le hub de ressources est ajouté au carnet, et automatiquement installé s'il ne l'est pas déjà.

### Mémoire du layout & comportement responsive
- **Layout conservé entre refresh et sessions** : mode Carte / Carnet / Partagé, dernier écran mobile, ratio de séparation, ouverture et hauteur des panneaux Calques/Étapes, largeur du panneau Marketplace.
- **Itinéraires et calques** : l'état du document (itinéraires, ordre des calques, sélection) reste sauvegardé par l'autosave existant.
- **Mobile** : un seul écran à la fois (Carte **ou** Carnet), jamais les deux ; le choix est mémorisé séparément du mode desktop.
- **Fermeture automatique** : le panneau Marketplace se ferme quand la zone principale passe sous 600 px ; en vue partagée, le plus petit panneau se ferme sous 880 px de largeur disponible. Chaque panneau conserve une largeur minimale lisible.
- **Zoom mode page** : la page est toujours ajustée à la largeur disponible ; un zoom manuel ne peut pas dépasser ce qui tient à l'écran, et les pages ne sont plus coupées à gauche/droite lors du redimensionnement.

### Barre du mode page — une seule ligne, sans doublons
- **Barre de 40 px** dédiée aux réglages de page : format, orientation, marges, en-tête/pied et affichage, avec repli automatique du groupe dans un menu **Page** dès que la partie textuelle manque de largeur.
- **Export unique** : les boutons PDF / PNG / HTML et le menu **Exporter** de la barre de page sont supprimés ; seul le bouton **Exporter** de la barre principale subsiste.
- **Mode « Avec pages / Sans pages » et Agrandir / Réduire intégrés à la barre des paramètres** en haut de l'éditeur, alignés à droite comme les autres commandes de la barre (sans conteneur en pilule).
- **Mise en forme dans la barre du haut** : gras, italique, souligné, barré et code, affichés uniquement lorsque la largeur allouée au panneau texte le permet.
- **Insertion de bloc** : le clic sur **+** fait défiler le carnet jusqu'au nouveau bloc, y compris en fin de document.
- **Zoom et pagination dans la barre du bas** (à côté de **Solutions**) : zoom − / %, + et numéro de page éditable pour sauter directement à une page.
- **Responsive à la largeur du panneau texte** : le repli de la barre et des libellés utilise la largeur allouée à l'éditeur (container queries), pas celle de la fenêtre.
- **Titre du document** : retour à la ligne (`overflow-wrap: anywhere`) et hauteur recalculée à chaque changement de largeur, sans troncature.

## [0.6.1] - 2026-12-03

### Marketplace — en-tête de page sur une ligne
- **Barre unique de 52 px** sur toutes les largeurs : les onglets, la recherche et les actions restent alignés sur une seule ligne, sans passage à la ligne ni chevauchement.
- **Repli progressif** : le libellé « Marketplace » est masqué sous 700 px, le compteur **Enregistrés** sous 520 px, et la recherche se compresse jusqu'à 72 px tout en restant utilisable.
- **Nouveaux accents** : onglet actif, bascule **Enregistrés** et anneau de focus de la recherche reprennent le vert du logo (`#ABF1BA`) et ses déclinaisons translucides.
- **Débordement Priorité+** conservé : les catégories qui ne tiennent plus sont repliées dans le menu « Plus » avec la catégorie active toujours visible.

### Page Projets alignée sur le design Marketplace

#### `/projects` — Raids & Carnets
- **En-tête unifié** : barre de 52 px identique à la Marketplace (logo, nom, badge de version, séparateur, libellé mono « Raids & Carnets »), bouton **Marketplace** en style neutre et menu de session compact.
- **Zone de travail** : largeur maximale de 1120 px, surtitre mono « Espace de travail », titre `clamp(20→24 px)` et sous-titre contextuel (salutation ou mode invité).
- **Barre d'outils** : onglets `Tous / Mes projets / Partagés` reprenant les jetons `sr-mkt-tab` (état actif neutre, compteurs tabulaires) et recherche `sr-mkt-search` avec effacement et actualisation intégrés.
- **Cartes de carnet** : surface `sr-card` (12 px, bordure subtile), aperçu de page avec lignes et badge « CARNET », titre, badges Public/Privé · rôle · propriétaire, propriétaire, date relative et actions copier/supprimer.
- **États vides & invité** : panneaux en pointillés sur `--bg-dark`, icône encadrée, texte d'aide et actions primaires/secondaires, cohérents avec la Marketplace.
- **Jetons de design** : remplacement des couleurs hexadécimales codées en dur par les variables du thème (`--bg-*`, `--border-*`, `--text-*`, `--mkt-ref-green`, `--semantic-*`), y compris pour les états de survol.

#### Déploiement
- **Build `dist/` synchronisé** : le `Dockerfile` servant `dist/` précompilé, le bundle est régénéré et commité pour que Coolify publie réellement la nouvelle interface.
- **Redéploiement Coolify** : workflows `deploy.yml` et `release.yml` corrigés pour appeler l'API en `POST` authentifié (`COOLIFY_WEBHOOK_URL` + `COOLIFY_API_TOKEN`).

## [0.6.0] - 2026-12-02

### Marketplace unifiée, dispositions multiples & synchronisation des ressources

#### Architecture unifiée de la Marketplace (`UnifiedResourceHub.tsx`)
- **Quatre dispositions pilotées par le même hub** : `page` (grand écran depuis le menu Projets), `modal` (pop-up centrale 1260 px), `sidebar` (panneau docké à droite du studio) et `panel` (bibliothèques mono-catégorie : Codes, Cartes, Trames, Thèmes).
- **En-tête intégré au hub** : logo Marketplace, retour, onglets de catégories avec dépassement (`CategoryOverflowBar`), recherche centrale, filtre/ralentisseur, bascule **Enregistrés (n)**, bouton d'agrandissement et de fermeture. Sur la page Electron, la barre reste déplaçable (`-webkit-app-region: drag`) tout en conservant les contrôles de fenêtre natifs à droite.
- **Navigation partagée entre toutes les vues** : nouvel état `marketplace_nav` (`activeCategory`, `savedOnly`, `selectedCodeId`, `selectedResourceKey`, `searchQuery`, `proximityRefId`) et action `SET_MARKETPLACE_NAV`, afin qu'une recherche ou un détail ouvert dans la barre latérale soit retrouvé à l'identique dans la modale et sur la page.
- **Recommandations de proximité** : tri par affinité (`marketplacePreviewPrefs`, `manifestAffinity`) et exploration « codes proches » depuis la fiche d'un module.

#### Codes & énigmes (`CipherMarketplaceView.tsx`)
- **Cartes `CipherModuleCard`** : aperçu réel (SVG, spécimen encodé, annexe), favori persistant, action **Insérer**, nature/famille, badges d'installation et infobulle historique.
- **Fiche `CipherDetailView`** : barre supérieure fixe (retour, Enregistrer/Retirer, Insérer, fermer), carrousel d'aperçus (spécimen, annexe, encodage en direct), zone « Informations techniques », liens externes, et section **Codes proches**.
- **Aperçus différés** (`LazyPreviewSlot`, `ScrollFadeRow`) pour limiter le coût de rendu des 400+ modules et conserver un scroll fluide.

#### Données, bibliothèque & backend
- **Connexion intelligente** : `CloudAuthService.listMarketplaceModules()` et `getUserLibrary()` alimentent les cartes communautaires ; `addToUserLibrary()` / `removeFromUserLibrary()` synchronisent les favoris. En cas d'API indisponible, le hub retombe proprement sur les ressources locales (modules, cartes IGN, moteurs de routage, trames, thèmes).
- **Notation enrichie des trames et thèmes** : `PresetData` accepte `id`, `isCustom`, `stagesCount`, `maxDistanceKm`, `alternatingCiphers`, `constraints` ; `ThemeData` accepte `id`, `name` et `accent`. `PresetsManager.getAllPresets()` / `getPreset()` renvoient désormais les métadonnées complètes.
- **Chronologie** : ajout de `parseEraToYear()` / `getModuleChronologyYear()` (`moduleHistoryCatalog.ts`) pour trier les modules par époque (Antiquité, Moyen Âge, Renaissance…).

#### Panneaux, notifications & édition
- **Panneaux latéraux refondus** : `RightSidebar` porte le titre Marketplace et délègue l'en-tête au hub ; `MarketplaceModal` masque son ancien header (`hideHeader`) pour laisser le hub gérer la mise en page ; `MarketplacePage` n'a plus de barre 56 px séparée et conserve les contrôles Electron.
- **Notifications actionnables** : `Notification` supporte `success`, `actionLabel` et `onAction` ; `NotificationOverlay` affiche un bouton d'action (ex. **Annuler** après activation d'un fond de carte ou d'un thème) et un état de succès.
- **Annexes en lecture seule** : `ModuleAnnexeBody` accepte `readOnly` pour les aperçus Marketplace (pas d'édition inline, pas de menu contextuel), tout en conservant l'édition complète dans le carnet.

#### Design system & accessibilité
- **Nouveaux jetons CSS** : `--neutral-active-*`, `--mkt-ref-green`, `--cta-green-*`, et bloc `MARKETPLACE SYSTEM` (cartes concentriques 12 → 8 → 6 px, onglets, recherche, skeleton, carrousels, focus visibles).
- **Composants partagés** : `MarketplaceLogoIcon`, `CategoryOverflowBar`, `FamiliesOverflowBar`, `LazyPreviewSlot`, `ScrollFadeRow` ; ajout de `hideHeader` accessible au primitif `Modal` (`aria-label` de repli).
- **Responsive** : bascule automatique bottom-sheet sur tablette/mobile, en-tête qui passe sur deux lignes, et conservation des cibles tactiles de 30 px minimum.

#### Qualité & build
- `npm run typecheck` : 0 erreur.
- `npm run test` : 5 fichiers / 41 tests passés (`vitest run`).
- `npm run build` : bundle Vite compilé avec succès (CSS Marketplace ajoutée, ~118 kB).
- **Recherche insensible aux accents** : `vigenere` retrouve « Vigenère », et les identifiants de modules sont indexés (normalisation NFD partagée par le hub et la vue Codes).
- **Migration douce** : `marketplace_nav` est hydraté par défaut pour les documents existants et exclu de la sérialisation `.srdoc` (état de session, non persistant).

## [0.5.1] - 2026-12-02

### Carnet Text Studio, 370+ modules de chiffrement, Marketplace & Catalogue pop-up

#### Carnet textuel (`TextualView` + `TextVisualEditor`)
- **Nouvel éditeur de carnet intégré** : `TextualView.tsx` remplace le corps textuel principal par `TextVisualEditor.tsx` et ses sous-composants (`WysiwygMarkdownEditor`, `UnifiedCipherEditor`, `MarkdownCipherRenderer`, `VisualBlockEditors`, `AnnexeDrawer`, `SlashPalette`, `ContextMenuLibrary`, `CodeExportModal`), avec `hideTitleHeader={true}`, `hideFloatingFooter={true}` et `embedded={true}` afin d'éviter toute duplication du header ou footer du studio autonome.
- **Typographie normale & alignement sans marge** : l'édition (blocs chiffrés et pastilles inline `.sr-cipher-pill-input`), l'aperçu, le rendu par défaut des codes textuels (`TEXT_CIPHER_FONT_FIELD` par défaut sur `font-ui-clean`, `.font-polybe`/`.font-vigenere`/`.font-avocat`/`.font-cassis` en `var(--font-ui)`) et l'affichage en clair (`Solutions`) utilisent la police normale (`15px`, interligne `1.65`) ; suppression du padding/bordure gauche et haut/bas parasite sur les blocs chiffrés au repos et pastilles inline.
- **Éléments Electron conservés** :
  - `CarnetDocumentTitle` (titre, icône, couverture et bouton *Profil altimétrique*) et `CarnetElevationBlock`.
  - Bascule Plein écran / Split en haut à droite et `SplitStageBadgesOverlay`.
  - Étapes d'itinéraire calculées sur la carte (`!step.isManual`).
  - **Actions rapides** (*Commencer avec* : Message en Morse, Texte libre, Vigenère, Polybe, Templier, `...` ouvrant `SlashPalette`), distinctes de la barre de solution du bas.
  - **`TextualStatusBar`** en bas de la colonne textuelle : indicateur et panneau d'erreurs (`ErrorBottomSheet`) à gauche et bascule **`Solutions Alt+S`** à droite.
- **Mode Page & Export pixel-par-pixel (`PageModeToolbar.tsx` + `PageExportEngine.ts` + `ExportModal.tsx`)** :
  - Bascule **Flux / Page** sur le carnet (`CarnetDocument.pageLayout` dans `carnetTypes.ts`) avec feuilles calibrées à 96 DPI (`.sr-page-sheet` en `A4`, `A5`, `A3`, `Letter`, Portrait/Paysage, thème Papier blanc avec adaptation complète des tokens CSS ou Thème app, zoom auto/manuel).
  - **Alignement exact & séparation réelle des pages** : compensation de la gouttière d'édition (`-EDITOR_GUTTER_OFFSET` + `pageMode` sur `TextVisualEditor`) pour aligner titre, altimétrie, étapes et blocs sur les mêmes marges gauche/droite ; pagination dynamique (`computeLivePagePagination`) avec option `separatePages` (écart visuel configurable entre pages, marges haut/bas respectées sur chaque feuille).
  - **Marges & En-têtes / Pieds de page personnalisables** : réglages des 4 marges (mm) + présets (10/18/25 mm), et personnalisation complète haut/bas (3 zones Gauche/Centre/Droite, variables `{{title}}`, `{{page}}`, `{{pages}}`, `{{date}}`, taille, couleur, bordure, affichage page 1) synchronisée à l'identique entre l'aperçu Mode Page et l'export.
  - Export **PDF / PNG / HTML** pixel-par-pixel identique au carnet : collecte de toutes les feuilles CSS actives (KaTeX, thème, éditeur), inlining Base64 de **toutes** les polices des 370+ modules (`getAllInlineModuleFontsCss()` dans `moduleFontLoader.ts`) et des images/canvas, rendu PDF vectoriel via Chromium `printToPDF` avec attente `document.fonts.ready` et capture PNG haute densité via `capture-html-to-png` (`electron/main.js`).

#### Modules cryptographiques, moteur & polices (`src/modules/`, `src/logic/`)
- **Import complet de tous les modules (`403` dossiers dans `src/modules/`)** : intégration des 374 modules non-cartographiques ET des 21 nouveaux modules cartographiques `ign_map` en complément des moteurs Electron existants (`370` `crypted_message`, `22` `ign_map`, `5` `graphic`, `1` `langues_construites`, `3` `routing_engine`, `2` `path_provider`).
- **Migration des modules existants & suppression de l'ancien barrel d'encodage** : migration de `apercu_carte`, `profil_altimetrique` et `gilwell` vers les versions studio v2 (`APERCU_CARTE_SETTINGS`, `PROFIL_ALTIMETRIQUE_SETTINGS`, `GILWELL_SETTINGS`, `GilwellEngine` étendu) ; suppression de l'ancien barrel statique `src/modules/index.ts` et mise à jour de `ModuleManagementService.ts` pour exposer dynamiquement tous les modules découverts par `ModuleEngine.ts`.
- **Code Beale (`beale_cipher`) enrichi** : ajout de `BEALE_PRESET_TEXTS` (Charte scoute pangrammatique A–Z + 0–9, Loi scoute, Promesse & Principes, Droits de l'Homme 1789, Beale #2 Indépendance US 1776), import de fichiers texte `.txt`/`.md`, couverture alphabétique A–Z en direct (`getBealeAlphabetCoverage`), rendu du texte de référence **sans fond ni marge ni bouton d'édition apparent** avec ouverture des paramètres liés au clic direct (`elementPopover` `kind: 'beale_text'` dans `AnnexeDrawer.tsx`, sur le modèle de Gilwell), synchronisation temps réel (`syncBealeBookTextInBlocks`) entre annexe et blocs chiffrés, et panneau élargi (`BealeBookTextControl`) dans les paramètres contextuels.
- **Règles extensibles de persistance documentaire & `Ctrl+Z` / `Ctrl+Y` pour toutes les annexes et blocs** :
  - Tous les paramètres d'annexes (`bookText`, couleurs, tailles, niveaux d'aide, libellés personnalisés) sont enregistrés dans `CarnetDocument` via `commitDocUpdate` (`TextualView.tsx`) avec regroupement par rafales (`burstKey` pour `annexe` et `sync:*`).
  - Raccourci global `Ctrl+Z` / `Ctrl+Y` (`Cmd+Z` / `Cmd+Shift+Z`) dans `TextVisualEditor.tsx` actif sur les annexes, curseurs, popovers et champs documentaires `data-doc-undoable="true"`.
  - Règles documentées dans `src/components/editor/README.md`, `src/components/textual/README.md` et `src/logic/README.md`.
- **Moteur unifié & chargement dynamique** : ajout de `ModuleEngine.ts`, `moduleFontLoader.ts` (`initModuleFonts()` appelé au démarrage dans `src/main.tsx`), `annexeRegistry.ts`, `blockSplit.ts`, `carnetTypes.ts`, `codeExport.ts`, `installedModules.ts`, `manifestAffinity.ts`, `marketplacePreviewPrefs.ts`, `moduleHistoryCatalog.ts`, `multiSelectionOps.ts` et `sampleCarnet.ts`.
- **Pont de compatibilité** : `ModuleLogic.ts` et `ModuleRegistry.ts` délèguent désormais vers `encodeWithModule` / `ModuleEngine` tout en préservant les encodages historiques (`morseWithSymbols('SOS') === '... --- ...'`) et le filtrage des moteurs `routing_engine` / `path_provider`.

#### Marketplace & Documentation in-app
- **Marketplace unifié au design Text Studio (`UnifiedResourceHub.tsx` + `MarketplaceModal.tsx`)** : l'onglet par défaut (`Codes & Outils`) et `code` affichent directement le design du tab central du Text Studio (`CipherMarketplaceView.tsx` : en-tête épuré, champ texte d'aperçu en direct, puces nature, filtres avancés, familles, carrousel « Codes mis en avant » avec aperçus multi-vues et cartes 370+ modules, sans double barre de recherche), tout en conservant l'accès direct aux onglets Cartes, Routage, Trames, Thèmes et Bibliothèque ainsi que l'insertion immédiate dans le carnet via `scoutraider:insert-carnet-block`.
- **Documentation & Catalogue interactif en pop-up (`CodeCatalogModal.tsx`)** : regroupant `CodeCatalogView` et `ModuleTestWorkbench` dans une fenêtre modale accessible depuis les sous-menus **Aide** et **Marketplace** (`MenuBar.tsx`), la palette de commandes (`CommandPalette.tsx`) et le hub Marketplace (`scoutraider:open-catalog`).

#### Qualité & build
- `npm run typecheck` : 0 erreur.
- `npm run test` : 5 fichiers / 41 tests passés (`vitest run`).
- `npm run build` : bundle Vite compilé en ~7,3 s avec polices de modules et visuels (`2799` modules transformés).

## [0.5.0] - 2026-11-26

### Éditeur Notion-style & système de dock de panneaux

#### Éditeur inline Notion

- **`InlineEditor` refactorisé** : l'éditeur passe d'un simple `<textarea>` à un `contentEditable` avec rendu Markdown en direct (`liveMarkdown.ts`). Dès que `**gras**`, `*italique*`, `` `code` `` ou `$latex$` sont fermés, le texte se met en forme instantanément.
- **`SelectionBubble.tsx`** (nouveau) : menu flottant contextuel affiché à la sélection, inspiré de Notion. Contient : type de texte (Transformer en ▾), formatage (B / I / U / `</>` / Lien), Chiffrement, Couleur, Régénérer, Détacher, Paramètres.
- **`editorCommands.ts`** (nouveau) : registre unique de commandes alimentant le menu `/`, la bulle de sélection et le menu contextuel de bloc — groupes Texte, Chiffrement, Raid, Avancé.
- **`liveMarkdown.ts`** (nouveau) : conversion bidirectionnelle Markdown inline + LaTeX (KaTeX) ↔ HTML avec auto-preview dès la frappe (`applyAutoMarkdownInEditable`, `domToInlineMarkdown`, `inlineMarkdownToHtml`).
- **`SlashCommandPalette`** refactorisée : palette unifiée alimentée par `editorCommands`, icônes sémantiques par type (Emoji, Image, Élévation, Chiffrement, TOC, Annexe, Référence…).
- **`CarnetStepBlock`** étendu : position du caret récupérée via `getCaretLineBottom`, portail React pour la palette `/`.

#### Système de dock de panneaux (MapWorkspace)

- **`usePanelDock`** (nouveau hook) : state de dock indépendant pour les panneaux Étapes et Calques — ancrage gauche/droite, largeur des colonnes, `colSplitRatio`, ordre des panneaux ; persisté dans `localStorage` (`sr-panel-dock-v4`).
- **`panelDrag.ts`** (nouveau utilitaire) : session de glisser-déposer pointer-based (`startPanelDragSession`) avec détection à ≥ 8 px ou 250 ms pour docker/undocker un panneau dans une colonne.
- **`MapWorkspace`** refondu (+933 lignes) : layout à 3 colonnes (gauche dockée / carte / droite dockée), drag-to-dock via événements DOM `paneldragstart` / `paneldragend`, icône 6 points (SixDots SVG) sur les panneaux dockables.
- **`FloatingSearch` (Étapes)** : nouveaux props `docked`, `onDock`, `onUndock`, `panelHeight`, `maxFloatingBodyHeight` ; contrôle de hauteur redimensionnable en mode flottant.
- **`LayerManagerPanel` (Calques)** : nouveau prop `docked`, header drag-to-undock, variante `'dock'` pour `LayerAddButtons`.

#### Carte & HUD

- **`MapSatGeoBar.tsx`** (nouveau) : pill satellite + géolocalisation rendu dans la zone carte quand FloatingSearch est docké, toujours visible au-dessus de la carte.
- **`mapHoverHint.ts`** (nouveau) : store externe léger (`useSyncExternalStore`) pour les hints de survol d'objets cartographiques sans re-render de la carte.
- **`toolCursors.ts`** (nouveau) : curseurs SVG 32×32 haute-contraste avec double halo (sombre + blanc) pour chaque outil carte, lisibles sur tous les fonds (IGN Scan25, Satellite, Dark, OSM).
- **`InfoPills`** : nouveau prop `centerOffsetPx` pour décaler la pill en fonction des colonnes dockées ; transition CSS `left 180ms ease` ; affichage des hints de survol (`useMapHoverHint`).
- **`ActiveRouteLayer`** et **`InactiveItinerariesLayer`** : intègrent `setMapHoverHint` pour alimenter la pill en temps réel.

#### Qualité & infrastructure

- **TypeScript** : `npx tsc --noEmit` — 0 erreur.
- **Build Vite** : ✓ built in ~3 s (`dist/assets/index-BT7X9FC9.js` 1 822 kB / gzip 523 kB).
- **`.agents/skills/`** : ajout d'un ensemble de skills d'agent locaux (better-accessibility, better-colors, better-interface, better-layout, better-motion, better-typography, better-ui, better-writing, build-design, etc.) pour l'assistance design dans le workspace.

## [0.4.0] - 2026-11-25

### Refactoring majeur — Architecture modulaire AppContext & hooks spécialisés

#### Architecture

- **AppContext modularisé** : découpage de l'AppContext monolithique en réducteurs et contextes indépendants (`routesReducer`, `annotationsReducer`, `carnetReducer`, `uiReducer`) avec hooks d'accès spécialisés (`useRoutes`, `useCarnet`, `useUI`).
- **Lot 1 — Migration 15 composants** : `MenuBar`, `ProjectWorkspace`, `RightSidebar`, `MapWorkspace`, `MapHUD`, `LayerManagerPanel`, `RoutePanel`, `UnifiedResourceHub`, `AuthModal`, `CloudProjectsModal`, `MarketplaceModal`, `PreferencesModal`, `LeftSidebarPanel`, `EditorPage`, `ProjectsHomePage` migrés vers les hooks spécialisés.
- **Lot 2 — Migration 9 composants** : `ActiveRouteLayer`, `AnnotationsMapLayer`, `FloatingSearch`, `InteractiveStages`, `MapSettings`, `Transformer`, `CarnetStepBlock`, `TextualHeader`, `TextualView` migrés.
- **Tests Vitest + CI GitHub Actions** : suite de tests configurée, CI autodeploy via webhook Coolify sur push `main`.
- **Repli PDF Electron natif** : fallback PDF via l'API Electron native en cas d'indisponibilité du service backend.

#### Nouveaux composants & hooks

- `src/components/common/ConfirmDialog.tsx` — dialog de confirmation générique réutilisable.
- `src/components/common/ErrorBoundary.tsx` — boundary d'erreur React.
- `src/components/common/Modal.tsx` — composant modal de base.
- `src/hooks/useViewport.ts` — hook viewport/dimensions de fenêtre.
- `src/logic/geocoding.ts` — service de géocodage extrait.

#### Infrastructure

- Webhook Coolify intégré (token direct) — autodeploy sur push `main`.
- Build Vite mis à jour (`dist/assets`).
- `docs/AUDIT_ET_PLAN.md` : plan d'audit et roadmap de migration.

## [0.3.14] - 2026-11-20

### Ajouté — Carnet textuel : badges interactifs, chiffrement visuel, bibliothèque modules

- **Badges azimut déroulants** (`AzimutToken`) : dropdown avec preview des 4 formats de navigation (Tournant, Horaire, Cardinaux, Azimut°) et sélection persistante par `navLanguage` / `onNavLanguageChange`.
- **Badges POI déroulants** (`PoiToken`) : fond coloré + flèche déroulante, liste de tous les POI cliquables, **sélection exclusive** (un seul POI actif à la fois par segment, géré par `TOGGLE_POI` dans `AppContext`).
- **Couleurs sur texte encodé** : les tokens azimut, distance et POI conservent leurs couleurs sémantiques même sur les lignes chiffrées (via `EncodedHighlightedText` qui mappe les positions source → encodé).
- **Icône sync dans la gouttière** (`BlockGutter`) : icône `Link2` sur les blocs calculés (itinéraire), rien sur les blocs manuels.
- **Bibliothèque de modules dynamique** : menu contextuel et sélecteur chargés depuis `ModuleManagementService.getAllModules()` au lieu d'une liste statique.
- **Markdown dans les commentaires** (`ManualStepHtml`) : rendu complet via `MarkdownRenderer` avec balises cipher `[cassis]…[/cassis]`, blocs ` ```morse … ``` ` et code inline.
- **Blocs d'étape A/B/C** séparés en composant autonome `StageHeaderBlock`, jamais imbriqués dans une étape.

### Corrigé

- **`CIPHER_cassis_0` / `CIPHER_morse_0` affichés bruts** dans les commentaires : `marked.js` convertissait `__CIPHER_xxx_0__` en balise bold HTML (`<strong>`) → le placeholder était détruit avant restauration. Format changé en `CIPHERPH-xxx-0-END` (sans double underscore) dans tout `MarkdownRenderer.tsx`.
- **Solutions ne s'affichaient plus** (hover ET bouton bas) : la condition `hovered` seule ignorait le mode `isSolutionView`. Restauré `(hovered || isSolutionView)` dans `ComputedStepLine` et `(hovered || isSolution)` dans `ManualCodeBlock`.
- **Hover perdu lors de l'ouverture d'un dropdown** POI ou Azimut (position fixed) : ajout d'un `hoverTimer` de 120 ms sur `onMouseLeave` dans les trois composants concernés (`StageHeaderBlock`, `ManualCodeBlock`, `ComputedStepLine`) pour laisser le temps à la souris d'atteindre le dropdown avant que le hover soit annulé.
- **Lignes calculées** : `MarkdownRenderer` retiré des `ComputedStepLine` (il génère des placeholders qui fuient dans le texte brut) — les lignes d'itinéraire utilisent exclusivement `HighlightedText` → `HighlightedTextCore`.

### Infrastructure

- Tests backend : **60/60 passed**.
- `npx tsc --noEmit` : **0 erreur**.
- `npm run build` : ✓ built in ~7 s.

## [0.3.13] - 2026-11-20
### Ajouté
- **Distribution des modules Hub v2 via Garage S3** :
  - Script `scripts/package_modules.py` : empaquète les 15 modules builtin en ZIP et les uploade dans `scoutraider-assets/modules/` sur Garage S3.
  - `backend/app/api/hub.py` : nouvel endpoint `POST /api/hub/publish` (validation Pydantic + packaging ZIP en mémoire + upload Garage S3) et `GET /api/hub/catalog/s3` (lecture de `catalog_v2.json` depuis S3).
  - `backend/app/services/s3_client.py` : méthodes `upload_module_package()`, `download_module_package()`, `upload_catalog_index()`, `get_module_url()`.
  - `backend/app/mcp/server.py` : catalogue MCP enrichi avec les URLs S3 Garage.
  - `src/logic/ModuleManagementService.ts` : interface `ManagedModule` avec `s3_url`, `s3_sha256`, `is_s3_synced` ; méthode `publishModuleToS3()`.
  - `src/components/panels/ModuleEditorModal.tsx` : bouton **"Publier dans le Bucket S3"** avec retour d'état.
  - `src/pages/ProjectsHomePage.tsx` : badge S3 Garage sur les cartes modules et bouton d'upload rapide.
  - `src/components/panels/UnifiedResourceHub.tsx` : badge `S3` avec lien de téléchargement direct sur toutes les cartes.

### Corrigé
- **Design restauré des cartes fonds de carte** (`ResourceHubCard`) :
  - Bannière 140 px pour les cartes `maps` avec image preview.
  - Badges overlay (Bloqué, Favori, Satellite, Badge texte) en haut à gauche de la bannière.
  - Logo provider en filigrane bas-droite avec gradient sombre (`item.logoImage` → img, fallback `@author` ou texte `IGN`).
  - `minHeight: 285px` pour les cartes maps avec bannière, `110px` pour les cartes compactes.
  - Bouton d'action plein-largeur sur les cartes maps.
  - `background: rgba(255,255,255,0.02)` / hover `rgba(255,255,255,0.04)`, `borderRadius: 16px`.
- **`auth.py`** : ajout de `get_current_user_optional()` manquant (référencé par `export.py`).
- **`registry.py`** : singleton `module_registry = ModuleRegistry()` ajouté en fin de fichier (exporté pour `api/mcp.py`).

### Infrastructure
- **15 modules** uploadés + `catalog_v2.json` dans `scoutraider-assets/modules/` sur Garage S3.
- Tests backend : **60/60 passed** (nouveau test `test_s3_module_storage_and_catalog` avec monkeypatch).

## [0.3.12] - 2026-11-20
### Corrigé & Infrastructure
- **Rétablissement complet du Stockage S3 (Garage) en production** :
  - **Identifiants réels synchronisés** : Remplacement des placeholders fictifs par les véritables identifiants générés par Coolify (`ViRY9mVo0wNuFGoU` et secret associé) dans les variables d'environnement de `scout-raider-web`.
  - **Création du bucket `scoutraider-assets`** : Initialisation du bucket dédié sur le cluster Garage S3 (`https://s3-scoutraider.silverhorse.fr`).
  - **Intégration Coolify Storage** : Déclaration et validation du stockage de sauvegarde S3 dans Coolify via le protocole MCP (`manage_s3_storage`).
  - **Santé de l'infrastructure certifiée** : Endpoints `/health/s3` et `/health/full` passant à `200 OK` avec `s3: "connected"`, `write_test: true`, et `read_test: true`.
  - **Configuration locale synchronisée** : Initialisation des fichiers `.env` et `backend/.env` avec validation du client asynchrone `garage_client`.

## [0.3.11] - 2026-11-18
### Ajouté
- **Contrats d'Architecture EGM (Elephant-Goldfish Model)** : Spécification complète et vérifiée de 47 contrats d'interface, invariants et effets de bord (`README.md`) sur tous les sous-systèmes du dépôt (`electron/`, `backend/`, `legacy/`, `src/`).
- **Audit de Santé du Code** : Plan d'action priorisé P0–P3 couvrant la rotation des secrets, l'automatisation CI et le refactoring d'AppContext (`PLAN_IMPLEMENTATION.md`).
- **Recette de Production** : Validation de 31 cas de tests d'intégration sur l'environnement de production `scoutraider.silverhorse.fr` (`PRODUCTION_TESTS.md`).

### Sécurité
- **Retrait des identifiants PostgreSQL en dur** : Élimination des secrets par défaut dans `Dockerfile` et `backend/app/db.py`.
- **CORS restrictif** : Autorisation stricte des domaines de production (`scoutraider.silverhorse.fr`, `scoutraider.app`).

## [0.3.10-beta] - 2026-11-17
### Ajouté
- **Endpoints de surveillance (Health checks)** : `/health`, `/health/db` et `/health/s3` pour le monitoring des conteneurs.
- **Accès aux projets partagés** : Endpoint public `/api/projects/shared/{id}` et support de l'authentification par email ou nom d'utilisateur.
- **Verrouillage optimiste** : Gestion des conflits d'édition concurrente via l'en-tête HTTP `If-Match` et suivi de révision sur les documents.

### Corrigé
- **Migrations Alembic** : Correction de l'interpolation des caractères `%` dans l'URL de connexion et utilisation native du driver asynchrone `asyncpg`.
- **Chiffrement des mots de passe** : Migration de `passlib` vers `bcrypt` direct avec coût configuré explicitement pour éviter les avertissements d'obsolescence.
- **Cycle de vie de la base de données** : Suppression de la réinitialisation automatique destructrice (`DROP SCHEMA`) au démarrage du serveur.

## [0.3.9-beta] - 2026-11-12
### Ajouté
- **Transformer vectoriel pour les dessins** : Boîte englobante projetée, 8 poignées de redimensionnement, rotation et déplacement avec aperçu fluide à 60 FPS.
- **Hiérarchie Calques / Sous-calques** : Gestion arborescente des dessins avec sélection et édition unitaire des traits (`DrawStroke`).
- **Panneau latéral contextuel** : Affichage d'informations dynamiques adaptées au type d'entité sélectionnée (itinéraire, zone, repère ou dessin).
- **Focus visuel d'itinéraire** : Itinéraire actif affiché en plein, itinéraires secondaires en pointillés cliquables.
- **Raccourcis clavier d'édition** : Raccourcis `Ctrl+T`, `Suppr`, `Échap`, `F2` et `Espace`.

### Corrigé
- **Nettoyage automatique des calques vides** : Suppression automatique des entités sans géométrie lors du changement d'outil.
- **Persistance de l'ordre d'empilement (z-index)** : Sauvegarde et restauration fidèles de l'ordre des calques dans le document.

## [0.3.8-beta] - 2026-11-06
### Ajouté
- **Transformer vectoriel pour les dessins** : boîte englobante projetée, 8 poignées de redimensionnement, rotation et déplacement, avec aperçu temps réel (60 FPS) et validation en une seule étape (compatible Ctrl+Z / Ctrl+Y).
- **Hiérarchie calques / traits** : un dessin est désormais un groupe composé de traits (`DrawStroke`) sélectionnables individuellement, chacun avec sa propre couleur, épaisseur et opacité.
- **Sous-calques dans le gestionnaire de calques** : arborescence dépliable, sélection d'un trait, changement de couleur, badge d'épaisseur et suppression unitaire.
- **Panneau gauche contextuel** : le panneau affiche les informations du calque sélectionné (itinéraire, zone, repère ou dessin) sous forme de cartes dédiées.
- **Raccourcis clavier** : `Ctrl+T` (trait ↔ groupe), `Suppr` (supprimer le trait ou le calque), `Échap` (désélectionner), avec rappels affichés dans les menus contextuels (`F2`, `Entrée`, `Espace`, `Suppr`).
- **Ordre des calques persistant** : l'ordre défini par glisser-déposer est sauvegardé dans l'état du document et restauré à l'ouverture ; il pilote désormais l'empilement (z-index) réel des calques sur la carte, le premier de la liste étant affiché au premier plan.

### Modifié
- **Focus d'itinéraire** : seul l'itinéraire sélectionné et actif est affiché en trait plein ; les autres apparaissent en pointillés et restent cliquables pour être sélectionnés.
- **Création automatique d'itinéraire** : tracer avec l'outil itinéraire alors qu'aucun itinéraire n'est sélectionné crée et active automatiquement un nouvel itinéraire.
- **Sélection unifiée** : cliquer sur un itinéraire, une zone, un repère ou un trait le sélectionne et synchronise le panneau de gauche, sans interrompre les outils d'annotation en cours.
- **Nettoyage automatique** : les calques vides (itinéraires sans étapes, dessins sans traits, zones incomplètes, repères invalides) sont supprimés au changement d'outil ou de mode.

### Corrigé
- **Clic sur un repère avec un autre outil** : le nom et l'épingle d'un repère sont désormais entièrement cliquables ; hors outils de tracé d'itinéraire, ils sélectionnent et ouvrent le repère au lieu de créer un point, une zone ou un dessin superposé. Avec le tracé pédestre ou hors piste, le clic place une étape exactement sur les coordonnées du repère, sans ouvrir sa popup d'édition.
- **Migration des anciens dessins** : les traits au format historique (`[lat, lng][]`) sont convertis automatiquement en `DrawStroke` à l'ouverture d'un document.
- **Fluidité du dessin** : conversion native des coordonnées Leaflet et verrouillage du déplacement de la carte pendant le tracé pour éviter les décalages.
- **Curseur des outils** : curseur en croix ajouté pour `annotate_area_routed` et `annotate_draw`.
- **Suppression du dernier itinéraire** : un itinéraire par défaut est recréé automatiquement.

## [0.3.3-beta] - 2026-05-11
### Ajouté
- **Bibliothèque de Cartes (Galerie)** : Refonte complète de la sélection de fonds de carte. Passage d'une simple liste à une galerie visuelle avec aperçus, badges contextuels (Satellite, Bloqué, Favori) et logos de services.
- **Support des logos dynamiques** : Les boutons de déblocage intègrent désormais les logos officiels (IGN, Mapy.cz) directement dans le texte pour une expérience plus premium.

### Modifié
- **Interface Itinéraire (RoutePanel)** : Suppression de l'en-tête redondant et uniformisation des hauteurs de lignes (40px) pour un alignement parfait avec le champ de recherche.
- **Sélecteur "Hors piste"** : Nouveau design plus compact et contrasté pour basculer entre le routage automatique et la ligne droite entre deux étapes.
- **Design Système** : Harmonisation des barres de recherche et des couleurs de fond entre les panneaux gauche et droit.

### Corrigé
- **Priorité des Notifications** : Ajustement du z-index pour s'assurer que les notifications s'affichent toujours au-dessus des fenêtres modales (Préférences, Export).
- **Stabilité visuelle** : Correction des problèmes d'écrasement des fiches dans la galerie de cartes.

## [0.3.2-beta] - 2026-05-10
### Ajouté
- **Outil Hors-piste** : Nouvel outil ajouté sur la carte (juste après l'outil de tracé principal), permettant de tracer des parcours à vol d'oiseau et des surfaces polygonales.
- **Support de formats d'export** : Prise en charge officielle de l'export en CSV et TSV, qui servira de base technique pour la future implémentation de l'export de documents plus complexes (DOCX, PDF, HTML).

### Modifié
- **Panneau d'exportation** : La fenêtre d'exportation a été entièrement refaite à neuf pour être beaucoup plus propre, claire et ergonomique.

### Corrigé
- **Stabilité des outils** : Réparations et ajustements divers sur les quatre outils principaux de la carte pour régler certains problèmes remontés.

---

## [0.3.1-beta] - 2026-05-10
### Ajouté
- **Système POI optimisé** : Fonctionne désormais pleinement sur l'application Desktop avec une récupération plus efficace via l'API Overpass.
- **Outil "Déplacer un nœud" fonctionnel** : Il est désormais possible de déplacer, ajouter ou supprimer des points sur un tracé existant.
- **Nouveau format de fichier `.srdoc`** : Passage au format "ScoutRaider Document" avec prise en charge de l'association de fichiers par le système d'exploitation.

### Modifié
- **Interface Itinéraire (Panel)** : Refonte visuelle et ergonomique du panneau latéral d'itinéraire pour une meilleure lisibilité.
- **Interactivité de la carte** : La quasi-totalité des outils (Azimut, Encodage) est désormais opérationnelle pour une édition fluide.
- **Détection des Voies Dangereuses** : Amélioration du système d'alerte contextuelle pour les routes à forte circulation.

### Corrigé
- **Corrections Electron** : Résolution des erreurs 406 lors des appels API (Overpass) en appliquant un User-Agent global et amélioration de la gestion des ressources.
