FROM node:24-alpine

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3010 \
    SQLITE_PATH=/data/english-learning.sqlite

WORKDIR /app

COPY --chown=node:node package.json server.js ./
COPY --chown=node:node api ./api
COPY --chown=node:node lessons ./lessons
COPY --chown=node:node public ./public

RUN mkdir -p /data && chown node:node /data

USER node

EXPOSE 3010
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:3010/ || exit 1

CMD ["node", "server.js"]
