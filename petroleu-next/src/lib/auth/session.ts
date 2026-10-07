import { cookies } from 'next/headers'
import bcrypt from 'bcryptjs'
import { findAll, findWhere } from '../storage/jsonStore'
import { signSessionToken, verifySessionToken } from './sessionToken'
import { isCmsUser, normalizeRole, requireCmsRole } from './roles'
import { resolveCookieSecure } from './cookieSecure'

export { resolveCookieSecure } from './cookieSecure'

export type CmsUser = {
  id: number
  name: string
  email: string
  passwordHash: string
  role: string
  isActive: boolean
  assignedMarkets?: string[] | null
  assignedLocales?: string[] | null
}

export { verifySessionToken } from './sessionToken'
export { normalizeRole, isCmsUser, requireCmsRole } from './roles'

const COOKIE = 'petroleu_cms_session'

export async function verifyPassword(plain: string, hash: string) {
  if (!plain || !hash || typeof hash !== 'string') return false
  try {
    return await bcrypt.compare(plain, hash)
  } catch {
    console.error('[cms] verifyPassword failed')
    return false
  }
}

export async function hashPassword(plain: string) {
  return bcrypt.hash(plain, 12)
}

export async function findUserByEmail(email: string) {
  const users = await findAll<CmsUser>('users')
  return users.find((u) => u.email.toLowerCase() === email.toLowerCase()) || null
}

export async function createSessionToken(
  user: CmsUser,
  options?: { expiresIn?: string | number },
) {
  const role = requireCmsRole(user.role)
  return signSessionToken(
    {
      id: user.id,
      email: user.email,
      role,
      name: user.name,
    },
    { expiresIn: options?.expiresIn },
  )
}

function cookieSecure() {
  return resolveCookieSecure()
}

function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true as const,
    sameSite: 'lax' as const,
    secure: cookieSecure(),
    path: '/',
    maxAge,
  }
}

export async function setSessionCookie(token: string) {
  const jar = await cookies()
  jar.set(COOKIE, token, sessionCookieOptions(60 * 60 * 24 * 7))
}

export async function clearSessionCookie() {
  const jar = await cookies()
  // Explicit expire with matching attributes so browsers reliably clear the cookie.
  jar.set(COOKIE, '', sessionCookieOptions(0))
}

export async function userFromToken(token: string): Promise<Omit<CmsUser, 'passwordHash'> | null> {
  try {
    const payload = await verifySessionToken(token)
    if (!payload) return null
    const id = Number(payload.sub)
    if (!Number.isFinite(id)) return null
    const users = await findWhere<CmsUser>('users', (u) => u.id === id && u.isActive && isCmsUser(u.role))
    const user = users[0]
    if (!user) return null
    const role = normalizeRole(user.role)
    if (!role) return null
    const { passwordHash, ...safe } = user
    void passwordHash
    return { ...safe, role }
  } catch {
    return null
  }
}

/**
 * Resolve CMS session from the HttpOnly cookie only.
 * Authorization: Bearer is intentionally not accepted (cookie-only production auth).
 */
export async function getSessionUser(
  _authHeader?: string | null,
): Promise<Omit<CmsUser, 'passwordHash'> | null> {
  void _authHeader
  const jar = await cookies()
  const token = jar.get(COOKIE)?.value
  if (!token) return null
  return userFromToken(token)
}
