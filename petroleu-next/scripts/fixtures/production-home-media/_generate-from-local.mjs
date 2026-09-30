/**
 * One-shot generator: builds version-controlled fixtures for production migration.
 * Run locally when refreshing fixtures; output is committed to git.
 *
 *   node scripts/fixtures/production-home-media/_generate-from-local.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const outDir = path.join(root, 'scripts', 'fixtures', 'production-home-media')
fs.mkdirSync(outDir, { recursive: true })

const sections = JSON.parse(fs.readFileSync(path.join(root, 'storage', 'data', 'sections.json'), 'utf8'))
const media = JSON.parse(fs.readFileSync(path.join(root, 'storage', 'data', 'media.json'), 'utf8'))

const pk = (pred) =>
  sections.filter((r) => r.market_code === 'pk' && r.locale_code === 'en-PK' && pred(r))

const faqs = pk((r) => r.page_slug === 'faq' && r.section_key === 'faq' && r.status === 'published')
  .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
  .map((r) => ({
    title: r.title,
    description: r.description || r.content || r.data?.answer || '',
    category: r.data?.category || r.data?.category_id || 'general',
    category_label: r.data?.category_label || 'General',
    sort_order: r.sort_order || 0,
    status: 'published',
    is_enabled: true,
  }))

const features = pk((r) => r.page_slug === 'home' && r.section_key === 'feature:card')
  .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
  .map((r) => ({
    match_title: r.title,
    sort_order: r.sort_order,
    image_url: r.image_url || r.data?.image_url,
  }))

const hero = pk((r) => r.page_slug === 'home' && r.section_key === 'hero')[0]
const logo = pk((r) => r.page_slug === 'home' && r.section_key === 'logo')[0]
const mobile = pk((r) => r.page_slug === 'home' && r.section_key === 'heading:mobile')[0]

const bindings = {
  market_code: 'pk',
  locale_code: 'en-PK',
  hero: {
    page_slug: 'home',
    section_key: 'hero',
    image_url: hero.image_url || hero.data?.image_url || hero.data?.dashboard_image_url,
    dashboard_image_url: hero.data?.dashboard_image_url || hero.image_url,
  },
  logo: {
    page_slug: 'home',
    section_key: 'logo',
    image_url: logo.image_url || logo.data?.image_url,
  },
  mobile: {
    page_slug: 'home',
    section_key: 'heading:mobile',
    image_url: mobile.image_url || mobile.data?.image_url,
    image_alt: mobile.image_alt || 'Petroleu mobile app dashboard mockup',
  },
  features,
}

const urls = new Set([
  ...features.map((f) => f.image_url),
  bindings.mobile.image_url,
  '/images/blog/petroleu-dashboard-overview.jpg',
  '/images/blog/petroleu-sales-summary.jpg',
  '/images/blog/petroleu-cash-receivables.jpg',
  '/images/blog/petroleu-stock-summary.jpg',
  '/images/blog/petroleu-tank-stock-levels.jpg',
  '/images/blog/petroleu-daily-performance.jpg',
])

const mediaManifest = []
for (const url of urls) {
  if (!url || String(url).startsWith('http')) continue
  const existing = media.find((m) => m.url === url)
  const filename = path.basename(url)
  const abs = path.join(root, 'public', url.replace(/^\//, ''))
  mediaManifest.push({
    url,
    filename,
    path: filename,
    mime_type: filename.endsWith('.svg')
      ? 'image/svg+xml'
      : filename.endsWith('.png')
        ? 'image/png'
        : 'image/jpeg',
    size: fs.existsSync(abs) ? fs.statSync(abs).size : existing?.size || null,
    alt_text: existing?.alt_text || filename.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '),
    title: existing?.title || filename.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '),
    market_code: 'pk',
    source_key: `public:${url}`,
    source_public_path: url.replace(/^\//, ''),
  })
}

fs.writeFileSync(path.join(outDir, 'faq-pk-en-PK.json'), JSON.stringify(faqs, null, 2) + '\n')
fs.writeFileSync(path.join(outDir, 'section-image-bindings.json'), JSON.stringify(bindings, null, 2) + '\n')
fs.writeFileSync(path.join(outDir, 'media-manifest.json'), JSON.stringify(mediaManifest, null, 2) + '\n')

console.log({
  faqs: faqs.length,
  features: features.length,
  media: mediaManifest.length,
  outDir,
})
