import { promises as fs } from 'fs'
import path from 'path'
import { ensureDefaultAdmin } from '../auth/ensureAdmin'
import { assertProductionAuthSecret } from '../auth/secrets'
import { getDataRoot } from '../storage/jsonStore'
import { isNeverOverwriteJson } from './storagePolicy'

function getUploadRoot(): string {
  return process.env.CMS_UPLOAD_DIR || path.join(process.cwd(), 'storage', 'uploads')
}

function getSeedRoot(): string {
  return process.env.CMS_SEED_DIR || path.join(process.cwd(), 'storage-seed')
}

/**
 * Copy seed JSON into an empty data dir, or fill only *missing* files.
 * Never overwrites an existing JSON file (including content).
 * Never copies over users.json / inquiries.json when those already exist.
 */
async function copySeedFilesSafe(
  seedRoot: string,
  dataRoot: string,
  mode: 'empty-init' | 'fill-missing',
): Promise<{ copied: string[]; skippedExisting: string[]; skippedProtected: string[] }> {
  const seedFiles = (await fs.readdir(seedRoot)).filter((f) => f.endsWith('.json'))
  const copied: string[] = []
  const skippedExisting: string[] = []
  const skippedProtected: string[] = []

  for (const file of seedFiles) {
    const dest = path.join(dataRoot, file)
    let exists = false
    try {
      await fs.access(dest)
      exists = true
    } catch {
      exists = false
    }

    if (exists) {
      skippedExisting.push(file)
      continue
    }

    // On fill-missing / force paths, still never create users/inquiries from seed
    // when the goal is "refresh content" — empty users is handled by ensureDefaultAdmin.
    // For empty-init, copying empty users.json / inquiries.json from seed is OK.
    if (mode === 'fill-missing' && isNeverOverwriteJson(file)) {
      skippedProtected.push(file)
      continue
    }

    await fs.copyFile(path.join(seedRoot, file), dest)
    copied.push(file)
  }

  return { copied, skippedExisting, skippedProtected }
}

function isProductionBuild() {
  return process.env.NEXT_PHASE === 'phase-production-build'
}

async function ensureSeedDataInner(): Promise<{
  seeded: boolean
  reason: string
  admin?: { created: boolean; email?: string; reason: string }
  copied?: string[]
  skippedExisting?: string[]
}> {
  const dataRoot = getDataRoot()
  const seedRoot = getSeedRoot()
  const uploadRoot = getUploadRoot()
  await fs.mkdir(dataRoot, { recursive: true })
  await fs.mkdir(uploadRoot, { recursive: true })

  let entries: string[] = []
  try {
    entries = await fs.readdir(dataRoot)
  } catch {
    entries = []
  }
  const hasJson = entries.some((e) => e.endsWith('.json'))

  // Coolify may inject CMS_FORCE_RESEED as a build ARG. Never run destructive
  // seed during `next build`. Even when true at runtime, we only fill *missing*
  // files — existing runtime JSON always wins (never overwrite live CMS edits).
  const fillMissing =
    !isProductionBuild() && String(process.env.CMS_FORCE_RESEED || '').toLowerCase() === 'true'

  let seeded = false
  let reason = 'existing data present'
  let copied: string[] = []
  let skippedExisting: string[] = []

  try {
    await fs.access(seedRoot)
    if (!hasJson) {
      const result = await copySeedFilesSafe(seedRoot, dataRoot, 'empty-init')
      copied = result.copied
      skippedExisting = result.skippedExisting
      seeded = result.copied.length > 0
      reason = 'initialized empty storage from storage-seed'
    } else if (fillMissing) {
      const result = await copySeedFilesSafe(seedRoot, dataRoot, 'fill-missing')
      copied = result.copied
      skippedExisting = result.skippedExisting
      seeded = result.copied.length > 0
      reason = seeded
        ? 'filled missing seed files only (existing preserved)'
        : 'force reseed requested but all files already present (nothing overwritten)'
    }
  } catch {
    if (!hasJson) reason = 'no storage-seed folder'
  }

  // Fail closed in production runtime if JWT/session secret is missing/weak.
  assertProductionAuthSecret()

  const admin = await ensureDefaultAdmin()
  return { seeded, reason, admin, copied, skippedExisting }
}

let seedLock: Promise<{
  seeded: boolean
  reason: string
  admin?: { created: boolean; email?: string; reason: string }
  copied?: string[]
  skippedExisting?: string[]
}> | null = null

/**
 * Initialize CMS JSON when storage is empty, or fill missing files when
 * CMS_FORCE_RESEED=true. Never overwrites existing runtime JSON.
 */
export async function ensureSeedData() {
  if (!seedLock) seedLock = ensureSeedDataInner()
  return seedLock
}

/** Test helper — clears the in-process seed lock between simulations. */
export function __resetEnsureSeedLockForTests() {
  seedLock = null
}
