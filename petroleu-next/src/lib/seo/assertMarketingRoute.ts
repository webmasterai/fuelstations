/**
 * Server-side existence checks so unknown URLs return HTTP 404 (not soft 200).
 */
import { ensureSeedData } from '@/lib/storage/ensureSeed'
import { blogExists, pageExists } from '@/lib/cms/publicRead'
import { getResourceBySlug } from '@/content/resources'
import { isCityLandingSlug } from '@/content/cityLandingContent'
import { normalizePath, resolveMarketLocaleFromPath, stripMarketPrefix } from '@/lib/seo/marketFromPath'

export async function assertBlogSlugExists(pathname: string): Promise<boolean> {
  await ensureSeedData()
  const self = normalizePath(pathname)
  const { market, locale } = resolveMarketLocaleFromPath(self)
  const logical = stripMarketPrefix(self)
  const segments = logical.split('/').filter(Boolean)
  if (segments[0] !== 'blog' || segments.length !== 2) return false
  const slug = segments[1]
  if (await blogExists(market, locale, slug)) return true
  // PK also serves static resources when CMS has no post
  if (market === 'pk' && getResourceBySlug(slug)) return true
  return false
}

export async function assertCmsOrCitySlugExists(pathname: string): Promise<boolean> {
  await ensureSeedData()
  const self = normalizePath(pathname)
  const { market, locale } = resolveMarketLocaleFromPath(self)
  const logical = stripMarketPrefix(self)
  const segments = logical.split('/').filter(Boolean)
  if (segments.length !== 1) return false
  const slug = segments[0]
  if (isCityLandingSlug(slug)) return true
  return pageExists(market, locale, slug)
}
