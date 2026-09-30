# Coolify deployment — Petroleu Next.js (JSON CMS)

Production site is **`petroleu-next`** (Next.js standalone + JSON CMS on port 3000).
Do **not** use the repository-root `Dockerfile` (legacy Vite → nginx on port 80) for petroleu.com.

## Architecture

```text
Browser
   │
   └─ https://petroleu.com  → Coolify resource (petroleu-next Dockerfile → node :3000)
                                    Traefik → container :3000
                                    Volume: /app/storage only
                                    Must include /app/.next/static + /app/public
```

---

## Coolify resource — Website (Next.js)

| Setting | Value |
|---------|--------|
| Role | Public marketing + `/admin` CMS |
| Base Directory | `petroleu-next` |
| Build Pack | Dockerfile |
| Dockerfile | `Dockerfile` |
| Port | `3000` |
| Domain | `https://petroleu.com` (+ www if needed) |
| Persistent storage | `/app/storage` **only** |

**Do not** mount `/app` or `/app/.next` — that removes `/_next/static/*` CSS/JS and the site renders as plain HTML.

**Build-time args (optional):**

```text
NEXT_PUBLIC_SITE_URL=https://petroleu.com
NEXT_PUBLIC_PMS_APP_URL=https://app.petroleu.com
```

**Runtime env:** see `petroleu-next/README.md` (`CMS_AUTH_SECRET`, `CMS_COOKIE_SECURE`, etc.).

Compose equivalent: repo-root `docker-compose.yml` (`context: ./petroleu-next`).

---

## Legacy (do not use for petroleu.com)

| Setting | Value |
|---------|--------|
| Base Directory | `/` (repository root) |
| Dockerfile | `Dockerfile` |
| Port | `80` |
| Notes | Old Vite SPA + separate Laravel CMS — superseded by `petroleu-next` |

### Persistent storage (CMS media)

| Coolify volume | Container path |
|----------------|----------------|
| CMS uploads | `/var/www/html/storage/app/public` |

Media URLs use `{APP_URL}/storage/...`.

---

## MySQL / DB_HOST

Use the Coolify database resource **internal hostname** (service/container name), not `127.0.0.1` and not your public website/CMS domains.

---

## One-time manual commands (first deploy only)

```bash
php artisan migrate --force
# optional: php artisan db:seed --force
php artisan cms:create-admin
```

Entrypoint does **not** run seed / create-admin / key:generate.

---

## Local development

- Frontend: `npm run dev` — Vite proxies `/api` → `http://127.0.0.1:8001`
- Backend: `cd backend && php artisan serve --port=8001`
- Local `.env`: `VITE_CMS_API_BASE_URL=/api/cms`
