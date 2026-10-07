/**
 * Materialize currently-effective frontend Header/Footer values into CMS rows
 * for every supported market/locale. Fills empty fields once so CMS becomes SoT.
 *
 * Isolation rules:
 * - Processes each market+locale independently (exact row match only)
 * - Never copies PK phone/email/address into AF (resolver + defaults enforce this)
 * - Never overwrites non-empty locale-specific CMS values
 * - Does not write to other locales' rows
 *
 * Optional filters:
 *   --market=af --locale=en-AF
 *
 *   node scripts/materialize-layout-chrome-effective.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = path.join(root, 'storage', 'data')
const sectionsPath = path.join(dataDir, 'sections.json')
const settingsPath = path.join(dataDir, 'settings.json')

const defaultsUrl = pathToFileURL(
  path.join(root, 'src', 'lib', 'cms', 'layoutChromeDefaults.js'),
).href
const resolveUrl = pathToFileURL(
  path.join(root, 'src', 'lib', 'cms', 'resolveLayoutChromeEffective.js'),
).href

const { SUPPORTED_LAYOUT_LOCALES } = await import(defaultsUrl)
const {
  applyEffectiveHeaderToRow,
  applyEffectiveFooterToRow,
  resolveEffectiveHeader,
  resolveEffectiveFooter,
} = await import(resolveUrl)

const sections = JSON.parse(fs.readFileSync(sectionsPath, 'utf8'))
const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'))

const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const backupDir = path.join(root, 'storage', 'backups', `layout-materialize-${stamp}`)
fs.mkdirSync(backupDir, { recursive: true })
fs.copyFileSync(sectionsPath, path.join(backupDir, 'sections.json'))

function settingsMap(market, locale) {
  const map = {}
  for (const row of settings) {
    if (row.market_code === market && row.locale_code === locale) {
      map[row.key] = row.value
    }
  }
  return map
}

function findLayout(market, locale, key) {
  return sections.find(
    (r) =>
      r.page_slug === 'layout' &&
      r.section_key === key &&
      r.market_code === market &&
      r.locale_code === locale,
  )
}

const argMarket = process.argv.find((a) => a.startsWith('--market='))?.slice('--market='.length)
const argLocale = process.argv.find((a) => a.startsWith('--locale='))?.slice('--locale='.length)

const targets = SUPPORTED_LAYOUT_LOCALES.filter((row) => {
  if (argMarket && row.market_code !== argMarket) return false
  if (argLocale && row.locale_code !== argLocale) return false
  return true
})

const report = []
let updated = 0

for (const { market_code, locale_code } of targets) {
  const sm = settingsMap(market_code, locale_code)
  // Exact market+locale row only — never touch another locale's header/footer
  const header = findLayout(market_code, locale_code, 'header')
  const footer = findLayout(market_code, locale_code, 'footer')
  const beforeH = header ? JSON.parse(JSON.stringify(header.data || {})) : null
  const beforeF = footer ? JSON.parse(JSON.stringify(footer.data || {})) : null

  if (header && applyEffectiveHeaderToRow(header, market_code, locale_code, sm)) updated += 1
  if (footer && applyEffectiveFooterToRow(footer, market_code, locale_code, sm)) updated += 1

  const effH = header
    ? resolveEffectiveHeader(market_code, locale_code, header, sm)
    : null
  const effF = footer
    ? resolveEffectiveFooter(market_code, locale_code, footer, sm)
    : null

  const filled = []
  if (header && beforeH) {
    for (const [k, v] of Object.entries(effH.data)) {
      const prev = beforeH[k]
      if ((prev == null || prev === '') && v !== '' && v != null) filled.push(`header.${k}=${v}`)
    }
    if ((!header.image_url || header.image_url === '/petroleu-logo.png') && effH.image_url) {
      filled.push(`header.image_url=${effH.image_url}`)
    }
  }
  if (footer && beforeF) {
    for (const [k, v] of Object.entries(effF.data)) {
      const prev = beforeF[k]
      if ((prev == null || prev === '') && v !== '' && v != null) filled.push(`footer.${k}=${v}`)
    }
  }

  report.push({
    market: market_code,
    locale: locale_code,
    header_id: header?.id ?? null,
    footer_id: footer?.id ?? null,
    filled,
    header_sample: effH
      ? {
          phone_label: effH.data.phone_label,
          phone: effH.data.phone,
          email_label: effH.data.email_label,
          email: effH.data.email,
          resources_label: effH.data.resources_label,
          login_label: effH.data.login_label,
          login_url: effH.data.login_url,
          cta_label: effH.data.cta_label,
          cta_url: effH.data.cta_url,
          logo: effH.image_url,
        }
      : null,
    footer_sample: effF
      ? {
          phone: effF.data.phone,
          email: effF.data.email,
          address: effF.data.address,
          heading_product: effF.data.heading_product,
          language_label: effF.data.language_label,
          footer_credit: effF.data.footer_credit,
          logo: effF.image_url,
        }
      : null,
  })
}

fs.writeFileSync(sectionsPath, JSON.stringify(sections, null, 2) + '\n')
console.log(JSON.stringify({ updated, backup: backupDir, report }, null, 2))
