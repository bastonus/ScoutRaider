# Collaboration temps réel (Yjs)

ScoutRaider utilise un document **Yjs** par projet pour synchroniser les modifications entre comptes en temps réel, y compris pendant l'édition simultanée.

## Architecture

- Client : `src/collab/collabClient.ts` et `src/collab/useCollabSync.ts`
- Serveur : `server/collab-server.mjs` (`y-websocket`)
- Persistance : fichiers binaires Yjs dans `.collab-data/`
- Transport : WebSocket

Chaque clé de premier niveau de l'`AppState` (titre, étapes, itinéraires, blocs de carnet, annotations…) est une entrée indépendante dans la `Y.Map` du document. Deux personnes qui modifient des parties différentes fusionnent donc sans écrasement global. Les champs purement locaux (notifications, statut de sauvegarde, outil actif, historique) sont exclus de la synchronisation.

Les champs texte des blocs (`content` des blocs markdown, `clearText` des blocs chiffrés) sont stockés dans des **`Y.Text`** dédiés (`__carnet_text:<bloc>:<champ>`) : deux personnes peuvent donc saisir dans le **même bloc** et leurs frappes fusionnent caractère par caractère. Les autres champs du bloc (style, options de chiffrement…) restent synchronisés au niveau du bloc.

## Lancer le serveur

```bash
npm run collab
```

Variables disponibles :

| Variable | Défaut | Rôle |
| --- | --- | --- |
| `COLLAB_PORT` | `1234` | Port d'écoute |
| `COLLAB_HOST` | `0.0.0.0` | Interface d'écoute |
| `COLLAB_DATA_DIR` | `.collab-data` | Dossier de persistance |
| `COLLAB_API_URL` | `http://127.0.0.1:8000` | API utilisée pour vérifier l'accès au document |
| `COLLAB_ALLOW_ANONYMOUS` | `0` | `1` pour autoriser les tests sans jeton (développement uniquement) |

## Configurer le client

En production, le build pointe directement vers le serveur Yjs Coolify :

```bash
VITE_COLLAB_URL=wss://collab-scoutraider.silverhorse.fr
```

Pour un développement local, surcharger dans `.env.local` :

```bash
VITE_COLLAB_URL=ws://127.0.0.1:1234
```

Pour lancer les deux en développement :

```bash
npm run dev:collab
```

Sans `VITE_COLLAB_URL`, l'application garde la synchronisation cloud classique (sauvegarde différée + parité de version).

## Lecture seule

Un utilisateur avec le rôle `viewer` :
- reçoit les mises à jour Yjs en direct ;
- ne pousse aucune modification vers le document ;
- voit les outils et champs d'édition désactivés dans l'interface.

## Déploiement

### Coolify — pas à pas

1. **Nouvelle ressource**
   - `+ New Resource` → `Dockerfile`
   - Dépôt : le dépôt ScoutRaider
   - Branche : `main`
   - **Base Directory** : `/server`
   - **Dockerfile Location** : `/Dockerfile`

2. **Réseau**
   - **Ports Exposes** : `1234`
   - Domaine : `https://collab.scoutraider.fr` (ou ton sous-domaine)
   - Activer le HTTPS ; Coolify/Traefik gère l’upgrade WebSocket.

3. **Variables d’environnement**
   ```env
   COLLAB_PORT=1234
   COLLAB_HOST=0.0.0.0
   COLLAB_DATA_DIR=/data
   COLLAB_API_URL=https://scoutraider.silverhorse.fr
   COLLAB_ALLOW_ANONYMOUS=0
   ```
   `COLLAB_API_URL` ne doit **pas** contenir `/api` : le serveur ajoute
   lui-même `/api/projects/<id>` pour vérifier l’accès.

4. **Stockage persistant**
   - Volume : `/data`

5. **Healthcheck**
   - Port : `1234`
   - Chemin : `/health`
   - Schéma : `http`

6. **Déployer**, puis vérifier :
   ```bash
   curl https://collab.scoutraider.fr/health
   ```

7. **Reconstruire le frontend avec l’URL WSS**
   ```bash
   VITE_COLLAB_URL=wss://collab.scoutraider.fr npm run build
   ```
   Le Dockerfile web copie `dist/` : il faut donc **committer/pousser le `dist/` reconstruit**, puis redéployer l’application principale dans Coolify.

### Option recommandée : sous-domaine dédié `collab.…`

1. **Construire l’image du serveur Yjs**
   ```bash
   docker build -f server/Dockerfile -t scoutraider-collab ./server
   ```
   Ou dans Coolify : créer une ressource Docker avec `server/Dockerfile` comme Dockerfile.

2. **Configurer le service**
   - Port interne : `1234`
   - Volume persistant : `/data`
   - `COLLAB_API_URL` : URL du backend accessible depuis le conteneur
     (ex. `http://backend:8000` en réseau Docker interne, ou `https://api.scoutraider.fr`)
   - Ne pas exposer publiquement le port 1234 : passer par un domaine HTTPS/WSS.

3. **Domaine et WebSocket**
   - Associer un domaine `collab.scoutraider.fr` au service, avec TLS.
   - Le reverse proxy doit laisser passer `Upgrade` et `Connection` (WebSocket).
   - Healthcheck HTTP : `https://collab.scoutraider.fr/health`

4. **Reconstruire le frontend** avec l’URL WSS :
   ```bash
   VITE_COLLAB_URL=wss://collab.scoutraider.fr npm run build
   ```
   Puis redéployer `dist/`. Cette variable est intégrée au build : il faut
   reconstruire après chaque changement d’URL.

5. **Vérifier**
   - Ouvrir deux comptes différents sur le même document.
   - Modifier le carnet dans un compte : l’autre doit se mettre à jour.
   - Vérifier que le volume `/data` contient les fichiers `.bin`.

### Option même domaine : proxy Nginx

Si le serveur Yjs tourne à côté de l’app, ajouter dans `nginx.conf` :

```nginx
location /collab/ {
    proxy_pass http://127.0.0.1:1234/;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_read_timeout 3600s;
}
```

Puis compiler le frontend avec :

```bash
VITE_COLLAB_URL=wss://scoutraider.fr/collab
```

### Points importants

- **Un seul replica** suffit. Avec plusieurs replicas, `COLLAB_DATA_DIR` doit
  pointer vers un volume partagé, ou il faut remplacer la persistance fichier
  par une persistance partagée.
- Sauvegarder le volume `/data`.
- `COLLAB_ALLOW_ANONYMOUS=1` est réservé au développement local.
- Le frontend doit être en HTTPS pour utiliser `wss://` (obligatoire hors localhost).

