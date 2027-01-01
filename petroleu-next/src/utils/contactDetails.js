/**
 * Parse and deduplicate CMS-managed contact emails and country-grouped phone numbers.
 * All values come from CMS settings / layout data — nothing is hardcoded here.
 */

function normalizeEmail(raw) {
  const value = String(raw || '').trim()
  if (!value || !value.includes('@')) return ''
  return value
}

export function normalizeTelHref(raw) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^tel:/i, '')
    .replace(/[^\d+]/g, '')
  if (!cleaned) return ''
  // Keep only a single leading '+' if present
  const hasPlus = cleaned.startsWith('+')
  const digits = cleaned.replace(/\+/g, '')
  if (!digits) return ''
  return hasPlus ? `+${digits}` : digits
}

function digitsKey(raw) {
  return String(raw || '').replace(/\D/g, '')
}

function parseJsonOrLines(raw) {
  if (raw == null || raw === '') return []
  if (Array.isArray(raw)) return raw
  if (typeof raw !== 'string') return []
  const trimmed = raw.trim()
  if (!trimmed) return []
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return trimmed
    .split(/[\r\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * Merge primary email(s) with CMS `contact_emails` setting, deduplicating case-insensitively.
 */
export function resolveContactEmails({ primaryEmail, settings } = {}) {
  const seen = new Set()
  const out = []

  const add = (candidate) => {
    const email = normalizeEmail(candidate)
    if (!email) return
    const key = email.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    out.push(email)
  }

  add(primaryEmail)
  for (const item of parseJsonOrLines(settings?.contact_emails)) {
    add(typeof item === 'string' ? item : item?.email || item?.value)
  }

  return out
}

/**
 * Merge primary phone with CMS `contact_phones` setting, deduplicating by digits
 * and grouping additional numbers by `country`.
 *
 * Returns:
 *   { primary: { display, tel } | null, groups: Array<{ country: string, phones: Array<{ display, tel }> }> }
 */
export function resolveContactPhoneGroups({ primaryPhone, primaryPhoneTel, settings } = {}) {
  const seenDigits = new Set()

  let primary = null
  const pDisplay = String(primaryPhone || '').trim()
  const pTel = normalizeTelHref(primaryPhoneTel || pDisplay)
  if (pDisplay && pTel) {
    primary = { display: pDisplay, tel: pTel }
    seenDigits.add(digitsKey(pTel))
  }

  const groupMap = new Map()
  for (const entry of parseJsonOrLines(settings?.contact_phones)) {
    if (!entry || typeof entry !== 'object') continue
    const display = String(entry.display || entry.phone || entry.label || '').trim()
    const tel = normalizeTelHref(entry.tel || display)
    if (!display || !tel) continue
    const dKey = digitsKey(tel)
    if (!dKey || seenDigits.has(dKey)) continue
    seenDigits.add(dKey)

    const country = String(entry.country || 'Other').trim() || 'Other'
    if (!groupMap.has(country)) groupMap.set(country, [])
    groupMap.get(country).push({ display, tel })
  }

  const groups = [...groupMap.entries()].map(([country, phones]) => ({ country, phones }))
  return { primary, groups }
}
