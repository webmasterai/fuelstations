'use client'

import { useMarketLocale } from '../context/MarketLocaleContext'
import { marketPath } from './marketPath'
import { stripMarketPrefix as stripPrefix } from '../lib/seo/marketFromPath'

export { stripMarketPrefix } from '../lib/seo/marketFromPath'

/**
 * Resolve the public SEO path for the current market/locale.
 * Prefer an explicit logical path (e.g. `/faq`); falls back to location pathname.
 * Always returns the market-prefixed route for AF (e.g. `/af/en/faq`).
 */
export function useLocalizedSeoPath(logicalPath) {
  const { routePrefix } = useMarketLocale()
  if (logicalPath == null || logicalPath === '') {
    return routePrefix || '/'
  }
  return marketPath(logicalPath, routePrefix)
}

/** Build same-page alternates for hreflang across PK + AF locales. */
export function hreflangAlternatesForLogicalPath(logicalPath) {
  const logical = stripPrefix(logicalPath)
  const suffix = logical === '/' ? '' : logical
  return [
    { hreflang: 'en-pk', hrefPath: logical === '/' ? '/' : logical },
    { hreflang: 'fa-af', hrefPath: `/af${suffix || ''}` || '/af' },
    { hreflang: 'ps-af', hrefPath: `/af/ps${suffix}` },
    { hreflang: 'en-af', hrefPath: `/af/en${suffix}` },
    { hreflang: 'x-default', hrefPath: logical === '/' ? '/' : logical },
  ].map((a) => ({
    ...a,
    hrefPath: a.hrefPath === '/af' ? '/af' : a.hrefPath.replace(/\/+$/, '') || '/',
  }))
}
