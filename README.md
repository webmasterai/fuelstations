# Petroleu Website & CMS

Production marketing website and integrated JSON-based CMS for [Petroleu](https://petroleu.com), built with Next.js (App Router, React 19, Tailwind CSS).

## Architecture

| Layer | Directory | Description |
|-------|-----------|-------------|
| Application & CMS | [`petroleu-next/`](petroleu-next/) | Next.js 15 site, App Router, `/admin` CMS, and JSON API routes (`/api/cms/...`) |
| Deployment | [`docker-compose.yml`](docker-compose.yml) | Docker Compose specification with hardened resource limits and non-root execution |
| Documentation | [`docs/`](docs/) | Deployment and configuration guides for Coolify |

---

## Local Development

```bash
cd petroleu-next
npm install
npm run dev
```

The site will be available at:
- Marketing Website: `http://localhost:3000`
- CMS Admin: `http://localhost:3000/admin/login`
- Health Endpoint: `http://localhost:3000/api/health`

---

## Production Deployment (Coolify / Docker)

The application is deployed as a single Docker container via Coolify:
- **Base Directory:** `petroleu-next`
- **Build Pack:** Dockerfile
- **Port:** `3000`
- **Persistent Volume:** `/app/storage`

See **[`docs/COOLIFY.md`](docs/COOLIFY.md)** for full environment variable requirements and deployment setup.

---

## Markets & Locales

- **Pakistan:** `market=pk`, `locale=en-PK` (English, PKR)
- **Afghanistan:** `market=af`, `locale=fa-AF` (Dari), `ps-AF` (Pashto), `en-AF` (English)
