/**
 * Normalize CMS feature card image fields to one public URL.
 * Prefer relative /media/... paths; never invent hardcoded mockups when CMS is bound.
 */
export function resolveFeatureImageUrl(item) {
  if (!item || typeof item !== 'object') return ''
  const data = item.data && typeof item.data === 'object' ? item.data : null
  const candidates = [
    item.image_url,
    item.imageUrl,
    item.image,
    item.thumbnail,
    item.mediaUrl,
    item.dashboard_image_url,
    item.dashboardImageUrl,
    data?.image_url,
    data?.imageUrl,
    data?.image,
    data?.thumbnail,
    data?.mediaUrl,
  ]
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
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
