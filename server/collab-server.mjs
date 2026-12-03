/**
 * Serveur de collaboration Yjs auto-hébergé.
 *
 * Lancement :
 *   npm run collab
 *
 * Variables :
 *   COLLAB_PORT      (défaut 1234)
 *   COLLAB_HOST      (défaut 0.0.0.0)
 *   COLLAB_DATA_DIR  (défaut .collab-data)
 *
 * Côté client, définir VITE_COLLAB_URL=ws://localhost:1234.
 */
import http from 'http';
import fs from 'fs';
import fsPromises from 'fs/promises';
import path from 'path';
import { createRequire } from 'module';
import { WebSocketServer } from 'ws';

const require = createRequire(import.meta.url);
const Y = require('yjs');
const { setupWSConnection, setPersistence } = require('y-websocket/bin/utils');

const PORT = Number(process.env.COLLAB_PORT || 1234);
const HOST = process.env.COLLAB_HOST || '0.0.0.0';
const API_URL = (process.env.COLLAB_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const ALLOW_ANONYMOUS = process.env.COLLAB_ALLOW_ANONYMOUS === '1';
const ROOT_DIR = process.env.COLLAB_DATA_DIR || path.resolve(process.cwd(), '.collab-data');

const roomFile = (room) => path.join(ROOT_DIR, `${encodeURIComponent(room)}.bin`);

async function ensureRoomDir() {
  await fsPromises.mkdir(ROOT_DIR, { recursive: true });
}

fs.mkdirSync(ROOT_DIR, { recursive: true });

setPersistence({
  provider: null,
  bindState: (docName, ydoc) => {
    try {
      const buffer = fs.readFileSync(roomFile(docName));
      if (buffer.length > 0) {
        Y.applyUpdate(ydoc, new Uint8Array(buffer));
      }
    } catch {
      // Premier accès : le document Yjs sera initialisé par le premier client.
    }
  },
  writeState: async (docName, ydoc) => {
    await ensureRoomDir();
    const update = Y.encodeStateAsUpdate(ydoc);
    await fsPromises.writeFile(roomFile(docName), Buffer.from(update));
  },
});

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', service: 'scoutraider-collab' }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('ScoutRaider collaboration server');
});

const wss = new WebSocketServer({
  server,
  verifyClient: (info, done) => {
    try {
      const requestUrl = new URL(info.req.url || '/', 'http://localhost');
      const room = decodeURIComponent(requestUrl.pathname.replace(/^\/+/, ''));
      const token = requestUrl.searchParams.get('token');
      if (!room) {
        done(false, 403, 'Room manquante');
        return;
      }
      // Sans jeton, on refuse : le serveur Yjs ne doit pas être un accès
      // anonyme aux documents privés. Les liens publics restent en lecture via
      // l'API classique.
      if (!token) {
        if (ALLOW_ANONYMOUS) {
          done(true);
          return;
        }
        done(false, 401, 'Authentification requise');
        return;
      }
      fetch(`${API_URL}/api/projects/${encodeURIComponent(room)}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => done(res.ok, res.ok ? undefined : 403, res.ok ? undefined : 'Accès refusé'))
        .catch(() => done(false, 503, 'Service d’authentification indisponible'));
    } catch {
      done(false, 400, 'Requête invalide');
    }
  },
});

wss.on('connection', (conn, req) => {
  setupWSConnection(conn, req, { gc: true });
});

server.listen(PORT, HOST, () => {
  console.log(`[ScoutRaider collab] Yjs server listening on ws://${HOST}:${PORT}`);
  console.log(`[ScoutRaider collab] persistence: ${ROOT_DIR}`);
});
