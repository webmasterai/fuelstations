import { NextRequest, NextResponse } from 'next/server'
import { ensureSeedData } from '@/lib/storage/ensureSeed'
import {
  findAll,
  findById,
  findWhere,
  createRow,
  updateRow,
  deleteRow,
  replaceAll,
} from '@/lib/storage/jsonStore'
import {
  findUserByEmail,
  verifyPassword,
  createSessionToken,
  setSessionCookie,
  clearSessionCookie,
  getSessionUser,
  isCmsUser,
  normalizeRole,
} from '@/lib/auth/session'
import { isSuperAdmin } from '@/lib/auth/roles'
import {
  assertMarketLocaleAccess,
  assertMarketAccess,
  assertRecordMarketLocaleAccess,
  assertQueryMarketLocaleAccess,
  assertPatchMarketLocaleAccess,
  filterRowsByMarketLocaleAccess,
  hasGlobalMarketLocaleAccess,
  type AccessResult,
} from '@/lib/auth/marketLocaleAccess'
import {
  createPreviewToken,
  verifyPreviewToken,
  isPreviewResourceType,
  type PreviewResourceType,
} from '@/lib/auth/previewToken'
import { isPubliclyVisibleRecord } from '@/lib/cms/publishedOnly'
import { normalizeInquiryInput, normalizeInquiryRead } from '@/lib/inquiries/normalize'
import {
  isEditorialPlaceholderText,
  scrubEditorialPlaceholders,
} from '@/lib/cms/editorialPlaceholders'
import {
  getMarketPricing,
  getPublicMarketPricingMeta,
  getPublicPricingPlans,
  saveMarketPricing,
  type MarketPricing,
} from '@/lib/cms/marketPricing'
import {
  validateUploadFileName,
  validateUploadBuffer,
  isPathInsideUploadRoot,
} from '@/lib/media/uploadSecurity'
import {
  pickAllowedFields,
  normalizeStatus,
  normalizeMarketCode,
  normalizeLocaleCode,
  SECTION_MUTATION_FIELDS,
  BLOG_MUTATION_FIELDS,
  PAGE_MUTATION_FIELDS,
  SEO_MUTATION_FIELDS,
  isValidCmsId,
  sanitizeNavigationMutation,
  sanitizeSettingsMutation,
  sanitizeMediaMutation,
} from '@/lib/cms/mutationValidation'
import { ADMIN_PASSWORD_MIN_LENGTH } from '@/lib/auth/secrets'
import {
  checkLoginRateLimit,
  recordLoginFailure,
  recordLoginSuccess,
  clientIpFromHeaders,
  LOGIN_RATE_LIMIT_MESSAGE,
} from '@/lib/auth/loginRateLimit'
import {
  PREVIEW_REFERRER_POLICY,
  redactPreviewTokenInText,
  previewTokenLogSafe,
} from '@/lib/auth/previewLogSafe'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function withCmsCacheHeaders(res: NextResponse, extra?: Record<string, string>) {
  // Public + admin CMS JSON must reflect Publish immediately (no Next/CDN stale HTML/JSON).
  res.headers.set('Cache-Control', 'private, no-store, must-revalidate')
  if (extra) {
    for (const [k, v] of Object.entries(extra)) res.headers.set(k, v)
  }
  return res
}

function ok(data: unknown = null, message = 'OK', status = 200) {
  return withCmsCacheHeaders(
    NextResponse.json({ success: true, message, data }, { status }),
  )
}

function fail(
  message: string,
  status = 400,
  errors: unknown = null,
  extra: Record<string, unknown> = {},
) {
  return withCmsCacheHeaders(
    NextResponse.json(
      {
        success: false,
        message,
        errors,
        data: null,
        ...extra,
      },
      { status },
    ),
  )
}

/** Safe error payload for unexpected storage/handler failures (no secrets/paths). */
function failUnexpected(err: unknown, code: string) {
  console.error(`[cms] ${code}`, err)
  return fail('An unexpected error occurred', 500, null, { code })
}

type Section = {
  id: number
  market_code: string
  locale_code: string
  page_slug: string
  section_key: string
  title?: string
  description?: string
  content?: string
  data?: Record<string, unknown>
  image_url?: string
  image_alt?: string
  image_media_id?: number | string | null
  link_label?: string
  link_url?: string
  sort_order?: number
  status?: string
  is_enabled?: boolean
  is_shared?: boolean
}

type MediaRow = {
  id: number
  url?: string
  alt_text?: string
  source_key?: string
  key?: string
  filename?: string
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

/** Resolve a usable public image URL from section columns, data blob, or Media Library.
 * Schema-aware by section_key:
 * - logo / feature:card / heading:logos → image_url only (never dashboard_image_url)
 * - hero / heading:mobile / demo:* → image_url, then dashboard_image_url
 * - other → image_url, then dashboard_image_url
 */
function resolveSectionImageUrl(
  s: Section,
  mediaById?: Map<number, MediaRow>,
  mediaByKey?: Map<string, MediaRow>,
): string | null {
  const data = (s.data && typeof s.data === 'object' && !Array.isArray(s.data) ? s.data : {}) as Record<
    string,
    unknown
  >
  const key = String(s.section_key || '')
  const blockDashboardAlias =
    key === 'logo' || key === 'feature:card' || key === 'heading:logos' || key === 'stat'

  const primary =
    asNonEmptyString(s.image_url) ||
    asNonEmptyString(data.image_url) ||
    asNonEmptyString(data.imageUrl) ||
    asNonEmptyString(data.image) ||
    asNonEmptyString(data.thumbnail) ||
    asNonEmptyString(data.mediaUrl)
  if (primary) return primary

  if (!blockDashboardAlias) {
    const dash =
      asNonEmptyString(data.dashboard_image_url) || asNonEmptyString(data.dashboardImageUrl)
    if (dash) return dash
  }

  const mediaIdRaw = s.image_media_id ?? data.image_media_id
  const mediaId = mediaIdRaw != null && mediaIdRaw !== '' ? Number(mediaIdRaw) : NaN
  if (Number.isFinite(mediaId) && mediaById?.has(mediaId)) {
    return asNonEmptyString(mediaById.get(mediaId)?.url)
  }

  const mediaKey =
    asNonEmptyString(data.image_media_key) ||
    asNonEmptyString(data.media_key) ||
    asNonEmptyString(data.source_key)
  if (mediaKey && mediaByKey?.has(mediaKey)) {
    return asNonEmptyString(mediaByKey.get(mediaKey)?.url)
  }

  return null
}

function ctx(req: NextRequest) {
  const market = req.nextUrl.searchParams.get('market') || 'pk'
  const locale =
    req.nextUrl.searchParams.get('locale') || (market === 'af' ? 'fa-AF' : 'en-PK')
  return { market, locale }
}

function fallbackChain(market: string, locale: string) {
  if (market === 'af') return [{ market, locale }]
  return [
    { market, locale },
    { market: 'shared', locale },
  ]
}

function sectionData(
  s: Section,
  mediaById?: Map<number, MediaRow>,
  mediaByKey?: Map<string, MediaRow>,
) {
  const data = (s.data && typeof s.data === 'object' && !Array.isArray(s.data) ? s.data : {}) as Record<
    string,
    unknown
  >
  const primary =
    (s.link_label && String(s.link_label)) ||
    (typeof data.cta_text === 'string' && data.cta_text) ||
    (typeof data.primary_button === 'string' && data.primary_button) ||
    (typeof data.primaryButton === 'string' && data.primaryButton) ||
    null
  const secondary =
    (typeof data.cta2_text === 'string' && data.cta2_text) ||
    (typeof data.secondary_button === 'string' && data.secondary_button) ||
    (typeof data.secondaryButton === 'string' && data.secondaryButton) ||
    null
  const imageUrl = resolveSectionImageUrl(s, mediaById, mediaByKey)
  const imageMediaId = s.image_media_id ?? data.image_media_id ?? null

  let title = s.title
  let description = s.description
  // Corrupted heading:pricing used FAQ/plan note as title — never surface that as section H2
  if (s.section_key === 'heading:pricing' && typeof title === 'string') {
    const looksLikePlanNote =
      title.includes('Plans are available monthly and yearly') ||
      title.includes('پلان‌ها ماهانه و سالانه') ||
      title.includes('پلانونه میاشتني او کلني') ||
      (description &&
        typeof description === 'string' &&
        title.trim() === description.trim() &&
        (title.includes('monthly') ||
          title.includes('سالانه') ||
          title.includes('کلني') ||
          title.includes('Contact sales') ||
          title.includes('فروش') ||
          title.includes('پلور')))
    if (looksLikePlanNote) {
      const locale = String(s.locale_code || '')
      if (locale === 'fa-AF') {
        title = 'قیمت‌گذاری ساده و شفاف'
        description = 'پلانی را انتخاب کنید که با پمپ تیل شما سازگار باشد. همه پلان‌ها ۱۴ روز آزمایش رایگان دارند.'
      } else if (locale === 'ps-AF') {
        title = 'ساده او روڼ بیه‌ډول'
        description = 'هغه پلان وټاکئ چې ستاسو د سون توکو پمپ سره سمون لري. ټول پلانونه ۱۴ ورځنی وړیا ازموینه لري.'
      } else {
        title = 'Simple, Transparent Pricing'
        description =
          'Choose the plan that fits your fuel station. All plans include a 14-day free trial.'
      }
    }
  }

  // Never expose editorial translation placeholders on the public API
  if (isEditorialPlaceholderText(title) || data.translation_required === true) {
    title = undefined
  }
  if (isEditorialPlaceholderText(description) || data.translation_required === true) {
    description = undefined
  }

  return scrubEditorialPlaceholders({
    id: s.id,
    ...data,
    title: title ?? null,
    heading: title ?? null,
    description: description ?? null,
    subheading: description ?? null,
    content: isEditorialPlaceholderText(s.content) ? null : s.content,
    image_url: imageUrl,
    imageUrl: imageUrl,
    image: imageUrl,
    // Only echo dashboard_image_url for sections that use dashboard imagery
    ...(String(s.section_key || '') === 'logo' ||
    String(s.section_key || '') === 'feature:card' ||
    String(s.section_key || '') === 'heading:logos' ||
    String(s.section_key || '') === 'stat'
      ? {}
      : { dashboard_image_url: imageUrl }),
    image_alt: s.image_alt || (typeof data.image_alt === 'string' ? data.image_alt : null),
    image_media_id: imageMediaId,
    sort_order: s.sort_order,
    section_key: s.section_key,
    page_slug: s.page_slug,
    market_code: s.market_code,
    locale_code: s.locale_code,
    translation_required: false,
    link_label: primary,
    link_url: s.link_url || (typeof data.cta_link === 'string' ? data.cta_link : null) || null,
    cta_text: primary,
    cta_link: s.link_url || (typeof data.cta_link === 'string' ? data.cta_link : null) || null,
    cta2_text: secondary,
    primary_button: primary,
    primaryButton: primary,
    secondary_button: secondary,
    secondaryButton: secondary,
  })
}

async function loadMediaIndexes() {
  const rows = await findAll<MediaRow>('media')
  const mediaById = new Map<number, MediaRow>()
  const mediaByKey = new Map<string, MediaRow>()
  for (const row of rows) {
    if (row?.id != null) mediaById.set(Number(row.id), row)
    const key = asNonEmptyString(row.source_key) || asNonEmptyString(row.key)
    if (key) mediaByKey.set(key, row)
  }
  return { mediaById, mediaByKey }
}

function hasImageUrl(item: Record<string, unknown> | null | undefined) {
  if (!item) return false
  return Boolean(
    asNonEmptyString(item.image_url) ||
      asNonEmptyString(item.imageUrl) ||
      asNonEmptyString(item.image),
  )
}

/** Fill missing feature-card images from the bound Home cards (same CMS Features editor).
 * Prefer stable identity: title match, then image_media_key / feature mockup key — never sort-only.
 */
function enrichFeatureCardsFromHome(
  pageItems: Record<string, unknown>[],
  homeItems: Record<string, unknown>[],
) {
  if (!pageItems.length || !homeItems.length) return pageItems
  const byTitle = new Map<string, Record<string, unknown>>()
  const byMediaKey = new Map<string, Record<string, unknown>>()
  for (const home of homeItems) {
    const title = asNonEmptyString(home.title)
    if (title) byTitle.set(title.toLowerCase(), home)
    const data =
      home.data && typeof home.data === 'object' && !Array.isArray(home.data)
        ? (home.data as Record<string, unknown>)
        : {}
    const mediaKey =
      asNonEmptyString(data.image_media_key) ||
      asNonEmptyString(data.media_key) ||
      asNonEmptyString(data.source_key)
    if (mediaKey) byMediaKey.set(mediaKey, home)
  }
  return pageItems.map((item) => {
    if (hasImageUrl(item)) return item
    const title = asNonEmptyString(item.title)
    const data =
      item.data && typeof item.data === 'object' && !Array.isArray(item.data)
        ? (item.data as Record<string, unknown>)
        : {}
    const mediaKey =
      asNonEmptyString(data.image_media_key) ||
      asNonEmptyString(data.media_key) ||
      asNonEmptyString(data.source_key)
    const donor =
      (title && byTitle.get(title.toLowerCase())) ||
      (mediaKey && byMediaKey.get(mediaKey)) ||
      undefined
    if (!donor || !hasImageUrl(donor)) return item
    const imageUrl =
      asNonEmptyString(donor.image_url) ||
      asNonEmptyString(donor.imageUrl) ||
      asNonEmptyString(donor.image)
    return {
      ...item,
      image_url: imageUrl,
      imageUrl: imageUrl,
      image: imageUrl,
      image_alt: asNonEmptyString(item.image_alt) || asNonEmptyString(donor.image_alt) || title,
    }
  })
}

function isValidTestimonial(item: Record<string, unknown>) {
  const name = String(item.name || item.author_name || item.title || '').trim()
  const content = String(item.content || item.quote || item.body || item.description || '').trim()
  if (!name || !content) return false
  if (content === '""' || content === "''" || content === '?') return false
  return true
}

function normalizeTestimonialItem(
  item: Record<string, unknown>,
  sectionId: number,
  index: number,
  sortBase: number,
) {
  return {
    id: `${sectionId}-${index}`,
    name: String(item.name || item.author_name || item.title || '').trim(),
    role: String(item.role || item.author_role || item.link_label || '').trim(),
    city: String(item.city || item.author_company || '').trim(),
    rating: Number(item.rating) || 5,
    date: String(item.date || item.review_date || '').trim(),
    content: String(item.content || item.quote || item.body || item.description || '').trim(),
    sort_order: sortBase * 100 + index,
  }
}

/** Exact market+locale only — never re-inject shared/other-locale rows after CMS deletes. */
async function listTestimonials(market: string, locale: string) {
  const all = await findAll<Section>('sections')
  const batch = all
    .filter(
      (s) =>
        s.page_slug === 'home' &&
        s.section_key === 'testimonial' &&
        s.market_code === market &&
        s.locale_code === locale &&
        isPubliclyVisibleRecord(s),
    )
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))

  if (!batch.length) return []

  const fromArrays: ReturnType<typeof normalizeTestimonialItem>[] = []
  const fromSingles: ReturnType<typeof normalizeTestimonialItem>[] = []

  for (const s of batch) {
    const sortBase = Number(s.sort_order) || 0
    if (Array.isArray(s.data) && s.data.length) {
      s.data.forEach((raw, i) => {
        const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
        if (!isValidTestimonial(item)) return
        fromArrays.push(normalizeTestimonialItem(item, s.id, i, sortBase))
      })
    } else {
      const flat = {
        ...((s.data && typeof s.data === 'object' && !Array.isArray(s.data) ? s.data : {}) as Record<
          string,
          unknown
        >),
        title: s.title,
        description: s.description,
        content: s.content,
        link_label: s.link_label,
      }
      if (!isValidTestimonial(flat)) continue
      fromSingles.push(normalizeTestimonialItem(flat, s.id, 0, sortBase))
    }
  }

  return fromArrays.length ? fromArrays : fromSingles
}

async function listSections(market: string, locale: string, pageSlug: string, sectionKey: string) {
  const all = await findAll<Section>('sections')
  const { mediaById, mediaByKey } = await loadMediaIndexes()
  const batch = all
    .filter(
      (s) =>
        s.page_slug === pageSlug &&
        s.section_key === sectionKey &&
        s.market_code === market &&
        s.locale_code === locale &&
        isPubliclyVisibleRecord(s),
    )
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
  return batch.map((s) => sectionData(s, mediaById, mediaByKey))
}

/** All published sections for a page (any section_key), ordered by sort_order. */
async function listPageSections(market: string, locale: string, pageSlug: string) {
  const all = await findAll<Section>('sections')
  const { mediaById, mediaByKey } = await loadMediaIndexes()
  const batch = all
    .filter(
      (s) =>
        s.page_slug === pageSlug &&
        s.market_code === market &&
        s.locale_code === locale &&
        isPubliclyVisibleRecord(s),
    )
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
  return batch.map((s) => ({
    ...sectionData(s, mediaById, mediaByKey),
    section_key: s.section_key,
    page_slug: s.page_slug,
  }))
}

const PREVIEW_COLLECTION: Record<PreviewResourceType, string> = {
  page: 'pages',
  section: 'sections',
  'blog-post': 'blog-posts',
  navigation: 'navigation',
  seo: 'seo',
}

async function loadPreviewRecord(resource: PreviewResourceType, id: string) {
  return findById<{ id: string | number } & Record<string, unknown>>(
    PREVIEW_COLLECTION[resource],
    id,
  )
}

async function requireAdmin(_req?: NextRequest) {
  void _req
  // Cookie-only session (HttpOnly). Bearer Authorization is not accepted.
  const user = await getSessionUser()
  if (!user || !isCmsUser(user.role)) return null
  return user
}

function accessDenied(access: Extract<AccessResult, { ok: false }>) {
  return fail(access.message, access.status)
}

/** Content collections that carry market_code / locale_code. */
const SCOPED_COLLECTIONS = new Set([
  'pages',
  'sections',
  'navigation',
  'settings',
  'seo',
  'media',
  'inquiries',
  'blog-posts',
  'blog-categories',
])

export async function GET(
  req: NextRequest,
  ctxParams: { params: Promise<{ path?: string[] }> },
) {
  await ensureSeedData()
  const { path = [] } = await ctxParams.params
  const parts = path
  const join = parts.join('/')
  const { market, locale } = ctx(req)

  // Signed draft preview (public URL + cryptographic token). Never serves drafts without a valid token.
  if (join === 'draft-preview') {
    const token = req.nextUrl.searchParams.get('token') || ''
    // Never log full preview tokens (query strings may appear in error contexts).
    if (!token) {
      console.warn('[cms] draft-preview rejected', { reason: 'missing token' })
    }
    const verified = await verifyPreviewToken(token)
    if (!verified.ok) {
      console.warn('[cms] draft-preview rejected', {
        reason: verified.reason,
        token: previewTokenLogSafe(token),
        path: redactPreviewTokenInText(req.nextUrl.pathname + req.nextUrl.search),
      })
      return withCmsCacheHeaders(fail('Forbidden: invalid or missing preview token', 403), {
        'Referrer-Policy': PREVIEW_REFERRER_POLICY,
      })
    }
    const { claims } = verified
    const row = await loadPreviewRecord(claims.resource, claims.id)
    if (!row) {
      return withCmsCacheHeaders(fail('Not found', 404), {
        'Referrer-Policy': PREVIEW_REFERRER_POLICY,
      })
    }
    const rowMarket = String(row.market_code ?? row.market ?? '').trim()
    const rowLocale = String(row.locale_code ?? row.locale ?? '').trim()
    if (rowMarket !== claims.market || rowLocale !== claims.locale) {
      return withCmsCacheHeaders(
        fail('Forbidden: preview token does not match record scope', 403),
        { 'Referrer-Policy': PREVIEW_REFERRER_POLICY },
      )
    }
    // Optional expect re-check against query (if present) to reject URL tampering
    const qMarket = req.nextUrl.searchParams.get('market')
    const qLocale = req.nextUrl.searchParams.get('locale')
    const qId = req.nextUrl.searchParams.get('id')
    const qResource = req.nextUrl.searchParams.get('resource')
    if (qMarket && qMarket !== claims.market) {
      return withCmsCacheHeaders(fail('Forbidden: market mismatch', 403), {
        'Referrer-Policy': PREVIEW_REFERRER_POLICY,
      })
    }
    if (qLocale && qLocale !== claims.locale) {
      return withCmsCacheHeaders(fail('Forbidden: locale mismatch', 403), {
        'Referrer-Policy': PREVIEW_REFERRER_POLICY,
      })
    }
    if (qId && String(qId) !== claims.id) {
      return withCmsCacheHeaders(fail('Forbidden: id mismatch', 403), {
        'Referrer-Policy': PREVIEW_REFERRER_POLICY,
      })
    }
    if (qResource && qResource !== claims.resource) {
      return withCmsCacheHeaders(fail('Forbidden: resource mismatch', 403), {
        'Referrer-Policy': PREVIEW_REFERRER_POLICY,
      })
    }

    let payload: unknown = row
    if (claims.resource === 'section') {
      const { mediaById, mediaByKey } = await loadMediaIndexes()
      payload = {
        ...row,
        public_payload: sectionData(row as unknown as Section, mediaById, mediaByKey),
        draft_preview: true,
      }
    } else {
      payload = { ...row, draft_preview: true }
    }
    return withCmsCacheHeaders(ok(payload, 'Draft preview'), {
      'Referrer-Policy': PREVIEW_REFERRER_POLICY,
    })
  }

  // Public
  if (join === 'markets') {
    const rows = await findAll<{ code: string; is_active?: boolean }>('markets')
    return ok(rows.filter((m) => m.is_active !== false && m.code !== 'shared'))
  }
  if (parts[0] === 'hero' && parts[1]) {
    const list = await listSections(market, locale, parts[1], 'hero')
    const hero = list[0] || null
    // Scrubbed editorial placeholders leave empty title — treat as missing for public
    if (hero && !hero.title && !hero.heading) return ok(null)
    return ok(hero)
  }
  if (join === 'features') {
    const page = req.nextUrl.searchParams.get('page') || 'home'
    const type = req.nextUrl.searchParams.get('type') || 'card'
    const items = await listSections(market, locale, page, `feature:${type}`)
    // CMS Sections → Features edits home cards; /features may have a duplicate page_slug=features set.
    // If those rows lack image_url, fill from the bound Home feature cards (no content mutation).
    if (page === 'features' && type === 'card') {
      const missing = items.filter((item) => !hasImageUrl(item as Record<string, unknown>)).length
      if (missing > 0) {
        const homeCards = await listSections(market, locale, 'home', 'feature:card')
        return ok(
          enrichFeatureCardsFromHome(
            items as Record<string, unknown>[],
            homeCards as Record<string, unknown>[],
          ),
        )
      }
    }
    return ok(items)
  }
  if (join === 'logos') return ok(await listSections(market, locale, 'home', 'logo'))
  if (join === 'testimonials') return ok(await listTestimonials(market, locale))
  // Market-level prices + locale copy (AF EN/Dari/Pashto share `af` amounts).
  if (join === 'pricing') return ok(await getPublicPricingPlans(market, locale))
  if (join === 'market-pricing') return ok(await getPublicMarketPricingMeta(market))
  if (join === 'faq' || join === 'faqs') {
    const page = req.nextUrl.searchParams.get('page') || 'home'
    return ok(await listSections(market, locale, page, 'faq'))
  }
  if (join === 'stats') return ok(await listSections(market, locale, 'home', 'stat'))
  if (join === 'team') return ok(await listSections(market, locale, 'about', 'team'))
  if (parts[0] === 'cta' && parts[1]) {
    const list = await listSections(market, locale, parts[1], 'cta')
    return ok(list[0] || null)
  }
  if (join === 'settings') {
    const rows = await findAll<{ market_code: string; locale_code?: string; key: string; value: string }>('settings')
    const map: Record<string, string> = {}
    for (const step of fallbackChain(market, locale)) {
      for (const r of rows) {
        if (r.market_code === step.market && (!r.locale_code || r.locale_code === step.locale)) {
          if (map[r.key] === undefined) map[r.key] = r.value
        }
      }
    }
    return ok(map)
  }
  if (join === 'mission-values') return ok(await listSections(market, locale, 'about', 'mission-value'))
  if (join === 'how-it-works') return ok(await listSections(market, locale, 'home', 'how-it-works'))
  if (join === 'company-story') {
    const list = await listSections(market, locale, 'about', 'company-story')
    return ok(list[0] || null)
  }
  if (join === 'industries') {
    const home = await listSections(market, locale, 'home', 'industry')
    if (home.length) return ok(home)
    const cards = await listSections(market, locale, 'industries', 'industry-card')
    if (cards.length) return ok(cards)
    return ok(await listSections(market, locale, 'industries', 'industry'))
  }
  if (join === 'mobile-features') return ok(await listSections(market, locale, 'home', 'mobile-feature'))
  if (join === 'analytics-cards') {
    const home = await listSections(market, locale, 'home', 'analytics-card')
    if (home.length) return ok(home)
    return ok(await listSections(market, locale, 'analytics', 'analytics-card'))
  }
  if (join === 'why-choose-reasons') return ok(await listSections(market, locale, 'home', 'why-choose'))
  if (join === 'supported-brands') return ok(await listSections(market, locale, 'home', 'supported-brand'))
  if (parts[0] === 'section-heading' && parts[1]) {
    const page = req.nextUrl.searchParams.get('page') || 'home'
    const list = await listSections(market, locale, page, `heading:${parts[1]}`)
    return ok(list[0] || null)
  }
  // Site chrome: Header / Footer (page_slug=layout)
  if (parts[0] === 'layout' && (parts[1] === 'header' || parts[1] === 'footer')) {
    const list = await listSections(market, locale, 'layout', parts[1])
    return ok(list[0] || null)
  }
  if (parts[0] === 'demo-block' && parts[1]) {
    const list = await listSections(market, locale, 'home', `demo:${parts[1]}`)
    return ok(list[0] || null)
  }
  if (parts[0] === 'page-cards' && parts[1]) {
    return ok(await listSections(market, locale, parts[1], 'page-card'))
  }
  if (parts[0] === 'legal-pages' && parts[1]) {
    const list = await listSections(market, locale, 'legal', parts[1])
    return ok(list[0] || null)
  }
  // Full page payload for CMS-driven pages (meta + all published sections).
  if (parts[0] === 'page' && parts[1]) {
    const slug = parts[1]
    const pages = await findAll<{
      id: number
      market_code: string
      locale_code: string
      slug: string
      title?: string
      description?: string
      frontend_path?: string
      template?: string
      status?: string
      is_enabled?: boolean
    }>('pages')
    let pageMeta: (typeof pages)[0] | null = null
    for (const step of fallbackChain(market, locale)) {
      if (market === 'af' && step.market !== 'af') continue
      const hit = pages.find(
        (p) =>
          p.slug === slug &&
          p.market_code === step.market &&
          p.locale_code === step.locale &&
          isPubliclyVisibleRecord(p),
      )
      if (hit) {
        pageMeta = hit
        break
      }
    }
    const sections = await listPageSections(market, locale, slug)
    // No stub title=slug: missing pages return page:null so clients can 404
    // instead of rendering the raw slug as an H1.
    return ok({
      page: pageMeta
        ? {
            id: pageMeta.id,
            slug: pageMeta.slug,
            title: pageMeta.title,
            description: pageMeta.description,
            frontend_path: pageMeta.frontend_path,
            template: pageMeta.template || 'default',
          }
        : null,
      sections,
    })
  }
  if (parts[0] === 'page-sections' && parts[1]) {
    return ok(await listPageSections(market, locale, parts[1]))
  }
  if (join === 'navigation') {
    const location = req.nextUrl.searchParams.get('location') || 'header'
    const rows = await findAll<{
      market_code: string
      locale_code: string
      location: string
      status?: string
      is_enabled?: boolean
      sort_order?: number
    }>('navigation')
    const batch = rows
      .filter(
        (r) =>
          r.market_code === market &&
          r.locale_code === locale &&
          r.location === location &&
          isPubliclyVisibleRecord(r),
      )
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
    return ok(batch)
  }
  if (join === 'seo') {
    const p = req.nextUrl.searchParams.get('path') || '/'
    const rows = await findAll<{ market_code: string; locale_code: string; path: string; status?: string }>('seo')
    for (const step of fallbackChain(market, locale)) {
      const row = rows.find(
        (r) =>
          r.market_code === step.market &&
          r.locale_code === step.locale &&
          r.path === p &&
          isPubliclyVisibleRecord(r),
      )
      if (row) return ok(row)
    }
    return ok(null)
  }
  if (join === 'blog') {
    const rows = await findAll<{
      market_code: string
      locale_code: string
      status?: string
      show_on_homepage?: boolean
      show_on_resources?: boolean
    }>('blog-posts')
    let list = rows.filter(
      (r) => r.market_code === market && r.locale_code === locale && isPubliclyVisibleRecord(r),
    )
    if (req.nextUrl.searchParams.get('homepage') === 'true' || req.nextUrl.searchParams.get('homepage') === '1') {
      list = list.filter((r) => r.show_on_homepage)
    } else {
      // Resources/blog index: only posts flagged for the resources grid (default 6)
      list = list.filter((r) => r.show_on_resources !== false)
    }
    return ok(list)
  }
  if (parts[0] === 'blog' && parts[1]) {
    const rows = await findWhere<{
      slug: string
      market_code: string
      locale_code: string
      status?: string
    }>('blog-posts', (r) =>
      r.slug === parts[1] &&
      r.market_code === market &&
      r.locale_code === locale &&
      isPubliclyVisibleRecord(r),
    )
    if (!rows[0]) return fail('Not found', 404)
    return ok(rows[0])
  }

  // Admin GET — market-level pricing (not locale-scoped)
  if (parts[0] === 'admin' && parts[1] === 'market-pricing') {
    const user = await requireAdmin(req)
    if (!user) return fail('Unauthenticated', 401)
    const marketCode = String(parts[2] || req.nextUrl.searchParams.get('market') || 'pk').trim()
    if (marketCode !== 'pk' && marketCode !== 'af') return fail('Invalid market', 422)
    const scope = assertMarketAccess(user, marketCode)
    if (!scope.ok) return accessDenied(scope)
    return ok(await getMarketPricing(marketCode))
  }

  if (parts[0] === 'admin') {
    if (parts[1] === 'me') {
      const user = await requireAdmin(req)
      if (!user) return fail('Unauthenticated', 401)
      return ok(user)
    }
    const user = await requireAdmin(req)
    if (!user) return fail('Unauthenticated', 401)

    const resource = parts[1]
    const map: Record<string, string> = {
      pages: 'pages',
      sections: 'sections',
      navigation: 'navigation',
      markets: 'markets',
      locales: 'locales',
      settings: 'settings',
      seo: 'seo',
      media: 'media',
      inquiries: 'inquiries',
      users: 'users',
    }
    if (resource === 'dashboard') {
      const sections = filterRowsByMarketLocaleAccess(
        user,
        (await findAll('sections')) as Record<string, unknown>[],
      )
      const pages = filterRowsByMarketLocaleAccess(
        user,
        (await findAll('pages')) as Record<string, unknown>[],
      )
      const inquiries = filterRowsByMarketLocaleAccess(
        user,
        (await findAll<{ status?: string } & Record<string, unknown>>('inquiries')) as Record<
          string,
          unknown
        >[],
      )
      const blog = filterRowsByMarketLocaleAccess(
        user,
        (await findAll('blog-posts')) as Record<string, unknown>[],
      )
      const media = filterRowsByMarketLocaleAccess(
        user,
        (await findAll('media')) as Record<string, unknown>[],
      )
      const markets = await findAll<{ code?: string }>('markets')
      const visibleMarkets = hasGlobalMarketLocaleAccess(user)
        ? markets
        : markets.filter((m) => assertMarketAccess(user, String(m.code || '')).ok)
      return ok({
        pages: pages.length,
        sections: sections.length,
        inquiries_new: inquiries.filter((i) => i.status === 'new').length,
        markets: visibleMarkets.length,
        blog_posts: blog.length,
        media: media.length,
      })
    }
    if (resource === 'blog' && parts[2] === 'posts') {
      return ok(
        filterRowsByMarketLocaleAccess(
          user,
          (await findAll('blog-posts')) as Record<string, unknown>[],
        ),
      )
    }
    if (resource === 'blog' && parts[2] === 'categories') {
      return ok(
        filterRowsByMarketLocaleAccess(
          user,
          (await findAll('blog-categories')) as Record<string, unknown>[],
        ),
      )
    }
    if (resource === 'pages') {
      let rows = (await findAll('pages')) as Record<string, unknown>[]
      const group = req.nextUrl.searchParams.get('group')
      const m = req.nextUrl.searchParams.get('market')
      const l = req.nextUrl.searchParams.get('locale')
      const q = req.nextUrl.searchParams.get('q')
      const status = req.nextUrl.searchParams.get('status')
      const grouped = group === '1' || group === 'true'

      const queryAccess = assertQueryMarketLocaleAccess(user, m, l)
      if (!queryAccess.ok) return accessDenied(queryAccess)
      rows = filterRowsByMarketLocaleAccess(user, rows)

      if (grouped) {
        if (m) rows = rows.filter((r) => r.market_code === m)
        if (status) rows = rows.filter((r) => String(r.status || '') === status)
        if (q) {
          const term = q.toLowerCase()
          rows = rows.filter(
            (r) =>
              String(r.slug || '')
                .toLowerCase()
                .includes(term) ||
              String(r.title || '')
                .toLowerCase()
                .includes(term),
          )
        }

        const localeOrder = ['fa-AF', 'ps-AF', 'en-AF', 'en-PK']
        const buckets = new Map<string, Record<string, unknown>[]>()
        for (const row of rows) {
          const marketCode = String(row.market_code || 'shared')
          const slug = String(row.slug || '')
          const key = `${marketCode}:${slug}`
          const list = buckets.get(key)
          if (list) list.push(row)
          else buckets.set(key, [row])
        }

        const logical = Array.from(buckets.entries())
          .map(([logical_key, items]) => {
            const translations = [...items].sort((a, b) => {
              const la = String(a.locale_code || '')
              const lb = String(b.locale_code || '')
              const ia = localeOrder.indexOf(la)
              const ib = localeOrder.indexOf(lb)
              const oa = ia === -1 ? 999 : ia
              const ob = ib === -1 ? 999 : ib
              if (oa !== ob) return oa - ob
              return la.localeCompare(lb)
            })
            const first = translations[0] || {}
            return {
              logical_key,
              market_code: first.market_code,
              slug: first.slug,
              title: first.title,
              template: first.template ?? null,
              is_enabled: first.is_enabled !== false,
              translations: translations.map((t) => ({
                id: t.id,
                market_code: t.market_code,
                locale_code: t.locale_code,
                slug: t.slug,
                title: t.title,
                description: t.description ?? null,
                status: t.status,
                translation_status: t.translation_status ?? null,
                frontend_path: t.frontend_path ?? null,
                template: t.template ?? null,
                is_enabled: t.is_enabled !== false,
                is_shared: Boolean(t.is_shared),
              })),
            }
          })
          .sort((a, b) => String(a.slug || '').localeCompare(String(b.slug || '')))

        return ok(logical)
      }

      if (m) rows = rows.filter((r) => r.market_code === m)
      if (l) rows = rows.filter((r) => r.locale_code === l)
      return ok(rows)
    }
    if (resource === 'sections' && parts[2] && parts[3] === 'preview') {
      const rows = await findAll<Section>('sections')
      const row = rows.find((r) => String(r.id) === String(parts[2]))
      if (!row) return fail('Not found', 404)
      const recordAccess = assertRecordMarketLocaleAccess(user, row as unknown as Record<string, unknown>)
      if (!recordAccess.ok) return accessDenied(recordAccess)
      const { mediaById, mediaByKey } = await loadMediaIndexes()
      return ok({
        ...row,
        public_payload: sectionData(row, mediaById, mediaByKey),
        note:
          row.status === 'published' && row.is_enabled !== false
            ? 'This row is live on the public API for its market/locale.'
            : 'Draft / disabled — not served by the public API until published and enabled.',
      })
    }
    if (map[resource]) {
      let rows = (await findAll(map[resource])) as Record<string, unknown>[]

      // Single-resource GET: /admin/{resource}/:id
      if (parts[2] && !parts[3]) {
        const row = rows.find((r) => String(r.id) === String(parts[2]))
        if (!row) return fail('Not found', 404)
        if (resource === 'users') {
          if (!isSuperAdmin(user.role)) return fail('Forbidden', 403)
          const { passwordHash, ...rest } = row
          void passwordHash
          return ok({
            ...rest,
            is_active: Boolean(row.isActive ?? row.is_active),
            assigned_markets: row.assignedMarkets ?? row.assigned_markets ?? null,
            assigned_locales: row.assignedLocales ?? row.assigned_locales ?? null,
          })
        }
        if (resource === 'markets') {
          const marketAccess = assertMarketAccess(user, String(row.code || ''))
          if (!marketAccess.ok) return accessDenied(marketAccess)
          return ok(row)
        }
        if (resource === 'locales') {
          // Locale catalog entries are visible when the locale is assigned (or super_admin).
          if (!hasGlobalMarketLocaleAccess(user)) {
            const locales = user.assignedLocales ?? []
            if (!Array.isArray(locales) || !locales.map(String).includes(String(row.code || ''))) {
              return fail('Forbidden', 403)
            }
          }
          return ok(row)
        }
        if (SCOPED_COLLECTIONS.has(map[resource])) {
          const recordAccess = assertRecordMarketLocaleAccess(user, row)
          if (!recordAccess.ok) return accessDenied(recordAccess)
        }
        if (resource === 'inquiries') {
          return ok(normalizeInquiryRead(row))
        }
        return ok(row)
      }

      const m = req.nextUrl.searchParams.get('market')
      const l = req.nextUrl.searchParams.get('locale')
      const queryAccess = assertQueryMarketLocaleAccess(user, m, l)
      if (!queryAccess.ok) return accessDenied(queryAccess)

      if (resource === 'users') {
        if (!isSuperAdmin(user.role)) return fail('Forbidden', 403)
      } else if (resource === 'markets') {
        if (!hasGlobalMarketLocaleAccess(user)) {
          rows = rows.filter((r) => assertMarketAccess(user, String(r.code || '')).ok)
        }
      } else if (resource === 'locales') {
        if (!hasGlobalMarketLocaleAccess(user)) {
          const allowed = new Set((user.assignedLocales ?? []).map((x) => String(x)))
          rows = rows.filter((r) => allowed.has(String(r.code || '')))
        }
      } else if (SCOPED_COLLECTIONS.has(map[resource])) {
        rows = filterRowsByMarketLocaleAccess(user, rows)
      }

      if (m) rows = rows.filter((r) => r.market_code === m)
      if (l) rows = rows.filter((r) => r.locale_code === l)
      if (resource === 'sections') {
        const page = req.nextUrl.searchParams.get('page')
        const status = req.nextUrl.searchParams.get('status')
        if (page) rows = rows.filter((r) => String(r.page_slug || '') === page)
        if (status) rows = rows.filter((r) => String(r.status || '') === status)
      }
      if (resource === 'inquiries') {
        const status = req.nextUrl.searchParams.get('status')
        const type = req.nextUrl.searchParams.get('type')
        if (status) rows = rows.filter((r) => String(r.status || '') === status)
        if (type) rows = rows.filter((r) => String(r.type || '') === type)
        rows = rows
          .map((r) => normalizeInquiryRead(r) as Record<string, unknown>)
          .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
      }
      if (resource === 'users') {
        rows = rows.map((row) => {
          const { passwordHash, ...rest } = row
          void passwordHash
          return {
            ...rest,
            is_active: Boolean(row.isActive ?? row.is_active),
            assigned_markets: row.assignedMarkets ?? row.assigned_markets ?? null,
            assigned_locales: row.assignedLocales ?? row.assigned_locales ?? null,
          }
        })
      }
      return ok(rows)
    }
  }

  return fail('Not found', 404)
}

export async function POST(
  req: NextRequest,
  ctxParams: { params: Promise<{ path?: string[] }> },
) {
  await ensureSeedData()
  const { path = [] } = await ctxParams.params
  const join = path.join('/')
  const contentType = req.headers.get('content-type') || ''

  // Multipart media upload (admin)
  if (join === 'admin/media' && contentType.includes('multipart/form-data')) {
    const admin = await requireAdmin(req)
    if (!admin) return fail('Unauthenticated', 401)
    const form = await req.formData()
    const file = form.get('file')
    if (!(file instanceof File)) return fail('File is required', 422)
    const marketCode = String(form.get('market_code') || '').trim()
    const localeCode = String(form.get('locale_code') || '').trim()
    if (localeCode) {
      const scope = assertMarketLocaleAccess(admin, marketCode, localeCode)
      if (!scope.ok) return accessDenied(scope)
    } else {
      const scope = assertMarketAccess(admin, marketCode || 'pk')
      if (!scope.ok) return accessDenied(scope)
    }
    const nameCheck = validateUploadFileName(file.name)
    if (!nameCheck.ok) return fail(nameCheck.message, nameCheck.status)
    // Reject oversized bodies before buffering the entire file when Content-Length is present.
    const declaredLen = Number(req.headers.get('content-length') || 0)
    if (declaredLen > 0 && declaredLen > nameCheck.maxBytes + 64 * 1024) {
      return fail('File too large', 413)
    }
    const buf = Buffer.from(await file.arrayBuffer())
    const contentCheck = validateUploadBuffer(buf, nameCheck)
    if (!contentCheck.ok) return fail(contentCheck.message, contentCheck.status)
    const { promises: fs } = await import('fs')
    const pathMod = await import('path')
    const uploadRoot =
      process.env.CMS_UPLOAD_DIR || pathMod.join(process.cwd(), 'storage', 'uploads')
    await fs.mkdir(uploadRoot, { recursive: true })
    const stamp = Date.now()
    const safeName = `${stamp}-${contentCheck.safeBaseName}`
    const dest = pathMod.join(uploadRoot, safeName)
    const resolved = pathMod.resolve(dest)
    if (!isPathInsideUploadRoot(resolved, uploadRoot)) return fail('Invalid path', 403)
    await fs.writeFile(resolved, buf)
    const url = `/uploads/${safeName}`
    const row = await createRow('media', {
      url,
      path: safeName,
      filename: contentCheck.safeBaseName,
      mime_type: contentCheck.mime,
      size: buf.length,
      alt_text: String(form.get('alt_text') || '').slice(0, 500),
      caption: String(form.get('caption') || '').slice(0, 2000),
      title: String(form.get('title') || '').slice(0, 500),
      poster_url: String(form.get('poster_url') || '').slice(0, 2000) || null,
      market_code: marketCode || 'pk',
      ...(localeCode ? { locale_code: localeCode } : {}),
      created_at: new Date().toISOString(),
    } as never)
    return ok(row, 'Uploaded', 201)
  }

  let body: Record<string, unknown> = {}
  try {
    body = await req.json()
  } catch {
    body = {}
  }

  if (join === 'contact' || join === 'demo-request') {
    const email = String(body.email || '').trim()
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return fail('A valid email is required.', 422, { email: ['A valid email is required.'] })
    }
    const normalized = normalizeInquiryInput(body, {
      type: join === 'contact' ? 'contact' : 'demo',
    })
    // Keep phone as a string (Pakistan formats: 0325..., +92...); never coerce to number.
    if (normalized.phone != null) normalized.phone = String(normalized.phone)
    const row = await createRow('inquiries', normalized as never)
    return ok(normalizeInquiryRead(row as Record<string, unknown>), 'Submitted', 201)
  }

  if (join === 'admin/login') {
    try {
      const email = String(body.email || '').trim()
      const password = String(body.password || '')
      const ip = clientIpFromHeaders(req.headers)
      if (!email || !password) {
        return fail('Email and password are required.', 400, {
          email: ['Email and password are required.'],
        })
      }
      const limited = checkLoginRateLimit({ ip, email })
      if (!limited.ok) {
        const res = fail(LOGIN_RATE_LIMIT_MESSAGE, 429)
        res.headers.set('Retry-After', String(limited.retryAfterSec))
        return res
      }
      const user = await findUserByEmail(email)
      // Uniform failure path — do not reveal whether the account exists.
      const genericAuthFail = () => {
        const after = recordLoginFailure({ ip, email })
        if (!after.ok) {
          const res = fail(LOGIN_RATE_LIMIT_MESSAGE, 429)
          res.headers.set('Retry-After', String(after.retryAfterSec))
          return res
        }
        return fail('Unable to sign in. Please check your credentials.', 401)
      }
      if (!user?.passwordHash) {
        return genericAuthFail()
      }
      const passOk = await verifyPassword(password, user.passwordHash)
      const role = normalizeRole(user.role)
      if (!user.isActive || !role || !isCmsUser(user.role) || !passOk) {
        return genericAuthFail()
      }
      const token = await createSessionToken(user)
      try {
        await setSessionCookie(token)
      } catch (cookieErr) {
        console.error('[cms] setSessionCookie failed', cookieErr)
        return fail('Unable to establish a secure session. Please try again.', 500)
      }
      recordLoginSuccess({ ip, email })
      // Cookie-only browser session — never return JWT for localStorage/Bearer storage.
      return ok(
        {
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role,
            assigned_markets: user.assignedMarkets ?? null,
            assigned_locales: user.assignedLocales ?? null,
          },
        },
        'Logged in',
      )
    } catch (err) {
      console.error('[cms] admin/login failed', err)
      return fail('Unable to sign in. Please try again.', 500)
    }
  }

  if (join === 'admin/logout') {
    await clearSessionCookie()
    return ok(null, 'Logged out')
  }

  const admin = await requireAdmin(req)
  if (!admin) return fail('Unauthenticated', 401)

  const resource = path[1]
  const collectionMap: Record<string, string> = {
    pages: 'pages',
    sections: 'sections',
    navigation: 'navigation',
    markets: 'markets',
    locales: 'locales',
    settings: 'settings',
    seo: 'seo',
    media: 'media',
  }
  if (resource === 'blog' && path[2] === 'posts') {
    const scope = assertMarketLocaleAccess(
      admin,
      String(body.market_code || ''),
      String(body.locale_code || ''),
    )
    if (!scope.ok) return accessDenied(scope)
    const market = normalizeMarketCode(body.market_code)
    const locale = normalizeLocaleCode(body.locale_code)
    if (!market || !locale) return fail('Invalid market_code or locale_code', 422)
    if (body.status != null && !normalizeStatus(body.status)) {
      return fail('Invalid status', 422)
    }
    const payload = {
      ...pickAllowedFields(body, BLOG_MUTATION_FIELDS),
      market_code: market,
      locale_code: locale,
    }
    const row = await createRow('blog-posts', payload as never)
    return ok(row, 'Created', 201)
  }
  if (resource === 'blog' && path[2] === 'categories') {
    const scope = assertMarketLocaleAccess(
      admin,
      String(body.market_code || ''),
      String(body.locale_code || ''),
    )
    if (!scope.ok) return accessDenied(scope)
    const market = normalizeMarketCode(body.market_code)
    const locale = normalizeLocaleCode(body.locale_code)
    if (!market || !locale) return fail('Invalid market_code or locale_code', 422)
    const payload = {
      name: body.name,
      slug: body.slug,
      market_code: market,
      locale_code: locale,
      status: body.status != null ? normalizeStatus(body.status) : undefined,
    }
    Object.keys(payload).forEach((k) => (payload as Record<string, unknown>)[k] === undefined && delete (payload as Record<string, unknown>)[k])
    const row = await createRow('blog-categories', payload as never)
    return ok(row, 'Created', 201)
  }

  if (resource === 'users' && path[2] && path[3] === 'reset-link') {
    if (!isSuperAdmin(admin.role)) return fail('Forbidden', 403)
    // Password reset is out-of-band; never return a forgeable token string.
    return ok({ delivered: 'out-of-band' }, 'Reset requested')
  }

  // Mint short-lived signed draft preview token (binds resource + market + locale from stored record).
  if (resource === 'preview-token') {
    const resourceType = String(body.resource || body.type || '')
    const id = body.id
    if (!isPreviewResourceType(resourceType) || id == null || String(id).trim() === '') {
      return fail('resource and id are required', 422)
    }
    const row = await loadPreviewRecord(resourceType, String(id))
    if (!row) return fail('Not found', 404)
    const scope = assertRecordMarketLocaleAccess(admin, row)
    if (!scope.ok) return accessDenied(scope)
    const marketCode = String(row.market_code ?? row.market ?? '').trim()
    const localeCode = String(row.locale_code ?? row.locale ?? '').trim()
    if (!marketCode || !localeCode) {
      return fail('Record missing market/locale for preview', 422)
    }
    try {
      const minted = await createPreviewToken({
        resource: resourceType,
        id: row.id,
        market: marketCode,
        locale: localeCode,
      })
      return ok(
        {
          token: minted.token,
          expires_at: minted.expiresAt,
          resource: resourceType,
          id: String(row.id),
          market: marketCode,
          locale: localeCode,
          preview_path: `/api/cms/draft-preview?token=${encodeURIComponent(minted.token)}`,
        },
        'Preview token created',
        201,
      )
    } catch {
      return fail('Preview signing is not configured', 503)
    }
  }

  if (resource === 'change-password') {
    const current = String(body.current_password || '')
    const next = String(body.password || '')
    const confirm = String(body.password_confirmation || '')
    if (!current || !next || next.length < ADMIN_PASSWORD_MIN_LENGTH) {
      return fail(`Invalid password (min ${ADMIN_PASSWORD_MIN_LENGTH} characters)`, 422)
    }
    if (next !== confirm) return fail('Password confirmation mismatch', 422)
    const full = await findUserByEmail(admin.email)
    if (!full || !(await verifyPassword(current, full.passwordHash))) {
      return fail('Current password is incorrect', 422)
    }
    const { hashPassword } = await import('@/lib/auth/session')
    await updateRow('users', full.id, { passwordHash: await hashPassword(next) })
    return ok(null, 'Password updated')
  }

  if (resource === 'users' && !path[2]) {
    if (!isSuperAdmin(admin.role)) return fail('Forbidden', 403)
    const email = String(body.email || '').trim().toLowerCase()
    const password = String(body.password || '')
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return fail('Valid email required', 422)
    }
    if (!password || password.length < ADMIN_PASSWORD_MIN_LENGTH) {
      return fail(`Email and password required (min ${ADMIN_PASSWORD_MIN_LENGTH} characters)`, 422)
    }
    if (password !== String(body.password_confirmation || password)) {
      return fail('Password confirmation mismatch', 422)
    }
    const existing = await findUserByEmail(email)
    if (existing) return fail('Email already exists', 422)
    if (body.role == null || String(body.role).trim() === '') {
      return fail('Role is required', 422)
    }
    const role = normalizeRole(String(body.role))
    if (!role) return fail('Invalid role', 422)
    const { hashPassword } = await import('@/lib/auth/session')
    const row = await createRow('users', {
      name: String(body.name || email),
      email,
      passwordHash: await hashPassword(password),
      role,
      isActive: body.is_active !== false && body.isActive !== false,
      assignedMarkets: (body.assigned_markets as string[] | null) ?? null,
      assignedLocales: (body.assigned_locales as string[] | null) ?? null,
    } as never)
    const { passwordHash, ...safe } = row as { passwordHash?: string } & Record<string, unknown>
    void passwordHash
    return ok(
      {
        ...safe,
        is_active: (row as { isActive?: boolean }).isActive,
        assigned_markets: (row as { assignedMarkets?: string[] | null }).assignedMarkets ?? null,
        assigned_locales: (row as { assignedLocales?: string[] | null }).assignedLocales ?? null,
      },
      'Created',
      201,
    )
  }

  if (resource === 'settings' || resource === 'seo') {
    // upsert by natural key
    const file = resource === 'settings' ? 'settings' : 'seo'
    let upsertBody: Record<string, unknown>
    if (resource === 'settings') {
      const sanitized = sanitizeSettingsMutation(body)
      if (!sanitized.ok) return fail(sanitized.message, 422)
      upsertBody = sanitized.data
    } else {
      const market = normalizeMarketCode(body.market_code)
      const locale = normalizeLocaleCode(body.locale_code)
      if (!market || !locale) return fail('Invalid market_code or locale_code', 422)
      upsertBody = {
        ...pickAllowedFields(body, SEO_MUTATION_FIELDS),
        market_code: market,
        locale_code: locale,
      }
    }
    const createScope =
      upsertBody.locale_code == null || upsertBody.locale_code === ''
        ? assertMarketAccess(admin, String(upsertBody.market_code || ''))
        : assertMarketLocaleAccess(
            admin,
            String(upsertBody.market_code || ''),
            String(upsertBody.locale_code || ''),
          )
    if (!createScope.ok) return accessDenied(createScope)
    const rows = await findAll<Record<string, unknown>>(file)
    if (resource === 'settings') {
      const idx = rows.findIndex(
        (r) =>
          r.market_code === upsertBody.market_code &&
          r.key === upsertBody.key &&
          (r.locale_code || null) === (upsertBody.locale_code || null),
      )
      if (idx >= 0) {
        const existingAccess = assertRecordMarketLocaleAccess(admin, rows[idx])
        if (!existingAccess.ok) return accessDenied(existingAccess)
        rows[idx] = { ...rows[idx], ...upsertBody }
        await replaceAll(file, rows)
        return ok(rows[idx])
      }
    }
    const row = await createRow(file, upsertBody as never)
    return ok(row, 'Created', 201)
  }

  // Section helpers MUST run before createRow — otherwise /sections/:id/publish creates junk rows.
  if (resource === 'sections' && path[2] === 'reorder') {
    const items = Array.isArray(body.items) ? (body.items as { id?: unknown; sort_order?: unknown }[]) : []
    if (!items.length) return fail('items required', 422)
    const rows = await findAll<Section>('sections')
    const byId = new Map(rows.map((r) => [String(r.id), r]))
    for (const item of items) {
      const row = byId.get(String(item.id))
      if (!row) continue
      const scope = assertRecordMarketLocaleAccess(admin, row as unknown as Record<string, unknown>)
      if (!scope.ok) return accessDenied(scope)
      row.sort_order = Number(item.sort_order) || 0
    }
    await replaceAll('sections', rows)
    return ok({ updated: items.length }, 'Reordered')
  }
  if (resource === 'sections' && path[3] === 'publish') {
    try {
      const id = path[2]
      const existing = await findById<Section>('sections', id)
      if (!existing) {
        return fail('Not found', 404, null, { code: 'SECTION_NOT_FOUND', details: { id: String(id) } })
      }
      const scope = assertRecordMarketLocaleAccess(admin, existing as unknown as Record<string, unknown>)
      if (!scope.ok) return accessDenied(scope)
      const row = await updateRow('sections', id, {
        status: 'published',
        published_at: new Date().toISOString(),
      })
      return row
        ? ok(row, 'Published successfully.')
        : fail('Not found', 404, null, { code: 'SECTION_NOT_FOUND', details: { id: String(id) } })
    } catch (err) {
      return failUnexpected(err, 'CMS_PUBLISH_FAILED')
    }
  }
  if (resource === 'sections' && path[3] === 'unpublish') {
    try {
      const id = path[2]
      const existing = await findById<Section>('sections', id)
      if (!existing) return fail('Not found', 404)
      const scope = assertRecordMarketLocaleAccess(admin, existing as unknown as Record<string, unknown>)
      if (!scope.ok) return accessDenied(scope)
      const row = await updateRow('sections', id, { status: 'draft', published_at: null })
      return row ? ok(row, 'Unpublished') : fail('Not found', 404)
    } catch (err) {
      return failUnexpected(err, 'CMS_UNPUBLISH_FAILED')
    }
  }
  if (resource === 'sections' && path[3] === 'duplicate') {
    const id = path[2]
    const rows = await findAll<Section>('sections')
    const source = rows.find((r) => String(r.id) === String(id))
    if (!source) return fail('Not found', 404)
    const scope = assertRecordMarketLocaleAccess(admin, source as unknown as Record<string, unknown>)
    if (!scope.ok) return accessDenied(scope)
    const { id: _omit, ...rest } = source
    void _omit
    const row = await createRow('sections', {
      ...rest,
      title: source.title ? `${source.title} (copy)` : source.title,
      status: 'draft',
      published_at: null,
    } as never)
    return ok(row, 'Duplicated as draft', 201)
  }

  // Create only at collection root (e.g. POST /admin/sections) — never for /:id/* actions.
  if (collectionMap[resource] && !path[2]) {
    try {
      if (resource === 'markets' || resource === 'locales') {
        if (!isSuperAdmin(admin.role)) return fail('Forbidden', 403)
      } else if (SCOPED_COLLECTIONS.has(collectionMap[resource])) {
        const marketCode = String(body.market_code || '').trim()
        const localeCode = String(body.locale_code || '').trim()
        if (resource === 'media' && marketCode && !localeCode) {
          const scope = assertMarketAccess(admin, marketCode)
          if (!scope.ok) return accessDenied(scope)
        } else {
          const scope = assertMarketLocaleAccess(admin, marketCode, localeCode)
          if (!scope.ok) return accessDenied(scope)
        }
      }

      let createBody: Record<string, unknown> = body
      if (resource === 'sections') {
        const marketCode = normalizeMarketCode(body.market_code)
        const localeCode = normalizeLocaleCode(body.locale_code)
        if (!marketCode || !localeCode) {
          return fail('market_code and locale_code are required', 422, {
            market_code: !marketCode ? ['required'] : undefined,
            locale_code: !localeCode ? ['required'] : undefined,
          })
        }
        if (body.status != null && !normalizeStatus(body.status)) {
          return fail('Invalid status', 422)
        }
        if (body.data != null && typeof body.data !== 'object') {
          return fail('Invalid section data payload', 422, { data: ['must be an object or array'] })
        }
        createBody = {
          ...pickAllowedFields(body, SECTION_MUTATION_FIELDS),
          market_code: marketCode,
          locale_code: localeCode,
        }
      } else if (resource === 'pages') {
        const marketCode = normalizeMarketCode(body.market_code)
        const localeCode = normalizeLocaleCode(body.locale_code)
        if (!marketCode || !localeCode) {
          return fail('Invalid market_code or locale_code', 422)
        }
        if (body.status != null && !normalizeStatus(body.status)) {
          return fail('Invalid status', 422)
        }
        createBody = {
          ...pickAllowedFields(body, PAGE_MUTATION_FIELDS),
          market_code: marketCode,
          locale_code: localeCode,
        }
      } else if (resource === 'navigation') {
        const sanitized = sanitizeNavigationMutation(body, { requireMarketLocale: true })
        if (!sanitized.ok) return fail(sanitized.message, 422)
        if (!sanitized.data.location) return fail('location is required', 422)
        if (!sanitized.data.label) return fail('label is required', 422)
        createBody = sanitized.data
      }
      const row = await createRow(collectionMap[resource], createBody as never)
      return ok(row, 'Created', 201)
    } catch (err) {
      return failUnexpected(err, 'CMS_POST_CREATE_FAILED')
    }
  }

  return fail('Not found', 404)
}

export async function PUT(
  req: NextRequest,
  ctxParams: { params: Promise<{ path?: string[] }> },
) {
  try {
    await ensureSeedData()
    const admin = await requireAdmin(req)
    if (!admin) return fail('Unauthenticated', 401)
    const { path = [] } = await ctxParams.params
    const body = await req.json().catch(() => ({}))
    const resource = path[1]
    const id = path[2]

    // PUT /admin/market-pricing/:market — one price book per market (AF shared by all locales)
    if (resource === 'market-pricing' && id) {
      const marketCode = String(id).trim()
      if (marketCode !== 'pk' && marketCode !== 'af') return fail('Invalid market', 422)
      const scope = assertMarketAccess(admin, marketCode)
      if (!scope.ok) return accessDenied(scope)
      const existing = await getMarketPricing(marketCode)
      const next = {
        ...existing,
        ...(body as Partial<MarketPricing>),
        market_code: marketCode,
        plans: Array.isArray(body.plans) ? body.plans : existing.plans,
      } as MarketPricing
      const saved = await saveMarketPricing(marketCode, next)
      return ok(saved, 'Market pricing saved')
    }

    const map: Record<string, string> = {
      pages: 'pages',
      sections: 'sections',
      navigation: 'navigation',
      markets: 'markets',
      settings: 'settings',
      seo: 'seo',
      media: 'media',
      inquiries: 'inquiries',
    }
    if (resource === 'blog' && path[2] === 'posts' && path[3]) {
      const existing = await findById<{ id: string | number } & Record<string, unknown>>(
        'blog-posts',
        path[3],
      )
      if (!existing) return fail('Not found', 404)
      const patchAccess = assertPatchMarketLocaleAccess(admin, existing, body)
      if (!patchAccess.ok) return accessDenied(patchAccess)
      if (body.status != null && !normalizeStatus(body.status)) {
        return fail('Invalid status', 422)
      }
      const patch = pickAllowedFields(body, BLOG_MUTATION_FIELDS)
      const row = await updateRow('blog-posts', path[3], patch)
      return row ? ok(row) : fail('Not found', 404)
    }
    if (resource === 'users' && id) {
      if (!isSuperAdmin(admin.role)) return fail('Forbidden', 403)
      let nextRole: string | undefined
      if (body.role !== undefined && body.role !== null && String(body.role).trim() !== '') {
        const role = normalizeRole(String(body.role))
        if (!role) return fail('Invalid role', 422)
        nextRole = role
      } else if (body.role !== undefined && body.role !== null && String(body.role).trim() === '') {
        return fail('Invalid role', 422)
      }
      const patch: Record<string, unknown> = {
        name: body.name,
        email: body.email,
        role: nextRole,
        isActive: body.is_active !== undefined ? Boolean(body.is_active) : body.isActive,
        assignedMarkets: body.assigned_markets ?? body.assignedMarkets,
        assignedLocales: body.assigned_locales ?? body.assignedLocales,
      }
      Object.keys(patch).forEach((k) => patch[k] === undefined && delete patch[k])
      if (body.password) {
        if (String(body.password).length < ADMIN_PASSWORD_MIN_LENGTH) {
          return fail(`Password too short (min ${ADMIN_PASSWORD_MIN_LENGTH})`, 422)
        }
        if (String(body.password) !== String(body.password_confirmation || body.password)) {
          return fail('Password confirmation mismatch', 422)
        }
        const { hashPassword } = await import('@/lib/auth/session')
        patch.passwordHash = await hashPassword(String(body.password))
      }
      const row = await updateRow('users', id, patch)
      if (!row) return fail('Not found', 404)
      const { passwordHash, ...safe } = row as { passwordHash?: string } & Record<string, unknown>
      void passwordHash
      return ok({
        ...safe,
        is_active: (row as { isActive?: boolean }).isActive,
        assigned_markets: (row as { assignedMarkets?: unknown }).assignedMarkets ?? null,
        assigned_locales: (row as { assignedLocales?: unknown }).assignedLocales ?? null,
      })
    }
    if (map[resource] && id) {
      if (resource === 'markets') {
        if (!isSuperAdmin(admin.role)) return fail('Forbidden', 403)
      }
      if (!isValidCmsId(id) && !/^\d+$/.test(String(id))) {
        // Allow non-numeric string ids used by some collections, but reject path traversal shapes.
        if (String(id).includes('..') || String(id).includes('/') || String(id).includes('\\')) {
          return fail('Invalid id', 422)
        }
      }

      const existing = await findById<{ id: string | number } & Record<string, unknown>>(
        map[resource],
        id,
      )
      if (!existing) {
        return fail('Not found', 404, null, {
          code: 'SECTION_NOT_FOUND',
          details: { resource, id: String(id) },
        })
      }

      if (SCOPED_COLLECTIONS.has(map[resource])) {
        const patchAccess = assertPatchMarketLocaleAccess(admin, existing, body)
        if (!patchAccess.ok) return accessDenied(patchAccess)
      }

      let patch: Record<string, unknown>
      if (resource === 'sections') {
        patch = { ...pickAllowedFields(body, SECTION_MUTATION_FIELDS) }
        delete patch.id
        if (patch.market_code != null) {
          const m = normalizeMarketCode(patch.market_code)
          if (!m) return fail('Invalid market_code', 422)
          patch.market_code = m
        }
        if (patch.locale_code != null) {
          const l = normalizeLocaleCode(patch.locale_code)
          if (!l) return fail('Invalid locale_code', 422)
          patch.locale_code = l
        }
        if (patch.status != null) {
          const s = normalizeStatus(patch.status)
          if (!s) return fail('Invalid status', 422)
          patch.status = s
        }
        if (patch.data != null && typeof patch.data !== 'object') {
          return fail('Invalid section data payload', 422, { data: ['must be an object or array'] })
        }
      } else if (resource === 'pages') {
        patch = { ...pickAllowedFields(body, PAGE_MUTATION_FIELDS) }
        if (patch.status != null) {
          const s = normalizeStatus(patch.status)
          if (!s) return fail('Invalid status', 422)
          patch.status = s
        }
      } else if (resource === 'navigation') {
        const sanitized = sanitizeNavigationMutation(body)
        if (!sanitized.ok) return fail(sanitized.message, 422)
        patch = sanitized.data
      } else if (resource === 'media') {
        const sanitized = sanitizeMediaMutation(body)
        if (!sanitized.ok) return fail(sanitized.message, 422)
        patch = sanitized.data
      } else if (resource === 'settings' || resource === 'seo') {
        if (resource === 'settings') {
          const sanitized = sanitizeSettingsMutation({ ...body, market_code: body.market_code ?? existing.market_code })
          if (!sanitized.ok) return fail(sanitized.message, 422)
          patch = sanitized.data
        } else {
          patch = { ...pickAllowedFields(body, SEO_MUTATION_FIELDS) }
        }
      } else {
        patch = { ...body }
      }
      if (patch.status != null && resource !== 'sections' && resource !== 'pages' && resource !== 'navigation') {
        const s = normalizeStatus(patch.status)
        if (patch.status !== undefined && patch.status !== null && patch.status !== '' && !s) {
          return fail('Invalid status', 422)
        }
        if (s) patch.status = s
      }
      if (patch.status === 'published' && !patch.published_at) {
        patch.published_at = new Date().toISOString()
      }
      if (patch.status === 'draft' && patch.published_at === undefined) {
        patch.published_at = null
      }
      if (resource === 'inquiries') {
        patch.updated_at = new Date().toISOString()
        // Do not let admin status updates wipe public message via notes alias confusion
        if ('notes' in patch && !('admin_notes' in patch) && !('message' in patch)) {
          delete patch.notes
        }
      }
      const row = await updateRow(map[resource], id, patch)
      if (!row) {
        return fail('Not found', 404, null, {
          code: 'SECTION_NOT_FOUND',
          details: { resource, id: String(id) },
        })
      }
      if (resource === 'inquiries') return ok(normalizeInquiryRead(row as Record<string, unknown>))
      return ok(row)
    }
    return fail('Not found', 404)
  } catch (err) {
    return failUnexpected(err, 'CMS_PUT_FAILED')
  }
}

export async function DELETE(
  req: NextRequest,
  ctxParams: { params: Promise<{ path?: string[] }> },
) {
  await ensureSeedData()
  const admin = await requireAdmin(req)
  if (!admin) return fail('Unauthenticated', 401)
  const { path = [] } = await ctxParams.params
  const resource = path[1]
  const id = path[2]
  const map: Record<string, string> = {
    pages: 'pages',
    sections: 'sections',
    navigation: 'navigation',
    media: 'media',
  }
  if (resource === 'blog' && path[2] === 'posts' && path[3]) {
    const existing = await findById<{ id: string | number } & Record<string, unknown>>(
      'blog-posts',
      path[3],
    )
    if (!existing) return fail('Not found', 404)
    const scope = assertRecordMarketLocaleAccess(admin, existing)
    if (!scope.ok) return accessDenied(scope)
    await deleteRow('blog-posts', path[3])
    return ok(null, 'Deleted')
  }
  if (map[resource] && id) {
    const existing = await findById<{ id: string | number } & Record<string, unknown>>(
      map[resource],
      id,
    )
    if (!existing) return fail('Not found', 404)
    if (SCOPED_COLLECTIONS.has(map[resource])) {
      const scope = assertRecordMarketLocaleAccess(admin, existing)
      if (!scope.ok) return accessDenied(scope)
    }
    await deleteRow(map[resource], id)
    return ok(null, 'Deleted')
  }
  return fail('Not found', 404)
}
