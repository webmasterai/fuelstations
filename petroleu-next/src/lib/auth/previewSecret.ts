/**
 * CMS draft preview signing secret — distinct from CMS_AUTH_SECRET.
 * Never log the value.
 */

import { isProductionBuildPhase, isProductionRuntime, type EnvLike } from './secrets'

export type { EnvLike }

const MIN_PREVIEW_SECRET_LENGTH = 32
const DEFAULT_TTL_SECONDS = 900 // 15 minutes

const REJECTED_PREVIEW_SECRETS = new Set([
  'dev-only-change-me-petroleu-cms',
  'change-me-to-a-long-random-secret',
  'change-me-to-a-long-random-string',
  'replace-with-a-long-random-string',
])

export function getPreviewTtlSeconds(env: EnvLike = process.env): number {
  const raw = env.CMS_PREVIEW_TTL_SECONDS
  if (raw == null || String(raw).trim() === '') return DEFAULT_TTL_SECONDS
  const n = Number(raw)
  if (!Number.isFinite(n) || n < 60 || n > 86400) return DEFAULT_TTL_SECONDS
  return Math.floor(n)
}

export function resolvePreviewSecret(env: EnvLike = process.env): string {
  const secret = env.CMS_PREVIEW_SECRET?.trim()
  if (!secret) {
    throw new Error(
      'CMS_PREVIEW_SECRET must be set to a strong random value to use signed draft preview.',
    )
  }
  if (REJECTED_PREVIEW_SECRETS.has(secret)) {
    throw new Error('CMS_PREVIEW_SECRET uses a known insecure placeholder.')
  }
  if (secret.length < MIN_PREVIEW_SECRET_LENGTH) {
    throw new Error(`CMS_PREVIEW_SECRET must be at least ${MIN_PREVIEW_SECRET_LENGTH} characters.`)
  }
  const auth = env.CMS_AUTH_SECRET?.trim() || env.AUTH_SECRET?.trim()
  if (auth && secret === auth) {
    throw new Error('CMS_PREVIEW_SECRET must be distinct from CMS_AUTH_SECRET / AUTH_SECRET.')
  }
  return secret
}

/** Optional: only required when minting/verifying preview tokens, not at general boot. */
export function assertPreviewSecretConfigured(env: EnvLike = process.env): void {
  if (!isProductionRuntime(env) || isProductionBuildPhase(env)) {
    // Still validate if set; absence is OK until preview is used.
    if (env.CMS_PREVIEW_SECRET?.trim()) resolvePreviewSecret(env)
    return
  }
  // Production: do not require at boot — only when preview features are invoked.
}

export const PREVIEW_SECRET_MIN_LENGTH = MIN_PREVIEW_SECRET_LENGTH
export const PREVIEW_DEFAULT_TTL_SECONDS = DEFAULT_TTL_SECONDS
