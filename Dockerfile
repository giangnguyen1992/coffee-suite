FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS pakete
WORKDIR /app
RUN apt-get update \
	&& apt-get install -y --no-install-recommends python3 make g++ \
	&& rm -rf /var/lib/apt/lists/*
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

FROM pakete AS bau
RUN pnpm install --frozen-lockfile
COPY . .
ARG COMMIT
RUN BOHNZO_COMMIT="$COMMIT" pnpm build

FROM pakete AS laufzeit
RUN pnpm install --prod --frozen-lockfile

FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202
WORKDIR /app
ENV NODE_ENV=production \
	HOST=0.0.0.0 \
	PORT=3000 \
	DATENBANK_PFAD=/app/daten/bohnzo.sqlite \
	BODY_SIZE_LIMIT=20M \
	SHUTDOWN_TIMEOUT=5 \
	TZ=Europe/Berlin \
	BOHNZO_ORT=server
COPY --from=laufzeit /app/node_modules ./node_modules
COPY --from=bau /app/build ./build
COPY package.json ./
COPY betrieb/kopien.ts ./betrieb/
COPY src/lib/server/environment.ts ./src/lib/server/
COPY src/lib/server/datenbank/kopie.ts ./src/lib/server/datenbank/
RUN mkdir daten && chown node:node daten
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --start-interval=1s \
	CMD ["node", "-e", "fetch('http://127.0.0.1:3000/healthz').then(({ ok }) => process.exit(ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "build"]
