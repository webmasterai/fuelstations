/**
 * Export published CMS content from ignored runtime storage/data → storage-seed.
 *
 * Includes: pages, sections, navigation, seo, blog, settings, markets, locales,
 * public media metadata. Includes layout header/footer rows.
 *
 * Excludes: users, inquiries, drafts (non-published), /uploads-only private media,
 * password/secret-like settings keys, backups, .env.
 *
 * Run:
 *   node scripts/export-runtime-published-to-seed.mjs
 */
import {
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
  existsSync,
  copyFileSync,
} from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')

const dataDir = process.env.CMS_DATA_DIR || path.join(root, 'storage', 'data')
const seedDir = process.env.CMS_SEED_DIR || path.join(root, 'storage-seed')
const backupRoot =
  process.env.CMS_BACKUP_ROOT || path.join(root, 'storage', 'backups')

const SECRET_KEY_RE = /password|secret|token|hash|private_key|api_key|auth_secret/i
const PRIVATE_MEDIA_RE = /^\/uploads\//i

const CONTENT_FILES = [
  'pages.json',
  'sections.json',
  'navigation.json',
  'seo.json',
  'blog-posts.json',
  'blog-categories.json',
  'markets.json',
  'locales.json',
  'settings.json',
  'media.json',
]

function stamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return (
    d.getFullYear() +
    p(d.getMonth() + 1) +
    p(d.getDate()) +
    '-' +
    p(d.getHours()) +
    p(d.getMinutes()) +
    p(d.getSeconds())
  )
}

function loadJson(filePath, fallback = []) {
  if (!existsSync(filePath)) return fallback
  const raw = readFileSync(filePath, 'utf8')
  if (!raw.trim()) return fallback
  return JSON.parse(raw)
}

function atomicWrite(filePath, data) {
  mkdirSync(path.dirname(filePath), { recursive: true })
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`
  writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8')
  renameSync(tmp, filePath)
}

function isPublished(row) {
  if (!row || typeof row !== 'object') return false
  if (row.status == null || String(row.status).trim() === '') return true
  return String(row.status).toLowerCase() === 'published'
}

function isPublicMedia(row) {
  const url = String(row?.url || row?.source_public_path || '')
  if (!url) return false
  if (PRIVATE_MEDIA_RE.test(url)) return false
  if (url.startsWith('/media/') || url.startsWith('/images/') || url.startsWith('/videos/')) {
    return true
  }
  if (url.startsWith('/logos/') || url.startsWith('/blog/') || url.startsWith('/resources/')) {
    return true
  }
  if (/^https?:\/\//i.test(url)) return true
  return false
}

function stripPrivateFields(row) {
  if (!row || typeof row !== 'object') return row
  const out = { ...row }
  for (const k of Object.keys(out)) {
    if (SECRET_KEY_RE.test(k)) delete out[k]
  }
  return out
}

function collectUsedMediaIds(sections, blogs) {
  const ids = new Set()
  for (const rows of [sections, blogs]) {
    for (const r of rows) {
      if (r.image_media_id != null) ids.add(Number(r.image_media_id))
      if (r.featured_media_id != null) ids.add(Number(r.featured_media_id))
      const d = r.data && typeof r.data === 'object' ? r.data : null
      if (d?.image_media_id != null) ids.add(Number(d.image_media_id))
    }
  }
  return ids
}

function backupSeed() {
  const dest = path.join(backupRoot, `seed-before-export-${stamp()}`)
  mkdirSync(dest, { recursive: true })
  for (const file of CONTENT_FILES.concat(['users.json', 'inquiries.json'])) {
    const src = path.join(seedDir, file)
    if (existsSync(src)) copyFileSync(src, path.join(dest, file))
  }
  console.log('Seed backup:', dest)
  return dest
}

function main() {
  console.log('=== Export runtime published → storage-seed ===')
  console.log('data:', dataDir)
  console.log('seed:', seedDir)

  if (!existsSync(dataDir)) throw new Error(`Runtime data missing: ${dataDir}`)
  mkdirSync(seedDir, { recursive: true })
  backupSeed()

  const runtimeSections = loadJson(path.join(dataDir, 'sections.json'), [])
  const runtimePages = loadJson(path.join(dataDir, 'pages.json'), [])
  const runtimeNav = loadJson(path.join(dataDir, 'navigation.json'), [])
  const runtimeSeo = loadJson(path.join(dataDir, 'seo.json'), [])
  const runtimeBlogs = loadJson(path.join(dataDir, 'blog-posts.json'), [])
  const runtimeBlogCats = loadJson(path.join(dataDir, 'blog-categories.json'), [])
  const runtimeSettings = loadJson(path.join(dataDir, 'settings.json'), [])
  const runtimeMarkets = loadJson(path.join(dataDir, 'markets.json'), [])
  const runtimeLocales = loadJson(path.join(dataDir, 'locales.json'), [])
  const runtimeMedia = loadJson(path.join(dataDir, 'media.json'), [])

  const sections = runtimeSections.filter(isPublished).map(stripPrivateFields)
  const pages = runtimePages.filter(isPublished).map(stripPrivateFields)
  const navigation = runtimeNav.filter(isPublished).map(stripPrivateFields)
  const seo = runtimeSeo.filter(isPublished).map(stripPrivateFields)
  const blogPosts = runtimeBlogs.filter(isPublished).map(stripPrivateFields)
  const blogCategories = (Array.isArray(runtimeBlogCats) ? runtimeBlogCats : [])
    .filter((r) => isPublished(r) || r.status == null)
    .map(stripPrivateFields)

  const settings = (Array.isArray(runtimeSettings) ? runtimeSettings : [])
    .filter((r) => !SECRET_KEY_RE.test(String(r.key || '')))
    .map(stripPrivateFields)

  const usedMediaIds = collectUsedMediaIds(sections, blogPosts)
  const media = []
  const seenMedia = new Set()
  for (const row of runtimeMedia) {
    const id = Number(row.id)
    const keep = isPublicMedia(row) || usedMediaIds.has(id)
    if (!keep) continue
    // Never ship private upload binaries in seed metadata unless remapped to public path
    if (PRIVATE_MEDIA_RE.test(String(row.url || '')) && !row.source_public_path) {
      if (!usedMediaIds.has(id)) continue
      // Drop private-only unused; if used without public path, skip and clear refs later
      continue
    }
    const cleaned = stripPrivateFields({ ...row })
    if (cleaned.source_public_path && PRIVATE_MEDIA_RE.test(String(cleaned.url || ''))) {
      cleaned.url = cleaned.source_public_path
      cleaned.path = null
    }
    if (PRIVATE_MEDIA_RE.test(String(cleaned.url || ''))) continue
    const key = String(cleaned.url || cleaned.filename || cleaned.id)
    if (seenMedia.has(key)) continue
    seenMedia.add(key)
    media.push(cleaned)
  }

  // Drop media ids that were not exported
  const exportedMediaIds = new Set(media.map((m) => Number(m.id)))
  for (const row of sections) {
    if (row.image_media_id != null && !exportedMediaIds.has(Number(row.image_media_id))) {
      row.image_media_id = null
    }
  }
  for (const row of blogPosts) {
    if (row.image_media_id != null && !exportedMediaIds.has(Number(row.image_media_id))) {
      row.image_media_id = null
    }
    if (row.featured_media_id != null && !exportedMediaIds.has(Number(row.featured_media_id))) {
      row.featured_media_id = null
    }
  }

  const layout = sections.filter((r) => r.page_slug === 'layout')
  const stats = sections.filter(
    (r) => r.page_slug === 'home' && r.section_key === 'stat' && r.market_code === 'pk',
  )
  const heroes = sections.filter(
    (r) => r.page_slug === 'home' && r.section_key === 'hero' && r.market_code === 'pk',
  )

  const out = {
    'pages.json': pages,
    'sections.json': sections,
    'navigation.json': navigation,
    'seo.json': seo,
    'blog-posts.json': blogPosts,
    'blog-categories.json': blogCategories,
    'markets.json': runtimeMarkets,
    'locales.json': runtimeLocales,
    'settings.json': settings,
    'media.json': media,
    'users.json': [],
    'inquiries.json': [],
  }

  for (const [file, data] of Object.entries(out)) {
    atomicWrite(path.join(seedDir, file), data)
  }

  // Scan for private leakage
  const seedText = JSON.stringify(out)
  const leaks = []
  if (/password|bcrypt|\$2[aby]\$/i.test(seedText)) leaks.push('password/hash')
  if (/CMS_AUTH|AUTH_SECRET|BEGIN (RSA )?PRIVATE/i.test(seedText)) leaks.push('secret')
  if (/"\/uploads\//.test(seedText)) leaks.push('/uploads url')
  if (leaks.length) {
    throw new Error(`Refusing to finalize seed — private data detected: ${leaks.join(', ')}`)
  }

  console.log(
    JSON.stringify(
      {
        pages: pages.length,
        sections: sections.length,
        layoutRows: layout.length,
        pkHeroes: heroes.length,
        pkStats: stats.length,
        navigation: navigation.length,
        seo: seo.length,
        blogPosts: blogPosts.length,
        settings: settings.length,
        media: media.length,
        users: 0,
        inquiries: 0,
        layoutKeys: layout.map((r) => `${r.market_code}|${r.locale_code}|${r.section_key}`),
        pkHeroImage: heroes[0]?.image_url || heroes[0]?.dashboard_image_url || null,
        pkStatTitles: stats
          .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
          .map((s) => s.title || s.description),
      },
      null,
      2,
    ),
  )
  console.log('Export complete.')
}

main()
