/**
 * Server-side <head> metadata for marketing routes (title, description, canonical, OG, robots).
 * Replaces the client-only MarketingSeo effect so crawlers see unique tags in the initial HTML.
 */
import type { Metadata } from 'next'
import { ensureSeedData } from '@/lib/storage/ensureSeed'
import { isEditorialPlaceholderText } from '@/lib/cms/editorialPlaceholders'
import { getBlogPost, getPublishedPage, getSeoRow, type SeoRow } from '@/lib/cms/publicRead'
import { normalizePath, resolveMarketLocaleFromPath, stripMarketPrefix } from '@/lib/seo/marketFromPath'
import { marketingPagesSeo, OG_IMAGE_PATH, SITE_ORIGIN, absoluteUrl } from '@/config/siteSeo'
import { getResourceBySlug } from '@/content/resources'
import {
  getCityBySlug,
  getCitySeoDescription,
  getCitySeoTitle,
  getCitySlugFromPageSlug,
  isCityLandingSlug,
} from '@/content/cityLandingContent'

const PRICING_PK_TITLE = 'FuelStation Pricing | Petrol Pump Software Plans in Pakistan'
const PRICE_IN_TEXT = /(?:rs\.?|pkr|afn|₨|\$|usd)\s?\d|\d[\d,.]*\s?(?:rs\b|pkr|afn|usd|\/\s?(?:mo|month|yr|year))/i

const OG_LOCALE: Record<string, string> = {
  'en-PK': 'en_PK',
  'fa-AF': 'fa_AF',
  'ps-AF': 'ps_AF',
  'en-AF': 'en_AF',
}

/**
 * Canonical is always apex + self path, no trailing slash.
 * Next.js `trailingSlash: false` emits homepage as `https://petroleu.com` (not `.../`).
 */
export function canonicalUrlForPath(pathname: string): string {
  const p = normalizePath(pathname)
  return p === '/' ? SITE_ORIGIN.replace(/\/+$/, '') : `${SITE_ORIGIN.replace(/\/+$/, '')}${p}`
}

function clean(v: unknown): string {
  if (typeof v !== 'string') return ''
  const t = v.trim()
  return t && !isEditorialPlaceholderText(t) ? t : ''
}

function pathLabel(logical: string): string {
  if (logical === '/') return 'Home'
  const last = logical.split('/').filter(Boolean).pop() || ''
  return last
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim()
}

type Resolved = { title: string; description: string; noindex: boolean; ogImage?: string }

export async function resolveMarketingMetadata(pathname: string): Promise<Metadata> {
  await ensureSeedData()
  const self = normalizePath(pathname)
  const { market, locale } = resolveMarketLocaleFromPath(self)
  const logical = stripMarketPrefix(self) as string

  const [seoLocalized, seoLogical] = await Promise.all([
    getSeoRow(market, locale, self),
    logical !== self ? getSeoRow(market, locale, logical) : Promise.resolve(null as SeoRow | null),
  ])
  // 1) CMS seo row for the localized path, 2) CMS seo row for the logical path
  const cmsSeo = clean(seoLocalized?.title) || clean(seoLocalized?.og_title) ? seoLocalized : seoLogical
  const seoTitle = clean(cmsSeo?.title) || clean(cmsSeo?.og_title)
  const seoDescription = clean(cmsSeo?.description) || clean(cmsSeo?.og_description)

  let title = seoTitle
  let description = seoDescription
  let noindex = cmsSeo?.noindex === true

  // 3) static marketingPagesSeo for the logical path
  const isPricing = logical === '/pricing'
  const staticSeo = (marketingPagesSeo as Record<string, { title: string; description: string }>)[logical]
  if (isPricing) {
    const { getMarketPricing, formatMoney, marketOffersSchemaAllowed } = await import(
      '@/lib/cms/marketPricing'
    )
    const mp = await getMarketPricing(market)
    if (market === 'af' && PRICE_IN_TEXT.test(description)) {
      // AF amounts unconfirmed — strip any price-like meta
      description = ''
    }
    if (market === 'pk') {
      // Canonical themed pricing title (overrides stale CMS seo rows).
      title = PRICING_PK_TITLE
      if (marketOffersSchemaAllowed(mp) || mp.pricesConfirmed) {
        const lite = mp.plans.find((p) => p.id === 'lite')
        const pro = mp.plans.find((p) => p.id === 'professional')
        const auto = mp.plans.find((p) => p.id === 'automation')
        const cur = mp.currency || 'PKR'
        if (lite?.monthly && pro?.monthly && auto?.monthly) {
          description = `FuelStation petrol pump software plans for Pakistan: Lite ${formatMoney(lite.monthly, cur)}/mo, Professional ${formatMoney(pro.monthly, cur)}/mo, Automation Station ${formatMoney(auto.monthly, cur)}/mo. Guided 30-day pilot, money-back guarantee. Book a demo.`
        } else if (!description) {
          description =
            (marketingPagesSeo as Record<string, { description?: string }>)['/pricing']?.description ||
            description
        }
      } else if (PRICE_IN_TEXT.test(description)) {
        description = ''
      }
    }
  }
  if (staticSeo) {
    title ||= staticSeo.title
    description ||= staticSeo.description
  }

  // 4) blog post, 5) CMS page / city landing
  const segments = logical.split('/').filter(Boolean)
  if ((!title || !description) && segments[0] === 'blog' && segments.length === 2) {
    const post = await getBlogPost(market, locale, segments[1])
    // PK also renders static resources (content/resources.js) when the CMS has no post.
    const staticPost =
      !post && market === 'pk'
        ? (getResourceBySlug(segments[1]) as { title?: string; description?: string; seoTitle?: string; seoDescription?: string } | null)
        : null
    if (post) {
      title ||= clean(post.seo_title) || (clean(post.title) && `${clean(post.title)} — FuelStation Resources`)
      description ||= clean(post.seo_description) || clean(post.excerpt)
    } else if (staticPost) {
      title ||= clean(staticPost.seoTitle) || (clean(staticPost.title) && `${clean(staticPost.title)} — FuelStation Resources`)
      description ||= clean(staticPost.seoDescription) || clean(staticPost.description)
    } else if (!cmsSeo) {
      noindex = true
    }
  } else if (segments.length === 1 && !staticSeo && (!title || !description)) {
    const slug = segments[0]
    const { page } = await getPublishedPage(market, locale, slug)
    if (isCityLandingSlug(slug)) {
      const city = getCityBySlug(getCitySlugFromPageSlug(slug))
      if (city) {
        title ||= getCitySeoTitle(city)
        description ||= clean(page?.description) || getCitySeoDescription(city)
      }
    } else if (page) {
      title ||= clean(page.title)
      description ||= clean(page.description)
    } else if (!cmsSeo) {
      // Unknown slug renders the 404 view — keep it out of the index.
      noindex = true
    }
  }

  // 6) safe fallback
  const fallbackLabel = pathLabel(logical)
  const resolved: Resolved = {
    title: title || `FuelStation | ${fallbackLabel}`,
    description: description || (marketingPagesSeo['/'] as { description: string }).description,
    noindex,
    ogImage: clean(cmsSeo?.og_image) || undefined,
  }

  const canonical = canonicalUrlForPath(self)
  const ogImage = absoluteUrl(resolved.ogImage || OG_IMAGE_PATH)

  return {
    // `absolute` bypasses the root layout template ('%s | FuelStation') so the brand is never doubled.
    title: { absolute: resolved.title },
    description: resolved.description,
    alternates: { canonical },
    openGraph: {
      type: 'website',
      siteName: 'FuelStation',
      title: resolved.title,
      description: resolved.description,
      url: canonical,
      locale: clean(cmsSeo?.og_locale).replace('-', '_') || OG_LOCALE[locale] || 'en_PK',
      images: [{ url: ogImage }],
    },
    twitter: {
      card: 'summary_large_image',
      title: resolved.title,
      description: resolved.description,
      images: [ogImage],
    },
    robots: resolved.noindex
      ? { index: false, follow: false }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            'max-image-preview': 'large',
            'max-snippet': -1,
            'max-video-preview': -1,
          },
        },
  }
}
