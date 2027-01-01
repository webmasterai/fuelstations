import { promises as fs } from 'fs'
import path from 'path'

const DEFAULT_ROOT = path.join(process.cwd(), 'storage', 'data')

/**
 * Per-file in-process queue shared across module reloads.
 * On Windows, `fs.rename(tmp, target)` fails with EPERM if any reader holds
 * an open handle to `target`. Serializing reads and writes per file in-process
 * prevents self-inflicted rename collisions while still keeping disk writes atomic.
 */
const globalForLocks = globalThis as typeof globalThis & {
  __petroleuJsonWriteLocks?: Map<string, Promise<void>>
}
const writeLocks =
  globalForLocks.__petroleuJsonWriteLocks ??
  (globalForLocks.__petroleuJsonWriteLocks = new Map<string, Promise<void>>())

const TRANSIENT_RENAME_CODES = new Set(['EPERM', 'EACCES', 'EBUSY'])
const RENAME_RETRY_DELAYS_MS = [15, 30, 60, 100, 150, 200, 300, 400]

function makeTempPath(target: string): string {
  const nonce = Math.random().toString(36).slice(2, 8)
  return `${target}.${process.pid}.${Date.now()}.${nonce}.tmp`
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Write payload to a temp file and atomically replace `target`.
 * Retries transient Windows rename errors (EPERM/EACCES/EBUSY) caused by
 * external readers or filesystem indexers, and cleans up the temp file on failure.
 */
async function atomicWriteFile(target: string, payload: string): Promise<void> {
  const tmp = makeTempPath(target)
  await fs.writeFile(tmp, payload, 'utf8')
  try {
    for (let attempt = 0; ; attempt += 1) {
      try {
        await fs.rename(tmp, target)
        return
      } catch (err: unknown) {
        const code = (err as NodeJS.ErrnoException)?.code
        const canRetry =
          code !== undefined &&
          TRANSIENT_RENAME_CODES.has(code) &&
          attempt < RENAME_RETRY_DELAYS_MS.length
        if (!canRetry) throw err
        await sleep(RENAME_RETRY_DELAYS_MS[attempt])
      }
    }
  } catch (err) {
    await fs.unlink(tmp).catch(() => {})
    throw err
  }
}

export function getDataRoot(): string {
  return process.env.CMS_DATA_DIR || DEFAULT_ROOT
}

function filePath(name: string): string {
  const base = name.endsWith('.json') ? name : `${name}.json`
  const full = path.join(getDataRoot(), base)
  const root = path.resolve(getDataRoot())
  if (!full.startsWith(root)) {
    throw new Error('Invalid storage path')
  }
  return full
}

async function ensureDir(): Promise<void> {
  await fs.mkdir(getDataRoot(), { recursive: true })
}

async function withWriteLock<T>(target: string, fn: () => Promise<T>): Promise<T> {
  const prev = writeLocks.get(target) || Promise.resolve()
  let release!: () => void
  const next = new Promise<void>((r) => {
    release = r
  })
  const chain = prev.then(() => next)
  writeLocks.set(target, chain)
  await prev
  try {
    return await fn()
  } finally {
    release()
    if (writeLocks.get(target) === chain) writeLocks.delete(target)
  }
}

/** Atomic JSON write: temp file then rename (with transient Windows retry). */
export async function writeJson<T>(name: string, data: T): Promise<void> {
  await ensureDir()
  const target = filePath(name)
  await withWriteLock(target, async () => {
    const payload = JSON.stringify(data, null, 2)
    await atomicWriteFile(target, payload)
  })
}

export async function readJson<T>(name: string, fallback: T): Promise<T> {
  await ensureDir()
  const target = filePath(name)
  return withWriteLock(target, async () => {
    try {
      const raw = await fs.readFile(target, 'utf8')
      const trimmed = raw.trim()
      if (!trimmed) return fallback
      return JSON.parse(trimmed) as T
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException)?.code
      if (code === 'ENOENT') return fallback
      if (err instanceof SyntaxError) return fallback
      throw err
    }
  })
}

export async function findAll<T>(name: string): Promise<T[]> {
  return readJson<T[]>(name, [])
}

export async function findById<T extends { id: number | string }>(
  name: string,
  id: number | string,
): Promise<T | null> {
  const rows = await findAll<T>(name)
  return rows.find((r) => String(r.id) === String(id)) || null
}

export async function findWhere<T>(
  name: string,
  pred: (row: T) => boolean,
): Promise<T[]> {
  const rows = await findAll<T>(name)
  return rows.filter(pred)
}

export async function createRow<T extends Record<string, unknown> & { id?: number }>(
  name: string,
  row: Omit<T, 'id'> & { id?: number },
): Promise<T> {
  await ensureDir()
  const target = filePath(name)
  let created!: T

  await withWriteLock(target, async () => {
    let rows: T[] = []
    try {
      const raw = await fs.readFile(target, 'utf8')
      const trimmed = raw.trim()
      rows = trimmed ? (JSON.parse(trimmed) as T[]) : []
      if (!Array.isArray(rows)) rows = []
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException)?.code
      if (code === 'ENOENT' || err instanceof SyntaxError) rows = []
      else throw err
    }
    const nextId =
      row.id ?? (rows.reduce((max, r) => Math.max(max, Number((r as { id?: number }).id) || 0), 0) + 1)
    created = { ...row, id: nextId } as T
    rows.push(created)
    await atomicWriteFile(target, JSON.stringify(rows, null, 2))
  })

  return created
}

export async function updateRow<T extends Record<string, unknown> & { id: number | string }>(
  name: string,
  id: number | string,
  patch: Partial<T>,
): Promise<T | null> {
  await ensureDir()
  const target = filePath(name)
  let updated: T | null = null

  // Read-modify-write under the same lock so concurrent admin saves (Promise.all of
  // many section PUTs) cannot clobber each other or throw Windows rename races.
  await withWriteLock(target, async () => {
    let rows: T[] = []
    try {
      const raw = await fs.readFile(target, 'utf8')
      const trimmed = raw.trim()
      rows = trimmed ? (JSON.parse(trimmed) as T[]) : []
      if (!Array.isArray(rows)) rows = []
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException)?.code
      if (code === 'ENOENT' || err instanceof SyntaxError) rows = []
      else throw err
    }
    const idx = rows.findIndex((r) => String(r.id) === String(id))
    if (idx < 0) {
      updated = null
      return
    }
    rows[idx] = { ...rows[idx], ...patch, id: rows[idx].id }
    updated = rows[idx]
    await atomicWriteFile(target, JSON.stringify(rows, null, 2))
  })

  return updated
}

export async function deleteRow(name: string, id: number | string): Promise<boolean> {
  const rows = await findAll<{ id: number | string }>(name)
  const next = rows.filter((r) => String(r.id) !== String(id))
  if (next.length === rows.length) return false
  await writeJson(name, next)
  return true
}

export async function replaceAll<T>(name: string, rows: T[]): Promise<void> {
  await writeJson(name, rows)
}
