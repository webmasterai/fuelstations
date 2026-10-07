import { useCmsQuery } from './useCmsQuery'
import { useMarketLocale } from '../context/MarketLocaleContext'
import { isEditorialPlaceholderText } from '../lib/cms/editorialPlaceholders'

function scrub(value) {
  const text = value == null ? '' : String(value)
  return isEditorialPlaceholderText(text) ? '' : text
}

/** CMS hero for inner marketing pages. AF never falls back to English hardcodes. */
export function usePageHero(page, englishFallback = {}) {
  const { isAfghanistan } = useMarketLocale()
  const { data } = useCmsQuery(['hero', page], `/hero/${page}`)

  if (data) {
    const title = scrub(data.heading || data.title)
    const subtitle = scrub(data.subheading || data.description)
    const badge = scrub(data.badge || data.eyebrow)
    // Keep a good title even if subtitle/badge still carry draft markers.
    if (title) {
      return { badge, title, subtitle, loaded: true }
    }
  }

  if (isAfghanistan) {
    return { badge: '', title: '', subtitle: '', loaded: true }
  }

  return {
    badge: englishFallback.badge || '',
    title: englishFallback.title || '',
    subtitle: englishFallback.subtitle || '',
    loaded: true,
  }
}
