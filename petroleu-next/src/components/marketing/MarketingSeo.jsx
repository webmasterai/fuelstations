import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { absoluteUrl, marketingPagesSeo, OG_IMAGE_PATH, SITE_ORIGIN } from '../../config/siteSeo'
import { resolveMarketLocale } from '../../context/MarketLocaleContext'
import { useCmsQuery } from '../../hooks/useCmsQuery'
import {
  hreflangAlternatesForLogicalPath,
  stripMarketPrefix,
} from '../../utils/seoPath'
import { marketPath } from '../../utils/marketPath'

function upsertMetaName(name, content) {
  if (content == null || content === '') return
  let el = document.head.querySelector(`meta[name="${name}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute('name', name)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertMetaProperty(property, content) {
  if (content == null || content === '') return
  let el = document.head.querySelector(`meta[property="${property}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute('property', property)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]')
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

/** Force canonical host to https://petroleu.com (never Coolify / www / localhost). */
function canonicalizePublicUrl(urlOrPath) {
  const origin = SITE_ORIGIN.replace(/\/+$/, '')
  if (!urlOrPath) return origin
  try {
    if (/^https?:\/\//i.test(urlOrPath)) {
      const u = new URL(urlOrPath)
      const path = u.pathname.replace(/\/+$/, '') || '/'
      return path === '/' ? origin : `${origin}${path}`
    }
  } catch {
    /* fall through */
  }
  const path = urlOrPath.startsWith('/') ? urlOrPath : `/${urlOrPath}`
  const normalized = path.replace(/\/+$/, '') || '/'
  return normalized === '/' ? origin : `${origin}${normalized}`
}

/**
 * Updates document title and core SEO / social meta for SPA routes.
 * Priority: props → CMS seo.json row → static marketingPagesSeo map.
 * Canonical always uses https://petroleu.com with the current market+locale path.
 *
 * `path` may be a logical PK path (`/faq`) or a full locale path (`/af/en/faq`).
 * Logical paths are prefixed for the active market/locale.
 */
export function MarketingSeo({
  title: titleProp,
  description: descriptionProp,
  keywords: keywordsProp,
  path: pathProp,
  noindex = false,
  /** When false, skip CMS seo lookup (rare). Default true. */
  useCmsSeo = true,
}) {
  const location = useLocation()
  const marketLocale = resolveMarketLocale(location.pathname)

  const logicalFromProp =
    pathProp != null ? stripMarketPrefix(pathProp) : stripMarketPrefix(location.pathname)
  const localizedPath = marketPath(logicalFromProp, marketLocale.routePrefix)
  const normalized = (localizedPath || '/').replace(/\/+$/, '') || '/'
  // CMS seo rows are typically stored under logical PK paths; also try localized.
  const cmsPathLogical = logicalFromProp.replace(/\/+$/, '') || '/'
  const cmsPathLocalized = normalized

  const { data: cmsSeoLocalized } = useCmsQuery(['seo', cmsPathLocalized], '/seo', {
    enabled: useCmsSeo,
    config: { params: { path: cmsPathLocalized === '/' ? '/' : cmsPathLocalized } },
    staleTime: 60_000,
    retry: 0,
  })
  const { data: cmsSeoLogical } = useCmsQuery(['seo', 'logical', cmsPathLogical], '/seo', {
    enabled: useCmsSeo && cmsPathLogical !== cmsPathLocalized,
    config: { params: { path: cmsPathLogical === '/' ? '/' : cmsPathLogical } },
    staleTime: 60_000,
    retry: 0,
  })
  const cmsSeo = cmsSeoLocalized?.title || cmsSeoLocalized?.canonical_url ? cmsSeoLocalized : cmsSeoLogical

  const cfg = marketingPagesSeo[cmsPathLogical] || marketingPagesSeo[normalized] || marketingPagesSeo['/']
  const title =
    titleProp ||
    cmsSeo?.title ||
    cmsSeo?.og_title ||
    cfg.title
  const description =
    descriptionProp ||
    cmsSeo?.description ||
    cmsSeo?.og_description ||
    cfg.description
  const keywords = keywordsProp || cmsSeo?.keywords || cfg.keywords

  // Canonical must reflect the current market+locale URL, not a PK path on AF pages.
  // Only honor CMS canonical when it already targets the same localized path (or is empty).
  let canonicalCandidate = normalized === '/' ? '/' : normalized
  if (cmsSeo?.canonical_url) {
    const cmsCanon = canonicalizePublicUrl(cmsSeo.canonical_url)
    const expected = canonicalizePublicUrl(normalized)
    const cmsPathOnly = (() => {
      try {
        return new URL(cmsCanon).pathname.replace(/\/+$/, '') || '/'
      } catch {
        return normalized
      }
    })()
    const sameLocale =
      cmsPathOnly === normalized ||
      (!marketLocale.isAfghanistan && !String(cmsPathOnly).startsWith('/af'))
    if (sameLocale && marketLocale.isAfghanistan) {
      // On AF, only accept canonicals that stay under this locale prefix
      if (cmsPathOnly === normalized || cmsPathOnly.startsWith(marketLocale.routePrefix || '/af')) {
        canonicalCandidate = cmsPathOnly
      }
    } else if (!marketLocale.isAfghanistan) {
      canonicalCandidate = cmsPathOnly.startsWith('/af') ? normalized : cmsPathOnly
    }
    void expected
  }
  const canonical = canonicalizePublicUrl(canonicalCandidate)

  const ogImage = absoluteUrl(cmsSeo?.og_image || OG_IMAGE_PATH)
  const ogLocale = (cmsSeo?.og_locale || marketLocale.locale || 'en-PK').replace('-', '_')
  const effectiveNoindex = noindex || cmsSeo?.noindex === true

  useEffect(() => {
    document.title = title
    upsertMetaName('description', description)
    upsertMetaName('keywords', keywords)
    upsertMetaName(
      'robots',
      effectiveNoindex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    )

    upsertCanonical(canonical)

    upsertMetaProperty('og:type', 'website')
    upsertMetaProperty('og:url', canonical)
    upsertMetaProperty('og:title', title)
    upsertMetaProperty('og:description', description)
    upsertMetaProperty('og:image', ogImage)
    upsertMetaProperty('og:locale', ogLocale)
    upsertMetaProperty('og:site_name', 'Petroleu')

    upsertMetaName('twitter:card', 'summary_large_image')
    upsertMetaName('twitter:title', title)
    upsertMetaName('twitter:description', description)
    upsertMetaName('twitter:image', ogImage)

    document.head.querySelectorAll('link[data-cms-hreflang]').forEach((el) => el.remove())
    const alternates = hreflangAlternatesForLogicalPath(cmsPathLogical).map((a) => ({
      hreflang: a.hreflang,
      href: absoluteUrl(a.hrefPath),
    }))
    for (const a of alternates) {
      const link = document.createElement('link')
      link.setAttribute('rel', 'alternate')
      link.setAttribute('hreflang', a.hreflang)
      link.setAttribute('href', a.href)
      link.setAttribute('data-cms-hreflang', '1')
      document.head.appendChild(link)
    }
  }, [
    title,
    description,
    keywords,
    canonical,
    ogImage,
    ogLocale,
    effectiveNoindex,
    marketLocale.isAfghanistan,
    cmsPathLogical,
    normalized,
  ])

  return null
}
