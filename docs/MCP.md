# MCP ScoutRaider — Guide d’intégration agent autonome

ScoutRaider expose **l’application entière** via le Model Context Protocol :
projets, blocs, codes, cartes, exports, versions Yjs, fichiers temporaires,
extractions PDF/images/SVG/GeoJSON/GPX/KML, recherche de code, connecteurs et IA.

- Endpoint : `POST /api/mcp` (JSON-RPC 2.0, Streamable HTTP + SSE)
- Découverte : `GET /api/mcp`, `GET /api/mcp/info`, `GET /api/mcp/schema`
- Session invitée : `POST /api/mcp/session`
- Artefacts : `GET /api/mcp/artifacts/{id}`
- Version MCP annoncée : `2024-11-05` (accepte aussi `2025-03-26` et `2025-06-18`)

## 1. Authentification

Trois modes, du plus simple au plus durable :

| Mode | Entête | Usage |
| --- | --- | --- |
| Session invitée | `Authorization: Bearer sr_guest_…` | Démonstration, tests, agent sans compte |
| Clé API | `Authorization: Bearer sr_live_…` ou `X-API-Key: sr_live_…` | Automatisation durable sur un compte |
| JWT navigateur | `Authorization: Bearer <access_token>` | Intégration depuis l’application web |

### Démarrer sans clé

```bash
curl -X POST https://scoutraider.silverhorse.fr/api/mcp/session \
  -H 'Content-Type: application/json' \
  -d '{"label":"Assistant raid","ttl_hours":24}'
```

La réponse contient `access_token` (`sr_guest_…`) et `expires_at`. Tous les
appels suivants réutilisent ce jeton. Les documents invités sont temporaires :
exportez-les avant expiration (24 h par défaut, 168 h maximum).

### Créer une clé durable

Dans **Mon compte → ScoutRaider**, ou via `POST /api/api-keys` :

```json
{
  "name": "Agent Claude",
  "scopes": ["read", "write", "export", "ai", "connectors"],
  "expires_in_days": 365
}
```

Scopes disponibles : `read`, `write`, `export`, `ai`, `connectors`, `keys`, `admin`, `*`.
La valeur secrète n’est révélée **qu’une fois**.

### Lien direct pour Claude

Claude → **Settings → Connectors → Add custom connector** n’accepte qu’un champ
**Server URL**. Générez un lien temporaire :

```bash
curl -X POST https://scoutraider.silverhorse.fr/api/mcp/connect-link \
  -H 'Content-Type: application/json' \
  -d '{"ttl_hours":24}'
```

La réponse contient `server_url` (avec jeton temporaire en query string),
`brief_url` (JSON lisible par n’importe quelle IA), `key_id` et
`connection_status_url`. Collez `server_url` dans Claude, ou donnez `brief_url`
à une IA qui sait lire une URL : elle y trouvera la configuration, les outils,
la liste de vos documents et les instructions. Puis interrogez
`connection_status_url` (ou laissez la fenêtre « ScoutRaider » le faire) :
l’état passe de `waiting` à `connected` **après** le premier appel réel de Claude.

## 2. Configuration client

```json
{
  "mcpServers": {
    "scoutraider": {
      "type": "http",
      "url": "https://scoutraider.silverhorse.fr/api/mcp",
      "headers": { "Authorization": "Bearer sr_live_VOTRE_CLE" }
    }
  }
}
```

Pour un client stdio local (sans base de données, outils publics uniquement) :

```bash
cd backend
python -m app.mcp.server
```

## 3. Outils exposés

### Session & compte
`scout_guest_start`, `scout_whoami`, `scout_api_key_list`,
`scout_api_key_create`, `scout_api_key_revoke`

### Itinéraires, POIs, textes & rendu final
`scout_get_itinerary`, `scout_set_itinerary`, `scout_add_stage`,
`scout_update_stage`, `scout_delete_stage`, `scout_reorder_stages`,
`scout_set_theme`, `scout_attach_pois`, `scout_upsert_carnet_step`,
`scout_review_itinerary`, `scout_review_text`, `scout_rewrite_text`,
`scout_set_segment_output`, `scout_render_segment`, `scout_edit_segment_text`

Le rendu final d’un segment est par défaut :

```json
{
  "color": "adaptive",
  "background": "transparent",
  "format": "svg",
  "theme": "auto"
}
```

`scout_edit_segment_text` reçoit un texte + un code, met à jour le carnet,
recalcule le texte chiffré et renvoie un SVG transparent dont la couleur
s’adapte au thème (ou une couleur fixe / thème clair-sombre explicite).

Les codes graphiques produisent de vrais SVG vectoriels côté backend :
- **Maritime** : pavillons ICS colorés (A–Z, 0–9), pas du texte OTAN ;
- **Templier** : croix de Malte vectorielles (`path`), pas une police ;
- **Gilwell / Carte** : accepter `segments` pour produire une image topographique réelle.

**Tous les modules** (Vigenère, ADFGVX, Bacon, clavier téléphone, Atbash, César,
Sémaphore, etc.) sont exécutés via le bridge Node.js `module_runner.mjs` généré
depuis les vrais fichiers TypeScript. `npm run catalog:modules` régénère le
catalogue, les paramètres et ce bundle. Node.js est requis pour le bridge, sinon
les renderers Python natifs servent de repli.

### Projets
`scout_list_projects`, `scout_get_project`, `scout_get_project_summary`,
`scout_create_project`, `scout_update_project`, `scout_patch_project`,
`scout_delete_project`, `scout_duplicate_project`, `scout_search_documents`

### Blocs & carnet
`scout_list_blocks`, `scout_add_block`, `scout_update_block`,
`scout_delete_block`, `scout_move_block`

### Codes, Hub & code source
`scout_list_cryptographic_modules` expose le catalogue complet (403 manifests
`src/modules`, + legacy), avec alias de recherche (`vertical` → `codage_vertical`).
`scout_get_module_settings` retourne les paramètres réels du code (mêmes clés que
l’interface) et `scout_hub_get_manifest` inclut `settings` + `manifest`.

`scout_list_cryptographic_modules`, `scout_encode_text`, `scout_decode_text`,
`scout_render_segment` (rendu direct `module_id` + `text` sans jeton),
`scout_hub_query_catalog`, `scout_hub_get_manifest`,
`scout_hub_validate_manifest`, `scout_hub_resolve_dependencies`,
`scout_hub_generate_template`, `scout_hub_publish`, `scout_search_code`,
`scout_read_code`, `scout_preview_module`, `scout_solve_diffraction`,
`scout_list_annexes`, `scout_get_annexe`

### Annexes de codes
`scout_list_annexes` liste les 394 annexes (visibilité, niveau d’aide,
couleur d’accent). `scout_get_annexe` renvoie le schéma SVG, les tables de
lettres/chiffres, l’explication et les champs éditables. `scout_export_annexe`
produit le SVG ou PNG exact de l’application. Ces outils et `scout_export_code`
fonctionnent **sans jeton** : la sortie est renvoyée directement (SVG ou
`image_base64` pour le PNG) et aucun compte invité n’est nécessaire. Les mêmes
outils appelés avec un jeton enregistrent en plus un artefact téléchargeable.

Paramètres :

- annexe : `accent_color`, `help_level` (`schemas`/`half`/`all`),
  `show_digits`, `show_letter_table`, `show_explanation`, `dot_radius`,
  `skeleton_width`, `skeleton_opacity`, `stroke_width`, `custom_labels`,
  `custom_colors`, `book_text` ;
- export : `format` (`svg`/`png`), `aspect_preset`, `custom_width`/`custom_height`
  (ou `width`/`height`), `fit_mode`, `align`, marges, `scale`, `png_scale`,
  `dpi`, `bg_color`/`background`, `fg_color`, `border_color`, `border_width`,
  `border_radius`, `show_labels`, `transparent`.

`scout_export_code` encode un texte puis applique le même compositeur.

#### Tous les textes sont éditables (`custom_labels`)
`scout_get_annexe` renvoie `editable_fields` : la liste **exhaustive** des textes
remplaçables, avec leur `key`, leur `label` et leur `defaultValue`. Elle contient
toujours `title`, `subtitle`, `explanation`, puis les champs propres à l’annexe
(lettres, légendes, crédits, libellés de schéma). Pour remplacer un texte,
passez `custom_labels={"<key>": "nouveau texte"}` à `scout_get_annexe` ou
`scout_export_annexe` — par exemple `title`, `subtitle`, `explanation`,
`morse_start`, `morse_credit`, `morse_legend_dot`, `morse_legend_dash`, ou
directement `H`, `S`… pour les lettres de l’arbre Morse. La réponse confirme les
valeurs dans `definition` et dans le `svg` renvoyé.

### Export & dimensions
`scout_get_export_options` retourne tous les paramètres : SVG/PNG (dimensions,
ratios, fond, marges, `scale`, `pngScale`), PDF/HTML/PNG/CSV/TSV, tailles A4/A5/A3/
Letter, orientation, marges, en-têtes/pieds, colonnes CSV, `.srproj`, JSON,
Markdown et **classeur**.

`scout_export_bundle` crée un classeur ZIP multi-documents.
`scout_export_project` accepte `page_format`, `orientation`, `margins`,
`width`, `height`, `scale`, `dpi`, `background`, `transparent`, `separator`.
`scout_export_pdf` est le raccourci PDF. `scout_render_segment`
accepte `width`, `height`, `dpi`.

### Géo, connecteurs & IA
`scout_search_pois`, `scout_query_connector`, `scout_weather_risk`,
`scout_compute_route`, `scout_ai_narrative`, `scout_ai_riddle`,
`scout_audit_safety`, `scout_ai_status`

### Versioning Yjs
`scout_project_versions`, `scout_create_project_version`,
`scout_restore_project_version`, `scout_diff_project_versions`,
`scout_yjs_append_update`, `scout_yjs_get_updates`

### Workflow « itinéraire + texte + code »
1. `scout_create_project`
2. `scout_add_stage` pour chaque point GPS
3. `scout_search_pois` puis `scout_attach_pois`
4. `scout_set_theme` (thème existant ou personnalisé)
5. `scout_upsert_carnet_step` avec texte + module
6. `scout_review_text` / `scout_rewrite_text` selon les règles
7. `scout_set_segment_output` puis `scout_render_segment`
8. `scout_review_itinerary` puis `scout_export_project`

### Fichiers temporaires & extraction
`scout_artifact_put`, `scout_artifact_list`, `scout_artifact_get`,
`scout_artifact_delete`, `scout_artifact_cleanup`, `scout_extract_content`

`scout_extract_content` détecte et traite :
- **PDF** : texte page par page, métadonnées, images embarquées ;
- **images** (PNG/JPEG/WebP/GIF/TIFF) : dimensions, EXIF, couleurs dominantes, vignette ;
- **SVG** : assainissement (scripts/on*/href externes retirés), dimensions, textes ;
- **cartes** GeoJSON/GPX/KML : bornes, tracés, points, distance, aperçu SVG ;
- **archives** .srproj/ZIP : index, manifeste, textes, images extraites ;
- **sources** : langage, plan des fonctions/classes, extrait lisible.

### Export & assets
`scout_export_project` (PDF, HTML, PNG, CSV, TSV, .srproj, JSON, Markdown),
`scout_preview_project`, `scout_list_assets`, `scout_upload_asset`,
`scout_delete_asset`

### Partage
`scout_get_sharing`, `scout_set_public_access`,
`scout_invite_collaborator`, `scout_remove_collaborator`,
`scout_request_access`, `scout_respond_access_request`

## 4. Ressources & prompts

Ressources :
`scoutraider://catalog/presets`, `scoutraider://catalog/modules`,
`scoutraider://catalog/connectors`, `scoutraider://projects`,
`scoutraider://projects/{id}`, `scoutraider://projects/{id}/versions`,
`scoutraider://artifacts`, `scoutraider://schema/tools`

Prompts :
`scout_create_raid_storyline`, `scout_build_autonomous_raid`,
`scout_fix_module`, `scout_extract_and_summarize`

## 5. Workflow autonome recommandé

```text
scout_guest_start
  → scout_create_project (template: raid)
  → scout_add_block / scout_update_block
  → scout_encode_text (morse, vigenere, templier…)
  → scout_audit_safety + scout_weather_risk
  → scout_compute_route / scout_extract_content (GPX/PDF/image)
  → scout_preview_project
  → scout_create_project_version (label)
  → scout_export_project (pdf/html/png/csv/tsv/srproj/json/markdown)
```

Chaque écriture incrémente la version du document et crée un instantané JSON.
Si le client fournit `yjs_update` (base64), l’update CRDT est journalisé avec
l’instantané ; `scout_diff_project_versions` fournit un diff lisible et
`scout_restore_project_version` restaure un état antérieur.

## 6. Exemple d’appel JSON-RPC

```bash
curl -X POST https://scoutraider.silverhorse.fr/api/mcp \
  -H 'Authorization: Bearer sr_guest_…' \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "scout_encode_text",
      "arguments": { "module_id": "morse", "text": "SOS" }
    }
  }'
```

Réponse :

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [{ "type": "text", "text": "... --- ..." }],
    "structuredContent": { "encoded_text": "... --- ..." },
    "isError": false
  }
}
```

## 7. Limites & sécurité

- Taille d’artefact : `ARTIFACT_MAX_SIZE_MB` (50 Mo par défaut).
- TTL artefacts : `ARTIFACT_TTL_HOURS` (24 h par défaut).
- Updates Yjs : 10 Mo maximum par update.
- Isolation : chemins de code limités à `src/`, `backend/`, `legacy/`, `server/`,
  `electron/`, `docs/`, `scripts/` ; zip-slip et zip-bomb bloqués.
- Les sessions invitées ne peuvent ni gérer les clés API ni inviter des
  collaborateurs.
