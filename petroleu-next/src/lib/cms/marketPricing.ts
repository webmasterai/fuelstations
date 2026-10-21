/**
 * Market-level pricing (one record per market).
 * Afghanistan EN / Dari / Pashto all consume `af` — never per-locale amounts.
 */
import { findAll, readJson, writeJson } from '@/lib/storage/jsonStore'
import { isPubliclyVisibleRecord } from '@/lib/cms/publishedOnly'
import { formatMoney } from '@/lib/cms/marketPricingDisplay'

export { formatMoney } from '@/lib/cms/marketPricingDisplay'

export type MarketPlanPrice = {
  id: string
  monthly: string
  yearly: string
  userLimit?: string
  enabled: boolean
  sort_order: number
  defaultName?: string
}

export type MarketPricing = {
  market_code: 'pk' | 'af'
  currency: string
  pricesConfirmed: boolean
  monthlyEnabled: boolean
  yearlyEnabled: boolean
  trialEnabled: boolean
  trialDays: number | null
  trialConfirmed: boolean
  trialText: string
  note?: string
  updated_at?: string
  plans: MarketPlanPrice[]
}

export type MarketPricingStore = {
  pk: MarketPricing
  af: MarketPricing
}

const FILE = 'market-pricing'

/**
 * Afghanistan market book — same 4-plan structure as Pakistan (Lite / Professional /
 * Automation / Multi). Amounts shared by en-AF / fa-AF / ps-AF. Locale sections own copy.
 */
function emptyAf(): MarketPricing {
  return {
    market_code: 'af',
    currency: 'PKR',
    pricesConfirmed: true,
    monthlyEnabled: true,
    yearlyEnabled: true,
    trialEnabled: false,
    trialDays: null,
    trialConfirmed: false,
    trialText: '',
    note: 'Used by all Afghanistan language versions (English, Dari, Pashto). Same 4-plan cards as Pakistan; amounts shared.',
    plans: [
      { id: 'lite', monthly: '1999', yearly: '19990', userLimit: '1', enabled: true, sort_order: 1, defaultName: 'Lite Version' },
      {
        id: 'professional',
        monthly: '3999',
        yearly: '39990',
        userLimit: '5',
        enabled: true,
        sort_order: 2,
        defaultName: 'Professional Version',
      },
      {
        id: 'automation',
        monthly: '9999',
        yearly: '99990',
        userLimit: '5',
        enabled: true,
        sort_order: 3,
        defaultName: 'Automation Station Version',
      },
      {
        id: 'multi',
        monthly: 'call for special prices',
        yearly: '',
        userLimit: '',
        enabled: true,
        sort_order: 4,
        defaultName: 'Multi Station Sites',
      },
    ],
  }
}

function defaultPk(): MarketPricing {
  return {
    market_code: 'pk',
    currency: 'PKR',
    pricesConfirmed: true,
    monthlyEnabled: true,
    yearlyEnabled: true,
    trialEnabled: true,
    trialDays: 14,
    trialConfirmed: false,
    trialText: 'All plans include a 14-day free trial.',
    plans: [
      { id: 'lite', monthly: '1999', yearly: '19990', userLimit: '1', enabled: true, sort_order: 1, defaultName: 'Lite Version' },
      {
        id: 'professional',
        monthly: '3999',
        yearly: '39990',
        userLimit: '5',
        enabled: true,
        sort_order: 2,
        defaultName: 'Professional Version',
      },
      {
        id: 'automation',
        monthly: '9999',
        yearly: '99990',
        userLimit: '5',
        enabled: true,
        sort_order: 3,
        defaultName: 'Automation Station Version',
      },
      {
        id: 'multi',
        monthly: 'call for special prices',
        yearly: '',
        userLimit: '',
        enabled: true,
        sort_order: 4,
        defaultName: 'Multi Station Sites',
      },
    ],
  }
}

export function defaultMarketPricingStore(): MarketPricingStore {
  return { pk: defaultPk(), af: emptyAf() }
}

export async function readMarketPricingStore(): Promise<MarketPricingStore> {
  const raw = await readJson<Partial<MarketPricingStore> | null>(FILE, null)
  const defaults = defaultMarketPricingStore()
  if (!raw || typeof raw !== 'object') return defaults
  return {
    pk: { ...defaults.pk, ...(raw.pk || {}), market_code: 'pk', plans: raw.pk?.plans?.length ? raw.pk.plans : defaults.pk.plans },
    af: { ...defaults.af, ...(raw.af || {}), market_code: 'af', plans: raw.af?.plans?.length ? raw.af.plans : defaults.af.plans },
  }
}

export async function getMarketPricing(market: string): Promise<MarketPricing> {
  const store = await readMarketPricingStore()
  return market === 'af' ? store.af : store.pk
}

export async function saveMarketPricing(market: string, next: MarketPricing): Promise<MarketPricing> {
  const store = await readMarketPricingStore()
  const key = market === 'af' ? 'af' : 'pk'
  const cleaned: MarketPricing = {
    ...next,
    market_code: key,
    updated_at: new Date().toISOString(),
    plans: (next.plans || []).map((p, i) => ({
      id: String(p.id || `plan-${i + 1}`),
      monthly: String(p.monthly ?? '').trim(),
      yearly: String(p.yearly ?? '').trim(),
      userLimit: String(p.userLimit ?? '').trim(),
      enabled: p.enabled !== false,
      sort_order: Number(p.sort_order) || i + 1,
      defaultName: p.defaultName || p.id,
    })),
  }
  store[key] = cleaned
  await writeJson(FILE, store)
  return cleaned
}

function isPricedAmount(v: string): boolean {
  const s = String(v || '').trim()
  if (!s) return false
  if (/call|contact|special|custom|quote|دودیز|سفارشی/i.test(s)) return false
  return /\d/.test(s)
}

/** True when at least one enabled plan has a numeric yearly amount. */
export function marketHasYearlyPrices(m: MarketPricing): boolean {
  return m.plans.some((p) => p.enabled !== false && isPricedAmount(p.yearly))
}

/** Yearly billing is selectable only when CMS enables it AND amounts exist. */
export function marketYearlySelectable(m: MarketPricing): boolean {
  return m.yearlyEnabled === true && marketHasYearlyPrices(m)
}

export function marketOffersSchemaAllowed(m: MarketPricing): boolean {
  if (!m.pricesConfirmed) return false
  if (!m.currency || !String(m.currency).trim()) return false
  const priced = m.plans.filter((p) => p.enabled !== false && isPricedAmount(p.monthly))
  return priced.length > 0
}

/** Build public cost FAQ answer from market pricing (PK). */
export function buildPricingCostFaqAnswer(m: MarketPricing): string {
  const cur = m.currency || 'PKR'
  const lite = m.plans.find((p) => p.id === 'lite')
  const pro = m.plans.find((p) => p.id === 'professional')
  const auto = m.plans.find((p) => p.id === 'automation')
  if (!lite?.monthly || !pro?.monthly || !auto?.monthly) {
    return 'Petroleu offers monthly plans for Lite, Professional, and Automation Station. Multi-station pricing is available on request. See the pricing page or contact sales.'
  }
  return `Petroleu plans start from ${formatMoney(lite.monthly, cur)}/month for Lite Version, ${formatMoney(pro.monthly, cur)}/month for Professional Version, and ${formatMoney(auto.monthly, cur)}/month for Automation Station Version. Multi-station pricing is available on request.`
}

type SectionRow = {
  id: number
  market_code: string
  locale_code: string
  page_slug: string
  section_key: string
  title?: string
  description?: string
  link_label?: string
  link_url?: string
  sort_order?: number
  status?: string
  is_enabled?: boolean
  data?: Record<string, unknown>
}

/**
 * Public pricing payload: market amounts + locale copy from plan sections.
 * All AF locales share the same `af` market amounts.
 */
export async function getPublicPricingPlans(market: string, locale: string) {
  const marketPricing = await getMarketPricing(market)
  const sections = (await findAll<SectionRow>('sections'))
    .filter(
      (s) =>
        s.page_slug === 'pricing' &&
        s.section_key === 'plan' &&
        s.market_code === market &&
        s.locale_code === locale &&
        isPubliclyVisibleRecord(s),
    )
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))

  const enabledPlans = [...marketPricing.plans]
    .filter((p) => p.enabled !== false)
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))

  const byPlanId = new Map<string, SectionRow>()
  for (const s of sections) {
    const pid = String((s.data as { plan_id?: string } | undefined)?.plan_id || '').trim()
    if (pid) byPlanId.set(pid, s)
  }

  return enabledPlans.map((plan, index) => {
    const section = byPlanId.get(plan.id) || sections[index] || null
    const data = (section?.data && typeof section.data === 'object' ? section.data : {}) as Record<
      string,
      unknown
    >
    const name =
      (typeof data.name === 'string' && data.name) ||
      section?.title ||
      plan.defaultName ||
      plan.id
    const description =
      (typeof section?.description === 'string' && section.description) ||
      (typeof data.description === 'string' && data.description) ||
      ''
    const features = Array.isArray(data.features) ? data.features : []
    const monthly = String(plan.monthly || '').trim()
    const yearly = String(plan.yearly || '').trim()
    // Blank amount → client shows locale "contact for pricing" (never hardcode English here).
    const displayPrice = monthly
    const cta =
      section?.link_label ||
      (typeof data.cta_text === 'string' && data.cta_text) ||
      ''
    return {
      id: section?.id ?? plan.id,
      plan_id: plan.id,
      name,
      title: name,
      heading: name,
      description,
      price: displayPrice,
      // Never invent yearly by copying monthly — blank means unconfigured.
      price_yearly: yearly,
      price_on_request: !isPricedAmount(monthly),
      price_suffix: '',
      currency: marketPricing.currency || '',
      user_limit: plan.userLimit || '',
      features,
      is_popular: Boolean(data.is_popular ?? data.popular),
      popular: Boolean(data.is_popular ?? data.popular),
      badge: (typeof data.badge === 'string' && data.badge) || '',
      cta_text: cta,
      cta_link: section?.link_url || (typeof data.cta_link === 'string' && data.cta_link) || '/contact',
      link_label: section?.link_label || null,
      link_url: section?.link_url || null,
      sort_order: plan.sort_order,
      market_code: market,
      locale_code: locale,
      section_key: 'plan',
      page_slug: 'pricing',
      prices_from_market: true,
      prices_confirmed: marketPricing.pricesConfirmed,
    }
  })
}

export async function getPublicMarketPricingMeta(market: string) {
  const m = await getMarketPricing(market)
  const yearlyPricesConfigured = marketHasYearlyPrices(m)
  return {
    market_code: m.market_code,
    currency: m.currency,
    pricesConfirmed: m.pricesConfirmed,
    monthlyEnabled: m.monthlyEnabled !== false,
    yearlyEnabled: m.yearlyEnabled === true,
    yearlyPricesConfigured,
    yearlySelectable: marketYearlySelectable(m),
    trialEnabled: !!m.trialEnabled,
    trialDays: m.trialDays,
    trialConfirmed: !!m.trialConfirmed,
    trialText: m.trialText || '',
    offersSchemaAllowed: marketOffersSchemaAllowed(m),
    note: m.note || '',
    updated_at: m.updated_at || null,
  }
}
