/**
 * Ensure Header + Footer layout section rows exist for each market/locale.
 * Additive only for missing rows — uses locale-specific defaults.
 *
 * Prefer: node scripts/seed-layout-chrome-content.mjs (fills content + media)
 *
 *   node scripts/ensure-layout-header-footer.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sectionsPath = path.join(root, 'storage', 'data', 'sections.json')
const sections = JSON.parse(fs.readFileSync(sectionsPath, 'utf8'))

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
} = await import(defaultsUrl)

let nextId = sections.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1
let added = 0

function exists(market, locale, key) {
  return sections.some(
    (r) =>
      r.page_slug === 'layout' &&
      r.section_key === key &&
      r.market_code === market &&
      r.locale_code === locale,
  )
}

for (const { market_code, locale_code } of SUPPORTED_LAYOUT_LOCALES) {
  if (!exists(market_code, locale_code, 'header')) {
    sections.push({
      id: nextId++,
      market_code,
      locale_code,
      page_slug: 'layout',
      section_key: 'header',
      title: defaultHeaderTitle(market_code, locale_code),
      description: null,
      content: null,
      image_url: LAYOUT_LOGO_URL,
      image_alt: LAYOUT_LOGO_ALT,
      link_label: null,
      link_url: '/',
      sort_order: 0,
      is_enabled: true,
      status: 'published',
      published_at: new Date().toISOString(),
      data: defaultHeaderData(market_code, locale_code),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    added += 1
  }
  if (!exists(market_code, locale_code, 'footer')) {
    sections.push({
      id: nextId++,
      market_code,
      locale_code,
      page_slug: 'layout',
      section_key: 'footer',
      title: defaultFooterTitle(market_code, locale_code),
      description: defaultFooterDescription(market_code, locale_code),
      content: null,
      image_url: LAYOUT_LOGO_URL,
      image_alt: LAYOUT_LOGO_ALT,
      link_label: null,
      link_url: '/',
      sort_order: 1,
      is_enabled: true,
      status: 'published',
      published_at: new Date().toISOString(),
      data: defaultFooterData(market_code, locale_code),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    added += 1
  }
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const backupDir = path.join(root, 'storage', 'backups', `layout-chrome-${stamp}`)
fs.mkdirSync(backupDir, { recursive: true })
fs.copyFileSync(sectionsPath, path.join(backupDir, 'sections.json'))
fs.writeFileSync(sectionsPath, JSON.stringify(sections, null, 2) + '\n')
console.log(JSON.stringify({ added, total: sections.length, backup: backupDir }, null, 2))
