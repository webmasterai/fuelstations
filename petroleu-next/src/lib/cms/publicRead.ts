/**
 * Server-only readers for PUBLIC CMS content (published + enabled only).
 * Used by Next.js server components (metadata + React Query prefetch) so they return the
 * same payload shapes as GET /api/cms/* (see src/app/api/cms/[...path]/route.ts).
 *
 * Do not import this from client components (it reads storage JSON via fs).
 * Known gaps vs the API: no Media Library URL resolution (image_url only), and no
 * Features-page image enrichment from Home cards.
 */
import { findAll, findWhere } from '@/lib/storage/jsonStore'
import { isPubliclyVisibleRecord } from '@/lib/cms/publishedOnly'
import { isEditorialPlaceholderText, scrubEditorialPlaceholders } from '@/lib/cms/editorialPlaceholders'

type Obj = Record<string, unknown>

type SectionRow = {
  id: number
  market_code: string
  locale_code: string
  page_slug: string
  section_key: string
  title?: string
  description?: string
  content?: string
  data?: unknown
  image_url?: string
  image_alt?: string
  image_media_id?: number | string | null
  link_label?: string
  link_url?: string
  sort_order?: number
  status?: string
  is_enabled?: boolean
}

export type PublicSection = Obj & {
  id: number
  title: string | null
  heading: string | null
  description: string | null
  subheading: string | null
  content: string | null
  image_url: string | null
  link_label: string | null
  link_url: string | null
  cta_text: string | null
  cta_link: string | null
  section_key: string
  page_slug: string
}

export type PublicPage = {
  id: number
  slug: string
  title?: string
  description?: string
  frontend_path?: string
  template: string
}

type PageRow = Omit<PublicPage, 'template'> & {
  market_code: string
  locale_code: string
  template?: string
  status?: string
  is_enabled?: boolean
}

export type SeoRow = {
  market_code: string
  locale_code: string
  path: string
  title?: string
  description?: string
  keywords?: string
  og_title?: string
  og_description?: string
  og_image?: string
  og_locale?: string
  canonical_url?: string
  noindex?: boolean
  status?: string
  [k: string]: unknown
}

export type BlogPostRow = {
  id: number
  slug: string
  title?: string
  excerpt?: string
  content?: string
  seo_title?: string
  seo_description?: string
  image_url?: string
  og_image?: string
  published_at?: string
  market_code: string
  locale_code: string
  status?: string
  show_on_homepage?: boolean
  show_on_resources?: boolean
  sort_order?: number
  [k: string]: unknown
}

export type NavigationRow = {
  market_code: string
  locale_code: string
  location: string
  sort_order?: number
  status?: string
  [k: string]: unknown
}

const bySort = (a: { sort_order?: number }, b: { sort_order?: number }) =>
  (a.sort_order || 0) - (b.sort_order || 0)

const str = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() ? v.trim() : null

/** Same fallback rules as the API: AF is exact market only; PK may fall back to `shared`. */
function fallbackChain(market: string, locale: string) {
  if (market === 'af') return [{ market, locale }]
  return [
    { market, locale },
    { market: 'shared', locale },
  ]
}

/** Flatten a section row the way the CMS API `sectionData()` does (minus media-library lookup). */
function flattenSection(s: SectionRow): PublicSection {
  const data = (s.data && typeof s.data === 'object' && !Array.isArray(s.data) ? s.data : {}) as Obj
  const primary =
    str(s.link_label) ||
    str(data.cta_text) ||
    str(data.primary_button) ||
    str(data.primaryButton) ||
    null
  const secondary =
    str(data.cta2_text) || str(data.secondary_button) || str(data.secondaryButton) || null
  const imageUrl =
    str(s.image_url) ||
    str(data.image_url) ||
    str(data.imageUrl) ||
    str(data.image) ||
    str(data.thumbnail) ||
    str(data.mediaUrl) ||
    str(data.dashboard_image_url) ||
    str(data.dashboardImageUrl) ||
    null
  const link = s.link_url || str(data.cta_link) || null

  let title: string | undefined | null = s.title
  let description: string | undefined | null = s.description
  // Corrupted heading:pricing once used the plan note as title — never surface it as an H2.
  if (s.section_key === 'heading:pricing' && typeof title === 'string') {
    const looksLikePlanNote =
      title.includes('Plans are available monthly and yearly') ||
      (typeof description === 'string' && title.trim() === description.trim() && title.includes('monthly'))
    if (looksLikePlanNote) {
      title = 'Simple, Transparent Pricing'
      description = 'Choose the plan that fits your fuel station. All plans include a 14-day free trial.'
    }
  }
  if (isEditorialPlaceholderText(title) || data.translation_required === true) title = undefined
  if (isEditorialPlaceholderText(description) || data.translation_required === true) description = undefined

  return scrubEditorialPlaceholders({
    id: s.id,
    ...data,
    title: title ?? null,
    heading: title ?? null,
    description: description ?? null,
    subheading: description ?? null,
    content: isEditorialPlaceholderText(s.content) ? null : (s.content ?? null),
    image_url: imageUrl,
    imageUrl,
    image: imageUrl,
    image_alt: s.image_alt || str(data.image_alt) || null,
    image_media_id: s.image_media_id ?? data.image_media_id ?? null,
    sort_order: s.sort_order,
    section_key: s.section_key,
    page_slug: s.page_slug,
    market_code: s.market_code,
    locale_code: s.locale_code,
    translation_required: false,
    link_label: primary,
    link_url: link,
    cta_text: primary,
    cta_link: link,
    cta2_text: secondary,
    primary_button: primary,
    primaryButton: primary,
    secondary_button: secondary,
    secondaryButton: secondary,
  }) as PublicSection
}

async function visibleSections(market: string, locale: string, pageSlug: string, sectionKey?: string) {
  const rows = await findWhere<SectionRow>(
    'sections',
    (s) =>
      s.page_slug === pageSlug &&
      (sectionKey === undefined || s.section_key === sectionKey) &&
      s.market_code === market &&
      s.locale_code === locale &&
      isPubliclyVisibleRecord(s),
  )
  return rows.sort(bySort)
}

/** Published sections for one page_slug + section_key (exact market/locale, no fallback). */
export async function listPublishedSections(
  market: string,
  locale: string,
  pageSlug: string,
  sectionKey: string,
): Promise<PublicSection[]> {
  return (await visibleSections(market, locale, pageSlug, sectionKey)).map(flattenSection)
}

/** All published sections for a page (any section_key). */
export async function listAllPageSections(
  market: string,
  locale: string,
  pageSlug: string,
): Promise<PublicSection[]> {
  return (await visibleSections(market, locale, pageSlug)).map(flattenSection)
}

/** First published section or null. */
export async function getFirstSection(
  market: string,
  locale: string,
  pageSlug: string,
  sectionKey: string,
): Promise<PublicSection | null> {
  return (await listPublishedSections(market, locale, pageSlug, sectionKey))[0] ?? null
}

/** `/page/:slug` payload. `page` is null when no published page exists. */
export async function getPublishedPage(
  market: string,
  locale: string,
  slug: string,
): Promise<{ page: PublicPage | null; sections: PublicSection[] }> {
  const pages = await findAll<PageRow>('pages')
  let hit: PageRow | null = null
  for (const step of fallbackChain(market, locale)) {
    if (market === 'af' && step.market !== 'af') continue
    hit =
      pages.find(
        (p) =>
          p.slug === slug &&
          p.market_code === step.market &&
          p.locale_code === step.locale &&
          isPubliclyVisibleRecord(p),
      ) || null
    if (hit) break
  }
  const sections = await listAllPageSections(market, locale, slug)
  return {
    page: hit
      ? {
          id: hit.id,
          slug: hit.slug,
          title: hit.title,
          description: hit.description,
          frontend_path: hit.frontend_path,
          template: hit.template || 'default',
        }
      : null,
    sections,
  }
}

/** `/seo?path=` — exact path; PK also checks the `shared` market (AF: exact market only). */
export async function getSeoRow(market: string, locale: string, path: string): Promise<SeoRow | null> {
  const rows = await findAll<SeoRow>('seo')
  for (const step of fallbackChain(market, locale)) {
    const row = rows.find(
      (r) =>
        r.market_code === step.market &&
        r.locale_code === step.locale &&
        r.path === path &&
        isPubliclyVisibleRecord(r),
    )
    if (row) return row
  }
  return null
}

export async function getBlogPost(market: string, locale: string, slug: string): Promise<BlogPostRow | null> {
  const rows = await findWhere<BlogPostRow>(
    'blog-posts',
    (r) =>
      r.slug === slug && r.market_code === market && r.locale_code === locale && isPubliclyVisibleRecord(r),
  )
  return rows[0] ?? null
}

/** `/blog` list. `homepage: true` → homepage cards; otherwise only resources-grid posts. */
export async function getBlogList(
  market: string,
  locale: string,
  opts: { homepage?: boolean } = {},
): Promise<BlogPostRow[]> {
  const rows = await findWhere<BlogPostRow>(
    'blog-posts',
    (r) => r.market_code === market && r.locale_code === locale && isPubliclyVisibleRecord(r),
  )
  return opts.homepage
    ? rows.filter((r) => r.show_on_homepage)
    : rows.filter((r) => r.show_on_resources !== false)
}

export async function getNavigation(
  market: string,
  locale: string,
  location: string,
): Promise<NavigationRow[]> {
  const rows = await findWhere<NavigationRow>(
    'navigation',
    (r) =>
      r.market_code === market &&
      r.locale_code === locale &&
      r.location === location &&
      isPubliclyVisibleRecord(r),
  )
  return rows.sort(bySort)
}

/** Site chrome (page_slug=layout). */
export async function getLayoutSection(
  market: string,
  locale: string,
  key: 'header' | 'footer',
): Promise<PublicSection | null> {
  return getFirstSection(market, locale, 'layout', key)
}

export async function getPricingPlans(market: string, locale: string): Promise<PublicSection[]> {
  const { getPublicPricingPlans } = await import('@/lib/cms/marketPricing')
  return (await getPublicPricingPlans(market, locale)) as unknown as PublicSection[]
}

/** FAQ rows for `page` (API default is `home` when no page is given). */
export async function getFaqs(market: string, locale: string, page = 'home'): Promise<PublicSection[]> {
  return listPublishedSections(market, locale, page, 'faq')
}

/** `/hero/:page` — null when missing or when placeholder scrubbing left no heading. */
export async function getHero(
  market: string,
  locale: string,
  pageSlug: string,
): Promise<PublicSection | null> {
  const hero = await getFirstSection(market, locale, pageSlug, 'hero')
  if (hero && !hero.title && !hero.heading) return null
  return hero
}

/** `/settings` key→value map (PK falls back to `shared`; first hit wins). */
export async function getSettings(market: string, locale: string): Promise<Record<string, string>> {
  const rows = await findAll<{ market_code: string; locale_code?: string; key: string; value: string }>(
    'settings',
  )
  const map: Record<string, string> = {}
  for (const step of fallbackChain(market, locale)) {
    for (const r of rows) {
      if (r.market_code === step.market && (!r.locale_code || r.locale_code === step.locale)) {
        if (map[r.key] === undefined) map[r.key] = r.value
      }
    }
  }
  return map
}

/** `/testimonials` — normalized items from home `testimonial` sections (exact market/locale). */
export async function getTestimonials(market: string, locale: string): Promise<Obj[]> {
  const batch = await visibleSections(market, locale, 'home', 'testimonial')
  const norm = (item: Obj, id: number, i: number, base: number) => ({
    id: `${id}-${i}`,
    name: String(item.name || item.author_name || item.title || '').trim(),
    role: String(item.role || item.author_role || item.link_label || '').trim(),
    city: String(item.city || item.author_company || '').trim(),
    rating: Number(item.rating) || 5,
    date: String(item.date || item.review_date || '').trim(),
    content: String(item.content || item.quote || item.body || item.description || '').trim(),
    sort_order: base * 100 + i,
  })
  const valid = (item: Obj) => {
    const content = String(item.content || item.quote || item.body || item.description || '').trim()
    const name = String(item.name || item.author_name || item.title || '').trim()
    return Boolean(name && content && content !== '""' && content !== "''" && content !== '?')
  }
  const fromArrays: Obj[] = []
  const fromSingles: Obj[] = []
  for (const s of batch) {
    const base = Number(s.sort_order) || 0
    if (Array.isArray(s.data) && s.data.length) {
      s.data.forEach((raw: unknown, i: number) => {
        const item = (raw && typeof raw === 'object' ? raw : {}) as Obj
        if (valid(item)) fromArrays.push(norm(item, s.id, i, base))
      })
    } else {
      const flat = {
        ...((s.data && typeof s.data === 'object' && !Array.isArray(s.data) ? s.data : {}) as Obj),
        title: s.title,
        description: s.description,
        content: s.content,
        link_label: s.link_label,
      }
      if (valid(flat)) fromSingles.push(norm(flat, s.id, 0, base))
    }
  }
  return fromArrays.length ? fromArrays : fromSingles
}

export async function pageExists(market: string, locale: string, slug: string): Promise<boolean> {
  const pages = await findAll<PageRow>('pages')
  return fallbackChain(market, locale).some(
    (step) =>
      !(market === 'af' && step.market !== 'af') &&
      pages.some(
        (p) =>
          p.slug === slug &&
          p.market_code === step.market &&
          p.locale_code === step.locale &&
          isPubliclyVisibleRecord(p),
      ),
  )
}

export async function blogExists(market: string, locale: string, slug: string): Promise<boolean> {
  return (await getBlogPost(market, locale, slug)) !== null
}
