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
| Persistent storage | `/app/storage` **only** |

> [!IMPORTANT]
> **Do not** mount `/app` or `/app/.next` — that removes `/_next/static/*` CSS/JS and causes unstyled HTML. Only `/app/storage` should be mounted.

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
CMS_COOKIE_SECURE=true
CMS_ADMIN_EMAIL=admin@petroleu.com
CMS_ADMIN_PASSWORD=<generate-strong-password>
```

Compose equivalent: repo-root `docker-compose.yml` (`context: ./petroleu-next`).

---

## Local Development

```bash
cd petroleu-next
npm install
npm run dev
```

App will run at `http://localhost:3000`.
