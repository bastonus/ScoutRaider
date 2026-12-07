<p align="center">
  <img src="assets/logos/fleurdelyslogo%20rounded%20full.svg" width="160" alt="ScoutRaider Logo">
</p>

# ScoutRaider — Créateur d'énigmes & carnets de raid

> **Version 0.12.3** · L'éditeur de codes et d'énigmes pour les scouts, disponible sur navigateur et en application de bureau (Electron), avec un serveur MCP pour les agents IA.

---

## System Overview

ScoutRaider is a dual-target (Web Single-Page App & Electron Desktop) suite built around a Notion-style **enigma & code editor**. Scout leaders compose puzzle trails block by block, chain **370+ cipher, graphic & historical writing modules** (Morse, Vigenère, Avocat, Templier, Maritime, Cistercien, etc.), browse a unified Cryptographic Marketplace with live previews, saved resources and backend sync, and compile print-ready documents (*carnets de raid*) into PDF, HTML, and CSV. When a trail needs terrain, an optional mapping workspace adds hiking itineraries, topological navigation legs (distances, bearings, azimuths, elevation profiles) and route-generated instructions — the map is never required to create or share a puzzle.

The same application is exposed to autonomous AI agents through a **Model Context Protocol server** (`/api/mcp`): project and block editing, cipher encoding, code search, previews, exports, Yjs versioning, temporary artifacts, PDF/image/SVG/map extraction, external connectors and AI generation. Account API keys and temporary guest sessions are both supported.

The repository is organized into four primary architectural subsystems:
1. **Frontend (`src/`)**: Modern React 18 + TypeScript + Vite SPA centered on the block editor and cipher marketplace, with optional interactive Leaflet/OpenLayers mapping, vector annotations, and client-side puzzle algorithms.
2. **Desktop Runtime (`electron/`)**: Electron wrapper providing secure context isolation, offline filesystem persistence (`.srdoc`, `.scoutproj`), and desktop WeasyPrint execution.
3. **Cloud Backend (`backend/`)**: Asynchronous FastAPI + PostgreSQL 16 + SQLAlchemy 2.0 + Garage S3 service providing optional cloud document synchronization, asset management, and server-side PDF generation.
4. **Legacy Core (`legacy/`)**: Historical Python 3.9 + PySide6 desktop application providing reference algorithms for BRouter routing, polygonization, and classic raid themes.

---

## MCP & agents autonomes

ScoutRaider expose l’application complète via le **Model Context Protocol** :
`POST /api/mcp` (JSON-RPC 2.0 / Streamable HTTP + SSE), clés API personnelles,
sessions invitées temporaires sans clé, versioning Yjs, artefacts temporaires et
extraction PDF/images/SVG/cartes/archives, recherche de code et exports.

- Guide complet : [`docs/MCP.md`](./docs/MCP.md)
- Catalogue : **403 modules** exposés avec alias et paramètres réels (`scout_get_module_settings`)
- Exports : SVG/PNG/PDF/HTML/CSV/`.srproj`/JSON/Markdown + classeur ZIP (`scout_get_export_options`)
- Découverte : `GET /api/mcp/info` · schéma : `GET /api/mcp/schema`
- Sans compte : `POST /api/mcp/session` puis `Authorization: Bearer sr_guest_…`
- Avec compte : créer une clé dans **Mon compte → Accès IA & MCP**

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

---

## Local Interface & Invariants

### Root Configuration Scripts
- `vite.config.js`: Vite build and development configuration configuring `@vitejs/plugin-react`, path aliases (`@/` mapping to `src/`), and dev server port proxies.
- `start.sh`: Shell launcher initiating concurrent backend (`uvicorn app.main:app`) and frontend development servers.
- `package.json`: Main manifest orchestrating npm scripts for web and electron builds (`dev`, `build`, `electron`, `electron:dev`, `electron:build:win`).

### Local Invariants
- Node runtime dependencies must support ES Module syntax (`"type": "module"` in `package.json`).
- Build artifacts (`dist/`, `dist_electron/`) and sensitive local credentials (`.env`) are strictly excluded from VCS commits.

---

## Subdirectories & System Boundaries

- **[backend](./backend/README.md)**: Asynchronous FastAPI backend service providing REST API endpoints (`/api/auth`, `/api/documents`, `/api/assets`, `/api/export`), PostgreSQL schema migrations via Alembic, and Garage S3 asset storage.
- **[electron](./electron/README.md)**: Electron main process lifecycle (`electron/main.js`) and secure preload context bridge (`electron/preload.js`) managing frameless windowing, OS file associations, native dialogs, and local WeasyPrint PDF pipelines.
- **[legacy](./legacy/README.md)**: Offline Python/PySide6 desktop application and algorithm suite containing polygonal segmentation, BRouter client helpers, and 12 cipher encoding modules.
- **[src](./src/README.md)**: React TypeScript frontend source tree containing UI layout components, map workspace, carnet textual blocks, logic engines, and module registries.

---

## Global Invariants

- **Document Model Compatibility**: Projects adhere to DocumentV2 schema specifications (`.srproj` ZIP archives with `manifest.json` and `.srdoc` legacy documents). Migrations must ensure lossless conversion between client-side state and backend models.
- **Context Isolation & Security**: Desktop runtime strictly enforces `contextIsolation: true` and `nodeIntegration: false`. No Node.js APIs may be invoked directly from frontend renderer scripts.
- **API Standards & User-Agent Compliance**: All external Overpass API requests must supply custom user-agent headers to comply with OpenStreetMap usage policies and prevent HTTP 406/429 rate-limiting.
- **Optimistic Concurrency Control**: Document modifications against the cloud backend require revision version checks (`If-Match` headers) to prevent silent overwrite of concurrent edits.

---

## Global Side Effects

- **Filesystem Persistence**: Local read/write operations for project documents (`.srdoc`, `.scoutproj`, `.srproj`), exported PDFs, and temporary compilation HTML files in OS temp directories.
- **Database & Object Storage**: Persistent storage in PostgreSQL 16 (relational document and user models) and S3-compatible object storage (Garage S3 / MinIO) for media assets and fonts.
- **External Cartography Services**: Outbound network requests to OpenStreetMap Overpass API, IGN Geoservices, Mapy.cz, and public BRouter routing instances.

---

## System Verification

- **Frontend Typecheck**: `npm run typecheck`
- **Frontend Unit Tests**: `npm test`
- **Frontend Build**: `npm run build`
- **Desktop Electron**: `npm run electron`
- **Backend Test Suite**: `cd backend && pytest app/tests/ -v`
- **Full Production Packaging**: `npm run electron:build:win`

---

## 📸 Démo & Fonctionnalités

### 1. Éditeur de codes & énigmes
![Instructions codifiées et chiffrage Morse](./assets/demo/editautogeneratedraidinstructionandusemorseandelse.png)
*Composez un document par blocs et insérez des codes (Morse, Vigenère, Polybe, Templier, etc.) ; basculez entre vues Participant et Solution.*

### 2. Cartographie optionnelle — itinéraire & azimuts
![Génération d'itinéraire et calculs d'azimuts](./assets/demo/generatepathinstructionsetcveryeasily.png)
*Quand le terrain l'exige, tracez un itinéraire : ScoutRaider calcule automatiquement les distances, azimuts et caps.*

### 3. Édition fine du chemin & ajustage
![Édition fine du chemin et ajustage d'azimuts](./assets/demo/editverycarfullygeneratedpathandazimut.png)
*Ajustage manuel du tracé et des azimuts avec déplacement des points et régénération instantanée.*
