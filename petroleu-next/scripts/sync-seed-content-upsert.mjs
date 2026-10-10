/**
 * Targeted seed → runtime content upsert (production-safe).
 *
 * - Automatic backup of target JSON before writes
 * - Updates existing records AND inserts missing ones
 * - Matches by stable content keys + market/locale (NOT numeric ids)
 * - Remaps media relationships (image_media_id) via url/filename
 * - Explicit handling: duplicate home heroes; conflicting PK home stats
 * - Never touches: users.json, inquiries.json, uploads/, sessions, .env
 * - Does not blanket-reseed or delete unrelated live content files
 *
 * Env:
 *   CMS_DATA_DIR     target (default ./storage/data or /app/storage/data)
 *   CMS_SEED_DIR     source (default ./storage-seed)
 *   CMS_BACKUP_ROOT  backup root (default <parent of data>/backups)
 *   DRY_RUN=true     report only
 *   CMS_SYNC_APPLY=true  required (with DRY_RUN!=true) to write
 *
 * Run:
 *   DRY_RUN=true node scripts/sync-seed-content-upsert.mjs
 *   CMS_SYNC_APPLY=true node scripts/sync-seed-content-upsert.mjs
 */
import {
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
  existsSync,
  readdirSync,
  copyFileSync,
} from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')

const dataDir = process.env.CMS_DATA_DIR || path.join(root, 'storage', 'data')
const seedDir = process.env.CMS_SEED_DIR || path.join(root, 'storage-seed')
const backupRoot =
  process.env.CMS_BACKUP_ROOT || path.join(path.dirname(dataDir), 'backups')
const dryRun = String(process.env.DRY_RUN || '').toLowerCase() === 'true'
const apply = String(process.env.CMS_SYNC_APPLY || '').toLowerCase() === 'true'
// Safer default: require explicit CMS_SYNC_APPLY=true; DRY_RUN never writes
const willWrite = !dryRun && apply

const SKIP_FILES = new Set(['users.json', 'inquiries.json'])

const PK_STATS_CANONICAL = [
  { title: '500+', description: 'Stations Active', value: '500+', label: 'Stations Active' },
  { title: '99.9%', description: 'Uptime', value: '99.9%', label: 'Uptime' },
  { title: '10M+', description: 'Transactions Logged', value: '10M+', label: 'Transactions Logged' },
  { title: '24/7', description: 'Support', value: '24/7', label: 'Support' },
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

function maxId(rows) {
  let m = 0
  for (const r of rows) {
    const n = Number(r?.id)
    if (Number.isFinite(n) && n > m) m = n
  }
  return m
}

function norm(s) {
  return String(s ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

function pageKey(r) {
  return [r.market_code, r.locale_code, r.slug].join('|')
}

function seoKey(r) {
  return [r.market_code, r.locale_code, r.path || r.page_slug || r.slug || ''].join('|')
}

function blogPostKey(r) {
  return [r.market_code || 'pk', r.locale_code || 'en-PK', r.slug].join('|')
}

function blogCatKey(r) {
  return [r.market_code || 'pk', r.locale_code || 'en-PK', r.slug || r.name || ''].join('|')
}

function navKey(r) {
  return [
    r.market_code,
    r.locale_code,
    r.location || r.menu_key || r.placement || 'header',
    String(r.sort_order ?? 0),
    norm(r.label || r.title || ''),
    String(r.href || r.url || r.path || ''),
  ].join('|')
}

function settingsKey(r) {
  return [r.market_code || '', r.locale_code || '', r.key || ''].join('|')
}

function marketKey(r) {
  return String(r.code || r.market_code || '')
}

function localeKey(r) {
  return String(r.code || r.locale_code || '')
}

function mediaStableKey(r) {
  return String(r.url || r.source_public_path || r.path || r.filename || '').trim()
}

/** Stable section identity — no numeric id. */
function sectionMatchKey(r) {
  const page = r.page_slug
  const key = r.section_key
  const market = r.market_code
  const locale = r.locale_code
  // Singletons
  if (page === 'layout' && (key === 'header' || key === 'footer' || key === 'top_bar')) {
    return [market, locale, page, key].join('|')
  }
  if (page === 'home' && key === 'hero') {
    return [market, locale, page, key].join('|')
  }
  if (page === 'home' && key === 'stat') {
    return [market, locale, page, key, String(r.sort_order ?? 0)].join('|')
  }
  if (page === 'home' && String(key).startsWith('heading:')) {
    return [market, locale, page, key].join('|')
  }
  return [
    market,
    locale,
    page,
    key,
    String(r.sort_order ?? 0),
    norm(r.title || r.heading || ''),
  ].join('|')
}

function backupDataDir() {
  const name = `data-before-upsert-sync-${stamp()}`
  const dest = path.join(backupRoot, name)
  mkdirSync(backupRoot, { recursive: true })
  if (!willWrite) {
    console.log('[dry-run] would backup', dataDir, '→', dest)
    return dest
  }
  mkdirSync(dest, { recursive: true })
  for (const file of readdirSync(dataDir)) {
    if (!file.endsWith('.json')) continue
    copyFileSync(path.join(dataDir, file), path.join(dest, file))
  }
  console.log('Backup OK:', dest)
  return dest
}

function cloneWithoutId(row) {
  const { id: _id, ...rest } = row
  return { ...rest }
}

function upsertByKey(targetRows, seedRows, keyFn, { label }) {
  const index = new Map()
  for (let i = 0; i < targetRows.length; i++) {
    const k = keyFn(targetRows[i])
    if (!k) continue
    if (!index.has(k)) index.set(k, i)
  }

  let updated = 0
  let inserted = 0
  let next = maxId(targetRows)
  const out = targetRows.map((r) => ({ ...r }))
  const samples = { updated: [], inserted: [] }

  for (const src of seedRows) {
    const k = keyFn(src)
    if (!k) continue
    if (index.has(k)) {
      const i = index.get(k)
      const prev = out[i]
      const merged = { ...prev, ...cloneWithoutId(src), id: prev.id }
      out[i] = merged
      updated++
      if (samples.updated.length < 8) samples.updated.push(k)
    } else {
      const row = { ...cloneWithoutId(src), id: ++next }
      out.push(row)
      index.set(k, out.length - 1)
      inserted++
      if (samples.inserted.length < 8) samples.inserted.push(k)
    }
  }

  return { rows: out, updated, inserted, label, samples }
}

function buildMediaIdMap(seedMedia, targetMedia) {
  const byStable = new Map()
  for (const m of targetMedia) {
    const k = mediaStableKey(m)
    if (k) byStable.set(k, Number(m.id))
  }
  const map = new Map()
  for (const sm of seedMedia) {
    const k = mediaStableKey(sm)
    if (!k) continue
    const tid = byStable.get(k)
    if (tid != null) map.set(Number(sm.id), tid)
  }
  return map
}

function remapMediaIds(rows, idMap) {
  return rows.map((r) => {
    const out = { ...r }
    if (out.image_media_id != null && idMap.has(Number(out.image_media_id))) {
      out.image_media_id = idMap.get(Number(out.image_media_id))
    }
    if (out.featured_media_id != null && idMap.has(Number(out.featured_media_id))) {
      out.featured_media_id = idMap.get(Number(out.featured_media_id))
    }
    if (out.data && typeof out.data === 'object' && !Array.isArray(out.data)) {
      const d = { ...out.data }
      if (d.image_media_id != null && idMap.has(Number(d.image_media_id))) {
        d.image_media_id = idMap.get(Number(d.image_media_id))
      }
      out.data = d
    }
    return out
  })
}

/** Keep one published hero per market|locale; disable extras. Prefer seed-matched content. */
function dedupeHeroes(sections, seedHeroKeys) {
  const groups = new Map()
  for (let i = 0; i < sections.length; i++) {
    const r = sections[i]
    if (r.page_slug !== 'home' || r.section_key !== 'hero') continue
    const g = `${r.market_code}|${r.locale_code}`
    if (!groups.has(g)) groups.set(g, [])
    groups.get(g).push(i)
  }
  let disabled = 0
  for (const [, idxs] of groups) {
    if (idxs.length <= 1) continue
    // Prefer row whose match key is in seed, else lowest sort_order then lowest id
    idxs.sort((a, b) => {
      const ra = sections[a]
      const rb = sections[b]
      const ka = sectionMatchKey(ra)
      const kb = sectionMatchKey(rb)
      const sa = seedHeroKeys.has(ka) ? 0 : 1
      const sb = seedHeroKeys.has(kb) ? 0 : 1
      if (sa !== sb) return sa - sb
      return (ra.sort_order ?? 0) - (rb.sort_order ?? 0) || Number(ra.id) - Number(rb.id)
    })
    for (let j = 1; j < idxs.length; j++) {
      const row = sections[idxs[j]]
      sections[idxs[j]] = {
        ...row,
        status: 'draft',
        is_enabled: false,
        updated_at: new Date().toISOString(),
      }
      disabled++
    }
  }
  return disabled
}

/** Force PK home stats to canonical 4; disable extras in that scope only. */
function normalizePkStats(sections) {
  const idxs = []
  for (let i = 0; i < sections.length; i++) {
    const r = sections[i]
    if (
      r.market_code === 'pk' &&
      r.locale_code === 'en-PK' &&
      r.page_slug === 'home' &&
      r.section_key === 'stat'
    ) {
      idxs.push(i)
    }
  }
  idxs.sort(
    (a, b) =>
      (sections[a].sort_order ?? 0) - (sections[b].sort_order ?? 0) ||
      Number(sections[a].id) - Number(sections[b].id),
  )

  let next = maxId(sections)
  let updated = 0
  let inserted = 0
  let disabled = 0

  for (let i = 0; i < PK_STATS_CANONICAL.length; i++) {
    const c = PK_STATS_CANONICAL[i]
    const patch = {
      market_code: 'pk',
      locale_code: 'en-PK',
      page_slug: 'home',
      section_key: 'stat',
      sort_order: i,
      title: c.title,
      heading: c.title,
      description: c.description,
      value: c.value,
      label: c.label,
      status: 'published',
      is_enabled: true,
      data: {
        ...(typeof sections[idxs[i]]?.data === 'object' ? sections[idxs[i]].data : {}),
        value: c.value,
        label: c.label,
      },
    }
    if (i < idxs.length) {
      const prev = sections[idxs[i]]
      sections[idxs[i]] = { ...prev, ...patch, id: prev.id }
      updated++
    } else {
      sections.push({ ...patch, id: ++next })
      inserted++
    }
  }
  for (let i = PK_STATS_CANONICAL.length; i < idxs.length; i++) {
    const prev = sections[idxs[i]]
    sections[idxs[i]] = {
      ...prev,
      status: 'draft',
      is_enabled: false,
      updated_at: new Date().toISOString(),
    }
    disabled++
  }
  return { updated, inserted, disabled }
}

function main() {
  console.log('=== CMS seed content UPSERT sync ===')
  console.log({ seedDir, dataDir, dryRun, apply, willWrite })

  if (!existsSync(seedDir)) throw new Error(`Seed missing: ${seedDir}`)
  if (!existsSync(dataDir)) throw new Error(`Data missing: ${dataDir}`)
  if (!dryRun && !apply) {
    throw new Error('Refusing to write: set DRY_RUN=true or CMS_SYNC_APPLY=true')
  }

  const backupPath = backupDataDir()
  const report = { backupPath, files: {}, heroesDisabled: 0, pkStats: null }

  // Media first (for id remap)
  const seedMedia = loadJson(path.join(seedDir, 'media.json'), [])
  let targetMedia = loadJson(path.join(dataDir, 'media.json'), [])
  const mediaUpsert = upsertByKey(targetMedia, seedMedia, mediaStableKey, { label: 'media' })
  targetMedia = mediaUpsert.rows
  report.files['media.json'] = {
    updated: mediaUpsert.updated,
    inserted: mediaUpsert.inserted,
    samples: mediaUpsert.samples,
  }
  const mediaIdMap = buildMediaIdMap(seedMedia, targetMedia)

  const simple = [
    ['pages.json', pageKey],
    ['navigation.json', navKey],
    ['seo.json', seoKey],
    ['blog-posts.json', blogPostKey],
    ['blog-categories.json', blogCatKey],
    ['markets.json', marketKey],
    ['locales.json', localeKey],
    ['settings.json', settingsKey],
  ]

  const writes = { 'media.json': targetMedia }

  for (const [file, keyFn] of simple) {
    if (SKIP_FILES.has(file)) continue
    const seedRows = loadJson(path.join(seedDir, file), [])
    const targetRows = loadJson(path.join(dataDir, file), [])
    if (!Array.isArray(seedRows) || !Array.isArray(targetRows)) {
      report.files[file] = { skipped: true, reason: 'non-array' }
      continue
    }
    let seed = seedRows
    if (file === 'blog-posts.json' || file === 'pages.json') {
      seed = remapMediaIds(seedRows, mediaIdMap)
    }
    const res = upsertByKey(targetRows, seed, keyFn, { label: file })
    writes[file] = res.rows
    report.files[file] = {
      updated: res.updated,
      inserted: res.inserted,
      samples: res.samples,
    }
  }

  // Sections with hero/stats special handling
  const seedSections = remapMediaIds(loadJson(path.join(seedDir, 'sections.json'), []), mediaIdMap)
  let targetSections = loadJson(path.join(dataDir, 'sections.json'), [])
  const sectionUpsert = upsertByKey(targetSections, seedSections, sectionMatchKey, {
    label: 'sections',
  })
  targetSections = sectionUpsert.rows

  const seedHeroKeys = new Set(
    seedSections
      .filter((r) => r.page_slug === 'home' && r.section_key === 'hero')
      .map((r) => sectionMatchKey(r)),
  )
  report.heroesDisabled = dedupeHeroes(targetSections, seedHeroKeys)
  report.pkStats = normalizePkStats(targetSections)
  report.files['sections.json'] = {
    updated: sectionUpsert.updated,
    inserted: sectionUpsert.inserted,
    samples: sectionUpsert.samples,
    heroesDisabled: report.heroesDisabled,
    pkStats: report.pkStats,
  }
  writes['sections.json'] = targetSections

  // Keep empty protected files untouched — never write users/inquiries from seed
  for (const file of SKIP_FILES) {
    report.files[file] = { skipped: true, reason: 'protected' }
  }

  if (willWrite) {
    for (const [file, rows] of Object.entries(writes)) {
      atomicWrite(path.join(dataDir, file), rows)
    }
    console.log('Wrote upserted content to', dataDir)
  } else {
    console.log('[dry-run] no files written')
  }

  console.log(JSON.stringify(report, null, 2))
}

main()
