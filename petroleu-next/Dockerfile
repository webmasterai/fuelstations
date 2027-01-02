# Petroleu Next.js — unified site + JSON CMS (Coolify one-container)
#
# Coolify often injects NODE_ENV=production as a build ARG/ENV into every stage.
# That makes `npm ci` skip devDependencies (typescript, etc.), which breaks Next's
# tsconfig path aliases (@/* → legacy-pages). Force a full install for the build.
FROM node:24.22.3-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Always install devDependencies so `next build` can resolve @/ path aliases.
RUN npm ci --include=dev

FROM node:24.22.3-bookworm-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Public URLs are inlined into the client bundle at build time.
ARG NEXT_PUBLIC_SITE_URL=http://localhost:8080
ARG NEXT_PUBLIC_PMS_APP_URL=
ARG NEXT_PUBLIC_DOCUMENTATION_URL=
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_PMS_APP_URL=$NEXT_PUBLIC_PMS_APP_URL
ENV NEXT_PUBLIC_DOCUMENTATION_URL=$NEXT_PUBLIC_DOCUMENTATION_URL
RUN npm run build

FROM node:24.22.3-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV NEXT_TELEMETRY_DISABLED=1
# Runtime CMS JSON + uploads MUST live on a persistent volume at /app/storage.
# Do not rely on container-local storage surviving redeploy.
ENV CMS_DATA_DIR=/app/storage/data
ENV CMS_UPLOAD_DIR=/app/storage/uploads
ENV CMS_BACKUP_ROOT=/app/storage/backups
ENV CMS_SEED_DIR=/app/storage-seed

# Empty dirs in the image; Coolify mounts a volume over /app/storage at runtime.
RUN mkdir -p /app/storage/data /app/storage/uploads /app/storage/backups

# Standalone output does NOT include .next/static or a full public/ tree.
# Copy standalone first, then overlay static + public (required for CSS/JS).
# storage-seed is bootstrap-only (image layer); runtime writes go to /app/storage.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/storage-seed ./storage-seed

# Fail the image build if CSS/JS assets were not packaged (prevents unstyled HTML in prod).
RUN test -d ./.next/static \
  && test -d ./public \
  && find ./.next/static -type f \( -name '*.css' -o -name '*.js' \) | head -1 | grep -q . \
  && test -f ./server.js \
  && echo "OK: standalone + .next/static + public present"

RUN mkdir -p /app/scripts /app/scripts/fixtures/production-home-media
COPY --from=build /app/scripts/merge-seed-content-additive.mjs /app/scripts/merge-seed-content-additive.mjs
COPY --from=build /app/scripts/sync-seed-content-upsert.mjs /app/scripts/sync-seed-content-upsert.mjs
COPY --from=build /app/scripts/cleanup-pk-home-stats-4.mjs /app/scripts/cleanup-pk-home-stats-4.mjs
COPY --from=build /app/scripts/cleanup-pk-header-nav.mjs /app/scripts/cleanup-pk-header-nav.mjs
# CMS media + FAQ migration tooling (version-controlled fixtures; not storage/data)
COPY --from=build /app/scripts/migrate-production-home-media.mjs /app/scripts/migrate-production-home-media.mjs
COPY --from=build /app/scripts/migrate-contact-details.mjs /app/scripts/migrate-contact-details.mjs
COPY --from=build /app/scripts/migrate-fuelstation-branding.mjs /app/scripts/migrate-fuelstation-branding.mjs
COPY --from=build /app/scripts/fixtures/production-home-media/ /app/scripts/fixtures/production-home-media/
COPY docker-entrypoint.sh /app/docker-entrypoint.sh
# Fail the image build if production sync tooling or seed baseline is missing.
RUN test -f /app/scripts/sync-seed-content-upsert.mjs \
  && test -f /app/scripts/merge-seed-content-additive.mjs \
  && test -f /app/scripts/migrate-contact-details.mjs \
  && test -f /app/scripts/migrate-fuelstation-branding.mjs \
  && test -d /app/storage-seed \
  && test -f /app/storage-seed/sections.json \
  && test -f /app/storage-seed/pages.json \
  && echo "OK: CMS sync scripts + storage-seed present" \
  && chmod +x /app/docker-entrypoint.sh \
  && chown -R node:node /app

USER node

EXPOSE 3000
ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["node", "server.js"]
