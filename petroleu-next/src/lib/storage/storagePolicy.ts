/**
 * Production CMS storage policy — persistent runtime data under /app/storage.
 *
 * Seed/bootstrap may initialize empty storage. Existing runtime files always win.
 */

/** Runtime / sensitive JSON that seed must NEVER overwrite or replace. */
export const NEVER_OVERWRITE_JSON = [
  'users.json',
  'inquiries.json',
] as const

/** Website content JSON that may be seeded when missing (never overwrite if present). */
export const SAFE_SEED_JSON = [
  'pages.json',
  'sections.json',
  'navigation.json',
  'seo.json',
  'blog-posts.json',
  'blog-categories.json',
  'markets.json',
  'locales.json',
  'media.json',
  'settings.json',
  'market-pricing.json',
] as const

export function isNeverOverwriteJson(fileName: string): boolean {
  const base = fileName.endsWith('.json') ? fileName : `${fileName}.json`
  return (NEVER_OVERWRITE_JSON as readonly string[]).includes(base)
}

export function isSafeSeedJson(fileName: string): boolean {
  const base = fileName.endsWith('.json') ? fileName : `${fileName}.json`
  return (SAFE_SEED_JSON as readonly string[]).includes(base)
}

/** Default runtime paths (production Docker / Coolify). */
export const DEFAULT_CMS_DATA_DIR = '/app/storage/data'
export const DEFAULT_CMS_UPLOAD_DIR = '/app/storage/uploads'
export const DEFAULT_CMS_BACKUP_DIR = '/app/storage/backups'
export const DEFAULT_CMS_SEED_DIR = '/app/storage-seed'
