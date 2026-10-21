/**
 * Display helpers + static-only design fallback.
 * Live amounts come from CMS market-pricing (merged in GET /api/cms/pricing).
 */
import { formatMoney } from '../lib/cms/marketPricingDisplay'

/** @deprecated Prefer CMS market-pricing. Kept for staticOnly design previews. */
export const PETROLEU_PRICING_PLANS = {
  monthly: [
    {
      name: 'Lite Version',
      price: '1999',
      currency: 'PKR',
      description: 'Perfect for single-location stations',
      features: ['For 1 user account.'],
      popular: false,
      cta_text: 'Contact Sales',
    },
    {
      name: 'Professional Version',
      price: '3999',
      currency: 'PKR',
      description: '',
      features: ['Up to 5 user accounts'],
      popular: true,
      badge: 'Most Popular',
      cta_text: 'Contact Sales',
    },
    {
      name: 'Automation Station Version',
      price: '9999',
      currency: 'PKR',
      description: '',
      features: ['Upto 5 user accounts.'],
      popular: false,
      cta_text: 'Contact Sales',
    },
  ],
  yearly: [],
}

export function formatPlanPrice(price, currency = 'PKR') {
  return formatMoney(price, currency)
}

export function planShowsPeriod(price) {
  const raw = String(price ?? '').trim()
  if (!raw) return false
  if (/call|contact|special|custom|quote|دودیز|سفارشی/i.test(raw)) return false
  return /\d/.test(raw)
}
