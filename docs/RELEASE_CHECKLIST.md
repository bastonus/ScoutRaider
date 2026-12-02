# Checklist de release

> Procédure utilisée pour les versions `0.5.x` et `0.6.0`. Adapter le numéro de version à chaque release.

---

## 0. Pré-requis

- Être sur `main` (ou la branche de release) et à jour : `git fetch --all && git status`.
- Avoir `gh` authentifié (`gh auth status`) et les droits sur `bastonus/ScoutRaider`.
- Avoir Node 20+, Python 3.12 si l'on reconstruit le backend localement.
- Vérifier que `.github/workflows/release.yml` décrit bien les nouveautés de la version.

---

## 1. Vérifications locales

```bash
npm install --legacy-peer-deps
npm run typecheck
npm run test
npm run build
```

Attendu :

- `tsc --noEmit` : 0 erreur.
- `vitest run` : tous les tests passent.
- `vite build` : bundle généré sans erreur.

Relever la taille du bundle et la durée pour le CHANGELOG.

---

## 2. Version & documentation

1. Bumper la version sans créer de commit/tag :

   ```bash
   npm version 0.6.0 --no-git-tag-version
   ```

2. Mettre à jour :
   - `CHANGELOG.md` : nouvelle section `## [0.6.0] - AAAA-MM-JJ` avec les sections *Ajouts*, *Design*, *Backend*, *Qualité*.
   - `README.md` : ligne « Version … » et description Marketplace.
   - `docs/README.md` : lien vers la documentation concernée.
   - `.github/workflows/release.yml` : bloc `body:` du GitHub Release (nouveautés de la version).
3. Vérifier qu'on ne commite pas `dist/`, `dist_electron/`, `node_modules/`, `.env`, ni les archives de design.

---

## 3. Commit de release

```bash
git add -A
git commit -m "chore(release): v0.6.0 — marketplace unifiée et synchronisation des ressources"
```

Vérifier le diff :

```bash
git show --stat --oneline HEAD
```

---

## 4. Tag & push

```bash
git tag -a v0.6.0 -m "ScoutRaider v0.6.0 — Marketplace unifiée"
git push origin main
git push origin v0.6.0
```

Le push du tag déclenche `.github/workflows/release.yml` :

1. builds Windows / macOS / Linux (`electron-builder`) ;
2. build et push de l'image Docker `ghcr.io/bastonus/ScoutRaider:0.6.0` + `:latest` ;
3. webhook Coolify (si configuré) ;
4. création de la GitHub Release avec les installeurs en assets.

Suivre l'exécution :

```bash
gh run list --workflow=release.yml --limit 3
gh run watch <run-id>
```

---

## 5. Vérification post-release

```bash
gh release view v0.6.0 --json name,tagName,url,assets
```

Contrôler :

- [ ] Le nom et le corps de la release correspondent au CHANGELOG.
- [ ] Les assets Windows (`.exe`), macOS (`.dmg`) et Linux (`.AppImage`) sont présents.
- [ ] L'image Docker `ghcr.io/bastonus/ScoutRaider:v0.6.0` est publiée.
- [ ] Le site web `https://scoutraider.silverhorse.fr/` sert la nouvelle version (Coolify redéployé).
- [ ] Test manuel rapide : connexion invité → Projets → Marketplace → fiche d'un code → insertion dans le carnet.
- [ ] Test de la barre latérale du studio et du bouton **Agrandir**.

---

## 6. En cas de problème

- **Workflow en échec** : corriger sur `main`, puis supprimer et recréer le tag :

  ```bash
  git tag -d v0.6.0
  git push origin :refs/tags/v0.6.0
  # après correction :
  git tag -a v0.6.0 -m "ScoutRaider v0.6.0"
  git push origin v0.6.0
  ```

- **Release partielle** : télécharger les artefacts manquants depuis l'onglet Actions et les ajouter avec `gh release upload v0.6.0 <fichier>`.
- **Rollback web** : redéployer l'image Docker précédente (`:0.5.1`) dans Coolify et vérifier `/api/health`.

---

## 7. Après la release

- Vérifier `CHANGELOG.md` sur GitHub (lien depuis la release).
- Ouvrir une issue de suivi pour les retours utilisateurs et les correctifs `0.6.x`.
- Mettre à jour la feuille de route (`docs/ROADMAP.md`) si la release change les priorités.
