/**
 * In-memory CMS login rate limiter (per process).
 * Keys by IP + normalized email to avoid permanent cross-account lockout DoS.
 * Successful logins clear that bucket. No passwords/tokens are stored.
 *
 * Topology note (Coolify one-container Dockerfile): state is process-local.
 * It resets on restart and is not shared across multiple replicas.
 * No Redis/shared cache exists in this app — do not use filesystem JSON for
 * high-frequency counters. Upgrade to a shared store only if replicas are added.
 */

export type RateLimitEnv = {
  CMS_LOGIN_MAX_FAILURES?: string
  CMS_LOGIN_WINDOW_MS?: string
  CMS_LOGIN_IP_MAX_FAILURES?: string
  [key: string]: string | undefined
}

export type RateLimitCheck =
  | { ok: true }
  | { ok: false; retryAfterSec: number; reason: 'email' | 'ip' }

type Bucket = { failures: number; firstFailureAt: number; blockedUntil: number }

const emailBuckets = new Map<string, Bucket>()
const ipBuckets = new Map<string, Bucket>()

const DEFAULT_MAX_FAILURES = 8
const DEFAULT_WINDOW_MS = 15 * 60 * 1000
const DEFAULT_IP_MAX = 40
const COOLDOWN_MS = 5 * 60 * 1000

function readInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback
}

function limits(env: RateLimitEnv = process.env) {
  return {
    maxFailures: readInt(env.CMS_LOGIN_MAX_FAILURES, DEFAULT_MAX_FAILURES),
    windowMs: readInt(env.CMS_LOGIN_WINDOW_MS, DEFAULT_WINDOW_MS),
    ipMaxFailures: readInt(env.CMS_LOGIN_IP_MAX_FAILURES, DEFAULT_IP_MAX),
  }
}

export function normalizeLoginEmail(email: string): string {
  return String(email || '').trim().toLowerCase()
}

export function clientIpFromHeaders(headers: {
  get(name: string): string | null
}): string {
  const xf = headers.get('x-forwarded-for')
  if (xf) {
    const first = xf.split(',')[0]?.trim()
    if (first) return first.slice(0, 128)
  }
  const real = headers.get('x-real-ip')?.trim()
  if (real) return real.slice(0, 128)
  return 'unknown'
}

function pruneBucket(map: Map<string, Bucket>, key: string, now: number, windowMs: number) {
  const b = map.get(key)
  if (!b) return
  if (b.blockedUntil && now >= b.blockedUntil && now - b.firstFailureAt > windowMs) {
    map.delete(key)
    return
  }
  if (!b.blockedUntil && now - b.firstFailureAt > windowMs) {
    map.delete(key)
  }
}

function checkBucket(
  map: Map<string, Bucket>,
  key: string,
  now: number,
  maxFailures: number,
  windowMs: number,
): RateLimitCheck {
  pruneBucket(map, key, now, windowMs)
  const b = map.get(key)
  if (!b) return { ok: true }
  if (b.blockedUntil && now < b.blockedUntil) {
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((b.blockedUntil - now) / 1000)),
      reason: map === ipBuckets ? 'ip' : 'email',
    }
  }
  if (b.failures >= maxFailures && now - b.firstFailureAt <= windowMs) {
    const retryAfterSec = Math.max(1, Math.ceil((b.firstFailureAt + windowMs - now) / 1000))
    return { ok: false, retryAfterSec, reason: map === ipBuckets ? 'ip' : 'email' }
  }
  return { ok: true }
}

export function checkLoginRateLimit(options: {
  ip: string
  email: string
  now?: number
  env?: RateLimitEnv
}): RateLimitCheck {
  const now = options.now ?? Date.now()
  const { maxFailures, windowMs, ipMaxFailures } = limits(options.env)
  const emailKey = `${options.ip}|${normalizeLoginEmail(options.email)}`
  const ipKey = options.ip || 'unknown'

  const emailCheck = checkBucket(emailBuckets, emailKey, now, maxFailures, windowMs)
  if (!emailCheck.ok) return { ...emailCheck, reason: 'email' }

  const ipCheck = checkBucket(ipBuckets, ipKey, now, ipMaxFailures, windowMs)
  if (!ipCheck.ok) return { ...ipCheck, reason: 'ip' }

  return { ok: true }
}

export function recordLoginFailure(options: {
  ip: string
  email: string
  now?: number
  env?: RateLimitEnv
}): RateLimitCheck {
  const now = options.now ?? Date.now()
  const { maxFailures, windowMs, ipMaxFailures } = limits(options.env)
  const emailKey = `${options.ip}|${normalizeLoginEmail(options.email)}`
  const ipKey = options.ip || 'unknown'

  const bump = (map: Map<string, Bucket>, key: string, max: number) => {
    pruneBucket(map, key, now, windowMs)
    let b = map.get(key)
    if (!b || now - b.firstFailureAt > windowMs) {
      b = { failures: 0, firstFailureAt: now, blockedUntil: 0 }
    }
    b.failures += 1
    if (b.failures >= max) {
      b.blockedUntil = now + COOLDOWN_MS
    }
    map.set(key, b)
  }

  bump(emailBuckets, emailKey, maxFailures)
  bump(ipBuckets, ipKey, ipMaxFailures)
  return checkLoginRateLimit(options)
}

/** Clear counters for this IP+email after a successful login. */
export function recordLoginSuccess(options: { ip: string; email: string }): void {
  const emailKey = `${options.ip}|${normalizeLoginEmail(options.email)}`
  emailBuckets.delete(emailKey)
}

/** Test helper — clears all buckets. */
export function resetLoginRateLimitStateForTests(): void {
  emailBuckets.clear()
  ipBuckets.clear()
}

/** Generic message — never reveals whether the account exists. */
export const LOGIN_RATE_LIMIT_MESSAGE =
  'Too many sign-in attempts. Please try again later.'
