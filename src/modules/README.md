# modules

## Overview
Feature module extensions providing 395+ cryptographic ciphers, visual/graphic alphabets, constructed languages, spatial routing, altimetry, and cartography tools (`403` directories total in `src/modules/`: `370` `crypted_message`, `22` `ign_map` cartographic modules, `5` `graphic` including migrated `apercu_carte`/`gilwell`/`profil_altimetrique`, `1` `langues_construites`, plus `3` `routing_engine` and `2` `path_provider` Electron map providers).

> **Cartographie & Routage** : Les 21 nouveaux modules `ign_map` du Text Studio cohabitent désormais avec les moteurs de routage et chargeurs Electron existants (`routing_brouter`, `routing_direct`, `routing_valhalla_ign`, `loader_gpx`, `loader_geojson`), et les modules existants (`apercu_carte`, `gilwell`, `profil_altimetrique`) ont été migrés vers la version v2 du studio. L'ancien barrel statique `src/modules/index.ts` a été supprimé au profit de la découverte dynamique via `ModuleEngine.ts`.

## Découverte dynamique & Polices
- `src/logic/ModuleEngine.ts` découvre dynamiquement les modules présents via `manifest.json` et `index.ts` (en excluant les types `routing_engine` et `path_provider` de la liste des codes textuels).
- `src/logic/moduleFontLoader.ts` charge automatiquement les polices embarquées (`src/modules/<id>/fonts/**/*.{ttf,otf,woff,woff2}`) au démarrage de l'application (`initModuleFonts()`).
- Les catalogues `plannedCatalog.ts`, `dcodeCatalogExtension.ts` et utilitaires `utils.ts` (`ModuleSettingField` avec support `multiline`, `allowFileImport`, `presets`, `specialChars`) complètent la taxonomie et l'encodage commun.
- **Beale (`src/modules/beale/index.ts`)** : expose `DEFAULT_BEALE_TEXT`, `BEALE_PRESET_TEXTS` (5 textes de référence prêts à l'emploi), `extractBealeDisplayWords()`, `getBealeAlphabetCoverage()` et la configuration `BEALE_SETTINGS` (champ texte multiligne + import `.txt`).

## Standard v2 Architecture
Toutes les extensions modulaires suivent la spécification définie dans [HUB_MODULE_STANDARD_SPECIFICATION.md](../../docs/HUB_MODULE_STANDARD_SPECIFICATION.md) :
- Distribution sous forme de package autonome `.zip`
- Moteur algorithmique pur (`logic/`)
- Composants interactifs optionnels (`components/` / `ui/`)
- Déclaration stricte des capacités d'encodage (`map_path`, `elevation_profile`, `map_overview`, `alphabetic`, etc.)

## Distribution S3 Garage
Les modules builtin sont distribués via le bucket Garage S3 `scoutraider-assets` :
- **Endpoint** : `https://s3-scoutraider.silverhorse.fr`
- **Préfixe** : `modules/`
- **Convention** : `{module_id}-{version}.zip` (ex. `morse-2.0.0.zip`)
- **Index global** : `modules/catalog_v2.json`
- **Publication** : `POST /api/hub/publish` (backend FastAPI) ou `scripts/package_modules.py` (batch)
- **Téléchargement** : URL publique `https://s3-scoutraider.silverhorse.fr/scoutraider-assets/modules/{id}-{version}.zip`

## Subdirectories & Boundaries
- gilwell: [gilwell](./gilwell/README.md) - Module de référence standardisé pour le relevé d'azimuts et métrages (Path to Gilwell) avec moteur vectoriel SVG et éditeur WYSIWYG.

