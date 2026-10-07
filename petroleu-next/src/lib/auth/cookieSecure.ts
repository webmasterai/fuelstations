/**
 * Secure cookie flag:
 * - CMS_COOKIE_SECURE=true|false wins when set
 * - https:// NEXT_PUBLIC_SITE_URL → Secure
 * - http:// NEXT_PUBLIC_SITE_URL → not Secure (local HTTP / next start)
 * - otherwise Secure only in production (typical HTTPS Coolify deploy)
 */
export function resolveCookieSecure(
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (env.CMS_COOKIE_SECURE === 'true') return true
  if (env.CMS_COOKIE_SECURE === 'false' || env.CMS_COOKIE_SECURE === '0') return false
  const site = (env.NEXT_PUBLIC_SITE_URL || '').trim()
  if (site.startsWith('https://')) return true
  if (site.startsWith('http://')) return false
  return env.NODE_ENV === 'production'
}
