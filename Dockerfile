FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV npm_config_update_notifier=false npm_config_fund=false npm_config_audit=false

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci \
  && npx prisma generate \
  && npm prune --omit=dev

COPY server.js ./server.js
COPY api ./api
COPY lessons ./lessons
COPY public ./public
COPY scripts/import-sqlite-progress.js ./scripts/import-sqlite-progress.js

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3010

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates curl \
  && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/package.json ./package.json
COPY --from=build /app/package-lock.json ./package-lock.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/server.js ./server.js
COPY --from=build /app/api ./api
COPY --from=build /app/lessons ./lessons
COPY --from=build /app/public ./public
COPY --from=build /app/scripts/import-sqlite-progress.js ./scripts/import-sqlite-progress.js

EXPOSE 3010
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3010/ >/dev/null || exit 1

CMD ["npm", "start"]
