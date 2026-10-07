/**
 * Local redeploy-safety simulation (mirrors docker-entrypoint seed rules).
 *
 * Does NOT touch production data. Uses a temp directory only.
 *
 * Usage:
 *   node scripts/simulate-redeploy-storage.mjs
 */
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  existsSync,
  cpSync,
  readdirSync,
  copyFileSync,
} from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const realSeed = path.join(root, 'storage-seed')

const NEVER_OVERWRITE = new Set(['users.json', 'inquiries.json'])

function writeJson(file, data) {
  writeFileSync(file, JSON.stringify(data, null, 2))
}
function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'))
}

/** Mirror entrypoint: empty init copies all seed JSON; force fills missing only. */
function seedLikeEntrypoint(seedDir, dataDir, { force = false } = {}) {
  const count = readdirSync(dataDir).filter((f) => f.endsWith('.json')).length
  if (count === 0) {
    for (const file of readdirSync(seedDir).filter((f) => f.endsWith('.json'))) {
      copyFileSync(path.join(seedDir, file), path.join(dataDir, file))
    }
    return 'empty-init'
  }
  if (force) {
    for (const file of readdirSync(seedDir).filter((f) => f.endsWith('.json'))) {
      if (NEVER_OVERWRITE.has(file)) continue
      const dest = path.join(dataDir, file)
      if (existsSync(dest)) continue
      copyFileSync(path.join(seedDir, file), dest)
    }
    return 'fill-missing'
  }
  return 'skip'
}

const tmp = mkdtempSync(path.join(os.tmpdir(), 'petroleu-redeploy-'))
const dataDir = path.join(tmp, 'storage', 'data')
const uploadDir = path.join(tmp, 'storage', 'uploads')
const seedDir = path.join(tmp, 'storage-seed')
mkdirSync(dataDir, { recursive: true })
mkdirSync(uploadDir, { recursive: true })
cpSync(realSeed, seedDir, { recursive: true })

console.log('Simulation root:', tmp)

// 1) Empty init
const step1 = seedLikeEntrypoint(seedDir, dataDir, { force: false })
console.log('1) empty init:', step1)
if (!existsSync(path.join(dataDir, 'sections.json'))) {
  throw new Error('sections.json missing after empty init')
}

// 2) Fake live edits (runtime wins)
const sectionsPath = path.join(dataDir, 'sections.json')
const sections = readJson(sectionsPath)
sections[0] = { ...(sections[0] || { id: 1 }), title: 'REDEPLOY-SAFE-LIVE-EDIT' }
writeJson(sectionsPath, sections)
writeJson(path.join(dataDir, 'users.json'), [
  {
    id: 1,
    email: 'redeploy-user@example.test',
    role: 'editor',
    passwordHash: 'not-a-real-hash',
    isActive: true,
  },
])
writeJson(path.join(dataDir, 'inquiries.json'), [
  {
    id: 1,
    email: 'redeploy-customer@example.test',
    message: 'persist-me',
    status: 'new',
    market_code: 'pk',
    locale_code: 'en-PK',
  },
])
writeFileSync(path.join(uploadDir, 'keep-me.txt'), 'upload-bytes')

// Poison seed copies — if overwrite happened, these would win
writeJson(path.join(seedDir, 'sections.json'), [{ id: 1, title: 'SEED-SHOULD-NOT-WIN' }])
writeJson(path.join(seedDir, 'users.json'), [{ id: 1, email: 'seed-user@example.test' }])
writeJson(path.join(seedDir, 'inquiries.json'), [{ id: 1, message: 'seed-should-not-win' }])

// 3) Restart + force fill-missing (redeploy simulation)
const step3a = seedLikeEntrypoint(seedDir, dataDir, { force: false })
const step3b = seedLikeEntrypoint(seedDir, dataDir, { force: true })
console.log('3) restart skip / force fill-missing:', step3a, step3b)

// 4) Verify
const sectionsAfter = readJson(sectionsPath)
const usersAfter = readJson(path.join(dataDir, 'users.json'))
const inquiriesAfter = readJson(path.join(dataDir, 'inquiries.json'))
const uploadOk = existsSync(path.join(uploadDir, 'keep-me.txt'))

const ok =
  sectionsAfter[0]?.title === 'REDEPLOY-SAFE-LIVE-EDIT' &&
  usersAfter[0]?.email === 'redeploy-user@example.test' &&
  inquiriesAfter[0]?.message === 'persist-me' &&
  uploadOk

console.log('4) verify:', {
  sectionTitle: sectionsAfter[0]?.title,
  userEmail: usersAfter[0]?.email,
  inquiryMessage: inquiriesAfter[0]?.message,
  uploadPersisted: uploadOk,
})

rmSync(tmp, { recursive: true, force: true })

if (!ok) {
  console.error('FAIL: redeploy simulation lost runtime data')
  process.exit(1)
}
console.log('PASS: redeploy simulation preserved CMS edit, user, inquiry, upload')
