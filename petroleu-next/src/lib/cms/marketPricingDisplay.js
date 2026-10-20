/** Client-safe money formatting (no fs). Shared by PricingSection + petroleuPricingPlans. */

export function formatMoney(amount, currency) {
  const raw = String(amount ?? '').trim()
  if (!raw) return ''
  if (/call|contact|special|custom|quote|دودیز|سفارشی/i.test(raw)) return raw
  const digits = raw.replace(/[^\d.]/g, '')
  if (!digits) return raw
  const n = Number(digits)
  if (!Number.isFinite(n)) return raw
  const cur = String(currency || '').trim().toUpperCase()
  const formatted = n.toLocaleString(cur === 'AFN' ? 'en-US' : 'en-PK')
  return cur ? `${cur} ${formatted}` : formatted
}
