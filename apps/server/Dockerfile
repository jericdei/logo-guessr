# Build context: repository root.
# Debian rather than Alpine: the logo renderer (resvg) ships a prebuilt glibc binary.
FROM oven/bun:1.3.14-slim

WORKDIR /app

# Install only the server's production dependencies. Every workspace manifest is needed to
# satisfy the frozen lockfile.
COPY package.json bun.lock bunfig.toml tsconfig.base.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/client/package.json packages/client/
COPY packages/shared/package.json packages/shared/
RUN bun install --frozen-lockfile --production --filter @logo-guessr/server

COPY packages/shared/src packages/shared/src
COPY apps/server/src apps/server/src
COPY apps/server/custom-logos apps/server/custom-logos

ENV NODE_ENV=production \
    PORT=4000 \
    DATABASE_PATH=/data/logo-guessr.sqlite

RUN mkdir -p /data && chown bun:bun /data
USER bun
VOLUME /data
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:4000/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

CMD ["bun", "apps/server/src/index.ts"]
