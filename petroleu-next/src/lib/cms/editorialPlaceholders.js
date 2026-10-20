/**
 * Editorial translation markers must never appear on public pages.
 * They may still exist in CMS draft/admin records for untranslated locales.
 */

const PLACEHOLDER_RE =
  /\[Translation required\]|Translation required\s*[—\-–]|unpublished\s+(Pakistan|Afghanistan|افغانستان)\s+draft|Iranian Persian as approved Dari|Do not use Iranian Persian/i

/** Broken CMS QA / storage-test chrome that must never reach public pages. */
const STORE_TEST_RE = /تست\s*ذخیره|د\s*ذخیره\s*ازموینه|store\s*test/i

export function isEditorialPlaceholderText(value) {
  if (value == null) return false
  const s = String(value)
  return PLACEHOLDER_RE.test(s) || STORE_TEST_RE.test(s)
}

export function sectionHasEditorialPlaceholder(section) {
  if (!section || typeof section !== 'object') return false
  const data = section.data && typeof section.data === 'object' ? section.data : {}
  if (data.translation_required === true) return true
  if (isEditorialPlaceholderText(section.title)) return true
  if (isEditorialPlaceholderText(section.description)) return true
  if (isEditorialPlaceholderText(section.content)) return true
  if (isEditorialPlaceholderText(section.heading)) return true
  if (isEditorialPlaceholderText(section.subheading)) return true
  return false
}

const SCRUB_KEYS = [
  'title',
  'heading',
  'description',
  'subheading',
  'content',
  'badge',
  'eyebrow',
  'top_bar_left_text',
  'footer_credit',
]

/** Strip placeholder fields for public API payloads (returns shallow copy). */
export function scrubEditorialPlaceholders(payload) {
  if (!payload || typeof payload !== 'object') return payload
  const out = { ...payload }
  for (const key of SCRUB_KEYS) {
    if (isEditorialPlaceholderText(out[key])) out[key] = ''
  }
  if (out.data && typeof out.data === 'object' && !Array.isArray(out.data)) {
    const data = { ...out.data }
    for (const key of SCRUB_KEYS) {
      if (isEditorialPlaceholderText(data[key])) data[key] = ''
    }
    out.data = data
  }
  if (out.translation_required) out.translation_required = false
  return out
}
