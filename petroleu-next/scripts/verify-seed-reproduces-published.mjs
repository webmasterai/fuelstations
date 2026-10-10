/**
 * Verify a fresh isolated data dir seeded from storage-seed reproduces
 * intended published website content (layout, stats, pricing, media).
 *
 * Run:
 *   node scripts/verify-seed-reproduces-published.mjs
 */
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  rmSync,
  cpSync,
  readdirSync,
} from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { spawnSync } from 'child_process'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const seedDir = path.join(root, 'storage-seed')
const tmpRoot = path.join(root, 'storage', '_seed-verify')
const tmpData = path.join(tmpRoot, 'data')

function load(file) {
  return JSON.parse(readFileSync(path.join(tmpData, file), 'utf8'))
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

function main() {
  if (existsSync(tmpRoot)) rmSync(tmpRoot, { recursive: true, force: true })
  mkdirSync(tmpData, { recursive: true })

  for (const file of readdirSync(seedDir)) {
    if (!file.endsWith('.json')) continue
    cpSync(path.join(seedDir, file), path.join(tmpData, file))
  }

  // Also run upsert against empty-ish target clone of seed itself (identity)
  // and validate expected published surfaces.
  const sections = load('sections.json')
  const pages = load('pages.json')
  const nav = load('navigation.json')
  const seo = load('seo.json')
  const media = load('media.json')
  const settings = load('settings.json')
  const users = load('users.json')
  const inquiries = load('inquiries.json')

  assert(Array.isArray(users) && users.length === 0, 'users.json must be empty in seed')
  assert(Array.isArray(inquiries) && inquiries.length === 0, 'inquiries.json must be empty')

  const layoutHeader = sections.filter(
    (r) =>
      r.page_slug === 'layout' &&
      r.section_key === 'header' &&
      r.status === 'published',
  )
  const layoutFooter = sections.filter(
    (r) =>
      r.page_slug === 'layout' &&
      r.section_key === 'footer' &&
      r.status === 'published',
  )
  assert(layoutHeader.length >= 1, 'missing published layout header rows')
  assert(layoutFooter.length >= 1, 'missing published layout footer rows')
  const pkHeader = layoutHeader.find((r) => r.market_code === 'pk' && r.locale_code === 'en-PK')
  assert(pkHeader, 'missing pk/en-PK layout header')
  const hd = pkHeader.data && typeof pkHeader.data === 'object' ? pkHeader.data : {}
  assert(hd.top_bar_enabled !== false && pkHeader.top_bar_enabled !== false, 'pk header top bar disabled')
  assert(hd.phone || pkHeader.phone, 'pk header missing phone')
  assert(hd.top_bar_left_text || pkHeader.top_bar_left_text, 'pk header missing top bar text')

  const pkHeroes = sections.filter(
    (r) =>
      r.market_code === 'pk' &&
      r.locale_code === 'en-PK' &&
      r.page_slug === 'home' &&
      r.section_key === 'hero' &&
      r.status === 'published',
  )
  assert(pkHeroes.length === 1, `expected 1 pk hero, got ${pkHeroes.length}`)
  const heroImg = pkHeroes[0].image_url || pkHeroes[0].dashboard_image_url || ''
  assert(
    heroImg.includes('pms-lighter-dashboard') || heroImg.startsWith('/media/'),
    `unexpected hero image: ${heroImg}`,
  )

  const pkStats = sections
    .filter(
      (r) =>
        r.market_code === 'pk' &&
        r.locale_code === 'en-PK' &&
        r.page_slug === 'home' &&
        r.section_key === 'stat' &&
        r.status === 'published',
    )
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  assert(pkStats.length === 4, `expected 4 pk stats, got ${pkStats.length}`)
  assert(String(pkStats[0].title).includes('500'), `stat0 ${pkStats[0].title}`)
  assert(String(pkStats[1].title).includes('99.9'), `stat1 ${pkStats[1].title}`)
  assert(String(pkStats[2].title).includes('10M'), `stat2 ${pkStats[2].title}`)
  assert(String(pkStats[3].title).includes('24/7'), `stat3 ${pkStats[3].title}`)

  const pricing = sections.filter(
    (r) =>
      r.market_code === 'pk' &&
      r.locale_code === 'en-PK' &&
      r.section_key === 'heading:pricing' &&
      r.status === 'published',
  )
  assert(pricing.length >= 1, 'missing pricing heading')

  const faqs = sections.filter(
    (r) =>
      r.market_code === 'pk' &&
      r.locale_code === 'en-PK' &&
      r.section_key === 'faq' &&
      r.status === 'published',
  )
  assert(faqs.length >= 1, 'missing pk faqs')

  const features = sections.filter(
    (r) =>
      r.market_code === 'pk' &&
      r.locale_code === 'en-PK' &&
      r.page_slug === 'home' &&
      r.section_key === 'feature:card' &&
      r.status === 'published',
  )
  assert(features.length >= 6, 'missing feature cards')
  assert(
    features.every((f) => !String(f.image_url || '').startsWith('/uploads/')),
    'feature cards must not use private /uploads bindings in seed',
  )

  const mediaUrls = media.map((m) => String(m.url || ''))
  assert(
    mediaUrls.every((u) => !u.startsWith('/uploads/')),
    'seed media must not reference /uploads/',
  )
  assert(
    media.some((m) => String(m.url || '').includes('pms-lighter-dashboard')),
    'seed media missing hero dashboard asset metadata',
  )

  assert(pages.some((p) => p.slug === 'home' && p.market_code === 'pk'), 'missing home page')
  assert(nav.some((n) => n.location === 'header' && n.market_code === 'pk'), 'missing header nav')
  assert(seo.some((s) => s.path === '/' && s.market_code === 'pk'), 'missing home seo')
  assert(Array.isArray(settings) && settings.length > 0, 'settings empty')

  // Dry-run upsert against a copy of prod-like divergent fixture (optional identity check)
  const dry = spawnSync(
    process.execPath,
    [path.join(__dirname, 'sync-seed-content-upsert.mjs')],
    {
      env: {
        ...process.env,
        CMS_DATA_DIR: tmpData,
        CMS_SEED_DIR: seedDir,
        CMS_BACKUP_ROOT: path.join(tmpRoot, 'backups'),
        DRY_RUN: 'true',
      },
      encoding: 'utf8',
    },
  )
  assert(dry.status === 0, `dry-run upsert failed: ${dry.stderr || dry.stdout}`)

  const summary = {
    ok: true,
    layoutHeaders: layoutHeader.length,
    layoutFooters: layoutFooter.length,
    pkHeroes: pkHeroes.length,
    pkHeroImage: heroImg,
    pkStats: pkStats.map((s) => s.title),
    pricing: pricing[0]?.title,
    faqs: faqs.length,
    features: features.length,
    media: media.length,
    pages: pages.length,
    navigation: nav.length,
    seo: seo.length,
  }
  writeFileSync(path.join(tmpRoot, 'report.json'), JSON.stringify(summary, null, 2))
  console.log(JSON.stringify(summary, null, 2))
  console.log('VERIFY OK — isolated seed reproduces intended published content')
}

main()
