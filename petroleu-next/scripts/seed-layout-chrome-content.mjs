/**
 * Seed / refresh Header + Footer (+ Top Bar) CMS content for every market/locale.
 * Also registers clean /media/petroleu-logo.png in Media Library.
 *
 * Additive merge: fills empty fields from locale defaults; does not wipe custom non-empty values
 * except known wrong AF "Made with care in Pakistan" credits and stale /petroleu-logo.png paths.
 *
 *   node scripts/seed-layout-chrome-content.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = path.join(root, 'storage', 'data')
const sectionsPath = path.join(dataDir, 'sections.json')
const mediaPath = path.join(dataDir, 'media.json')

const defaultsUrl = pathToFileURL(
  path.join(root, 'src', 'lib', 'cms', 'layoutChromeDefaults.js'),
).href
const {
  LAYOUT_LOGO_URL,
  LAYOUT_LOGO_ALT,
  SUPPORTED_LAYOUT_LOCALES,
  defaultHeaderData,
  defaultFooterData,
  defaultFooterDescription,
  defaultHeaderTitle,
  defaultFooterTitle,
  mergeLayoutData,
} = await import(defaultsUrl)

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'))
}

function writeJson(p, data) {
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n', 'utf8')
}

const sections = readJson(sectionsPath)
const media = readJson(mediaPath)

const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const backupDir = path.join(root, 'storage', 'backups', `layout-chrome-seed-${stamp}`)
fs.mkdirSync(backupDir, { recursive: true })
fs.copyFileSync(sectionsPath, path.join(backupDir, 'sections.json'))
fs.copyFileSync(mediaPath, path.join(backupDir, 'media.json'))

// Ensure logo file exists under public/media
const publicLogo = path.join(root, 'public', 'media', 'petroleu-logo.png')
const sourceLogo = path.join(root, 'public', 'petroleu-logo.png')
if (!fs.existsSync(publicLogo) && fs.existsSync(sourceLogo)) {
  fs.mkdirSync(path.dirname(publicLogo), { recursive: true })
  fs.copyFileSync(sourceLogo, publicLogo)
}

let nextMediaId = media.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1
let logoMedia =
  media.find((m) => m.url === LAYOUT_LOGO_URL) ||
  media.find((m) => m.source_public_path === LAYOUT_LOGO_URL) ||
  media.find((m) => m.url === '/petroleu-logo.png' || m.filename === 'petroleu-logo.png')

if (logoMedia) {
  logoMedia.url = LAYOUT_LOGO_URL
  logoMedia.filename = 'petroleu-logo.png'
  logoMedia.title = logoMedia.title || 'petroleu-logo.png'
  logoMedia.alt_text = logoMedia.alt_text || LAYOUT_LOGO_ALT
  logoMedia.source_public_path = LAYOUT_LOGO_URL
  logoMedia.usage = Array.isArray(logoMedia.usage) ? logoMedia.usage : []
  if (!logoMedia.usage.includes('Layout → Header/Footer logo')) {
    logoMedia.usage.push('Layout → Header/Footer logo')
  }
  logoMedia.usage_count = logoMedia.usage.length
} else {
  logoMedia = {
    id: nextMediaId++,
    url: LAYOUT_LOGO_URL,
    path: null,
    filename: 'petroleu-logo.png',
    mime_type: 'image/png',
    size: fs.existsSync(publicLogo) ? fs.statSync(publicLogo).size : 0,
    alt_text: LAYOUT_LOGO_ALT,
    caption: '',
    title: 'petroleu-logo.png',
    poster_url: null,
    market_code: 'pk',
    source_public_path: LAYOUT_LOGO_URL,
    created_at: new Date().toISOString(),
    usage: ['Layout → Header/Footer logo'],
    usage_count: 1,
  }
  media.push(logoMedia)
}

// Clean known external blob media rows when local readable assets exist
  const blobCleanups = [
  {
    match: /PetroleuDashboard-45o0LNfASWEDxtDgDI6KSRExrYyMNC\.png/i,
    localUrl: '/media/dashboard-image.png',
    localSource: path.join(root, 'public', 'images', 'blog', 'petroleu-dashboard-overview.jpg'),
    filename: 'dashboard-image.png',
    note: 'Hero/dashboard blob → local dashboard image',
  },
  {
    match: /Screenshot%202026-04-25|Screenshot 2026-04-25/i,
    localUrl: '/media/trusted-logos-strip.png',
    localSource: path.join(root, 'public', 'media', 'trusted-logos-strip.png'),
    filename: 'trusted-logos-strip.png',
    note: 'Trusted logos strip blob → local trusted-logos-strip.png (NOT mobile mockup)',
  },
]

const publicMediaDir = path.join(root, 'public', 'media')
fs.mkdirSync(publicMediaDir, { recursive: true })

let mediaCleaned = 0
for (const rule of blobCleanups) {
  const row = media.find((m) => typeof m.url === 'string' && rule.match.test(m.url))
  if (!row) continue
  if (rule.localUrl === '/media/dashboard-image.png') {
    // Prefer a readable PNG/JPG already in public; copy overview jpg as dashboard-image if needed
    const dest = path.join(root, 'public', 'media', 'dashboard-image.png')
    const jpg = path.join(root, 'public', 'images', 'blog', 'petroleu-dashboard-overview.jpg')
    const destJpg = path.join(root, 'public', 'media', 'dashboard-image.jpg')
    if (!fs.existsSync(dest) && !fs.existsSync(destJpg) && fs.existsSync(jpg)) {
      fs.copyFileSync(jpg, destJpg)
      row.url = '/media/dashboard-image.jpg'
      row.filename = 'dashboard-image.jpg'
      row.source_public_path = '/media/dashboard-image.jpg'
    } else if (fs.existsSync(dest)) {
      row.url = '/media/dashboard-image.png'
      row.filename = 'dashboard-image.png'
      row.source_public_path = '/media/dashboard-image.png'
    } else if (fs.existsSync(destJpg)) {
      row.url = '/media/dashboard-image.jpg'
      row.filename = 'dashboard-image.jpg'
      row.source_public_path = '/media/dashboard-image.jpg'
    } else if (fs.existsSync(jpg)) {
      fs.copyFileSync(jpg, destJpg)
      row.url = '/media/dashboard-image.jpg'
      row.filename = 'dashboard-image.jpg'
      row.source_public_path = '/media/dashboard-image.jpg'
    } else {
      continue
    }
  } else if (fs.existsSync(rule.localSource)) {
    row.url = rule.localUrl
    row.filename = rule.filename
    row.source_public_path = rule.localUrl
  } else {
    continue
  }
  row.title = row.filename
  row.alt_text = row.alt_text || row.filename
  mediaCleaned += 1
}

let nextSectionId = sections.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1
let created = 0
let updated = 0

function findLayout(market, locale, key) {
  return sections.find(
    (r) =>
      r.page_slug === 'layout' &&
      r.section_key === key &&
      r.market_code === market &&
      r.locale_code === locale,
  )
}

function forceAfCredit(market, locale, data) {
  if (market !== 'af') return data
  if (data.footer_credit === 'Made with care in Pakistan') {
    data.footer_credit = defaultFooterData(market, locale).footer_credit
  }
  return data
}

for (const { market_code, locale_code } of SUPPORTED_LAYOUT_LOCALES) {
  // Header
  let header = findLayout(market_code, locale_code, 'header')
  const headerDefaults = defaultHeaderData(market_code, locale_code)
  if (!header) {
    header = {
      id: nextSectionId++,
      market_code,
      locale_code,
      page_slug: 'layout',
      section_key: 'header',
      title: defaultHeaderTitle(market_code, locale_code),
      description: null,
      content: null,
      image_url: LAYOUT_LOGO_URL,
      image_alt: LAYOUT_LOGO_ALT,
      image_media_id: logoMedia.id,
      link_label: null,
      link_url: '/',
      sort_order: 0,
      is_enabled: true,
      status: 'published',
      published_at: new Date().toISOString(),
      data: { ...headerDefaults, image_media_id: logoMedia.id },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    sections.push(header)
    created += 1
  } else {
    const prev = JSON.stringify(header)
    header.title = header.title || defaultHeaderTitle(market_code, locale_code)
    if (!header.image_url || header.image_url === '/petroleu-logo.png') {
      header.image_url = LAYOUT_LOGO_URL
    }
    header.image_alt = header.image_alt || LAYOUT_LOGO_ALT
    header.image_media_id = header.image_media_id || logoMedia.id
    header.data = mergeLayoutData(header.data, {
      ...headerDefaults,
      image_media_id: logoMedia.id,
    })
    header.updated_at = new Date().toISOString()
    if (header.status !== 'published') {
      header.status = 'published'
      header.published_at = header.published_at || new Date().toISOString()
    }
    if (JSON.stringify(header) !== prev) updated += 1
  }

  // Footer
  let footer = findLayout(market_code, locale_code, 'footer')
  const footerDefaults = defaultFooterData(market_code, locale_code)
  if (!footer) {
    footer = {
      id: nextSectionId++,
      market_code,
      locale_code,
      page_slug: 'layout',
      section_key: 'footer',
      title: defaultFooterTitle(market_code, locale_code),
      description: defaultFooterDescription(market_code, locale_code),
      content: null,
      image_url: LAYOUT_LOGO_URL,
      image_alt: LAYOUT_LOGO_ALT,
      image_media_id: logoMedia.id,
      link_label: null,
      link_url: '/',
      sort_order: 1,
      is_enabled: true,
      status: 'published',
      published_at: new Date().toISOString(),
      data: forceAfCredit(market_code, locale_code, {
        ...footerDefaults,
        image_media_id: logoMedia.id,
      }),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    sections.push(footer)
    created += 1
  } else {
    const prev = JSON.stringify(footer)
    footer.title = footer.title || defaultFooterTitle(market_code, locale_code)
    if (!footer.description) {
      footer.description = defaultFooterDescription(market_code, locale_code)
    }
    // Replace wrong AF English description that was copied from PK
    if (
      market_code === 'af' &&
      footer.description &&
      footer.description.includes('fuel inventory, sales, credit, and daily closing')
    ) {
      footer.description = defaultFooterDescription(market_code, locale_code)
    }
    if (!footer.image_url || footer.image_url === '/petroleu-logo.png') {
      footer.image_url = LAYOUT_LOGO_URL
    }
    footer.image_alt = footer.image_alt || LAYOUT_LOGO_ALT
    footer.image_media_id = footer.image_media_id || logoMedia.id
    footer.data = forceAfCredit(
      market_code,
      locale_code,
      mergeLayoutData(footer.data, {
        ...footerDefaults,
        image_media_id: logoMedia.id,
      }),
    )
    footer.updated_at = new Date().toISOString()
    if (footer.status !== 'published') {
      footer.status = 'published'
      footer.published_at = footer.published_at || new Date().toISOString()
    }
    if (JSON.stringify(footer) !== prev) updated += 1
  }
}

writeJson(sectionsPath, sections)
writeJson(mediaPath, media)

const audit = SUPPORTED_LAYOUT_LOCALES.map(({ market_code, locale_code }) => {
  const h = findLayout(market_code, locale_code, 'header')
  const f = findLayout(market_code, locale_code, 'footer')
  return {
    market: market_code,
    locale: locale_code,
    header_id: h?.id ?? null,
    footer_id: f?.id ?? null,
    header_top_bar: h?.data?.top_bar_left_text || null,
    header_cta: h?.data?.cta_label || null,
    footer_credit: f?.data?.footer_credit || null,
    logo: h?.image_url || null,
  }
})

console.log(
  JSON.stringify(
    {
      created,
      updated,
      mediaCleaned,
      logoMediaId: logoMedia.id,
      logoUrl: LAYOUT_LOGO_URL,
      backup: backupDir,
      audit,
    },
    null,
    2,
  ),
)
