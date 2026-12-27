# The live website and newsroom. Built on the server by deploy/update.sh
FROM node:24-bookworm-slim AS base
WORKDIR /app
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NEXT_TELEMETRY_DISABLED=1 CI=true
RUN corepack enable

FROM base AS packages
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM packages AS build
# An empty database that exists only while building. Next.js needs one to learn which pages it may keep.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates postgresql postgresql-contrib && \
    rm -rf /var/lib/apt/lists/*
COPY . .
# Security headers are fixed while building, so the build must know which copy of the site this is.
ARG APP_ENV
ARG SITE_URL
# No real secrets here. These values only satisfy the settings check and are not kept.
RUN service postgresql start && \
    su postgres -c "psql -c \"create role build superuser login password 'build'\" -c 'create database build'" && \
    export APP_ENV=$APP_ENV SITE_URL=$SITE_URL NODE_ENV=production \
      DATABASE_URL=postgres://build:build@127.0.0.1:5432/build \
      PAYLOAD_SECRET=only-while-building-0123456789abcdef \
      S3_ENDPOINT=https://build.invalid S3_REGION=auto S3_BUCKET=build \
      S3_ACCESS_KEY_ID=build S3_SECRET_ACCESS_KEY=build && \
    node_modules/.bin/payload migrate && node_modules/.bin/next build && \
    node deploy/forget-empty-pages.mjs
RUN pnpm prune --prod --ignore-scripts

FROM base
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app /app
RUN mkdir -p uploads import-reports && chown node:node uploads import-reports
USER node
EXPOSE 3400
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3400/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node_modules/.bin/next", "start", "-H", "0.0.0.0", "-p", "3400"]
