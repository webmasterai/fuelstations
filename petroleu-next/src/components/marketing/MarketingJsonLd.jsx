/**
 * JSON-LD: Organization + SoftwareApplication + WebSite (+ optional WebPage + FAQ).
 * Helps brand and product discovery (Google rich results / knowledge panel signals).
 * Market/locale aware — never emit PK contact/address on Afghanistan pages.
 */
'use client'

import { SITE_ORIGIN, absoluteUrl, marketingPagesSeo, OG_IMAGE_PATH } from '../../config/siteSeo'
import { websiteContent } from '../../content/websiteContent'
import { useMarketLocale } from '../../context/MarketLocaleContext'
import { marketPath } from '../../utils/marketPath'
import { stripMarketPrefix } from '../../utils/seoPath'

export function MarketingJsonLd({
  siteName = 'Petroleu',
  description,
  url,
  /** Extra profile URLs (e.g. Google Business) — verified links only */
  sameAs = [],
}) {
  const { market, locale, isAfghanistan, routePrefix } = useMarketLocale()
  const origin = SITE_ORIGIN.replace(/\/$/, '')
  const pageUrl = (url || (isAfghanistan ? `${origin}${routePrefix || '/af'}` : origin)).replace(
    /\/$/,
    '',
  )
  const orgId = `${pageUrl}#organization`
  const websiteId = `${pageUrl}#website`
  const appId = `${pageUrl}#software`
  const logoUrl = `${origin}/icons/icon-512.png`
  const brand = websiteContent.brand
  const verifiedSameAs = sameAs.filter(Boolean)

  const inLanguage = locale || (isAfghanistan ? 'fa-AF' : 'en-PK')
  const areaServed = isAfghanistan ? 'AF' : 'PK'
  const availableLanguage = isAfghanistan
    ? locale === 'ps-AF'
      ? ['Pashto', 'English']
      : locale === 'en-AF'
        ? ['English', 'Dari', 'Pashto']
        : ['Dari', 'English']
    : ['English', 'Urdu']

  const defaultDesc = isAfghanistan
    ? 'Petrol pump and fuel station management software for Afghanistan.'
    : 'Official site for Petroleu — petrol pump and fuel station management software in Pakistan.'

  const org = {
    '@type': 'Organization',
    '@id': orgId,
    name: siteName,
    url: pageUrl || origin,
    logo: { '@type': 'ImageObject', url: logoUrl },
    description:
      description ||
      (isAfghanistan
        ? 'Fuel station management software for petrol pumps in Afghanistan.'
        : 'Fuel station management software for petrol pumps in Pakistan.'),
    ...(verifiedSameAs.length ? { sameAs: verifiedSameAs } : {}),
  }

  // PK-only contact / address — omit on AF rather than leaking Karachi/+92
  if (!isAfghanistan) {
    org.email = brand.salesEmail
    org.telephone = brand.phoneTel
    org.contactPoint = [
      {
        '@type': 'ContactPoint',
        contactType: 'sales',
        email: brand.salesEmail,
        telephone: brand.phoneTel,
        areaServed: 'PK',
        availableLanguage: ['English', 'Urdu'],
      },
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: brand.supportEmail,
        telephone: brand.phoneTel,
        areaServed: 'PK',
        availableLanguage: ['English', 'Urdu'],
      },
    ]
    if (brand.addressPk) {
      org.address = {
        '@type': 'PostalAddress',
        streetAddress: brand.addressPk,
        addressLocality: 'Karachi',
        addressRegion: 'Sindh',
        addressCountry: 'PK',
      }
    }
  } else {
    org.contactPoint = [
      {
        '@type': 'ContactPoint',
        contactType: 'sales',
        areaServed: 'AF',
        availableLanguage,
      },
    ]
  }

  const pricingPath = marketPath('/pricing', routePrefix)

  const graph = [
    {
      '@type': 'WebSite',
      '@id': websiteId,
      url: pageUrl || origin,
      name: siteName,
      inLanguage,
      publisher: { '@id': orgId },
      description: description || defaultDesc,
    },
    org,
    {
      '@type': 'SoftwareApplication',
      '@id': appId,
      name: `${siteName} — Fuel Station Management`,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web, Windows, Linux',
      description:
        description ||
        'Petrol pump management with nozzle readings, tank dipping, credit billing, shift closing, accounts, and financial reports.',
      provider: { '@id': orgId },
      // Point to the pricing page; do not invent Offer price/availability until owner confirms.
      url: `${origin}${pricingPath === '/' ? '/pricing' : pricingPath}`,
    },
  ]

  void market

  const payload = {
    '@context': 'https://schema.org',
    '@graph': graph,
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(payload) }}
    />
  )
}

/** Lightweight JSON-LD for inner marketing routes (uses `marketingPagesSeo`). */
export function MarketingPageJsonLd({ path }) {
  const { locale, routePrefix, isAfghanistan } = useMarketLocale()
  const logical = stripMarketPrefix(path || '/')
  const localized = marketPath(logical, routePrefix)
  const normalized = (localized || '/').replace(/\/+$/, '') || '/'
  const cfg = marketingPagesSeo[logical] || marketingPagesSeo[normalized]
  if (!cfg) return null
  const pageUrl = absoluteUrl(normalized === '/' ? '/' : normalized)
  const siteOrigin = SITE_ORIGIN.replace(/\/$/, '')
  const homeUrl = absoluteUrl(routePrefix || '/')

  const breadcrumb =
    normalized !== (routePrefix || '/') && normalized !== '/'
      ? {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'Home',
              item: homeUrl,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: cfg.title.split('—')[0].trim(),
              item: pageUrl,
            },
          ],
        }
      : null

  const graph = [
    {
      '@type': 'WebPage',
      name: cfg.title,
      description: cfg.description,
      url: pageUrl,
      inLanguage: locale || (isAfghanistan ? 'fa-AF' : 'en-PK'),
      isPartOf: {
        '@type': 'WebSite',
        name: 'Petroleu',
        url: siteOrigin,
      },
    },
    ...(breadcrumb ? [breadcrumb] : []),
  ]

  const payload = { '@context': 'https://schema.org', '@graph': graph }
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(payload) }}
    />
  )
}

function isSchemaPricedAmount(raw) {
  const price = String(raw || '').trim()
  if (!price) return false
  if (/call|contact|special|custom|quote/i.test(price)) return false
  return /\d/.test(price)
}

/**
 * Offer JSON-LD from market-pricing plans. Only call when `offersSchemaAllowed` is true.
 * Yearly Offers only when `includeYearly` (yearlyEnabled + valid yearly prices).
 * Never invent availability / priceValidUntil / fake ratings.
 */
export function MarketingPricingOffersJsonLd({
  plans = [],
  currency = 'PKR',
  pagePath = '/pricing',
  includeYearly = false,
}) {
  const pageUrl = absoluteUrl(pagePath)
  const offers = []
  for (const p of plans || []) {
    if (isSchemaPricedAmount(p.price)) {
      offers.push({
        '@type': 'Offer',
        name: p.name || p.title,
        price: String(p.price).replace(/[^\d.]/g, ''),
        priceCurrency: currency,
        url: pageUrl,
      })
    }
    if (includeYearly && isSchemaPricedAmount(p.price_yearly)) {
      offers.push({
        '@type': 'Offer',
        name: `${p.name || p.title} (yearly)`,
        price: String(p.price_yearly).replace(/[^\d.]/g, ''),
        priceCurrency: currency,
        url: pageUrl,
      })
    }
  }
  if (!offers.length || !currency) return null
  const payload = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Petroleu — Fuel Station Management',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web, Windows, Linux',
    offers,
  }
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(payload) }}
    />
  )
}

/** FAQ JSON-LD for Google rich results — pass `faqs` array of {question, answer}. */
export function MarketingFaqJsonLd({ faqs = [] }) {
  if (!faqs.length) return null
  const payload = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  }
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(payload) }}
    />
  )
}

/** BlogPosting JSON-LD for published CMS / resource articles. */
export function MarketingBlogPostingJsonLd({
  title,
  description,
  url,
  image,
  datePublished,
  dateModified,
  authorName = 'Petroleu',
}) {
  if (!title || !url) return null
  const payload = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: title,
    description: description || undefined,
    mainEntityOfPage: absoluteUrl(url),
    image: image ? absoluteUrl(image) : absoluteUrl(OG_IMAGE_PATH),
    datePublished: datePublished || undefined,
    dateModified: dateModified || datePublished || undefined,
    author: {
      '@type': 'Organization',
      name: authorName,
      url: SITE_ORIGIN,
    },
    publisher: {
      '@type': 'Organization',
      name: 'Petroleu',
      url: SITE_ORIGIN,
      logo: {
        '@type': 'ImageObject',
        url: absoluteUrl('/icons/icon-512.png'),
      },
    },
  }
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(payload) }}
    />
  )
}
