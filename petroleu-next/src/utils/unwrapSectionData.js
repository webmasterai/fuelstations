/**
 * Public CMS section payloads flatten `data` onto the root (see sectionData in
 * api/cms/[...path]/route.ts). Admin/editor rows may still nest fields under `data`.
 *
 * Merge nested `data` over the root when present so both shapes work.
 */
export function unwrapSectionData(section) {
  if (!section || typeof section !== 'object' || Array.isArray(section)) return {}
  const nested = section.data
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    return { ...section, ...nested }
  }
  return section
}
