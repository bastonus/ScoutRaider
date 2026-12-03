# Serveur de collaboration Yjs ScoutRaider
FROM node:20-alpine

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev && npm cache clean --force

COPY collab-server.mjs ./

RUN mkdir -p /data
VOLUME ["/data"]

ENV NODE_ENV=production \
    COLLAB_PORT=1234 \
    COLLAB_HOST=0.0.0.0 \
    COLLAB_DATA_DIR=/data

EXPOSE 1234

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:1234/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "collab-server.mjs"]
