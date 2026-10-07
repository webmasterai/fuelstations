import { useMarketLocale } from '../context/MarketLocaleContext'
import { marketPath } from './marketPath'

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

/** Strip market prefix to get the shared logical path (`/af/en/faq` → `/faq`). */
export function stripMarketPrefix(pathname) {
  const path = (pathname || '/').replace(/\/+$/, '') || '/'
  if (path === '/af/ps' || path.startsWith('/af/ps/')) {
    const rest = path.slice('/af/ps'.length) || '/'
    return rest.startsWith('/') ? rest : `/${rest}`
  }
  if (path === '/af/en' || path.startsWith('/af/en/')) {
    const rest = path.slice('/af/en'.length) || '/'
    return rest.startsWith('/') ? rest : `/${rest}`
  }
  if (path === '/af' || path.startsWith('/af/')) {
    const rest = path.slice('/af'.length) || '/'
    return rest.startsWith('/') ? rest : `/${rest}`
  }
  return path
}

/** Build same-page alternates for hreflang across PK + AF locales. */
export function hreflangAlternatesForLogicalPath(logicalPath) {
  const logical = stripMarketPrefix(logicalPath)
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
