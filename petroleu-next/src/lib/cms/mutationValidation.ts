/**
 * Deny-by-default helpers for CMS mutation privileged fields.
 */

const ALLOWED_STATUS = new Set(['draft', 'published', 'archived'])
/** Two-letter markets plus shared chrome market used by nav/settings. */
const MARKET_RE = /^(?:[a-z]{2}|shared)$/
const LOCALE_RE = /^[a-z]{2}(-[A-Za-z0-9]+)?$/
const NAV_LOCATIONS = new Set(['header', 'footer', 'mega', 'mobile', 'sidebar', 'announcement'])
const SETTINGS_TYPES = new Set(['string', 'number', 'boolean', 'json', 'text', 'url'])
const MAX_STRING = 10_000
const MAX_SLUG = 200
const MAX_SETTINGS_KEY = 120

/** Fields that must never be client-writable on content mutations. */
export const PROTECTED_MUTATION_FIELDS = new Set([
  'passwordHash',
  'password_hash',
  'id',
  'created_at',
  'updated_at',
  'path',
  'mime_type',
  'size',
  'filename',
])

export function isValidCmsId(raw: unknown): raw is number {
  const n = typeof raw === 'number' ? raw : Number(raw)
  return Number.isInteger(n) && n > 0 && n <= Number.MAX_SAFE_INTEGER
}

export function normalizeMarketCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const v = raw.trim().toLowerCase()
  if (!MARKET_RE.test(v)) return null
  return v
}

export function normalizeLocaleCode(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === '') return null
  if (typeof raw !== 'string') return null
  const v = raw.trim()
  if (!LOCALE_RE.test(v)) return null
  return v
}

/** Locale may be empty/null for market-wide settings. */
export function normalizeOptionalLocaleCode(raw: unknown): string | null | undefined {
  if (raw === undefined) return undefined
  if (raw === null || raw === '') return null
  return normalizeLocaleCode(raw)
}

export function normalizeNavLocation(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const v = raw.trim().toLowerCase()
  if (!NAV_LOCATIONS.has(v)) return null
  return v
}

export function normalizeSettingsType(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === '') return null
  if (typeof raw !== 'string') return null
  const v = raw.trim().toLowerCase()
  if (!SETTINGS_TYPES.has(v)) return null
  return v
}

export function normalizeSettingsKey(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const v = raw.trim().slice(0, MAX_SETTINGS_KEY)
  if (!v || !/^[a-zA-Z0-9_.-]+$/.test(v)) return null
  return v
}

export function assertNoProtectedFields(body: Record<string, unknown>): string | null {
  for (const key of Object.keys(body)) {
    if (PROTECTED_MUTATION_FIELDS.has(key)) return key
  }
  return null
}

export function normalizeStatus(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === '') return null
  if (typeof raw !== 'string') return null
  const v = raw.trim().toLowerCase()
  if (!ALLOWED_STATUS.has(v)) return null
  return v
}

export function clampString(raw: unknown, max = MAX_STRING): string | undefined {
  if (raw === undefined || raw === null) return undefined
  if (typeof raw !== 'string') return undefined
  return raw.length > max ? raw.slice(0, max) : raw
}

export function normalizeSlug(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const v = raw.trim().slice(0, MAX_SLUG)
  if (!v || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(v)) return null
  return v
}

/** Strip unexpected top-level keys; keep only allowlisted fields. */
export function pickAllowedFields<T extends Record<string, unknown>>(
  body: Record<string, unknown>,
  allowed: readonly string[],
): Partial<T> {
  const out: Record<string, unknown> = {}
  for (const key of allowed) {
    if (Object.prototype.hasOwnProperty.call(body, key)) {
      out[key] = body[key]
    }
  }
  return out as Partial<T>
}

export const SECTION_MUTATION_FIELDS = [
  'market_code',
  'locale_code',
  'page_slug',
  'section_key',
  'title',
  'description',
  'content',
  'data',
  'image_url',
  'image_alt',
  'image_media_id',
  'link_label',
  'link_url',
  'sort_order',
  'status',
  'is_enabled',
  'is_shared',
  'published_at',
] as const

export const BLOG_MUTATION_FIELDS = [
  'market_code',
  'locale_code',
  'title',
  'slug',
  'excerpt',
  'content',
  'cover_image_url',
  'cover_media_id',
  'author',
  'status',
  'published_at',
  'seo_title',
  'seo_description',
  'tags',
  'is_enabled',
] as const

export const PAGE_MUTATION_FIELDS = [
  'market_code',
  'locale_code',
  'slug',
  'title',
  'status',
  'is_enabled',
  'seo_title',
  'seo_description',
  'published_at',
  'template',
  'data',
] as const

export const NAVIGATION_MUTATION_FIELDS = [
  'market_code',
  'locale_code',
  'location',
  'label',
  'url',
  'parent_id',
  'sort_order',
  'is_enabled',
  'status',
  'is_shared',
] as const

export const SETTINGS_MUTATION_FIELDS = [
  'market_code',
  'locale_code',
  'key',
  'value',
  'type',
  'label',
  'grp',
  'is_shared',
] as const

export const SEO_MUTATION_FIELDS = [
  'market_code',
  'locale_code',
  'page_slug',
  'title',
  'description',
  'og_image',
  'canonical_url',
  'robots',
  'is_shared',
] as const

/** Media metadata edits only — binary/path fields are upload-controlled. */
export const MEDIA_MUTATION_FIELDS = [
  'alt_text',
  'caption',
  'title',
  'poster_url',
  'market_code',
  'locale_code',
] as const

export function sanitizeNavigationMutation(
  body: Record<string, unknown>,
  options?: { requireMarketLocale?: boolean },
): { ok: true; data: Record<string, unknown> } | { ok: false; message: string } {
  const protectedKey = assertNoProtectedFields(body)
  if (protectedKey) return { ok: false, message: `Field not allowed: ${protectedKey}` }
  const data = { ...pickAllowedFields(body, NAVIGATION_MUTATION_FIELDS) }
  if (options?.requireMarketLocale || data.market_code != null) {
    const market = normalizeMarketCode(data.market_code ?? body.market_code)
    if (!market) return { ok: false, message: 'Invalid market_code' }
    data.market_code = market
  }
  if (data.locale_code != null || (options?.requireMarketLocale && body.locale_code != null)) {
    const locale = normalizeLocaleCode(data.locale_code ?? body.locale_code)
    if (!locale) return { ok: false, message: 'Invalid locale_code' }
    data.locale_code = locale
  }
  if (data.location != null) {
    const loc = normalizeNavLocation(data.location)
    if (!loc) return { ok: false, message: 'Invalid location' }
    data.location = loc
  }
  if (data.status != null) {
    const s = normalizeStatus(data.status)
    if (!s) return { ok: false, message: 'Invalid status' }
    data.status = s
  }
  if (data.parent_id !== undefined && data.parent_id !== null && data.parent_id !== '') {
    if (!isValidCmsId(data.parent_id)) return { ok: false, message: 'Invalid parent_id' }
    data.parent_id = Number(data.parent_id)
  } else if (data.parent_id === '') {
    data.parent_id = null
  }
  if (data.sort_order !== undefined) {
    const n = Number(data.sort_order)
    if (!Number.isFinite(n) || n < -100000 || n > 100000) {
      return { ok: false, message: 'Invalid sort_order' }
    }
    data.sort_order = Math.trunc(n)
  }
  if (typeof data.label === 'string') data.label = data.label.slice(0, 500)
  if (typeof data.url === 'string') data.url = data.url.slice(0, 2000)
  return { ok: true, data }
}

export function sanitizeSettingsMutation(
  body: Record<string, unknown>,
): { ok: true; data: Record<string, unknown> } | { ok: false; message: string } {
  const protectedKey = assertNoProtectedFields(body)
  if (protectedKey) return { ok: false, message: `Field not allowed: ${protectedKey}` }
  const data = { ...pickAllowedFields(body, SETTINGS_MUTATION_FIELDS) }
  const market = normalizeMarketCode(data.market_code ?? body.market_code)
  if (!market) return { ok: false, message: 'Invalid market_code' }
  data.market_code = market
  if (data.locale_code !== undefined || body.locale_code !== undefined) {
    const locale = normalizeOptionalLocaleCode(data.locale_code ?? body.locale_code)
    if (locale === undefined) {
      /* omit */
    } else if (locale === null) {
      data.locale_code = null
    } else {
      data.locale_code = locale
    }
  }
  const key = normalizeSettingsKey(data.key ?? body.key)
  if (!key) return { ok: false, message: 'Invalid settings key' }
  data.key = key
  if (data.type != null) {
    const t = normalizeSettingsType(data.type)
    if (!t) return { ok: false, message: 'Invalid settings type' }
    data.type = t
  }
  if (typeof data.label === 'string') data.label = data.label.slice(0, 500)
  if (typeof data.grp === 'string') data.grp = data.grp.slice(0, 120)
  if (typeof data.value === 'string') data.value = data.value.slice(0, MAX_STRING)
  return { ok: true, data }
}

export function sanitizeMediaMutation(
  body: Record<string, unknown>,
): { ok: true; data: Record<string, unknown> } | { ok: false; message: string } {
  const protectedKey = assertNoProtectedFields(body)
  if (protectedKey) return { ok: false, message: `Field not allowed: ${protectedKey}` }
  // Also reject attempts to rewrite storage path/url via unexpected keys that were allowlisted away.
  if ('url' in body || 'path' in body || 'mime_type' in body || 'size' in body || 'filename' in body) {
    return { ok: false, message: 'Media binary fields cannot be updated via PUT' }
  }
  const data = { ...pickAllowedFields(body, MEDIA_MUTATION_FIELDS) }
  if (data.market_code != null) {
    const market = normalizeMarketCode(data.market_code)
    if (!market) return { ok: false, message: 'Invalid market_code' }
    data.market_code = market
  }
  if (data.locale_code != null) {
    const locale = normalizeLocaleCode(data.locale_code)
    if (!locale) return { ok: false, message: 'Invalid locale_code' }
    data.locale_code = locale
  }
  for (const key of ['alt_text', 'caption', 'title', 'poster_url'] as const) {
    if (typeof data[key] === 'string') {
      data[key] = (data[key] as string).slice(0, key === 'caption' ? 2000 : 500)
    }
  }
  return { ok: true, data }
}
