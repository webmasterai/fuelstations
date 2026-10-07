import assert from 'node:assert/strict'
import { describe, it, beforeEach, afterEach } from 'node:test'
import { promises as fs } from 'fs'
import os from 'os'
import path from 'path'
import {
  ensureSeedData,
  __resetEnsureSeedLockForTests,
} from './ensureSeed'
import { isNeverOverwriteJson, NEVER_OVERWRITE_JSON, SAFE_SEED_JSON } from './storagePolicy'

async function makeTempTree() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'petroleu-storage-'))
  const dataDir = path.join(root, 'data')
  const seedDir = path.join(root, 'seed')
  const uploadDir = path.join(root, 'uploads')
  await fs.mkdir(dataDir, { recursive: true })
  await fs.mkdir(seedDir, { recursive: true })
  await fs.mkdir(uploadDir, { recursive: true })
  return { root, dataDir, seedDir, uploadDir }
}

async function writeJson(file: string, data: unknown) {
  await fs.writeFile(file, JSON.stringify(data, null, 2), 'utf8')
}

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await fs.readFile(file, 'utf8')) as T
}

const savedEnv: Record<string, string | undefined> = {}

function stash(keys: string[]) {
  for (const k of keys) savedEnv[k] = process.env[k]
}

function restore(keys: string[]) {
  for (const k of keys) {
    if (savedEnv[k] === undefined) delete process.env[k]
    else process.env[k] = savedEnv[k]
  }
}

describe('FINDING-1 storage persistence / redeploy safety', () => {
  const envKeys = [
    'CMS_DATA_DIR',
    'CMS_SEED_DIR',
    'CMS_UPLOAD_DIR',
    'CMS_FORCE_RESEED',
    'CMS_AUTH_SECRET',
    'NODE_ENV',
    'NEXT_PHASE',
    'CMS_ADMIN_EMAIL',
    'CMS_ADMIN_PASSWORD',
  ]

  beforeEach(() => {
    stash(envKeys)
    __resetEnsureSeedLockForTests()
  })

  afterEach(async () => {
    restore(envKeys)
    __resetEnsureSeedLockForTests()
  })

  it('classifies never-overwrite vs safe-seed files', () => {
    assert.deepEqual([...NEVER_OVERWRITE_JSON], ['users.json', 'inquiries.json'])
    assert.equal(isNeverOverwriteJson('users.json'), true)
    assert.equal(isNeverOverwriteJson('inquiries.json'), true)
    assert.equal(isNeverOverwriteJson('sections.json'), false)
    assert.ok(SAFE_SEED_JSON.includes('sections.json'))
    assert.ok(SAFE_SEED_JSON.includes('pages.json'))
  })

  it('empty storage initializes from seed', async () => {
    const { root, dataDir, seedDir, uploadDir } = await makeTempTree()
    await writeJson(path.join(seedDir, 'sections.json'), [
      { id: 1, market_code: 'pk', locale_code: 'en-PK', title: 'seed-section' },
    ])
    await writeJson(path.join(seedDir, 'users.json'), [])
    await writeJson(path.join(seedDir, 'inquiries.json'), [])

    process.env.CMS_DATA_DIR = dataDir
    process.env.CMS_SEED_DIR = seedDir
    process.env.CMS_UPLOAD_DIR = uploadDir
    process.env.CMS_FORCE_RESEED = 'false'
    delete process.env.NEXT_PHASE
    // Avoid bootstrap admin creating users during this unit test
    delete process.env.CMS_ADMIN_EMAIL
    delete process.env.CMS_ADMIN_PASSWORD

    const result = await ensureSeedData()
    assert.equal(result.seeded, true)
    const sections = await readJson<Array<{ title: string }>>(path.join(dataDir, 'sections.json'))
    assert.equal(sections[0]?.title, 'seed-section')
    await fs.rm(root, { recursive: true, force: true })
  })

  it('existing CMS edit + users + inquiries survive restart / force fill-missing', async () => {
    const { root, dataDir, seedDir, uploadDir } = await makeTempTree()

    // Seed baseline
    await writeJson(path.join(seedDir, 'sections.json'), [
      { id: 1, title: 'from-seed', market_code: 'pk', locale_code: 'en-PK' },
    ])
    await writeJson(path.join(seedDir, 'pages.json'), [
      { id: 1, slug: 'home', title: 'seed-page', market_code: 'pk', locale_code: 'en-PK' },
    ])
    await writeJson(path.join(seedDir, 'users.json'), [
      { id: 99, email: 'seed-admin@example.test', role: 'super_admin' },
    ])
    await writeJson(path.join(seedDir, 'inquiries.json'), [
      { id: 99, email: 'seed-inq@example.test', message: 'seed' },
    ])

    // Runtime (live) data — must win
    await writeJson(path.join(dataDir, 'sections.json'), [
      { id: 1, title: 'LIVE-EDIT', market_code: 'pk', locale_code: 'en-PK' },
    ])
    await writeJson(path.join(dataDir, 'users.json'), [
      { id: 1, email: 'live-user@example.test', role: 'editor', passwordHash: 'x' },
    ])
    await writeJson(path.join(dataDir, 'inquiries.json'), [
      { id: 1, email: 'live-customer@example.test', message: 'please call me' },
    ])

    process.env.CMS_DATA_DIR = dataDir
    process.env.CMS_SEED_DIR = seedDir
    process.env.CMS_UPLOAD_DIR = uploadDir
    process.env.CMS_FORCE_RESEED = 'true'
    delete process.env.NEXT_PHASE
    delete process.env.CMS_ADMIN_EMAIL
    delete process.env.CMS_ADMIN_PASSWORD

    // First "restart"
    __resetEnsureSeedLockForTests()
    await ensureSeedData()

    // Second "redeploy" with same storage
    __resetEnsureSeedLockForTests()
    await ensureSeedData()

    const sections = await readJson<Array<{ title: string }>>(path.join(dataDir, 'sections.json'))
    const users = await readJson<Array<{ email: string }>>(path.join(dataDir, 'users.json'))
    const inquiries = await readJson<Array<{ email: string; message: string }>>(
      path.join(dataDir, 'inquiries.json'),
    )

    assert.equal(sections[0]?.title, 'LIVE-EDIT')
    assert.equal(users[0]?.email, 'live-user@example.test')
    assert.equal(inquiries[0]?.email, 'live-customer@example.test')
    assert.equal(inquiries[0]?.message, 'please call me')

    // Missing file can be filled without touching existing
    assert.equal(
      await fs
        .access(path.join(dataDir, 'pages.json'))
        .then(() => true)
        .catch(() => false),
      true,
    )
    const pages = await readJson<Array<{ title: string }>>(path.join(dataDir, 'pages.json'))
    assert.equal(pages[0]?.title, 'seed-page')

    await fs.rm(root, { recursive: true, force: true })
  })

  it('force reseed does not overwrite users.json or inquiries.json', async () => {
    const { root, dataDir, seedDir, uploadDir } = await makeTempTree()
    await writeJson(path.join(seedDir, 'users.json'), [{ id: 1, email: 'seed@x.test' }])
    await writeJson(path.join(seedDir, 'inquiries.json'), [{ id: 1, email: 'seed-inq@x.test' }])
    await writeJson(path.join(dataDir, 'users.json'), [{ id: 1, email: 'prod@x.test' }])
    await writeJson(path.join(dataDir, 'inquiries.json'), [{ id: 1, email: 'prod-inq@x.test' }])
    // Also place a content file so hasJson=true
    await writeJson(path.join(dataDir, 'sections.json'), [{ id: 1, title: 'live' }])
    await writeJson(path.join(seedDir, 'sections.json'), [{ id: 1, title: 'seed' }])

    process.env.CMS_DATA_DIR = dataDir
    process.env.CMS_SEED_DIR = seedDir
    process.env.CMS_UPLOAD_DIR = uploadDir
    process.env.CMS_FORCE_RESEED = 'true'
    delete process.env.NEXT_PHASE

    __resetEnsureSeedLockForTests()
    await ensureSeedData()

    const users = await readJson<Array<{ email: string }>>(path.join(dataDir, 'users.json'))
    const inquiries = await readJson<Array<{ email: string }>>(path.join(dataDir, 'inquiries.json'))
    const sections = await readJson<Array<{ title: string }>>(path.join(dataDir, 'sections.json'))
    assert.equal(users[0]?.email, 'prod@x.test')
    assert.equal(inquiries[0]?.email, 'prod-inq@x.test')
    assert.equal(sections[0]?.title, 'live')

    await fs.rm(root, { recursive: true, force: true })
  })
})
