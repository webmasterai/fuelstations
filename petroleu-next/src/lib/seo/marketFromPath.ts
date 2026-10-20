/**
 * Server-safe market/locale resolution from a URL pathname.
 * Mirrors `resolveMarketLocale` in src/context/MarketLocaleContext.jsx (client, react-router)
 * so server prefetch/metadata use the exact same market + locale as the client query keys.
 */

export type MarketLocale = {
  market: 'pk' | 'af'
  locale: 'en-PK' | 'fa-AF' | 'ps-AF' | 'en-AF'
  dir: 'ltr' | 'rtl'
  isAfghanistan: boolean
  routePrefix: '' | '/af' | '/af/ps' | '/af/en'
}

/** Strip query/hash and trailing slashes (except root). Always returns a leading-slash path. */
export function normalizePath(pathname: string): string {
  const raw = String(pathname || '/')
  const noQuery = raw.split('#')[0].split('?')[0].trim()
  const withSlash = noQuery.startsWith('/') ? noQuery : `/${noQuery}`
  return withSlash.replace(/\/+$/, '') || '/'
}

/** Strip market prefix to get the shared logical path (`/af/en/faq` → `/faq`). Server-safe. */
export function stripMarketPrefix(pathname: string): string {
  const path = normalizePath(pathname)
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

export function resolveMarketLocaleFromPath(pathname: string): MarketLocale {
  const path = normalizePath(pathname)

  if (path === '/af' || path.startsWith('/af/')) {
    if (path === '/af/ps' || path.startsWith('/af/ps/')) {
      return { market: 'af', locale: 'ps-AF', dir: 'rtl', isAfghanistan: true, routePrefix: '/af/ps' }
    }
    if (path === '/af/en' || path.startsWith('/af/en/')) {
      return { market: 'af', locale: 'en-AF', dir: 'ltr', isAfghanistan: true, routePrefix: '/af/en' }
    }
    return { market: 'af', locale: 'fa-AF', dir: 'rtl', isAfghanistan: true, routePrefix: '/af' }
  }

  return { market: 'pk', locale: 'en-PK', dir: 'ltr', isAfghanistan: false, routePrefix: '' }
}
