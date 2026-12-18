# Index de la Documentation ScoutRaider

Ce dossier regroupe la documentation produit, technique, pédagogique et historique du projet.

---

## 🧭 Feuille de Route & Spécifications Actives

- **[MANIFESTE_PRODUIT.md](./MANIFESTE_PRODUIT.md)** : Objectifs produit révisés, distinction grand jeu / raid, ateliers autonomes et vocabulaire de l’interface.
- **[agent-orchestration](../.agents/skills/agent-orchestration/SKILL.md)** : Méthode d’orchestration adaptée à OpenCode pour déléguer des tâches indépendantes, protéger les changements existants et vérifier l’intégration.
- **[MARKETPLACE_UI_ARCHITECTURE.md](./MARKETPLACE_UI_ARCHITECTURE.md)** : **[NOUVEAU]** Architecture du hub Marketplace unifié (dispositions page / modale / sidebar / panneau), état `marketplace_nav`, sources de données et conventions du design system.
- **[RELEASE_CHECKLIST.md](./RELEASE_CHECKLIST.md)** : **[NOUVEAU]** Procédure complète de préparation, tag, publication GitHub/Docker et vérification d'une release.
- **[ROADMAP.md](./ROADMAP.md)** : Feuille de route produit et technique consolidée (objectifs court et moyen terme).
- **[HUB_MODULE_STANDARD_SPECIFICATION.md](./HUB_MODULE_STANDARD_SPECIFICATION.md)** : **[NOUVEAU]** Spécification technique du standard de module v2.0 (format .zip, schéma de manifeste v2, typologie spatiale/altimétrique, compatibilité S3).
- **[TRAMES_ET_DEPENDANCES.md](./TRAMES_ET_DEPENDANCES.md)** : **[NOUVEAU]** Spécification des Trames de Raid (ex-orchestrations), pédagogie scoute et graphe de dépendances déclaratives.
- **[GUIDE_MIGRATION_MODULES.md](./GUIDE_MIGRATION_MODULES.md)** : **[NOUVEAU]** Guide technique de migration des anciens modules (Morse, Polybe, Templier, etc.) vers le standard moderne Gilwell.
- **[MCP_AGENT_FIRST_SPECIFICATION.md](./MCP_AGENT_FIRST_SPECIFICATION.md)** : **[NOUVEAU]** Spécification d'exposition Agent-First et outils MCP pour la manipulation et la création autonome de modules par une IA.
- **[MCP.md](./MCP.md)** : **[NOUVEAU]** Guide opérationnel du serveur MCP complet (auth invité/clé API, projets, blocs, Yjs, artefacts, extraction PDF/images/SVG/cartes, recherche de code, exports).
- **[PLAN_IMPLEMENTATION.md](../PLAN_IMPLEMENTATION.md)** : Plan d'action priorisé P0–P3 issu de l'audit de santé du code (sécurité, CI, tests, découpage modulaire).
- **[AUDIT_ET_PLAN.md](./AUDIT_ET_PLAN.md)** : Audit complet UI, Frontend, Electron et Backend (sécurité, accessibilité, dette technique) et plan de remédiation en 3 phases.
- **[PRODUCTION_TESTS.md](../PRODUCTION_TESTS.md)** : Rapport de recette des 31 tests d'intégration en production sur `scoutraider.silverhorse.fr`.
- **[CHANGELOG.md](../CHANGELOG.md)** : Journal officiel des versions et historique des modifications.

---

## 🏕️ Pédagogie & Métier Scout

- **[pédagogie_scout_raid.md](./pédagogie_scout_raid.md)** : Recommandations pédagogiques, standards de marche, règles de sécurité et épreuves par niveau (Guides et Scouts d'Europe).
- **Documentation & Catalogue interactif (in-app)** : Fenêtre `CodeCatalogModal` (`CodeCatalogView` + atelier `ModuleTestWorkbench`) accessible depuis le menu **Aide** → *Catalogue du chiffrement*, depuis l’atelier **Codes & transmission** ou via la palette de commandes.

---

## 🏛️ Contrats d'Architecture (EGM)

- **[README.md Racine](../README.md)** : Blueprint architectural global de ScoutRaider (Hay).
- **[electron/README.md](../electron/README.md)** : Substrat desktop Electron, pont IPC et moteur WeasyPrint.
- **[backend/README.md](../backend/README.md)** : API REST asynchrone FastAPI, persistance PostgreSQL et stockage S3.
- **[src/README.md](../src/README.md)** : Application frontend React TypeScript (cartographie, carnet textuel).
- **[legacy/README.md](../legacy/README.md)** : Algorithmes et modules de référence historiques.

---

## 🗄️ Archives Historiques

Les anciens plans de développement et feuilles de route des versions initiales sont conservés pour référence :
- **[legacy_electron_implementation_plan.md](./archive/legacy_electron_implementation_plan.md)** : Plan de transition de l'interface lors du passage initial de Python vers Electron/TypeScript.
- **[legacy_roadmap_v0.2.md](./archive/legacy_roadmap_v0.2.md)** : Ancienne feuille de route détaillée des versions Beta 0.1.x et 0.2.x.
