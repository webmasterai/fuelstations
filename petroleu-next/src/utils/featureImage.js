/**
 * Normalize CMS feature card image fields to one public URL.
 * Prefer the card's own image_url; never invent mockups over a bound CMS image;
 * never let a stale dashboard_image_url override a real feature image_url.
 */

/** Stable English title → mockup key (unique 9/9 semantic mapping). */
export const FEATURE_TITLE_TO_MOCKUP_KEY = {
  'Nozzle Reading Management': 'sales-billing', // invoice shows Nozzle #2
  'Tank Dipping & Stock Control': 'stock-dip',
  'Cash & Credit Sales': 'cash-credit',
  'Customer Credit Management': 'sales-billing', // credit bills / invoices
  'Daily Closing Reports': 'reporting-dashboard',
  'Accounts & Ledgers': 'staff-shift',
  'Mobile Owner Dashboard': 'remote-visibility',
  'Automation Station Monitoring': 'fuel-inventory',
  'AI Reporting & Business Analysis': 'cloud-access',
}

export const FEATURE_TITLE_TO_IMAGE = Object.fromEntries(
  Object.entries(FEATURE_TITLE_TO_MOCKUP_KEY).map(([title, key]) => [
    title,
    `/media/features/feature-mockup-${key}.svg`,
  ]),
)

function firstNonEmpty(...vals) {
  for (const value of vals) {
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

export function resolveFeatureImageUrl(item) {
  if (!item || typeof item !== 'object') return ''
  const data = item.data && typeof item.data === 'object' ? item.data : null

  // 1) Explicit feature image fields (never prefer dashboard_* over these)
  const primary = firstNonEmpty(
    item.image_url,
    item.imageUrl,
    data?.image_url,
    data?.imageUrl,
    item.image,
    data?.image,
    item.thumbnail,
    data?.thumbnail,
    item.mediaUrl,
    data?.mediaUrl,
  )
  if (primary) return primary

  // 2) Stale dashboard alias only when no feature image exists
  const dashboard = firstNonEmpty(item.dashboard_image_url, item.dashboardImageUrl)
  if (dashboard) return dashboard

  // 3) Stable title → mockup hint (CMS-bound rows above always win)
  const title = typeof item.title === 'string' ? item.title.trim() : ''
  if (title && FEATURE_TITLE_TO_IMAGE[title]) return FEATURE_TITLE_TO_IMAGE[title]

  return ''
}

export function resolveFeatureImageAlt(item) {
  if (!item || typeof item !== 'object') return ''
  const data = item.data && typeof item.data === 'object' ? item.data : null
  return (
    (typeof item.image_alt === 'string' && item.image_alt) ||
    (typeof item.imageAlt === 'string' && item.imageAlt) ||
    (typeof data?.image_alt === 'string' && data.image_alt) ||
    (typeof item.title === 'string' && item.title) ||
    ''
  )
}
