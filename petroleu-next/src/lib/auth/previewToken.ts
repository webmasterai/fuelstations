import { SignJWT, jwtVerify, errors as JoseErrors } from 'jose'
import {
  getPreviewTtlSeconds,
  resolvePreviewSecret,
  type EnvLike,
} from './previewSecret'

export const PREVIEW_TOKEN_TYP = 'cms_draft_preview' as const

export const PREVIEW_RESOURCE_TYPES = [
  'page',
  'section',
  'blog-post',
  'navigation',
  'seo',
] as const

export type PreviewResourceType = (typeof PREVIEW_RESOURCE_TYPES)[number]

export type PreviewTokenClaims = {
  typ: typeof PREVIEW_TOKEN_TYP
  resource: PreviewResourceType
  id: string
  market: string
  locale: string
  exp: number
}

export type PreviewVerifyResult =
  | { ok: true; claims: PreviewTokenClaims }
  | { ok: false; reason: string }

function secretKey(env?: EnvLike) {
  return new TextEncoder().encode(resolvePreviewSecret(env))
}

export function isPreviewResourceType(value: unknown): value is PreviewResourceType {
  return (
    typeof value === 'string' &&
    (PREVIEW_RESOURCE_TYPES as readonly string[]).includes(value)
  )
}

export async function createPreviewToken(
  input: {
    resource: PreviewResourceType
    id: string | number
    market: string
    locale: string
  },
  options?: { ttlSeconds?: number; env?: EnvLike },
): Promise<{ token: string; expiresAt: number }> {
  const env = options?.env
  const ttl = options?.ttlSeconds ?? getPreviewTtlSeconds(env)
  const market = String(input.market || '').trim()
  const locale = String(input.locale || '').trim()
  const id = String(input.id).trim()
  if (!id || !market || !locale) {
    throw new Error('Preview token requires resource id, market, and locale')
  }
  if (!isPreviewResourceType(input.resource)) {
    throw new Error('Invalid preview resource type')
  }

  const expiresAt = Math.floor(Date.now() / 1000) + ttl
  const token = await new SignJWT({
    typ: PREVIEW_TOKEN_TYP,
    resource: input.resource,
    id,
    market,
    locale,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(secretKey(env))

  return { token, expiresAt }
}

/**
 * Verify signature, expiry, algorithm, and optional expected binding.
 * Never trusts caller-supplied resource fields over the token payload.
 */
export async function verifyPreviewToken(
  token: string,
  options?: {
    env?: EnvLike
    expect?: Partial<Pick<PreviewTokenClaims, 'resource' | 'id' | 'market' | 'locale'>>
  },
): Promise<PreviewVerifyResult> {
  if (!token || typeof token !== 'string') {
    return { ok: false, reason: 'missing token' }
  }
  try {
    const { payload } = await jwtVerify(token, secretKey(options?.env), {
      algorithms: ['HS256'],
    })
    if (payload.typ !== PREVIEW_TOKEN_TYP) {
      return { ok: false, reason: 'invalid token type' }
    }
    if (!isPreviewResourceType(payload.resource)) {
      return { ok: false, reason: 'invalid resource' }
    }
    const id = typeof payload.id === 'string' ? payload.id : ''
    const market = typeof payload.market === 'string' ? payload.market : ''
    const locale = typeof payload.locale === 'string' ? payload.locale : ''
    const exp = typeof payload.exp === 'number' ? payload.exp : 0
    if (!id || !market || !locale || !exp) {
      return { ok: false, reason: 'malformed token' }
    }

    const claims: PreviewTokenClaims = {
      typ: PREVIEW_TOKEN_TYP,
      resource: payload.resource,
      id,
      market,
      locale,
      exp,
    }

    const expect = options?.expect
    if (expect?.resource && expect.resource !== claims.resource) {
      return { ok: false, reason: 'resource mismatch' }
    }
    if (expect?.id != null && String(expect.id) !== claims.id) {
      return { ok: false, reason: 'id mismatch' }
    }
    if (expect?.market && expect.market !== claims.market) {
      return { ok: false, reason: 'market mismatch' }
    }
    if (expect?.locale && expect.locale !== claims.locale) {
      return { ok: false, reason: 'locale mismatch' }
    }

    return { ok: true, claims }
  } catch (err) {
    if (err instanceof JoseErrors.JWTExpired) {
      return { ok: false, reason: 'expired token' }
    }
    if (
      err instanceof JoseErrors.JWSSignatureVerificationFailed ||
      err instanceof JoseErrors.JWTInvalid ||
      err instanceof JoseErrors.JOSEError
    ) {
      return { ok: false, reason: 'invalid signature or malformed token' }
    }
    // Missing/weak secret → fail closed
    return { ok: false, reason: 'preview unavailable' }
  }
}
