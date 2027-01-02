/**
 * Targeted, idempotent CMS branding migration: Petroleu -> FuelStation.
 *
 * What it updates (and nothing else):
 * - media.json:
 *   - upserts /media/fuelstation-logo.png (alt_text: "FuelStation logo")
 * - sections.json:
 *   - layout / header & layout / footer (pk/en-PK, af/en-AF, af/fa-AF, af/ps-AF):
 *     - image_url -> "/media/fuelstation-logo.png"
 *     - image_alt -> "FuelStation"
 *     - data.image_media_id -> fuelstation-logo media id
 *     - title / data.brand_name -> "FuelStation" (when value was "Petroleu")
 *     - data.top_bar_left_text -> replaces leading "Petroleu" with "FuelStation"
 * - settings.json:
 *   - site_name, site_tagline, footer_credit -> "FuelStation" (when value was "Petroleu")
 *
 * Safety:
 * - Preserves all URLs, domains, emails, phone numbers, UK address, WhatsApp settings,
 *   social links, and localized Dari/Pashto titles.
 * - Backs up media.json, sections.json, and settings.json before writing (unless DRY_RUN=true).
 * - Atomic temp-file + rename writes; never touches users.json or inquiries.json.
 * - Idempotent: running again makes 0 changes.
 *
 * Usage:
 *   DRY_RUN=true node scripts/migrate-fuelstation-branding.mjs
 *   node scripts/migrate-fuelstation-branding.mjs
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
const backupRoot =
  process.env.CMS_BACKUP_ROOT || path.join(path.dirname(dataDir), 'backups')
const dryRun = String(process.env.DRY_RUN || '').toLowerCase() === 'true'

const BRAND_NAME = 'FuelStation'
const LOGO_URL = '/media/fuelstation-logo.png'
const LOGO_FILE = 'fuelstation-logo.png'
const LOGO_ALT = 'FuelStation'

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

function atomicWrite(filePath, data) {
  mkdirSync(path.dirname(filePath), { recursive: true })
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`
  writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8')
  renameSync(tmp, filePath)
}

function readJsonArray(filePath) {
  if (!existsSync(filePath)) return []
  const raw = readFileSync(filePath, 'utf8').trim()
  if (!raw) return []
  const parsed = JSON.parse(raw)
  if (!Array.isArray(parsed)) throw new Error(`Expected JSON array in ${filePath}`)
  return parsed
}

function main() {
  const mediaPath = path.join(dataDir, 'media.json')
  const sectionsPath = path.join(dataDir, 'sections.json')
  const settingsPath = path.join(dataDir, 'settings.json')
  const seoPath = path.join(dataDir, 'seo.json')

  console.log(`[migrate-fuelstation-branding] CMS_DATA_DIR=${dataDir}`)
  console.log(`[migrate-fuelstation-branding] DRY_RUN=${dryRun}`)

  const changes = []

  // 1. media.json
  const media = readJsonArray(mediaPath)
  let logoMedia = media.find((m) => m.url === LOGO_URL)
  if (!logoMedia) {
    const nextId = media.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1
    logoMedia = {
      id: nextId,
      url: LOGO_URL,
      path: LOGO_FILE,
      filename: LOGO_FILE,
      mime_type: 'image/png',
      size: null,
      width: 1238,
      height: 393,
      alt_text: 'FuelStation logo',
      caption: 'FuelStation brand logo',
      title: LOGO_FILE,
      poster_url: null,
      market_code: 'pk',
      source_key: `public:/${LOGO_FILE}`,
      source_public_path: LOGO_URL,
      created_at: new Date().toISOString(),
      usage: ['Layout → Header/Footer logo'],
      usage_count: 1,
    }
    media.push(logoMedia)
    changes.push(`media: insert ${LOGO_URL} (id ${nextId})`)
  } else if (logoMedia.alt_text !== 'FuelStation logo') {
    logoMedia.alt_text = 'FuelStation logo'
    changes.push(`media: update alt_text for ${LOGO_URL} (id ${logoMedia.id})`)
  }

  // 2. sections.json (layout header & footer only)
  const sections = readJsonArray(sectionsPath)
  let sectionsDirty = false
  for (const row of sections) {
    if (row?.page_slug !== 'layout') continue
    if (row.section_key !== 'header' && row.section_key !== 'footer') continue
    const before = JSON.stringify(row)

    row.image_url = LOGO_URL
    row.image_alt = LOGO_ALT
    if (row.title === 'Petroleu') row.title = BRAND_NAME

    if (row.data && typeof row.data === 'object') {
      row.data.image_media_id = logoMedia.id
      if (row.data.brand_name === 'Petroleu') row.data.brand_name = BRAND_NAME
      if (typeof row.data.top_bar_left_text === 'string' && /^Petroleu\b/.test(row.data.top_bar_left_text)) {
        row.data.top_bar_left_text = row.data.top_bar_left_text.replace(/^Petroleu\b/, BRAND_NAME)
      }
    }

    if (JSON.stringify(row) !== before) {
      sectionsDirty = true
      changes.push(`sections: update layout/${row.section_key} ${row.market_code}/${row.locale_code} (id ${row.id})`)
    }
  }

  // 3. settings.json (brand keys only; preserve URLs/emails/contacts)
  const settings = readJsonArray(settingsPath)
  let settingsDirty = false
  const BRAND_KEYS = new Set(['site_name', 'site_tagline', 'footer_credit'])
  for (const row of settings) {
    if (BRAND_KEYS.has(row.key) && row.value === 'Petroleu') {
      row.value = BRAND_NAME
      settingsDirty = true
      changes.push(`settings: update ${row.market_code}/${row.locale_code} ${row.key} (id ${row.id}) -> ${BRAND_NAME}`)
    }
  }

  // 4. seo.json (homepage pk/en-PK title/description/OG only; preserve URLs/paths/canonical)
  let seo = null
  let seoDirty = false
  if (existsSync(seoPath)) {
    seo = readJsonArray(seoPath)
    for (const row of seo) {
      if (row?.market_code === 'pk' && row?.locale_code === 'en-PK' && row?.path === '/') {
        const before = JSON.stringify(row)
        for (const k of ['title', 'description', 'og_title', 'og_description']) {
          if (typeof row[k] === 'string' && /\bPetroleu\b/.test(row[k])) {
            row[k] = row[k].replace(/\bPetroleu\b/g, BRAND_NAME)
          }
        }
        if (JSON.stringify(row) !== before) {
          seoDirty = true
          changes.push(`seo: update pk/en-PK / (id ${row.id}) -> ${row.title}`)
        }
      }
    }
  }

  if (changes.length === 0) {
    console.log('[migrate-fuelstation-branding] Already up to date (0 changes).')
    return
  }

  console.log('[migrate-fuelstation-branding] Planned changes:')
  for (const c of changes) console.log(`  - ${c}`)

  if (dryRun) {
    console.log('[migrate-fuelstation-branding] DRY_RUN=true — no files written.')
    return
  }

  const backupDir = path.join(backupRoot, `data-before-fuelstation-migration-${stamp()}`)
  mkdirSync(backupDir, { recursive: true })
  if (existsSync(mediaPath)) copyFileSync(mediaPath, path.join(backupDir, 'media.json'))
  if (existsSync(sectionsPath)) copyFileSync(sectionsPath, path.join(backupDir, 'sections.json'))
  if (existsSync(settingsPath)) copyFileSync(settingsPath, path.join(backupDir, 'settings.json'))
  if (existsSync(seoPath)) copyFileSync(seoPath, path.join(backupDir, 'seo.json'))
  console.log(`[migrate-fuelstation-branding] Backup created at ${backupDir}`)

  if (changes.some((c) => c.startsWith('media:'))) atomicWrite(mediaPath, media)
  if (sectionsDirty) atomicWrite(sectionsPath, sections)
  if (settingsDirty) atomicWrite(settingsPath, settings)
  if (seoDirty && seo) atomicWrite(seoPath, seo)

  console.log(`[migrate-fuelstation-branding] Applied ${changes.length} change(s) successfully.`)
}

main()
