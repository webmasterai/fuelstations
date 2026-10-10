# Coolify Deployment — Petroleu Next.js (JSON CMS)

Production site is **`petroleu-next`** (Next.js standalone + JSON CMS on port 3000).

## Architecture

```text
Browser
   │
   └─ https://petroleu.com  → Coolify resource (petroleu-next Dockerfile → node :3000)
                                Traefik → container :3000
                                Volume: /app/storage only
                                Includes /app/.next/static + /app/public
```

---

## Coolify Resource Configuration — Website (Next.js)

| Setting | Value |
|---------|--------|
| Role | Public marketing + `/admin` CMS |
| Base Directory | `petroleu-next` |
| Build Pack | Dockerfile |
| Dockerfile | `Dockerfile` |
| Port | `3000` |
| Domain | `https://petroleu.com` (+ www if needed) |
| Persistent storage | **Volume → `/app/storage` only** |

> [!IMPORTANT]
> **Do not** mount `/app` or `/app/.next` — that removes `/_next/static/*` CSS/JS and causes unstyled HTML. Only `/app/storage` should be mounted.

### Persistent volume (required)

| Coolify setting | Value |
|-----------------|--------|
| Destination path | `/app/storage` |
| Purpose | CMS JSON (`data/`), uploads (`uploads/`), backups (`backups/`) |

**Do not mount:** `/app`, `/app/.next`, `/app/public`.

**Runtime paths (defaults in image):**

| Env | Default |
|-----|---------|
| `CMS_DATA_DIR` | `/app/storage/data` |
| `CMS_UPLOAD_DIR` | `/app/storage/uploads` |
| `CMS_BACKUP_ROOT` | `/app/storage/backups` |
| `CMS_SEED_DIR` | `/app/storage-seed` (image layer; not on the volume) |

Without `/app/storage` persisted, redeploy recreates an empty container filesystem and CMS edits/users/inquiries/uploads are lost.

**Seed / merge flags (keep disabled in normal production):**

| Env | Normal value | Notes |
|-----|--------------|-------|
| `CMS_FORCE_RESEED` | unset / `false` | If `true`, only **fills missing** JSON files — never overwrites existing runtime files; never touches `users.json` / `inquiries.json` |
| `CMS_MERGE_SEED_ADDITIVE` | unset / `false` | One-shot additive row insert; unset after deploy |
| `CMS_MERGE_SEED_ADDITIVE_FORCE` | unset / `false` | Re-runs additive merge; unset after use |

**Never overwritten by seed:** `users.json`, `inquiries.json`.

### Targeted content upsert (after deploy)

Image includes `/app/scripts/sync-seed-content-upsert.mjs` and `/app/storage-seed`.  
This updates/inserts published content by stable keys (not numeric IDs). It never touches `users.json`, `inquiries.json`, or uploads. Do **not** use `CMS_FORCE_RESEED` for this.

```bash
# Dry-run (no writes)
DRY_RUN=true node /app/scripts/sync-seed-content-upsert.mjs

# Apply (auto-backup under /app/storage/backups/data-before-upsert-sync-*)
CMS_SYNC_APPLY=true node /app/scripts/sync-seed-content-upsert.mjs
```

### Build-Time Arguments (Optional):

```text
NEXT_PUBLIC_SITE_URL=https://petroleu.com
NEXT_PUBLIC_PMS_APP_URL=https://app.petroleu.com
NEXT_PUBLIC_DOCUMENTATION_URL=https://doc.petroleu.com
```

### Runtime Environment Variables:

```text
NODE_ENV=production
PORT=3000
HOSTNAME=0.0.0.0
CMS_DATA_DIR=/app/storage/data
CMS_UPLOAD_DIR=/app/storage/uploads
CMS_AUTH_SECRET=<generate-random-64-char-string>
CMS_PREVIEW_SECRET=<generate-different-random-64-char-string>
CMS_COOKIE_SECURE=true
CMS_ADMIN_EMAIL=admin@petroleu.com
CMS_ADMIN_PASSWORD=<generate-strong-password>
```

**Required:** `CMS_AUTH_SECRET` (min 32 chars, unique — no placeholders).  
When the users store is empty: also `CMS_ADMIN_EMAIL` + `CMS_ADMIN_PASSWORD` (min 12; no defaults).  
For signed draft preview: `CMS_PREVIEW_SECRET` (min 32 chars, **must differ** from `CMS_AUTH_SECRET`).  
Optional: `CMS_PREVIEW_TTL_SECONDS` (default 900), `CMS_ADMIN_NAME`. See `petroleu-next/README.md`.

Compose equivalent: repo-root `docker-compose.yml` (`context: ./petroleu-next`, volume `cms_storage:/app/storage`).

---

## Local Development

```bash
cd petroleu-next
npm install
# Set CMS_AUTH_SECRET / CMS_PREVIEW_SECRET in .env.local (see .env.example)
npm run dev
```

App will run at `http://localhost:3000`.
