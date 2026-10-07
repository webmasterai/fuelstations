# Petroleu Next.js (JSON CMS)

Unified marketing site + `/admin` CMS. Data lives in `storage/data/*.json` (no MySQL/Laravel/Express).

## Local

```bash
npm install
npm run cms:seed          # writes storage-seed/ (and copy to storage/data once)
npm run cms:create-admin  # optional reset admin
npm run dev
```

Bootstrap admin (only when `users.json` is empty) requires env — **no default password**:
`CMS_ADMIN_EMAIL`, `CMS_ADMIN_PASSWORD` (min 12 chars), optional `CMS_ADMIN_NAME`.

Or create an admin interactively: `npm run cms:create-admin`

## Production (Coolify)

- **Base Directory:** `petroleu-next` (not repo root — root `Dockerfile` is the old Vite/nginx image)
- Dockerfile: `Dockerfile` (inside `petroleu-next`)
- Port: `3000` (not 80)
- Persistent volume: **only** `/app/storage` (never mount `/app` or `/app/.next` — that strips CSS/JS)
- Image must contain `/app/.next/static` and `/app/public` (standalone does not include them; Dockerfile copies both)
- **Required env:** `NODE_ENV=production`, `PORT=3000`, `NEXT_PUBLIC_SITE_URL=https://your-domain`, `CMS_AUTH_SECRET` (min 32 chars, unique — no placeholders)
- **Required when users store is empty:** `CMS_ADMIN_EMAIL`, `CMS_ADMIN_PASSWORD` (min 12 chars; never use a documented/default password)
- Optional: `CMS_ADMIN_NAME`
- Optional one-shot: `CMS_FORCE_RESEED=true` then redeploy, then set back to `false` (refreshes content from storage-seed, keeps users)
- **Preferred content sync (safe):** `CMS_MERGE_SEED_ADDITIVE=true` (runtime only) → redeploy once.
  - Backs up `/app/storage/data` → `/app/storage/backups/data-before-content-sync-…`
  - Inserts **missing** pages/sections/navigation/seo/blog/settings from image `storage-seed`
  - Does **not** overwrite existing rows
  - Never touches `users.json`, `inquiries.json`, or uploads
  - Writes marker `/app/storage/backups/.merge-seed-additive-done` so it does not re-run
  - Then **unset** `CMS_MERGE_SEED_ADDITIVE` (or set false). To re-run later: set `CMS_MERGE_SEED_ADDITIVE_FORCE=true` once (or delete the marker).
  - City landings: run `npm run cms:sync-cities` locally to add missing `petrol-pump-software-*` pages/sections/seo into `storage-seed`, then use additive merge above for production.
  - Features page cards: run `npm run cms:sync-features-page` to copy missing `home` → `features` feature cards/heading (additive; keeps home cards).
- **Targeted cleanups (safe, one-shot)** — use when additive merge left duplicates (cannot remove obsolete rows):
  - `CMS_CLEANUP_PK_STATS_4=true` → `scripts/cleanup-pk-home-stats-4.mjs` (only `pk/en-PK/home/stat` → exactly 4 stats; backs up first)
  - `CMS_CLEANUP_PK_HEADER_NAV=true` → `scripts/cleanup-pk-header-nav.mjs` (only `pk/en-PK` header; disables outdated/duplicate About/Contact; backs up first)
  - Markers under `/app/storage/backups/` prevent re-run; unset env after deploy
  - Local: `node scripts/cleanup-pk-home-stats-4.mjs` / `node scripts/cleanup-pk-header-nav.mjs` (supports `DRY_RUN=true`)
- Set `CMS_FORCE_RESEED` as **runtime only** (uncheck Coolify “Available at Buildtime”). If it is on during `next build`, parallel page generation can corrupt JSON.
- Set `CMS_COOKIE_SECURE=true` on HTTPS
- CMS auth is **HttpOnly cookie only** (no Bearer / localStorage session tokens)
- Login rate limiting is **in-memory per container** (resets on restart; fine for single Coolify instance; not shared across replicas — no Redis in this stack)
- Set `NODE_ENV=production` as **runtime only** (uncheck “Available at Buildtime”). Coolify injecting it during `npm ci` used to skip `typescript` and break `@/` imports; the Dockerfile now uses `npm ci --include=dev` as a safeguard.
