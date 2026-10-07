import { SignJWT, jwtVerify, errors as JoseErrors } from 'jose'
import { resolveAuthSecret, type EnvLike } from './secrets'

const JWT_ALG = 'HS256' as const

export type SessionTokenClaims = {
  sub: string
  email?: string
  role?: string
  name?: string
}

function secretKey(env?: EnvLike) {
  return new TextEncoder().encode(resolveAuthSecret(env))
}

export async function signSessionToken(
  claims: {
    id: number | string
    email: string
    role: string
    name: string
  },
  options?: { expiresIn?: string | number; env?: EnvLike },
): Promise<string> {
  return new SignJWT({
    sub: String(claims.id),
    email: claims.email,
    role: claims.role,
    name: claims.name,
  })
    .setProtectedHeader({ alg: JWT_ALG })
    .setIssuedAt()
    .setExpirationTime(options?.expiresIn ?? '7d')
    .sign(secretKey(options?.env))
}

/**
 * Verify a CMS session JWT (signature, expiry, expected algorithm).
 * Returns null for invalid signature, malformed token, expired token, or missing secret.
 */
export async function verifySessionToken(
  token: string,
  env?: EnvLike,
): Promise<SessionTokenClaims | null> {
  if (!token || typeof token !== 'string') return null
  try {
    const { payload } = await jwtVerify(token, secretKey(env), {
      algorithms: [JWT_ALG],
    })
    if (!payload.sub) return null
    return {
      sub: String(payload.sub),
      email: typeof payload.email === 'string' ? payload.email : undefined,
      role: typeof payload.role === 'string' ? payload.role : undefined,
      name: typeof payload.name === 'string' ? payload.name : undefined,
    }
  } catch (err) {
    if (
      err instanceof JoseErrors.JWTExpired ||
      err instanceof JoseErrors.JWSSignatureVerificationFailed ||
      err instanceof JoseErrors.JWTInvalid ||
      err instanceof JoseErrors.JOSEError
    ) {
      return null
    }
    return null
  }
}
