/**
 * CMS role policy — deny by default.
 * Missing / blank / unknown roles are never privileged.
 * Only the explicit legacy alias `cms_admin` maps to `super_admin`.
 */

export const CMS_ROLE_ALLOWLIST = [
  'super_admin',
  'administrator',
  'editor',
  'translator',
  'viewer',
] as const

export type CmsRole = (typeof CMS_ROLE_ALLOWLIST)[number]

/** Stored legacy role name; treated as super_admin only when explicitly present. */
export const CMS_LEGACY_ADMIN_ROLE = 'cms_admin'

const ALLOWLIST = new Set<string>(CMS_ROLE_ALLOWLIST)

/**
 * Normalize a role for authorization.
 * Returns null for missing, blank, whitespace, or unknown values (never upgrades to admin).
 */
export function normalizeRole(role?: string | null): CmsRole | null {
  if (role == null) return null
  const trimmed = String(role).trim()
  if (!trimmed) return null
  if (trimmed === CMS_LEGACY_ADMIN_ROLE) return 'super_admin'
  if (ALLOWLIST.has(trimmed)) return trimmed as CmsRole
  return null
}

export function isCmsUser(role?: string | null): boolean {
  return normalizeRole(role) !== null
}

export function isSuperAdmin(role?: string | null): boolean {
  return normalizeRole(role) === 'super_admin'
}

/** Reject authentication/authorization when role is not a valid CMS role. */
export function requireCmsRole(role?: string | null): CmsRole {
  const normalized = normalizeRole(role)
  if (!normalized) {
    throw new Error('Invalid or missing CMS role')
  }
  return normalized
}

export function isAllowedCmsRole(role?: string | null): boolean {
  return normalizeRole(role) !== null
}
