/**
 * BUG-041 — server-side market/locale authorization for the Next.js JSON CMS.
 * Deny by default. Frontend workspace selection is not trustable.
 */

import { isSuperAdmin, normalizeRole } from './roles'

/** Canonical workspaces supported by the live CMS. */
export const VALID_LOCALES_BY_MARKET: Record<string, readonly string[]> = {
  pk: ['en-PK'],
  af: ['en-AF', 'fa-AF', 'ps-AF'],
  shared: ['en'],
}

export type ScopeUser = {
  role?: string | null
  assignedMarkets?: string[] | null
  assignedLocales?: string[] | null
  /** Laravel-style aliases occasionally present on serialized users */
  assigned_markets?: string[] | null
  assigned_locales?: string[] | null
}

export type AccessResult =
  | { ok: true }
  | { ok: false; status: 403 | 422; message: string }

function normalizeScopeList(value: unknown): string[] {
  if (value == null) return []
  if (!Array.isArray(value)) return []
  return value.map((v) => String(v).trim()).filter(Boolean)
}

export function userAssignedMarkets(user: ScopeUser): string[] {
  return normalizeScopeList(user.assignedMarkets ?? user.assigned_markets)
}

export function userAssignedLocales(user: ScopeUser): string[] {
  return normalizeScopeList(user.assignedLocales ?? user.assigned_locales)
}

export function isValidMarketLocalePair(
  market?: string | null,
  locale?: string | null,
): boolean {
  const m = String(market || '').trim()
  const l = String(locale || '').trim()
  if (!m || !l) return false
  const allowed = VALID_LOCALES_BY_MARKET[m]
  if (!allowed) return false
  return allowed.includes(l)
}

export function hasGlobalMarketLocaleAccess(user: ScopeUser): boolean {
  const role = normalizeRole(user.role)
  return role !== null && isSuperAdmin(role)
}

/**
 * Authorize a concrete market + locale workspace.
 * Explicit super_admin → all valid workspaces.
 * Missing assignments / invalid role → deny (never global).
 */
export function assertMarketLocaleAccess(
  user: ScopeUser,
  market?: string | null,
  locale?: string | null,
): AccessResult {
  const m = String(market ?? '').trim()
  const l = String(locale ?? '').trim()

  if (!m || !l) {
    return { ok: false, status: 403, message: 'Forbidden: market and locale scope required' }
  }

  if (!isValidMarketLocalePair(m, l)) {
    return { ok: false, status: 422, message: 'Invalid market/locale pair' }
  }

  if (hasGlobalMarketLocaleAccess(user)) {
    return { ok: true }
  }

  const role = normalizeRole(user.role)
  if (!role) {
    return { ok: false, status: 403, message: 'Forbidden: invalid role' }
  }

  const markets = userAssignedMarkets(user)
  const locales = userAssignedLocales(user)
  if (!markets.length || !locales.length) {
    return {
      ok: false,
      status: 403,
      message: 'Forbidden: missing market/locale assignments',
    }
  }

  if (!markets.includes(m)) {
    return { ok: false, status: 403, message: 'Forbidden: market not allowed' }
  }
  if (!locales.includes(l)) {
    return { ok: false, status: 403, message: 'Forbidden: locale not allowed' }
  }

  return { ok: true }
}

/** Market-only resources (e.g. media without locale_code). */
export function assertMarketAccess(user: ScopeUser, market?: string | null): AccessResult {
  const m = String(market ?? '').trim()
  if (!m) {
    return { ok: false, status: 403, message: 'Forbidden: market scope required' }
  }
  if (!(m in VALID_LOCALES_BY_MARKET)) {
    return { ok: false, status: 422, message: 'Invalid market' }
  }
  if (hasGlobalMarketLocaleAccess(user)) return { ok: true }

  const role = normalizeRole(user.role)
  if (!role) return { ok: false, status: 403, message: 'Forbidden: invalid role' }

  const markets = userAssignedMarkets(user)
  if (!markets.length) {
    return { ok: false, status: 403, message: 'Forbidden: missing market assignments' }
  }
  if (!markets.includes(m)) {
    return { ok: false, status: 403, message: 'Forbidden: market not allowed' }
  }
  return { ok: true }
}

export function recordMarket(record: Record<string, unknown> | null | undefined): string {
  if (!record) return ''
  return String(record.market_code ?? record.market ?? '').trim()
}

export function recordLocale(record: Record<string, unknown> | null | undefined): string {
  if (!record) return ''
  return String(record.locale_code ?? record.locale ?? '').trim()
}

/**
 * Authorize against a stored CMS record (never trust request body alone).
 * Rows with both market+locale require the pair; market-only rows check market.
 * Rows with neither market nor locale are denied (except handled separately).
 */
export function assertRecordMarketLocaleAccess(
  user: ScopeUser,
  record: Record<string, unknown> | null | undefined,
): AccessResult {
  if (!record) {
    return { ok: false, status: 403, message: 'Forbidden' }
  }
  const market = recordMarket(record)
  const locale = recordLocale(record)
  if (market && locale) return assertMarketLocaleAccess(user, market, locale)
  if (market) return assertMarketAccess(user, market)
  return { ok: false, status: 403, message: 'Forbidden: record missing market/locale scope' }
}

/** Filter list rows to those the user may see. */
export function filterRowsByMarketLocaleAccess<T extends Record<string, unknown>>(
  user: ScopeUser,
  rows: T[],
): T[] {
  if (hasGlobalMarketLocaleAccess(user)) return rows
  return rows.filter((row) => assertRecordMarketLocaleAccess(user, row).ok)
}

/**
 * When query asks for a workspace, deny before listing if unauthorized.
 * market-only query → market check; market+locale → pair check.
 */
export function assertQueryMarketLocaleAccess(
  user: ScopeUser,
  market: string | null | undefined,
  locale: string | null | undefined,
): AccessResult {
  const m = market?.trim() || ''
  const l = locale?.trim() || ''
  if (!m && !l) return { ok: true } // unscoped list → filtered later
  if (m && l) return assertMarketLocaleAccess(user, m, l)
  if (m) return assertMarketAccess(user, m)
  // locale without market — deny by default
  return { ok: false, status: 403, message: 'Forbidden: market scope required with locale' }
}

/** Prevent PATCH reassignment into an unauthorized workspace. */
export function assertPatchMarketLocaleAccess(
  user: ScopeUser,
  existing: Record<string, unknown>,
  patch: Record<string, unknown>,
): AccessResult {
  const current = assertRecordMarketLocaleAccess(user, existing)
  if (!current.ok) return current

  const nextMarket =
    patch.market_code !== undefined || patch.market !== undefined
      ? String(patch.market_code ?? patch.market ?? '').trim()
      : recordMarket(existing)
  const nextLocale =
    patch.locale_code !== undefined || patch.locale !== undefined
      ? String(patch.locale_code ?? patch.locale ?? '').trim()
      : recordLocale(existing)

  if (nextMarket && nextLocale) {
    return assertMarketLocaleAccess(user, nextMarket, nextLocale)
  }
  if (nextMarket) {
    return assertMarketAccess(user, nextMarket)
  }
  return { ok: false, status: 403, message: 'Forbidden: cannot clear market/locale scope' }
}
