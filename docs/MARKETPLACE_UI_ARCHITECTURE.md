# Architecture UI de la Marketplace

> Version : `0.6.0` — dernière mise à jour : 2026-12-02

La Marketplace de ScoutRaider est un **hub unique** (`UnifiedResourceHub`) rendu dans quatre contextes différents (page, modale, barre latérale, panneau). Toutes les vues partagent le même état de navigation, les mêmes filtres, les mêmes cartes et la même connexion au backend. Ce document décrit les composants, les flux de données et les points d'extension.

---

## 1. Dispositions

| Disposition | Point d'entrée | Usage |
| --- | --- | --- |
| `page` | `src/pages/MarketplacePage.tsx` | Grand écran ouvert depuis le menu **Projets → Marketplace**. En-tête déplaçable (Electron) avec contrôles de fenêtre. |
| `modal` | `src/components/panels/MarketplaceModal.tsx` | Pop-up centrale (1260 px) ouverte depuis la barre latérale du studio (`Agrandir`). |
| `sidebar` | `src/components/layout/RightSidebar.tsx` | Panneau docké à droite du studio, redimensionnable. |
| `panel` | `LibraryPanel`, `MapLibraryPanel`, `ThemePanel`, `DifficultyLibrary` | Bibliothèque mono-catégorie avec catégorie verrouillée. |

Le hub choisit sa disposition ainsi :

```ts
disposition ?? (lockedCategory ? 'panel' : isCompact ? 'sidebar' : 'page')
```

`page` et `modal` affichent l'en-tête complet du hub ; `sidebar` et `panel` utilisent un en-tête compact (titre + catégorie verrouillée). Sur mobile/tablette, la barre latérale et la Marketplace mobile passent en `modal` dans un bottom-sheet.

---

## 2. Composants

| Fichier | Rôle |
| --- | --- |
| `src/components/panels/UnifiedResourceHub.tsx` | Orchestrateur : catégories, recherche, tri, filtres, dispositions, insertion, favoris, connexion backend. |
| `src/components/marketplace/CipherMarketplaceView.tsx` | Vue Codes & énigmes, exporte `CipherModuleCard`, `CipherDetailView`, `MarketplaceSortMode`. |
| `src/components/panels/MarketplaceModal.tsx` | Enveloppe `Modal` avec `hideHeader` et disposition `modal`. |
| `src/components/layout/RightSidebar.tsx` | Enveloppe `<aside>` et titre Marketplace pour le studio. |
| `src/pages/MarketplacePage.tsx` | Page plein écran, retour, compte, contrôles Electron. |
| `src/components/marketplace/MarketplaceLogoIcon.tsx` | Logo vectoriel du hub. |
| `src/components/marketplace/CategoryOverflowBar.tsx` | Onglets de catégories avec menu « Plus » responsive. |
| `src/components/marketplace/FamiliesOverflowBar.tsx` | Filtres de familles de codes. |
| `src/components/common/LazyPreviewSlot.tsx` | Aperçus différés (`IntersectionObserver`), skeleton, lots progressifs. |
| `src/components/common/ScrollFadeRow.tsx` | Rangée horizontale avec dégradés de défilement. |

---

## 3. État partagé

L'état de navigation vit dans `AppState.marketplace_nav` :

```ts
interface MarketplaceNavState {
  activeCategory: 'all' | 'maps' | 'routing' | 'code' | 'orchestration' | 'theme';
  savedOnly: boolean;
  selectedCodeId: string | null;
  selectedResourceKey: string | null;
  searchQuery: string;
  proximityRefId: string;
}
```

Il est mis à jour via :

```ts
dispatch({ type: 'SET_MARKETPLACE_NAV', patch: { searchQuery: 'morse' } });
```

Règles :

- `marketplace_nav` est **global** (barre latérale, modale, page) mais **local** aux panneaux mono-catégorie (`lockedCategory`), qui utilisent un état isolé.
- Il est initialisé dans `StateManager.getInitialState()` et **exclu de la sauvegarde `.srdoc`** (état de session).
- `LOAD_PROJECT` garantit un fallback si un document ancien ne contient pas le champ.

---

## 4. Sources de données

Le hub assemble six familles d'items :

1. **Cartes** — `MAP_LAYERS`, `PROVIDERS` (`MapConfig.ts`), clés IGN/Mapy.
2. **Routage & traces** — moteurs BRouter / Valhalla / azimut, chargeurs GPX/GeoJSON.
3. **Codes & énigmes** — `IMPLEMENTED_MODULES` (`ModuleEngine.ts`), `MODULE_HISTORY_CATALOG`, `manifestAffinity`.
4. **Trames de raid** — `presetsManager.getAllPresets()` (`PresetData`).
5. **Thèmes narratifs** — `themeManager.getThemeIds()` / `getTheme()` (`ThemeData`).
6. **Communauté** — `CloudAuthService.listMarketplaceModules()` + `getUserLibrary()`.

Chaque item expose une action `onApply`, un `isActive`, un `isInLibrary`, des métadonnées d'affichage et éventuellement `onEdit`, `onDragStart`. Les aperçus ne génèrent **jamais** de fausse couverture : si aucune image/SVG réel n'existe, la carte affiche un gabarit typographique.

### Backend

| Méthode | Endpoint | Usage |
| --- | --- | --- |
| `listMarketplaceModules({ category })` | `GET /api/marketplace/modules` | Catalogue communautaire. |
| `getUserLibrary()` | `GET /api/library` | Ressources enregistrées de l'utilisateur. |
| `addToUserLibrary(moduleId)` | `POST /api/library/add/:moduleId` | Enregistrer un module. |
| `removeFromUserLibrary(moduleId)` | `DELETE /api/library/:moduleId` | Retirer un module. |
| `getMarketplaceModule(id)` | `GET /api/marketplace/modules/:id` | Détail / fork / visibilité. |

En cas d'erreur réseau ou d'absence de session, le hub conserve les ressources locales et affiche un état vide ou une notification, sans bloquer la navigation.

---

## 5. Design system

Le bloc CSS `MARKETPLACE SYSTEM` en fin de `src/index.css` fournit :

- `.sr-mkt-shell`, `.sr-mkt-header-row`, `.sr-mkt-header-tabs`, `.sr-mkt-header-search`
- `.sr-mkt-tab`, `.sr-mkt-saved-toggle`, `.sr-mkt-search`, `.sr-mkt-scroll`
- `.sr-marketplace-card`, `.sr-card-hover-actions`, `.sr-card-bookmark-btn`
- `.sr-install-btn[data-installed]`, `.sr-mkt-skeleton-shimmer`, `.sr-mkt-compact-card`

Jetons ajoutés dans `:root` :

```css
--neutral-active-bg / --neutral-active-hover / --neutral-active-text / --neutral-active-border
--mkt-ref-green
--cta-green-bg / --cta-green-hover / --cta-green-text / --cta-green-border
```

Conventions :

- Squircles et rayons concentriques : courbure `--corner-squircle: superellipse(1.819)` issue de `public/favicon.svg` (repli sur les rayons standards si `corner-shape` n’est pas supporté). Sous `corner-shape`, carte `22 px` (repli `12 px`) → actions à `8 px` des bords `14 px` (`--sr-card-corner-r`) / badges de pied à `10 px` `12 px` (`--sr-card-badge-r`), en respectant $R_{\text{ext}} = R_{\text{int}} + \text{marge}$ et en convertissant les pastilles imbriquées en squircles.
- Vert `--mkt-ref-green` réservé à l'état actif, aux liens de fiche et aux CTA d'insertion.
- Transitions ≤ 160 ms, pas d'animation de layout coûteuse.
- Focus visible sur tous les boutons ; `aria-pressed` sur les favoris et la bascule Enregistrés.

---

## 6. Ajouter une catégorie ou une source

1. Ajouter la valeur dans `UnifiedCategory` et `MarketplaceNavState.activeCategory` (`src/logic/types.ts`).
2. Ajouter l'entrée dans `CATEGORY_CONFIG` / `categories` du hub (libellé, icône, ordre).
3. Construire un `useMemo<UnifiedResourceItem[]>` dans `UnifiedResourceHub.tsx` avec `onApply`, `isActive`, `isInLibrary`.
4. Ajouter le filtrage dans `filteredItems` et, si nécessaire, un panneau mono-catégorie dans `src/components/panels/`.
5. Ajouter une carte de test dans `src/logic/__tests__/reducers.test.ts` si l'état est concerné.

---

## 7. Vérification

```bash
npm run typecheck
npm run test
npm run build
```

Contrôles manuels recommandés :

- ouvrir la Marketplace depuis **Projets**, depuis la barre latérale du studio et via **Agrandir** (modale) ;
- vérifier que la recherche et la catégorie active sont conservées d'une disposition à l'autre ;
- ouvrir une fiche de code, changer d'aperçu, insérer dans le carnet ;
- activer/désactiver un favori hors ligne puis reconnecté ;
- vérifier le bottom-sheet sur une largeur < 1024 px ;
- vérifier le glisser de la fenêtre Electron depuis l'en-tête de la page.
