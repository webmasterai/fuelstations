/**
 * Bootstrap / confirmation helpers.
 * Runtime amounts: CMS `market-pricing.json` (one record per market).
 * Do not treat AF_PLANS numeric fields as public truth — AF amounts are owner-entry only.
 */

import { formatMoney } from '../lib/cms/marketPricingDisplay'

/** Confirmed Pakistan monthly amounts (must match market-pricing seed). */
export const PK_CONFIRMED_MONTHLY = {
  lite: '1999',
  professional: '3999',
  automation: '6999',
}

/** @deprecated Use CMS market-pricing. Static fallback for tests/staticOnly only. */
export const PK_CONFIRMED_YEARLY = {
  lite: '19990',
  professional: '39990',
  automation: '69990',
}

export const PK_PLANS = [
  {
    id: 'lite',
    name: 'Lite Version',
    monthly: PK_CONFIRMED_MONTHLY.lite,
    yearly: PK_CONFIRMED_YEARLY.lite,
    currency: 'PKR',
    confirmed: true,
    features: [],
  },
  {
    id: 'professional',
    name: 'Professional Version',
    monthly: PK_CONFIRMED_MONTHLY.professional,
    yearly: PK_CONFIRMED_YEARLY.professional,
    currency: 'PKR',
    confirmed: true,
    popular: true,
    features: [],
  },
  {
    id: 'automation',
    name: 'Automation Station Version',
    monthly: PK_CONFIRMED_MONTHLY.automation,
    yearly: PK_CONFIRMED_YEARLY.automation,
    currency: 'PKR',
    confirmed: true,
    features: [],
  },
  {
    id: 'multi',
    name: 'Multi Station Sites',
    monthly: 'call for special prices',
    yearly: '',
    currency: 'PKR',
    confirmed: true,
    features: [],
  },
]

/** Afghanistan shared market book — same tier amounts as approved 4-card layout. */
export const AF_CONFIRMED = {
  lite: '1999',
  professional: '3999',
  automation: '9999',
  currency: 'PKR',
}

export const AF_PLANS = [
  {
    id: 'lite',
    name: 'Lite Version',
    monthly: AF_CONFIRMED.lite,
    yearly: PK_CONFIRMED_YEARLY.lite,
    currency: AF_CONFIRMED.currency,
    confirmed: true,
    features: [],
  },
  {
    id: 'professional',
    name: 'Professional Version',
    monthly: AF_CONFIRMED.professional,
    yearly: PK_CONFIRMED_YEARLY.professional,
    currency: AF_CONFIRMED.currency,
    confirmed: true,
    popular: true,
    features: [],
  },
  {
    id: 'automation',
    name: 'Automation Station Version',
    monthly: AF_CONFIRMED.automation,
    yearly: PK_CONFIRMED_YEARLY.automation,
    currency: AF_CONFIRMED.currency,
    confirmed: true,
    features: [],
  },
  {
    id: 'multi',
    name: 'Multi Station Sites',
    monthly: 'call for special prices',
    yearly: '',
    currency: AF_CONFIRMED.currency,
    confirmed: true,
    features: [],
  },
]

export function getCentralPlans(market = 'pk') {
  return market === 'af' ? AF_PLANS : PK_PLANS
}

export function toLegacyPricingBuckets(market = 'pk') {
  const plans = getCentralPlans(market).filter((p) => p.monthly)
  const mapPeriod = (period) =>
    plans
      .map((p) => {
        const price = period === 'yearly' ? p.yearly : p.monthly
        if (!price) return null
        return {
          name: p.name,
          price,
          description: '',
          features: p.features || [],
          popular: !!p.popular,
          badge: p.badge || '',
          cta_text: 'Contact Sales',
          price_suffix: period === 'yearly' ? '/year' : '/month',
          currency: p.currency || '',
        }
      })
      .filter(Boolean)
  // Never invent yearly by copying monthly — empty until owner enters amounts.
  return { monthly: mapPeriod('monthly'), yearly: mapPeriod('yearly') }
}

/** Synchronous FAQ fallback from confirmed PK constants (runtime prefers CMS). */
export function pkPricingCostFaqAnswer() {
  const cur = 'PKR'
  return `Petroleu plans start from ${formatMoney(PK_CONFIRMED_MONTHLY.lite, cur)}/month for Lite Version, ${formatMoney(PK_CONFIRMED_MONTHLY.professional, cur)}/month for Professional Version, and ${formatMoney(PK_CONFIRMED_MONTHLY.automation, cur)}/month for Automation Station Version. Multi-station pricing is available on request.`
}

export function pricingOffersSchemaAllowed(market = 'pk') {
  // Runtime gate uses market-pricing.pricesConfirmed via API; this is test/bootstrap only.
  return market === 'pk'
}
