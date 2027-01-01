/**
 * Targeted, idempotent CMS content migration: Petroleu contact details & UK office address.
 *
 * What it updates (and nothing else):
 * - sections.json:
 *   - layout / header (pk/en-PK, af/en-AF, af/fa-AF, af/ps-AF):
 *     replaces top-bar phone with UK number +44 7446 448889 (tel:+447446448889)
 *   - layout / footer (pk/en-PK):
 *     clears PK phone/phone_tel and sets exact UK office address
 *     "143 Portland Road, Edgbaston, Birmingham B16 9SS"
 *     (preserves email, social URLs, copyright, labels, etc.)
 * - settings.json (pk/en-PK, grp=contact):
 *   - upserts address = "143 Portland Road, Edgbaston, Birmingham B16 9SS"
 *   - upserts contact_emails = ["info@digitalsofts.com", "dc@digitalsofts.com"]
 *   - upserts contact_phones = UK (+44 7446 448889) + 3 UAE numbers
 *
 * Safety:
 * - Backs up sections.json and settings.json before writing (unless DRY_RUN=true)
 * - Atomic temp-file + rename writes
 * - Never touches users.json, inquiries.json, uploads, WhatsApp settings, or unrelated rows
 * - Does NOT add the unconfirmed US number (+1 508 7766 555) or old Pakistan postal address
 * - Idempotent: running again after migration makes no changes
 *
 * Usage:
 *   DRY_RUN=true node scripts/migrate-contact-details.mjs
 *   node scripts/migrate-contact-details.mjs
 *
 * Env:
 *   CMS_DATA_DIR    (default: ./storage/data)
 *   CMS_BACKUP_ROOT (default: ../backups relative to CMS_DATA_DIR)
 *   DRY_RUN=true    (preview changes without writing or backing up)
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

const UK_PHONE = '+44 7446 448889'
const UK_PHONE_TEL = '+447446448889'
const UK_ADDRESS = '143 Portland Road, Edgbaston, Birmingham B16 9SS'

const HEADER_TARGETS = new Set(['pk|en-PK', 'af|en-AF', 'af|fa-AF', 'af|ps-AF'])

const SETTINGS_UPSERTS = [
  {
    market_code: 'pk',
    locale_code: 'en-PK',
    key: 'address',
    value: UK_ADDRESS,
    type: 'string',
    label: 'UK Office Address',
    grp: 'contact',
    is_shared: false,
  },
  {
    market_code: 'pk',
    locale_code: 'en-PK',
    key: 'contact_emails',
    value: JSON.stringify(['info@digitalsofts.com', 'dc@digitalsofts.com']),
    type: 'json',
    label: 'Additional Contact Emails',
    grp: 'contact',
    is_shared: false,
  },
  {
    market_code: 'pk',
    locale_code: 'en-PK',
    key: 'contact_phones',
    value: JSON.stringify([
      { country: 'UK', display: UK_PHONE, tel: UK_PHONE_TEL },
      { country: 'UAE', display: '+971 6 536 6786', tel: '+97165366786' },
      { country: 'UAE', display: '+971 58 117 4911', tel: '+971581174911' },
      { country: 'UAE', display: '+971 52 766 1150', tel: '+971527661150' },
    ]),
    type: 'json',
    label: 'Additional Contact Phones (by country)',
    grp: 'contact',
    is_shared: false,
  },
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
  if (!Array.isArray(parsed)) {
    throw new Error(`Expected JSON array in ${filePath}`)
  }
  return parsed
}

function main() {
  const sectionsPath = path.join(dataDir, 'sections.json')
  const settingsPath = path.join(dataDir, 'settings.json')

  console.log(`[migrate-contact-details] CMS_DATA_DIR=${dataDir}`)
  console.log(`[migrate-contact-details] DRY_RUN=${dryRun}`)

  const sectionChanges = []
  let sections = null
  if (existsSync(sectionsPath)) {
    sections = readJsonArray(sectionsPath)
    for (const row of sections) {
      if (row?.page_slug !== 'layout') continue
      const key = `${row.market_code}|${row.locale_code}`
      const data = row.data && typeof row.data === 'object' ? row.data : null
      if (!data) continue

      if (row.section_key === 'header' && HEADER_TARGETS.has(key)) {
        if (data.phone !== UK_PHONE || data.phone_tel !== UK_PHONE_TEL) {
          sectionChanges.push(
            `header ${key} (id ${row.id}): phone "${data.phone ?? ''}" -> "${UK_PHONE}", phone_tel "${data.phone_tel ?? ''}" -> "${UK_PHONE_TEL}"`,
          )
          data.phone = UK_PHONE
          data.phone_tel = UK_PHONE_TEL
        }
      }

      if (row.section_key === 'footer' && key === 'pk|en-PK') {
        if (data.phone !== '' || data.phone_tel !== '' || data.address !== UK_ADDRESS) {
          sectionChanges.push(
            `footer ${key} (id ${row.id}): phone "${data.phone ?? ''}" -> "", phone_tel "${data.phone_tel ?? ''}" -> "", address "${data.address ?? ''}" -> "${UK_ADDRESS}"`,
          )
          data.phone = ''
          data.phone_tel = ''
          data.address = UK_ADDRESS
        }
      }
    }
  } else {
    console.warn(`[migrate-contact-details] sections.json not found at ${sectionsPath}; skipping sections.`)
  }

  const settingChanges = []
  const settings = readJsonArray(settingsPath)
  for (const target of SETTINGS_UPSERTS) {
    const idx = settings.findIndex(
      (r) =>
        r.market_code === target.market_code &&
        (r.locale_code || null) === (target.locale_code || null) &&
        r.key === target.key,
    )
    if (idx >= 0) {
      const existing = settings[idx]
      const changed =
        existing.value !== target.value ||
        existing.type !== target.type ||
        existing.grp !== target.grp ||
        existing.label !== target.label ||
        Boolean(existing.is_shared) !== Boolean(target.is_shared)
      if (changed) {
        settingChanges.push(`update setting ${target.market_code}/${target.locale_code} ${target.key} (id ${existing.id})`)
        settings[idx] = { ...existing, ...target }
      }
    } else {
      const nextId = settings.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1
      settingChanges.push(`insert setting ${target.market_code}/${target.locale_code} ${target.key} (id ${nextId})`)
      settings.push({ id: nextId, ...target })
    }
  }

  const totalChanges = sectionChanges.length + settingChanges.length
  if (totalChanges === 0) {
    console.log('[migrate-contact-details] Already up to date (0 changes).')
    return
  }

  console.log('[migrate-contact-details] Planned changes:')
  for (const line of [...sectionChanges, ...settingChanges]) {
    console.log(`  - ${line}`)
  }

  if (dryRun) {
    console.log('[migrate-contact-details] DRY_RUN=true — no files written.')
    return
  }

  const backupDir = path.join(backupRoot, `data-before-contact-migration-${stamp()}`)
  mkdirSync(backupDir, { recursive: true })
  if (existsSync(sectionsPath)) copyFileSync(sectionsPath, path.join(backupDir, 'sections.json'))
  if (existsSync(settingsPath)) copyFileSync(settingsPath, path.join(backupDir, 'settings.json'))
  console.log(`[migrate-contact-details] Backup created at ${backupDir}`)

  if (sectionChanges.length > 0 && sections) {
    atomicWrite(sectionsPath, sections)
  }
  if (settingChanges.length > 0) {
    atomicWrite(settingsPath, settings)
  }

  console.log(`[migrate-contact-details] Applied ${totalChanges} change(s) successfully.`)
}

main()
