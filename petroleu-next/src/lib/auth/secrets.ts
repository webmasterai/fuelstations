/**
 * Auth secret / bootstrap credential policy.
 * Never log secret values. Production must fail closed when misconfigured.
 */

const MIN_AUTH_SECRET_LENGTH = 32
const MIN_ADMIN_PASSWORD_LENGTH = 12

/** Placeholder / previously shipped defaults — rejected at runtime. */
const REJECTED_AUTH_SECRETS = new Set([
  'dev-only-change-me-petroleu-cms',
  'change-me-to-a-long-random-secret',
  'change-me-to-a-long-random-string',
  'replace-with-a-long-random-string',
])

const REJECTED_ADMIN_PASSWORDS = new Set(['PetroleuAdmin123!'])

export type EnvLike = Record<string, string | undefined>

export function isProductionRuntime(env: EnvLike = process.env): boolean {
  return env.NODE_ENV === 'production'
}

export function isProductionBuildPhase(env: EnvLike = process.env): boolean {
  return env.NEXT_PHASE === 'phase-production-build'
}

function readAuthSecretRaw(env: EnvLike): string | undefined {
  const a = env.CMS_AUTH_SECRET?.trim()
  if (a) return a
  const b = env.AUTH_SECRET?.trim()
  if (b) return b
  return undefined
}

export function isRejectedAuthSecret(value: string): boolean {
  return REJECTED_AUTH_SECRETS.has(value)
}

export function isRejectedAdminPassword(value: string): boolean {
  return REJECTED_ADMIN_PASSWORDS.has(value)
}

/**
 * Resolve the JWT/session signing secret.
 * No hardcoded fallback. Throws a safe error when missing/weak.
 */
export function resolveAuthSecret(env: EnvLike = process.env): string {
  const secret = readAuthSecretRaw(env)
  if (!secret) {
    throw new Error(
      'CMS_AUTH_SECRET (or AUTH_SECRET) must be set to a strong random value. Authentication cannot start without it.',
    )
  }
  if (isRejectedAuthSecret(secret)) {
    throw new Error(
      'CMS_AUTH_SECRET (or AUTH_SECRET) uses a known insecure placeholder. Set a unique strong secret.',
    )
  }
  if (secret.length < MIN_AUTH_SECRET_LENGTH) {
    throw new Error(
      `CMS_AUTH_SECRET (or AUTH_SECRET) must be at least ${MIN_AUTH_SECRET_LENGTH} characters.`,
    )
  }
  return secret
}

/** Fail closed for production runtime (not during `next build`). */
export function assertProductionAuthSecret(env: EnvLike = process.env): void {
  if (!isProductionRuntime(env) || isProductionBuildPhase(env)) return
  resolveAuthSecret(env)
}

export type BootstrapPasswordResult =
  | { ok: true; password: string }
  | { ok: false; reason: string }

/**
 * Bootstrap admin password: env only, never a code default.
 * Production: missing/insecure password is a hard failure reason.
 */
export function resolveBootstrapAdminPassword(env: EnvLike = process.env): BootstrapPasswordResult {
  const password = env.CMS_ADMIN_PASSWORD
  if (password == null || String(password).length === 0) {
    return { ok: false, reason: 'CMS_ADMIN_PASSWORD missing' }
  }
  if (isRejectedAdminPassword(password)) {
    return { ok: false, reason: 'CMS_ADMIN_PASSWORD is a known insecure default' }
  }
  if (password.length < MIN_ADMIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      reason: `CMS_ADMIN_PASSWORD too short (min ${MIN_ADMIN_PASSWORD_LENGTH})`,
    }
  }
  return { ok: true, password }
}

export const AUTH_SECRET_MIN_LENGTH = MIN_AUTH_SECRET_LENGTH
export const ADMIN_PASSWORD_MIN_LENGTH = MIN_ADMIN_PASSWORD_LENGTH
