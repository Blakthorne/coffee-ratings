# syntax=docker/dockerfile:1
# Dialed's production image: the built server, its migrations, and the design files it
# serves. Runs as the unprivileged `node` user with its data in /data.

FROM node:26.14-trixie-slim AS base
RUN npm install --global pnpm@12.16.1 && npm cache clean --force
WORKDIR /app

# ---------- build: install everything, compile, then keep production packages only
FROM base AS build
RUN apt-get update \
 && apt-get install --yes --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN pnpm build \
 && rm -rf node_modules \
 && pnpm install --frozen-lockfile --prod

# ---------- run
FROM node:26.14-trixie-slim AS run
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATA_DIR=/data
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY db/migrations ./db/migrations
COPY design/tokens.css ./design/tokens.css
COPY design/interactive ./design/interactive
COPY design/fonts ./design/fonts
COPY public ./public
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/server.js"]
